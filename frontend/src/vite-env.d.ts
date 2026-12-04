/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin, e.g. https://argus-….run.app. Unset → same origin. */
  readonly VITE_API_URL?: string
}
