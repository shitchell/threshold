import type { ItemType } from './item';

// The shared item catalog — ONE canonical definition per ItemType (design §9a; DECISIONS D9:
// single source of truth, no per-game patches). Every Game interprets these abstract items via its
// own interpreters (D7), so the same item means different things in different Games.

export const COIN: ItemType = {
  id: 'coin',
  tags: ['currency', 'collectible'],
  affordances: [
    // Abstract + game-neutral: `use` confers `fortune`. Each Game maps `fortune` to its own effect
    // (Coin Dash → a speed boost; Trivia → an extra guess). The coin knows nothing about either.
    { verb: 'use', confers: { fortune: 1 } },
  ],
  representations: { emoji: '🪙', sprite2d: 'coin.png' },
};

export const CATALOG: Record<string, ItemType> = {
  [COIN.id]: COIN,
};

export const itemType = (id: string): ItemType | undefined => CATALOG[id];
