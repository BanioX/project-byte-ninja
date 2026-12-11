import { defineConfig } from '@playwright/test';

/** Browser-Tests gegen den gebauten Stand (npm run build). Software-WebGL, damit die Tests ohne GPU laufen. */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  workers: 2,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4175/',
    viewport: { width: 1280, height: 720 },
    locale: 'de-DE',
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: { command: 'npx vite preview --port 4175 --strictPort', port: 4175, reuseExistingServer: true },
});
