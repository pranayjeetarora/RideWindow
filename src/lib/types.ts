export type Surface = 'smooth' | 'rough' | 'gravel'
export type TrafficPattern = 'metro' | 'exurb' | 'rural' | 'tourist'
export type LngLat = [number, number]
export type RoadUse = 'highways' | 'tolls' | 'ferries'

export interface RouteData {
  slug: string
  name: string
  region: string
  summary: string
  heads: string
  waypoints: LngLat[]
  distanceMi: number
  rideMin: number
  twist: number
  scenery: number
  surface: Surface
  traffic: TrafficPattern
  shapeReady?: boolean
  source?: string
  ownerId?: string
  declared?: RoadUse[]
  detected?: RoadUse[]
  roadsChecked?: boolean
  createdBy?: string
  quality?: number
  review?: string
}

export interface WeatherSeries {
  start: string
  temp: number[]
  rain: number[]
  gust: number[]
  code: number[]
}

export interface ConditionsData {
  routeSlug: string
  fetchedAt: string
  series: WeatherSeries
}

export interface SpotData {
  name: string
  note: string
  lat: number
  lng: number
  facing: number
  region: string
  photoUrl?: string
  photoCredit?: string
  photoLink?: string
  source?: string
}

export interface Origin {
  id: string
  label: string
  lat: number
  lng: number
}
