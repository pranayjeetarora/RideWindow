import { getAuthToken } from 'deepspace'

export async function callAction<T>(name: string, params: Record<string, unknown> = {}): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const token = await getAuthToken()
    const res = await fetch(`/api/actions/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(params),
    })
    const body = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: string }
    if (!res.ok || !body.success) return { ok: false, error: body.error ?? `Request failed (${res.status})` }
    return { ok: true, data: body.data as T }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' }
  }
}
