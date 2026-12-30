import { describe, expect, it } from 'vitest';
import { connect } from '../../shared/client';
import { world } from '../../../tests/support/in-process';

/**
 * A surface that is not text says hello in process — the text client makes none — and its traveler enters `kept`.
 * How she stands is what `threshold inspect traveler` prints last on its first line.
 */
async function browser(settings: Record<string, unknown> = {}) {
  const { threshold, connect: open, clock } = world({ games: ['hub'], fixtures: ['kept'], settings });
  const bea = await connect(open(), { name: 'bea', surface: { kind: 'browser', role: 'primary' } });
  await bea.request((seq) => ({ type: 'enter', seq, to: 'kept', as: 'play' }));
  const standing = async () => (await threshold('inspect', 'traveler', 'bea')).lines[0]?.split(' · ').at(-1);
  return { threshold, open, clock, bea, standing };
}

describe('grace: how long a place is held after a surface that is not text', () => {
  it('while her surface is connected nothing runs out; once it has gone she plays for 30s more, and is away then — not held for the text lease of 120s', async () => {
    const { clock, bea, standing } = await browser();
    clock.advance(600_000);
    expect(await standing()).toBe('playing');
    bea.close();
    expect(await standing()).toBe('playing');
    clock.advance(29_999);
    expect(await standing()).toBe('playing');
    clock.advance(1);
    expect(await standing()).toBe('away');
  });

  it('the setting grace says how long, and the text lease adds nothing to it', async () => {
    const { clock, bea, standing } = await browser({ grace: '5s', textLease: '40s' });
    bea.close();
    expect(await standing()).toBe('playing');
    clock.advance(4_999);
    expect(await standing()).toBe('playing');
    clock.advance(1);
    expect(await standing()).toBe('away');
  });

  it('a surface of hers that connects inside grace ends the hold: she plays on, however long it then stays', async () => {
    const { open, clock, bea, standing } = await browser();
    bea.close();
    expect(await standing()).toBe('playing');
    clock.advance(20_000);
    const again = await connect(open(), { session: bea.welcome.session, surface: { kind: 'browser', role: 'primary' } });
    clock.advance(600_000);
    expect(await standing()).toBe('playing');
    again.close();
    expect(await standing()).toBe('playing');
    clock.advance(30_000);
    expect(await standing()).toBe('away');
  });

  it('after a text surface the place is held for the lease alone: grace neither shortens it nor is added to it', async () => {
    const { threshold, clock } = world({ games: ['hub'], fixtures: ['kept'], settings: { grace: '5s', textLease: '40s' } });
    const standing = async () => (await threshold('inspect', 'traveler', 'ada')).lines[0]?.split(' · ').at(-1);
    await threshold('do', '--as', 'ada', 'enter kept');
    clock.advance(39_999);
    expect(await standing()).toBe('playing');
    clock.advance(1);
    expect(await standing()).toBe('away');
  });
});
