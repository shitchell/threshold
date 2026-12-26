// personalized.ts — the same hub plus: a holiday theme, a flat grid of placards on phones,
// and a welcome for first-time travelers. Only the differences from plain.ts are stated.
// Everything imported from "threshold" is IMAGINED framework API. Nothing here runs.
import { extend, hall, grid, piece, remix, flag, tell, type Theme } from "threshold";
import hub, { doorFor } from "./plain";

// One bundle for the whole look. Anything it does not name falls back to the default.
const holiday: Theme = {
  look: "holiday",                                     // art and audio from assets/holiday/, else the default look
  materials: {
    stone: remix("stone", { looks: "snow" }),          // looks like snow, still reacts like stone
    wood: remix("wood", { looks: "candy-cane" }),
  },
  cues: { travel: "sleigh-bells" },                    // replaces the default sound of stepping through a door
  hud: { accent: "#b3202a" },
};

// A flag this Game keeps on each traveler across visits.
const welcomed = flag("hub:welcomed", { scope: "game" });

export default extend(hub, {
  theme: holiday,
  metrics: [welcomed],

  // Same doors, plus a tree and snowfall.
  scene: (_s, { realm }) => hall(realm.games.map(doorFor), { centerpiece: piece("pine-tree"), weather: "snow" }),

  // On a phone the same door pieces are laid out as a flat grid of cards. Tapping a card is `use`.
  views: { phone: (_s, { realm }) => grid(realm.games.map(doorFor)) },

  core: {
    enter: ({ who }, _s, { read }) =>
      read(who, welcomed)
        ? []
        : [tell(who, "Welcome, traveler. Every door is a game. Walk up to one to see what waits inside."), welcomed.set(who, true)],
  },
});
