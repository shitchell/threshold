// PERF SPIKE — dedicated vite config. `root` is this perf/ dir so the harness is fully isolated from
// the game app (packages/web/src): it has its own entry HTMLs and never imports game code. Run with:
//   pnpm --filter @threshold/web exec vite --config perf/vite.perf.config.ts        (dev)
//   pnpm --filter @threshold/web exec vite preview --config perf/vite.perf.config.ts (after build)
// The driver (measure.mjs) spawns `vite preview` on this config.

import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: __dirname,
  // No react plugin — these scenes are pure imperative Three, no JSX (deliberate: no React in the
  // hot loop). Keeping the plugin list empty also avoids pulling the game app's react toolchain.
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        instancing: resolve(__dirname, 'instancing.html'),
        world: resolve(__dirname, 'world.html'),
        drawcalls: resolve(__dirname, 'drawcalls.html'),
      },
    },
  },
  server: { port: 5178, host: true },
  preview: { port: 4178, host: true, strictPort: true },
});
