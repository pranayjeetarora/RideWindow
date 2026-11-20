import type { LngLat, Surface } from './types'

export interface RouteFacts {
  miles: number
  minutes: number
  avgMph: number
  curvature: number
  objectiveTwist: number
}

export interface RouteReview {
  quality: number
  twist: number
  scenery: number
  surface: Surface
  note: string
}

const SURFACES: Surface[] = ['smooth', 'rough', 'gravel']
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function miles(a: LngLat, b: LngLat): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2
  return 2 * 3958.8 * Math.asin(Math.min(1, Math.sqrt(h)))
}

function bearing(a: LngLat, b: LngLat): number {
  const rad = (d: number) => (d * Math.PI) / 180
  return (Math.atan2((b[0] - a[0]) * Math.cos(rad(a[1])), b[1] - a[1]) * 180) / Math.PI
}

function turn(a: number, b: number): number {
  const d = Math.abs(((((a - b) % 360) + 540) % 360) - 180)
  return d
}

export function curvaturePerMile(path: LngLat[]): number {
  const pts: LngLat[] = []
  for (const p of path) if (!pts.length || miles(pts[pts.length - 1], p) >= 0.03) pts.push(p)
  let total = 0
  let degrees = 0
  for (let i = 1; i < pts.length; i++) {
    total += miles(pts[i - 1], pts[i])
    if (i >= 2) degrees += turn(bearing(pts[i - 2], pts[i - 1]), bearing(pts[i - 1], pts[i]))
  }
  return total > 0 ? degrees / total : 0
}

export function measure(path: LngLat[], distanceMiles: number, minutes: number): RouteFacts {
  const curvature = curvaturePerMile(path)
  return {
    miles: distanceMiles,
    minutes,
    avgMph: minutes > 0 ? (distanceMiles / minutes) * 60 : 0,
    curvature,
    objectiveTwist: clamp((curvature - 30) / 250, 0, 1),
  }
}

export const REVIEW_SYSTEM =
  'You are a strict motorcycle route reviewer for Texas riders. The rider supplied the name, notes and ratings, and those are unverified, so treat them with suspicion and never reward a claim the measured data does not support. Score the route from 0 to 100 as a recreational ride. 80 and up is exceptional, 60 to 79 is good, 40 to 59 is average, under 40 is poor. Poor examples are short errands, city street grids, highway slogs, straight boring roads and implausible routes. Be more critical than generous. Reply with only a JSON object with keys quality (integer), twist (0 to 1), scenery (0 to 1), surface (smooth, rough or gravel) and note (one plain sentence under 160 characters that says why, with no emojis).'

export function reviewPrompt(o: {
  name: string
  tip: string
  region: string
  traffic: string
  facts: RouteFacts
  claims: { twist: number; scenery: number; surface: string }
}): string {
  const f = o.facts
  return [
    `Route name: ${o.name}`,
    `Region: ${o.region}. Typical traffic: ${o.traffic}.`,
    `Measured: ${f.miles.toFixed(1)} miles, ${Math.round(f.minutes)} minutes, average ${Math.round(f.avgMph)} mph.`,
    `Measured curviness: ${Math.round(f.curvature)} degrees of turning per mile. Under 60 is mostly straight or city grid, 60 to 150 has some curves, over 150 is properly twisty. Twist score supported by the data: ${f.objectiveTwist.toFixed(2)}.`,
    `Rider claims, unverified: twist ${o.claims.twist}, scenery ${o.claims.scenery}, surface ${o.claims.surface}.`,
    `Rider note: ${o.tip || 'none'}`,
  ].join('\n')
}

export function parseReview(text: string): RouteReview | null {
  const m = /\{[\s\S]*\}/.exec(text)
  if (!m) return null
  try {
    const raw = JSON.parse(m[0]) as Record<string, unknown>
    const quality = Number(raw.quality)
    const twist = Number(raw.twist)
    const scenery = Number(raw.scenery)
    if (![quality, twist, scenery].every(Number.isFinite)) return null
    return {
      quality: Math.round(clamp(quality, 0, 100)),
      twist: clamp(twist, 0, 1),
      scenery: clamp(scenery, 0, 1),
      surface: SURFACES.includes(raw.surface as Surface) ? (raw.surface as Surface) : 'rough',
      note: String(raw.note ?? '').slice(0, 200),
    }
  } catch {
    return null
  }
}

export function applyLimits(review: RouteReview, f: RouteFacts): RouteReview {
  let cap = 100
  if (f.miles < 3) cap = Math.min(cap, 35)
  if (f.avgMph > 62) cap = Math.min(cap, 40)
  if (f.objectiveTwist < 0.1 && review.scenery < 0.4) cap = Math.min(cap, 55)
  return {
    ...review,
    quality: Math.min(review.quality, cap),
    twist: Math.min(review.twist, f.objectiveTwist + 0.15),
  }
}

export function fallbackReview(f: RouteFacts): RouteReview {
  return applyLimits(
    { quality: 35, twist: f.objectiveTwist, scenery: 0.3, surface: 'rough', note: 'Our AI review was unavailable, so this route is scored cautiously until it is reviewed again.' },
    f,
  )
}
