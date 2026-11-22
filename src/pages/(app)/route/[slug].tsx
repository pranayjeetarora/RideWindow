import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from 'deepspace'
import { ArrowLeft, Camera, Navigation2, Pencil, Sparkles, Trash2, TriangleAlert } from 'lucide-react'
import { CATEGORY_INFO } from '../../../data/bikes'
import { googleMapsUrl, nearestOnPath, routeUses } from '../../../lib/geo'
import { scoreRoute, weatherLabel } from '../../../lib/score'
import { spotVerdict, sunDay } from '../../../lib/sun'
import { addMinutes, clock, formatDuration, localParts } from '../../../lib/time'
import { TRAFFIC_LABEL, trafficAt } from '../../../lib/traffic'
import { callAction } from '../../../lib/actions'
import AddRouteDialog from '../../../components/ride/AddRouteDialog'
import SaveStar from '../../../components/ride/SaveStar'
import { useAvoidPaths } from '../../../hooks/useAvoidPaths'
import { useIsAdmin } from '../../../hooks/useIsAdmin'
import { isMine, useRoutes, useSpots } from '../../../hooks/useRideData'
import { leaveTime, useNow, useRideSettings } from '../../../hooks/useRideSettings'
import RideMap from '../../../components/ride/RideMap'
import PickExplain from '../../../components/ride/PickExplain'
import { ReasonChips, ScoreRing, Stat } from '../../../components/ride/bits'
import { cn } from '../../../lib/utils'

