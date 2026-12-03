/**
 * Typed API client. Every network call goes through here (DRY), so
 * components never build URLs or parse errors themselves.
 */

/** All backend routes live under this prefix (see backend `api_prefix`). */
const API_BASE = '/api'

export interface Health {
  status: 'ok'
  version: string
}

/** GET a JSON endpoint and throw on non-2xx so callers can catch one error type. */
async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`)
  if (!response.ok) {
    throw new Error(`GET ${path} failed: ${response.status} ${response.statusText}`)
  }
  return (await response.json()) as T
}

export const api = {
  health: () => getJson<Health>('/health'),
}
