# Hub — framework wishlist

Everything below is imagined. "Plain" and "Pers." say which file uses it. The personalized file
extends the plain one, so it inherits everything plain uses; "Pers." is marked only where
`personalized.ts` names the thing itself.

## Things written in the files

| Name | Kind | One-line contract | Plain | Pers. |
|---|---|---|---|---|
| `defineGame<State>(def)` | function | Takes one plain object describing a Game and returns the Game the server loads. | yes | |
| `extend(game, changes)` | function | Returns a new Game: `core` and `actions` merge key by key, every other key replaces. | | yes |
| `name` | data key | The Game's display name (manifest). | yes | |
| `listed: false` | data key | This Game gets no door and is left out of `realm.games`. | yes | |
| `needs: [...]` | data key | Powers the Game asks the Realm owner for (`realm.games`, `travel`, `server.load`); ungranted means load error. | yes | |
| `timing: "ticked"` | data key | The server steps the Room continuously, so avatars can walk. Default is turn-based. | yes | |
| `core: { enter, exit, eliminated, resolve, acquire, vitality }` | data key | The six mandatory answers. Each is a handler, `standard`, or `notApplicable`. A handler adds effects to the built-in behaviour; it does not replace it. | yes | yes (`enter`) |
| `standard` | constant | "Do the built-in thing and nothing more" as an explicit core answer. | yes | |
| `notApplicable` | constant | "This never happens here" as an explicit core answer. | yes | |
| `state` | data key | The Room's initial private state. | yes | |
| `scene: (state, world) => piece` | data key (function) | Pure description of the world; recomputed when state or the world snapshot changes. | yes | yes |
| `views: { phone: (state, world) => piece }` | data key | An alternative layout used on a kind of surface instead of `scene`. | | yes |
| `hud: [...]` | data key | The HUD modules shown. Omitted means `defaultHud`. | yes | |
| `actions: { name: { args?, when?, do } }` | data key | Every input a player can send. `args` are typed, `when` says if it is available, `do` returns effects. | yes | |
| `do: (action, state, world) => Effect[]` | type (handler signature) | Pure. `action` carries `who` plus the declared args. Also the signature of core handlers. | yes | yes |
| `when: (state, who) => boolean` | data key | Guard. When false the command is hidden, and rejected with a default message if sent anyway. | yes | |
| `theme: Theme` | data key + type | One bundle: `look` (asset folder), `materials` (re-mixes by material name), `cues` (replacements by event), `hud` (colours). | | yes |
| `metrics: [...]` | data key | Metrics this Game declares. | | yes |
| `hall(pieces, options?)` | component | A walkable room that sizes itself and places the given pieces along its walls; has floor, walls, light and an entrance spawn. Options: `centerpiece`, `weather`. | yes | yes |
| `grid(pieces)` | component | Lays the same pieces out as a flat grid of cards (art + placard); tapping a card is `use`. | | yes |
| `door({ id, art?, placard, use?, sealed? })` | component | A door piece. `placard` is lines of text; `use` names the action raised when a traveler uses it; `sealed` draws it dead. | yes | |
| `piece(name, options?)` | component | Any named piece from the shared world library (`"pine-tree"`). | | yes |
| `remix(material, { looks })` | function | A material that reacts like one and looks like another. | | yes |
| `defaultHud` | constant | The shared HUD set (inventory, metrics, action bar, messages, pending question). | yes | |
| `notice({ lines, opens })` | component (HUD) | A small corner notice bound to a list of lines; hidden when the list is empty; opens a named page. | yes | |
| `panel(view)` | component (HUD) | Per-traveler panel. `view(state, who, world)` returns `{ title, rows: [{ label, items?, note? }] }` or nothing (hidden). | yes | |
| `"server.warnings"` | data key (binding) | The server's current load warnings, as lines. Needs `server.load`. | yes | |
| `"server.status"` | data key (built-in page) | The framework's own server-details page. | yes | |
| `ask(who, { say, yes })` | effect | Puts a private yes/no question to one traveler. `yes` is a list of effects applied if they agree. Dismissed if they walk away. | yes | |
| `tell(who, text)` | effect | Shows one traveler a message. Changes no state. | yes | yes |
| `travel(who, gameId)` | effect | Moves a traveler into another Game; the destination's admission rules pick join, create or spectate at apply time. Fails if refused. Needs `travel`. | yes | |
| `move(item, from, to)` | effect | Moves one item instance from one traveler to another. Fails if `from` no longer holds it or `to` has no room. | yes | |
| `change(state, recipe)` | function returning an effect | Runs `recipe` on a draft of the state and returns the resulting patch as data. | yes | |
| `nearbyTraveler` | argument kind | The argument must be a traveler within reach. Drives pickers, text commands and server validation. | yes | |
| `ownItem` | argument kind | The argument must be an item the actor holds. Appears as a verb on inventory items. | yes | |
| `flag(name, { scope })` | function | Declares a boolean metric and returns a typed handle with `.set(who, value)`. `scope: "game"` keeps it across visits to this Game. | | yes |
| `world.realm.games` | data (world snapshot) | Every listed Game: `id`, `name`, `art`, `summary` (placard lines: name, players, requirements, live Rooms), `failed` (reason, if it did not load). | yes | yes |
| `world.realm.preview(gameId, who)` | function (world snapshot) | What entering would do: `mode` (`join`/`create`/`spectate`/`refused`), `says` (one sentence), `warnings` (from the destination's triggers and requirements against this traveler). | yes | |
| `world.near(a, b)` | function (world snapshot) | Whether two travelers stand within reach. | yes | |
| `world.name(travelerId)` | function (world snapshot) | A traveler's display name. | yes | |
| `world.read(who, metric)` | function (world snapshot) | The current value of a metric on a traveler. | | yes |
| `InstalledGame`, `TravelerId`, `ItemId`, `World`, `Theme` | types | Shared types for the above. | yes | yes (`Theme`) |
| `assets/holiday/…` | folder convention | Art and audio for the `holiday` look; anything missing falls back to the default look. | | yes |

## Defaults assumed (written nowhere, but the files rely on them)

| Name | Kind | One-line contract | Plain | Pers. |
|---|---|---|---|---|
| One open Room | default | A Game that says nothing about Rooms has one Room anyone may join, alive until it resolves. | yes | |
| Walking avatars and controls | default | In a walkable scene every traveler has an avatar, a joystick and a `use` button for the nearest usable piece. | yes | |
| Walk-then-act | default | Using a far piece, or targeting a far traveler, walks the avatar there first. Makes the grid view and the text client work. | yes | yes |
| Action bar | default (HUD) | Available actions with no arguments (`confirm`, `cancel`) show as buttons. | yes | |
| Tap-a-traveler menu | default | Actions with a `nearbyTraveler` argument appear when a traveler is selected. | yes | |
| Failure message | default | When an action is undone, every traveler one of its effects touched is told why ("does not fit in Bo's backpack"). | yes | |
| Capacity checked at the end | default | Room in containers is judged against the state after the whole effect list, so a swap is not order-dependent. | yes | |
| "Can't use that here" | default | Item affordances the Game does not interpret give the default message. | yes | |
| Travel raises `exit` | default | Leaving by `travel`, quitting, or timing out after a disconnect all run the `exit` answer. | yes | |
| Realm landing Game | Realm config | Which Game travelers land in is the Realm's setting, not the Game's. | yes | |
| View switch | default (HUD) | When a Game declares `views`, the surface picks the matching one and offers a toggle. | | yes |
| Generated text client | default | Room description, piece list, people list, commands, prompts and panels are printed from the declarations. | yes | |
