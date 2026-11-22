import { createDeepSpaceAI } from 'deepspace/worker'
import type { ActionHandler, ActionTools } from 'deepspace/worker'
import { generateText } from 'ai'
import type { Env } from '../../worker'
import { isAdmin } from './admin'
import { OSRM_HEADERS } from './ride-sync'
import { detectRoads } from './road-check'
import { regionFor } from '../lib/geo'
import { toRoute } from '../lib/records'
import { applyLimits, fallbackReview, measure, parseReview, REVIEW_SYSTEM, reviewPrompt, type RouteFacts, type RouteReview } from '../lib/routeReview'
import { inferTraffic } from '../lib/routeDraft'
import type { LngLat, RoadUse, Surface } from '../lib/types'

const MAX_POINTS = 25
const MAX_ROUTES_PER_USER = 20
const SURFACES: Surface[] = ['smooth', 'rough', 'gravel']

interface Row {
  recordId: string
  data: Record<string, unknown>
  createdBy?: string
}

function owns(row: Row, userId: string): boolean {
  return row.data.source === 'user' && (row.data.ownerId ? row.data.ownerId === userId : row.createdBy === userId)
}

async function firstRow(tools: ActionTools, collection: string, where: Record<string, unknown>): Promise<Row | null> {
  const res = await tools.query(collection, { where, limit: 1 })
  if (!res.success) return null
  return (res.data.records[0] as Row | undefined) ?? null
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function level(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5
}

function readWaypoints(value: unknown): LngLat[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > MAX_POINTS) return null
  const out: LngLat[] = []
  for (const p of value) {
    if (!Array.isArray(p) || p.length !== 2) return null
    const lng = Number(p[0])
    const lat = Number(p[1])
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || lat < 24 || lat > 38 || lng < -108 || lng > -92) return null
    out.push([Number(lng.toFixed(5)), Number(lat.toFixed(5))])
  }
  return out
}

function readDeclared(value: unknown): RoadUse[] {
  const given = Array.isArray(value) ? value : []
  return (['highways', 'tolls', 'ferries'] as const).filter((r) => given.includes(r))
}

async function roadFacts(waypoints: LngLat[]): Promise<{ facts: RouteFacts; path: LngLat[] }> {
  const coords = waypoints.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';')
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, { headers: OSRM_HEADERS })
  if (!res.ok) throw new Error(`osrm ${res.status}`)
  const body = (await res.json()) as { code: string; routes?: Array<{ distance: number; duration: number; geometry: { coordinates: LngLat[] } }> }
  const route = body.routes?.[0]
  if (body.code !== 'Ok' || !route) throw new Error('No road route between those points.')
  return { facts: measure(route.geometry.coordinates, route.distance / 1609.34, route.duration / 60), path: route.geometry.coordinates }
}

async function aiReview(env: Env, input: Parameters<typeof reviewPrompt>[0]): Promise<RouteReview | null> {
  try {
    const ai = createDeepSpaceAI(env, 'anthropic')
    const out = await generateText({ model: ai('claude-haiku-5-5'), system: REVIEW_SYSTEM, prompt: reviewPrompt(input), maxOutputTokens: 300 })
    const parsed = parseReview(out.text)
    if (parsed) return applyLimits(parsed, input.facts)
  } catch (err) {
    console.warn('route review failed', String(err))
  }
  return null
}

async function review(env: Env, input: Parameters<typeof reviewPrompt>[0]): Promise<RouteReview> {
  return (await aiReview(env, input)) ?? fallbackReview(input.facts)
}

export async function reviewPending(env: Env, tools: ActionTools, max = 2): Promise<number> {
  const res = await tools.query('routes', { where: { source: 'user' }, limit: 100 })
  if (!res.success) return 0
  let done = 0
  for (const row of res.data.records) {
    if (done >= max) break
    if (row.data.quality != null && row.data.quality !== '') continue
    const route = toRoute(row.data)
    if (route.waypoints.length < 2) continue
    try {
      const { facts } = await roadFacts(route.waypoints)
      const [lng, lat] = route.waypoints[0]
      const verdict = await aiReview(env, {
        name: route.name,
        tip: route.heads,
        region: regionFor(lat, lng),
        traffic: route.traffic,
        facts,
        claims: { twist: route.twist, scenery: route.scenery, surface: route.surface },
      })
      if (!verdict) continue
      await tools.update('routes', row.recordId, {
        twist: Number(verdict.twist.toFixed(2)),
        scenery: Number(verdict.scenery.toFixed(2)),
        surface: verdict.surface,
        quality: verdict.quality,
        review: verdict.note,
        distanceMi: Math.round(facts.miles),
        rideMin: Math.max(5, Math.round(facts.minutes)),
        ownerId: route.ownerId ?? row.createdBy ?? '',
      })
      done++
    } catch (err) {
      console.warn('pending review failed', route.slug, String(err))
    }
  }
  return done
}

