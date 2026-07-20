// PERF SPIKE — headless measurement driver (POC-CHARTER rows 14–15). NOT a game test.
//
// Drives each perf scene in real chromium (Playwright's bundled build), warms up ~1s, then samples
// frame-times over ~5s by reading window.__perf.deltas OUT of the page. Computes median FPS and
// 1%-low FPS from the raw per-frame deltas — programmatic, no screenshots, no eyeballing (AGENTS.md
// §2: assert real values, report observations not inference).
//
// It builds the perf entry pages (vite build) and serves them (vite preview), then loops the matrix:
//   scenes × counts × renderers. WebGPU is attempted; if the page records __perfError (adapter
//   unavailable) we report that renderer/count as SKIPPED with the reason, not a fabricated number.
//
// Usage:  node perf/measure.mjs
//   env:  PERF_WARMUP_MS=1000 PERF_SAMPLE_MS=5000 PERF_RENDERERS=webgl2,webgpu
//         PERF_COUNTS=1000,10000,50000,100000,250000  PERF_HEADFUL=1 (use --headed w/ GPU)

import { chromium } from '@playwright/test';
import { spawn, execSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import net from 'node:net';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CONFIG = resolve(__dirname, 'vite.perf.config.ts');
const PREVIEW_PORT = 4178;
const BASE = `http://localhost:${PREVIEW_PORT}`;

const WARMUP_MS = Number(process.env.PERF_WARMUP_MS ?? 1000);
const SAMPLE_MS = Number(process.env.PERF_SAMPLE_MS ?? 5000);
const COUNTS = (process.env.PERF_COUNTS ?? '1000,10000,50000,100000,250000').split(',').map(Number);
const RENDERERS = (process.env.PERF_RENDERERS ?? 'webgl2,webgpu').split(',');
const HEADFUL = process.env.PERF_HEADFUL === '1';

const ALL_SCENES = [
  { key: 'instancing', page: 'instancing.html', label: 'instancing (all-moving)' },
  { key: 'world', page: 'world.html', label: 'world (static props, orbit cam)' },
  { key: 'drawcalls', page: 'drawcalls.html', label: 'drawcalls (N distinct meshes/materials, transparency, dynamic lights)' },
];
// PERF_SCENES lets a run target a subset (e.g. just the new draw-call scene). Default = all.
const SCENES = process.env.PERF_SCENES
  ? ALL_SCENES.filter((s) => process.env.PERF_SCENES.split(',').includes(s.key))
  : ALL_SCENES;

function waitForPort(port, timeoutMs = 60000) {
  const start = Date.now();
  return new Promise((res, rej) => {
    const tryOnce = () => {
      const sock = net.connect(port, '127.0.0.1');
      sock.once('connect', () => { sock.destroy(); res(); });
      sock.once('error', () => {
        sock.destroy();
        if (Date.now() - start > timeoutMs) rej(new Error(`port ${port} not up in ${timeoutMs}ms`));
        else setTimeout(tryOnce, 300);
      });
    };
    tryOnce();
  });
}

function stats(deltas) {
  // deltas: inter-frame ms. FPS per frame = 1000/dt. Median FPS from the median frame time; 1%-low
  // FPS = the FPS at the 99th-percentile (worst) frame times — the standard "1% low" definition.
  if (deltas.length === 0) return null;
  const sorted = [...deltas].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
  const max = sorted[sorted.length - 1];
  const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
  return {
    frames: deltas.length,
    medianMs: median,
    meanMs: mean,
    p99Ms: p99,
    maxMs: max,
    medianFps: 1000 / median,
    onePercentLowFps: 1000 / p99, // FPS at the worst 1% of frames
    minFps: 1000 / max,
  };
}

// PERF_EXTRA_QS appends extra query params to every scene URL (e.g. "noalpha=1&nolights=1") so a run
// can A/B a scene variant without editing the driver. It's echoed into the report header for provenance.
const EXTRA_QS = process.env.PERF_EXTRA_QS ? `&${process.env.PERF_EXTRA_QS}` : '';

async function measureOne(browser, scene, count, renderer) {
  const url = `${BASE}/${scene.page}?count=${count}&renderer=${renderer}${EXTRA_QS}`;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(String(e.message)));

  // Use domcontentloaded (not 'load') — a heavy scene can delay 'load', and we only need the module
  // to start; readiness is gated on window.__perf below. Wrap so a transient nav hiccup skips this
  // one cell instead of aborting the whole matrix.
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  } catch (e) {
    await page.close();
    return { skipped: true, reason: `nav failed: ${String(e).split('\n')[0]}` };
  }

  // Give the scene up to 15s to either become ready or record an init error (e.g. no WebGPU adapter).
  const readyOrError = await page.waitForFunction(
    () => (window.__perf && window.__perf.ready) || !!window.__perfError,
    { timeout: 15000 },
  ).catch(() => null);

  const perfError = await page.evaluate(() => window.__perfError ?? null);
  if (perfError) {
    await page.close();
    return { skipped: true, reason: perfError.split('\n')[0] };
  }
  if (!readyOrError) {
    await page.close();
    return { skipped: true, reason: 'scene never became ready (no frames)' };
  }

  const info = await page.evaluate(() => window.__perf.info);

  // Warm up, then clear the delta ring and sample a clean window (the REAL rAF-cadence loop; in
  // headless chromium this is throttled ~30fps, so it only tells the truth below that cap).
  await sleep(WARMUP_MS);
  await page.evaluate(() => { window.__perf.deltas.length = 0; });
  await sleep(SAMPLE_MS);
  const deltas = await page.evaluate(() => window.__perf.deltas.slice());

  // CAP-FREE ceiling: run the same per-frame work back-to-back with no rAF wait, for ~SAMPLE_MS
  // wall-clock, and derive the achievable frame time. This removes the headless rAF throttle so the
  // fast cases (which pin at exactly 30fps in the rAF loop) show their true render throughput.
  const tight = await page.evaluate(async (budgetMs) => {
    if (typeof window.__tightLoop !== 'function') return null;
    // Calibrate: time 1 frame, then pick a batch that fits the budget, and average over it.
    const one = window.__tightLoop(1);
    const batch = Math.max(1, Math.min(2000, Math.floor(budgetMs / Math.max(one, 0.01))));
    const elapsed = window.__tightLoop(batch);
    return { frames: batch, elapsedMs: elapsed, perFrameMs: elapsed / batch };
  }, SAMPLE_MS).catch(() => null);

  await page.close();
  return { skipped: false, info, stats: stats(deltas), tight, consoleErrors };
}

