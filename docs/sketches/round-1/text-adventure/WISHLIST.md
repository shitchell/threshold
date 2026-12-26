# Wishlist — text adventure ("Troll Bridge")

Everything below is imagined. "Plain" = used in `plain.ts`; "Pers." = used in `personalized.ts`.

## Things I wrote down

| Name | Kind | One-line contract | Plain | Pers. |
|---|---|---|---|---|
| `'threshold'` | module | The one import; every framework name comes from here. | yes | yes |
| `game(def)` | function | Takes one object describing the Game and returns something the server can load; infers the Room-state type from `def.state`. | yes | yes |
| `name` | data key (manifest) | The Game's display name; everything else in the manifest (id, door art, blurb) defaults from the folder. | yes | yes |
| `core` | data key | The six required answers (rule 3); a missing key is a load error; each value is a stock answer name, an options object, or a handler. | yes | yes |
| `core.enter: 'anytime'` | stock answer | A traveler may join a running Room at any moment and is put at the world's start place. | yes | yes |
| `core.exit: 'anytime'` | stock answer | A traveler may leave at any moment; real items go with them, Room-only things are left where they stood. | yes | yes |
| `core.eliminate: 'leave'` | stock answer | An eliminated traveler is told so and returned to the hub; the Room carries on without them. | yes | yes |
| `core.resolve: 'shared'` | stock answer | The Room ends with one outcome that applies to everyone present; an emptied, unkept Room ends as "abandoned". | yes | yes |
| `core.acquire: 'inventory'` | stock answer | Taking a real item moves that one instance into the traveler's real inventory; a full inventory fails the action with a default message. | yes | yes |
| `core.vitality: 'health'` | stock answer | Health matters here, at the stored 0–100 scale; `fx.hurt` and `heal` act on it. | yes | no |
| `core.vitality: { metric, ceiling }` | options object | Same, but the Game speaks in `ceiling` steps; stored value and all Game-side numbers translate. | no | yes |
| `triggers` | data key | A list of `{ metric, atMost / atLeast, raise }`; when a traveler's metric meets it, the named action is raised for them; the hub door reads the list to warn. | yes | yes |
| `'eliminate'` | built-in action | Raised by a trigger or by logic; runs whatever `core.eliminate` says. | yes | yes |
| `state` | data key | The initial value (and type) of this Game's private Room state. | yes | yes |
| `text({ start, places, things })` | world piece (function) | Declares a pure-text world; draws it as text in the page; owns who is where and what is where; generates look / go / examine / take / drop / inventory / leave. | yes | yes |
| `places.<id>.look` | data key | The description printed on arrival and on `look`; the piece appends the visible things and the exits. | yes | yes |
| `places.<id>.exits` | data key | Direction → place id; generates `go <direction>` and the default "no way" refusal. | yes | yes |
| `places.<id>.enter` | data key | Effects (or a function returning them) raised when a traveler arrives in the place. | no | yes |
| `things.<id>.at` | data key | The place a thing starts in; omitted means it exists but is nowhere yet. | yes | yes |
| `things.<id>.look` | data key | The text printed by `examine`; real items default to their shared description. | yes | yes |
| `things.<id>.item` | data key | This thing is a fresh instance of the named shared item; it can be taken, and then it is simply a real item. | yes | yes |
| `things.<id>.take: true` | data key | A Game-only thing that can be carried; it shows in the inventory list while here and cannot leave the Room. | yes | yes |
| `actions` | data key | The Game's own verbs: name → `{ target?, holding?, run }`; the framework checks the preconditions, prints default refusals, and lists the command only when it is possible. | yes | yes |
| `actions.<verb>.target` | data key | A thing that must be in the actor's place for the verb to be offered. | yes | yes |
| `actions.<verb>.holding` | data key | A thing or item the actor must be carrying. | yes | yes |
| `run: (state, action) => Effect[]` | type (handler) | Pure logic: reads Room state and the action, returns effects; never mutates. | yes | yes |
| `action.amount` | field on the action | For an item use, the number the affordance confers (30 for the pistol's damage). | yes | yes |
| `uses` | data key | How this Game interprets affordances, keyed by what is conferred (`vitality`, `damage`); anything not listed is refused with the default message. | yes | yes |
| `heal` | stock interpretation | Adds the conferred amount to the Game's vitality metric and, if the verb spends the item, removes it. | yes | yes |
| `fx.set(patch)` | effect | Merges a patch into Room state. | yes | yes |
| `fx.hurt(n, who?)` | effect | Lowers the vitality metric by `n` Game units; `who` defaults to the actor. | yes | yes |
| `fx.say(text)` | effect | Narrates to everyone in the actor's place; `{you}` prints as "you" for the actor and their name for others. | yes | yes |
| `fx.remove(thing)` | effect | Takes a thing out of the text world. | yes | yes |
| `fx.put(thing, place)` | effect | Puts a thing into a place. | yes | yes |
| `fx.resolve(outcome)` | effect | Ends the Room with an outcome, shaped by `core.resolve`. | yes | yes |
| `fx.afflict(condition, who?)` | effect | Gives a traveler a shared condition; "not applicable" if the Game has not opted in. | no | yes |
| `once(effects)` | function | Returns the effects the first time in this Room and nothing afterwards; its flag is kept with Room state. | no | yes |
| `conditions` | data key | The shared conditions that act in this Game; their clock runs here only. | no | yes |
| `room.keep: 'until-resolved'` | data key | The Room and everything in it are saved when empty; a returning traveler resumes where they stood; it ends only by resolving. | no | yes |
| `hud.health: { label, count }` | data key | Restyles the stock health module: its label, and whether it counts what is left or what is lost. | no | yes |
| `refuse` | data key | Verb (or tag, or item id) → message; an explicit opt-out that beats `uses`. | no | yes |
| `messages` | data key | Replaces the wording of stock refusals by key (`cantUse`, `noExit`, `notHere`). | no | yes |

## Things I leaned on without writing a line

| Name | Kind | One-line contract | Plain | Pers. |
|---|---|---|---|---|
| Shared items `lantern`, `apple`, `pistol` | shared definitions | Exist Realm-wide with tags, affordances and a description; my Game names only `lantern`. | yes | yes |
| Shared metric `health` | shared definition | The one real value, stored 0–100. | yes | yes |
| Shared condition `poisoned` | shared definition | Drains health on its own clock, and says how it ends. | no | yes |
| Generic `use <item> [on <thing>]` action | built-in action | Looks up the carried item's affordances, checks `refuse`, then `uses`, else prints `cantUse`. | yes | yes |
| Verb-spends-item rule | shared definition detail | `consume` uses the item up; `shoot` does not. | yes | yes |
| Default HUD in a text world | default | One status line: health, conditions, inventory by name. | yes | yes |
| Default joining | default | One Room per party, open to join, turn-based (nothing happens between moves). | yes | yes |
| Default refusal messages | default | "You can't use that here", "You can't go that way", "You don't see that", "You need the key". | yes | partly replaced |
| Door warning | generated | The hub reads `triggers` and warns a traveler who is close to tripping one. | yes | yes |
| Manifest from folder | folder convention | Game id from the folder name; door art from an assets folder, else a default door. | yes | yes |
| Text client view and command list | generated | Built from `text(...)`, `actions`, `uses`, the HUD and the traveler's inventory. | yes | yes |
