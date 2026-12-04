/**
 * Display helpers for internal identifiers. The words themselves live in
 * the i18n dictionaries (src/i18n); these functions only pick the right
 * entry and fall back to the raw key, so an unknown backend value still
 * shows up instead of disappearing.
 */
import type { Dict } from '../i18n/en'

export const featureLabel = (t: Dict, key: string) => t.features[key] ?? key
export const stageLabel = (t: Dict, key: string) => t.stages[key] ?? key
/** Reasons arrive from the backend in English. */
export const reasonLabel = (t: Dict, reason: string) => t.reasons[reason] ?? reason

/** 0.873 → "87%" */
export const pct = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined ? '–' : `${(v * 100).toFixed(digits)}%`
