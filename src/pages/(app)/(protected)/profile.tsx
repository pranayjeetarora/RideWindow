import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth, useUser } from 'deepspace'
import { Camera, Compass, Sparkles } from 'lucide-react'
import { compassLabel } from '../../../lib/geo'
import { scoreRoute } from '../../../lib/score'
import { formatDuration } from '../../../lib/time'
import type { RouteData } from '../../../lib/types'
import { isMine, useRoutes, useSaved, useSpots } from '../../../hooks/useRideData'
import { leaveTime, useNow, useRideSettings } from '../../../hooks/useRideSettings'
import SaveStar from '../../../components/ride/SaveStar'
import { Pill, ScoreRing } from '../../../components/ride/bits'

type Tab = 'routes' | 'spots' | 'mine'

export default function ProfilePage() {
  const { user } = useUser()
  const { userId } = useAuth()
  const now = useNow()
  const s = useRideSettings()
  const { routes, conditions } = useRoutes()
  const { spots } = useSpots()
  const saved = useSaved()
  const [tab, setTab] = useState<Tab>('routes')

  const savedRoutes = routes.filter((r) => saved.savedIds('route').includes(r.slug))
  const savedSpots = spots.filter((sp) => saved.savedIds('spot').includes(sp.id))
  const mine = routes.filter((r) => isMine(r, userId))
  const leaveAt = leaveTime(now, s.leaveOffset)

  const scoreOf = (route: RouteData) =>
    scoreRoute({ route, conditions: conditions.get(route.slug) ?? null, category: s.category ?? 'sport', origin: s.origin, leaveAt, budgetMin: s.budgetMin }).score

  const routeList = (list: RouteData[], empty: string) =>
    list.length === 0 ? (
      <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">{empty}</p>
    ) : (
      <div className="space-y-2">
        {list.map((r) => (
          <Link
            key={r.slug}
            to={`/route/${r.slug}`}
            className="relative flex items-center gap-3 rounded-xl border border-border bg-card p-3 pr-10 transition-colors hover:border-primary/40"
          >
            <SaveStar kind="route" refId={r.slug} className="right-1.5 top-1.5" />
            <ScoreRing score={scoreOf(r)} size={44} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-foreground">{r.name}</div>
              <div className="truncate text-xs text-muted-foreground">
                {r.region} · {r.distanceMi} mi · {formatDuration(r.rideMin)} of riding
                {r.source === 'user' && r.quality != null ? ` · AI review ${r.quality}/100` : ''}
              </div>
            </div>
          </Link>
        ))}
      </div>
    )

  return (
    <div className="rw-grain min-h-full">
      <div className="mx-auto max-w-3xl px-4 pb-16 pt-6">
        <p className="rw-eyebrow text-primary">Profile</p>
        <h1 className="rw-display mt-1 text-3xl text-foreground sm:text-4xl">{user?.name || user?.email || 'Your profile'}</h1>

        <div className="mt-5 flex flex-wrap gap-1.5">
          <Pill active={tab === 'routes'} onClick={() => setTab('routes')}>
            Saved routes ({savedRoutes.length})
          </Pill>
          <Pill active={tab === 'spots'} onClick={() => setTab('spots')}>
            Saved spots ({savedSpots.length})
          </Pill>
          <Pill active={tab === 'mine'} onClick={() => setTab('mine')}>
            My routes ({mine.length})
          </Pill>
        </div>

        <div className="mt-4">
          {tab === 'routes' && routeList(savedRoutes, 'No saved routes yet. Tap the star on any route to keep it here.')}
          {tab === 'mine' && (
            <>
              {mine.some((r) => r.quality != null) && (
                <p className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Sparkles className="size-3.5 text-primary" aria-hidden /> Open a route to edit it. Changes show up for everyone.
                </p>
              )}
              {routeList(mine, 'You have not added a route yet. Use Add route on the Ride now page.')}
            </>
          )}
          {tab === 'spots' &&
            (savedSpots.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">No saved spots yet. Tap the star on any photo spot to keep it here.</p>
            ) : (
              <div className="space-y-2">
                {savedSpots.map((sp) => (
                  <Link
                    key={sp.id}
                    to={`/spots?spot=${sp.id}`}
                    className="relative flex gap-3 rounded-xl border border-border bg-card p-3 pr-10 transition-colors hover:border-primary/40"
                  >
                    <SaveStar kind="spot" refId={sp.id} className="right-1.5 top-1.5" />
                    {sp.photoUrl ? (
                      <img src={sp.photoUrl} alt={sp.name} className="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                    ) : (
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-black/30">
                        <Camera className="size-5 text-muted-foreground" aria-hidden />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-foreground">{sp.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {sp.region} · <Compass className="inline size-3" aria-hidden /> faces {compassLabel(sp.facing)}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{sp.note}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ))}
        </div>
      </div>
    </div>
  )
}
