import { useState } from 'react'
import { AuthOverlay, useAuth } from 'deepspace'
import { Star } from 'lucide-react'
import { useSaved, type SavedKind } from '../../hooks/useRideData'
import { cn } from '../../lib/utils'

export default function SaveStar({ kind, refId, className }: { kind: SavedKind; refId: string; className?: string }) {
  const { isSignedIn } = useAuth()
  const { isSaved, toggle } = useSaved()
  const [showAuth, setShowAuth] = useState(false)
  const saved = isSignedIn && isSaved(kind, refId)
  const label = saved ? 'Saved. Click to remove' : 'Save'

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-pressed={saved}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (!isSignedIn) setShowAuth(true)
          else void toggle(kind, refId)
        }}
        className={cn('group absolute right-2 top-2 z-10 rounded-full p-1 transition-colors', saved ? 'text-amber-300' : 'text-muted-foreground hover:text-amber-300', className)}
      >
        <Star className={cn('size-5', saved && 'fill-current')} aria-hidden />
        <span className="pointer-events-none absolute right-full top-1/2 mr-1 -translate-y-1/2 whitespace-nowrap rounded bg-black/85 px-2 py-0.5 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
          {label}
        </span>
      </button>
      {showAuth && <AuthOverlay onClose={() => setShowAuth(false)} />}
    </>
  )
}
