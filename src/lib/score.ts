import type { Category } from '../data/bikes'
import type { ConditionsData, RouteData, Surface } from './types'
import { approachMinutes } from './geo'
import { addMinutes, clock, localParts } from './time'
import { trafficAt } from './traffic'
import { sunDay } from './sun'

export type ReasonTone = 'good' | 'warn' | 'bad'
export interface Reason {
  tone: ReasonTone
  text: string
}

export interface WeatherWindow {
  tempMin: number
  tempMax: number
  rainMax: number
  gustMax: number
  code: number
}

export interface RouteScore {
  slug: string
  score: number
  fits: boolean
  approachMin: number
  totalMin: number
  rideStart: Date
  rideEnd: Date
  traffic: number
  weather: WeatherWindow | null
  goldenHour: boolean
  afterDark: boolean
  parts: { fit: number; traffic: number; weather: number; light: number }
  reasons: Reason[]
}

export interface ScoreInput {
  route: RouteData
  conditions: ConditionsData | null
  category: Category
  origin: { lat: number; lng: number }
  leaveAt: Date
  budgetMin: number
}

const SMOOTHNESS: Record<Surface, number> = { smooth: 1, rough: 0.5, gravel: 0.1 }
const GRAVEL_LOVE: Record<Surface, number> = { smooth: 0.3, rough: 0.6, gravel: 1 }

export function bikeFit(route: RouteData, category: Category): number {
  const smooth = SMOOTHNESS[route.surface]
  const { twist, scenery } = route
  switch (category) {
    case 'sport': {
      const raw = (1 - twist) * 0.5 + scenery * 0.15 + smooth * 0.35
      return raw * (route.surface === 'gravel' ? 0.3 : route.surface === 'rough' ? 0.85 : 1)
    }
    case 'naked': {
      const raw = twist * 0.7 + scenery * 0.1 + smooth * 0.2
      return raw * (route.surface === 'gravel' ? 0.5 : 1)
    }
    case 'cruiser': {
      const raw = twist * 0.15 + scenery * 0.55 + smooth * 0.3
      return raw * (route.surface === 'gravel' ? 0.3 : 1)
    }
    case 'adventure':
      return twist * 0.3 + scenery * 0.45 + GRAVEL_LOVE[route.surface] * 0.25
    case 'touring': {
      const raw = twist * 0.2 + scenery * 0.5 + smooth * 0.3
      return raw * (route.surface === 'gravel' ? 0.4 : 1)
    }
  }
}

export function weatherWindow(conditions: ConditionsData | null, from: Date, to: Date): WeatherWindow | null {
  if (!conditions?.series?.start) return null
  const s = conditions.series
  const start = new Date(s.start).getTime()
  const i0 = Math.floor((from.getTime() - start) / 3_600_000)
  const i1 = Math.floor((to.getTime() - start) / 3_600_000)
  const idx: number[] = []
  for (let i = Math.max(0, i0); i <= Math.min(s.temp.length - 1, i1); i++) idx.push(i)
  if (!idx.length) return null
  const pick = (arr: number[]) => idx.map((i) => arr[i] ?? 0)
  const temps = pick(s.temp)
  const codes = pick(s.code)
  return {
    tempMin: Math.round(Math.min(...temps)),
    tempMax: Math.round(Math.max(...temps)),
    rainMax: Math.round(Math.max(...pick(s.rain))),
    gustMax: Math.round(Math.max(...pick(s.gust))),
    code: Math.max(...codes),
  }
}

function averageTraffic(route: RouteData, from: Date, minutes: number): number {
  const samples: number[] = []
  for (let m = 0; m <= minutes; m += 30) {
    const { day, hour } = localParts(addMinutes(from, m))
    samples.push(trafficAt(route.traffic, day, hour))
  }
  return samples.reduce((a, b) => a + b, 0) / samples.length
}

