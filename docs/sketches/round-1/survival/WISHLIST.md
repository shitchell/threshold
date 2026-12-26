# Survival — framework wishlist

Everything below is imagined. "Plain" and "Pers." say whether `plain.ts` / `personalized.ts`
uses it. `personalized.ts` extends `plain.ts`, so it inherits every plain row; its column is
marked only where it names the thing itself.

## Things the game names in code

| Name | Kind | One-line contract | Plain | Pers. |
|---|---|---|---|---|
| `game(config)` | function | Declares a Game. Its id is its folder name; the config is the manifest plus the rules. Silence on any `core` key is a load error. | yes | — |
| `extend(base, patch)` | function | Deep-merges a patch over a Game's config. Keyed objects merge by key; a function or array replaces the old value. | — | yes |
| `metric(id, opts)` | function | Declares a game-owned metric and returns a typed handle. | yes | — |
| `range` | data key (metric) | Bounds; every change is clamped to them. | yes | — |
| `scope` | data key (metric) | `'room'`, `'game'` (kept for this traveler across visits) or `'realm'`. | yes | — |
| `drift: { by, every }` | data key (metric) | The server moves the value on a clock, only while the traveler is in a Room of this Game. | yes | — |
| `health` | value (shared metric handle) | The one shared health value, read and written in this Game's scale. | yes | yes |
| `standard` | value | "Handle this core thing the built-in way." | yes | — |
| `notApplicable` | value | "This core thing does not happen in this Game." | yes | — |
| `during(metric, op, value, condition)` | function (returns data) | The traveler holds the condition exactly while the test is true. It is derived here and never carried out. | yes | — |
| `name` | data key (manifest) | The name on the door. | yes | — |
| `room: 'persistent'` | data key | One long-lived Room, open join, a disconnect counts as an exit, world state is saved. | yes | — |
| `timing: 'ticked'` | data key | The server steps the world about 30 times a second. | yes | — |
| `view: 'first-person'` | data key | Camera on the traveler's eyes. Also brings the matching control preset and default HUD. | yes | — |
| `world.size` | data key | Side of the square ground, in metres. Default terrain and material. | yes | — |
| `world.scatter` | data key | Keyed groups the server places once from the Room's seed. The key is the library piece unless `piece` says otherwise. | yes | yes |
| `count` | data key (scatter) | How many to place. | yes | — |
| `holds` | data key (scatter) | Loot table rolled into each placed container. | yes | — |
| `refill` | data key (scatter) | How often an emptied container is rolled again. | yes | — |
| `respawn` (scatter key) | data key | How long after a creature is eliminated a new one is placed. | yes | — |
| `drops` | data key (scatter) | Loot table rolled when the creature is eliminated; the result is left in a pile where it fell. | — | yes |
| `{ roll: [min, max], of: { itemId: weight } }` | data shape (loot table) | The server rolls it with its own randomness and creates new item instances. Game logic stays pure. | yes | yes |
| `conditions` | data key | The conditions that act in this Game. Carried conditions not listed do nothing here. | yes | — |
| `core.enter` | data key / handler `(traveler) => Effect[]` | Effects for an arrival. The door dry-runs it against the arriving traveler to print warnings. | yes | — |
| `core.exit` | data key | `standard`: the traveler leaves with what they carry; position and game metrics are saved. | yes | — |
| `core.eliminate` | data key / handler `(traveler) => Effect[]` | Follow-on effects after a traveler is eliminated. Creatures are not passed here; they despawn. | yes | — |
| `core.resolve` | data key | How the Room ends and reports an outcome. | yes | — |
| `core.acquire` | data key | Where an acquired item goes and whether it fits. `standard`: the first carried container that accepts it and has room, by that container's own volume rule. | yes | yes |
| `acquire: { limit: 'mass', max }` | data shape | Replaces carried containers' volume checks with one total-mass check (kg) on everything the traveler carries. | — | yes |
| `core.vitality` | data key | `standard`: health matters, ceiling 100, and health at 0 raises `eliminate` (the trigger is implied, and visible to the door). | yes | — |
| `uses` | data key | Verb -> handler. The only place affordances get a meaning. A verb not listed gives "can't use that here". | yes | — |
| use handler `({ actor, item, confers, needs, target }) => Effect[]` | type | `confers`: the affordance's quantities (an absent one reads as 0). `needs`: what one use spends. `target`: what the actor is aiming at, worked out by the server. | yes | — |
| `Effect` list rules | convention | Falsy entries are dropped. An effect whose target is `undefined` ends as *not applicable*. | yes | — |
| `traveler.get(metric)` | method | Reads a metric in this Game's scale. | yes | — |
| `item.is(tag)` | method | Does the item's definition carry this tag? | yes | — |
| `spawn(t)` | effect | Puts the traveler where they last stood in this Room, else at a spawn point. | yes | — |
| `respawn(t)` | effect | Spawn point, health to the ceiling, game-scoped metrics back to their start, acting conditions cleared. | yes | — |
| `set(t, metric, value)` | effect | Sets a metric. | yes | — |
| `change(t, metric, delta)` | effect | Adds to a metric, clamped to its range. | yes | — |
| `damage(target, n)` | effect | Harms anything: health −n on a traveler or creature; a world piece reacts as its material says. | yes | — |
| `spend(t, what)` | effect | Destroys one carried instance matching the id or tag. Fails if there is none. | yes | — |
| `destroy(item)` | effect | Removes one item instance for good. | yes | — |
| `apply(t, condition)` | effect | Gives the traveler a carried condition. | yes | — |
| `dropInventory(t)` | effect | Moves everything the traveler carries into a new `pile` container where they stand. Worn containers (backpack, wallet) stay on; their contents go. | yes | — |
| `hud` | data key | Slot -> list of modules. Replaces the default layout. | — | yes |
| HUD modules `'minimap'`, `'conditions'`, `'hotbar'`, `'held'`, `'load'`, and a metric handle | library components | Themeable modules bound to metrics, inventory and world. A metric handle means its default meter. | — | yes |
| `assets/cues/<cue>.ogg` | folder convention | A sound file named after a cue replaces that cue's sound in this Game. | — | yes (no code) |

