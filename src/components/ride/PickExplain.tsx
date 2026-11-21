import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthOverlay } from 'deepspace'
import { Search, Sparkles } from 'lucide-react'
import { callAction } from '../../lib/actions'
import { CATEGORY_INFO, searchBikes, type Bike } from '../../data/bikes'
import { bikeName, type MyBike } from '../../lib/garage'
import { useMyBikes } from '../../hooks/useMyBikes'
import type { Origin } from '../../lib/types'

const cache = new Map<string, string>()
let rememberedBikeId: string | null = null

interface Props {
  slug: string
  origin: Origin
  budgetMin: number
  leaveAt: Date
  signedIn: boolean
  auto?: boolean
}

export default function PickExplain({ slug, origin, budgetMin, leaveAt, signedIn, auto = false }: Props) {
  const { bikes, add, loading: bikesLoading } = useMyBikes(signedIn)
  const [chosenId, setChosenId] = useState<string | null>(rememberedBikeId)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  const bike: MyBike | null = bikes.length === 1 ? bikes[0] : bikes.find((b) => b.id === chosenId) ?? null

  const hour = new Date(leaveAt)
  hour.setMinutes(0, 0, 0)
  const key = [slug, bike?.id ?? 'none', origin.lat.toFixed(2), origin.lng.toFixed(2), budgetMin, hour.toISOString()].join('|')

  const load = async () => {
    if (!bike) return
    setLoading(true)
    setError(null)
    const res = await callAction<{ text: string }>('explainPick', {
      slug,
      bikeId: bike.id,
      bikeLabel: bikeName(bike),
      category: bike.category,
      originLat: origin.lat,
      originLng: origin.lng,
      budgetMin,
      leaveAt: leaveAt.toISOString(),
    })
    setLoading(false)
    if (res.ok && res.data.text?.trim()) {
      cache.set(key, res.data.text)
      setText(res.data.text)
    } else setError(res.ok ? 'The AI sent back an empty answer. Try again.' : res.error)
  }

  useEffect(() => {
    setText(cache.get(key) ?? null)
    setError(null)
    if (auto && signedIn && bike && !cache.has(key)) void load()
  }, [key, auto, signedIn])

  const choose = (b: MyBike) => {
    rememberedBikeId = b.id
    setChosenId(b.id)
    setText(null)
    setError(null)
  }

  const addBike = async (b: Bike) => {
    setAdding(true)
    setError(null)
    try {
      rememberedBikeId = b.id
      setChosenId(b.id)
      await add(b)
      setQuery('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save that bike. Try again.')
    } finally {
      setAdding(false)
    }
  }

  const results = useMemo(() => searchBikes(query).slice(0, query ? 6 : 4), [query])

  let body: React.ReactNode
  if (text && bike) {
    body = (
      <>
        <p className="text-sm leading-relaxed text-foreground">{text}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>For your {bikeName(bike)}</span>
          {bikes.length > 1 && (
            <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setChosenId(null)}>
              Change bike
            </button>
          )}
        </p>
      </>
    )
  } else if (!signedIn) {
    body = (
      <p className="text-sm text-muted-foreground">
        <button type="button" className="font-semibold text-primary underline-offset-2 hover:underline" onClick={() => setShowAuth(true)}>
          Sign in
        </button>{' '}
        to get a plain-English take on this ride for your bike.
      </p>
    )
  } else if (bikesLoading) {
    body = (
      <div className="space-y-1.5" aria-busy="true">
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-white/10" />
      </div>
    )
  } else if (bikes.length === 0) {
    body = (
      <div className="space-y-2">
        <p className="text-sm text-foreground">Which bike do you ride? It goes in your garage and shapes the read.</p>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Try "zx6r", "rebel" or "africa twin"'
            aria-label="Search for your bike"
            className="h-9 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-sm text-foreground outline-none focus:border-primary"
          />
        </label>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {results.map((b) => (
            <button
              key={b.id}
              type="button"
              disabled={adding}
              onClick={() => void addBike(b)}
              className="rounded-lg border border-border bg-card px-3 py-2 text-left transition-colors hover:border-primary/50 disabled:opacity-60"
            >
              <span className="block truncate text-sm font-semibold text-foreground">{bikeName(b)}</span>
              <span className="block text-xs text-muted-foreground">{CATEGORY_INFO[b.category].label}</span>
            </button>
          ))}
        </div>
        {error && <p className="text-xs text-rose-300">{error}</p>}
      </div>
    )
  } else if (!bike) {
    body = (
      <div className="space-y-2">
        <p className="text-sm text-foreground">Which bike is this for?</p>
        <div className="flex flex-wrap gap-1.5">
          {bikes.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => choose(b)}
              className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/50"
            >
              {bikeName(b)}
            </button>
          ))}
        </div>
        <Link to="/garage" className="inline-block text-xs font-semibold text-primary hover:underline">
          Add another bike in your garage
        </Link>
      </div>
    )
  } else if (loading) {
    body = (
      <div className="space-y-1.5" aria-busy="true" aria-live="polite">
        <p className="text-xs text-muted-foreground">Reading this ride for your {bikeName(bike)}…</p>
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-white/10" />
      </div>
    )
  } else {
    body = (
      <div className="flex items-center justify-between gap-2">
        <p className={error ? 'text-sm text-rose-300' : 'text-sm text-muted-foreground'}>{error ?? `Get a quick take on how this ride suits your ${bikeName(bike)}.`}</p>
        <button type="button" onClick={() => void load()} className="shrink-0 text-sm font-semibold text-primary hover:underline">
          {error ? 'Retry' : 'Explain'}
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/[0.06] p-3">
      <div className="mb-1 flex items-center gap-1.5 text-primary">
        <Sparkles className="size-3.5" aria-hidden />
        <span className="rw-eyebrow">The read</span>
      </div>
      {body}
      {showAuth && <AuthOverlay onClose={() => setShowAuth(false)} />}
    </div>
  )
}
