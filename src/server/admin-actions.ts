import type { ActionHandler } from 'deepspace/worker'
import type { Env } from '../../worker'
import { regionFor } from '../lib/geo'
import { isAdmin } from './admin'

const DENIED = { success: false as const, error: 'Admin only.' }

function inRange(value: unknown, min: number, max: number): number | null {
  const n = Number(value)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

export const adminActions: Record<string, ActionHandler<Env>> = {
  whoAmI: async ({ env, userId }) => ({ success: true, data: { admin: isAdmin(env, userId) } }),

  saveSpot: async ({ params, tools, env, userId }) => {
    if (!isAdmin(env, userId)) return DENIED
    const name = typeof params.name === 'string' ? params.name.trim().slice(0, 60) : ''
    const lat = inRange(params.lat, 24, 38)
    const lng = inRange(params.lng, -108, -92)
    const facing = inRange(params.facing, 0, 359)
    if (!name || lat === null || lng === null || facing === null) return { success: false, error: 'A spot needs a name, a pin inside Texas and a facing.' }
    const data = {
      name,
      note: typeof params.note === 'string' ? params.note.trim().slice(0, 280) : '',
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      facing,
      region: regionFor(lat, lng),
      ...(typeof params.photoUrl === 'string' && params.photoUrl ? { photoUrl: params.photoUrl.slice(0, 600) } : {}),
    }
    const id = typeof params.id === 'string' ? params.id.slice(0, 80) : ''
    const saved = id ? await tools.update('spots', id, data) : await tools.create('spots', { ...data, source: 'admin' })
    return saved.success ? { success: true, data: {} } : { success: false, error: 'Could not save the spot.' }
  },

  deleteSpot: async ({ params, tools, env, userId }) => {
    if (!isAdmin(env, userId)) return DENIED
    const id = typeof params.id === 'string' ? params.id.slice(0, 80) : ''
    if (!id) return { success: false, error: 'Missing spot.' }
    const res = await tools.remove('spots', id)
    return res.success ? { success: true, data: {} } : { success: false, error: 'Could not remove the spot.' }
  },
}