export const routeActions: Record<string, ActionHandler<Env>> = {
  saveRoute: async ({ params, tools, env, userId }) => {
    if (!userId) return { success: false, error: 'Sign in to add a route.' }
    const name = text(params.name, 80)
    if (!name) return { success: false, error: 'Give the route a name.' }
    const waypoints = readWaypoints(params.waypoints)
    if (!waypoints) return { success: false, error: `A route needs 2 to ${MAX_POINTS} points inside Texas.` }

    const admin = isAdmin(env, userId)
    const slugIn = text(params.slug, 80)
    let existing: Row | null = null
    if (slugIn) {
      existing = await firstRow(tools, 'routes', { slug: slugIn })
      if (!existing || !(admin || owns(existing, userId))) {
        return { success: false, error: 'You can only edit routes you added.' }
      }
    } else if (!admin) {
      const mine = await tools.query('routes', { where: { ownerId: userId }, limit: MAX_ROUTES_PER_USER + 1 })
      if (mine.success && mine.data.records.length >= MAX_ROUTES_PER_USER) {
        return { success: false, error: `You can add up to ${MAX_ROUTES_PER_USER} routes. Remove one first.` }
      }
    }

    let facts: RouteFacts
    let path: LngLat[]
    try {
      ;({ facts, path } = await roadFacts(waypoints))
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Could not measure that route.' }
    }
    if (facts.miles < 0.5 || facts.miles > 400) return { success: false, error: 'A route must be between half a mile and 400 miles.' }

    const detected = await detectRoads(path).catch(() => null)
    const declared = readDeclared(params.declared)
    const [lng, lat] = waypoints[0]
    const traffic = inferTraffic(lat, lng)
    const tip = text(params.tip, 280)
    const claimedSurface = SURFACES.includes(params.surface as Surface) ? (params.surface as Surface) : 'smooth'
    const plain = admin && existing?.data.source !== 'user'
    const claims = { twist: level(params.twist), scenery: level(params.scenery), surface: claimedSurface }
    const verdict = plain
      ? null
      : await review(env, { name, tip, region: regionFor(lat, lng), traffic, facts, claims })

    const slug = existing ? slugIn : `r-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    const base = {
      slug,
      name,
      region: regionFor(lat, lng),
      heads: tip || 'No notes yet. Check road conditions before you go.',
      waypoints: JSON.stringify(waypoints),
      distanceMi: Math.round(facts.miles),
      rideMin: Math.max(5, Math.round(facts.minutes)),
      traffic,
      shapeReady: 0,
      declared: declared.join(','),
      detected: (detected ?? []).join(','),
      roadsChecked: detected ? 1 : 0,
    }
    const data = verdict
      ? {
          ...base,
          summary: `Added by a rider. ${text(params.summary, 120) || 'Reviewed by AI before ranking.'}`,
          twist: Number(verdict.twist.toFixed(2)),
          scenery: Number(verdict.scenery.toFixed(2)),
          surface: verdict.surface,
          quality: verdict.quality,
          review: verdict.note,
          source: 'user',
          ownerId: String(existing?.data.ownerId || existing?.createdBy || userId),
        }
      : {
          ...base,
          summary: text(params.summary, 120) || String(existing?.data.summary ?? ''),
          twist: Number(claims.twist.toFixed(2)),
          scenery: Number(claims.scenery.toFixed(2)),
          surface: claims.surface,
          source: 'admin',
        }
    const saved = existing ? await tools.update('routes', existing.recordId, data) : await tools.create('routes', data)
    if (!saved.success) return { success: false, error: 'Could not save the route.' }
    return { success: true, data: { slug, quality: verdict?.quality ?? null, review: verdict?.note ?? '' } }
  },

  deleteRoute: async ({ params, tools, userId, env }) => {
    const slug = text(params.slug, 80)
    const row = slug ? await firstRow(tools, 'routes', { slug }) : null
    if (!userId || !row || !(isAdmin(env, userId) || owns(row, userId))) {
      return { success: false, error: 'You can only remove routes you added.' }
    }
    await tools.remove('routes', row.recordId)
    await tools.deleteWhere('routeShapes', { routeSlug: slug })
    await tools.deleteWhere('conditions', { routeSlug: slug })
    return { success: true, data: { slug: toRoute(row.data).slug } }
  },
}
