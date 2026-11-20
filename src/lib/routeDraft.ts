import { ORIGINS } from '../data/seed'
import { milesBetween } from './geo'
import type { LngLat, TrafficPattern } from './types'

export interface Place {
  label: string
  lng: number
  lat: number
}

export interface RoutePreview {
  path: LngLat[]
  miles: number
  minutes: number
}

interface PhotonFeature {
  properties: { name?: string; street?: string; housenumber?: string; city?: string; state?: string }
  geometry: { coordinates: [number, number] }
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ q: query, limit: '5', lat: '31.2', lon: '-97.6', bbox: '-106.7,25.8,-93.5,36.6' })
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, { signal })
  if (!res.ok) throw new Error(`photon ${res.status}`)
  const body = (await res.json()) as { features: PhotonFeature[] }
  return body.features.map((f) => {
    const p = f.properties
    const first = p.name ?? [p.housenumber, p.street].filter(Boolean).join(' ')
    return { label: [first, p.city, p.state].filter(Boolean).join(', '), lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }
  })
}

const DMS = /(-?\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:\.\d+)?)\s*(?:["″”]|'')?\s*([NSEW])?/gi
const DEGREES = /(-?\d{1,3}(?:\.\d+)?)\s*[°º]?\s*([NSEW])/gi
const PLAIN = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/

interface Part {
  value: number
  hemi: string | undefined
}

function parts(text: string, pattern: RegExp, read: (m: RegExpExecArray) => Part): Part[] {
  return [...text.matchAll(new RegExp(pattern.source, pattern.flags))].map((m) => read(m))
}

function toPlace(pair: Part[]): Place | null {
  if (pair.length !== 2) return null
  const hemis = pair.map((p) => p.hemi?.toUpperCase())
  const swapped = hemis[0] === 'E' || hemis[0] === 'W' || hemis[1] === 'N' || hemis[1] === 'S'
  const [latPart, lngPart] = swapped ? [pair[1], pair[0]] : pair
  const signed = (p: Part) => (p.hemi && 'SW'.includes(p.hemi.toUpperCase()) ? -Math.abs(p.value) : p.value)
  const lat = signed(latPart)
  let lng = signed(lngPart)
  if (!lngPart.hemi && lng > 0 && lng < 180) lng = -lng
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  const la = Number(lat.toFixed(5))
  const ln = Number(lng.toFixed(5))
  return { label: `${la.toFixed(5)}, ${ln.toFixed(5)}`, lat: la, lng: ln }
}

export function parseCoords(text: string): Place | null {
  const dms = parts(text, DMS, (m) => {
    const deg = Number(m[1])
    const sign = m[1].startsWith('-') ? -1 : 1
    return { value: sign * (Math.abs(deg) + Number(m[2]) / 60 + Number(m[3]) / 3600), hemi: m[4] }
  })
  if (dms.length === 2) return toPlace(dms)
  const deg = parts(text, DEGREES, (m) => ({ value: Number(m[1]), hemi: m[2] }))
  if (deg.length === 2) return toPlace(deg)
  const plain = PLAIN.exec(text)
  return plain ? toPlace([{ value: Number(plain[1]), hemi: undefined }, { value: Number(plain[2]), hemi: undefined }]) : null
}

export async function resolvePlace(text: string, signal?: AbortSignal): Promise<Place | null> {
  const coords = parseCoords(text)
  if (coords) return coords
  if (text.trim().length < 2) return null
  return (await searchPlaces(text.trim(), signal))[0] ?? null
}

function sample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items
  const step = (items.length - 1) / (max - 1)
  return Array.from({ length: max }, (_, i) => items[Math.round(i * step)])
}

export async function previewRoute(waypoints: LngLat[], signal?: AbortSignal): Promise<RoutePreview> {
  const coords = waypoints.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';')
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, { signal })
  if (!res.ok) throw new Error(`osrm ${res.status}`)
  const body = (await res.json()) as { code: string; routes?: Array<{ distance: number; duration: number; geometry: { coordinates: LngLat[] } }> }
  const route = body.routes?.[0]
  if (body.code !== 'Ok' || !route) throw new Error(`osrm ${body.code}`)
  return { path: sample(route.geometry.coordinates, 400), miles: route.distance / 1609.34, minutes: route.duration / 60 }
}

export function inferTraffic(lat: number, lng: number): TrafficPattern {
  const nearest = Math.min(...ORIGINS.map((o) => milesBetween({ lat, lng }, o)))
  return nearest <= 25 ? 'metro' : nearest <= 60 ? 'exurb' : 'rural'
}

export const TWIST_LEVELS = [
  { label: 'Mostly straight', value: 0.2 },
  { label: 'Some curves', value: 0.5 },
  { label: 'Twisty', value: 0.85 },
] as const

export const SCENERY_LEVELS = [
  { label: 'Plain', value: 0.3 },
  { label: 'Nice views', value: 0.55 },
  { label: 'Spectacular', value: 0.85 },
] as const
