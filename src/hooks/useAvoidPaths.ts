import { useEffect, useState } from 'react'
import { avoidPath } from '../lib/avoidRoute'
import type { Avoid } from '../lib/geo'
import type { LngLat, RouteData } from '../lib/types'

const cache = new Map<string, LngLat[]>()

export function useAvoidPaths(routes: RouteData[], avoid: Avoid[]) {
  const [, bump] = useState(0)
  const [failed, setFailed] = useState(false)
  const mode = avoid.join(',')
  const slugs = routes.map((r) => r.slug).join(',')

  useEffect(() => {
    setFailed(false)
    if (!mode) return
    const ctrl = new AbortController()
    void (async () => {
      for (const route of routes) {
        const key = `${route.slug}|${mode}`
        if (cache.has(key)) continue
        try {
          cache.set(key, await avoidPath(route.waypoints, avoid, ctrl.signal))
          bump((n) => n + 1)
        } catch {
          if (ctrl.signal.aborted) return
          setFailed(true)
        }
      }
    })()
    return () => ctrl.abort()
  }, [mode, slugs])

  const paths = new Map<string, LngLat[]>()
  if (mode) for (const r of routes) {
    const hit = cache.get(`${r.slug}|${mode}`)
    if (hit) paths.set(r.slug, hit)
  }
  return { paths, busy: !!mode && !failed && routes.some((r) => !paths.has(r.slug)), failed }
}
