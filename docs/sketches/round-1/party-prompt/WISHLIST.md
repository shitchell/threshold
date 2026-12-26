# Wishlist — party-prompt ("Punchline")

Every framework thing the two files lean on. The second table lists things the game relies on
but never names, because it assumes a default exists. Those are the riskiest entries: the game
is short only if all of them are real.

## Named in the code

| Name | Kind | Contract | Plain? | Personalized? |
|---|---|---|---|---|
| `"threshold"` | module | The single import source for every framework piece. | yes | yes |
| `game(manifest)` | function | Declares a Game from one data object; the result is what the server loads and what the hub draws a door from. | yes | (inherited) |
| `title` | data key | Name shown on the door and in the lobby. | yes | (inherited) |
| `seats: { min, max }` | data key | How many travelers may hold a player seat; the lobby cannot start below `min`; arrivals past `max` become audience. | yes | (inherited) |
| `metrics: { score: int }` | data key | Declares a game-owned metric. Scope defaults to the Room; starts at the type's zero. | yes | (inherited) |
| `int` | type (metric type) | Integer metric; allows `add`, comparison, ranking. | yes | (inherited) |
| `flow` | data key | The Room's sequence of steps. The framework owns "which step are we in" and advances it. | yes | (inherited) |
| `rounds(n, steps)` | function (flow piece) | Runs the named steps in order, `n` times. Object keys become step ids. Marks round boundaries (used by late joining). | yes | (inherited) |
| `ask<T>(opts)` | function (step piece) | Asks every player the same question at once, each on their own surface. Collects one `T` per traveler. Entries are sealed: visible only to their author until another step shows them. Ends when all are in or the timer runs out. | yes | overridden |
| `ask.question` | data key | What to ask; a string or a `draw(...)`. | yes | (inherited) |
| `draw(list)` | function (data descriptor) | "Each time this is needed, take the next item from a server-shuffled copy of the list, without repeats." Keeps randomness out of game code. | yes | (inherited) |
| `poll(opts)` | function (step piece) | Each voter picks one choice on their own surface. Produces `Ballot[]`. Ballots are sealed until shown. | yes | overridden |
| `poll.choices` | data key | Where choices come from. Given an `ask` step: its entries, shuffled, unsigned. | yes | (inherited) |
| `poll.notOwn` | data key | A voter is not offered their own entry. | yes | (inherited) |
| `vote.weight` | handle (typed target) | Names "this voter's weight in this poll" (default 1, exists only while the step runs) so a conferral can be pointed at it. | yes | (inherited) |
| `reveal(poll, opts)` | function (step piece) | Shows each choice on the shared screen: text, then author, then who voted and with what weight. Paced by the server. | yes | (inherited) |
| `then` | hook (on a step) | Pure function run when the step completes: the step's result in, a list of effects out. | yes | (inherited) |
| `Ballot<T>` | type | `{ by: Traveler; choice: { by: Traveler; value: T }; weight: number }`. | yes | (inherited) |
| `add(traveler, metric, n)` | function (effect constructor) | Returns the effect "add n to this traveler's metric". Data; nothing is mutated. | yes | (inherited) |
| `interpret: { influence: target }` | data key | Maps a conferred quantity to a target in this Game. The conferral's operation (x2) is applied to the user's target. No target right now means "not applicable" and the default "can't use that here". | yes | (inherited) |
| `enter: { lobby, late, audience }` | data key (core thing) | How travelers come in: lobby with a join code; latecomers watch and take a seat at the next round boundary; an audience role exists. | yes | (inherited) |
| `exit: standard` | data key (core thing) | Leaving frees the seat; score and already-sealed entries stay; a dropped phone holds its seat for a grace period. | yes | (inherited) |
| `standard` | constant | "Handle this core thing the framework's standard way." | yes | (inherited) |
| `na` | constant | "This core thing is not applicable here", said out loud. | yes | (inherited) |
| `eliminate` / `acquire` / `vitality` | data keys (core things) | Must each be addressed; here all three are `na`. `vitality: na` also removes the health bar. | yes | (inherited) |
| `resolve: rankBy(metric)` | data key + function (core thing) | When the flow finishes, the Room resolves; the outcome is travelers ranked by this metric, shown on a default results screen. | yes | (inherited) |
| `plain.with(overrides)` | method on a Game | Returns a new Game: the old manifest deep-merged with the overrides. | no | yes |
| `steps: { <id>: {...} }` | data key (override only) | Overrides options of a step by id, wherever it sits in the flow. | no | yes |
| `seconds` (on a step) | data key | Timer length for that step. | no | yes |
| `accept` (on `ask`) | hook | Pure check run on the server before an entry is sealed. `true` accepts; a string rejects with that message, shown to the author only. | no | yes |
| `weights: { audience: 0.5 }` | data key (on `poll`) | Starting vote weight per role. Unlisted roles are 1. | no | yes |
| `cue(def)` | function | Declares a cue: a sound name plus keyframes (`at`, `scale`, `spin`, `shake`) applied to whatever scene piece the cue plays on. Never changes state. | no | yes |
| `cues: { "<name>": cue }` | data key | Replaces a shared default cue for this Game. | no | yes |
| `"reveal.choice"` | cue name | The cue `reveal` plays as each choice appears. Step pieces publish their cue names. | (default cue) | yes |
| `"drumroll-hit"` | folder convention (asset) | A sound looked up by name in the game's asset folder, falling back to the shared library. | no | yes |

## Relied on but never named (assumed defaults)

| Name | Kind | Contract | Plain? | Personalized? |
|---|---|---|---|---|
| Stage surface | surface kind | A shared screen that belongs to no traveler and shows only public state. If none is connected, each phone shows the public view too. | yes | yes |
| One private surface per traveler | surface default | Each traveler's phone is their own controlling surface; step pieces send private input and private state there. | yes | yes |
| Roles: `players`, `audience` | built-in roles | `ask` defaults to players; `poll` defaults to everyone present. | yes | yes |
| Host and "start" button | lobby default | The first traveler in is host and may start once `seats.min` is met. | yes | yes |
| Default step timers | step default | Every `ask` and `poll` has a timer (say 60s) and ends early when everyone is in. | yes | `ask` overridden |
| Default input for `ask<string>` | step default | A text box with a sensible length limit. | yes | yes |
| Skipping an empty poll | step default | A poll with fewer than two choices is skipped, and so is its reveal. | yes | yes |
| One use per item per step | affordance default | The megaphone cannot stack x2 on x2 inside one vote; it is not consumed. | yes | yes |
| Megaphone item | shared item definition | `amplify` confers influence x2. Defined once for all Games; this Game never names it. | yes | yes |
| "Can't use that here" | default message | Shown when an affordance has no interpretation or no target right now. | yes | yes |
| Scoreboard HUD module | HUD default | Appears on the stage because a metric named `score` is ranked by `resolve`. | yes | yes |
| Inventory HUD module | HUD default | On every traveler's own surface, always; usable items get a "use" button while they have a target. | yes | yes |
| Results screen | default view | Draws the outcome's ranking when the Room resolves. | yes | yes |
| Default look for steps | drawing default | `ask`, `poll` and `reveal` draw themselves from shared scene pieces (answers on `card`s). The game touches no scene. | yes | yes |
| Text view and command list | generated | Built from step ids, step kinds, roles, `interpret` and item definitions. | yes | yes |
