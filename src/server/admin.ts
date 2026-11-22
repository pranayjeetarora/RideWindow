import type { Env } from '../../worker'

export function isAdmin(env: Env, userId: string | null | undefined): boolean {
  return !!userId && !!env.OWNER_USER_ID && userId === env.OWNER_USER_ID
}
