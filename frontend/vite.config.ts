import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // three.js lives in the lazily loaded hero scene chunk (EyeSphere, ~920 kB,
    // ~245 kB gzipped), fetched after the landing text paints, so the default
    // 500 kB warning doesn't reflect what blocks the first render.
    chunkSizeWarningLimit: 1000,
  },
  server: {
    // In dev, the React app (port 5173) and FastAPI (port 8000) are different
    // origins. Proxying `/api` through Vite makes the browser see one origin,
    // so we need no CORS config, and the code calls `/api/...` exactly as in
    // production, where FastAPI serves both the API and the built frontend.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
