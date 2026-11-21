import { describe, expect, it } from 'vitest'
import { SEED_ROUTES, SEED_SPOTS } from '../data/seed'
import { ensureSeed, fetchForecasts, refreshConditions, snapRoute, snapShapes, thinPath } from './ride-sync'
import type { Row, Store } from './ride-sync'

function memoryStore(): Store & { rows: Record<string, Row[]> } {
  const rows: Record<string, Row[]> = {}
  let n = 0
  return {
    rows,
    async query(collection, where) {
      const list = rows[collection] ?? []
      if (!where) return list
      return list.filter((r) => Object.entries(where).every(([k, v]) => r.data[k] === v))
    },
    async create(collection, data) {
      ;(rows[collection] ??= []).push({ recordId: `r${++n}`, data: { ...data } })
    },
    async update(collection, recordId, data) {
      const row = (rows[collection] ?? []).find((r) => r.recordId === recordId)
      if (row) Object.assign(row.data, data)
    },
  }
}

function meteo(count: number): typeof fetch {
  const loc = {
    utc_offset_seconds: -21600,
    hourly: {
      time: ['2026-11-18T00:00', '2026-11-18T01:00'],
      temperature_2m: [61.4, 59.6],
      precipitation_probability: [10, null],
      wind_gusts_10m: [12.2, 14.8],
      weather_code: [1, 3],
    },
  }
  return (async () => new Response(JSON.stringify(count === 1 ? loc : Array(count).fill(loc)))) as unknown as typeof fetch
}

describe('ensureSeed', () => {
  it('seeds once and is idempotent', async () => {
    const store = memoryStore()
    expect(await ensureSeed(store)).toEqual({ routes: SEED_ROUTES.length, spots: SEED_SPOTS.length })
    expect(await ensureSeed(store)).toEqual({ routes: 0, spots: 0 })
    expect(store.rows.routes).toHaveLength(SEED_ROUTES.length)
  })

  it('adds seeded spots that are missing without duplicating the rest', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    store.rows.spots.pop()
    expect(await ensureSeed(store)).toEqual({ routes: 0, spots: 1 })
    expect(store.rows.spots).toHaveLength(SEED_SPOTS.length)
  })

  it('gives seeded spots their photo and credit, including ones seeded earlier without one', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    const photographed = SEED_SPOTS.filter((s) => s.photoUrl)
    expect(photographed.length).toBeGreaterThanOrEqual(27)
    expect(photographed.every((s) => s.photoCredit && s.photoLink)).toBe(true)
    delete store.rows.spots[0].data.photoUrl
    await ensureSeed(store)
    expect(store.rows.spots[0].data.photoUrl).toBe(SEED_SPOTS[0].photoUrl)
  })

  it('seeds the Tunnels of DFW route as a highway route and no longer lists it as a spot', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    const tunnels = store.rows.routes.find((r) => r.data.slug === 'dfw-tunnels')!
    expect(tunnels.data.declared).toBe('highways')
    expect(tunnels.data.quality).toBe(8)
    expect(SEED_SPOTS.some((s) => /tunnel/i.test(s.name))).toBe(false)
    const flower = store.rows.routes.find((r) => r.data.slug === 'flower-mound-main')!
    expect(flower.data.quality).toBe(45)
    expect(flower.data.declared).toBe('highways')
  })

  it('refreshes seeded waypoints that changed and leaves rider routes alone', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    const [seeded, other] = store.rows.routes
    seeded.data.waypoints = JSON.stringify([[-97, 33], [-97.1, 33.1]])
    seeded.data.shapeReady = 1
    other.data.source = 'user'
    other.data.waypoints = JSON.stringify([[-97, 33], [-97.1, 33.1]])
    await ensureSeed(store)
    expect(JSON.parse(String(seeded.data.waypoints))).toEqual(SEED_ROUTES[0].waypoints)
    expect(seeded.data.shapeReady).toBe(0)
    expect(JSON.parse(String(other.data.waypoints))).toEqual([[-97, 33], [-97.1, 33.1]])
  })
})

describe('fetchForecasts', () => {
  it('converts local forecast hours to UTC and rounds values', async () => {
    const [s] = await fetchForecasts([[-97, 32.6]], meteo(1))
    expect(s.start).toBe('2026-11-18T06:00:00.000Z')
    expect(s.temp).toEqual([61, 60])
    expect(s.rain).toEqual([10, 0])
  })
})

describe('refreshConditions', () => {
  it('writes one conditions row per route, then skips while fresh', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    expect(await refreshConditions(store, { fetcher: meteo(SEED_ROUTES.length) })).toBe(SEED_ROUTES.length)
    expect(store.rows.conditions).toHaveLength(SEED_ROUTES.length)
    expect(await refreshConditions(store, { fetcher: meteo(SEED_ROUTES.length) })).toBe(0)
    expect(await refreshConditions(store, { force: true, fetcher: meteo(SEED_ROUTES.length) })).toBe(SEED_ROUTES.length)
    expect(store.rows.conditions).toHaveLength(SEED_ROUTES.length)
  })
})

describe('snapShapes', () => {
  it('stores snapped geometry and marks the route ready', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    const osrm = (async () =>
      new Response(JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: [[-97.1, 32.1], [-97.2, 32.2]] } }] }))) as unknown as typeof fetch
    expect(await snapShapes(store, { max: 2, fetcher: osrm })).toBe(2)
    expect(store.rows.routeShapes).toHaveLength(2)
    expect(store.rows.routes.filter((r) => r.data.shapeReady === 1)).toHaveLength(2)
  })

  it('leaves the route pending when routing fails', async () => {
    const store = memoryStore()
    await ensureSeed(store)
    const down = (async () => new Response('busy', { status: 503 })) as unknown as typeof fetch
    expect(await snapShapes(store, { max: 1, fetcher: down })).toBe(0)
    expect(store.rows.routes.every((r) => !r.data.shapeReady)).toBe(true)
  })
})

describe('thinPath', () => {
  it('caps points and keeps both ends', () => {
    const pts = Array.from({ length: 1000 }, (_, i) => [-97 - i / 1000, 32 + i / 1000] as [number, number])
    const out = thinPath(pts, 300)
    expect(out).toHaveLength(300)
    expect(out[0]).toEqual([-97, 32])
    expect(out[299]).toEqual([-97.999, 32.999])
  })
})

describe('snapRoute', () => {
  it('identifies itself to OSRM, which rejects requests without a User-Agent', async () => {
    let seen: HeadersInit | undefined
    const fetcher = (async (_url: unknown, init?: RequestInit) => {
      seen = init?.headers
      return new Response(JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: [[-97, 32], [-97.1, 32.1]] } }] }))
    }) as unknown as typeof fetch
    await snapRoute(SEED_ROUTES[0], fetcher)
    expect((seen as Record<string, string>)['User-Agent']).toBeTruthy()
  })
})
