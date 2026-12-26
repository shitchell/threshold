// plain.ts — the hub, every default accepted.
// Everything imported from "threshold" is IMAGINED framework API. Nothing here runs.
import {
  defineGame, standard, notApplicable,                 // the game shell and the two "nothing special" core answers
  hall, door,                                          // scene pieces
  defaultHud, notice, panel,                           // HUD modules
  ask, tell, travel, move, change,                     // effects (plain data)
  nearbyTraveler, ownItem,                             // kinds of action argument
  type InstalledGame, type ItemId, type TravelerId, type World,
} from "threshold";

// The only state the hall owns: who is trading with whom.
// A trade is two Sides that point at each other.
type Side = { with: TravelerId; offer: ItemId[]; confirmed: boolean };
type Hall = { trading: Record<TravelerId, Side> };

const trading = (s: Hall, who: TravelerId) => who in s.trading;

// One door per installed Game, drawn from what the server knows about it.
// A Game that failed to load gets a dead door: sealed, no `use`, the reason on its placard.
export const doorFor = (g: InstalledGame) =>
  g.failed
    ? door({ id: g.id, sealed: true, placard: [g.name, `Failed to load: ${g.failed}`] })
    : door({ id: g.id, art: g.art, placard: g.summary, use: "approach" });

const stop = (s: Hall, who: TravelerId) =>
  change(s, (d) => {
    const mine = d.trading[who];
    if (mine) { delete d.trading[mine.with]; delete d.trading[who]; }
  });

const reoffer = (s: Hall, who: TravelerId, edit: (offer: ItemId[]) => ItemId[]) =>
  change(s, (d) => {
    const mine = d.trading[who];
    mine.offer = edit(mine.offer);
    mine.confirmed = d.trading[mine.with].confirmed = false;   // any change un-confirms both sides
  });

// What each trader sees. Returns nothing for everyone else, so the panel is hidden.
const tradePanel = (s: Hall, who: TravelerId, { name }: World) => {
  const mine = s.trading[who];
  if (!mine) return;
  const row = (label: string, side: Side) => ({ label, items: side.offer, note: side.confirmed ? "confirmed" : "" });
  return { title: `Trade with ${name(mine.with)}`, rows: [row("You give", mine), row("You get", s.trading[mine.with])] };
};

export default defineGame<Hall>({
  name: "The Hall",
  listed: false,                                       // the hall has no door of its own
  needs: ["realm.games", "travel", "server.load"],     // powers the Realm owner grants; most Games ask for none
  timing: "ticked",                                    // people walk around

  // The six things every Game must answer.
  core: {
    enter: standard,                                   // appear at the hall's entrance
    exit: ({ who }, s) => [stop(s, who)],              // walking through a door ends your trade
    eliminated: notApplicable,                         // nobody is ever out of the hall
    resolve: notApplicable,                            // the hall never ends
    acquire: standard,                                 // traded items land in the first container with room
    vitality: notApplicable,                           // health is carried through, never changed
  },

  state: { trading: {} },
  scene: (_s, { realm }) => hall(realm.games.map(doorFor)),
  hud: [...defaultHud, notice({ lines: "server.warnings", opens: "server.status" }), panel(tradePanel)],

  actions: {
    // Raised by a door's `use`. Asks first, always; the warnings come from the destination's own triggers.
    approach: {
      do: ({ who, piece }, _s, { realm }) => {
        const entry = realm.preview(piece, who);       // join / create / spectate / refused, plus warnings
        return entry.mode === "refused"
          ? [tell(who, entry.says)]
          : [ask(who, { say: [entry.says, ...entry.warnings], yes: [travel(who, piece)] })];
      },
    },

    trade: {
      args: { with: nearbyTraveler },
      do: ({ who, with: other }, s) =>
        trading(s, who) || trading(s, other)
          ? [tell(who, "One of you is already trading.")]
          : [change(s, (d) => {
              d.trading[who] = { with: other, offer: [], confirmed: false };
              d.trading[other] = { with: who, offer: [], confirmed: false };
            })],
    },
    offer: {
      args: { item: ownItem },
      when: trading,
      do: ({ who, item }, s) => [reoffer(s, who, (o) => (o.includes(item) ? o : [...o, item]))],
    },
    withdraw: {
      args: { item: ownItem },
      when: trading,
      do: ({ who, item }, s) => [reoffer(s, who, (o) => o.filter((i) => i !== item))],
    },
    confirm: {
      when: trading,
      do: ({ who }, s, { near }) => {
        const mine = s.trading[who], theirs = s.trading[mine.with];
        if (!near(who, mine.with)) return [tell(who, "Stand together to trade.")];
        if (!theirs.confirmed) return [change(s, (d) => { d.trading[who].confirmed = true; })];
        // Both confirmed: one effect list, applied all-or-nothing. A full backpack fails a `move`,
        // which undoes every move and the `stop`, so the trade stays open and nothing changed hands.
        return [
          ...mine.offer.map((i) => move(i, who, mine.with)),
          ...theirs.offer.map((i) => move(i, mine.with, who)),
          stop(s, who),
        ];
      },
    },
    cancel: { when: trading, do: ({ who }, s) => [stop(s, who)] },
  },
});
