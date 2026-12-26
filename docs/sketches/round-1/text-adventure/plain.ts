// Troll Bridge — plain version: every default accepted.
// IMAGINED API: everything imported from 'threshold' is invented; nothing here runs.
import { game, text, heal, fx } from 'threshold'

// One blow at the troll. While it still stands, it hits back.
// An effect that names no traveler applies to whoever acted.
const strike = (s: { troll: number }, damage: number) =>
  s.troll > damage
    ? [fx.set({ troll: s.troll - damage }), fx.hurt(15), fx.say('The troll staggers, then swings its club at {you}.')]
    : [fx.remove('troll'), fx.put('key', 'bridge'), fx.say('The troll topples into the gorge. Its key rings on the stones.')]

export default game({
  name: 'Troll Bridge',

  // Rule 3: the six things every Game must address. All six are stock answers.
  core: {
    enter: 'anytime', // arrive at the world's start place, alone or beside others
    exit: 'anytime', // walk out whenever, keeping every real item you carry
    eliminate: 'leave', // fall here and you are carried back to the hub
    resolve: 'shared', // one outcome for everyone in the Room
    acquire: 'inventory', // what you take goes into your real inventory
    vitality: 'health', // health matters here, on its stored 0–100 scale
  },

  // Health reaching zero. Data, so the door can warn a weak traveler before they enter.
  triggers: [{ metric: 'health', atMost: 0, raise: 'eliminate' }],

  // This Game's private Room state.
  state: { troll: 60 },

  // A world of pure text. look / go / examine / take / drop / inventory come from this data.
  world: text({
    start: 'clearing',
    places: {
      clearing: { look: 'A mossy clearing ringed by birch. A path runs north to a stone bridge; an overgrown track leads east.', exits: { north: 'bridge', east: 'gate' } },
      bridge: { look: 'A narrow stone bridge over a gorge. The wind smells of wet rock.', exits: { south: 'clearing' } },
      gate: { look: 'The track ends at a cliff. Set into the rock is a door.', exits: { west: 'clearing' } },
    },
    things: {
      lantern: { at: 'clearing', item: 'lantern' }, // a real shared item: taking it moves it into the real inventory, and it leaves with the traveler
      troll: { at: 'bridge', look: 'Big as a haystack, and in no hurry. An iron key hangs on a cord round its neck.' },
      key: { look: 'Heavy black iron, still warm.', take: true }, // nowhere until the troll falls; not a shared item, so it never leaves this Room
      door: { at: 'gate', look: 'Oak, bound in iron, and locked.' },
    },
  }),

  // This Game's own verbs. `target` must be in the same place; `holding` must be carried.
  actions: {
    attack: { target: 'troll', run: (s) => strike(s, 10) },
    unlock: { target: 'door', holding: 'key', run: () => [fx.say('The lock turns. Daylight.'), fx.resolve('won')] },
  },

  // How this Game reads item affordances, keyed by what they confer (not by verb, not by item).
  uses: {
    vitality: heal, // a carried apple (consume → vitality +20) restores 20 health and is used up
    damage: { target: 'troll', run: (s, a) => strike(s, a.amount) }, // SUPPORTED PATH: a carried pistol (shoot → damage 30) works without being named
  },
})
