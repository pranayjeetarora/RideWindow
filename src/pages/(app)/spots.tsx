import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AuthOverlay, useAuth, useMutations } from 'deepspace'
import { Camera, Compass, LocateFixed, Navigation2, Pencil, Plus, Sunset, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { SEED_SPOTS } from '../../data/seed'
import { callAction } from '../../lib/actions'
import { compassLabel, directionsToUrl, milesBetween } from '../../lib/geo'
import { rankSpots, resolveTime, SPOT_SORTS, TIME_PRESETS, type SpotSort } from '../../lib/spotRank'
import { lightAt, spotVerdict, sunDay } from '../../lib/sun'
import { clock, hhmm } from '../../lib/time'
import { useRoutes, useSpots, type SpotRow } from '../../hooks/useRideData'
import { useIsAdmin } from '../../hooks/useIsAdmin'
import { startSharing, stopSharing, useLocation } from '../../hooks/useLocation'
import { useNow, useRideSettings } from '../../hooks/useRideSettings'
import RideMap, { type MapPin } from '../../components/ride/RideMap'
import AddSpotDialog from '../../components/ride/AddSpotDialog'
import SaveStar from '../../components/ride/SaveStar'
import { Pill } from '../../components/ride/bits'
import { cn } from '../../lib/utils'

const FILTERS = ['Tonight', 'All', 'DFW', 'North Texas', 'Hill Country', 'Houston'] as const
type Filter = (typeof FILTERS)[number]

export default function SpotsPage() {
  const now = useNow()
  const { isSignedIn, userId } = useAuth()
  const s = useRideSettings()
  const { spots, loading } = useSpots()
  const { remove } = useMutations('spots')
  const admin = useIsAdmin()
  const [editSpot, setEditSpot] = useState<SpotRow | null>(null)
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<Filter>('Tonight')
  const [adding, setAdding] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const selected = params.get('spot')
  const { routes } = useRoutes()
  const warmed = useRef(false)

  useEffect(() => {
    if (warmed.current || loading) return
    if (spots.length < SEED_SPOTS.length || spots.some((sp) => sp.source === 'seed' && !sp.photoUrl)) {
      warmed.current = true
      void callAction('warmUp')
    }
  }, [loading, spots])
  const { sharing, pos: me, error: locError } = useLocation()

  const picked = SPOT_SORTS.filter((_, i) => (params.get('p') ?? '').split(',').includes(String(i))).map((o) => o.id)
  const sorts: SpotSort[] = picked.length ? picked : ['best']
  const timePick = params.get('t') ?? 'sunset'
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const toggleSort = (id: SpotSort) => {
    const ids = sorts.includes(id) ? sorts.filter((x) => x !== id) : [...sorts, id]
    if (!ids.length) return
    const keys = SPOT_SORTS.flatMap((o, i) => (ids.includes(o.id) ? [i] : [])).join(',')
    setParam('p', keys === '0' ? null : keys)
  }

  const enriched = useMemo(
    () => spots.map((sp) => ({ sp, v: spotVerdict(sp.facing, sp.lat, sp.lng, now) })),
    [spots, now.toDateString()],
  )

  const visible = enriched.filter(({ sp, v }) => (filter === 'All' ? true : filter === 'Tonight' ? v.tonight : sp.region === filter))
  const filtered = visible.length || filter !== 'Tonight' ? visible : enriched
  const day = sunDay(now, s.origin.lat, s.origin.lng)
  const from = me ?? s.origin
  const timeAt = resolveTime(timePick, day, now)
  const timeOn = sorts.includes('time')
  const routeTraffic = useMemo(() => routes.map((r) => ({ lat: r.waypoints[0][1], lng: r.waypoints[0][0], traffic: r.traffic })), [routes])
  const order = rankSpots(
    filtered.map(({ sp, v }) => ({ id: sp.id, lat: sp.lat, lng: sp.lng, facing: sp.facing, tonight: v.tonight })),
    { from, at: timeOn ? timeAt : now, modes: sorts, routes: routeTraffic },
  )
  const byId = new Map(filtered.map((x) => [x.sp.id, x]))
  const list = order.map((id) => byId.get(id)!)

  useEffect(() => {
    if (selected) document.getElementById(`spot-${selected}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [selected])

  const select = (id: string) => {
    const next = new URLSearchParams(params)
    next.set('spot', id)
    setParams(next, { replace: true })
  }

  const sel = list.find((x) => x.sp.id === selected)
  const focus = sel
    ? [[sel.sp.lng, sel.sp.lat] as [number, number]]
    : [...list.map(({ sp }) => [sp.lng, sp.lat] as [number, number]), ...(me ? [[me.lng, me.lat] as [number, number]] : [])]
  const pins: MapPin[] = [
    ...list.map(({ sp, v }) => ({ id: sp.id, lng: sp.lng, lat: sp.lat, tone: v.tonight ? ('glow' as const) : ('spot' as const), label: sp.name })),
    ...(me ? [{ id: 'me', lng: me.lng, lat: me.lat, tone: 'me' as const, label: 'You are here' }] : []),
  ]

  return (
    <div className="rw-grain min-h-full">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 pb-16 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6 lg:pt-6">
        <section className="min-w-0 space-y-4">
          <header className="flex items-end justify-between gap-3">
            <div>
              <p className="rw-eyebrow flex items-center gap-1 text-primary">
                <Sunset className="size-3.5" aria-hidden /> Golden hour {clock(day.goldenStart)} · sunset {clock(day.sunset)}
              </p>
              <h1 className="rw-display rw-title mt-1 text-3xl sm:text-4xl">Photo spots</h1>
            </div>
            <Button size="sm" onClick={() => (isSignedIn ? setAdding(true) : setShowAuth(true))}>
              <Plus className="size-4" aria-hidden /> Add spot
            </Button>
          </header>
          <p className="text-sm text-muted-foreground">
            Each spot knows which way the camera faces, so RideWindow can tell you where the sun will be today. Riders add spots and they show up for everyone instantly.
          </p>
          <div className="rw-scroll-x -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {FILTERS.map((f) => (
              <Pill key={f} active={filter === f} onClick={() => setFilter(f)}>
                {f === 'Tonight' ? 'Glowing tonight' : f}
              </Pill>
            ))}
          </div>
          <div className="rw-scroll-x -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
            <span className="rw-eyebrow mr-1 shrink-0 text-muted-foreground">Show me</span>
            {SPOT_SORTS.map((o) => (
              <Pill key={o.id} active={sorts.includes(o.id)} onClick={() => toggleSort(o.id)}>
                {o.label}
              </Pill>
            ))}
          </div>
          {timeOn && (
            <div className="rw-scroll-x -mx-1 flex items-center gap-1.5 overflow-x-auto px-1">
              <span className="rw-eyebrow mr-1 shrink-0 text-muted-foreground">At</span>
              {TIME_PRESETS.map((t) => (
                <Pill key={t.id} active={timePick === t.id} onClick={() => setParam('t', t.id === 'sunset' ? null : t.id)}>
                  {t.label}
                </Pill>
              ))}
              <input
                type="time"
                aria-label="Time of day"
                value={hhmm(timeAt)}
                onChange={(e) => e.target.value && setParam('t', e.target.value)}
                className="h-8 shrink-0 rounded-lg border border-border bg-card px-2 text-xs font-semibold text-foreground outline-none focus:border-primary"
              />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Pill active={sharing} onClick={() => (sharing ? stopSharing() : startSharing())}>
              <LocateFixed className="mr-1 inline size-3" aria-hidden /> {sharing ? (me ? 'Sharing my location' : 'Finding you…') : 'Share my location'}
            </Pill>
            <span className="text-xs text-muted-foreground">
              {me ? 'The blue dot is you. Closest uses your location.' : `Closest uses ${s.origin.label} until you share your location.`}
            </span>
          </div>
          {locError && <p className="text-xs text-rose-300">{locError}</p>}
          {filter === 'Tonight' && !visible.length && !loading && <p className="text-xs text-muted-foreground">No sunset spots match today, showing everything.</p>}

          <div className="h-56 overflow-hidden rounded-2xl border border-border lg:hidden">
            <RideMap
              pins={pins}
              focus={focus}
              onPinClick={select}
            />
          </div>

          <div className="space-y-2">
            {loading && <div className="h-28 animate-pulse rounded-xl bg-card" />}
            {list.map(({ sp, v }) => (
              <SpotCard
                key={sp.id}
                sp={sp}
                label={v.label}
                detail={v.detail}
                bestAt={v.bestAt}
                tonight={v.tonight}
                meta={`${Math.round(milesBetween(from, sp))} mi from ${me ? 'you' : s.origin.label}${timeOn ? ` · At ${clock(timeAt)}: ${lightAt(sp.facing, sp.lat, sp.lng, timeAt).label}` : ''}`}
                active={selected === sp.id}
                mine={admin || (!!userId && sp.createdBy === userId && sp.source !== 'seed' && sp.source !== 'admin')}
                admin={admin}
                onEdit={() => setEditSpot(sp)}
                onSelect={() => select(sp.id)}
                onDelete={() => (admin ? void callAction('deleteSpot', { id: sp.id }) : remove(sp.id))}
              />
            ))}
          </div>
        </section>
        <aside className="hidden lg:block">
          <div className="sticky top-4 h-[calc(100vh-7rem)] overflow-hidden rounded-2xl border border-border">
            <RideMap
              pins={pins}
              focus={focus}
              onPinClick={select}
            />
          </div>
        </aside>
      </div>
      {adding && <AddSpotDialog open={adding} admin={admin} onClose={() => setAdding(false)} start={[s.origin.lng, s.origin.lat]} />}
      {editSpot && <AddSpotDialog key={editSpot.id} open admin={admin} editing={editSpot} onClose={() => setEditSpot(null)} start={[editSpot.lng, editSpot.lat]} />}
      {showAuth && <AuthOverlay onClose={() => setShowAuth(false)} />}
    </div>
  )
}

function SpotCard({
  sp,
  label,
  detail,
  bestAt,
  tonight,
  meta,
  active,
  mine,
  admin,
  onEdit,
  onSelect,
  onDelete,
}: {
  sp: SpotRow
  label: string
  detail: string
  bestAt: Date | null
  tonight: boolean
  meta: string
  active: boolean
  mine: boolean
  admin: boolean
  onEdit: () => void
  onSelect: () => void
  onDelete: () => void
}) {
  return (
    <article
      id={`spot-${sp.id}`}
      onClick={onSelect}
      className={cn('rw-lift relative flex cursor-pointer gap-3 rounded-xl border bg-card p-3', active ? 'border-primary/50' : 'border-border hover:border-primary/30')}
    >
      <SaveStar kind="spot" refId={sp.id} />
      {sp.photoUrl ? (
        <img src={sp.photoUrl} alt={sp.name} className="size-24 shrink-0 rounded-lg object-cover sm:size-28" loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        <div className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-black/30 sm:size-28">
          <Camera className="size-6 text-muted-foreground" aria-hidden />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2 pr-7">
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-foreground">{sp.name}</h3>
            <p className="text-xs text-muted-foreground">
              {sp.region} · <Compass className="inline size-3" aria-hidden /> faces {compassLabel(sp.facing)}
            </p>
          </div>
          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', tonight ? 'bg-primary/15 text-primary' : 'bg-white/5 text-muted-foreground')}>
            {label}
            {bestAt ? ` · ${clock(bestAt)}` : ''}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{sp.note || detail}</p>
        <p className="mt-1 text-xs text-muted-foreground">{meta}</p>
        {sp.photoCredit && (
          <p className="mt-1 truncate text-[10px] text-muted-foreground/80">
            {sp.photoLink ? (
              <a href={sp.photoLink} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="hover:underline">
                {sp.photoCredit}
              </a>
            ) : (
              sp.photoCredit
            )}
          </p>
        )}
        <div className="mt-2 flex items-center gap-3">
          <a
            href={directionsToUrl(sp.lat, sp.lng)}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <Navigation2 className="size-3" aria-hidden /> Directions
          </a>
          {admin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onEdit()
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <Pencil className="size-3" aria-hidden /> Edit
            </button>
          )}
          {mine && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-rose-300"
            >
              <Trash2 className="size-3" aria-hidden /> Remove
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
