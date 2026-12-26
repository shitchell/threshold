# Wishlist — Family Trivia

Everything below is imagined. "Implicit" means the game wrote nothing and relied on it existing.

## Written by the game

| Name | Kind | One-line contract | Plain | Personalized |
|---|---|---|---|---|
| `game(def)` | function | Takes one object (manifest + rules + scene) and returns a loadable Game; refuses to load if any of the six core keys is missing. | yes | yes (via plain) |
| `name` | data key | Door label in the hub and Room title. | yes | inherited |
| `surfaces: sharedScreen()` | data key + function | Scene and public HUD go to the shared primary screen; each player's pick buttons, inventory, own metrics and addressed cues go to their own surface. A player with one surface gets both on it. Tells the hub "bring a phone". | yes | inherited |
| `enter: lobby({ min })` | core key + function | Travelers gather in a framework-drawn lobby; play starts when the host starts and `min` is met; later arrivals spectate. | yes | inherited |
| `exit: leave` | core key + constant | A traveler who leaves is removed from play; their score so far stays in the outcome, marked "left". | yes | inherited |
| `eliminate` | core key | What elimination means here, or `na`. | yes (`na`) | yes (`spectate`) |
| `acquire: na` | core key | No items are handed out here. | yes | inherited |
| `vitality` | core key | `na`, or `{ ceiling }` — the game's own scale for the shared `health` metric (0–100 translated automatically). | yes (`na`) | yes (`{ ceiling: 3 }`) |
| `resolve: byScore` | core key + constant | When the last round ends the Room resolves; outcome = travelers ranked by the built-in `score`; the framework draws the ranking screen. | yes | inherited |
| `na` | constant | "Not applicable"; effects aimed at an `na` thing end as *not applicable*. | yes | inherited |
| `metrics: { name: type }` | data key | Declares the game's own per-traveler metrics, Room-scoped and namespaced by the game automatically; visible to their owner only unless put on the shared HUD. | yes | inherited |
| `budget({ start, renew })` | metric type | A non-negative count. Ops: `spend` (fails if empty), `grant`, `clear`. `renew: 'round'` resets it to `start` each round. | yes | inherited |
| `flag({ renew })` | metric type | A boolean. Op: `set`. `renew: 'round'` clears it each round. | yes | inherited |
| `rounds: { count, scene, phases }` | data key | A standard round manager (sibling of the turn manager): runs `count` rounds, each through the listed phases in order, then resolves. Supplies `round` and `phase` to everything. | yes | extended |
| `scene: (ctx) => pieces[]` | data key (function) | Pure description of the world for this round and phase. Pieces are made fresh each round and keep physical condition (shattered) within it. A plain list is laid out in a row facing the camera. | yes | inherited |
| `phases.<name>.lasts` | data key | Seconds until the phase ends by itself. | yes | inherited |
| `phases.<name>.until` | data key | A data predicate checked after every applied action; when true the phase ends early. | yes | inherited |
| `everyone(metric, value)` | function (data predicate) | True when every traveler still in play has that metric at that value. Re-checked when someone leaves or is eliminated. | yes | inherited |
| `phases.<name>.on.<action>` | data key (function) | Pure handler `(ctx, payload) => Effect[]`. Exists only in that phase; elsewhere the action gets the default refusal. | yes | extended |
| `phases.<name>.interpret.<conferral>` | data key (function) | What an item affordance conferring that thing means here, in that phase. Unlisted conferrals do nothing and refuse. | yes | inherited |
| handler `ctx` | type | `{ me, round, phase }`: `me` = the acting traveler with own metrics readable as fields (`me.solved`); `round` = 0-based index; `phase` = `{ name, left }` where `left` is seconds remaining at the action's timestamp. | yes | yes |
| `sign(text)` | world piece | A piece that shows text. | yes | inherited |
| `card({ text, material, pick, glow })` | world piece | A physical card. `material` names a library material and inherits its look and reactions. | yes | restyled |
| `pick: [action, payload]` | piece prop | Picking the piece raises that action. On a shared screen each pickable piece becomes a button on every player's own surface, labelled with the piece's text; in the text client it becomes a command. | yes | inherited |
| `glow` | piece prop | Highlights the piece. | yes | inherited |
| `spend(who, metric)` | effect | Take 1 from a budget; *failed* when empty, undoing the action and printing a generated refusal. | yes | inherited |
| `grant(who, metric)` | effect | Add 1 to a budget. | yes | inherited |
| `clear(who, metric)` | effect | Set a budget to 0. | yes | inherited |
| `set(who, flag)` | effect | Raise a flag. | yes | inherited |
| `award(who, points)` | effect | Add to the built-in public Room-scoped `score`. | yes | inherited |
| `cue(name, who)` | effect | Play a named cue (sound + visual + one text line) on that traveler's surfaces only. Never changes state. | yes | inherited |
| `raise(action, who)` | effect | Queue a follow-on action, run after this one is applied. Actions not bound to a control or pick can only be raised this way, never by a client. | yes | inherited |
| `refuse(message?)` | handler result | "No": nothing changes, the item is not used up, the player gets the message (default: "can't use that here"). | yes | inherited |
| `extend(base, overrides)` | function | Deep-merges overrides over a Game definition; a plain value replaces, `also(...)` appends. | no | yes |
| `also(handler)` | function | In `extend`, keep the base handler and append this handler's effects to it. | no | yes |
| `spectate` | constant (eliminate policy) | Eliminated travelers lose their controls, keep watching, keep their score in the ranking, and stop counting for `everyone(...)`. | no | yes |
| `hurt(who, amount)` | effect | Lower `health` by an amount in the game's own scale; *not applicable* where vitality is `na`. | no | yes |
| `hud: { health: 'hearts' }` | data key | Restyle a shared HUD module; here the health module draws whole hearts against the game's ceiling. | no | yes |
| `look: { card: {...} }` | data key | Per-piece-kind look overrides, including a re-mix of a material's appearance that leaves its reactions alone. | no | yes |
| `cues: { wrong: { sound } }` | data key | Replace part of a shared cue for this game only. | no | yes |
| `refuse: { <tag>: message }` | data key | Refuse every use of items carrying that tag, with this message, before any world reaction. | no | yes |

