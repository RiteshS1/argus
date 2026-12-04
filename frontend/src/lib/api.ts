/**
 * Typed API client. Every network call goes through here (DRY), so
 * components never build URLs or parse errors themselves.
 */
import type {
  Batch,
  BatchDetail,
  Decision,
  ImageDetail,
  ImageSummary,
  Metrics,
  ModelVersion,
  Profile,
} from './types'

/**
 * Where the backend lives. All routes sit under `/api` (see backend `api_prefix`).
 *   - Docker / `npm run dev`: VITE_API_URL is unset → same origin, `/api`.
 *   - Vercel: the frontend is a static site, the backend runs on Cloud Run,
 *     so VITE_API_URL is the Cloud Run URL (set in the Vercel project, read
 *     at build time). The backend allows that origin via CORS.
 */
export const API_BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`

export interface Health {
  status: 'ok'
  version: string
}

/** Turn a FastAPI error body ({detail}) into a readable Error. */
async function check<T>(response: Response, label: string): Promise<T> {
  if (!response.ok) {
    let detail = response.statusText
    try {
      const body = (await response.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      // Body wasn't JSON; keep the status text.
    }
    throw new Error(`${label}: ${detail}`)
  }
  return (await response.json()) as T
}

const get = <T>(path: string) => fetch(`${API_BASE}${path}`).then((r) => check<T>(r, `GET ${path}`))

function send<T>(method: 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  return fetch(`${API_BASE}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => check<T>(r, `${method} ${path}`))
}

export const api = {
  health: () => get<Health>('/health'),

  batches: () => get<Batch[]>('/batches'),
  batch: (id: number) => get<BatchDetail>(`/batches/${id}`),
  queue: (id: number) => get<ImageSummary[]>(`/batches/${id}/queue`),
  demo: (profile: Profile) => send<Batch>('POST', `/batches/demo/${profile}`),
  upload(profile: Profile, files: File[], name = ''): Promise<Batch> {
    // multipart/form-data: the browser sets the boundary header itself.
    const form = new FormData()
    form.append('profile', profile)
    form.append('name', name)
    files.forEach((f) => form.append('files', f))
    return fetch(`${API_BASE}/batches`, { method: 'POST', body: form }).then((r) =>
      check<Batch>(r, 'Upload'),
    )
  },

  image: (id: number) => get<ImageDetail>(`/images/${id}`),
  review: (id: number, decision: Decision) =>
    send<ImageSummary>('PUT', `/images/${id}/review`, { decision }),

  versions: (p: Profile) => get<ModelVersion[]>(`/meta/${p}/versions`),
  metrics: (p: Profile) => get<Metrics>(`/meta/${p}/metrics`),
  retrain: (p: Profile) => send<ModelVersion>('POST', `/meta/${p}/retrain`),
  setThreshold: (p: Profile, threshold: number) =>
    send<ModelVersion>('PUT', `/meta/${p}/threshold`, { threshold }),
}

let warming = false
/**
 * Start waking the backend before the studio opens (called when a visitor
 * hovers or focuses an "Open studio" link). Fire-and-forget, at most once per
 * page load, so a casual landing-page visit never wakes the server by itself.
 */
export function prewarm(): void {
  if (warming) return
  warming = true
  fetch(`${API_BASE}/health`).catch(() => {
    warming = false // let a later hover try again
  })
}

/** URLs used directly by <img> tags and EventSource. */
export const urls = {
  imageFile: (id: number) => `${API_BASE}/images/${id}/file`,
  heatmap: (id: number) => `${API_BASE}/images/${id}/heatmap`,
  events: (batchId: number) => `${API_BASE}/batches/${batchId}/events`,
}
