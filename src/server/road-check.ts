import type { LngLat, RoadUse } from '../lib/types'

const ENDPOINT = 'https://valhalla1.openstreetmap.de/trace_attributes'
const CHUNK_POINTS = 1200
const MIN_KM = 0.4

interface Edge {
  toll?: boolean
  road_class?: string
  use?: string
  length?: number
}

function encodeNumber(value: number): string {
  let n = value < 0 ? ~(value << 1) : value << 1
  let out = ''
  while (n >= 0x20) {
    out += String.fromCharCode((0x20 | (n & 0x1f)) + 63)
    n >>= 5
  }
  return out + String.fromCharCode(n + 63)
}

export function encodePolyline6(path: LngLat[]): string {
  let out = ''
  let prevLat = 0
  let prevLng = 0
  for (const [lng, lat] of path) {
    const la = Math.round(lat * 1e6)
    const ln = Math.round(lng * 1e6)
    out += encodeNumber(la - prevLat) + encodeNumber(ln - prevLng)
    prevLat = la
    prevLng = ln
  }
  return out
}

export function flagsFromEdges(edges: Edge[]): RoadUse[] {
  let toll = 0
  let motorway = 0
  let ferry = 0
  for (const e of edges) {
    const km = e.length ?? 0
    if (e.toll) toll += km
    if (e.road_class === 'motorway') motorway += km
    if (e.use === 'ferry') ferry += km
  }
  const found: RoadUse[] = []
  if (motorway >= MIN_KM) found.push('highways')
  if (toll >= MIN_KM) found.push('tolls')
  if (ferry > 0.1) found.push('ferries')
  return found
}

export async function detectRoads(path: LngLat[], fetcher: typeof fetch = fetch): Promise<RoadUse[]> {
  const found = new Set<RoadUse>()
  for (let i = 0; i < path.length - 1; i += CHUNK_POINTS - 1) {
    const part = path.slice(i, i + CHUNK_POINTS)
    if (part.length < 2) break
    const res = await fetcher(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'RideWindow/1.0' },
      body: JSON.stringify({
        encoded_polyline: encodePolyline6(part),
        costing: 'auto',
        shape_match: 'map_snap',
        filters: { attributes: ['edge.toll', 'edge.road_class', 'edge.use', 'edge.length'], action: 'include' },
      }),
    })
    if (!res.ok) throw new Error(`valhalla ${res.status}`)
    const body = (await res.json()) as { edges?: Edge[] }
    for (const flag of flagsFromEdges(body.edges ?? [])) found.add(flag)
  }
  return (['highways', 'tolls', 'ferries'] as const).filter((f) => found.has(f))
}
