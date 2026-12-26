// Sidescroller — personalized: plain plus five changes.
// IMAGINED API: everything imported from "threshold" does not exist yet.
import { damage, use } from "threshold";
import plain from "./plain";

// `.with` deep-merges: objects merge key by key; anything else (numbers, strings, lists,
// functions) replaces what was there.
export default plain.with({
  // 1. 8-bit look: art, sounds and effects come from the 8-bit pack, falling back to default.
  look: "8-bit",

  // 2. Health as 3 hearts: the ceiling, and how the HUD draws it.
  vitality: { metric: "health", ceiling: 3 },
  hud: { health: "hearts" },

  // 3. Custom jump sound, picked by name from the shared sound library.
  cues: { jump: "boing" },

  // 5a. Opt in to poison. Here it ends when you are eliminated.
  conditions: { poisoned: { endsOn: "eliminated" } },

  world: {
    // 4. Double jump.
    avatar: { airJumps: 1 },
    // 5b. One poison mushroom on the floor, at column 12, row 4 of the plain map.
    things: [{ item: "poison-mushroom", at: [12, 4] }],
  },

  on: {
    touch: {
      // Restated only because the ceiling changed: damage is counted in this game's units.
      spikes: ({ who }) => [damage(who, 1)],
      // 5c. Touching the mushroom eats it. The item says `consume` confers `poisoned`; this
      // game opted in above, so that is what happens.
      "poison-mushroom": ({ who, it }) => [use(who, it, "consume")],
    },
  },
});
