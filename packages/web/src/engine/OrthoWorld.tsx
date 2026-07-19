import type { ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera } from '@react-three/drei';

// The engine facade (design §8 rendering, §17 component library; POC-CHARTER row 13). A game renders
// a 2D world by passing PLAIN DATA — no Three/@react-three imports in game code. 2D = an orthographic
// Three camera looking straight down the -Z axis at flat boxes on the z=0 plane. THIS FILE is the ONLY
// place in the web client allowed to import three/@react-three/*.

// World-space bounds the camera should frame. The camera is centered on the mid-point and zoomed so
// the wider of the two spans fits the canvas, with a margin so entities near the edge aren't clipped.
export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

// A flat, axis-aligned box in world space. `key` is React's list key; `w`/`h` are full extents.
export interface Entity {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

// A resize-aware ortho camera that frames `bounds`. We size via the drei `<OrthographicCamera>`
// left/right/top/bottom frustum so the world fits regardless of canvas aspect: pick the frustum to
// cover the requested span with `MARGIN` padding, and let R3F stretch it to the canvas. We keep a
// symmetric frustum centered on the world mid-point; the wider world axis governs the shared span so
// nothing is squashed.
const MARGIN = 2; // world units of padding around `bounds` on every side.

function FramingCamera({ bounds }: { bounds: Bounds }) {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const halfW = (bounds.maxX - bounds.minX) / 2 + MARGIN;
  const halfH = (bounds.maxY - bounds.minY) / 2 + MARGIN;
  const half = Math.max(halfW, halfH); // symmetric frustum; wider axis wins so nothing is clipped.
  return (
    <OrthographicCamera
      makeDefault
      position={[cx, cy, 10]}
      left={-half}
      right={half}
      top={half}
      bottom={-half}
      near={0.1}
      far={100}
    />
  );
}

// Render a 2D world from data. Games pass `bounds` + `entities` and never touch Three. `children` is
// an escape hatch for the rare game that needs custom R3F — but the two POC games use only `entities`.
export function OrthoWorld({
  bounds,
  entities,
  hud,
  children,
}: {
  bounds: Bounds;
  entities: Entity[];
  /** Optional plain-DOM HUD (e.g. a score line) rendered above the canvas. No Three needed. */
  hud?: ReactNode;
  /** Escape hatch for custom R3F scene content; the POC games don't use it. */
  children?: ReactNode;
}) {
  return (
    // Game-neutral wrapper — this facade is shared by every 2D game (not just the sidescroller).
    <div className="orthoWorld">
      {hud}
      <div className="orthoWorldCanvas">
        <Canvas orthographic>
          <FramingCamera bounds={bounds} />
          <ambientLight intensity={0.8} />
          <directionalLight position={[5, 10, 5]} intensity={0.6} />
          {entities.map((e) => (
            <mesh key={e.key} position={[e.x, e.y, 0]}>
              <boxGeometry args={[e.w, e.h, Math.min(e.w, e.h)]} />
              <meshStandardMaterial color={e.color} />
            </mesh>
          ))}
          {children}
        </Canvas>
      </div>
    </div>
  );
}
