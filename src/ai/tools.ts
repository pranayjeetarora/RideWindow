import { jsonSchema, tool } from 'ai'
import type { ToolSet } from 'ai'
import { z } from 'zod/v4'
import { BUILT_IN_TOOLS, applyAiToolDefaults } from 'deepspace/worker'
import type { ToolSchema, CollectionSchema } from 'deepspace/worker'
import { CATEGORIES, CATEGORY_INFO } from '../data/bikes'
import { ORIGINS } from '../data/seed'
import { toConditions, toRoute } from '../lib/records'
import { rankRoutes } from '../lib/score'
import { clock, formatDuration } from '../lib/time'

type ToolExecutor = (toolName: string, params: Record<string, unknown>) => Promise<unknown>

const ALLOWED_TOOL_NAMES = ['schema.list', 'schema.describe', 'records.query', 'records.get', 'user.current']

type Interpretation = CollectionSchema['columns'][number]['interpretation']

function interpretationLabel(interpretation: Interpretation): string {
  if (typeof interpretation === 'string') return interpretation
  const kind = interpretation.kind
  return typeof kind === 'string' ? kind : 'object'
}

export function buildSystemPrompt(appName: string, schemas: CollectionSchema[]): string {
  const schemaSummary = schemas
    .map((s) => {
      const cols = (s.columns ?? [])
        .map((c) => `${c.name}:${interpretationLabel(c.interpretation)}${c.required ? '!' : ''}`)
        .join(', ')
      return `- ${s.name}${cols ? ` (${cols})` : ''}`
    })
    .join('\n')

  return [
    `You are the assistant for the "${appName}" app, which recommends motorcycle rides in Texas.`,
    'Use ride_now to answer "where should I ride" questions. It ranks routes for a bike type, starting point, time budget and departure time using live weather, modeled traffic and sunset timing.',
    'Use tools to look up facts before answering. Do not invent routes or conditions. Keep answers short.',
    '',
    'Available collections:',
    schemaSummary || '(none)',
  ].join('\n')
}

function rowsOf(result: unknown): Array<{ data: Record<string, unknown> }> {
  const r = result as { data?: { records?: unknown[] }; records?: unknown[] } | undefined
  const list = r?.data?.records ?? r?.records ?? []
  return (list as Array<Record<string, unknown>>).map((x) => ({ data: (x.data as Record<string, unknown>) ?? x }))
}

const rideNowInput = z.object({
  category: z.enum(CATEGORIES).describe('Bike category: sport, naked, cruiser, adventure or touring'),
  origin: z.enum(ORIGINS.map((o) => o.id) as [string, ...string[]]).describe('Starting area id: dfw, austin, san-antonio or houston'),
  hours: z.number().min(1).max(12).describe('Total hours available, including riding to and from the route'),
  leaveInHours: z.number().min(0).max(36).optional().describe('Hours from now until departure. Default 0.'),
})

export function buildTools(executor: ToolExecutor): ToolSet {
  const tools: ToolSet = {}

  for (const def of BUILT_IN_TOOLS) {
    if (!ALLOWED_TOOL_NAMES.includes(def.name)) continue
    const safeName = def.name.replace('.', '_')
    tools[safeName] = tool({
      description: def.description,
      inputSchema: buildInputSchema(def),
      execute: async (params: Record<string, unknown>) => executor(def.name, applyAiToolDefaults(def.name, params)),
    })
  }

  tools.ride_now = tool({
    description:
      'Rank motorcycle routes for right now (or a later departure) for a bike category, starting area and time budget. Returns the top picks with score, timing, traffic and weather signals.',
    inputSchema: jsonSchema<z.infer<typeof rideNowInput>>(z.toJSONSchema(rideNowInput) as Parameters<typeof jsonSchema>[0], {
      validate: async (value) => {
        const result = await rideNowInput.safeParseAsync(value)
        return result.success ? { success: true, value: result.data } : { success: false, error: result.error }
      },
    }),
    execute: async (input: z.infer<typeof rideNowInput>) => {
      const origin = ORIGINS.find((o) => o.id === input.origin) ?? ORIGINS[0]
      const [routeRes, condRes] = await Promise.all([
        executor('records.query', { collection: 'routes', limit: 100 }),
        executor('records.query', { collection: 'conditions', limit: 100 }),
      ])
      const routes = rowsOf(routeRes).map((r) => toRoute(r.data))
      const conditions = new Map(rowsOf(condRes).map((r) => {
        const c = toConditions(r.data)
        return [c.routeSlug, c]
      }))
      const leaveAt = new Date(Date.now() + (input.leaveInHours ?? 0) * 3_600_000)
      const ranked = rankRoutes(
        routes.map((route) => ({
          route,
          conditions: conditions.get(route.slug) ?? null,
          category: input.category,
          origin,
          leaveAt,
          budgetMin: Math.round(input.hours * 60),
        })),
      )
      const byslug = new Map(routes.map((r) => [r.slug, r]))
      return {
        bike: CATEGORY_INFO[input.category].label,
        from: origin.label,
        picks: ranked
          .filter((r) => r.fits)
          .slice(0, 3)
          .map((r) => ({
            route: byslug.get(r.slug)?.name,
            score: r.score,
            needs: formatDuration(r.totalMin),
            ride: `${clock(r.rideStart)} to ${clock(r.rideEnd)}`,
            signals: r.reasons.map((x) => x.text),
          })),
        tooFar: ranked.filter((r) => !r.fits).length,
      }
    },
  })

  return tools
}

function buildInputSchema(def: ToolSchema) {
  const shape: Record<string, z.ZodTypeAny> = {}

  for (const [name, param] of Object.entries(def.params)) {
    let s: z.ZodTypeAny
    switch (param.type) {
      case 'string':
        s = z.string()
        break
      case 'number':
        s = z.number()
        break
      case 'boolean':
        s = z.boolean()
        break
      case 'object':
        s = z.record(z.string(), z.unknown())
        break
      case 'array':
        s = z.array(z.unknown())
        break
    }
    if (param.description) s = s.describe(param.description)
    if (!param.required) s = s.optional()
    shape[name] = s
  }

  const validator = z.object(shape)
  return jsonSchema<Record<string, unknown>>(z.toJSONSchema(validator) as Parameters<typeof jsonSchema>[0], {
    validate: async (value) => {
      const result = await validator.safeParseAsync(value)
      return result.success ? { success: true, value: result.data } : { success: false, error: result.error }
    },
  })
}
