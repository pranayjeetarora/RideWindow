import { describe, expect, it } from 'vitest'
import { SEED_ROUTES, ORIGINS } from '../data/seed'
import { bikeFit, rankRoutes, scoreRoute, weatherWindow } from './score'
import type { ConditionsData, RouteData } from './types'

const dfw = ORIGINS[0]
const austin = ORIGINS[1]
const route = (slug: string): RouteData => SEED_ROUTES.find((r) => r.slug === slug)!

function series(start: Date, hours: number, over: Partial<{ temp: number; rain: number; gust: number; code: number }> = {}): ConditionsData {
  return {
    routeSlug: 'x',
    fetchedAt: start.toISOString(),
    series: {
      start: start.toISOString(),
      temp: Array(hours).fill(over.temp ?? 70),
      rain: Array(hours).fill(over.rain ?? 0),
      gust: Array(hours).fill(over.gust ?? 8),
      code: Array(hours).fill(over.code ?? 0),
    },
  }
}

const tuesdayMorning = new Date('2026-11-17T16:00:00Z')
const tuesdayRush = new Date('2026-11-17T22:30:00Z')
const saturdayMidday = new Date('2026-11-21T17:00:00Z')

describe('bikeFit', () => {
  it('prefers straighter roads for sport bikes, twisties for naked bikes and gravel for adventure bikes', () => {
    expect(bikeFit(route('ray-roberts-loop'), 'sport')).toBeGreaterThan(bikeFit(route('twisted-sisters'), 'sport'))
    expect(bikeFit(route('twisted-sisters'), 'naked')).toBeGreaterThan(bikeFit(route('ray-roberts-loop'), 'naked'))
    expect(bikeFit(route('lbj-grasslands'), 'adventure')).toBeGreaterThan(bikeFit(route('lbj-grasslands'), 'sport'))
    expect(bikeFit(route('lbj-grasslands'), 'sport')).toBeLessThan(0.3)
  })
})

describe('scoreRoute', () => {
  it('rules out routes that need more time than the rider has', () => {
    const r = scoreRoute({ route: route('twisted-sisters'), conditions: null, category: 'sport', origin: dfw, leaveAt: tuesdayMorning, budgetMin: 120 })
    expect(r.fits).toBe(false)
    expect(r.reasons[0].text).toMatch(/more time/)
  })

  it('penalizes commuter roads at rush hour', () => {
    const base = { route: route('grapevine-northshore'), category: 'cruiser' as const, origin: dfw, budgetMin: 120 }
    const calm = scoreRoute({ ...base, leaveAt: tuesdayMorning, conditions: series(tuesdayMorning, 48) })
    const rush = scoreRoute({ ...base, leaveAt: tuesdayRush, conditions: series(tuesdayMorning, 48) })
    expect(rush.traffic).toBeGreaterThan(calm.traffic)
    expect(rush.parts.traffic).toBeLessThan(calm.parts.traffic)
  })

  it('penalizes tourist roads on weekend middays', () => {
    const base = { route: route('devils-backbone'), category: 'sport' as const, origin: austin, budgetMin: 300, conditions: null }
    const weekday = scoreRoute({ ...base, leaveAt: tuesdayMorning })
    const weekend = scoreRoute({ ...base, leaveAt: saturdayMidday })
    expect(weekend.traffic).toBeGreaterThan(weekday.traffic)
  })

  it('drops the score for rain and strong gusts', () => {
    const base = { route: route('palo-pinto-fm4'), category: 'sport' as const, origin: dfw, leaveAt: tuesdayMorning, budgetMin: 300 }
    const dry = scoreRoute({ ...base, conditions: series(tuesdayMorning, 48) })
    const wet = scoreRoute({ ...base, conditions: series(tuesdayMorning, 48, { rain: 80, gust: 40, code: 63 }) })
    expect(wet.score).toBeLessThan(dry.score - 20)
    expect(wet.reasons.some((r) => r.tone === 'bad' && /rain/.test(r.text))).toBe(true)
  })

  it('flags rides that run past sunset', () => {
    const lateLeave = new Date('2026-11-17T22:00:00Z')
    const r = scoreRoute({ route: route('glen-rose-paluxy'), conditions: null, category: 'naked', origin: dfw, leaveAt: lateLeave, budgetMin: 300 })
    expect(r.reasons.some((x) => /dark/.test(x.text))).toBe(true)
  })
})

