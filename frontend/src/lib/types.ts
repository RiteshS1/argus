/** API response shapes; these mirror backend/app/schemas.py. */

export type Profile = 'portrait' | 'inspection'
export type BatchStatus = 'queued' | 'processing' | 'done' | 'failed'
export type Decision = 'confirmed' | 'false_alert' | 'missed' | 'ok'

export interface Batch {
  id: number
  name: string
  profile: Profile
  status: BatchStatus
  total: number
  processed: number
  flagged: number
  audit: number
  reviewed: number
  created_at: string
}

export interface ImageSummary {
  id: number
  batch_id: number
  position: number
  filename: string
  done: boolean
  meta_score: number | null
  flagged: boolean
  in_audit: boolean
  reasons: string[]
  decision: Decision | null
}

export interface BatchDetail extends Batch {
  images: ImageSummary[]
}

export interface Box {
  kind: 'face' | 'text' | 'crack'
  x: number
  y: number
  w: number
  h: number
  label: string
  confidence: number
}

export interface ShapItem {
  feature: string
  value: number | null
  contribution: number
}

export interface ImageDetail extends ImageSummary {
  width: number
  height: number
  has_heatmap: boolean
  features: Record<string, number | null>
  detections: Box[]
  explanation: ShapItem[]
  threshold: number
}

export interface ModelVersion {
  id: number
  profile: Profile
  version: number
  threshold: number
  is_active: boolean
  n_train: number
  n_human: number
  metrics: Record<'lightgbm' | 'baseline', { roc_auc: number; avg_precision: number; brier: number }>
  created_at: string
}

export interface ScorePoint {
  score: number
  label: 0 | 1
}

export interface Metrics {
  profile: Profile
  threshold: number
  seed: ScorePoint[]
  reviewed: ScorePoint[]
}

/** Server-Sent Events emitted by the batch runner (see backend/app/runner.py). */
export type BatchEvent =
  | { type: 'batch_start'; total: number; stages: string[]; images: { id: number; position: number }[] }
  | { type: 'stage'; image_id: number; position: number; stage: string }
  | {
      type: 'image_done'
      image_id: number
      position: number
      score: number
      flagged: boolean
      reasons: string[]
    }
  | { type: 'batch_done'; flagged?: number; audit?: number; total?: number; snapshot?: boolean }
  | { type: 'batch_failed' }
