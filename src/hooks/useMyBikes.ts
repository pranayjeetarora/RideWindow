import { useMemo } from 'react'
import { useMutations, useQuery } from 'deepspace'
import type { Bike } from '../data/bikes'
import { bikeName, mergeBikes, type MyBike } from '../lib/garage'
import { useGarage } from './useRideData'

type Rec = Record<string, unknown>

export function useMyBikes(enabled: boolean) {
  const q = useQuery<Rec>('bikes')
  const m = useMutations<Rec>('bikes')
  const { garage, save, ready, loading } = useGarage(enabled)

  const bikes = useMemo<MyBike[]>(
    () => (enabled ? mergeBikes(q.records, { bikeId: garage.bikeId, bikeLabel: garage.bikeLabel, category: garage.category }) : []),
    [enabled, q.records, garage.bikeId, garage.bikeLabel, garage.category],
  )

  const add = async (b: Bike) => {
    if (!bikes.some((x) => x.id === b.id && x.rowId)) {
      await m.createConfirmed({ bikeId: b.id, label: bikeName(b), category: b.category })
    }
    await save({ bikeId: b.id, bikeLabel: bikeName(b), category: b.category })
  }

  const remove = async (b: MyBike) => {
    if (b.rowId) await m.remove(b.rowId)
  }

  return { bikes, add, remove, activeId: garage.bikeId, ready: m.ready && ready, loading: enabled && (q.status === 'loading' || loading) }
}
