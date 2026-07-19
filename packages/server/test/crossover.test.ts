import { describe, it, expect, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import { asSessionId, asPlaceId, asInstanceId, makeItemHandle } from '@threshold/core';
import type { SessionId, ServerMsg, ItemType, InterpretCtx } from '@threshold/core';
import { createServer, type RunningServer } from '../src/index';
import { trivia } from '../src/games/trivia';
import { sidescroller } from '../src/games/sidescroller';

// Crossover proof (POC-CHARTER rows 9–11): the SAME `coin` ItemType, defined once, is interpreted
// by two dissimilar Games into two different effects; the backpack persists across a Place
// transition; use consumes the item; and a Game declines an item it doesn't understand. Every
// assertion is on server-AUTHORITATIVE state, not a log line.

let srv: RunningServer | undefined;
afterEach(async () => {
  await srv?.close();
  srv = undefined;
});

// A tiny awaitable WS client: `expect(pred)` resolves with the first message (queued or future)
// matching the predicate and removes it; `drain()` clears the queue (used to skip the sidescroller
// tick-loop flood between steps).
class TestClient {
  private ws: WebSocket;
  private queue: ServerMsg[] = [];
  private waiters: { match: (m: ServerMsg) => boolean; resolve: (m: ServerMsg) => void; timer: ReturnType<typeof setTimeout> }[] = [];
  constructor(port: number) {
    this.ws = new WebSocket(`ws://localhost:${port}`);
    this.ws.on('message', (d) => this.recv(JSON.parse(String(d)) as ServerMsg));
  }
  private recv(m: ServerMsg) {
    const i = this.waiters.findIndex((w) => w.match(m));
    if (i >= 0) {
      const w = this.waiters.splice(i, 1)[0]!;
      clearTimeout(w.timer);
      w.resolve(m);
      return;
    }
    this.queue.push(m);
  }
  opened(): Promise<void> {
    return new Promise((res, rej) => {
      this.ws.on('open', () => res());
      this.ws.on('error', rej);
    });
  }
  send(m: unknown) {
    this.ws.send(JSON.stringify(m));
  }
  drain() {
    this.queue = [];
  }
  expect(match: (m: ServerMsg) => boolean, ms = 4000): Promise<ServerMsg> {
    const i = this.queue.findIndex(match);
    if (i >= 0) return Promise.resolve(this.queue.splice(i, 1)[0]!);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('expect timeout')), ms);
      this.waiters.push({ match, resolve, timer });
    });
  }
  close() {
    this.ws.close();
  }
}

const isBackpack = (m: ServerMsg): m is Extract<ServerMsg, { t: 'backpack' }> => m.t === 'backpack';
const roomState = (m: ServerMsg) => (m.t === 'roomState' ? (m.room.state as Record<string, any>) : undefined);

describe('crossover — one item, two Games, two effects', () => {
  it('carries a coin across a Place transition and Trivia interprets it as +1 guess, consuming it', async () => {
    srv = await createServer(0);
    const c = new TestClient(srv.port);
    await c.opened();
    const sid: SessionId = asSessionId('cx-a');

    c.send({ t: 'hello', sessionId: sid, username: 'A' });
    const bp0 = (await c.expect(isBackpack)) as Extract<ServerMsg, { t: 'backpack' }>;
    expect(bp0.items).toHaveLength(1); // granted a starter coin
    const coinId = bp0.items[0]!.instanceId;

    // Enter Coin Dash, carry the coin (do NOT use it), then leave.
    c.send({ t: 'enterPlace', placeId: asPlaceId('sidescroller') });
    await c.expect((m) => m.t === 'roomState');
    c.send({ t: 'leaveRoom' });
    await c.expect((m) => m.t === 'leftRoom');
    c.drain(); // clear the sidescroller tick-loop flood

    // Enter Trivia — the coin must still be in the backpack (persisted across the transition).
    c.send({ t: 'enterPlace', placeId: asPlaceId('trivia') });
    await c.expect((m) => m.t === 'roomState');

    // Use the coin in Trivia → a Trivia-specific effect (a bonus guess).
    c.send({ t: 'useItem', instanceId: coinId });
    const room = await c.expect((m) => (roomState(m)?.bonusGuesses?.[sid] ?? 0) > 0);
    expect(roomState(room)!.bonusGuesses[sid]).toBe(1);

    // The coin was consumed on use.
    const bp1 = (await c.expect(isBackpack)) as Extract<ServerMsg, { t: 'backpack' }>;
    expect(bp1.items).toHaveLength(0);

    // Using it again fails — it's gone.
    c.send({ t: 'useItem', instanceId: coinId });
    const err = await c.expect((m) => m.t === 'error');
    expect((err as Extract<ServerMsg, { t: 'error' }>).message).toMatch(/no such item/);
    c.close();
  });

  it('interprets the SAME coin ItemType as a speed boost in Coin Dash (different effect)', async () => {
    srv = await createServer(0);
    const c = new TestClient(srv.port);
    await c.opened();
    const sid: SessionId = asSessionId('cx-b');

    c.send({ t: 'hello', sessionId: sid, username: 'B' });
    const bp0 = (await c.expect(isBackpack)) as Extract<ServerMsg, { t: 'backpack' }>;
    const coinId = bp0.items[0]!.instanceId;

    c.send({ t: 'enterPlace', placeId: asPlaceId('sidescroller') });
    await c.expect((m) => m.t === 'roomState');
    c.send({ t: 'useItem', instanceId: coinId });

    // Same coin, but here it becomes a boost on the player's authoritative state.
    const room = await c.expect((m) => (roomState(m)?.players?.[sid]?.boostTicks ?? 0) > 0);
    expect(roomState(room)!.players[sid].boostTicks).toBeGreaterThan(0);
    c.close();
  });

  it('a Game DECLINES an item it does not understand (tolerant-reader degradation)', () => {
    // A pebble with no `use` affordance → both interpreters must return [] (inert, not a crash).
    const pebble: ItemType = { id: 'pebble', tags: ['junk'], affordances: [], representations: {} };
    const handle = makeItemHandle(pebble, { instanceId: asInstanceId('x'), typeId: 'pebble', state: {} });
    const ctx: InterpretCtx = { item: handle, actor: 'a', participants: ['a'], matchState: {} };
    expect(trivia.interpretItem!(ctx)).toEqual([]);
    expect(sidescroller.interpretItem!(ctx)).toEqual([]);
  });
});