export default function RouteDetailPage() {
  const { slug } = useParams()
  const now = useNow()
  const s = useRideSettings()
  const { userId } = useAuth()
  const admin = useIsAdmin()
  const [editing, setEditing] = useState(false)
  const navigate = useNavigate()
  const { routes, conditions, shapes, loading } = useRoutes()
  const { spots } = useSpots()
  const route = routes.find((r) => r.slug === slug)
  const category = s.category ?? 'sport'
  const leaveAt = leaveTime(now, s.leaveOffset)

  const result = useMemo(
    () => (route ? scoreRoute({ route, conditions: conditions.get(route.slug) ?? null, category, origin: s.origin, leaveAt, budgetMin: s.budgetMin }) : null),
    [route, conditions, category, s.origin, leaveAt.getTime(), s.budgetMin],
  )

  const rerouted = useAvoidPaths(route ? [route] : [], s.avoid)
  const snapped = route ? rerouted.paths.get(route.slug) ?? shapes.get(route.slug) : undefined
  const path = snapped ?? route?.waypoints ?? []
  const nearby = useMemo(
    () =>
      route
        ? spots
            .map((sp) => ({ sp, miles: nearestOnPath({ lat: sp.lat, lng: sp.lng }, path) }))
            .filter((x) => x.miles <= 15)
            .sort((a, b) => a.miles - b.miles)
        : [],
    [spots, route, path],
  )

  if (!route || !result) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Link to={`/home${s.query ? `?${s.query}` : ''}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Back
        </Link>
        <p className="mt-6 text-muted-foreground">{loading ? 'Loading route…' : 'That route does not exist.'}</p>
      </div>
    )
  }

  const cond = conditions.get(route.slug)
  const hours: Array<{ t: Date; temp: number; rain: number; gust: number; code: number }> = []
  if (cond?.series.start) {
    const start = Date.parse(cond.series.start)
    for (let t = new Date(result.rideStart); t <= addMinutes(result.rideEnd, 59); t = addMinutes(t, 60)) {
      const i = Math.floor((t.getTime() - start) / 3_600_000)
      if (i >= 0 && i < cond.series.temp.length) hours.push({ t, temp: cond.series.temp[i], rain: cond.series.rain[i], gust: cond.series.gust[i], code: cond.series.code[i] })
    }
  }
  const { day } = localParts(result.rideStart)
  const startHour = localParts(result.rideStart).hour
  const endHour = localParts(result.rideEnd).hour
  const inWindow = (h: number) => (startHour <= endHour ? h >= startHour && h <= endHour : h >= startHour || h <= endHour)
  const sun = sunDay(result.rideStart, route.waypoints[0][1], route.waypoints[0][0])

  return (
    <div className="rw-grain min-h-full">
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-4">
        <Link to={`/home${s.query ? `?${s.query}` : ''}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> All picks
        </Link>
        <header className="relative mt-3 flex items-start gap-4 pr-10">
          <SaveStar kind="route" refId={route.slug} className="right-0 top-0" />
          <ScoreRing score={result.score} size={72} muted={!result.fits} />
          <div className="min-w-0">
            <p className="rw-eyebrow text-primary">
              {route.region} · for {CATEGORY_INFO[category].label.toLowerCase()} bikes
            </p>
            <h1 className="rw-display text-3xl leading-tight text-foreground sm:text-4xl">{route.name}</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{route.summary}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {routeUses(route).length ? `Uses ${routeUses(route).join(', ')}` : route.roadsChecked ? 'No highways, toll roads or ferries' : 'Road check pending'}
            </p>
            {route.quality != null && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-border bg-card p-2.5 text-xs text-muted-foreground">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="font-semibold text-foreground">AI review {route.quality ?? '?'}/100.</span> {route.review}
                </span>
              </div>
            )}
            {(isMine(route, userId) || admin) && (
              <div className="mt-2 flex gap-3">
                <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                  <Pencil className="size-3" aria-hidden /> {isMine(route, userId) ? 'Edit my route' : 'Edit route'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await callAction('deleteRoute', { slug: route.slug })
                    if (res.ok) navigate('/home')
                  }}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-rose-300"
                >
                  <Trash2 className="size-3" aria-hidden /> {isMine(route, userId) ? 'Remove my route' : 'Remove route'}
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="h-72 overflow-hidden rounded-2xl border border-border lg:h-[26rem]">
            <RideMap
              lines={snapped ? [{ id: route.slug, path: snapped, active: true }] : []}
              pins={[
                { id: 'origin', lng: s.origin.lng, lat: s.origin.lat, tone: 'origin', label: s.origin.label },
                ...nearby.map(({ sp }) => ({ id: sp.id, lng: sp.lng, lat: sp.lat, tone: spotVerdict(sp.facing, sp.lat, sp.lng, result.rideStart).tonight ? ('glow' as const) : ('spot' as const), label: sp.name })),
              ]}
              focus={path}
            />
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-border bg-card p-4">
              <Stat label="Get there" value={formatDuration(result.approachMin)} />
              <Stat label="Ride" value={formatDuration(route.rideMin)} />
              <Stat label="Round trip" value={formatDuration(result.totalMin)} />
              <Stat label="Start riding" value={clock(result.rideStart)} />
              <Stat label="Done by" value={clock(result.rideEnd)} />
              <Stat label="Sunset" value={clock(sun.sunset)} />
            </div>
            <ReasonChips reasons={result.reasons} />
            <PickExplain slug={route.slug} origin={s.origin} budgetMin={s.budgetMin} leaveAt={leaveAt} signedIn={s.isSignedIn} />
            <div className="flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-3 text-sm text-amber-100">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden />
              <span>{route.heads}</span>
            </div>
            <a
              href={googleMapsUrl(s.origin, route.waypoints, s.avoid)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Navigation2 className="size-4" aria-hidden /> Ride it in Google Maps
            </a>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="rw-eyebrow text-muted-foreground">Weather while you ride</h2>
            {hours.length ? (
              <div className="rw-scroll-x mt-3 flex gap-2 overflow-x-auto">
                {hours.map((h) => (
                  <div key={h.t.toISOString()} className="w-20 shrink-0 rounded-lg bg-black/20 p-2 text-center">
                    <div className="text-[11px] text-muted-foreground">{clock(h.t)}</div>
                    <div className="rw-display text-lg text-foreground">{h.temp}°</div>
                    <div className="text-[11px] text-muted-foreground">{weatherLabel(h.code)}</div>
                    <div className={cn('text-[11px]', h.rain >= 30 ? 'text-rose-300' : 'text-muted-foreground')}>{h.rain}% rain</div>
                    <div className={cn('text-[11px]', h.gust >= 25 ? 'text-amber-200' : 'text-muted-foreground')}>{h.gust} mph</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No forecast for this window yet. It refreshes every 30 minutes.</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="rw-eyebrow text-muted-foreground">Traffic pattern · {TRAFFIC_LABEL[route.traffic]}</h2>
            <div className="mt-3 flex h-24 items-end gap-[3px]" role="img" aria-label="Typical traffic by hour, with your riding window highlighted">
              {Array.from({ length: 24 }, (_, h) => {
                const v = trafficAt(route.traffic, day, h)
                return <div key={h} className={cn('flex-1 rounded-t-sm', inWindow(h) ? 'bg-primary' : 'bg-white/15')} style={{ height: `${Math.max(6, v * 100)}%` }} title={`${h}:00 · ${Math.round(v * 100)}%`} />
              })}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
              <span>12a</span>
              <span>6a</span>
              <span>12p</span>
              <span>6p</span>
              <span>11p</span>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Modeled from typical road use, not live traffic. Orange is when you will be on it.</p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4 md:col-span-2">
            <h2 className="rw-eyebrow text-muted-foreground">How the score adds up</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              {[
                { label: 'Fit for your bike', v: result.parts.fit, max: 45 },
                { label: 'Traffic', v: result.parts.traffic, max: 20 },
                { label: 'Weather', v: result.parts.weather, max: 25 },
                { label: 'Light', v: result.parts.light, max: 10 },
              ].map((p) => (
                <div key={p.label}>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{p.label}</span>
                    <span className="tabular-nums text-foreground">
                      {p.v}/{p.max}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/10">
                    <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(p.v / p.max) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {result.weather && (result.weather.rainMax >= 60 || result.weather.gustMax >= 40) && (
              <p className="mt-2 text-xs text-rose-300">Heavy rain or strong gusts also cut the total, since they make any road a bad ride.</p>
            )}
          </section>
        </div>

        <section className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="rw-eyebrow text-muted-foreground">Photo spots on the way</h2>
            <Link to="/spots" className="text-xs font-semibold text-primary hover:underline">
              All spots
            </Link>
          </div>
          {nearby.length ? (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {nearby.map(({ sp, miles }) => {
                const v = spotVerdict(sp.facing, sp.lat, sp.lng, result.rideStart)
                return (
                  <Link key={sp.id} to={`/spots?spot=${sp.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 hover:border-primary/40">
                    {sp.photoUrl ? (
                      <img src={sp.photoUrl} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-black/30">
                        <Camera className="size-5 text-muted-foreground" aria-hidden />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-foreground">{sp.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {miles < 1 ? 'On the route' : `${miles.toFixed(0)} mi off route`} · <span className={v.tonight ? 'text-primary' : ''}>{v.label}</span>
                        {v.bestAt ? ` · best ${clock(v.bestAt)}` : ''}
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              No spots near this route yet.{' '}
              <Link to="/spots" className="font-semibold text-primary hover:underline">
                Add one
              </Link>
            </p>
          )}
        </section>
      </div>
      {editing && <AddRouteDialog open={editing} editing={route} onClose={() => setEditing(false)} start={[s.origin.lng, s.origin.lat]} />}
    </div>
  )
}
