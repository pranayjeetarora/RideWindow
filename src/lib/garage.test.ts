import { describe, expect, it } from 'vitest'
import { bikeName, mergeBikes } from './garage'

const none = { bikeId: null, bikeLabel: null, category: null }

describe('mergeBikes', () => {
  it('lists saved bikes and adds the older single garage bike only once', () => {
    const rows = [{ recordId: 'a', data: { bikeId: 'honda-rebel-500', label: 'Honda Rebel 500', category: 'cruiser' } }]
    expect(mergeBikes(rows, none)).toHaveLength(1)
    expect(mergeBikes([], { bikeId: 'honda-rebel-500', bikeLabel: 'Honda Rebel 500', category: 'cruiser' })).toHaveLength(1)
    expect(mergeBikes(rows, { bikeId: 'honda-rebel-500', bikeLabel: 'Honda Rebel 500', category: 'cruiser' })).toHaveLength(1)
  })

  it('returns nothing when the garage is empty and keeps two different bikes', () => {
    expect(mergeBikes([], none)).toEqual([])
    const rows = [
      { recordId: 'a', data: { bikeId: 'honda-rebel-500' } },
      { recordId: 'b', data: { bikeId: 'kawasaki-ninja-zx-6r' } },
    ]
    expect(mergeBikes(rows, none).map((b) => b.rowId)).toEqual(['a', 'b'])
  })

  it('names a bike from make and model', () => {
    expect(bikeName({ make: 'Honda', model: 'Rebel 500' })).toBe('Honda Rebel 500')
    expect(bikeName({ make: '', model: 'Custom' })).toBe('Custom')
  })
})
