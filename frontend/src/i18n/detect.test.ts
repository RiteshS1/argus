import { createInstance } from 'i18next'
import { describe, expect, it } from 'vitest'

import { localeFromTimeZone } from './detect'
import en from './locales/en.json'
import ja from './locales/ja.json'

/** Flatten nested keys ("a.b.c") and drop plural suffixes, which differ by language. */
function keys(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object') return [prefix.replace(/_(zero|one|two|few|many|other)$/, '')]
  return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k))
}

describe('localeFromTimeZone', () => {
  it('hints Japanese only for the Tokyo time zone', () => {
    expect(localeFromTimeZone('Asia/Tokyo')).toBe('ja')
    expect(localeFromTimeZone('Europe/London')).toBeUndefined()
    expect(localeFromTimeZone(undefined)).toBeUndefined()
  })
})

describe('locale files', () => {
  it('ja.json has exactly the keys of en.json (ignoring plural forms)', () => {
    const enKeys = new Set(keys(en))
    const jaKeys = new Set(keys(ja))
    expect([...enKeys].filter((k) => !jaKeys.has(k))).toEqual([]) // missing translations
    expect([...jaKeys].filter((k) => !enKeys.has(k))).toEqual([]) // stale keys
  })

  it('renders plurals and interpolation per language', async () => {
    const i18n = createInstance()
    await i18n.init({ resources: { en: { translation: en }, ja: { translation: ja } }, lng: 'en', interpolation: { escapeValue: false } })
    expect(i18n.t('upload.ready', { count: 1 })).toBe('1 photo ready')
    expect(i18n.t('upload.ready', { count: 3 })).toBe('3 photos ready')
    expect(i18n.t('upload.scan', { count: 0 })).toBe('Scan photos')
    await i18n.changeLanguage('ja')
    expect(i18n.t('upload.ready', { count: 3 })).toBe('3 枚の写真を準備しました')
    expect(i18n.t('scan.progress', { done: 2, total: 5 })).toBe('5 枚中 2 枚をスキャン')
  })
})
