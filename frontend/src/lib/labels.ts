/**
 * Display helpers for internal identifiers. The words live in the locale
 * files (src/i18n/locales); these functions look an identifier up and fall
 * back to the raw key, so an unknown backend value still shows up instead
 * of disappearing.
 */
import type { TFunction } from 'i18next'

/** Look `key` up inside one object of the locale file (e.g. "features"). */
function lookup(t: TFunction, group: 'features' | 'stages' | 'reasons', key: string): string {
  const table: Record<string, string> = t(group, { returnObjects: true })
  return table[key] ?? key
}

export const featureLabel = (t: TFunction, key: string) => lookup(t, 'features', key)
export const stageLabel = (t: TFunction, key: string) => lookup(t, 'stages', key)
/** Reasons arrive from the backend in English. */
export const reasonLabel = (t: TFunction, reason: string) => lookup(t, 'reasons', reason)

/** 0.873 → "87%" */
export const pct = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined ? '–' : `${(v * 100).toFixed(digits)}%`
