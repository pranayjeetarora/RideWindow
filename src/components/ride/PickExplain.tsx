import { useEffect, useState } from 'react'
import { AuthOverlay } from 'deepspace'
import { Sparkles } from 'lucide-react'
import { callAction } from '../../lib/actions'
import type { Category } from '../../data/bikes'
import type { Origin } from '../../lib/types'

const cache = new Map<string, string>()

interface Props {
  slug: string
  category: Category
  origin: Origin
  budgetMin: number
  leaveAt: Date
  signedIn: boolean
  auto?: boolean
}

export default function PickExplain({ slug, category, origin, budgetMin, leaveAt, signedIn, auto = false }: Props) {
  const hour = new Date(leaveAt)
  hour.setMinutes(0, 0, 0)
  const key = [slug, category, origin.lat.toFixed(2), origin.lng.toFixed(2), budgetMin, hour.toISOString()].join('|')
  const [text, setText] = useState<string | null>(cache.get(key) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showAuth, setShowAuth] = useState(false)

  const load = async () => {
    setLoading(true)
    setError(null)
    const res = await callAction<{ text: string }>('explainPick', {
      slug,
      category,
      originLat: origin.lat,
      originLng: origin.lng,
      budgetMin,
      leaveAt: leaveAt.toISOString(),
    })
    setLoading(false)
    if (res.ok) {
      cache.set(key, res.data.text)
      setText(res.data.text)
    } else setError(res.error)
  }

  useEffect(() => {
    setText(cache.get(key) ?? null)
    setError(null)
    if (auto && signedIn && !cache.has(key)) void load()
  }, [key, auto, signedIn])

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/[0.06] p-3">
      <div className="mb-1 flex items-center gap-1.5 text-primary">
        <Sparkles className="size-3.5" aria-hidden />
        <span className="rw-eyebrow">The read</span>
      </div>
      {text ? (
        <p className="text-sm leading-relaxed text-foreground">{text}</p>
      ) : loading ? (
        <div className="space-y-1.5" aria-busy="true">
          <div className="h-3 w-full animate-pulse rounded bg-white/10" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-white/10" />
        </div>
      ) : !signedIn ? (
        <p className="text-sm text-muted-foreground">
          <button type="button" className="font-semibold text-primary underline-offset-2 hover:underline" onClick={() => setShowAuth(true)}>
            Sign in
          </button>{' '}
          to get a plain-English take on this ride.
        </p>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{error ?? 'Get a quick take on why this ride works right now.'}</p>
          <button type="button" onClick={load} className="shrink-0 text-sm font-semibold text-primary hover:underline">
            {error ? 'Retry' : 'Explain'}
          </button>
        </div>
      )}
      {showAuth && <AuthOverlay onClose={() => setShowAuth(false)} />}
    </div>
  )
}
