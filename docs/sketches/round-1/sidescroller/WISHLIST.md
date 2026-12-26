# Sidescroller — wishlist

Every framework thing the two files lean on. All of it is imagined.

"via plain" means personalized does not mention it but inherits it through `plain.with(...)`.

## Things I wrote

| Name | Kind | One-line contract | Plain? | Personalized? |
|---|---|---|---|---|
| `defineGame(def)` | function | Takes one plain object describing the game; returns a Game the server can load. Its type makes the six core keys required, so leaving one out is a compile error. | yes | via plain |
| `Game.with(patch)` | method | Returns a new Game: objects merge key by key, everything else (scalars, lists, functions) replaces. | no | yes |
| `name` | data key (manifest) | The door's label. | yes | via plain |
| `players: [min, max]` | data key (manifest) | How many travelers a Room holds. Joining defaults follow from it (wait for `min`, drop in up to `max`). | yes | via plain |
| `world: { kind: "side-view" }` | data key + built-in world kind | A ticked 2D physics world seen from the side: gravity, solid pieces, one run-and-jump avatar per traveler, a flat camera following each surface's own avatar, default controls. Choosing it makes the Game ticked. | yes | via plain |
| `world.map` | data key | Rows of characters, one cell each, top row first. | yes | via plain |
| `world.legend` | data key | Character → what sits in that cell: a piece name, `{ piece, of, zone }`, `{ item }` or `{ zone }`. Unlisted characters are empty. | yes | via plain |
| `{ piece, of }` | data shape | A library world piece made of a library material; it inherits the material's look and reactions. | yes | via plain |
| `{ item }` | data shape | One instance of a shared item lying in the world. Created fresh for each Room. | yes | yes |
| `{ zone }` | data shape | Names a cell (alone, or with a piece) so logic can refer to it: `spawn`, `checkpoint`, `exit` are this game's own names. | yes | via plain |
| `world.things` | data key | Extra things placed by `[column, row]`, on top of the map. | no | yes |
| `world.avatar.airJumps` | data key | Jumps allowed in mid-air (default 0). Other avatar numbers (speed, jump height) keep their defaults. | no | yes |
| `state` | data key | The Room's starting private state; its type is inferred from the value. | yes | via plain |
| `vitality: "health"` | core key | Says health matters here, with ceiling 100, and installs the standard trigger "health reaches 0 → eliminate". | yes | no |
| `vitality: { metric, ceiling }` | core key (long form) | Same, with this game's own ceiling. Amounts in `damage`/`heal` are then counted in ceiling units and translated to the stored 0–100. | no | yes |
| `enter` | core key | Logic for a traveler entering: returns effects. | yes | via plain |
| `exit` | core key | Logic for a traveler leaving. | yes | via plain |
| `acquire` | core key | Logic for a traveler getting an item by any route. | yes | via plain |
| `eliminated` | core key | Logic that runs as the follow-on to an `eliminate` effect. | yes | via plain |
| `resolve: { when, outcome }` | core key | A condition checked after every applied action; when true the Room ends and reports `outcome`. | yes | via plain |
| `standard` | value | "I accept the default for this core thing", said out loud. Sits beside `notApplicable`. | yes | via plain |
| `everyoneAt(zone)` | predicate (data) | True when every traveler present in the Room has their avatar in that zone. Named, so the text client and the door can print it as the goal. | yes | via plain |
| `outcome: { winners: "everyone" }` | data shape | A co-op outcome. | yes | via plain |
| `on` | data key | The game's logic as a table: action name → handler, or action name → kind of thing → handler. A handler is pure and returns a list of effects. | yes | yes |
| `touch` | action (raised by the world) | An avatar starts overlapping a thing. Carries `who` and `it`. Raised once, when the overlap begins. | yes | yes |
| `bonk` | action (raised by the world) | An avatar's head hits a thing from below. Carries `who` and `it`. | yes | via plain |
| `fall` | action (raised by the world) | An avatar leaves the bottom of the map. Carries `who`. | yes | via plain |
| handler argument `{ who, it, state }` | type | The traveler the action is about, the thing involved, and the Room state, all read-only. | yes | yes |
| key matching in `on.touch` | convention | A key matches a thing by its item id, piece name or zone name. | yes | yes |
| `place(who, spot)` | effect | Puts the traveler's avatar at a zone or thing, creating the avatar if needed. | yes | via plain |
| `give(who, it)` | effect | Moves the one item instance into the traveler's inventory. Not applicable if the instance is no longer where the action found it. | yes | via plain |
| `damage(who, n)` | effect | Lowers vitality by `n` ceiling units. | yes | yes |
| `heal(who, n \| "full")` | effect | Raises vitality. | yes | via plain |
| `strike(it)` | effect | Delivers a blow to a thing; its material decides what happens. Not applicable if the material does not react. | yes | via plain |
| `eliminate(who)` | effect | Marks the traveler eliminated; the `eliminated` logic runs afterwards as a follow-on action. | yes | via plain |
| `set(patch)` | effect | Shallow-merges a patch into Room state. | yes | via plain |
| `use(who, it, verb)` | effect | Applies the item's affordance for that verb to the traveler, through this game's interpretation; a consumable is destroyed. | no | yes |
| `look` | data key | Preferred asset look; falls back to default per asset. | no | yes |
| `hud: { health: "hearts" }` | data key | Restyles one HUD module. | no | yes |
| `cues: { jump: "boing" }` | data key | Replaces one cue's sound with a named sound from the shared library. | no | yes |
| `conditions: { poisoned: { endsOn } }` | data key | Opts this game in to a shared condition, and says what ends it here. | no | yes |

