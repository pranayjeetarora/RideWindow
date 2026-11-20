import { milesBetween } from './geo'
import { lightAt, type SunDay } from './sun'
import { localParts, todayAt } from './time'
import { trafficAt } from './traffic'
import type { TrafficPattern } from './types'

export type SpotSort = 'best' | 'time' | 'closest' | 'quiet'

export const SPOT_SORTS: Array<{ id: SpotSort; label: string }> = [
  { id: 'best', label: 'Best overall' },
  { id: 'time', label: 'Time' },
  { id: 'closest', label: 'Closest to me' },
  { id: 'quiet', label: 'Least traffic' },
]

export const TIME_PRESETS = [
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'golden', label: 'Golden light' },
] as const

export function resolveTime(pick: string, day: SunDay, base: Date): Date {
  if (pick === 'sunrise') return day.sunrise
  if (pick === 'golden') return day.goldenStart
  return todayAt(base, pick) ?? day.sunset
}

export interface RankSpot {
  id: string
  lat: number
  lng: number
  facing: number
  tonight: boolean
}

export interface RouteTraffic {
  lat: number
  lng: number
  traffic: TrafficPattern
}

export function spotTraffic(spot: { lat: number; lng: number }, routes: RouteTraffic[], at: Date): number {
  let best: RouteTraffic | null = null
  let bestMiles = Infinity
  for (const r of routes) {
    const miles = milesBetween(spot, r)
    if (miles < bestMiles) {
      best = r
      bestMiles = miles
    }
  }
  if (!best) return 0.3
  const { day, hour } = localParts(at)
  return trafficAt(best.traffic, day, hour)
}

export function rankSpots(
  spots: RankSpot[],
  o: { from: { lat: number; lng: number }; at: Date; modes: SpotSort[]; routes: RouteTraffic[] },
): string[] {
  const rows = spots.map((s) => {
    const miles = milesBetween(o.from, s)
    const traffic = spotTraffic(s, o.routes, o.at)
    const light = lightAt(s.facing, s.lat, s.lng, o.at).score
    const best = 0.5 * (s.tonight ? 1 : 0.4) + 0.25 * (1 - traffic) + 0.25 * Math.max(0, 1 - miles / 150)
    return { id: s.id, miles, traffic, light, best }
  })
  const metric: Record<SpotSort, (r: (typeof rows)[number]) => number> = {
    best: (r) => -r.best,
    time: (r) => -r.light,
    closest: (r) => r.miles,
    quiet: (r) => r.traffic,
  }
  const points = new Map<string, number>()
  for (const m of o.modes) {
    ;[...rows]
      .sort((a, b) => metric[m](a) - metric[m](b) || b.best - a.best)
      .forEach((r, i) => points.set(r.id, (points.get(r.id) ?? 0) + i))
  }
  return rows
    .sort((a, b) => (points.get(a.id) ?? 0) - (points.get(b.id) ?? 0) || b.best - a.best)
    .map((r) => r.id)
}
