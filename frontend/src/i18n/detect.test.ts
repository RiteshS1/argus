import { describe, expect, it } from 'vitest'

import { detectLocale } from './detect'

const base = { saved: null, languages: [] as string[], timeZone: 'UTC' }

describe('detectLocale', () => {
  it('prefers a saved choice over everything else', () => {
    expect(detectLocale({ ...base, saved: 'en', languages: ['ja-JP'], timeZone: 'Asia/Tokyo' })).toBe('en')
  })

  it('ignores a saved value that is not a supported locale', () => {
    expect(detectLocale({ ...base, saved: 'fr', languages: ['ja'] })).toBe('ja')
  })

  it('uses the first supported browser language', () => {
    expect(detectLocale({ ...base, languages: ['de-DE', 'ja-JP', 'en-US'] })).toBe('ja')
    expect(detectLocale({ ...base, languages: ['en-GB', 'ja'] })).toBe('en')
  })

  it('falls back to the Tokyo time zone, then English', () => {
    expect(detectLocale({ ...base, languages: ['fr-FR'], timeZone: 'Asia/Tokyo' })).toBe('ja')
    expect(detectLocale({ ...base, languages: ['fr-FR'] })).toBe('en')
  })
})
