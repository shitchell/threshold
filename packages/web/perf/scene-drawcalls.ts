// PERF SPIKE — Scene 3: "draw-call / varied world" stress. Scenes 1 (instancing) and 2 (world) both
// batched everything into ONE InstancedMesh (one draw call), so instance count barely moved GPU cost.
// A real Minecraft/Unturned-tier world is NOT one draw call: it's N *distinct* meshes with *distinct*
// materials (which defeats batching), transparency/overdraw, and dynamic per-fragment lighting. THIS
// scene stresses exactly those axes. count via ?count= = number of SEPARATE objects (= draw calls);
// renderer via ?renderer=. Counts of interest are LOW (100–5000) — draw calls are expensive, so the
// ceiling here is far below the 100k+ of the instanced scenes. That contrast is the whole point.

import * as THREE from 'three';
import { installMetrics, readParams, readWebGLInfo, type PerfHandle, type RendererInfo } from './metrics';

const { count, renderer: rendererKind } = readParams();

// Optional toggles to isolate the cost of transparency and dynamic lights (for A/B delta measurement):
//   ?noalpha=1  → all materials opaque (removes blending/overdraw cost)
//   ?nolights=1 → drop the 3 dynamic PointLights (removes per-fragment point-light cost)
const params = new URLSearchParams(location.search);
const NO_ALPHA = params.get('noalpha') === '1';
const NO_LIGHTS = params.get('nolights') === '1';

// A palette of geometries the props cycle through — variety means the renderer can't batch them.
function makeGeometries(): THREE.BufferGeometry[] {
  return [
    new THREE.BoxGeometry(1.2, 2, 1.2),
    new THREE.SphereGeometry(0.9, 16, 12),
    new THREE.ConeGeometry(0.9, 2, 16),
    new THREE.CylinderGeometry(0.7, 0.7, 2, 16),
    new THREE.TorusGeometry(0.7, 0.28, 12, 20),
  ];
}

function buildScene(count: number) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87a0c0);
  scene.fog = new THREE.Fog(0x87a0c0, 60, 320);

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 600);

  scene.add(new THREE.AmbientLight(0x404050, 0.7));
  const sun = new THREE.DirectionalLight(0xfff2e0, 1.2);
  sun.position.set(50, 80, 20);
  scene.add(sun);

  // 3 dynamic PointLights that move each frame → real per-fragment lighting cost (not just baked).
  const lights: THREE.PointLight[] = [];
  const lightColors = [0xff6644, 0x44aaff, 0x66ff88];
  if (!NO_LIGHTS) {
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(lightColors[i], 300, 220, 2);
      scene.add(pl);
      lights.push(pl);
    }
  }

  // Ground grid (reused from the world scene so the field is visually grounded + adds fill).
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({ color: 0x3d5a3d, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  scene.add(new THREE.GridHelper(700, 140, 0x2a402a, 0x2a402a));

  // N SEPARATE meshes — each its own draw call. Every mesh gets its OWN MeshStandardMaterial (a
  // distinct material instance, distinct color) so nothing batches, mirroring a real varied world.
  // ~20% are transparent (opacity 0.5) to exercise blending + overdraw. Meshes SHARE the 5 geometry
  // objects (varying geometry per-mesh wouldn't change draw-call count — the material/mesh separation
  // is what forces the per-object draw). Scattered deterministically for run-to-run comparability.
  const geometries = makeGeometries();
  const meshes: THREE.Mesh[] = [];
  const color = new THREE.Color();
  const field = 220;
  let transparentCount = 0;
  for (let i = 0; i < count; i++) {
    const geo = geometries[i % geometries.length];
    color.setHSL((i * 0.017) % 1, 0.55, 0.5);
    const isTransparent = !NO_ALPHA && i % 5 === 0; // ~20% (unless ?noalpha=1)
    if (isTransparent) transparentCount++;
    const mat = new THREE.MeshStandardMaterial({
      color: color.clone(),
      roughness: 0.6,
      metalness: 0.1,
      transparent: isTransparent,
      opacity: isTransparent ? 0.5 : 1.0,
    });
    const mesh = new THREE.Mesh(geo, mat);
    // Deterministic pseudo-random layout (same hash style as the world scene).
    const rx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const rz = (Math.sin(i * 78.233) * 12345.678) % 1;
    mesh.position.set((Math.abs(rx) * 2 - 1) * field, 1 + Math.abs(Math.sin(i * 3.17)) * 1.5, (Math.abs(rz) * 2 - 1) * field);
    mesh.rotation.y = i * 0.37;
    scene.add(mesh);
    meshes.push(mesh);
  }

  return { scene, camera, lights, meshes, transparentCount };
}

const built = buildScene(count);

// Orbit camera + moving lights each frame. Camera walks a circle sweeping the frustum across the
// field (culling exercised); the 3 point lights orbit at different radii so lit fragments change.
function stepFrame(t: number, renderFrame: () => void) {
  const { camera, lights } = built;
  const radius = 130;
  const a = t * 0.3;
  camera.position.set(Math.cos(a) * radius, 8 + Math.sin(t * 0.5) * 4, Math.sin(a) * radius);
  camera.lookAt(Math.cos(a + 0.6) * 40, 2, Math.sin(a + 0.6) * 40);
  for (let i = 0; i < lights.length; i++) {
    const la = t * (0.6 + i * 0.25) + i * 2.1;
    const lr = 60 + i * 30;
    lights[i].position.set(Math.cos(la) * lr, 20 + Math.sin(t + i) * 8, Math.sin(la) * lr);
  }
  renderFrame();
}

// See scene-world.ts / scene-instancing.ts: rAF loop for real cadence + a cap-free __tightLoop that
// runs the same per-frame work back-to-back and drains the GPU once with a trailing syncGpu().
function animate(perf: PerfHandle, renderFrame: () => void, syncGpu: () => void) {
  const start = performance.now();
  function loop(now: number) {
    perf.frame(now);
    stepFrame((performance.now() - start) / 1000, renderFrame);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  (window as any).__tightLoop = (frames: number): number => {
    const t0 = performance.now();
    for (let f = 0; f < frames; f++) stepFrame((performance.now() - start) / 1000, renderFrame);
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
