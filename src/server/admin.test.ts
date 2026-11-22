import { describe, expect, it } from 'vitest'
import type { Env } from '../../worker'
import { isAdmin } from './admin'

const env = { OWNER_USER_ID: 'owner-1' } as Env

describe('isAdmin', () => {
  it('accepts only the owner', () => {
    expect(isAdmin(env, 'owner-1')).toBe(true)
    expect(isAdmin(env, 'someone-else')).toBe(false)
    expect(isAdmin(env, null)).toBe(false)
    expect(isAdmin({ OWNER_USER_ID: '' } as Env, '')).toBe(false)
  })
})
