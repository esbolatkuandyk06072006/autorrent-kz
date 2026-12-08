import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev server proxies API calls to the Spring Boot backend.
// On Vercel (VERCEL=1), build into `dist` where Vercel expects static output.
// Locally / in Docker, build straight into backend static resources so Spring Boot
// serves both the API and the SPA from a single app.
const isVercel = Boolean(process.env.VERCEL)
const outDir =
  process.env.VITE_OUT_DIR || (isVercel ? 'dist' : '../backend/src/main/resources/static')

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
      '/v3/api-docs': { target: 'http://localhost:8080', changeOrigin: true },
      '/swagger-ui': { target: 'http://localhost:8080', changeOrigin: true }
    }
  },
  build: {
    outDir,
    emptyOutDir: true
  }
})