## Relied on without writing anything (implicit)

| Name | Kind | One-line contract | Plain | Personalized |
|---|---|---|---|---|
| Lobby screen | component | Lists who has joined, shows a join code/QR for phones, lets the host start. | yes | yes |
| Ranking screen | component | Draws the outcome when the Room resolves. | yes | yes |
| Scoreboard module | HUD component | Shows the built-in `score` for every player on the shared screen; on by default when a game awards score. | yes | yes |
| Round/timer module | HUD component | Shows "round 2 of 5" and the phase countdown; on by default when `rounds` is used. | yes | yes |
| Inventory module | HUD component | Shows the traveler's inventory on their own surface with a "use" button per affordance and a target picker listing scene pieces and travelers. | yes | yes |
| Own-metrics module | HUD component | Shows a traveler their own game metrics (`guesses 1`) on their own surface. | yes | yes |
| Health module | HUD component | On by default once vitality is applicable; one per player on the shared screen. | no | yes |
| `score` | built-in metric | Public, Room-scoped integer; feeds `byScore`. | yes | yes |
| `health` | built-in metric | The one real 0–100 value; shown in the game's ceiling. | no | yes |
| `health reaches 0 -> eliminate` | default trigger (data) | Active whenever vitality is applicable; lets the door warn a traveler arriving at 0 health. | no | yes |
| Shared cues `right`, `wrong` | cue library | Generic correct/incorrect feedback with a default sound, flash and text line. | yes | `wrong` replaced |
| Shared cues `shot`, `break` | cue library | Played by the framework when an item is fired and when a material breaks. | yes | no (refused) |
| `glass` | material | Transparent look; shatters when it takes enough damage. | yes | re-mixed |
| Affordance dispatch | framework behaviour | Using an item's affordance looks up `interpret.<conferral>` in the current phase; on success an item whose verb is `consume` is destroyed. | yes | yes |
| Material reaction to damage | framework behaviour | Damage aimed at a piece is applied to its material even if the game interprets nothing (expected reading; see NOTES d). | yes | no (refused) |
| Default refusal text | framework behaviour | "You can't use that here" / "No guesses left", generated from item and metric names. | yes | yes |
| Disconnect policy | default | A dropped phone keeps its seat for a while and can rejoin. | yes | yes |
| Door generation | framework behaviour | Hub door drawn from `name`, `surfaces`, `enter` and the triggers. | yes | yes |
| `cues/<name>.ogg`, `sounds/<name>.ogg` | folder convention | A file in the game folder overrides a shared cue or supplies a named sound. | no | yes (`sad-trombone`) |
| Text client | component | Prints scene, HUD, cues and a command list generated from the declarations above. | yes | yes |
