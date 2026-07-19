// PERF SPIKE — throwaway measurement harness (POC-CHARTER rows 14–15). NOT part of the game app.
//
// Shared frame-time instrumentation. Every scene calls `installMetrics()` once, then `frame(now)`
// inside its rAF loop with the same high-res timestamp rAF hands it. We record inter-frame deltas
// (ms) into a ring and expose them on `window.__perf` so a Playwright driver can read REAL numbers
// out of the page — no eyeballing, no screenshots.
//
// Observation discipline (AGENTS.md §2): we report the raw per-frame deltas we measured. Median FPS
// and 1%-low FPS are computed from those deltas by the driver; nothing here is inferred.

export interface PerfHandle {
  /** Call once per rAF tick with the timestamp rAF provides. */
  frame(now: number): void;
  /** Renderer/GPU strings captured at init (the actual UNMASKED vendor/renderer, or WebGPU adapter). */
  info: RendererInfo;
}

export interface RendererInfo {
  api: 'webgl2' | 'webgpu' | 'unknown';
  vendor: string;
  renderer: string;
  raw: string;
}

declare global {
  interface Window {
    __perf?: {
      /** Inter-frame deltas in ms, in arrival order. */
      deltas: number[];
      /** Wall-clock ms of the first recorded frame (for warmup windowing). */
      firstFrameAt: number | null;
      info: RendererInfo;
      /** True once at least a couple frames have rendered. */
      ready: boolean;
      /** Scene-declared entity count (echoed back for the report table). */
      count: number;
    };
    /** Cap-free tight-loop hook: render `frames` back-to-back, return elapsed ms. */
    __tightLoop?: (frames: number) => number;
    /** Set if scene init threw (e.g. no WebGPU adapter) — driver reports SKIPPED with this. */
    __perfError?: string;
  }
}

export function installMetrics(info: RendererInfo, count: number): PerfHandle {
  const state = {
    deltas: [] as number[],
    firstFrameAt: null as number | null,
    info,
    ready: false,
    count,
  };
  window.__perf = state;

  let last = -1;
  return {
    info,
    frame(now: number) {
      if (last < 0) {
        last = now;
        state.firstFrameAt = performance.now();
        return;
      }
      const dt = now - last;
      last = now;
      // Guard against absurd deltas (tab throttling, first paint) — record only plausible frames.
      if (dt > 0 && dt < 10_000) {
        state.deltas.push(dt);
        if (state.deltas.length >= 2) state.ready = true;
      }
    },
  };
}

/** Read WEBGL_debug_renderer_info UNMASKED strings from a WebGL2 context. */
export function readWebGLInfo(gl: WebGL2RenderingContext): RendererInfo {
  let vendor = 'unknown';
  let renderer = 'unknown';
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  if (ext) {
    vendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
    renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  } else {
    vendor = String(gl.getParameter(gl.VENDOR));
    renderer = String(gl.getParameter(gl.RENDERER));
  }
  return {
    api: 'webgl2',
    vendor,
    renderer,
    raw: `VENDOR=${vendor} | RENDERER=${renderer} | VERSION=${gl.getParameter(gl.VERSION)}`,
  };
}

/** Parse ?count= (default 10000) and ?renderer=webgl2|webgpu (default webgl2) from the URL. */
export function readParams(): { count: number; renderer: 'webgl2' | 'webgpu' } {
  const p = new URLSearchParams(location.search);
  const count = Math.max(1, parseInt(p.get('count') ?? '10000', 10) || 10000);
  const renderer = p.get('renderer') === 'webgpu' ? 'webgpu' : 'webgl2';
  return { count, renderer };
}
