import { describe, expect, it } from 'vitest'
import { decodePolyline6 } from '../lib/avoidRoute'
import { routeUses } from '../lib/geo'
import type { LngLat } from '../lib/types'
import { detectRoads, encodePolyline6, flagsFromEdges } from './road-check'
import { ensureSeed, snapShapes, type Row, type Store } from './ride-sync'

describe('polyline encoding', () => {
  it('round trips through the decoder', () => {
    const path: LngLat[] = [[-96.948912, 32.814], [-96.9, 32.9], [-97.1, 33.2]]
    const back = decodePolyline6(encodePolyline6(path))
    back.forEach((p, i) => {
      expect(p[0]).toBeCloseTo(path[i][0], 5)
      expect(p[1]).toBeCloseTo(path[i][1], 5)
    })
  })
})

describe('flagsFromEdges', () => {
  it('flags motorway, toll and ferry only past a minimum length', () => {
    expect(flagsFromEdges([{ road_class: 'motorway', length: 3 }, { toll: true, length: 1 }, { use: 'ferry', length: 2 }])).toEqual(['highways', 'tolls', 'ferries'])
    expect(flagsFromEdges([{ road_class: 'motorway', length: 0.05 }, { road_class: 'primary', length: 40 }])).toEqual([])
  })
})

describe('detectRoads', () => {
  it('reads Valhalla edges and fails loudly when the service is down', async () => {
    const ok = (async () => new Response(JSON.stringify({ edges: [{ toll: true, road_class: 'motorway', length: 5 }] }))) as unknown as typeof fetch
    expect(await detectRoads([[-97, 32], [-97.1, 32.1]], ok)).toEqual(['highways', 'tolls'])
    const down = (async () => new Response('no', { status: 500 })) as unknown as typeof fetch
    await expect(detectRoads([[-97, 32], [-97.1, 32.1]], down)).rejects.toThrow()
  })
})

describe('routeUses', () => {
  it('combines what the rider declared with what the backend detected', () => {
    expect(routeUses({ declared: ['tolls'], detected: ['highways'] })).toEqual(['highways', 'tolls'])
    expect(routeUses({})).toEqual([])
  })
})

describe('snapShapes road detection', () => {
  it('stores the detected roads and marks the check done', async () => {
    const rows: Record<string, Row[]> = {}
    let n = 0
    const store: Store = {
      async query(c, where) {
        const list = rows[c] ?? []
        return where ? list.filter((r) => Object.entries(where).every(([k, v]) => r.data[k] === v)) : list
      },
      async create(c, data) {
        ;(rows[c] ??= []).push({ recordId: `r${++n}`, data: { ...data } })
      },
      async update(c, id, data) {
        Object.assign((rows[c] ?? []).find((r) => r.recordId === id)!.data, data)
      },
    }
    await ensureSeed(store)
    const fetcher = (async (url: string) =>
      new Response(
        String(url).includes('trace_attributes')
          ? JSON.stringify({ edges: [{ toll: true, length: 2 }] })
          : JSON.stringify({ code: 'Ok', routes: [{ geometry: { coordinates: [[-97, 32], [-97.1, 32.1]] } }] }),
      )) as unknown as typeof fetch
    await snapShapes(store, { max: 1, fetcher })
    const done = rows.routes.find((r) => r.data.shapeReady === 1)!
    expect(done.data.detected).toBe('tolls')
    expect(done.data.roadsChecked).toBe(1)
  })
})
