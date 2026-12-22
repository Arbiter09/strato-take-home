import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The page calls /api on its own address here too, as it does when
    // deployed, so neither setup needs CORS.
    proxy: { '/api': process.env.API_URL ?? 'http://127.0.0.1:8080' },
  },
  test: {
    environment: 'jsdom',
    // West of UTC, where a carelessly parsed date shows up as the day before.
    env: { TZ: 'America/Los_Angeles' },
  },
})