describe('weatherWindow', () => {
  it('summarizes only the hours inside the ride', () => {
    const c = series(tuesdayMorning, 6)
    c.series.temp = [50, 60, 70, 80, 90, 95]
    const w = weatherWindow(c, new Date(tuesdayMorning.getTime() + 3_600_000), new Date(tuesdayMorning.getTime() + 3 * 3_600_000))
    expect(w).toMatchObject({ tempMin: 60, tempMax: 80 })
  })

  it('returns null without a forecast', () => {
    expect(weatherWindow(null, tuesdayMorning, tuesdayMorning)).toBeNull()
  })
})

describe('local routes and sort modes', () => {
  const inputs = (origin: (typeof ORIGINS)[number], budgetMin: number) =>
    SEED_ROUTES.map((r) => ({ route: r, conditions: null, category: 'sport' as const, origin, leaveAt: tuesdayMorning, budgetMin }))

  it('every starting area has something that fits in 30 minutes', () => {
    for (const origin of ORIGINS) expect(rankRoutes(inputs(origin, 30))[0].fits).toBe(true)
  })

  it('best for my bike leads with the highest bike fit', () => {
    const bike = rankRoutes(inputs(dfw, 540), ['bike']).filter((r) => r.fits)
    expect(bike.map((r) => r.parts.fit)).toEqual([...bike.map((r) => r.parts.fit)].sort((a, b) => b - a))
  })

  it('combined options blend the rankings and fitting routes stay first', () => {
    const both = rankRoutes(inputs(dfw, 300), ['closest', 'quiet'])
    const firstMiss = both.findIndex((r) => !r.fits)
    expect(both.slice(firstMiss).every((r) => !r.fits)).toBe(true)
    const rank = (mode: 'closest' | 'quiet') => new Map(rankRoutes(inputs(dfw, 300), [mode]).map((r, i) => [r.slug, i]))
    const c = rank('closest')
    const q = rank('quiet')
    const blend = both.filter((r) => r.fits).map((r) => c.get(r.slug)! + q.get(r.slug)!)
    expect(blend[0]).toBeLessThanOrEqual(blend[blend.length - 1])
  })

  it('closest and least traffic lead with the right route', () => {
    const closest = rankRoutes(inputs(dfw, 300), ['closest']).filter((r) => r.fits)
    expect(closest.map((r) => r.approachMin)).toEqual([...closest.map((r) => r.approachMin)].sort((a, b) => a - b))
    const quiet = rankRoutes(inputs(dfw, 300), ['quiet']).filter((r) => r.fits)
    expect(quiet.map((r) => r.traffic)).toEqual([...quiet.map((r) => r.traffic)].sort((a, b) => a - b))
  })
})

describe('rankRoutes', () => {
  it('puts routes that fit the time budget first', () => {
    const ranked = rankRoutes(SEED_ROUTES.map((r) => ({ route: r, conditions: null, category: 'sport' as const, origin: dfw, leaveAt: tuesdayMorning, budgetMin: 120 })))
    const firstMiss = ranked.findIndex((r) => !r.fits)
    expect(firstMiss).toBeGreaterThan(0)
    expect(ranked.slice(firstMiss).every((r) => !r.fits)).toBe(true)
  })
})

describe('seed route data', () => {
  it('has unique slugs and usable waypoints for every route', () => {
    const slugs = SEED_ROUTES.map((r) => r.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(SEED_ROUTES.every((r) => r.waypoints.length >= 2 && r.rideMin > 0 && r.distanceMi > 0)).toBe(true)
  })

  it('includes several DFW area routes that avoid highways', () => {
    const quiet = SEED_ROUTES.filter((r) => ['decatur-forestburg-loop', 'fm51-weatherford-decatur', 'fm916-rio-vista-grandview'].includes(r.slug))
    expect(quiet).toHaveLength(3)
    expect(quiet.every((r) => !r.declared?.length)).toBe(true)
  })
})
