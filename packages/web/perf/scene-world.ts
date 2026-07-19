// PERF SPIKE — Scene 2: "world" stress. A ground grid + many STATIC props (InstancedMesh) with a
// camera that ORBITS every frame, so frustum culling is actually exercised (unlike scene 1 where the
// whole cloud is roughly in view). Closer to an FPS scene. count via ?count=; renderer via ?renderer=.
//
// The props are static (matrices written once) — the per-frame cost here is the draw + culling + the
// camera walk, not matrix re-upload. That's the intended contrast with scene 1.

import * as THREE from 'three';
import { installMetrics, readParams, readWebGLInfo, type PerfHandle, type RendererInfo } from './metrics';

const { count, renderer: rendererKind } = readParams();

function buildScene(count: number) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87a0c0);
  scene.fog = new THREE.Fog(0x87a0c0, 40, 260);

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500);

  scene.add(new THREE.AmbientLight(0x555566, 1.0));
  const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
  sun.position.set(50, 80, 20);
  scene.add(sun);

  // Ground grid: a big plane + a GridHelper so movement is visually grounded.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: 0x3d5a3d, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  scene.add(new THREE.GridHelper(600, 120, 0x2a402a, 0x2a402a));

  // Static props scattered across the field (box "crates"/"trees" as an FPS-ish clutter field).
  const geo = new THREE.BoxGeometry(1, 2, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.0 });
  const props = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const field = 280; // props spread over a field x field area
  for (let i = 0; i < count; i++) {
    // Deterministic pseudo-random layout (stable across runs → comparable numbers).
    const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const rz = (Math.sin(i * 78.233) * 12345.678) % 1;
    const h = 1 + ((Math.sin(i * 3.17) + 1) * 1.5);
    dummy.position.set((Math.abs(rx) * 2 - 1) * field, h / 2, (Math.abs(rz) * 2 - 1) * field);
    dummy.scale.set(1, h, 1);
    dummy.rotation.y = i * 0.3;
    dummy.updateMatrix();
    props.setMatrixAt(i, dummy.matrix);
    color.setHSL((i * 0.017) % 1, 0.4, 0.45);
    props.setColorAt(i, color);
  }
  props.instanceMatrix.needsUpdate = true;
  if (props.instanceColor) props.instanceColor.needsUpdate = true;
  scene.add(props);

  return { scene, camera };
}

const built = buildScene(count);

// Orbit + bob: the camera walks a circle at eye height, looking at the field center — sweeping the
// frustum across the static prop field every frame so culling is genuinely exercised. Then render.
function stepCamera(t: number, renderFrame: () => void) {
  const { camera } = built;
  const radius = 120;
  const a = t * 0.35;
  camera.position.set(Math.cos(a) * radius, 6 + Math.sin(t * 0.6) * 3, Math.sin(a) * radius);
  camera.lookAt(Math.cos(a + 0.6) * 30, 2, Math.sin(a + 0.6) * 30);
  renderFrame();
}

// See scene-instancing.ts: rAF loop (real cadence, headless-capped ~30fps) + a cap-free tight loop
// exposed as window.__tightLoop(frames) the driver reads via page.evaluate.
function animate(perf: PerfHandle, renderFrame: () => void, syncGpu: () => void) {
  const start = performance.now();
  function loop(now: number) {
    perf.frame(now);
    stepCamera((performance.now() - start) / 1000, renderFrame);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // One trailing gl.finish() drains the GPU pipeline so the batch time is GPU-inclusive, without a
  // per-frame stall (per-frame finish wedged chromium's GPU process here). See scene-instancing.ts.
  (window as any).__tightLoop = (frames: number): number => {
    const t0 = performance.now();
    for (let f = 0; f < frames; f++) stepCamera((performance.now() - start) / 1000, renderFrame);
    syncGpu();
    return performance.now() - t0;
  };
}

async function main() {
  if (rendererKind === 'webgpu') {
    // HONESTY GUARD (see scene-instancing.ts): refuse the silent WebGL fallback so a "webgpu" run
    // can never report WebGL numbers. No adapter here → honest SKIP.
    if (!('gpu' in navigator)) throw new Error('WebGPU unavailable: navigator.gpu is undefined (would fall back to WebGL)');
    const probeAdapter = await (navigator as any).gpu.requestAdapter();
    if (!probeAdapter) throw new Error('WebGPU unavailable: requestAdapter() returned null');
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
  (window as any).__perfError = String(err?.stack ?? err);
  console.error('[perf] scene init failed:', err);
});
