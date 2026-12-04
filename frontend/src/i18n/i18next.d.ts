/**
 * Type-safe keys: tells i18next the shape of our resources, so `t()` only
 * accepts keys that exist in en.json and knows each value's type.
 */
import 'i18next'

import type en from './locales/en.json'

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: typeof en }
  }
}
