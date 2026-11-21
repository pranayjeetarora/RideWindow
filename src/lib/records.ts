import type { ConditionsData, LngLat, RoadUse, RouteData, SpotData, WeatherSeries } from './types'

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value == null || value === '') return fallback
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }
  return value as T
}

function roadList(value: unknown): RoadUse[] {
  const found = String(value ?? '').split(',')
  return (['highways', 'tolls', 'ferries'] as const).filter((r) => found.includes(r))
}

export function toRoute(data: Record<string, unknown>): RouteData {
  return {
    slug: String(data.slug ?? ''),
    name: String(data.name ?? ''),
    region: String(data.region ?? ''),
    summary: String(data.summary ?? ''),
    heads: String(data.heads ?? ''),
    waypoints: parseJson<LngLat[]>(data.waypoints, []),
    distanceMi: Number(data.distanceMi ?? 0),
    rideMin: Number(data.rideMin ?? 0),
    twist: Number(data.twist ?? 0),
    scenery: Number(data.scenery ?? 0),
    surface: (data.surface as RouteData['surface']) ?? 'smooth',
    traffic: (data.traffic as RouteData['traffic']) ?? 'rural',
    shapeReady: Boolean(data.shapeReady),
    source: data.source ? String(data.source) : undefined,
    ownerId: data.ownerId ? String(data.ownerId) : undefined,
    quality: data.quality == null || data.quality === '' ? undefined : Number(data.quality),
    review: data.review ? String(data.review) : undefined,
    declared: roadList(data.declared),
    detected: roadList(data.detected),
    roadsChecked: Boolean(data.roadsChecked),
  }
}

export function toConditions(data: Record<string, unknown>): ConditionsData {
  return {
    routeSlug: String(data.routeSlug ?? ''),
    fetchedAt: String(data.fetchedAt ?? ''),
    series: parseJson<WeatherSeries>(data.series, { start: '', temp: [], rain: [], gust: [], code: [] }),
  }
}

export function toSpot(data: Record<string, unknown>): SpotData {
  return {
    name: String(data.name ?? ''),
    note: String(data.note ?? ''),
    lat: Number(data.lat ?? 0),
    lng: Number(data.lng ?? 0),
    facing: Number(data.facing ?? 0),
    region: String(data.region ?? ''),
    photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
    photoCredit: data.photoCredit ? String(data.photoCredit) : undefined,
    photoLink: data.photoLink ? String(data.photoLink) : undefined,
    source: data.source ? String(data.source) : undefined,
  }
}

export function routeToRecord(route: RouteData): Record<string, unknown> {
  return {
    slug: route.slug,
    name: route.name,
    region: route.region,
    summary: route.summary,
    heads: route.heads,
    waypoints: JSON.stringify(route.waypoints),
    distanceMi: route.distanceMi,
    rideMin: route.rideMin,
    twist: route.twist,
    scenery: route.scenery,
    surface: route.surface,
    traffic: route.traffic,
    shapeReady: 0,
    ...(route.declared?.length ? { declared: route.declared.join(',') } : {}),
    ...(route.quality != null ? { quality: route.quality, review: route.review ?? '' } : {}),
  }
}
