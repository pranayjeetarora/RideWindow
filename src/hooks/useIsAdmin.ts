import { useEffect, useState } from 'react'
import { useAuth } from 'deepspace'
import { callAction } from '../lib/actions'

const cache = new Map<string, boolean>()

export function useIsAdmin(): boolean {
  const { userId } = useAuth()
  const [admin, setAdmin] = useState(() => (userId ? cache.get(userId) ?? false : false))
  useEffect(() => {
    if (!userId) return setAdmin(false)
    const known = cache.get(userId)
    if (known !== undefined) return setAdmin(known)
    let live = true
    void callAction<{ admin: boolean }>('whoAmI').then((res) => {
      const v = res.ok && res.data.admin
      if (res.ok) cache.set(userId, v)
      if (live) setAdmin(v)
    })
    return () => {
      live = false
    }
  }, [userId])
  return admin
}
