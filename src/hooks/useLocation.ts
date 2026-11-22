import { useEffect, useSyncExternalStore } from 'react'

export interface Here {
  lat: number
  lng: number
}

interface State {
  pos: Here | null
  sharing: boolean
  error: string | null
}

const KEY = 'rw:loc'
let state: State = { pos: null, sharing: false, error: null }
let watchId: number | null = null
let booted = false
const subs = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  subs.forEach((f) => f())
}

function remember(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0')
  } catch {
    return
  }
}

export function startSharing() {
  if (watchId !== null) return
  if (!('geolocation' in navigator)) {
    set({ error: 'Location is not available in this browser.' })
    return
  }
  remember(true)
  set({ sharing: true, error: null })
  watchId = navigator.geolocation.watchPosition(
    (p) => set({ pos: { lat: p.coords.latitude, lng: p.coords.longitude }, error: null }),
    () => {
      stopSharing()
      set({ error: 'Could not get your location. Allow it in the browser to use it.' })
    },
    { maximumAge: 30_000, timeout: 10_000 },
  )
}

export function stopSharing() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId)
  watchId = null
  remember(false)
  set({ sharing: false, pos: null })
}

async function boot() {
  if (booted || typeof window === 'undefined') return
  booted = true
  let flag: string | null = null
  try {
    flag = window.localStorage.getItem(KEY)
  } catch {
    flag = null
  }
  if (flag === '0') return
  if (flag === '1') return startSharing()
  try {
    const perm = await navigator.permissions?.query({ name: 'geolocation' })
    if (perm?.state === 'granted') startSharing()
  } catch {
    return
  }
}

export function getHere(): Promise<Here> {
  if (state.pos) return Promise.resolve(state.pos)
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Location is not available in this browser.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error('Could not get your location.')),
      { timeout: 8000, maximumAge: 600_000 },
    )
  })
}

export function useLocation() {
  const s = useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state,
  )
  useEffect(() => {
    void boot()
  }, [])
  return s
}
