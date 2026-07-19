// PERF SPIKE — Scene 1: instancing stress. One THREE.InstancedMesh of lit boxes, animated every
// frame (per-instance rotation) in an imperative rAF loop — NO React in the hot loop. Measures the
// entity-count ceiling. Renderer selectable via ?renderer=webgl2|webgpu; count via ?count=.
//
// Both the WebGL2 and WebGPU paths build the SAME scene so the numbers are comparable; only the
// renderer object and the info-capture differ.

import * as THREE from 'three';
import { installMetrics, readParams, readWebGLInfo, type PerfHandle, type RendererInfo } from './metrics';

const { count, renderer: rendererKind } = readParams();

function buildScene(count: number) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101018);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);
  camera.position.set(0, 0, 90);

  scene.add(new THREE.AmbientLight(0x404050, 1.0));
  const dir = new THREE.DirectionalLight(0xffffff, 2.0);
  dir.position.set(1, 1, 1);
  scene.add(dir);

  const geo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
  const mat = new THREE.MeshStandardMaterial({ metalness: 0.1, roughness: 0.6 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // Lay the instances out in a roughly-cubic cloud so a chunk is always on-screen.
  const side = Math.ceil(Math.cbrt(count));
  const spacing = 1.4;
  const half = (side * spacing) / 2;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = (i % side) * spacing - half;
    const y = (Math.floor(i / side) % side) * spacing - half;
    const z = Math.floor(i / (side * side)) * spacing - half;
    dummy.position.set(x, y, z);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    color.setHSL((i / count) % 1, 0.6, 0.5);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  return { scene, camera, mesh, dummy, side, spacing, half };
}

const built = buildScene(count);

// One frame of work: rotate the whole cloud + re-write every instance matrix (forces a full
// instanceMatrix upload — the realistic "everything is moving" worst case), then render.
function updateAndRender(t: number, renderFrame: (t: number) => void) {
  const { mesh, dummy, side, spacing, half } = built;
  for (let i = 0; i < count; i++) {
    const x = (i % side) * spacing - half;
    const y = (Math.floor(i / side) % side) * spacing - half;
    const z = Math.floor(i / (side * side)) * spacing - half;
    dummy.position.set(x, y, z);
    dummy.rotation.set(t + i * 0.001, t * 0.7 + i * 0.002, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  built.camera.rotation.z = Math.sin(t * 0.2) * 0.05;
  renderFrame(t);
}

// Two measurement paths share this. The rAF loop is the "real" render-loop timing (subject to the
// browser's rAF cadence, which in HEADLESS chromium throttles to ~30fps — so it only trusts numbers
// BELOW that cap). `window.__tightLoop(frames)` runs the SAME work back-to-back with no rAF wait and
// returns wall-clock ms — a cap-free ceiling the driver reads via page.evaluate.
function animate(perf: PerfHandle, renderFrame: (t: number) => void, syncGpu: () => void) {
  const start = performance.now();
  function loop(now: number) {
    perf.frame(now);
    updateAndRender((performance.now() - start) / 1000, renderFrame);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Cap-free ceiling: render `frames` back-to-back (no rAF wait), then ONE gl.finish() to drain the
  // GPU pipeline before stopping the clock. WebGL render() only SUBMITS async — a single finish at
  // the end makes the elapsed time GPU-inclusive for the whole batch (amortized per frame), WITHOUT
  // a per-frame full-pipeline stall (per-frame gl.finish() wedged chromium's shared GPU process on
  // this box — the single trailing finish avoids that while still capturing real GPU cost).
  (window as any).__tightLoop = (frames: number): number => {
    const t0 = performance.now();
    for (let f = 0; f < frames; f++) updateAndRender((performance.now() - start) / 1000, renderFrame);
    syncGpu(); // one drain for the whole batch
    return performance.now() - t0;
  };
}

async function main() {
  if (rendererKind === 'webgpu') {
    // HONESTY GUARD: Three's WebGPURenderer silently FALLS BACK to WebGL when no WebGPU adapter
    // exists — which would report WebGL numbers under a "webgpu" label. Refuse that: if navigator.gpu
    // is absent (the case in this headless chromium — verified: no adapter), throw so the driver
    // reports an honest SKIP instead of a misattributed number.
    if (!('gpu' in navigator)) throw new Error('WebGPU unavailable: navigator.gpu is undefined (would fall back to WebGL)');
    const probeAdapter = await (navigator as any).gpu.requestAdapter();
    if (!probeAdapter) throw new Error('WebGPU unavailable: requestAdapter() returned null');
    // Attempt Three's WebGPU renderer.
    const { WebGPURenderer } = await import('three/webgpu');
    const renderer = new (WebGPURenderer as any)({ antialias: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(1);
    document.body.appendChild(renderer.domElement);
    await renderer.init();

    let info: RendererInfo = { api: 'webgpu', vendor: 'unknown', renderer: 'unknown', raw: 'webgpu' };
    const adapter = (renderer as any).backend?.adapter ?? (renderer as any).backend?.device?.adapter;
    const adapterInfo = adapter?.info ?? (adapter?.requestAdapterInfo ? await adapter.requestAdapterInfo() : null);
    if (adapterInfo) {
      info = {
        api: 'webgpu',
        vendor: adapterInfo.vendor ?? 'unknown',
        renderer: adapterInfo.architecture
          ? `${adapterInfo.architecture} ${adapterInfo.device ?? ''} ${adapterInfo.description ?? ''}`.trim()
          : adapterInfo.description ?? 'unknown',
        raw: JSON.stringify(adapterInfo),
      };
    }
    const perf = installMetrics(info, count);
    // WebGPU has no cheap synchronous GPU-fence from JS; the sync is a no-op (WebGPU is skipped in
    // this environment anyway — no adapter). The rAF loop remains the source of truth if it ever runs.
    animate(perf, () => renderer.render(built.scene, built.camera), () => {});
  } else {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(1);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const info = readWebGLInfo(gl);
    const perf = installMetrics(info, count);
    animate(perf, () => renderer.render(built.scene, built.camera), () => gl.finish());
  }
}

main().catch((err) => {
  // Record the failure so the driver can report renderer=skipped with the real reason, not a hang.
  (window as any).__perfError = String(err?.stack ?? err);
  console.error('[perf] scene init failed:', err);
});
