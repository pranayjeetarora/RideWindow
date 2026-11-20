import { useMemo } from 'react'
import { useMutations, useQuery } from 'deepspace'
import { isCategory, type Category } from '../data/bikes'
import { ORIGINS } from '../data/seed'
import { parseJson, toConditions, toRoute, toSpot } from '../lib/records'
import type { ConditionsData, LngLat, Origin, RouteData, SpotData } from '../lib/types'

type Rec = Record<string, unknown>

export function useRoutes() {
  const routes = useQuery<Rec>('routes')
  const conditions = useQuery<Rec>('conditions')
  const shapes = useQuery<Rec>('routeShapes')
  return useMemo(() => {
    const list: RouteData[] = routes.records.map((r) => ({ ...toRoute(r.data), createdBy: r.createdBy })).filter((r) => r.slug && r.waypoints.length > 1)
    const cond = new Map<string, ConditionsData>()
    for (const r of conditions.records) {
      const c = toConditions(r.data)
      cond.set(c.routeSlug, c)
    }
    const shapeMap = new Map<string, LngLat[]>()
    for (const r of shapes.records) {
      const path = parseJson<LngLat[]>(r.data.path, [])
      if (path.length > 1) shapeMap.set(String(r.data.routeSlug), path)
    }
    const latestFetch = [...cond.values()].map((c) => c.fetchedAt).sort().pop() ?? null
    return {
      routes: list,
      conditions: cond,
      shapes: shapeMap,
      latestFetch,
      loading: routes.status === 'loading',
    }
  }, [routes.records, routes.status, conditions.records, shapes.records])
}

export interface SpotRow extends SpotData {
  id: string
  createdBy?: string
}

export function useSpots() {
  const q = useQuery<Rec>('spots', { orderBy: 'createdAt', orderDir: 'desc' })
  const spots = useMemo<SpotRow[]>(
    () =>
      q.records.map((r) => ({
        ...toSpot(r.data),
        id: r.recordId,
        createdBy: r.createdBy,
      })),
    [q.records],
  )
  return { spots, loading: q.status === 'loading' }
}

export interface Garage {
  id: string | null
  bikeId: string | null
  bikeLabel: string | null
  category: Category | null
  origin: Origin
}

export function useGarage(enabled: boolean) {
  const q = useQuery<Rec>('garage')
  const m = useMutations<Rec>('garage')
  const garage = useMemo<Garage>(() => {
    const rec = enabled ? q.records[0] : undefined
    const d = rec?.data ?? {}
    const lat = Number(d.originLat)
    const lng = Number(d.originLng)
    const origin: Origin =
      Number.isFinite(lat) && Number.isFinite(lng) && d.originId
        ? { id: String(d.originId), label: String(d.originLabel ?? 'My location'), lat, lng }
        : ORIGINS[0]
    return {
      id: rec?.recordId ?? null,
      bikeId: d.bikeId ? String(d.bikeId) : null,
      bikeLabel: d.bikeLabel ? String(d.bikeLabel) : null,
      category: isCategory(d.category) ? d.category : null,
      origin,
    }
  }, [enabled, q.records])

  const save = async (patch: Partial<{ bikeId: string; bikeLabel: string; category: Category; origin: Origin }>) => {
    const data: Rec = {}
    if (patch.bikeId !== undefined) data.bikeId = patch.bikeId
    if (patch.bikeLabel !== undefined) data.bikeLabel = patch.bikeLabel
    if (patch.category !== undefined) data.category = patch.category
    if (patch.origin) {
      data.originId = patch.origin.id
      data.originLabel = patch.origin.label
      data.originLat = patch.origin.lat
      data.originLng = patch.origin.lng
    }
    if (garage.id) await m.putConfirmed(garage.id, data)
    else await m.createConfirmed({ category: garage.category ?? 'sport', ...data })
  }

  return { garage, save, ready: m.ready, loading: q.status === 'loading' }
}

export type SavedKind = 'route' | 'spot'

export function useSaved() {
  const q = useQuery<Rec>('saved')
  const m = useMutations<Rec>('saved')
  const ids = useMemo(() => new Map(q.records.map((r) => [`${r.data.kind}:${r.data.refId}`, r.recordId])), [q.records])
  const isSaved = (kind: SavedKind, refId: string) => ids.has(`${kind}:${refId}`)
  const toggle = async (kind: SavedKind, refId: string) => {
    const existing = ids.get(`${kind}:${refId}`)
    if (existing) await m.remove(existing)
    else await m.createConfirmed({ kind, refId })
  }
  const savedIds = (kind: SavedKind) => q.records.filter((r) => r.data.kind === kind).map((r) => String(r.data.refId))
  return { isSaved, toggle, savedIds, loading: q.status === 'loading' }
}

export function isMine(route: RouteData, userId: string | null | undefined): boolean {
  return route.source === 'user' && !!userId && (route.ownerId ?? route.createdBy) === userId
}
