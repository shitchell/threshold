import { describe, it, expect, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import { asSessionId, asPlaceId } from '@threshold/core';
import type { SessionId, ServerMsg } from '@threshold/core';
import { createServer, type RunningServer } from '../src/index';

let srv: RunningServer | undefined;

afterEach(async () => {
  await srv?.close();
  srv = undefined;
});

// Drive a full Trivia round over a real WebSocket and return the server-AUTHORITATIVE result.
// (Not a log line — the score the reducer actually computed.)
function playTrivia(port: number, sid: SessionId): Promise<{ phase: string; score: number }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${port}`);
    const timer = setTimeout(() => reject(new Error('playTrivia timed out')), 5000);
    ws.on('error', reject);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', sessionId: sid, username: 'A' })));
    ws.on('message', (data) => {
      const m = JSON.parse(String(data)) as ServerMsg;
      if (m.t === 'welcome') {
        ws.send(JSON.stringify({ t: 'enterPlace', placeId: asPlaceId('trivia') }));
      } else if (m.t === 'roomState') {
        const st = m.room.state as { phase: string; scores: Record<string, number> };
        if (st.phase === 'question') {
          ws.send(JSON.stringify({ t: 'action', verb: 'answer', payload: { option: 1 } }));
        } else if (st.phase === 'done') {
          clearTimeout(timer);
          ws.close();
          resolve({ phase: st.phase, score: st.scores[sid] ?? 0 });
        }
      } else if (m.t === 'error') {
        clearTimeout(timer);
        reject(new Error('server error: ' + m.message));
      }
    });
  });
}

describe('server (authority) integration', () => {
  it('plays a full Trivia round; the server computes the authoritative score', async () => {
    srv = await createServer(0);
    const result = await playTrivia(srv.port, asSessionId('int-a'));
    expect(result.phase).toBe('done');
    expect(result.score).toBe(3);
  });

  it('rejects a state-changing action from a non-participant (provenance guard)', async () => {
    srv = await createServer(0);
    const port = srv.port;

    const message = await new Promise<string>((resolve, reject) => {
      const ws = new WebSocket(`ws://localhost:${port}`);
      const timer = setTimeout(() => reject(new Error('provenance test timed out')), 3000);
      ws.on('error', reject);
      ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', sessionId: asSessionId('int-b'), username: 'B' })));
      ws.on('message', (data) => {
        const m = JSON.parse(String(data)) as ServerMsg;
        if (m.t === 'welcome') {
          // Never entered a room — this action must NOT be actioned.
          ws.send(JSON.stringify({ t: 'action', verb: 'answer', payload: { option: 1 } }));
        } else if (m.t === 'error') {
          clearTimeout(timer);
          ws.close();
          resolve(m.message);
        }
      });
    });

    expect(message).toMatch(/not in a room/);
  });

  it('drives the real-time tick loop: server broadcasts snapshots and moves a held player right', async () => {
    srv = await createServer(0);
    const port = srv.port;

    // Enter the sidescroller, hold "right", and collect authoritative snapshots as they arrive.
    // We assert the SERVER moved the player (x increased over time) — not a log, the broadcast x.
    const xs = await new Promise<number[]>((resolve, reject) => {
      const sid = asSessionId('int-tick');
      const ws = new WebSocket(`ws://localhost:${port}`);
      const timer = setTimeout(() => reject(new Error('tick test timed out')), 5000);
      const samples: number[] = [];
      ws.on('error', reject);
      ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', sessionId: sid, username: 'T' })));
      ws.on('message', (data) => {
        const m = JSON.parse(String(data)) as ServerMsg;
        if (m.t === 'welcome') {
          ws.send(JSON.stringify({ t: 'enterPlace', placeId: asPlaceId('sidescroller') }));
          ws.send(JSON.stringify({ t: 'action', verb: 'input', payload: { right: true } }));
        } else if (m.t === 'roomState') {
          const st = m.room.state as { players: Record<string, { x: number }> };
          const me = st.players[sid];
          if (me) samples.push(me.x);
          if (samples.length >= 6) {
            clearTimeout(timer);
            ws.close();
            resolve(samples);
          }
        } else if (m.t === 'error') {
          clearTimeout(timer);
          reject(new Error('server error: ' + m.message));
        }
      });
    });

    // Snapshots arrived from the tick loop (tier 2) and x strictly increased while "right" was held.
    expect(xs.length).toBeGreaterThanOrEqual(6);
    expect(xs[xs.length - 1]!).toBeGreaterThan(xs[0]!);
  });
});
