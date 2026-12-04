/**
 * Split text into pieces for staggered reveal animations.
 * English splits on spaces (keeping the space with each word so the text
 * still wraps normally). Japanese has no spaces: split after punctuation
 * for headlines ('phrase'), or per character for scroll-scrubbed prose.
 */
import type { Locale } from '../i18n/detect'

export function splitForReveal(text: string, locale: Locale, unit: 'phrase' | 'fine' = 'phrase'): string[] {
  if (locale === 'ja') return unit === 'fine' ? Array.from(text) : text.split(/(?<=[、。])/)
  return text.split(' ').map((word, i, all) => (i < all.length - 1 ? `${word} ` : word))
}
