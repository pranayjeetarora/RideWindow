import { describe, expect, it } from 'vitest'
import { rankSpots, resolveTime, spotTraffic } from './spotRank'
import { lightAt, sunDay } from './sun'
import { hhmm, todayAt } from './time'

const dallas = { lat: 32.78, lng: -96.8 }
const noon = new Date('2026-11-18T18:00:00Z')

describe('todayAt', () => {
  it('builds a Central time on the same day and round trips', () => {
    expect(hhmm(todayAt(noon, '18:30')!)).toBe('18:30')
    expect(hhmm(todayAt(noon, '02:05')!)).toBe('02:05')
    expect(todayAt(noon, 'nope')).toBeNull()
  })
})

describe('resolveTime', () => {
  it('maps presets to the sun times and falls back to sunset', () => {
    const day = sunDay(noon, dallas.lat, dallas.lng)
    expect(resolveTime('sunrise', day, noon)).toBe(day.sunrise)
    expect(resolveTime('golden', day, noon)).toBe(day.goldenStart)
    expect(resolveTime('bad', day, noon)).toBe(day.sunset)
  })
})

describe('lightAt', () => {
  it('is dark at midnight and warm when the sun is low behind the camera', () => {
    expect(lightAt(270, dallas.lat, dallas.lng, new Date('2026-11-19T06:00:00Z')).score).toBe(0)
    const day = sunDay(noon, dallas.lat, dallas.lng)
    const behind = lightAt((day.sunsetAzimuth + 180) % 360, dallas.lat, dallas.lng, day.goldenStart)
    const into = lightAt(day.sunsetAzimuth, dallas.lat, dallas.lng, day.goldenStart)
    expect(behind.score).toBeGreaterThan(into.score)
  })
})

describe('rankSpots', () => {
  const day = sunDay(noon, dallas.lat, dallas.lng)
  const spots = [
    { id: 'near-front', lat: 32.8, lng: -96.8, facing: day.sunsetAzimuth, tonight: true },
    { id: 'far-behind', lat: 30.3, lng: -97.7, facing: (day.sunsetAzimuth + 180) % 360, tonight: true },
  ]
  const routes = [{ lat: 32.8, lng: -96.8, traffic: 'metro' as const }]

  it('closest puts the nearer spot first and time puts the better light first', () => {
    const base = { from: dallas, at: day.goldenStart, routes }
    expect(rankSpots(spots, { ...base, modes: ['closest'] })[0]).toBe('near-front')
    expect(rankSpots(spots, { ...base, modes: ['time'] })[0]).toBe('far-behind')
  })

  it('uses the nearest route for traffic', () => {
    expect(spotTraffic(dallas, [], noon)).toBe(0.3)
    expect(spotTraffic(dallas, routes, noon)).toBeGreaterThan(0)
  })
})
