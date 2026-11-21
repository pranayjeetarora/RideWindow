import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Search, Trash2 } from 'lucide-react'
import { useToast } from '@/components/ui'
import { BIKES, CATEGORIES, CATEGORY_INFO, findBike, searchBikes, type Bike, type Category } from '../../../data/bikes'
import { ORIGINS } from '../../../data/seed'
import { useRideSettings } from '../../../hooks/useRideSettings'
import { useMyBikes } from '../../../hooks/useMyBikes'
import { bikeName } from '../../../lib/garage'
import { Pill } from '../../../components/ride/bits'
import { cn } from '../../../lib/utils'

export default function GaragePage() {
  const s = useRideSettings()
  const mine = useMyBikes(true)
  const { success, error } = useToast()
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchBikes(query).slice(0, query ? 40 : 12), [query])
  const current = findBike(s.garage.bikeId)

  const pickBike = async (b: Bike) => {
    try {
      await mine.add(b)
      success(`${b.model} saved`, `Filed under ${CATEGORY_INFO[b.category].label}.`)
    } catch (e) {
      error('Could not save', e instanceof Error ? e.message : undefined)
    }
  }

  const pickCategory = async (c: Category) => {
    try {
      await s.saveGarage({ category: c })
    } catch (e) {
      error('Could not save', e instanceof Error ? e.message : undefined)
    }
  }

  return (
    <div className="rw-grain min-h-full">
      <div className="mx-auto max-w-3xl space-y-6 px-4 pb-16 pt-6">
        <header>
          <p className="rw-eyebrow text-primary">Garage</p>
          <h1 className="rw-display mt-1 text-3xl text-foreground sm:text-4xl">{current ? `${current.make} ${current.model}` : s.garage.bikeLabel ?? 'Pick your bike'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {s.category ? `Ride picks are tuned for ${CATEGORY_INFO[s.category].label.toLowerCase()} bikes. ${CATEGORY_INFO[s.category].blurb}` : 'Your bike decides which roads are worth riding.'}
          </p>
        </header>

        {mine.bikes.length > 0 && (
          <section className="space-y-3">
            <h2 className="rw-eyebrow text-muted-foreground">Your bikes ({mine.bikes.length})</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {mine.bikes.map((b) => {
                const on = s.garage.bikeId === b.id
                return (
                  <div key={b.id} className={cn('flex items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2.5', on ? 'border-primary' : 'border-border')}>
                    <button
                      type="button"
                      onClick={() => void s.saveGarage({ bikeId: b.id, bikeLabel: bikeName(b), category: b.category })}
                      className="min-w-0 text-left"
                      aria-label={`Use ${bikeName(b)} for ride picks`}
                    >
                      <span className="block truncate text-sm font-semibold text-foreground">{bikeName(b)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {CATEGORY_INFO[b.category].label}
                        {on ? ' · used for ride picks' : ''}
                      </span>
                    </button>
                    {b.rowId && (
                      <button type="button" onClick={() => void mine.remove(b)} className="shrink-0 text-muted-foreground hover:text-rose-300" aria-label={`Remove ${bikeName(b)}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <h2 className="rw-eyebrow text-muted-foreground">{mine.bikes.length > 0 ? 'Add another bike' : 'Find your bike'}</h2>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Try "zx6r", "rebel" or "africa twin" (${BIKES.length} models)`}
              className="h-11 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary"
              aria-label="Search bikes"
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {results.map((b) => {
              const on = mine.bikes.some((x) => x.id === b.id)
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!mine.ready}
                  onClick={() => pickBike(b)}
                  className={cn('flex items-center justify-between rounded-xl border bg-card px-3 py-2.5 text-left transition-colors', on ? 'border-primary' : 'border-border hover:border-primary/40')}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground">{b.model}</span>
                    <span className="block text-xs text-muted-foreground">
                      {b.make} · {CATEGORY_INFO[b.category].label}
                    </span>
                  </span>
                  {on && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
                </button>
              )
            })}
          </div>
          {!results.length && <p className="text-sm text-muted-foreground">Not listed? Pick the closest category below.</p>}
        </section>

        <section className="space-y-3">
          <h2 className="rw-eyebrow text-muted-foreground">Category</h2>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Pill key={c} active={s.category === c} onClick={() => pickCategory(c)}>
                {CATEGORY_INFO[c].label}
              </Pill>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Picking a bike sets this for you. Change it if you ride your bike differently, like a sport bike you tour on.</p>
        </section>

        <section className="space-y-3">
          <h2 className="rw-eyebrow text-muted-foreground">Usually ride from</h2>
          <div className="flex flex-wrap gap-1.5">
            {ORIGINS.map((o) => (
              <Pill key={o.id} active={s.origin.id === o.id} onClick={() => void s.setOrigin(o)}>
                {o.label}
              </Pill>
            ))}
            {!ORIGINS.some((o) => o.id === s.origin.id) && <Pill active>{s.origin.label}</Pill>}
          </div>
        </section>

        <Link to="/home" className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          See where to ride
        </Link>
      </div>
    </div>
  )
}
