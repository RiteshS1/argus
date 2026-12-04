/**
 * Human-readable names for internal identifiers. The UI speaks the
 * reviewer's language ("Sharpness"), not the code's ("blur_var").
 */
import type { Decision, Profile } from './types'

export const FEATURE_LABELS: Record<string, string> = {
  blur_var: 'Sharpness',
  brightness: 'Brightness',
  contrast: 'Contrast',
  dark_clip: 'Crushed shadows',
  bright_clip: 'Blown highlights',
  noise_sigma: 'Noise',
  face_count: 'Faces found',
  face_area: 'Face size',
  face_offset: 'Face off-centre',
  min_ear: 'Eye openness',
  max_blink: 'Blink score',
  max_face_cut: 'Face at frame edge',
  text_boxes: 'Text regions',
  ocr_conf_mean: 'Text confidence',
  has_timestamp: 'Timestamp found',
  stamp_conf: 'Timestamp confidence',
  crack_prob: 'Crack probability',
}

export const featureLabel = (key: string) => FEATURE_LABELS[key] ?? key

export const PROFILES: Record<Profile, { name: string; checks: string; example: string }> = {
  portrait: {
    name: 'Portraits',
    checks: 'Sharpness, exposure, noise, closed eyes, faces cut off by the frame',
    example: 'Event photos, ID photos, headshots',
  },
  inspection: {
    name: 'Inspection',
    checks: 'Sharpness, exposure, noise, surface cracks, missing capture timestamp',
    example: 'Concrete, walls, bridges, site photos',
  },
}

export const STAGE_LABELS: Record<string, string> = {
  quality: 'Image quality',
  faces: 'Faces & eyes',
  ocr: 'Timestamp (OCR)',
  crack: 'Crack model',
  meta: 'Issue score',
}

export const DECISION_LABELS: Record<Decision, string> = {
  confirmed: 'Confirmed issue',
  false_alert: 'False alert',
  missed: 'Missed issue',
  ok: 'Looks fine',
}

/** 0.873 → "87%" */
export const pct = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined ? '–' : `${(v * 100).toFixed(digits)}%`
