import type { CronTask } from 'deepspace/worker'
import { buildCronContext } from 'deepspace/worker'
import type { Env } from '../worker'
import { checkRoads, cronStore, ensureSeed, refreshConditions, snapShapes } from './server/ride-sync'

export const tasks: CronTask[] = [{ name: 'refresh-conditions', intervalMinutes: 30 }]

export async function runTask(name: string, env: Env): Promise<void> {
  if (name !== 'refresh-conditions') return
  const store = cronStore(buildCronContext(env, env.OWNER_USER_ID, `app:${env.DEEPSPACE_APP_ID}`))
  const seeded = await ensureSeed(store)
  const refreshed = await refreshConditions(store, { force: true })
  const snapped = await snapShapes(store, { max: 4 })
  await checkRoads(store, { max: 3 })
  console.info(`[cron] refresh-conditions seeded=${JSON.stringify(seeded)} weather=${refreshed} shapes=${snapped}`)
}
