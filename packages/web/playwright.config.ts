import { defineConfig, devices } from '@playwright/test';

// E2e smoke suite. The client is a thin view of authoritative server state, so a real run needs
// BOTH the ws authority (ws://localhost:8787) and the built web app served over http. Playwright's
// `webServer` accepts an array; it boots both and waits on each `url` before the tests run.
//
// We test the PRODUCTION build (vite preview) rather than the dev server: it's the artifact users
// actually load, and it exercises the same R3F reconciler-at-import path that white-screened the
// app under React 18. `reuseExistingServer` is false so CI always gets a clean pair.

const WEB_PORT = 4173; // vite preview default
const WS_PORT = 8787; // server authority (see packages/server/src/main.ts)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // both games hit one shared server; keep runs deterministic
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'on-first-retry',
    screenshot: 'off', // tests take their own named screenshots as artifacts
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // ws authority. `start` runs `tsx src/main.ts` (no watch). PORT defaults to 8787.
      command: 'pnpm --filter @threshold/server start',
      // The server is a bare WebSocketServer: a plain HTTP GET returns 426 (Upgrade Required), which
      // Playwright's url-based readiness check treats as "not ready". Using `port` instead makes
      // Playwright do a TCP port-only check (isPortUsed) — correct for a non-HTTP ws listener.
      port: WS_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      // Build first so preview serves the real production bundle, then preview on WEB_PORT.
      command: 'pnpm --filter @threshold/web build && pnpm --filter @threshold/web exec vite preview --port 4173 --strictPort',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
