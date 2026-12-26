# Paintball — framework wishlist

Everything below is imagined. "Implicit" rows are things the game relies on without writing a
single character; they are listed because the game does not work without them.

## Written in the source

| Name | Kind | One-line contract | Plain? | Personalized? |
|---|---|---|---|---|
| `threshold` | module | The one import; exports every name below. | yes | yes |
| `game(def)` | function | Takes one typed data object, returns a loadable Game; the six core keys are required by its type, so silence is a compile error. | yes | inherited |
| `Game.with(patch)` | method | Returns a new Game with `patch` deep-merged over the original; shorthands are normalised first (`teams: 2` is `teams: { count: 2 }`). | no | yes |
| `title`, `blurb` | data keys (manifest) | Text the hub draws on the door and the text client prints before entry. | yes | inherited |
| `world: 'arena'` | data key + library layout | Names a library world layout; this one has two team bases, cover, and a default camera. | yes | inherited |
| `timing: 'ticked'` | data key | Server steps the simulation about 30 times a second. | yes | inherited |
| `teams: 2` | data key | Splits players into N auto-balanced teams with default names and colours; outcomes are reported per team. | yes | inherited |
| `teams.friendlyFire` | data key | When `false`, a hostile affordance landing on a teammate is dropped before `interpret` runs. Default `true`. | no | yes |
| `lend: [itemId]` | data key | Each player who lacks the item is lent a Room-owned instance; it goes back to the Room on exit. | yes | inherited |
| `enter: { before, during }` | data key (core 1 of 6) | Join policy per phase: before the match starts, and while it is running. | yes | inherited |
| `'lobby'` | policy name | Travelers gather, pick or are given a team, start when ready. | yes | inherited |
| `'spectate-then-join-next-round'` | policy name | A latecomer watches, then gets a team and a spawn at the next round start. | yes | inherited |
| `exit: 'default'` | data key (core 2 of 6) | Leaving frees the slot, returns loans, and forfeits the match if a team is left empty. | yes | inherited |
| `eliminated: 'out-until-next-round'` | data key (core 3 of 6) | States what the `eliminate` effect means here: the traveler spectates until the next round starts. | yes | inherited |
| `resolve.rounds.bestOf` | data key (core 4 of 6) | The Room resolves when one side has won more than half of N rounds. | yes | inherited |
| `resolve.rounds.wonBy: 'last-team-standing'` | policy name | A round ends when only one team has anyone not eliminated. | yes | inherited |
| `resolve.rounds.timeLimit` | data key | Ends a round after a duration; the `wonBy` rule supplies the time-out verdict (most standing; tie scores nothing). | no | yes |
| `'90s'` | type (duration literal) | Template-literal duration type, so a bare number never has an ambiguous unit. | no | yes |
| `resolve.prize: itemId` | data key | Grants one new instance of the item to each member of the winning side when the Room resolves. | yes | inherited |
| `acquire: 'default'` | data key (core 5 of 6) | Items granted here go into the traveler's real inventory. | yes | inherited |
| `vitality: 'n/a'` | data key (core 6 of 6) | Health is not used; no health trigger is installed, the health HUD module is omitted, and health effects are a type error. | yes | inherited |
| `interpret: { [verb]: fn }` | data key holding pure functions | For each affordance verb the game cares about: `(use) => Effect[]`. Verbs not listed give "can't use that here". | yes | yes (replaced) |
| `AffordanceUse` | type | `{ by: Traveler, target: Traveler, item: Item, confers: {...} }` — one landed use of an affordance on a traveler. | yes | yes |
| `eliminate(traveler)` | effect constructor | Returns the effect "this traveler is eliminated", whose meaning is whatever `eliminated` says. | yes | yes |
| `'pistol'`, `'trophy'` | shared item ids | Type-checked names from the Realm's one item library. | yes | inherited |
| `metric(name, type, opts)` | function | Declares a game-owned metric and returns a typed handle. | no | yes |
| `int` | metric type token | Fixes the operations a metric allows (`add`, `set`, compare). | no | yes |
| `opts.scope: 'room'` | data key | The metric exists only inside this Room. | no | yes |
| `opts.resetEach: 'round'`, `opts.start` | data keys | The value returns to `start` at every round start (and for a latecomer when they join). | no | yes |
| `Metric.of(traveler)` | method | Reads the current value, typed by the metric's type. | no | yes |
| `Metric.add(traveler, n)` | method (effect constructor) | Returns the effect "add n to this metric on this traveler". | no | yes |
| `metrics: [handle]` | data key | Registers game-owned metrics so the loader, HUD and text client know them. | no | yes |
| `cues: { impact: {...} }` | data key | Replaces the shared cue played where a shot lands. | no | yes |
| `cue.visual`, `cue.tint`, `cue.lasts` | data keys | Which visual, its colour (a value or a pure function of the action), and how long it stays. | no | yes |
| `Traveler.team.colour` | type field | The colour the `teams` piece gave this traveler's team. | no | yes |
| `assets/cues/<name>.*` | folder convention | A cue's art and sound are found by name; missing files fall back to the shared default. | no | yes |
| `<folder name>` as game key | folder convention | The folder `paintball/` is the game's key and the prefix of its own metrics. | yes | yes |

## Implicit (nothing written, but relied on)

| Name | Kind | One-line contract | Plain? | Personalized? |
|---|---|---|---|---|
| Shot resolution | built-in behaviour | The framework handles aiming, the projectile, range and fire rate, and raises the `shoot` use only when it lands on a traveler. | yes | yes |
| Default avatar and controls | built-in component | A walkable body with a move stick, an aim stick and a "use held item" button; keyboard mapped the same. | yes | yes |
| Default camera | built-in, chosen by the layout | The `arena` layout knows how it should be viewed on one shared TV and on separate screens. | yes | yes |
| Default HUD | built-in components | Inventory, team score, round number, round clock; a module per declared game metric; no health bar when vitality is n/a. | yes | yes |
| Material reactions | built-in behaviour | A shot landing on a world piece is handled by that piece's material, not by the game. | yes | yes |
| Default cues | shared library | Shot, impact, elimination, round start and round end already have a sound and a visual. | yes | yes (one replaced) |
| Round reset | built-in behaviour of `rounds` | At each round start: everyone un-eliminated, respawned at their base, waiting spectators admitted. | yes | yes |
| Team outcome | built-in behaviour of `teams` + `rounds` | The Room's outcome names the winning team, its members and the round score. | yes | yes |
| Door summary | generated | Title, blurb, room status, join consequence, health and condition notes, usable and unusable carried items. | yes | yes |
| Text view and commands | generated | See TEXT-PLAY.md. | yes | yes |
| "Can't use that here" | default message | Shown for any affordance the game does not interpret. | yes | yes |
