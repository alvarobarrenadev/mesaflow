import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const sass = (dir: string) => fileURLToPath(new URL(`./src/sass/${dir}`, import.meta.url))

// Same-origin API in dev/preview. MESAFLOW_API_URL lets E2E point to its own backend.
const apiProxy = {
  '/api': { target: process.env.MESAFLOW_API_URL ?? 'http://127.0.0.1:8000', changeOrigin: false },
}

// Preview serves the published security headers, so E2E runs under the real CSP.
// Optional: a service build on Vercel may not see files outside its root.
function securityHeaders(): Record<string, string> {
  const file = new URL('../vercel.json', import.meta.url)
  if (!existsSync(file)) return {}
  const { services } = JSON.parse(readFileSync(file, 'utf8')) as {
    services: { web: { headers: { headers: { key: string; value: string }[] }[] } }
  }
  return Object.fromEntries(
    services.web.headers.flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
  )
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@abstracts': sass('abstracts'),
      '@base': sass('base'),
      '@components': sass('components'),
      '@layout': sass('layout'),
      '@pages': sass('pages'),
      '@themes': sass('themes'),
      '@vendors': sass('vendors'),
    },
  },
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy, headers: securityHeaders() },
})
