import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Crosshair, Redo2, Trash2, Undo2 } from 'lucide-react'
import { Button, Input, Label, Modal, Textarea, useToast } from '@/components/ui'
import { callAction } from '../../lib/actions'
import { parseCoords, previewRoute, resolvePlace, SCENERY_LEVELS, searchPlaces, TWIST_LEVELS, type Place, type RoutePreview } from '../../lib/routeDraft'
import { AVOIDS, routeUses } from '../../lib/geo'
import type { LngLat, RoadUse, RouteData, Surface } from '../../lib/types'
import RideMap, { type MapPin } from './RideMap'
import { Pill } from './bits'
import { formatDuration } from '../../lib/time'

const MAX_POINTS = 25
const SURFACES: Array<{ id: Surface; label: string }> = [
  { id: 'smooth', label: 'Smooth pavement' },
  { id: 'rough', label: 'Rough or chip seal' },
  { id: 'gravel', label: 'Gravel' },
]

function useSuggestions(text: string, enabled: boolean, onTop?: (p: Place) => void) {
  const [options, setOptions] = useState<Place[]>([])
  const [searching, setSearching] = useState(false)
  const top = useRef(onTop)
  top.current = onTop

  useEffect(() => {
    if (!enabled || parseCoords(text) || text.trim().length < 3) {
      setOptions([])
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      setSearching(true)
      searchPlaces(text.trim(), ctrl.signal)
        .then((res) => {
          setOptions(res)
          if (res[0]) top.current?.(res[0])
        })
        .catch(() => undefined)
        .finally(() => setSearching(false))
    }, 400)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [text, enabled])

  const clear = useCallback(() => setOptions([]), [])
  return { options, searching, clear }
}

function Suggestions({ options, searching, onChoose }: { options: Place[]; searching: boolean; onChoose: (p: Place) => void }) {
  if (!options.length && !searching) return null
  return (
    <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
      {searching && <li className="px-3 py-2 text-xs text-muted-foreground">Searching…</li>}
      {options.map((o) => (
        <li key={`${o.lng},${o.lat}`}>
          <button type="button" className="block w-full truncate px-3 py-2 text-left text-sm text-foreground hover:bg-accent" onClick={() => onChoose(o)}>
            {o.label}
          </button>
        </li>
      ))}
    </ul>
  )
}

const HINT = 'Could not read that. Try 32.95, -97.10 or 32°54\'27"N 96°54\'16"W or a place name.'

