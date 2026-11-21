import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthOverlay } from 'deepspace'
import { ArrowUpRight, ChevronDown, Navigation2, Plus, Sunset } from 'lucide-react'
import { Button } from '@/components/ui'
import { CATEGORIES, CATEGORY_INFO } from '../../data/bikes'
import { SEED_ROUTES } from '../../data/seed'
import { googleMapsUrl, routeUses, type Avoid } from '../../lib/geo'
import { useAvoidPaths } from '../../hooks/useAvoidPaths'
import { rankRoutes, SORTS, weatherLabel, type RouteScore } from '../../lib/score'
import { clock, formatDuration } from '../../lib/time'
import type { LngLat, RouteData } from '../../lib/types'
import { callAction } from '../../lib/actions'
import { useRoutes } from '../../hooks/useRideData'
import { leaveTime, useNow, useRideSettings } from '../../hooks/useRideSettings'
import RideMap, { type MapLine } from '../../components/ride/RideMap'
import RideControls from '../../components/ride/RideControls'
import AddRouteDialog from '../../components/ride/AddRouteDialog'
import SaveStar from '../../components/ride/SaveStar'
import PickExplain from '../../components/ride/PickExplain'
import { ReasonChips, ScoreRing, Stat } from '../../components/ride/bits'
import { cn } from '../../lib/utils'

const STALE_MS = 45 * 60_000
const AREA_APPROACH_MIN = 120

