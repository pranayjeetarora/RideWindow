import type { Avoid } from './geo'
import type { LngLat } from './types'

const ENDPOINT = 'https://valhalla1.openstreetmap.de/route'
const MAX_LOCATIONS = 20
const MAX_POINTS = 400

export function decodePolyline6(encoded: string): LngLat[] {
  const out: LngLat[] = []
  let i = 0
  let lat = 0
  let lng = 0
  const next = () => {
    let shift = 0
    let result = 0
    let byte: number
    do {
      byte = encoded.charCodeAt(i++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)
    return result & 1 ? ~(result >> 1) : result >> 1
  }
  while (i < encoded.length) {
    lat += next()
    lng += next()
    out.push([lng / 1e6, lat / 1e6])
  }
  return out
}

function sample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items
  const step = (items.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, i) => items[Math.round(i * step)])
}

export async function avoidPath(waypoints: LngLat[], avoid: Avoid[], signal?: AbortSignal): Promise<LngLat[]> {
  const stops = sample(waypoints, MAX_LOCATIONS)
  const options: Record<string, number> = {}
  if (avoid.includes('highways')) options.use_highways = 0
  if (avoid.includes('tolls')) options.use_tolls = 0
  if (avoid.includes('ferries')) options.use_ferry = 0
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      locations: stops.map(([lon, lat], i) => ({ lon, lat, type: i === 0 || i === stops.length - 1 ? 'break' : 'through' })),
      costing: 'motorcycle',
      costing_options: { motorcycle: options },
    }),
  })
  if (!res.ok) throw new Error(`valhalla ${res.status}`)
  const body = (await res.json()) as { trip?: { legs?: Array<{ shape: string }> } }
  const legs = body.trip?.legs
  if (!legs?.length) throw new Error('valhalla empty')
  return sample(legs.flatMap((l) => decodePolyline6(l.shape)), MAX_POINTS)
}
