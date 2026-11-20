import { afterEach, describe, expect, it, vi } from 'vitest'
import { inferTraffic, parseCoords, previewRoute, searchPlaces } from './routeDraft'

afterEach(() => vi.unstubAllGlobals())

describe('inferTraffic', () => {
  it('uses distance from the starting areas', () => {
    expect(inferTraffic(32.8, -96.95)).toBe('metro')
    expect(inferTraffic(33.2, -97.5)).toBe('exurb')
    expect(inferTraffic(29.7, -100)).toBe('rural')
  })
})

describe('searchPlaces', () => {
  it('turns Photon features into labels', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({
        features: [{ properties: { name: 'Grapevine Lake', city: 'Flower Mound', state: 'Texas' }, geometry: { coordinates: [-97.11, 32.99] } }],
      }),
    }))
    expect(await searchPlaces('grape')).toEqual([{ label: 'Grapevine Lake, Flower Mound, Texas', lng: -97.11, lat: 32.99 }])
  })
})

describe('previewRoute', () => {
  it('returns miles, minutes and a path, and rejects when no road is found', async () => {
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({ code: 'Ok', routes: [{ distance: 16093.4, duration: 1200, geometry: { coordinates: [[-97, 32], [-97.1, 32.1]] } }] }),
    }))
    const r = await previewRoute([[-97, 32], [-97.1, 32.1]])
    expect(r.miles).toBeCloseTo(10, 1)
    expect(r.minutes).toBe(20)
    expect(r.path).toHaveLength(2)
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ code: 'NoRoute' }) }))
    await expect(previewRoute([[-97, 32], [-97.1, 32.1]])).rejects.toThrow()
  })
})

describe('parseCoords', () => {
  it('reads latitude and longitude in common formats and fixes a missing minus sign', () => {
    expect(parseCoords('32.95, -97.10')).toMatchObject({ lat: 32.95, lng: -97.1 })
    expect(parseCoords('32.95 -97.10')).toMatchObject({ lat: 32.95, lng: -97.1 })
    expect(parseCoords('32.95, 97.10')).toMatchObject({ lat: 32.95, lng: -97.1 })
    expect(parseCoords('32°54\'27.08"N 96°54\'16.42"W')).toMatchObject({ lat: 32.90752, lng: -96.90456 })
    expect(parseCoords('(32°54\'48.10"N 96°52\'17.91"W)')).toMatchObject({ lat: 32.91336, lng: -96.87164 })
    expect(parseCoords('96°54\'16.42"W 32°54\'27.08"N')).toMatchObject({ lat: 32.90752, lng: -96.90456 })
    expect(parseCoords('32.9075 N, 96.9046 W')).toMatchObject({ lat: 32.9075, lng: -96.9046 })
    expect(parseCoords('Grapevine Lake')).toBeNull()
    expect(parseCoords('120, -97')).toBeNull()
  })
})
