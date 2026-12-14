import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.browser.ts',
  workers: 1,
  timeout: 30_000,
  use: { channel: 'msedge', baseURL: 'http://127.0.0.1:4389', reducedMotion: 'reduce' },
  webServer: {
    command: 'npm run preview -- --port 4389 --strictPort',
    url: 'http://127.0.0.1:4389',
    timeout: 20_000,
    reuseExistingServer: false,
  },
})

