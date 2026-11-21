import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_PALETTE, PRESETS, SURFACES, hexToRgb, isHex, loadPalette, luminance, onAccent, paletteVars, readableAccent, setPalette } from './palette'

describe('palette math', () => {
  it('validates and converts hex colors', () => {
    expect(isHex('#ff8a1f')).toBe(true)
    expect(isHex('ff8a1f')).toBe(false)
    expect(isHex('#fff')).toBe(false)
    expect(hexToRgb('#ff8a1f')).toEqual([255, 138, 31])
  })

  it('picks readable text for light and dark accents', () => {
    expect(onAccent('#f5b83d')).toBe('#1a0d00')
    expect(onAccent('#ff8a1f')).toBe('#1a0d00')
    expect(onAccent('#ef4444')).toBe('#ffffff')
    expect(onAccent('#1d4ed8')).toBe('#ffffff')
  })

  it('lightens an accent that would vanish on a dark surface', () => {
    expect(luminance(readableAccent('#10203a'))).toBeGreaterThan(luminance('#10203a'))
    expect(readableAccent('#ff8a1f')).toBe('#ff8a1f')
  })
})

describe('paletteVars', () => {
  it('sets the accent, the surfaces and the glow for the default palette', () => {
    const v = paletteVars(DEFAULT_PALETTE)
    expect(v['--color-primary']).toBe('#ff8a1f')
    expect(v['--color-background']).toBe(SURFACES.asphalt.background)
    expect(v['--rw-glow']).toBe('255,138,31')
  })

  it('has presets that all produce a complete set of variables', () => {
    for (const p of PRESETS) {
      const v = paletteVars({ ...p.palette, mode: 'dark' })
      expect(Object.values(v).every((x) => x.length > 0)).toBe(true)
      expect(v['--color-card']).toBe(SURFACES[p.palette.surface].card)
    }
  })
})

describe('setPalette', () => {
  it('saves the palette before announcing it, so listeners read the new value', () => {
    const store = new Map<string, string>()
    const seen: string[] = []
    const listeners: Array<() => void> = []
    const fakeWindow = {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
      addEventListener: (_: string, fn: () => void) => void listeners.push(fn),
      dispatchEvent: () => {
        listeners.forEach((fn) => fn())
        return true
      },
    }
    const root = { style: { setProperty: () => undefined, colorScheme: '' }, dataset: {} as Record<string, string> }
    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', { documentElement: root })
    vi.stubGlobal('Event', class {})
    fakeWindow.addEventListener('rw-palette', () => seen.push(loadPalette().accent))
    setPalette({ accent: '#22d3c5', surface: 'forest', mode: 'dark' })
    vi.unstubAllGlobals()
    expect(seen).toEqual(['#22d3c5'])
  })
})

describe('light mode and the red palette', () => {
  it('swaps the surfaces and text colors in light mode', () => {
    const dark = paletteVars({ ...DEFAULT_PALETTE, mode: 'dark' })
    const light = paletteVars({ ...DEFAULT_PALETTE, mode: 'light' })
    expect(light['--color-background']).not.toBe(dark['--color-background'])
    expect(light['--color-foreground']).toBe('#1b1a17')
    expect(dark['--color-foreground']).toBe('#ecebe7')
    expect(luminance(light['--color-background'])).toBeGreaterThan(0.8)
    expect(luminance(dark['--color-background'])).toBeLessThan(0.05)
  })

  it('darkens a very light accent so it stays readable on a light surface', () => {
    expect(luminance(readableAccent('#a3e635', 'light'))).toBeLessThan(luminance('#a3e635'))
    expect(readableAccent('#a3e635', 'dark')).toBe('#a3e635')
  })

  it('offers a red preset and gives every accent a visible glow', () => {
    expect(PRESETS.some((p) => p.palette.accent === '#ef4444')).toBe(true)
    for (const p of PRESETS) {
      const alpha = Number(paletteVars({ ...p.palette, mode: 'dark' })['--rw-glow-a'])
      expect(alpha).toBeGreaterThanOrEqual(0.6)
    }
    expect(Number(paletteVars({ accent: '#8b7cff', surface: 'midnight', mode: 'dark' })['--rw-glow-a'])).toBeGreaterThan(0.6)
  })
})