function PlaceField({ label, value, onPick, onLocate }: { label: string; value: Place | null; onPick: (p: Place | null) => void; onLocate?: () => void }) {
  const [text, setText] = useState(value?.label ?? '')
  const [chosen, setChosen] = useState(!!value)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const mine = useRef<Place | null>(value)
  const { options, searching, clear } = useSuggestions(text, !chosen, (p) => {
    mine.current = p
    onPick(p)
  })

  useEffect(() => {
    if (value && value !== mine.current) {
      mine.current = value
      setText(value.label)
      setChosen(true)
      clear()
    }
    if (!value) mine.current = null
  }, [value, clear])

  const choose = (p: Place) => {
    mine.current = p
    onPick(p)
    setText(p.label)
    setChosen(true)
    setProblem(null)
    clear()
  }

  const setDot = async () => {
    setBusy(true)
    setProblem(null)
    try {
      const p = await resolvePlace(text)
      if (p) choose(p)
      else setProblem(HINT)
    } catch {
      setProblem('Could not look that place up. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        {onLocate && (
          <button type="button" onClick={onLocate} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            <Crosshair className="size-3" aria-hidden /> Use my location
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Input
            value={text}
            placeholder="Address, place or coordinates"
            onChange={(e) => {
              const next = e.target.value
              setText(next)
              setProblem(null)
              const coords = parseCoords(next)
              if (coords) {
                mine.current = coords
                onPick(coords)
                setChosen(true)
              } else {
                setChosen(false)
                if (value) {
                  mine.current = null
                  onPick(null)
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void setDot()
              }
            }}
          />
        </div>
        <Button type="button" variant="secondary" onClick={() => void setDot()} disabled={busy || !text.trim()}>
          Add dot
        </Button>
      </div>
      {problem && <p className="text-xs text-rose-300">{problem}</p>}
      {!chosen && <Suggestions options={options} searching={searching} onChoose={choose} />}
    </div>
  )
}

function AddDotField({ onAdd, full }: { onAdd: (p: Place) => void; full: boolean }) {
  const [text, setText] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const lastKey = useRef('')
  const add = (p: Place) => {
    const key = `${p.lng},${p.lat}`
    if (key === lastKey.current) return
    lastKey.current = key
    onAdd(p)
    setNote(`Added a dot at ${p.label}`)
    setProblem(null)
    setText('')
  }
  const { searching } = useSuggestions(text, !full && text.trim().length > 0, add)

  useEffect(() => {
    const coords = parseCoords(text)
    if (full || !coords) return
    const t = setTimeout(() => add(coords), 800)
    return () => clearTimeout(t)
  }, [text, full])

  const submit = async () => {
    setBusy(true)
    setProblem(null)
    try {
      const p = await resolvePlace(text)
      if (p) add(p)
      else setProblem(HINT)
    } catch {
      setProblem('Could not look that place up. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="add-dot">Add a dot by address or coordinates</Label>
      <div className="flex gap-2">
        <Input
          id="add-dot"
          value={text}
          disabled={full}
          placeholder="Address, place or coordinates"
          onChange={(e) => {
            lastKey.current = ''
            setText(e.target.value)
            setNote(null)
            setProblem(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              void submit()
            }
          }}
        />
        <Button type="button" variant="secondary" onClick={() => void submit()} disabled={full || busy || !text.trim()}>
          Add dot
        </Button>
      </div>
      {problem ? (
        <p className="text-xs text-rose-300">{problem}</p>
      ) : (
        <p className="text-xs text-muted-foreground">{searching ? 'Searching…' : note ?? 'Works with 32.95, -97.10 or 32°54\'27"N 96°54\'16"W. Press Add dot or just stop typing.'}</p>
      )}
    </div>
  )
}

const nearest = <T extends { value: number }>(levels: readonly T[], v: number): number => levels.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a)).value

export default function AddRouteDialog({ open, onClose, start, editing }: { open: boolean; onClose: () => void; start: LngLat; editing?: RouteData }) {
  const { success, error } = useToast()
  const [mode, setMode] = useState<'trip' | 'draw'>(editing ? 'draw' : 'trip')
  const [from, setFrom] = useState<Place | null>(null)
  const [to, setTo] = useState<Place | null>(null)
  const [loop, setLoop] = useState(false)
  const [drawn, setDrawn] = useState<LngLat[]>(editing?.waypoints ?? [])
  const [undone, setUndone] = useState<LngLat[]>([])
  const [preview, setPreview] = useState<RoutePreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [name, setName] = useState(editing?.name ?? '')
  const [tip, setTip] = useState(editing && !editing.heads.startsWith('No notes yet') ? editing.heads : '')
  const [surface, setSurface] = useState<Surface>(editing?.surface ?? 'smooth')
  const [twist, setTwist] = useState<number>(editing ? nearest(TWIST_LEVELS, editing.twist) : TWIST_LEVELS[1].value)
  const [scenery, setScenery] = useState<number>(editing ? nearest(SCENERY_LEVELS, editing.scenery) : SCENERY_LEVELS[1].value)
  const [uses, setUses] = useState<RoadUse[]>(editing?.declared ?? [])
  const [busy, setBusy] = useState(false)

  const waypoints = useMemo<LngLat[]>(() => {
    if (mode === 'draw') return drawn
    if (!from || !to) return []
    const a: LngLat = [from.lng, from.lat]
    return loop ? [a, [to.lng, to.lat], a] : [a, [to.lng, to.lat]]
  }, [mode, drawn, from, to, loop])

  useEffect(() => {
    setPreview(null)
    setPreviewError(null)
    if (waypoints.length < 2) return
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      previewRoute(waypoints, ctrl.signal)
        .then(setPreview)
        .catch(() => {
          if (!ctrl.signal.aborted) setPreviewError('Could not find a road between those points. Try moving a point closer to a road.')
        })
    }, 500)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [waypoints])

  const locate = () => {
    if (!('geolocation' in navigator)) return error('Location is not available in this browser')
    navigator.geolocation.getCurrentPosition(
      (pos) => setFrom({ label: 'My location', lng: pos.coords.longitude, lat: pos.coords.latitude }),
      () => error('Could not get your location'),
      { timeout: 8000 },
    )
  }

  const addPoint = (p: LngLat) => {
    if (mode === 'trip') {
      const place: Place = { label: 'Dropped dot', lng: p[0], lat: p[1] }
      if (!from) setFrom(place)
      else if (!to) setTo(place)
      return
    }
    if (drawn.length >= MAX_POINTS) return
    setDrawn((d) => [...d, p])
    setUndone([])
  }

  const movePin = (id: string, p: LngLat) => {
    if (id === 'from') setFrom({ label: 'Dropped dot', lng: p[0], lat: p[1] })
    else if (id === 'to') setTo({ label: 'Dropped dot', lng: p[0], lat: p[1] })
    else setDrawn((d) => d.map((q, i) => (id === `d${i}` ? p : q)))
  }

  const removePin = (id: string) => {
    if (id === 'from') setFrom(null)
    else if (id === 'to') setTo(null)
    else {
      setDrawn((d) => d.filter((_, i) => id !== `d${i}`))
      setUndone([])
    }
  }

  const reset = () => {
    setFrom(null)
    setTo(null)
    setDrawn([])
    setUndone([])
    setName('')
    setTip('')
    setLoop(false)
    setSurface('smooth')
    setTwist(TWIST_LEVELS[1].value)
    setScenery(SCENERY_LEVELS[1].value)
  }

  const tooLong = !!preview && preview.miles > 400
  const tooShort = !!preview && preview.miles < 0.5
  const canSave = !!preview && !tooLong && !tooShort && name.trim().length > 0

  const submit = async () => {
    if (!preview || !canSave) return
    setBusy(true)
    try {
      const res = await callAction<{ slug: string; quality: number; review: string }>('saveRoute', {
        slug: editing?.slug,
        name: name.trim(),
        tip: tip.trim(),
        summary: mode === 'trip' && from && to ? `${from.label} to ${to.label}.` : '',
        waypoints,
        twist,
        scenery,
        surface,
        declared: uses,
      })
      if (!res.ok) throw new Error(res.error)
      void callAction('warmUp')
      const { quality, review } = res.data
      success(editing ? 'Route updated' : 'Route added', `AI review ${quality}/100. ${review}`)
      if (!editing) reset()
      onClose()
    } catch (e) {
      error(editing ? 'Could not update route' : 'Could not add route', e instanceof Error ? e.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  const pins: MapPin[] =
    mode === 'draw'
      ? drawn.map((p, i) => ({ id: `d${i}`, lng: p[0], lat: p[1], tone: i === 0 ? ('origin' as const) : ('pick' as const), label: `Point ${i + 1}` }))
      : [
          ...(from ? [{ id: 'from', lng: from.lng, lat: from.lat, tone: 'origin' as const, label: from.label }] : []),
          ...(to ? [{ id: 'to', lng: to.lng, lat: to.lat, tone: 'pick' as const, label: to.label }] : []),
        ]
  const focus: LngLat[] = preview?.path.length ? preview.path : pins.length ? pins.map((p) => [p.lng, p.lat]) : [start]

  return (
    <Modal open={open} onClose={onClose} size="lg" aria-label={editing ? 'Edit route' : 'Add a route'}>
      <div className="space-y-4 overflow-y-auto p-5">
        <div>
          <h2 className="rw-display text-2xl text-foreground">{editing ? 'Edit your route' : 'Add a route'}</h2>
          <p className="text-sm text-muted-foreground">Enter where it starts and ends, or draw it on the map. Everyone can see it once it is saved. An AI review checks it against the road data and your ratings are only a starting point, so a weak route will rank lower.</p>
        </div>

        <div className="flex gap-1.5">
          <Pill active={mode === 'trip'} onClick={() => setMode('trip')}>
            From and to
          </Pill>
          <Pill active={mode === 'draw'} onClick={() => setMode('draw')}>
            Draw on map
          </Pill>
        </div>

        {mode === 'trip' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <PlaceField label="From" value={from} onPick={setFrom} onLocate={locate} />
            <PlaceField label="To" value={to} onPick={setTo} />
            <label className="flex items-center gap-2 text-sm text-muted-foreground sm:col-span-2">
              <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              Come back to the start (round trip)
            </label>
          </div>
        )}

        {mode === 'draw' && <AddDotField full={drawn.length >= MAX_POINTS} onAdd={(p) => addPoint([p.lng, p.lat])} />}

        <div className="relative h-60 overflow-hidden rounded-xl border border-border">
          <RideMap
            lines={preview ? [{ id: 'draft', path: preview.path, active: true }] : []}
            pins={pins}
            focus={focus}
            onMapClick={addPoint}
            onPinMove={movePin}
            onPinRemove={removePin}
          />
          <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-background/90 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-foreground">
            <div>Left click to add dot</div>
            <div>Right click to delete dot</div>
            <div>Drag a dot to move it</div>
          </div>
          {mode === 'draw' && (
            <>
              <div className="absolute right-2 top-2 flex gap-1">
                <button
                  type="button"
                  aria-label="Undo last point"
                  disabled={!drawn.length}
                  onClick={() => {
                    setUndone((u) => [...u, drawn[drawn.length - 1]])
                    setDrawn((d) => d.slice(0, -1))
                  }}
                  className="rounded-lg bg-background/90 p-1.5 text-foreground disabled:opacity-40"
                >
                  <Undo2 className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Redo point"
                  disabled={!undone.length}
                  onClick={() => {
                    setDrawn((d) => [...d, undone[undone.length - 1]])
                    setUndone((u) => u.slice(0, -1))
                  }}
                  className="rounded-lg bg-background/90 p-1.5 text-foreground disabled:opacity-40"
                >
                  <Redo2 className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Clear all points"
                  disabled={!drawn.length}
                  onClick={() => {
                    setDrawn([])
                    setUndone([])
                  }}
                  className="rounded-lg bg-background/90 p-1.5 text-foreground disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs font-semibold text-foreground drop-shadow">
                {drawn.length < 2 ? 'Tap the map to add points. The route follows roads between them.' : `${drawn.length} of ${MAX_POINTS} points`}
              </div>
            </>
          )}
        </div>

        {preview && !tooLong && !tooShort && (
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{Math.round(preview.miles)} mi</span> about{' '}
            <span className="font-semibold text-foreground">{formatDuration(Math.max(5, preview.minutes))}</span> of riding
          </p>
        )}
        {tooLong && <p className="text-xs text-rose-300">That is over 400 miles. Pick a shorter route.</p>}
        {tooShort && <p className="text-xs text-rose-300">That is under half a mile. Add a farther point.</p>}
        {previewError && <p className="text-xs text-rose-300">{previewError}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="route-name">Name</Label>
            <Input id="route-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Sunday morning on FM 1431" />
          </div>
          <div className="space-y-1.5">
            <Label>Curves</Label>
            <div className="flex flex-wrap gap-1.5">
              {TWIST_LEVELS.map((t) => (
                <Pill key={t.label} active={twist === t.value} onClick={() => setTwist(t.value)}>
                  {t.label}
                </Pill>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Scenery</Label>
            <div className="flex flex-wrap gap-1.5">
              {SCENERY_LEVELS.map((t) => (
                <Pill key={t.label} active={scenery === t.value} onClick={() => setScenery(t.value)}>
                  {t.label}
                </Pill>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Road surface</Label>
            <div className="flex flex-wrap gap-1.5">
              {SURFACES.map((t) => (
                <Pill key={t.id} active={surface === t.id} onClick={() => setSurface(t.id)}>
                  {t.label}
                </Pill>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>This route uses</Label>
            <div className="flex flex-wrap gap-1.5">
              {AVOIDS.map((a) => (
                <Pill key={a.id} active={uses.includes(a.id)} onClick={() => setUses((u) => (u.includes(a.id) ? u.filter((x) => x !== a.id) : [...u, a.id]))}>
                  {a.label}
                </Pill>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Tell us what applies. The server also checks the real road data and uses whichever says yes, so riders who avoid these get an honest answer.
              {editing && routeUses({ detected: editing.detected }).length > 0 ? ` Last check found: ${routeUses({ detected: editing.detected }).join(', ')}.` : ''}
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="route-tip">Heads up for other riders</Label>
            <Textarea id="route-tip" value={tip} maxLength={280} rows={2} onChange={(e) => setTip(e.target.value)} placeholder="Deer at dusk. Fuel up before the hills." />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSave} loading={busy}>
            {editing ? 'Save changes' : 'Add route'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
