import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/public/models/**'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    // Bound jsdom workers so CI and concurrent Java builds don't starve UI tests.
    maxWorkers: 2,
    env: { VITE_TOSS_CLIENT_KEY: 'test_widget_fixture', VITE_TOSS_TEST_CLIENT_KEY: 'test_widget_fixture' },
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    globals: true,
  },
})
