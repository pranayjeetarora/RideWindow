export type SurfaceId = 'asphalt' | 'midnight' | 'forest' | 'plum' | 'espresso'

interface Surface {
  label: string
  background: string
  card: string
  popover: string
  secondary: string
  muted: string
  accent: string
}

export const SURFACES: Record<SurfaceId, Surface> = {
  asphalt: { label: 'Asphalt', background: '#0b0c0e', card: '#14161a', popover: '#181a1f', secondary: '#1d2025', muted: '#1a1c21', accent: '#23262c' },
  midnight: { label: 'Midnight', background: '#070b14', card: '#0e1524', popover: '#121a2c', secondary: '#172036', muted: '#131b2e', accent: '#1c2740' },
  forest: { label: 'Forest', background: '#08100c', card: '#0f1a14', popover: '#132019', secondary: '#182a20', muted: '#14221b', accent: '#1d3228' },
  plum: { label: 'Plum', background: '#0f0a14', card: '#181020', popover: '#1d1427', secondary: '#251a31', muted: '#1f162a', accent: '#2c2039' },
  espresso: { label: 'Espresso', background: '#120d09', card: '#1c1510', popover: '#221a14', secondary: '#2b2119', muted: '#241c15', accent: '#33281f' },
}

export const ACCENTS = [
  { id: 'sodium', label: 'Sodium', hex: '#ff8a1f' },
  { id: 'sunset', label: 'Sunset', hex: '#ff4d8d' },
  { id: 'gold', label: 'Desert gold', hex: '#f5b83d' },
  { id: 'teal', label: 'Ocean', hex: '#22d3c5' },
  { id: 'lime', label: 'Lime', hex: '#a3e635' },
  { id: 'violet', label: 'Violet', hex: '#8b7cff' },
  { id: 'sky', label: 'Sky', hex: '#38bdf8' },
  { id: 'red', label: 'Redline', hex: '#ef4444' },
] as const

export interface Palette {
  accent: string
  surface: SurfaceId
}

export const DEFAULT_PALETTE: Palette = { accent: '#ff8a1f', surface: 'asphalt' }

export const PRESETS: Array<{ id: string; label: string; palette: Palette }> = [
  { id: 'asphalt', label: 'Asphalt', palette: { accent: '#ff8a1f', surface: 'asphalt' } },
  { id: 'sunset', label: 'Sunset strip', palette: { accent: '#ff4d8d', surface: 'plum' } },
  { id: 'desert', label: 'Desert run', palette: { accent: '#f5b83d', surface: 'espresso' } },
  { id: 'ocean', label: 'Gulf coast', palette: { accent: '#22d3c5', surface: 'midnight' } },
  { id: 'forest', label: 'Piney woods', palette: { accent: '#a3e635', surface: 'forest' } },
  { id: 'neon', label: 'Night neon', palette: { accent: '#8b7cff', surface: 'midnight' } },
]

const KEY = 'rw:palette'

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function readableAccent(hex: string): string {
  if (luminance(hex) >= 0.2) return hex
  const [r, g, b] = hexToRgb(hex)
  return toHex([r + (255 - r) * 0.4, g + (255 - g) * 0.4, b + (255 - b) * 0.4])
}

export function onAccent(hex: string): string {
  return luminance(hex) > 0.4 ? '#1a0d00' : '#ffffff'
}

export function paletteVars(p: Palette): Record<string, string> {
  const accent = readableAccent(p.accent)
  const s = SURFACES[p.surface] ?? SURFACES.asphalt
  return {
    '--color-primary': accent,
    '--color-ring': accent,
    '--color-primary-foreground': onAccent(accent),
    '--color-background': s.background,
    '--color-shell': s.background,
    '--color-card': s.card,
    '--color-shell-panel': s.card,
    '--color-popover': s.popover,
    '--color-secondary': s.secondary,
    '--color-muted': s.muted,
    '--color-accent': s.accent,
    '--rw-glow': hexToRgb(accent).join(','),
  }
}

export function applyPalette(p: Palette): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  for (const [name, value] of Object.entries(paletteVars(p))) root.style.setProperty(name, value)
  window.dispatchEvent(new Event('rw-palette'))
}

export function loadPalette(): Palette {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_PALETTE
    const v = JSON.parse(raw) as Partial<Palette>
    return { accent: isHex(v.accent) ? v.accent : DEFAULT_PALETTE.accent, surface: v.surface && v.surface in SURFACES ? v.surface : DEFAULT_PALETTE.surface }
  } catch {
    return DEFAULT_PALETTE
  }
}

export function savePalette(p: Palette): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    return
  }
}

export function setPalette(p: Palette): void {
  savePalette(p)
  applyPalette(p)
}

export function accentColor(): string {
  if (typeof document === 'undefined') return DEFAULT_PALETTE.accent
  const v = getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim()
  return isHex(v) ? v : DEFAULT_PALETTE.accent
}
