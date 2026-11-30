// Browser tests against pages assembled from the built theme the way DNN does
// (support/render.mjs): responsive layouts, accessibility (axe-core, WCAG 2.2
// AA), behaviour, SEO structure, Core Web Vitals, the custom layer.
// Paths here are relative to this tests/ folder.
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.BOND_TEST_PORT || 4173);
const CI = !!process.env.CI;
const useSystemChrome = !CI && process.env.BOND_PLAYWRIGHT_BUNDLED !== '1';
const withEdge = !CI || process.env.BOND_EDGE === '1';

export default defineConfig({
  testDir: 'browser',
  globalSetup: './support/global-setup.mjs',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
  // Screenshot baselines are per OS + browser and per machine (git-ignored):
  // a missing baseline is created, an existing one is compared.
  updateSnapshots: 'missing',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}{/projectName}/{testFilePath}/{arg}{ext}',
  expect: {
    toHaveScreenshot: { maxDiffPixels: 30, threshold: 0.15, animations: 'disabled', caret: 'hide', scale: 'css' },
  },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: useSystemChrome ? 'chrome' : 'chromium', use: { ...devices['Desktop Chrome'], ...(useSystemChrome ? { channel: 'chrome' } : {}) } },
    ...(withEdge ? [{ name: 'msedge', use: { ...devices['Desktop Edge'], channel: 'msedge' } }] : []),
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // Lab Core Web Vitals need Chromium's DevTools protocol (throttling, metrics).
    // Runs after the other projects so no parallel browser competes for the CPU.
    {
      name: 'quality',
      testMatch: /performance\.spec\.mjs/,
      dependencies: [useSystemChrome ? 'chrome' : 'chromium', ...(withEdge ? ['msedge'] : []), 'firefox'],
      use: { ...devices['Desktop Chrome'], ...(useSystemChrome ? { channel: 'chrome' } : {}) },
    },
  ].map((p) => (p.name === 'quality' ? p : { ...p, testIgnore: /performance\.spec\.mjs/ })),
  webServer: {
    command: 'node support/server.mjs',
    url: `http://127.0.0.1:${PORT}/dnn/default.css`,
    reuseExistingServer: !CI,
    env: { BOND_TEST_PORT: String(PORT) },
  },
});