## Things the game relies on without naming

| Name | Kind | One-line contract | Plain | Pers. |
|---|---|---|---|---|
| Shared items `pistol`, `9mm-round`, `apple`, `canned-beans`, `rotten-meat`, `cash-bill`, `backpack`, `wallet` | library data | One definition each, with tags, affordances, size and mass. `rotten-meat` is tagged `spoiled`; `pistol.shoot` confers damage 30 and needs a `9mm-round`. | yes | yes |
| Library pieces `house`, `chest`, `zombie` | library data | Ready-made world pieces. `chest` is a container. `zombie` is a creature with health and a `bite` affordance that hunts travelers. | yes | yes |
| Creature | concept | A non-player actor with the same metrics and affordances as a traveler. Its behaviour raises ordinary use actions. | yes | yes |
| Shared conditions `poisoned`, `starving` | library data | Each defines its own drain and how long it lasts. | yes | — |
| Realm starting kit | default | Every traveler owns a backpack and a wallet before any game. | yes | yes |
| Default container actions | default actions | `open`, `take`, `take all`, `put`. Take-all is one best-effort move per item, and reports what stayed and why. | yes | yes |
| `pile` | library piece | A container with no limit, made by drops. Looted like a chest. | yes | yes |
| First-person control preset | default | Move stick, look stick, interact, one button per verb of the held item, inventory. Keyboard mapped the same. | yes | yes |
| Default HUD | default | Health (because vitality matters), a meter for each game metric, conditions, hotbar, inventory. | yes | — |
| Verb cue | default | When a use action applies, the cue named after its verb plays at the actor. | yes | yes |
| Failure message | default | A failed effect tells the actor why ("no 9mm round"). | yes | yes |
| Door dry-run | default | The door runs `core.enter` and the implied triggers against the arriving traveler and prints what would happen. | yes | yes |
| Generated text client | default | Status line, "you see" list, command list and outcome lines, all built from the declarations. | yes | yes |
| Units | convention | Metres, litres, kilograms; durations as `'10 min'`, `'1 day'`. | yes | yes |
