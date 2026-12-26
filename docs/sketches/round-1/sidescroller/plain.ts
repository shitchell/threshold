// Sidescroller — plain: every default accepted.
// IMAGINED API: everything imported from "threshold" does not exist yet.
import { defineGame, standard, everyoneAt, place, give, damage, heal, strike, eliminate, set } from "threshold";

export default defineGame({
  name: "Sidescroller",
  players: [2, 4],

  // A built-in world kind: gravity, solid pieces, one run-and-jump avatar per traveler, a flat
  // camera on your own avatar, joystick + jump button (or keys). It is ticked, and each tick it
  // raises `touch`, `bonk` (head hits something above) and `fall` (left the map) actions.
  world: {
    kind: "side-view",
    map: [
      "........................................",
      "...............oo.......................",
      "..............BBBB..............o.......",
      "......o.................o......###......",
      "S....###...........F..^^...o..........E.",
      "########..##################...#########",
    ],
    // Characters not listed are empty space.
    legend: {
      "#": "floor",
      "B": { piece: "block", of: "brick" },
      "^": "spikes",
      "o": { item: "coin" },
      "S": { zone: "spawn" },
      "F": { piece: "flag", zone: "checkpoint" },
      "E": { piece: "door", zone: "exit" },
    },
  },

  // One checkpoint for the whole team: the last flag anyone touched.
  state: { checkpoint: "spawn" },

  // The six core things.
  vitality: "health",
  enter: ({ who, state }) => [place(who, state.checkpoint)],
  exit: standard,
  acquire: standard,
  eliminated: ({ who, state }) => [heal(who, "full"), place(who, state.checkpoint)],
  resolve: { when: everyoneAt("exit"), outcome: { winners: "everyone" } },

  // What the simulation's contacts mean in this game.
  on: {
    touch: {
      // Two players on one coin in the same tick: the simulation raises two `touch` actions and
      // the server applies them one after the other (earliest contact first; an exact tie goes
      // to the Room's seeded coin-flip). The first `give` moves the one coin. The second finds
      // it gone and ends "not applicable". Nothing to write here.
      coin: ({ who, it }) => [give(who, it)],
      spikes: ({ who }) => [damage(who, 34)],
      checkpoint: ({ it }) => [set({ checkpoint: it.id })],
    },
    // Strike whatever you bonk; the material decides. Brick breaks, a stone floor does not.
    bonk: { block: ({ it }) => [strike(it)] },
    fall: ({ who }) => [eliminate(who)],
  },
});
