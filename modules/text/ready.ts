import type { Serving } from '../server';

/** What each store means for whoever starts the server. */
const stores: Record<string, string> = { memory: 'a restart forgets everything' };

/**
 * What a server says it was started with, once it is ready: it ends the line `serve` prints, after the address and
 * the pid, and it is what a scenario's `restart` is shown.
 */
export function ready({ seed, clock, store, games, refused }: Pick<Serving, 'seed' | 'clock' | 'store' | 'games' | 'refused'>): string {
  return `seed ${seed} · clock ${clock} · store ${store} (${stores[store]}) · ${games} games, ${refused} refused`;
}
