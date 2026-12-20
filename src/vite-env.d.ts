/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USE_MOCKS?: string
  /** Areas served by the real backend, comma-separated (see src/mocks/realApi.ts). */
  readonly VITE_REAL_API?: string
  /** Where the dev server proxies /api (default http://localhost:8000). */
  readonly VITE_API_PROXY_TARGET?: string
}
