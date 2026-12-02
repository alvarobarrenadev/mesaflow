import { fileURLToPath, URL } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const sass = (dir: string) => fileURLToPath(new URL(`./src/sass/${dir}`, import.meta.url))

const apiProxy = {
  '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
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
  preview: { proxy: apiProxy },
})
