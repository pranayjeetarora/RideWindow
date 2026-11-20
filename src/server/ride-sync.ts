import type { CronContext } from 'deepspace/worker'
import { detectRoads } from './road-check'
import { SEED_ROUTES, SEED_SPOTS } from '../data/seed'
import { parseJson, routeToRecord, toRoute } from '../lib/records'
import type { LngLat, RouteData, WeatherSeries } from '../lib/types'

export interface Row {
  recordId: string
  data: Record<string, unknown>
}

export interface Store {
  query(collection: string, where?: Record<string, unknown>): Promise<Row[]>
  create(collection: string, data: Record<string, unknown>): Promise<void>
  update(collection: string, recordId: string, data: Record<string, unknown>): Promise<void>
}

export function cronStore(ctx: CronContext): Store {
  return {
    async query(collection, where) {
      const rows = await ctx.records.query(collection, { where, limit: 200 })
      return (rows as Array<Record<string, unknown>>).map((r) => ({
        recordId: String(r.recordId ?? r.id ?? ''),
        data: (r.data as Record<string, unknown>) ?? r,
      }))
    },
    async create(collection, data) {
      await ctx.records.create(collection, data)
    },
    async update(collection, recordId, data) {
      await ctx.records.update(collection, recordId, data)
    },
  }
}

const FRESH_MS = 40 * 60_000

export async function ensureSeed(store: Store): Promise<{ routes: number; spots: number }> {
  const existing = new Map((await store.query('routes')).map((r) => [String(r.data.slug), r]))
  let routes = 0
  for (const route of SEED_ROUTES) {
    const row = existing.get(route.slug)
    if (row) {
      if (row.data.source !== 'user' && JSON.stringify(parseJson<LngLat[]>(row.data.waypoints, [])) !== JSON.stringify(route.waypoints)) {
        await store.update('routes', row.recordId, { waypoints: JSON.stringify(route.waypoints), shapeReady: 0, roadsChecked: 0 })
      }
      continue
    }
    try {
      await store.create('routes', routeToRecord(route))
      routes++
    } catch (err) {
      console.warn('seed route skipped', route.slug, String(err))
    }
  }
  let spots = 0
  const seededRows = new Map((await store.query('spots', { source: 'seed' })).map((r) => [String(r.data.name), r]))
  for (const spot of SEED_SPOTS) {
    const row = seededRows.get(spot.name)
    if (row) {
      if (spot.photoUrl && row.data.photoUrl !== spot.photoUrl) {
        try {
          await store.update('spots', row.recordId, { photoUrl: spot.photoUrl, photoCredit: spot.photoCredit ?? '', photoLink: spot.photoLink ?? '' })
        } catch (err) {
          console.warn('spot photo skipped', spot.name, String(err))
        }
      }
      continue
    }
    await store.create('spots', { ...spot, source: 'seed' })
    spots++
  }
  return { routes, spots }
}

interface OpenMeteoLocation {
  utc_offset_seconds: number
  hourly: {
    time: string[]
    temperature_2m: number[]
    precipitation_probability: Array<number | null>
    wind_gusts_10m: number[]
    weather_code: number[]
  }
}

export async function fetchForecasts(points: LngLat[], fetcher: typeof fetch = fetch): Promise<WeatherSeries[]> {
  const params = new URLSearchParams({
    latitude: points.map((p) => p[1].toFixed(3)).join(','),
    longitude: points.map((p) => p[0].toFixed(3)).join(','),
    hourly: 'temperature_2m,precipitation_probability,wind_gusts_10m,weather_code',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    timezone: 'America/Chicago',
    forecast_days: '3',
  })
  const res = await fetcher(`https://api.open-meteo.com/v1/forecast?${params.toString()}`)
  if (!res.ok) throw new Error(`open-meteo ${res.status}`)
  const body = (await res.json()) as OpenMeteoLocation | OpenMeteoLocation[]
  const list = Array.isArray(body) ? body : [body]
  return list.map((loc) => {
    const startMs = Date.parse(`${loc.hourly.time[0]}:00Z`) - loc.utc_offset_seconds * 1000
    return {
      start: new Date(startMs).toISOString(),
      temp: loc.hourly.temperature_2m.map((v) => Math.round(v ?? 0)),
      rain: loc.hourly.precipitation_probability.map((v) => Math.round(v ?? 0)),
      gust: loc.hourly.wind_gusts_10m.map((v) => Math.round(v ?? 0)),
      code: loc.hourly.weather_code.map((v) => Math.round(v ?? 0)),
    }
  })
}

