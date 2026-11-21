export type SurfaceId = 'asphalt' | 'midnight' | 'forest' | 'plum' | 'espresso' | 'ember'
export type Mode = 'dark' | 'light'

interface Tones {
  label: string
  background: string
  card: string
  popover: string
  secondary: string
  muted: string
  accent: string
}

export const SURFACES: Record<SurfaceId, Tones> = {
  asphalt: { label: 'Asphalt', background: '#0b0c0e', card: '#14161a', popover: '#181a1f', secondary: '#1d2025', muted: '#1a1c21', accent: '#23262c' },
  midnight: { label: 'Midnight', background: '#070b14', card: '#0e1524', popover: '#121a2c', secondary: '#172036', muted: '#131b2e', accent: '#1c2740' },
  forest: { label: 'Forest', background: '#08100c', card: '#0f1a14', popover: '#132019', secondary: '#182a20', muted: '#14221b', accent: '#1d3228' },
  plum: { label: 'Plum', background: '#0f0a14', card: '#181020', popover: '#1d1427', secondary: '#251a31', muted: '#1f162a', accent: '#2c2039' },
  espresso: { label: 'Espresso', background: '#120d09', card: '#1c1510', popover: '#221a14', secondary: '#2b2119', muted: '#241c15', accent: '#33281f' },
  ember: { label: 'Ember', background: '#0e0808', card: '#1a1010', popover: '#201414', secondary: '#2a1919', muted: '#231515', accent: '#321e1e' },
}

const LIGHT: Record<SurfaceId, Omit<Tones, 'label'>> = {
  asphalt: { background: '#f5f4f1', card: '#ffffff', popover: '#ffffff', secondary: '#ebe9e4', muted: '#efede9', accent: '#e4e1da' },
  midnight: { background: '#f1f4fa', card: '#ffffff', popover: '#ffffff', secondary: '#e5eaf4', muted: '#eaeef7', accent: '#dde4f1' },
  forest: { background: '#f1f6f2', card: '#ffffff', popover: '#ffffff', secondary: '#e3ede6', muted: '#e9f1eb', accent: '#d8e6dc' },
  plum: { background: '#f7f2fa', card: '#ffffff', popover: '#ffffff', secondary: '#eee4f5', muted: '#f1e9f6', accent: '#e6d9ef' },
  espresso: { background: '#f8f3ee', card: '#ffffff', popover: '#ffffff', secondary: '#efe5db', muted: '#f2eae1', accent: '#e8dccf' },
  ember: { background: '#faf2f2', card: '#ffffff', popover: '#ffffff', secondary: '#f3e3e3', muted: '#f6eaea', accent: '#ecd7d7' },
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
  mode: Mode
}

export const DEFAULT_PALETTE: Palette = { accent: '#ff8a1f', surface: 'asphalt', mode: 'dark' }

export const PRESETS: Array<{ id: string; label: string; palette: Omit<Palette, 'mode'> }> = [
  { id: 'asphalt', label: 'Asphalt', palette: { accent: '#ff8a1f', surface: 'asphalt' } },
  { id: 'redline', label: 'Redline', palette: { accent: '#ef4444', surface: 'ember' } },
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

export function readableAccent(hex: string, mode: Mode = 'dark'): string {
  const [r, g, b] = hexToRgb(hex)
  if (mode === 'dark') {
    if (luminance(hex) >= 0.2) return hex
    return toHex([r + (255 - r) * 0.4, g + (255 - g) * 0.4, b + (255 - b) * 0.4])
  }
  if (luminance(hex) <= 0.5) return hex
  return toHex([r * 0.7, g * 0.7, b * 0.7])
}

export function onAccent(hex: string): string {
  return luminance(hex) > 0.35 ? '#1a0d00' : '#ffffff'
}

export function paletteVars(p: Palette): Record<string, string> {
  const mode = p.mode === 'light' ? 'light' : 'dark'
  const accent = readableAccent(p.accent, mode)
  const surface = SURFACES[p.surface] ? p.surface : 'asphalt'
  const t = mode === 'light' ? LIGHT[surface] : SURFACES[surface]
  const fg = mode === 'light' ? '#1b1a17' : '#ecebe7'
  const glowAlpha = luminance(accent) < 0.3 ? 0.85 : 0.6
  return {
    '--color-primary': accent,
    '--color-ring': accent,
    '--color-primary-foreground': onAccent(accent),
    '--color-background': t.background,
    '--color-shell': t.background,
    '--color-card': t.card,
    '--color-shell-panel': t.card,
    '--color-popover': t.popover,
    '--color-secondary': t.secondary,
    '--color-muted': t.muted,
    '--color-accent': t.accent,
    '--color-foreground': fg,
    '--color-card-foreground': fg,
    '--color-popover-foreground': fg,
    '--color-secondary-foreground': fg,
    '--color-accent-foreground': fg,
    '--color-muted-foreground': mode === 'light' ? '#6a6963' : '#9b9a94',
    '--color-border': mode === 'light' ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.08)',
    '--color-input': mode === 'light' ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.12)',
    '--rw-glow': hexToRgb(accent).join(','),
    '--rw-glow-a': String(glowAlpha),
    '--rw-dot': mode === 'light' ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.035)',
    '--rw-shade': mode === 'light' ? 'rgba(30, 30, 40, 0.14)' : 'rgba(0, 0, 0, 0.35)',
  }
}

export function applyPalette(p: Palette): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  for (const [name, value] of Object.entries(paletteVars(p))) root.style.setProperty(name, value)
  root.dataset.mode = p.mode === 'light' ? 'light' : 'dark'
  root.style.colorScheme = root.dataset.mode
  window.dispatchEvent(new Event('rw-palette'))
}

export function loadPalette(): Palette {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULT_PALETTE
    const v = JSON.parse(raw) as Partial<Palette>
    return {
      accent: isHex(v.accent) ? v.accent : DEFAULT_PALETTE.accent,
      surface: v.surface && v.surface in SURFACES ? v.surface : DEFAULT_PALETTE.surface,
      mode: v.mode === 'light' ? 'light' : 'dark',
    }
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

export function currentMode(): Mode {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.dataset.mode === 'light' ? 'light' : 'dark'
}
