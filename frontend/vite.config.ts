import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
