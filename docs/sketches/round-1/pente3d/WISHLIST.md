# Wishlist — 3D Pente

Every framework thing the two files lean on. All of it is imagined. Rows marked "default" are things the
files never mention but depend on; they are listed because the game is only this short if they exist.

## Named in the code

| Name | Kind | Contract | Plain? | Personalized? |
|---|---|---|---|---|
| `threshold` | module | The one import. Types are shared by server, browser and text client. | yes | yes |
| `game(def)` | function | Takes one plain object and returns a loadable Game: manifest, state, logic and look in one place. The default export of the file. | yes | yes |
| `name` | data key | The door's label in the hub and the Room's title. | yes | yes |
| `seats` | data key | How many travelers play. Travelers beyond that number spectate. | yes | yes |
| `turns: 'alternate'` | data key | Switches on the standard turn manager: seats act in order, only the seat on turn may act, every accepted act ends the turn. | yes | no |
| `turns: { order, limit, onTimeout }` | data key | The same manager with a per-turn clock. `limit` is a duration string; `onTimeout: 'pass'` ends the turn with nothing played. | no | yes |
| `state` | data key | The Room's private state, declared as named pieces. Each piece knows its starting value, how to draw itself and how to print itself as text. | yes | yes |
| `grid(w, h, opts?)` | state piece + world piece | A board of `w` by `h` points, each empty or holding one seat's stone. Drawn as a board with stones in each seat's colour. | yes | yes |
| `grid` option `stones` | data key | One material name per seat, in seat order. Stones take the look and the reactions of that material. | no | yes |
| `score()` | state piece | One integer per seat, starting at 0. Shown by the HUD's score module under its key name and included in the outcome. | yes | yes |
| `notApplicable` | constant | The explicit "this core concern does not arise here" answer. | yes | yes |
| `enter: 'seat'` | data key (core answer) | An arriving traveler takes a free seat, otherwise spectates. | yes | yes |
| `exit: 'forfeit'` | data key (core answer) | A seated traveler who leaves, or stays disconnected past the default grace period, loses; the Room resolves for the other seat. | yes | yes |
| `eliminate`, `acquire`, `vitality` | data keys (core answers) | Each takes a handler or `notApplicable`. `vitality: na` also drops the health bar from the HUD. | yes | yes |
| `resolve(state, by)` | function (core answer) | Called after every applied action with the new state and the seat that acted. Returns an outcome to end the Room, or a falsy value to carry on. | yes | yes |
| `Outcome` (`{ winner }`) | type | What a resolved Room reports. Scores from `score()` pieces are added automatically. | yes | yes |
| `actions` | data key | Named player actions. Each name becomes a command in the text client and an input in the browser. | yes | yes |
| `{ target, do }` | data shape (action definition) | `target(state, me)` returns the set of legal targets; `do(state, me, picked)` returns the effects. Anything outside the target set is refused by the framework before `do` runs. | yes | yes |
| `affordances` | data key | Which shared item verbs this Game interprets. Same `{ target, do }` shape as an action. Verbs not listed get the default "can't use that here". | yes | yes |
| `Seat` (`me`, `by`) | type | The acting seat. Comparable with grid contents. | yes | yes |
| `seat.opponent` | property | The other seat. Exists only when `seats` is 2. | yes | yes |
| `Cell` | type | One point on a grid. Printed as a letter and a number in the text client. | yes | yes |
| `board.empty()` | grid query | The set of empty points. | yes | yes |
| `board.heldBy(seat)` | grid query | The set of points holding that seat's stones. | yes | yes |
| `board.at(cell)` | grid query | The seat holding that point, or nothing. | yes | yes |
| `board.rays(cell, n)` | grid query | For each of the eight directions in which `n` points fit on the board, those `n` points leading away from `cell`, nearest first. | yes | yes |
| `board.hasLine(n, seat)` | grid query | True if that seat has `n` or more stones in an unbroken row, column or diagonal. | yes | yes |
| `board.line(n, seat)` | grid query | The points of such a line, or nothing. | no | yes |
| `board.put(cell, seat)` | effect builder | Returns the effect "this point now holds this seat's stone". Plays the default placement cue. | yes | yes |
| `board.clear(cells)` | effect builder | Returns the effect "these points are now empty". Quiet removal (a capture). | yes | yes |
| `board.destroy(cell)` | effect builder | Returns the effect "the stone here is broken and gone". Plays the stone's material reaction (glass shatters). | yes | yes |
| `captures.of(seat)` | score query | That seat's count. | yes | yes |
| `captures.add(seat, n)` | effect builder | Returns the effect "add `n` to that seat's count". | yes | yes |
| `Effect` | type | One change, as data. `do` returns a list; the server applies it all-or-nothing. | yes | yes |
| `materials` | data key | Game-local materials. `{ from, look }` re-mixes a library material: same reactions, different look. | no | yes |
| `assets/materials/<name>/` | folder convention | Where a material's look is found. Missing folder falls back to the `from` material's look. | no | yes |
| `camera: 'orbit'` | data key | A named camera rig. Each surface can swing its own view around the scene centre. Client-side only. | no | yes |
| `cues` | data key | Replaces shared cues by event name. | no | yes |
| cue `{ sound, effect, at }` | data shape | `sound` and `effect` are asset names; `at(state, outcome)` returns the points the cue plays on (nothing means the whole scene). | no | yes |
| `assets/sounds/<name>.*`, `assets/effects/<name>.*` | folder convention | Where a cue's named sound and effect are found. Missing file falls back to the shared default cue. | no | yes |

## Relied on but never written (defaults)

| Name | Kind | Contract | Plain? | Personalized? |
|---|---|---|---|---|
| Rooms and joining | default | A Game with `seats` gets many Rooms, a lobby until the seats fill, and a shareable link so a friend can join over the internet. Guests allowed. | yes | yes |
| Spectating | default | Any traveler past the seat count watches. Spectators see the board and HUD and can raise no game actions. | yes | yes |
| Rematch | default | When a Room resolves, the seated travelers are offered a rematch; if both accept, a fresh Room state starts with the same travelers. | yes | yes |
| Turn gating | default | Under a turn manager, an action or affordance use from anyone but the seat on turn is refused with a default message. | yes | yes |
| Turn advance | default | Every accepted action or affordance use ends the turn. This is what makes the shot cost a turn. | yes | yes |
| Target-driven input | default | An action whose target is a set of grid points is raised by tapping or clicking one of them; legal points are highlighted. No control declarations needed. | yes | yes |
| Item use flow | default | The shared inventory module lets a traveler draw an item, lists its affordances, marks which ones this Game interprets, and asks for a target of the declared kind. | yes | yes |
| Shared item `pistol` | item definition | Defined once outside this Game: tag `weapon`, affordance `shoot` conferring damage 30. | yes | yes |
| Default refusal messages | default | "Not your turn", "can't use that here", "not a legal target". | yes | yes |
| Default HUD | default | Turn indicator (with a countdown when `limit` is set), score module for every `score()` piece, inventory. | yes | yes |
| Default drawing | default | A `grid` draws as a board in 3D with a fixed three-quarter camera; stones are the library's stone piece tinted per seat. | yes | no |
| Default cues | default | Placement, capture, break (by material), turn change, clock warning, Room resolved. | yes | yes |
| Material reactions | library | `glass` shatters and `stone` cracks when a thing made of them is destroyed. Look and sound only. | no | yes |
| Disconnect policy | default | A dropped player may reconnect within a grace period before `exit` is applied. | yes | yes |
| Text client | default | Board as a lettered grid, HUD as lines, commands from `actions` and `affordances`, legal targets from `target`. | yes | yes |
