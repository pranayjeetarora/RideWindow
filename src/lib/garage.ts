import { findBike, isCategory, type Bike } from '../data/bikes'

export interface MyBike extends Bike {
  rowId?: string
}

export function mergeBikes(rows: Array<{ recordId: string; data: Record<string, unknown> }>, active: { bikeId: string | null; bikeLabel: string | null; category: Bike['category'] | null }): MyBike[] {
  const out: MyBike[] = []
  for (const r of rows) {
    const id = String(r.data.bikeId ?? '')
    if (!id || out.some((b) => b.id === id)) continue
    const known = findBike(id)
    const category = known?.category ?? (isCategory(r.data.category) ? r.data.category : 'sport')
    out.push({ id, make: known?.make ?? '', model: known?.model ?? String(r.data.label ?? id), category, rowId: r.recordId })
  }
  if (active.bikeId && !out.some((b) => b.id === active.bikeId)) {
    const known = findBike(active.bikeId)
    out.push({
      id: active.bikeId,
      make: known?.make ?? '',
      model: known?.model ?? active.bikeLabel ?? active.bikeId,
      category: known?.category ?? active.category ?? 'sport',
    })
  }
  return out
}

export function bikeName(b: Pick<Bike, 'make' | 'model'>): string {
  return `${b.make} ${b.model}`.trim()
}
