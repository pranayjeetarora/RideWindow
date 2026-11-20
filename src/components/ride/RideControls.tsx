import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bike, Clock, LocateFixed, MapPin } from 'lucide-react'
import { CATEGORIES, CATEGORY_INFO, type Category } from '../../data/bikes'
import { ORIGINS } from '../../data/seed'
import { AVOIDS, type Avoid } from '../../lib/geo'
import { BUDGETS, SORTS, type SortMode } from '../../lib/score'
import { dayClock } from '../../lib/time'
import type { Origin } from '../../lib/types'
import { leaveTime } from '../../hooks/useRideSettings'
import { Pill } from './bits'

interface Props {
  now: Date
  category: Category
  bikeLabel: string | null
  origin: Origin
  budgetMin: number
  leaveOffset: number
  isSignedIn: boolean
  onCategory: (c: Category) => void
  onOrigin: (o: Origin) => void
  onBudget: (m: number) => void
  onLeave: (h: number) => void
  sorts: SortMode[]
  onSort: (m: SortMode) => void
  avoid: Avoid[]
  avoidStatus: 'idle' | 'busy' | 'failed'
  onAvoid: (a: Avoid) => void
}

const selectCls =
  'h-9 w-full appearance-none rounded-lg border border-border bg-card pl-8 pr-3 text-sm font-medium text-foreground outline-none focus:border-primary'

export default function RideControls(p: Props) {
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState<string | null>(null)

  const locateMe = () => {
    if (!('geolocation' in navigator)) {
      setLocError('Location is not available in this browser.')
      return
    }
    setLocating(true)
    setLocError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        p.onOrigin({ id: 'here', label: 'My location', lat: Number(pos.coords.latitude.toFixed(3)), lng: Number(pos.coords.longitude.toFixed(3)) })
      },
      () => {
        setLocating(false)
        setLocError('Could not get your location. Pick an area instead.')
      },
      { timeout: 8000, maximumAge: 600_000 },
    )
  }

  const leaveOptions = Array.from({ length: 25 }, (_, h) => h)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="relative col-span-2 sm:col-span-1">
          <span className="sr-only">Bike type</span>
          <Bike className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-primary" aria-hidden />
          <select className={selectCls} value={p.category} onChange={(e) => p.onCategory(e.target.value as Category)} aria-label="Bike type">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {p.bikeLabel && c === p.category ? `${p.bikeLabel} · ${CATEGORY_INFO[c].label}` : CATEGORY_INFO[c].label}
              </option>
            ))}
          </select>
        </label>
        <label className="relative">
          <span className="sr-only">Starting from</span>
          <MapPin className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-sky-400" aria-hidden />
          <select
            className={selectCls}
            aria-label="Starting from"
            value={ORIGINS.some((o) => o.id === p.origin.id) ? p.origin.id : 'here'}
            onChange={(e) => {
              if (e.target.value === 'locate') locateMe()
              else {
                const o = ORIGINS.find((x) => x.id === e.target.value)
                if (o) p.onOrigin(o)
              }
            }}
          >
            {!ORIGINS.some((o) => o.id === p.origin.id) && <option value="here">{p.origin.label}</option>}
            {ORIGINS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
            <option value="locate">{locating ? 'Locating…' : 'Use my location'}</option>
          </select>
        </label>
        <label className="relative">
          <span className="sr-only">Leaving</span>
          <Clock className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <select className={selectCls} aria-label="Leaving" value={p.leaveOffset} onChange={(e) => p.onLeave(Number(e.target.value))}>
            {leaveOptions.map((h) => (
              <option key={h} value={h}>
                {h === 0 ? 'Leaving now' : `Leave ${dayClock(leaveTime(p.now, h))}`}
              </option>
            ))}
          </select>
        </label>
      </div>
      {locError && <p className="text-xs text-rose-300">{locError}</p>}
      <div className="rw-scroll-x -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
        <span className="rw-eyebrow mr-1 shrink-0 text-muted-foreground">I have</span>
        {BUDGETS.map((b) => (
          <Pill key={b.minutes} active={p.budgetMin === b.minutes} onClick={() => p.onBudget(b.minutes)}>
            {b.label}
          </Pill>
        ))}
      </div>
      <div className="rw-scroll-x -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
        <span className="rw-eyebrow mr-1 shrink-0 text-muted-foreground">Show me</span>
        {SORTS.map((o) => (
          <Pill key={o.id} active={p.sorts.includes(o.id)} onClick={() => p.onSort(o.id)}>
            {o.label}
          </Pill>
        ))}
      </div>
      <div className="rw-scroll-x -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
        <span className="rw-eyebrow mr-1 shrink-0 text-muted-foreground">Avoid</span>
        {AVOIDS.map((a) => (
          <Pill key={a.id} active={p.avoid.includes(a.id)} onClick={() => p.onAvoid(a.id)}>
            {a.label}
          </Pill>
        ))}
        {p.avoidStatus === 'busy' && <span className="shrink-0 text-xs text-muted-foreground">Rerouting map…</span>}
        {p.avoidStatus === 'failed' && <span className="shrink-0 text-xs text-rose-300">Map could not reroute. Google Maps link still avoids them.</span>}
      </div>
      {!p.isSignedIn ? null : !p.bikeLabel ? (
        <p className="text-xs text-muted-foreground">
          <Link to="/garage" className="font-semibold text-primary hover:underline">
            Add your exact bike
          </Link>{' '}
          so picks remember it on every device.
        </p>
      ) : null}
      {locating && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <LocateFixed className="size-3 animate-pulse" aria-hidden /> Finding you…
        </p>
      )}
    </div>
  )
}
