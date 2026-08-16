/// <reference types="vite/client" />

import type { RendererApi } from '../shared/api'

declare global {
  interface Window {
    api: RendererApi
  }
}

declare module '*.svg?raw' {
  const content: string
  export default content
}

export {}
