import type { LngLat, RoadUse } from './types'

const EARTH_MI = 3958.8
const ROAD_FACTOR = 1.3
const APPROACH_MPH = 55

export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_MI * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function approachMinutes(from: { lat: number; lng: number }, to: LngLat): number {
  const miles = milesBetween(from, { lat: to[1], lng: to[0] }) * ROAD_FACTOR
  return Math.round((miles / APPROACH_MPH) * 60)
}

export function nearestOnPath(point: { lat: number; lng: number }, path: LngLat[]): number {
  let best = Infinity
  for (const [lng, lat] of path) best = Math.min(best, milesBetween(point, { lat, lng }))
  return best
}

export type Avoid = RoadUse

export const AVOIDS: Array<{ id: Avoid; key: string; label: string }> = [
  { id: 'highways', key: 'h', label: 'Highways' },
  { id: 'tolls', key: 't', label: 'Toll roads' },
  { id: 'ferries', key: 'f', label: 'Ferries' },
]

export function googleMapsUrl(from: { lat: number; lng: number } | null, waypoints: LngLat[], avoid: Avoid[] = []): string {
  const fmt = ([lng, lat]: LngLat) => `${lat.toFixed(5)},${lng.toFixed(5)}`
  const first = waypoints[0]
  const last = waypoints[waypoints.length - 1]
  const middle = waypoints.slice(1, -1)
  const step = Math.max(1, Math.ceil(middle.length / 8))
  const vias = middle.filter((_, i) => i % step === 0).slice(0, 8)
  const params = new URLSearchParams({ api: '1', travelmode: 'driving' })
  if (avoid.length) params.set('avoid', avoid.join('|'))
  if (from) {
    params.set('origin', `${from.lat.toFixed(5)},${from.lng.toFixed(5)}`)
    params.set('destination', fmt(last))
    params.set('waypoints', [fmt(first), ...vias.map(fmt)].join('|'))
  } else {
    params.set('origin', fmt(first))
    params.set('destination', fmt(last))
    if (vias.length) params.set('waypoints', vias.map(fmt).join('|'))
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function directionsToUrl(lat: number, lng: number): string {
  const params = new URLSearchParams({ api: '1', travelmode: 'driving', destination: `${lat.toFixed(5)},${lng.toFixed(5)}` })
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export function boundsOf(points: LngLat[]): [LngLat, LngLat] {
  let minLng = Infinity
  let minLat = Infinity
  let maxLng = -Infinity
  let maxLat = -Infinity
  for (const [lng, lat] of points) {
    minLng = Math.min(minLng, lng)
    minLat = Math.min(minLat, lat)
    maxLng = Math.max(maxLng, lng)
    maxLat = Math.max(maxLat, lat)
  }
  return [[minLng, minLat], [maxLng, maxLat]]
}

export function compassLabel(deg: number): string {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
}

export function regionFor(lat: number, lng: number): string {
  if (lat > 32.4 && lng > -97.6) return 'DFW'
  if (lat > 31.5) return 'North Texas'
  if (lat > 29 && lng < -97.5) return 'Hill Country'
  if (lat > 28.5 && lat < 31 && lng > -96.8) return 'Houston'
  return 'Texas'
}

export function routeUses(route: { declared?: RoadUse[]; detected?: RoadUse[] }): RoadUse[] {
  return AVOIDS.map((a) => a.id).filter((id) => route.declared?.includes(id) || route.detected?.includes(id))
}
