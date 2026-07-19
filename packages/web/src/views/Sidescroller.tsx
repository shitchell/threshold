import { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera } from '@react-three/drei';
import type { SessionId } from '@threshold/core';

// The client narrows the opaque RoomState by placeId (design §9c). This mirrors the server's
// sidescroller `view()` projection — a Game-private shape used with full types on both ends.
interface PlayerView {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coins: number;
}

export interface SidescrollerView {
  players: Record<string, PlayerView>;
  coin: { x: number; y: number; taken: boolean };
  world: { minX: number; maxX: number; groundY: number };
}

// Held-button state, sent to the server on any change. The server is authoritative; this client
// only renders the snapshot and forwards input (netcode tier 2 — no local prediction).
interface Held {
  left: boolean;
  right: boolean;
  jump: boolean;
}

const KEY_MAP: Record<string, keyof Held> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
};

// 2D = an orthographic Three camera over the scene (design §8). We render ALL players from the
// authoritative snapshot: per-player-view means every client renders the same shared world.
export function Sidescroller({
  view,
  me,
  onInput,
}: {
  view: SidescrollerView;
  me: SessionId;
  onInput: (held: Held) => void;
}) {
  const heldRef = useRef<Held>({ left: false, right: false, jump: false });
  const onInputRef = useRef(onInput);
  onInputRef.current = onInput;

  useEffect(() => {
    const set = (code: string, down: boolean) => {
      const key = KEY_MAP[code];
      if (!key) return;
      if (heldRef.current[key] === down) return; // only emit on an actual change
      heldRef.current = { ...heldRef.current, [key]: down };
      onInputRef.current(heldRef.current);
    };
    const kd = (e: KeyboardEvent) => {
      if (e.code in KEY_MAP) e.preventDefault();
      set(e.code, true);
    };
    const ku = (e: KeyboardEvent) => set(e.code, false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => {
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
    };
  }, []);

  const players = Object.entries(view.players);
  const myCoins = view.players[me]?.coins ?? 0;

  return (
    <div className="sidescroller">
      <p className="muted">
        Arrows / WASD to move · Space / ↑ to jump · your coins: {myCoins}
        {view.coin.taken && ' · coin gone!'}
      </p>
      <div className="sidescrollerCanvas">
        <Canvas orthographic>
          <OrthographicCamera makeDefault position={[0, 4, 10]} zoom={22} />
          <ambientLight intensity={0.8} />
          <directionalLight position={[5, 10, 5]} intensity={0.6} />

          {/* Ground plane: a wide, thin box centered just below y=groundY. */}
          <mesh position={[0, view.world.groundY - 0.5, 0]}>
            <boxGeometry args={[view.world.maxX - view.world.minX + 4, 1, 2]} />
            <meshStandardMaterial color="#3a4a5a" />
          </mesh>

          {/* The collectible coin (hidden once taken). */}
          {!view.coin.taken && (
            <mesh position={[view.coin.x, view.coin.y, 0]}>
              <boxGeometry args={[0.7, 0.7, 0.7]} />
              <meshStandardMaterial color="#ffcf3f" emissive="#8a6a00" />
            </mesh>
          )}

          {/* Every player as a box; "me" is highlighted. */}
          {players.map(([sid, p]) => (
            <mesh key={sid} position={[p.x, p.y, 0]}>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial color={sid === me ? '#4fd1c5' : '#e07a5f'} />
            </mesh>
          ))}
        </Canvas>
      </div>
    </div>
  );
}
