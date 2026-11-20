import { describe, expect, it } from 'vitest'
import { applyLimits, curvaturePerMile, fallbackReview, measure, parseReview } from './routeReview'
import { scoreRoute } from './score'
import type { LngLat, RouteData } from './types'

const straight: LngLat[] = Array.from({ length: 40 }, (_, i) => [-97 + i * 0.002, 32])
const zigzag: LngLat[] = Array.from({ length: 80 }, (_, i) => [-97 + i * 0.0006, 32 + (i % 2 ? 0.0008 : 0)])

describe('curvaturePerMile', () => {
  it('is near zero on a straight road and high on a zigzag', () => {
    expect(curvaturePerMile(straight)).toBeLessThan(5)
    expect(curvaturePerMile(zigzag)).toBeGreaterThan(150)
  })
})

describe('parseReview and limits', () => {
  it('parses JSON from model text and rejects junk', () => {
    const r = parseReview('Here: {"quality": 88, "twist": 0.9, "scenery": 0.8, "surface": "smooth", "note": "Great"}')
    expect(r?.quality).toBe(88)
    expect(parseReview('no json here')).toBeNull()
    expect(parseReview('{"quality":"x","twist":1,"scenery":1}')).toBeNull()
  })

  it('caps generous scores that the measured data does not support', () => {
    const facts = measure(straight, 2, 5)
    const out = applyLimits({ quality: 95, twist: 1, scenery: 0.9, surface: 'smooth', note: '' }, facts)
    expect(out.quality).toBeLessThanOrEqual(35)
    expect(out.twist).toBeLessThanOrEqual(facts.objectiveTwist + 0.15)
  })

  it('scores cautiously when the AI is unavailable', () => {
    expect(fallbackReview(measure(zigzag, 20, 40)).quality).toBeLessThanOrEqual(35)
  })
})

describe('scoreRoute with an AI quality rating', () => {
  const base: RouteData = {
    slug: 'x', name: 'x', region: 'DFW', summary: '', heads: '', waypoints: [[-96.95, 32.81], [-96.9, 32.85]],
    distanceMi: 20, rideMin: 40, twist: 0.8, scenery: 0.8, surface: 'smooth', traffic: 'rural',
  }
  const at = (route: RouteData) =>
    scoreRoute({ route, conditions: null, category: 'sport', origin: { lat: 32.81, lng: -96.95 }, leaveAt: new Date('2026-11-17T15:00:00Z'), budgetMin: 300 })

  it('marks a low rated rider route down and leaves unrated routes alone', () => {
    const unrated = at(base)
    const low = at({ ...base, quality: 30 })
    const high = at({ ...base, quality: 90 })
    expect(low.score).toBeLessThan(unrated.score)
    expect(high.score).toBeGreaterThan(low.score)
    expect(low.reasons.some((r) => /AI review/.test(r.text))).toBe(true)
  })
})