export default function RideNowPage() {
  const now = useNow()
  const s = useRideSettings()
  const { routes, conditions, shapes, latestFetch, loading } = useRoutes()
  const [selected, setSelected] = useState<string | null>(null)
  const [showFar, setShowFar] = useState(false)
  const [pinned, setPinned] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const warming = useRef(false)
  const attempts = useRef(0)
  const [warmTick, setWarmTick] = useState(0)

  useEffect(() => {
    if (warming.current || loading || attempts.current >= 14) return
    const stale = !latestFetch || Date.now() - Date.parse(latestFetch) > STALE_MS
    if (routes.length >= SEED_ROUTES.length && !stale && routes.every((r) => r.shapeReady)) return
    attempts.current++
    warming.current = true
    void callAction('warmUp').finally(() => {
      warming.current = false
      setWarmTick((n) => n + 1)
    })
  }, [loading, routes, latestFetch, warmTick])

  const leaveAt = leaveTime(now, s.leaveOffset)
  const category = s.category ?? 'sport'

  const allowed = useMemo(() => routes.filter((r) => !routeUses(r).some((u) => s.avoid.includes(u))), [routes, s.avoid.join()])
  const hidden = routes.length - allowed.length

  const ranked = useMemo<RouteScore[]>(
    () =>
      rankRoutes(
        allowed.map((route) => ({
          route,
          conditions: conditions.get(route.slug) ?? null,
          category,
          origin: s.origin,
          leaveAt,
          budgetMin: s.budgetMin,
        })),
        s.sorts,
      ),
    [allowed, conditions, category, s.origin, leaveAt.getTime(), s.budgetMin, s.sorts.join()],
  )

  const bySlug = useMemo(() => new Map(routes.map((r) => [r.slug, r])), [routes])
  const fitting = ranked.filter((r) => r.fits)
  const far = ranked.filter((r) => !r.fits && r.approachMin <= AREA_APPROACH_MIN)
  const pinnedLead = fitting.find((r) => r.slug === pinned) ?? null
  const lead = pinnedLead ?? fitting[0]
  const activeSlug = selected && fitting.some((r) => r.slug === selected) ? selected : lead?.slug ?? null
  const pick = (slug: string) => {
    setPinned(slug)
    setSelected(slug)
  }
  const rerouted = useAvoidPaths(fitting.map((r) => bySlug.get(r.slug)!), s.avoid)
  const pathOf = (r: RouteData): LngLat[] => rerouted.paths.get(r.slug) ?? shapes.get(r.slug) ?? []

  const lines: MapLine[] = fitting.flatMap((r) => {
    const path = pathOf(bySlug.get(r.slug)!)
    return path.length > 1 ? [{ id: r.slug, path, active: r.slug === activeSlug }] : []
  })
  const activeRoute = activeSlug ? bySlug.get(activeSlug) : undefined
  const activePath = activeRoute ? pathOf(activeRoute) : []
  const focus = activePath.length > 1 ? activePath : activeRoute ? activeRoute.waypoints : lines.flatMap((l) => l.path)

  if (s.category == null && !s.garageLoading) {
    return <Onboarding onPick={(c) => void s.setCategory(c)} />
  }

  const top = lead
  const rest = fitting.filter((r) => r.slug !== lead?.slug)
  const updatedMin = latestFetch ? Math.max(0, Math.round((now.getTime() - Date.parse(latestFetch)) / 60_000)) : null

  return (
    <div className="rw-grain min-h-full">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 pb-16 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6 lg:pt-6">
        <section className="min-w-0 space-y-4">
          <header className="flex items-end justify-between gap-3">
            <div>
            <p className="rw-eyebrow text-primary">
              {clock(now)} · {updatedMin == null ? 'Loading conditions' : `Weather updated ${updatedMin} min ago`}
            </p>
            <h1 className="rw-display rw-title mt-1 text-3xl leading-tight sm:text-4xl">Where should I ride?</h1>
            </div>
            <Button size="sm" onClick={() => (s.isSignedIn ? setAdding(true) : setShowAuth(true))}>
              <Plus className="size-4" aria-hidden /> Add route
            </Button>
          </header>

          <RideControls
            now={now}
            category={category}
            bikeLabel={s.garage.bikeLabel}
            origin={s.origin}
            budgetMin={s.budgetMin}
            leaveOffset={s.leaveOffset}
            isSignedIn={s.isSignedIn}
            onCategory={(c) => void s.setCategory(c)}
            onOrigin={(o) => void s.setOrigin(o)}
            onBudget={s.setBudget}
            onLeave={s.setLeaveOffset}
            sorts={s.sorts}
            onSort={s.toggleSort}
            avoid={s.avoid}
            avoidStatus={rerouted.failed ? 'failed' : rerouted.busy ? 'busy' : 'idle'}
            onAvoid={s.toggleAvoid}
          />
          {hidden > 0 && (
            <p className="text-xs text-muted-foreground">
              {hidden} {hidden === 1 ? 'route is' : 'routes are'} hidden because {hidden === 1 ? 'it uses' : 'they use'} {s.avoid.join(', ')}.
            </p>
          )}

          <div className="h-56 overflow-hidden rounded-2xl border border-border lg:hidden">
            <RideMap lines={lines} pins={[{ id: 'origin', lng: s.origin.lng, lat: s.origin.lat, tone: 'origin', label: s.origin.label }]} focus={focus} onLineClick={pick} />
          </div>

          {loading ? (
            <LoadingCards />
          ) : !routes.length ? (
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="font-semibold text-foreground">Getting the routes ready…</p>
              <p className="mt-1 text-sm text-muted-foreground">
                The first load pulls routes and live weather. {s.isSignedIn ? 'This takes a few seconds.' : 'If nothing shows up, sign in once and it will load.'}
              </p>
            </div>
          ) : top ? (
            <>
              {pinnedLead && (
                <button type="button" onClick={() => setPinned(null)} className="text-xs font-semibold text-primary hover:underline">
                  Back to the top pick
                </button>
              )}
            <TopPick
              score={top}
              route={bySlug.get(top.slug)!}
              query={s.query}
              origin={s.origin}
              avoid={s.avoid}
              heading={pinnedLead ? 'Selected route' : s.sorts.length > 1 ? 'Best match right now' : SORTS.find((o) => o.id === s.sorts[0])!.pick}
              active={activeSlug === top.slug}
              onSelect={() => setSelected(top.slug)}
              explain={
                <PickExplain key={top.slug} slug={top.slug} origin={s.origin} budgetMin={s.budgetMin} leaveAt={leaveAt} signedIn={s.isSignedIn} auto />
              }
            />
            </>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-5">
              <p className="font-semibold text-foreground">Nothing fits in {formatDuration(s.budgetMin)} from {s.origin.label}.</p>
              <p className="mt-1 text-sm text-muted-foreground">Give yourself more time or start from another area.</p>
            </div>
          )}

          {rest.length > 0 && (
            <div className="space-y-2">
              <p className="rw-eyebrow text-muted-foreground">Also good</p>
              {rest.map((r) => (
                <RouteRow key={r.slug} score={r} route={bySlug.get(r.slug)!} query={s.query} active={activeSlug === r.slug} onSelect={() => setSelected(r.slug)} />
              ))}
            </div>
          )}

          {far.length > 0 && (
            <div>
              <button type="button" onClick={() => setShowFar((v) => !v)} className="flex w-full items-center justify-between py-2 text-left">
                <span className="rw-eyebrow text-muted-foreground">Needs more time ({far.length})</span>
                <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', showFar && 'rotate-180')} aria-hidden />
              </button>
              {showFar && (
                <div className="space-y-2">
                  {far.map((r) => (
                    <RouteRow key={r.slug} score={r} route={bySlug.get(r.slug)!} query={s.query} muted />
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="hidden lg:block">
          <div className="sticky top-4 h-[calc(100vh-7rem)] overflow-hidden rounded-2xl border border-border">
            <RideMap lines={lines} pins={[{ id: 'origin', lng: s.origin.lng, lat: s.origin.lat, tone: 'origin', label: s.origin.label }]} focus={focus} onLineClick={pick} />
          </div>
        </aside>
      </div>
      {adding && <AddRouteDialog open={adding} onClose={() => setAdding(false)} start={[s.origin.lng, s.origin.lat]} />}
      {showAuth && <AuthOverlay onClose={() => setShowAuth(false)} />}
    </div>
  )
}

function Onboarding({ onPick }: { onPick: (c: (typeof CATEGORIES)[number]) => void }) {
  return (
    <div className="rw-grain flex min-h-full items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg">
        <p className="rw-eyebrow text-primary">Step 1 of 1</p>
        <h1 className="rw-display rw-title mt-1 text-4xl">What do you ride?</h1>
        <p className="mt-2 text-sm text-muted-foreground">Your bike type changes which roads are worth it. You can pick the exact model later.</p>
        <div className="mt-6 grid gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onPick(c)}
              className="rw-lift group flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-left hover:border-primary"
            >
              <span>
                <span className="block font-semibold text-foreground">{CATEGORY_INFO[c].label}</span>
                <span className="block text-sm text-muted-foreground">{CATEGORY_INFO[c].blurb}</span>
              </span>
              <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-primary" aria-hidden />
            </button>
          ))}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Know your model?{' '}
          <Link to="/garage" className="font-semibold text-primary hover:underline">
            Find it in the garage
          </Link>
        </p>
      </div>
    </div>
  )
}

function TopPick({
  score,
  route,
  query,
  origin,
  avoid,
  heading,
  active,
  onSelect,
  explain,
}: {
  heading: string
  score: RouteScore
  route: RouteData
  query: string
  origin: { lat: number; lng: number }
  avoid: Avoid[]
  active: boolean
  onSelect: () => void
  explain: React.ReactNode
}) {
  const w = score.weather
  return (
    <article
      className={cn('rw-lift relative overflow-hidden rounded-2xl border bg-card p-4 shadow-[0_8px_30px_rgba(0,0,0,0.35)]', active ? 'border-primary/40' : 'border-border')}
      onMouseEnter={onSelect}
    >
      <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary via-primary/40 to-transparent" />
      <SaveStar kind="route" refId={route.slug} />
      <div className="flex items-start gap-3 pr-8">
        <ScoreRing score={score.score} size={68} />
        <div className="min-w-0 flex-1">
          <p className="rw-eyebrow text-primary">{heading}</p>
          <h2 className="rw-display mt-0.5 text-2xl leading-tight text-foreground">{route.name}</h2>
          <p className="text-sm text-muted-foreground">
            {route.region} · {route.distanceMi} mi · {formatDuration(route.rideMin)} of riding
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-black/20 p-3">
        <Stat label="Ride" value={`${clock(score.rideStart)}–${clock(score.rideEnd)}`} />
        <Stat label="Weather" value={w ? `${weatherLabel(w.code)}, ${w.tempMax}°` : '—'} />
        <Stat label="Total time" value={formatDuration(score.totalMin)} />
      </div>
      <div className="mt-3">
        <ReasonChips reasons={score.reasons} />
      </div>
      <div className="mt-3">{explain}</div>
      <div className="mt-4 flex gap-2">
        <a
          href={googleMapsUrl(origin, route.waypoints, avoid)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Navigation2 className="size-4" aria-hidden /> Ride it in Google Maps
        </a>
        <Link
          to={`/route/${route.slug}${query ? `?${query}` : ''}`}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-foreground hover:bg-accent"
        >
          Details
        </Link>
      </div>
      {score.goldenHour && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-200">
          <Sunset className="size-3.5" aria-hidden /> You will be out during golden hour. Check Photo Spots near this route.
        </p>
      )}
    </article>
  )
}

function RouteRow({ score, route, query, active, muted, onSelect }: { score: RouteScore; route: RouteData; query: string; active?: boolean; muted?: boolean; onSelect?: () => void }) {
  return (
    <Link
      to={`/route/${route.slug}${query ? `?${query}` : ''}`}
      onMouseEnter={onSelect}
      onFocus={onSelect}
      className={cn(
        'rw-lift relative flex items-center gap-3 rounded-xl border bg-card p-3 pr-10 hover:border-primary/40',
        active ? 'border-primary/40' : 'border-border',
        muted && 'opacity-70',
      )}
    >
      <ScoreRing score={score.score} size={44} muted={muted} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold text-foreground">{route.name}</div>
        <div className="truncate text-xs text-muted-foreground">
          {muted
            ? `Needs ${formatDuration(score.totalMin)} · ${route.region}`
            : `${clock(score.rideStart)}–${clock(score.rideEnd)} · ${score.reasons.filter((r) => r.tone !== 'good').map((r) => r.text)[0] ?? score.reasons[0]?.text ?? ''}`}
        </div>
      </div>
      <SaveStar kind="route" refId={route.slug} className="right-1.5 top-1.5" />
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  )
}

function LoadingCards() {
  return (
    <div className="space-y-2" aria-busy="true">
      <div className="h-64 animate-pulse rounded-2xl bg-card" />
      <div className="h-16 animate-pulse rounded-xl bg-card" />
      <div className="h-16 animate-pulse rounded-xl bg-card" />
    </div>
  )
}