export function scoreRoute(input: ScoreInput): RouteScore {
  const { route, conditions, category, origin, leaveAt, budgetMin } = input
  const reasons: Reason[] = []
  const approachMin = approachMinutes(origin, route.waypoints[0])
  const rideStart = addMinutes(leaveAt, approachMin)
  const rideEnd = addMinutes(rideStart, route.rideMin)
  const totalMin = approachMin * 2 + route.rideMin
  const fits = totalMin <= budgetMin

  const fitRaw = bikeFit(route, category)
  const fit = fitRaw * 45
  if (fitRaw >= 0.7) reasons.push({ tone: 'good', text: 'Great match for your bike' })
  else if (fitRaw < 0.4) reasons.push({ tone: 'warn', text: 'Not really built for your bike' })
  if (route.surface === 'gravel' && category !== 'adventure') reasons.push({ tone: 'bad', text: 'Gravel roads' })

  const traffic = averageTraffic(route, rideStart, route.rideMin)
  const trafficPts = (1 - traffic) * 20
  if (traffic >= 0.6) reasons.push({ tone: 'bad', text: 'Heavy traffic expected' })
  else if (traffic >= 0.35) reasons.push({ tone: 'warn', text: 'Some traffic expected' })
  else reasons.push({ tone: 'good', text: 'Light traffic' })

  const weather = weatherWindow(conditions, rideStart, rideEnd)
  let weatherPts = 17
  let hazard = 1
  if (weather) {
    weatherPts = 25
    const windSensitive = category === 'sport' || category === 'naked'
    if (weather.rainMax >= 60) {
      weatherPts -= 25
      hazard *= 0.6
      reasons.push({ tone: 'bad', text: `${weather.rainMax}% chance of rain` })
    } else if (weather.rainMax >= 30) {
      weatherPts -= 10
      reasons.push({ tone: 'warn', text: `${weather.rainMax}% chance of rain` })
    }
    if (weather.gustMax >= 35) {
      weatherPts -= windSensitive ? 15 : 12
      if (weather.gustMax >= 40) hazard *= windSensitive ? 0.75 : 0.85
      reasons.push({ tone: 'bad', text: `Gusts to ${weather.gustMax} mph` })
    } else if (weather.gustMax >= 25) {
      weatherPts -= windSensitive ? 8 : 6
      reasons.push({ tone: 'warn', text: `Gusts to ${weather.gustMax} mph` })
    }
    if (weather.tempMin < 40) {
      weatherPts -= 10
      reasons.push({ tone: 'bad', text: `Cold, down to ${weather.tempMin}°F` })
    } else if (weather.tempMin < 50) {
      weatherPts -= 4
      reasons.push({ tone: 'warn', text: `Chilly, down to ${weather.tempMin}°F` })
    }
    if (weather.tempMax > 100) {
      weatherPts -= 8
      reasons.push({ tone: 'bad', text: `Hot, up to ${weather.tempMax}°F` })
    } else if (weather.tempMax > 95) {
      weatherPts -= 4
      reasons.push({ tone: 'warn', text: `Hot, up to ${weather.tempMax}°F` })
    }
    if (weatherPts >= 25) reasons.push({ tone: 'good', text: `Dry, ${weather.tempMin}–${weather.tempMax}°F` })
    weatherPts = Math.max(0, weatherPts)
  } else {
    reasons.push({ tone: 'warn', text: 'No forecast yet for this window' })
  }

  const [lng, lat] = route.waypoints[0]
  const sun = sunDay(rideStart, lat, lng)
  const darkStart = sun.sunset.getTime()
  const goldenFrom = sun.goldenStart.getTime()
  const startT = rideStart.getTime()
  const endT = rideEnd.getTime()
  const beforeSunrise = startT < sun.sunrise.getTime()
  const overlapStart = Math.max(darkStart, startT)
  const darkShare = endT > overlapStart ? (endT - overlapStart) / Math.max(1, endT - startT) : 0
  const afterDark = darkShare > 0.5 || beforeSunrise
  const goldenHour = startT < darkStart && endT > goldenFrom
  let lightPts = 6
  if (goldenHour && !afterDark) {
    lightPts = 10
    reasons.push({ tone: 'good', text: `Golden hour from ${clock(sun.goldenStart)}` })
  }
  if (afterDark) {
    lightPts = 0
    reasons.push({ tone: 'bad', text: route.traffic === 'rural' || route.traffic === 'tourist' ? 'Mostly after dark, watch for deer' : 'Mostly after dark' })
  } else if (darkShare > 0) {
    lightPts = Math.min(lightPts, 4)
    reasons.push({ tone: 'warn', text: `Sunset at ${clock(sun.sunset)}, finishes in the dark` })
  }

  if (!fits) reasons.unshift({ tone: 'bad', text: 'Needs more time than you have' })

  const trust = route.quality == null ? 1 : 0.55 + 0.45 * Math.min(1, route.quality / 70)
  if (route.quality != null) {
    if (route.quality < 50) reasons.push({ tone: 'warn', text: `Rider route, AI review rated it ${route.quality}/100` })
    else if (route.quality >= 75) reasons.push({ tone: 'good', text: `Rider route, AI review rated it ${route.quality}/100` })
  }
  const score = Math.round(Math.max(0, Math.min(100, (fit + trafficPts + weatherPts + lightPts) * hazard * trust)))
  return {
    slug: route.slug,
    score,
    fits,
    approachMin,
    totalMin,
    rideStart,
    rideEnd,
    traffic,
    weather,
    goldenHour,
    afterDark,
    parts: { fit: Math.round(fit), traffic: Math.round(trafficPts), weather: Math.round(weatherPts), light: lightPts },
    reasons,
  }
}

