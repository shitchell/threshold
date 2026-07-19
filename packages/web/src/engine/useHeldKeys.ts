import { useEffect, useRef } from 'react';

// Engine facade — shared input handling (design §17). Games reuse this instead of re-writing
// keydown/keyup wiring. Returns held-button state that changes only on a real transition, and
// invokes `onChange` with the new state on each change (the client forwards it to the server;
// the server is authoritative — netcode tier 2, no local prediction).
export interface Held {
  left: boolean;
  right: boolean;
  jump: boolean;
}

const NO_INPUT: Held = { left: false, right: false, jump: false };

const KEY_MAP: Record<string, keyof Held> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
};

// Wires window keydown/keyup for Arrows/WASD + Space and calls `onChange` on each transition.
// `onChange` is read through a ref so callers may pass an inline closure without re-subscribing.
export function useHeldKeys(onChange: (held: Held) => void): void {
  const heldRef = useRef<Held>({ ...NO_INPUT });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const set = (code: string, down: boolean) => {
      const key = KEY_MAP[code];
      if (!key) return;
      if (heldRef.current[key] === down) return; // only emit on an actual change
      heldRef.current = { ...heldRef.current, [key]: down };
      onChangeRef.current(heldRef.current);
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
}