## Library entries I named

| Name | Kind | One-line contract | Plain? | Personalized? |
|---|---|---|---|---|
| `floor`, `block`, `spikes`, `flag`, `door` | world pieces | Draw themselves; `floor` and `block` are solid; the others can be overlapped. | yes | via plain |
| `brick` | material | Looks like brick; breaks when struck (with the shared `break` cue). | yes | via plain |
| `coin` | shared item | Tagged `currency`; stacks in a wallet. | yes | via plain |
| `poison-mushroom` | shared item | `consume` confers the condition `poisoned`. | no | yes |
| `poisoned` | shared condition | Drains health while it acts. | no | yes |
| `8-bit` | look (asset folder) | A pack of art, sound and effects found by folder convention. | no | yes |
| `boing` | sound | One entry in a shared sound library, with a text caption. | no | yes |

## Defaults I accepted by writing nothing

These cost zero lines, so they are easy to miss. Each one is a promise the framework would have to keep.

| Default | Kind | One-line contract | Plain? | Personalized? |
|---|---|---|---|---|
| Ticked timing | default | Implied by the world kind. | yes | via plain |
| Order of same-tick actions | default | Actions raised in one tick are applied one at a time: earliest contact first, exact ties by a seeded per-Room coin-flip. | yes | via plain |
| Avatar movement | default | Run speed, jump height, gravity. | yes | via plain |
| Controls | default | The avatar's `move` and `jump` inputs get a joystick and a button on touch screens, and keys on a keyboard. | yes | via plain |
| Camera | default | Each surface follows its own avatar. | yes | via plain |
| HUD | default | Health and inventory modules, bound to the vitality metric and the traveler's inventory. | yes | restyled |
| Cues | default | Shared `jump`, `pickup`, `hurt`, `break` cues play when the matching thing happens. | yes | one replaced |
| Joining | default | Lobby until `min` players, then open join up to `max`. | yes | via plain |
| Rooms | default | Many short Rooms, one per match. | yes | via plain |
| Disconnects | default | A dropped traveler's avatar leaves after a grace period and stops counting toward `everyoneAt`. | yes | via plain |
| "Can't use that here" | default | Shown for any carried item this game does not interpret. | yes | via plain |
| Text client | default | Map, key, status, goal, commands and event lines, all generated. | yes | via plain |
| Minting | default | Items written into a level are created for each Room, and the door can state how many. | yes | yes |
