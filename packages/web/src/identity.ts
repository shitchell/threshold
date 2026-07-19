import { asSessionId } from '@threshold/core';
import type { SessionId } from '@threshold/core';

// Immutable sessionId (design §5): minted once, never mutated; guest by default.
export function getSessionId(): SessionId {
  const KEY = 'threshold.sessionId';
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return asSessionId(id);
}

export function getUsername(): string {
  return localStorage.getItem('threshold.username') ?? '';
}

export function setUsername(name: string): void {
  localStorage.setItem('threshold.username', name);
}
