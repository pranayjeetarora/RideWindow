import { describe, expect, it } from 'vitest'
import { decodePolyline6 } from './avoidRoute'
import { directionsToUrl, googleMapsUrl } from './geo'

describe('decodePolyline6', () => {
  it('decodes a known precision 6 line', () => {
    const pts = decodePolyline6('_izlhA~rlgdF_{geC~ywl@')
    expect(pts).toHaveLength(2)
    expect(pts[0][0]).toBeCloseTo(-120.2, 5)
    expect(pts[0][1]).toBeCloseTo(38.5, 5)
    expect(pts[1][1]).toBeCloseTo(40.7, 5)
  })
})

describe('googleMapsUrl avoid', () => {
  const wp: Array<[number, number]> = [[-97, 32], [-97.2, 32.2], [-97.4, 32.4]]
  it('adds avoid only when asked', () => {
    expect(googleMapsUrl(wp)).not.toContain('avoid')
    expect(googleMapsUrl(wp)).not.toContain('origin=')
    expect(decodeURIComponent(googleMapsUrl(wp, ['highways', 'tolls']))).toContain('avoid=highways|tolls')
  })
})

describe('directionsToUrl', () => {
  it('sets only the destination so Google starts from the rider current location', () => {
    const url = new URL(directionsToUrl(32.90916, -96.93261))
    expect(url.searchParams.get('destination')).toBe('32.90916,-96.93261')
    expect(url.searchParams.has('origin')).toBe(false)
    expect(url.searchParams.has('waypoints')).toBe(false)
  })
})
