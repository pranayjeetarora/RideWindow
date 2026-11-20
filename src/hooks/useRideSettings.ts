import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from 'deepspace'
import { isCategory, type Category } from '../data/bikes'
import { ORIGINS } from '../data/seed'
import { AVOIDS, type Avoid } from '../lib/geo'
import { SORTS, type SortMode } from '../lib/score'
import type { Origin } from '../lib/types'
import { useGarage } from './useRideData'

const LOCAL_KEY = 'rw:guest'

function readLocal(): { category?: Category; origin?: Origin } {
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY)
    if (!raw) return {}
    const v = JSON.parse(raw) as { category?: unknown; origin?: Origin }
    return { category: isCategory(v.category) ? v.category : undefined, origin: v.origin }
  } catch {
    return {}
  }
}

function writeLocal(v: { category?: Category; origin?: Origin }) {
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(v))
  } catch {
    return
  }
}

export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs)
    return () => window.clearInterval(t)
  }, [intervalMs])
  return now
}

export function useRideSettings() {
  const { isSignedIn } = useAuth()
  const { garage, save, ready, loading } = useGarage(isSignedIn)
  const [params, setParams] = useSearchParams()
  const [guest, setGuest] = useState(readLocal)

  const budgetMin = Number(params.get('b')) || 120
  const leaveOffset = Math.max(0, Math.min(36, Number(params.get('l')) || 0))

  const sortKeys = (params.get('s') ?? '').split(',')
  const picked = SORTS.filter((_, i) => sortKeys.includes(String(i))).map((o) => o.id)
  const sorts: SortMode[] = picked.length ? picked : ['best']
  const toggleSort = (id: SortMode) => {
    const ids = sorts.includes(id) ? sorts.filter((x) => x !== id) : [...sorts, id]
    if (!ids.length) return
    const keys = SORTS.flatMap((o, i) => (ids.includes(o.id) ? [i] : [])).join(',')
    const next = new URLSearchParams(params)
    if (keys === '0') next.delete('s')
    else next.set('s', keys)
    setParams(next, { replace: true })
  }
  const avoidKeys =params.get('a') ?? ''
  const avoid = AVOIDS.filter((a) => avoidKeys.includes(a.key)).map((a) => a.id)
  const toggleAvoid = (id: Avoid) => {
    const ids = avoid.includes(id) ? avoid.filter((x) => x !== id) : [...avoid, id]
    const next = new URLSearchParams(params)
    const keys = AVOIDS.filter((a) => ids.includes(a.id)).map((a) => a.key).join('')
    if (keys) next.set('a', keys)
    else next.delete('a')
    setParams(next, { replace: true })
  }

  const category: Category | null = isSignedIn ? garage.category : guest.category ?? null
  const origin: Origin = isSignedIn ? garage.origin : guest.origin ?? ORIGINS[0]

  const setCategory = async (c: Category) => {
    if (isSignedIn) await save({ category: c })
    else {
      const next = { ...guest, category: c }
      setGuest(next)
      writeLocal(next)
    }
  }

  const setOrigin = async (o: Origin) => {
    if (isSignedIn) await save({ origin: o })
    else {
      const next = { ...guest, origin: o }
      setGuest(next)
      writeLocal(next)
    }
  }

  const setParam = (key: string, value: number, fallback: number) => {
    const next = new URLSearchParams(params)
    if (value === fallback) next.delete(key)
    else next.set(key, String(value))
    setParams(next, { replace: true })
  }

  const query = useMemo(() => params.toString(), [params])

  return {
    isSignedIn,
    garage,
    saveGarage: save,
    garageReady: ready,
    garageLoading: isSignedIn && loading,
    category,
    origin,
    budgetMin,
    leaveOffset,
    avoid,
    toggleAvoid,
    sorts,
    toggleSort,
    setCategory,
    setOrigin,
    setBudget: (m: number) => setParam('b', m, 120),
    setLeaveOffset: (h: number) => setParam('l', h, 0),
    query,
  }
}

export function leaveTime(now: Date, offsetHours: number): Date {
  if (!offsetHours) return now
  const d = new Date(now)
  d.setMinutes(0, 0, 0)
  return new Date(d.getTime() + offsetHours * 3_600_000)
}
