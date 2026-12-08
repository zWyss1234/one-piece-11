import { defineConfig } from '@playwright/test'

// Tests de bout en bout : le vrai site (serveur de dev) et le vrai relais (wrangler dev, en local).
// Ils utilisent le Chrome installé sur la machine (aucun navigateur à télécharger).
// Lancer : npm run e2e
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts', // pas « .spec.ts » : Vitest les prendrait pour ses propres tests
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',
    viewport: { width: 390, height: 844 },
    locale: 'fr-FR',
    serviceWorkers: 'block',
  },
  webServer: [
    { command: 'npx vite --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
    { command: 'npx wrangler dev --port 8787', cwd: 'server', url: 'http://localhost:8787', reuseExistingServer: true, timeout: 90_000 },
  ],
})
