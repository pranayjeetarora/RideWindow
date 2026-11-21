import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import type { Reason } from '../../lib/score'

export function ScoreRing({ score, size = 64, muted = false }: { score: number; size?: number; muted?: boolean }) {
  const stroke = size > 56 ? 6 : 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const color = muted ? '#5b5a55' : score >= 75 ? 'var(--color-primary)' : score >= 55 ? '#e6b450' : '#8c8a83'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`Score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(100, score)) / 100)}
        />
      </svg>
      <span className={cn('rw-display absolute inset-0 flex items-center justify-center tabular-nums', size > 56 ? 'text-xl' : 'text-sm')} style={{ color }}>
        {score}
      </span>
    </div>
  )
}

const TONE = {
  good: { icon: CheckCircle2, cls: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/20' },
  warn: { icon: AlertTriangle, cls: 'text-amber-200 bg-amber-500/10 border-amber-400/20' },
  bad: { icon: XCircle, cls: 'text-rose-300 bg-rose-500/10 border-rose-400/20' },
} as const

export function ReasonChips({ reasons, limit }: { reasons: Reason[]; limit?: number }) {
  const list = limit ? reasons.slice(0, limit) : reasons
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((r, i) => {
        const { icon: Icon, cls } = TONE[r.tone]
        return (
          <span key={`${r.text}-${i}`} className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium', cls)}>
            <Icon className="size-3" aria-hidden />
            {r.text}
          </span>
        )
      })}
    </div>
  )
}

export function Pill({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-muted-foreground hover:text-foreground',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="rw-eyebrow text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold text-foreground">{value}</div>
    </div>
  )
}
