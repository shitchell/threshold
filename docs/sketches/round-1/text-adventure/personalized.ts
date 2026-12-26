// Troll Bridge — personalized version.
// Lines marked [P] differ from plain.ts; every unmarked line is identical to it.
// IMAGINED API: everything imported from 'threshold' is invented; nothing here runs.
import { game, text, heal, once, fx } from 'threshold' // [P] adds `once`

// [P] the club now costs one wound (a Game-ceiling unit), not 15 stored points
const strike = (s: { troll: number }, damage: number) =>
  s.troll > damage
    ? [fx.set({ troll: s.troll - damage }), fx.hurt(1), fx.say('The troll staggers, then swings its club at {you}.')]
    : [fx.remove('troll'), fx.put('key', 'bridge'), fx.say('The troll topples into the gorge. Its key rings on the stones.')]

export default game({
  name: 'Troll Bridge',

  core: {
    enter: 'anytime',
    exit: 'anytime',
    eliminate: 'leave',
    resolve: 'shared',
    acquire: 'inventory',
    vitality: { metric: 'health', ceiling: 5 }, // [P] five steps instead of 100; the stored value translates
  },

  triggers: [{ metric: 'health', atMost: 0, raise: 'eliminate' }],

  // [P] health shown as wounds taken ("Wounds 2 of 5") instead of health left
  hud: { health: { label: 'Wounds', count: 'lost' } },

  // [P] opt in: here a poisoned traveler really is poisoned
  conditions: ['poisoned'],

  // [P] progress saved between visits: the Room outlives its travelers until the door is opened
  room: { keep: 'until-resolved' },

  // [P] REFUSED PATH: opt out of one verb. `uses.damage` below still accepts a sword or a rock.
  refuse: {
    shoot: 'You level it and squeeze. A click, a sigh of damp powder. Thunder-craft does not carry on Troll Bridge.',
  },

  // [P] themed wording for the framework's stock refusals
  messages: {
    cantUse: 'You turn it over in your hands. Whatever it does elsewhere, it does nothing here.',
    noExit: 'Brambles and sheer rock. No way through.',
    notHere: 'The gorge wind brings no sign of any such thing.',
  },

  state: { troll: 60 },

  world: text({
    start: 'clearing',
    places: {
      clearing: { look: 'A mossy clearing ringed by birch. A path runs north to a stone bridge; an overgrown track leads east.', exits: { north: 'bridge', east: 'gate' } },
      bridge: { look: 'A narrow stone bridge over a gorge. The wind smells of wet rock.', exits: { south: 'clearing' } },
      // [P] the poison dart trap: fires for the first traveler to reach the door, once per Room
      gate: { look: 'The track ends at a cliff. Set into the rock is a door.', exits: { west: 'clearing' }, enter: once([fx.afflict('poisoned'), fx.say('A dart hisses out of the lintel and bites {you} in the neck.')]) },
    },
    things: {
      lantern: { at: 'clearing', item: 'lantern' },
      troll: { at: 'bridge', look: 'Big as a haystack, and in no hurry. An iron key hangs on a cord round its neck.' },
      key: { look: 'Heavy black iron, still warm.', take: true },
      door: { at: 'gate', look: 'Oak, bound in iron, and locked.' },
    },
  }),

  actions: {
    attack: { target: 'troll', run: (s) => strike(s, 10) },
    unlock: { target: 'door', holding: 'key', run: () => [fx.say('The lock turns. Daylight.'), fx.resolve('won')] },
  },

  uses: {
    vitality: heal, // unchanged: the apple's +20 now reads as one wound healed, with no edit here
    damage: { target: 'troll', run: (s, a) => strike(s, a.amount) },
  },
})
