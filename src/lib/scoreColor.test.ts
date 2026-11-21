import { describe, expect, it } from 'vitest'
import { scoreColor } from './scoreColor'

const hue = (c: string) => Number(/hsl\((\d+)/.exec(c)![1])

describe('scoreColor', () => {
  it('runs from red through orange to green as the score rises', () => {
    expect(hue(scoreColor(0))).toBe(0)
    expect(hue(scoreColor(50))).toBeGreaterThan(20)
    expect(hue(scoreColor(50))).toBeLessThan(45)
    expect(hue(scoreColor(100))).toBeGreaterThan(120)
    expect(hue(scoreColor(25))).toBeLessThan(hue(scoreColor(50)))
    expect(hue(scoreColor(77))).toBeGreaterThan(hue(scoreColor(60)))
  })

  it('stays in range for scores outside 0 to 100', () => {
    expect(scoreColor(-20)).toBe(scoreColor(0))
    expect(scoreColor(150)).toBe(scoreColor(100))
  })
})
