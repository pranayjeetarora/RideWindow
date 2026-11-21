import { useEffect, useState } from 'react'
import { Check, MapPin, Moon, RotateCcw, Sparkles, Sun } from 'lucide-react'
import { Button } from '@/components/ui'
import { ACCENTS, DEFAULT_PALETTE, PRESETS, SURFACES, isHex, loadPalette, setPalette, type Mode, type Palette, type SurfaceId } from '../lib/palette'
import { cn } from '../lib/utils'

const same = (a: Pick<Palette, 'accent' | 'surface'>, b: Pick<Palette, 'accent' | 'surface'>) => a.accent.toLowerCase() === b.accent.toLowerCase() && a.surface === b.surface

export function usePalette() {
  const [palette, setState] = useState<Palette>(() => loadPalette())
  useEffect(() => {
    const sync = () => setState(loadPalette())
    window.addEventListener('rw-palette', sync)
    return () => window.removeEventListener('rw-palette', sync)
  }, [])
  const update = (next: Palette) => {
    setState(next)
    setPalette(next)
  }
  return [palette, update] as const
}

const MODES: Array<{ id: Mode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
]

export function ModeBar({ compact = false }: { compact?: boolean }) {
  const [palette, update] = usePalette()
  return (
    <div role="group" aria-label="Light or dark mode" className={cn('inline-grid grid-cols-2 rounded-full border border-border bg-background/60 p-0.5', compact ? 'w-full' : 'w-56')}>
      {MODES.map((m) => {
        const on = palette.mode === m.id
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={(e) => {
              e.stopPropagation()
              update({ ...palette, mode: m.id })
            }}
            className={cn('inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors', compact ? 'py-1' : 'py-1.5', on ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            <m.icon className="size-3.5" aria-hidden />
            {m.label}
          </button>
        )
      })}
    </div>
  )
}

export function PaletteDots() {
  const [palette, update] = usePalette()
  return (
    <div className="px-2 py-1.5" role="group" aria-label="Color palette">
      <p className="rw-eyebrow mb-1.5 text-muted-foreground">Mode</p>
      <ModeBar compact />
      <p className="rw-eyebrow mb-1.5 mt-2.5 text-muted-foreground">Palette</p>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const on = same(palette, p.palette)
          return (
            <button
              key={p.id}
              type="button"
              title={p.label}
              aria-label={`${p.label} palette`}
              aria-pressed={on}
              onClick={(e) => {
                e.stopPropagation()
                update({ ...p.palette, mode: palette.mode })
              }}
              className={cn('size-6 rounded-full border-2 transition-transform hover:scale-110', on ? 'border-foreground' : 'border-transparent')}
              style={{ background: `linear-gradient(135deg, ${p.palette.accent} 50%, ${SURFACES[p.palette.surface].card} 50%)` }}
            />
          )
        })}
      </div>
    </div>
  )
}

export default function AppearanceSettings() {
  const [palette, update] = usePalette()
  const [hexText, setHexText] = useState(palette.accent)

  useEffect(() => setHexText(palette.accent), [palette.accent])

  return (
    <section id="appearance" className="rounded-2xl border border-border bg-card p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Appearance</h2>
          <p className="mt-1 text-sm text-muted-foreground">Pick a palette or build your own. It changes the whole app and is saved on this device.</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => update(DEFAULT_PALETTE)}>
          <RotateCcw className="size-4" aria-hidden /> Reset
        </Button>
      </div>

      <h3 className="rw-eyebrow mt-6 text-muted-foreground">Mode</h3>
      <div className="mt-2">
        <ModeBar />
      </div>

      <h3 className="rw-eyebrow mt-6 text-muted-foreground">Presets</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PRESETS.map((p) => {
          const on = same(palette, p.palette)
          const s = SURFACES[p.palette.surface]
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => update({ ...p.palette, mode: palette.mode })}
              className={cn('rw-lift relative overflow-hidden rounded-xl border p-3 text-left', on ? 'border-primary' : 'border-border hover:border-primary/40')}
              style={{ background: `linear-gradient(160deg, ${s.card}, ${s.background})` }}
            >
              <span className="block h-1.5 w-12 rounded-full" style={{ background: p.palette.accent }} />
              <span className="mt-2 block text-sm font-semibold" style={{ color: '#ecebe7' }}>{p.label}</span>
              <span className="mt-1 flex gap-1">
                {[p.palette.accent, s.accent, s.card, s.background].map((c) => (
                  <span key={c} className="size-3.5 rounded-full border border-white/15" style={{ background: c }} />
                ))}
              </span>
              {on && <Check className="absolute right-2 top-2 size-4 text-primary" aria-hidden />}
            </button>
          )
        })}
      </div>

      <h3 className="rw-eyebrow mt-6 text-muted-foreground">Accent color</h3>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {ACCENTS.map((a) => (
          <button
            key={a.id}
            type="button"
            title={a.label}
            aria-label={`${a.label} accent`}
            aria-pressed={palette.accent.toLowerCase() === a.hex}
            onClick={() => update({ ...palette, accent: a.hex })}
            className={cn('size-8 rounded-full border-2 transition-transform hover:scale-110', palette.accent.toLowerCase() === a.hex ? 'border-foreground' : 'border-transparent')}
            style={{ background: a.hex }}
          />
        ))}
        <label className="ml-1 flex items-center gap-2 rounded-full border border-border bg-background/60 py-1 pl-1 pr-3 text-xs font-semibold text-muted-foreground">
          <input
            type="color"
            aria-label="Custom accent color"
            value={isHex(palette.accent) ? palette.accent : DEFAULT_PALETTE.accent}
            onChange={(e) => update({ ...palette, accent: e.target.value })}
            className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
          />
          Custom
        </label>
        <input
          value={hexText}
          aria-label="Accent hex code"
          maxLength={7}
          onChange={(e) => {
            const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
            setHexText(v)
            if (isHex(v)) update({ ...palette, accent: v })
          }}
          className="h-9 w-24 rounded-lg border border-border bg-background/60 px-2 text-sm text-foreground outline-none focus:border-primary"
        />
      </div>

      <h3 className="rw-eyebrow mt-6 text-muted-foreground">Background</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(Object.keys(SURFACES) as SurfaceId[]).map((id) => {
          const on = palette.surface === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => update({ ...palette, surface: id })}
              className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors', on ? 'border-primary bg-primary/15 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}
            >
              <span className="size-3.5 rounded-full border border-white/20" style={{ background: SURFACES[id].card }} />
              {SURFACES[id].label}
            </button>
          )
        })}
      </div>

      <h3 className="rw-eyebrow mt-6 text-muted-foreground">Preview</h3>
      <div className="rw-lift relative mt-2 overflow-hidden rounded-2xl border border-primary/40 bg-background p-4">
        <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary via-primary/40 to-transparent" />
        <p className="rw-eyebrow text-primary">Best pick right now</p>
        <p className="rw-display mt-0.5 text-2xl text-foreground">Decatur and Forestburg Loop</p>
        <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-3.5" aria-hidden /> North Texas · 55 mi · 1 hr 25 min
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">Light traffic</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
            <Sparkles className="size-3" aria-hidden /> Golden hour 4:49 PM
          </span>
        </div>
        <span className="mt-3 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">Ride it in Google Maps</span>
      </div>
    </section>
  )
}