export type SortMode = 'best' | 'bike' | 'closest' | 'quiet'

export const SORTS: Array<{ id: SortMode; label: string; pick: string }> = [
  { id: 'best', label: 'Best overall', pick: 'Best pick right now' },
  { id: 'bike', label: 'Best for my bike', pick: 'Best for your bike' },
  { id: 'closest', label: 'Closest to me', pick: 'Closest pick right now' },
  { id: 'quiet', label: 'Least traffic', pick: 'Quietest pick right now' },
]

const SORT_KEY: Record<SortMode, (r: RouteScore) => number> = {
  best: (r) => -r.score,
  bike: (r) => -r.parts.fit,
  closest: (r) => r.approachMin,
  quiet: (r) => r.traffic,
}

export function rankRoutes(inputs: ScoreInput[], modes: SortMode[] = ['best']): RouteScore[] {
  const scored = inputs.map(scoreRoute)
  const points = new Map<string, number>()
  for (const m of modes) {
    scored
      .filter((r) => r.fits)
      .sort((a, b) => SORT_KEY[m](a) - SORT_KEY[m](b) || b.score - a.score)
      .forEach((r, i) => points.set(r.slug, (points.get(r.slug) ?? 0) + i))
  }
  return scored.sort((a, b) => Number(b.fits) - Number(a.fits) || (points.get(a.slug) ?? 0) - (points.get(b.slug) ?? 0) || b.score - a.score)
}

export const BUDGETS = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 120, label: '2 hours' },
  { minutes: 180, label: '3 hours' },
  { minutes: 300, label: 'Half day' },
  { minutes: 540, label: 'Full day' },
] as const

export function weatherLabel(code: number): string {
  if (code >= 95) return 'Thunderstorms'
  if (code >= 80) return 'Showers'
  if (code >= 71) return 'Snow'
  if (code >= 61) return 'Rain'
  if (code >= 51) return 'Drizzle'
  if (code >= 45) return 'Fog'
  if (code >= 3) return 'Overcast'
  if (code >= 1) return 'Partly cloudy'
  return 'Clear'
}
