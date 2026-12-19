// The browser side of the Resident Stories routes: JSON in, JSON out, and a plain message on failure.
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string; field?: string }

export async function api<T = Record<string, unknown>>(path: string, method = 'GET', body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch('/api/resident-stories' + path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? (method === 'GET' || method === 'DELETE' ? undefined : '{}') : JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? 'Something went wrong. Please try again.', field: data.field }
    return { ok: true, data: data as T }
  } catch {
    return { ok: false, status: 0, error: 'We could not reach the site. Check your connection. Your work is kept on this device.' }
  }
}