function fmt(n, d = 1) { return n == null ? '—' : n.toFixed(d); }

async function main() {
  console.log('=== PERF SPIKE — building perf entry pages (vite build) ===');
  execSync(`npx vite build --config ${CONFIG}`, { cwd: resolve(__dirname, '..'), stdio: 'inherit' });

  // Kill any stale listener on our preview port. Without this, a leftover `vite preview` from a
  // crashed run keeps the port, our new preview fails to bind (strictPort), and the driver would
  // silently connect to the STALE server serving an OLD build (no __tightLoop) → garbage numbers.
  try { execSync(`fuser -k ${PREVIEW_PORT}/tcp`, { stdio: 'ignore' }); } catch {}
  await sleep(500);

  console.log('\n=== starting vite preview ===');
  const preview = spawn('npx', ['vite', 'preview', '--config', CONFIG], {
    cwd: resolve(__dirname, '..'),
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  const cleanup = () => { try { preview.kill('SIGTERM'); } catch {} };
  process.on('exit', cleanup);
  process.on('SIGINT', () => { cleanup(); process.exit(130); });

  await waitForPort(PREVIEW_PORT);
  await sleep(500);

  // chromium GPU backend flags. IMPORTANT (measured on this box): the DEFAULT headless path and
  // every --use-gl variant EXCEPT the Vulkan/ANGLE one fall back to SwiftShader (CPU software
  // rasterizer) — those numbers are CPU, not the GPU. Only `--use-angle=vulkan --enable-features=
  // Vulkan` reaches the real Intel iGPU here (ANGLE→Mesa/Vulkan). We default to that so numbers are
  // GPU-real; set PERF_BACKEND=swiftshader to force the CPU software path for comparison. We ALWAYS
  // report the actual UNMASKED renderer string each page saw, so no number is ever misattributed.
  const BACKEND = process.env.PERF_BACKEND ?? 'gpu';
  const args = BACKEND === 'swiftshader'
    ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-webgpu']
    : ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist',
       '--enable-unsafe-webgpu', '--enable-gpu-rasterization'];
  console.log(`\nchromium backend request: ${BACKEND}  (flags: ${args.join(' ')})`);

  const rows = [];
  let gpuStrings = null;

  for (const scene of SCENES) {
    for (const renderer of RENDERERS) {
      for (const count of COUNTS) {
        process.stdout.write(`\n[measure] ${scene.key} · ${renderer} · count=${count} … `);
        // Fresh browser per cell: a prior cell's WebGL teardown can wedge chromium's SHARED GPU
        // process so the next context's context-creation hangs (observed at count=10000). Isolating
        // each cell in its own browser process is the robust fix; it costs a launch (~1s) per cell.
        let r, browser;
        try {
          browser = await chromium.launch({ headless: !HEADFUL, args });
          r = await measureOne(browser, scene, count, renderer);
        } catch (e) {
          r = { skipped: true, reason: `error: ${String(e).split('\n')[0]}` };
        } finally {
          if (browser) await browser.close().catch(() => {});
        }
        if (r.skipped) {
          process.stdout.write(`SKIPPED (${r.reason})`);
          rows.push({ scene: scene.key, renderer, count, skipped: true, reason: r.reason });
          continue;
        }
        if (!gpuStrings || r.info.api === renderer) gpuStrings = r.info;
        const s = r.stats;
        const tightFps = r.tight ? 1000 / r.tight.perFrameMs : null;
        process.stdout.write(
          `rAF median ${fmt(s.medianFps)}fps 1%low ${fmt(s.onePercentLowFps)}fps  |  ` +
          `tight ${fmt(tightFps)}fps (${fmt(r.tight?.perFrameMs, 2)}ms/frame)` +
          (r.consoleErrors.length ? `  [!! ${r.consoleErrors.length} console errors]` : ''),
        );
        rows.push({
          scene: scene.key, renderer, count,
          info: r.info, ...s, tightFps, tightMs: r.tight?.perFrameMs ?? null,
          consoleErrors: r.consoleErrors.length,
        });
      }
    }
  }

  cleanup(); // browsers are closed per-cell; just stop the preview server

  // ---- Report ----
  console.log('\n\n================= PERF SPIKE RESULTS =================');
  console.log(`warmup=${WARMUP_MS}ms  sample=${SAMPLE_MS}ms  viewport=1280x720  headful=${HEADFUL}  backend=${BACKEND}  extraQS=${EXTRA_QS || '(none)'}`);
  console.log('\nGPU / renderer strings actually measured:');
  const seen = new Set();
  for (const r of rows) {
    if (r.skipped || !r.info) continue;
    const key = r.info.raw;
    if (seen.has(key)) continue;
    seen.add(key);
    console.log(`  [${r.info.api}] ${r.info.raw}`);
  }

  console.log('\nNOTE: the rAF loop is vsync-capped (60fps on the real GPU here; ~30fps under the');
  console.log('SwiftShader software fallback), so rAF-median saturates at the cap and cannot show');
  console.log('headroom above it. The "tight FPS" column is the cap-free ceiling (same per-frame work,');
  console.log('rAF removed, one gl.finish() draining the batch) — use it for the fast cases + crossings.');
  console.log('rAF 1%-low still reveals hitching even while the median is pinned at the cap.\n');
  console.log('| scene | renderer | count | tight FPS (cap-free) | tight ms/frame | rAF median FPS | rAF 1%-low FPS | rAF p99 ms |');
  console.log('|---|---|---:|---:|---:|---:|---:|---:|');
  for (const r of rows) {
    if (r.skipped) {
      console.log(`| ${r.scene} | ${r.renderer} | ${r.count} | SKIPPED: ${r.reason} | — | — | — | — |`);
    } else {
      console.log(
        `| ${r.scene} | ${r.renderer} | ${r.count} | ${fmt(r.tightFps)} | ${fmt(r.tightMs, 2)} | ` +
        `${fmt(r.medianFps)} | ${fmt(r.onePercentLowFps)} | ${fmt(r.p99Ms, 2)} |`,
      );
    }
  }

  // Threshold crossings (measured, not extrapolated). Use the cap-free tight FPS since the rAF loop
  // is throttled at 30fps and can't distinguish >30fps cases. First count where tight FPS dips <60/<30.
  console.log('\nThreshold crossings (from measured cap-free tight FPS):');
  for (const scene of SCENES) {
    for (const renderer of RENDERERS) {
      const series = rows
        .filter((r) => r.scene === scene.key && r.renderer === renderer && !r.skipped && r.tightFps != null)
        .sort((a, b) => a.count - b.count);
      if (series.length === 0) continue;
      const first = (thr) => series.find((r) => r.tightFps < thr);
      const b60 = first(60), b30 = first(30);
      console.log(
        `  ${scene.key} · ${renderer}: <60 at count=${b60 ? b60.count : '(never in tested range)'}` +
        `; <30 at count=${b30 ? b30.count : '(never in tested range)'}`,
      );
    }
  }
  console.log('=====================================================');
}

main().catch((e) => { console.error(e); process.exit(1); });