export async function refreshConditions(store: Store, opts: { force?: boolean; fetcher?: typeof fetch } = {}): Promise<number> {
  const routes = (await store.query('routes')).map((r) => toRoute(r.data))
  if (!routes.length) return 0
  const conditions = await store.query('conditions')
  const bySlug = new Map(conditions.map((c) => [String(c.data.routeSlug), c]))
  const now = Date.now()
  const stale = routes.filter((r) => {
    const row = bySlug.get(r.slug)
    const fetched = row ? Date.parse(String(row.data.fetchedAt ?? '')) : NaN
    return opts.force || !Number.isFinite(fetched) || now - fetched > FRESH_MS
  })
  if (!stale.length) return 0
  const series = await fetchForecasts(stale.map((r) => r.waypoints[0]), opts.fetcher)
  const fetchedAt = new Date().toISOString()
  for (let i = 0; i < stale.length; i++) {
    const route = stale[i]
    const data = { routeSlug: route.slug, fetchedAt, series: JSON.stringify(series[i]) }
    const row = bySlug.get(route.slug)
    if (row) await store.update('conditions', row.recordId, data)
    else await store.create('conditions', data)
  }
  return stale.length
}

export function thinPath(points: LngLat[], max = 300): LngLat[] {
  if (points.length <= max) return points.map(([a, b]) => [round5(a), round5(b)])
  const step = (points.length - 1) / (max - 1)
  const out: LngLat[] = []
  for (let i = 0; i < max; i++) {
    const [a, b] = points[Math.round(i * step)]
    out.push([round5(a), round5(b)])
  }
  return out
}

function round5(n: number): number {
  return Math.round(n * 1e5) / 1e5
}

export const OSRM_HEADERS = { 'User-Agent': 'RideWindow/1.0' }

async function fetchLine(route: RouteData, fetcher: typeof fetch): Promise<LngLat[]> {
  const coords = route.waypoints.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';')
  const res = await fetcher(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, { headers: OSRM_HEADERS })
  if (!res.ok) throw new Error(`osrm ${res.status}`)
  const body = (await res.json()) as { code: string; routes?: Array<{ geometry: { coordinates: LngLat[] } }> }
  const line = body.routes?.[0]?.geometry.coordinates
  if (body.code !== 'Ok' || !line?.length) throw new Error(`osrm ${body.code}`)
  return line
}

export async function snapRoute(route: RouteData, fetcher: typeof fetch = fetch): Promise<LngLat[]> {
  return thinPath(await fetchLine(route, fetcher))
}

export async function snapShapes(store: Store, opts: { max?: number; fetcher?: typeof fetch } = {}): Promise<number> {
  const rows = await store.query('routes')
  const pending = rows.filter((r) => !r.data.shapeReady).slice(0, opts.max ?? 6)
  if (!pending.length) return 0
  let done = 0
  for (const row of pending) {
    const route = toRoute(row.data)
    try {
      const line = await fetchLine(route, opts.fetcher ?? fetch)
      const path = thinPath(line)
      const data = { routeSlug: route.slug, path: JSON.stringify(path) }
      const [existing] = await store.query('routeShapes', { routeSlug: route.slug })
      if (existing) await store.update('routeShapes', existing.recordId, data)
      else await store.create('routeShapes', data)
      const roads = await detectRoads(line, opts.fetcher).then(
        (found) => ({ detected: found.join(','), roadsChecked: 1 }),
        () => ({ roadsChecked: 0 }),
      )
      await store.update('routes', row.recordId, { shapeReady: 1, ...roads })
      done++
    } catch (err) {
      console.warn('snap failed', route.slug, String(err))
    }
  }
  return done
}

export async function checkRoads(store: Store, opts: { max?: number; fetcher?: typeof fetch } = {}): Promise<number> {
  const rows = await store.query('routes')
  const pending = rows.filter((r) => r.data.shapeReady && !r.data.roadsChecked).slice(0, opts.max ?? 3)
  let done = 0
  for (const row of pending) {
    const slug = String(row.data.slug)
    try {
      const [shape] = await store.query('routeShapes', { routeSlug: slug })
      const path = readPath(shape?.data.path)
      if (path.length < 2) continue
      const found = await detectRoads(path, opts.fetcher)
      await store.update('routes', row.recordId, { detected: found.join(','), roadsChecked: 1 })
      done++
    } catch (err) {
      console.warn('road check failed', slug, String(err))
    }
  }
  return done
}

export function readPath(value: unknown): LngLat[] {
  return parseJson<LngLat[]>(value, [])
}
