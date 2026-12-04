import { describe, expect, it } from 'vitest'

import { splitForReveal } from './text'

describe('splitForReveal', () => {
  it('splits English into words and keeps the spaces', () => {
    const parts = splitForReveal('A hundred eyes.', 'en')
    expect(parts).toEqual(['A ', 'hundred ', 'eyes.'])
    expect(parts.join('')).toBe('A hundred eyes.')
  })

  it('splits Japanese headlines after punctuation', () => {
    expect(splitForReveal('すべての写真に、百の目を。', 'ja')).toEqual(['すべての写真に、', '百の目を。'])
  })

  it('splits Japanese prose per character when asked', () => {
    expect(splitForReveal('百の目', 'ja', 'fine')).toEqual(['百', 'の', '目'])
  })
})
