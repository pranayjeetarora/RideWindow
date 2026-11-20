import { describe, expect, it } from 'vitest'
import { angleGap, spotVerdict, sunDay } from './sun'
import { clock } from './time'

describe('sunDay', () => {
  it('matches the published Dallas sunset within a few minutes', () => {
    const day = sunDay(new Date('2026-11-18T18:00:00Z'), 32.7767, -96.797)
    const [h, rest] = clock(day.sunset).split(':')
    const minutes = Number(h) * 60 + Number(rest.slice(0, 2))
    expect(Math.abs(minutes - (5 * 60 + 22))).toBeLessThanOrEqual(5)
    expect(day.sunsetAzimuth).toBeGreaterThan(235)
    expect(day.sunsetAzimuth).toBeLessThan(255)
  })

  it('uses the local calendar day for late evening times', () => {
    const evening = sunDay(new Date('2026-11-19T03:30:00Z'), 32.7767, -96.797)
    const afternoon = sunDay(new Date('2026-11-18T20:00:00Z'), 32.7767, -96.797)
    expect(Math.abs(evening.sunset.getTime() - afternoon.sunset.getTime())).toBeLessThan(60_000)
  })
})

describe('spotVerdict', () => {
  const date = new Date('2026-11-18T18:00:00Z')
  it('calls a west-facing spot a sunset backdrop', () => {
    expect(spotVerdict(250, 32.6, -97.0, date).light).toBe('sunset-backdrop')
  })
  it('calls an east-facing spot golden light on the bike', () => {
    expect(spotVerdict(70, 32.6, -97.0, date).light).toBe('golden-on-bike')
  })
  it('calls a north-facing spot side light', () => {
    expect(spotVerdict(0, 32.6, -97.0, date).light).toBe('anytime')
  })
})

describe('angleGap', () => {
  it('wraps around north', () => {
    expect(angleGap(350, 10)).toBe(20)
    expect(angleGap(10, 350)).toBe(20)
  })
})
