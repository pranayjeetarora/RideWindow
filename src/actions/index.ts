import { buildCronContext, createDeepSpaceAI } from 'deepspace/worker'
import type { ActionHandler, ActionTools } from 'deepspace/worker'
import { generateText } from 'ai'
import type { Env } from '../../worker'
import { CATEGORY_INFO, findBike, isCategory } from '../data/bikes'
import { toConditions, toRoute } from '../lib/records'
import { scoreRoute, weatherLabel } from '../lib/score'
import { clock, formatDuration, hourBucket } from '../lib/time'
import { TRAFFIC_LABEL } from '../lib/traffic'
import { adminActions } from '../server/admin-actions'
import { reviewPending, routeActions } from '../server/route-review'
import { checkRoads, cronStore, ensureSeed, refreshConditions, snapShapes } from '../server/ride-sync'

async function firstRow(tools: ActionTools, collection: string, where: Record<string, unknown>) {
  const res = await tools.query(collection, { where, limit: 1 })
  if (!res.success) return null
  const rec = res.data.records[0] as { recordId: string; data: Record<string, unknown> } | undefined
  return rec ?? null
}

function num(value: unknown, min: number, max: number): number | null {
  const n = Number(value)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

export const actions: Record<string, ActionHandler<Env>> = {
  ...routeActions,
  ...adminActions,

  warmUp: async ({ env, tools }) => {
    const store = cronStore(buildCronContext(env, env.OWNER_USER_ID, `app:${env.DEEPSPACE_APP_ID}`))
    const seeded = await ensureSeed(store)
    let weather = 0
    let shapes = 0
    try {
      weather = await refreshConditions(store)
    } catch (err) {
      console.warn('weather refresh failed', String(err))
    }
    try {
      shapes = await snapShapes(store, { max: 4 })
      await checkRoads(store, { max: 2 })
    } catch (err) {
      console.warn('shape snap failed', String(err))
    }
    try {
      await reviewPending(env, tools)
    } catch (err) {
      console.warn('pending route review failed', String(err))
    }
    return { success: true, data: { seeded, weather, shapes } }
  },

  explainPick: async ({ params, tools, env }) => {
    const slug = typeof params.slug === 'string' ? params.slug.slice(0, 80) : ''
    const bikeId = typeof params.bikeId === 'string' ? params.bikeId.slice(0, 80) : ''
    const known = findBike(bikeId)
    const category = known?.category ?? params.category
    const bikeName = known ? `${known.make} ${known.model}` : typeof params.bikeLabel === 'string' ? params.bikeLabel.slice(0, 80) : ''
    const lat = num(params.originLat, 24, 38)
    const lng = num(params.originLng, -108, -92)
    const budgetMin = num(params.budgetMin, 30, 720)
    const leaveMs = Date.parse(String(params.leaveAt ?? ''))
    if (!bikeName) return { success: false, error: 'Pick your bike first.' }
    if (!slug || !isCategory(category) || lat == null || lng == null || budgetMin == null || !Number.isFinite(leaveMs)) {
      return { success: false, error: 'Missing or invalid ride details.' }
    }
    const leaveAt = new Date(Math.max(leaveMs, Date.now() - 15 * 60_000))
    const routeRow = await firstRow(tools, 'routes', { slug })
    if (!routeRow) return { success: false, error: 'Route not found.' }
    const condRow = await firstRow(tools, 'conditions', { routeSlug: slug })
    const route = toRoute(routeRow.data)
    const conditions = condRow ? toConditions(condRow.data) : null
    const result = scoreRoute({ route, conditions, category, origin: { lat, lng }, leaveAt, budgetMin })

    const key = [slug, bikeId || bikeName, category, hourBucket(leaveAt), lat.toFixed(1), lng.toFixed(1), budgetMin, conditions?.fetchedAt.slice(0, 13) ?? 'nowx'].join('|')
    const cached = await firstRow(tools, 'blurbs', { key })
    if (cached?.data.text) return { success: true, data: { text: String(cached.data.text), cached: true } }

    const w = result.weather
    const facts = [
      `Route: ${route.name} (${route.region}). ${route.summary}`,
      `Heads up: ${route.heads}`,
      `Rider's bike: ${bikeName}, a ${CATEGORY_INFO[category].label.toLowerCase()} bike.`,
      `Time available: ${formatDuration(budgetMin)}. This route needs ${formatDuration(result.totalMin)} including ${formatDuration(result.approachMin)} each way to get there.`,
      `Riding window: ${clock(result.rideStart)} to ${clock(result.rideEnd)}.`,
      `Expected traffic: ${Math.round(result.traffic * 100)}% of peak. ${TRAFFIC_LABEL[route.traffic]}.`,
      w ? `Weather: ${weatherLabel(w.code)}, ${w.tempMin}-${w.tempMax}F, rain chance up to ${w.rainMax}%, gusts to ${w.gustMax} mph.` : 'Weather: no forecast available.',
      `Score: ${result.score}/100.`,
      `Signals: ${result.reasons.map((r) => r.text).join('; ')}.`,
    ].join('\n')

    let text: string
    try {
      const ai = createDeepSpaceAI(env, 'anthropic')
      const out = await generateText({
        model: ai('claude-haiku-5-5'),
        system:
          'You are a riding buddy who knows Texas roads and motorcycles. In two or three short sentences (under 75 words total), first say what this specific bike is good at, using general knowledge of the model, then say how well it fits this route right now. Use only the facts given about the route, the weather and the timing, and mention traffic or weather only if it matters. No emojis, no exclamation marks, no lists.',
        prompt: facts,
        maxOutputTokens: 1500,
        providerOptions: { anthropic: { thinking: { type: 'disabled' } } },
      })
      text = out.text.trim()
      console.info(`[explainPick] finish=${out.finishReason} outputTokens=${out.usage?.outputTokens ?? '?'} chars=${text.length}`)
    } catch (err) {
      console.warn('explainPick ai failed', String(err))
      return { success: false, error: 'The AI explanation is unavailable right now.' }
    }
    if (!text) return { success: false, error: 'The AI sent back an empty answer. Try again in a moment.' }
    await tools.create('blurbs', { key, text })
    return { success: true, data: { text, cached: false } }
  },
}
