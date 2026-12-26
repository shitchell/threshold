# Notes — 3D Pente

Reading of the assignment: "3D Pente" is ordinary Pente on a flat 19×19 board, drawn as a 3D scene. It is
not a 19×19×19 lattice.

## (a) Line counts

Non-blank, non-comment lines. A code line with a trailing comment counts as code.

| File | Lines |
|---|---|
| `plain.ts` | 33 |
| `personalized.ts` | 42 |

`personalized.ts` is a complete standalone file, not a layer over `plain.ts`. Against plain it changes 2
lines (`turns`, `board`) and adds 9 (`materials` 1, `camera` 1, `cues` 7).

Of plain's 33 lines: 6 are the core answers, 9 are the `place` rule, 6 are the `shoot` interpretation, 7
are name, seats, turns and state, and the remaining 5 are the import, the `game({ ... })` wrapper and the
`actions` wrapper.

## (b) The five biggest sources of boilerplate or friction

1. **The six core answers are the largest block of ceremony.** Six of 33 lines, and three of them are
   `na`. For a board game, `enter`, `exit`, `eliminate`, `acquire` and `vitality` all have one obvious
   answer. Only `resolve` carries any thought. The brief asks for both "assume the default and write
   nothing" and "silence is a load error", and here the second one wins.

2. **The logic cannot see the result of its own effects.** `do` returns effects as data, so when deciding
   whether a move wins, the board it reads is still the board before the stone landed. I avoided building
   a preview board by hand by moving the win test into `resolve`, which the framework calls after the
   effects are applied. That works, but it means a game's rule for one move is split across two functions,
   and I had to invent when `resolve` is called and what it is told.

3. **"Damage 30" means nothing to a stone.** The game has `vitality: na` and stones have no health, so the
   number the pistol confers is ignored and any `shoot` breaks a stone. A slingshot conferring damage 1
   would do the same. The brief's example of an affordance (a verb plus a quantity) assumes the receiving
   game has a quantity to apply it to. Related: nothing in the brief gives an item ammunition or a
   cooldown, so the pistol can be fired every turn. In Pente that is a stalemate machine: a shot removes
   one stone and costs one turn, the opponent replaces the stone, nothing has changed. I did not add a
   limit because the assignment did not ask for one.

4. **Declaring what an action can be aimed at.** TypeScript types vanish at run time, so the framework
   cannot learn from a signature that `place` takes an empty point. I invented `target`, a function
   returning the set of legal targets. It pays for itself (it drives click input, highlighting, refusal,
   and the text client's command list), but it is a second place where legality lives, and I do not know
   what it looks like for an action with two parameters or none.

5. **Seats, travelers and stones are three kinds of identity.** Stones belong to seats. Inventories belong
   to travelers. Spectators are travelers with no seat. `me` in my handlers is a seat, with an `opponent`
   that only exists because there are two. Materials are assigned by seat order (`['marble', 'glass']`),
   which leaves open who plays glass after a rematch. I wrote the code as if these questions had answers.

Smaller ones: the capture rule is the only real code in the file and is one dense line of `rays` and
`filter`; the custom flourish needs to know where the winning line is, which the outcome does not carry,
so the cue recomputes it from state.

## (c) Things I had to invent that the brief did not cover

- **Room state changes are effects.** The brief describes "the function that updates" room state and,
  separately, a list of effects. I used one channel: `board.put(...)` returns an effect and nothing has a
  reducer. The read view and the effect builders are the same object, so `board.put(cell, me)` looks like
  mutation and is not. That may be a readability trap.
- **State pieces that draw and print themselves.** `grid(19, 19)` is the state, the 3D board, the click
  targets and the text grid at once. Without that, plain needs a drawing section and a controls section.
- **A board-game kit.** `rays`, `hasLine`, `line`, `empty`, `heldBy`. The brief's piece library lists
  walls, floors, cards and crates, but no board and no queries over one.
- **When `resolve` runs**, and that it may return "not yet".
- **Seats as a first-class thing**, including `seats: 2` implying lobby, spectators and rematch.
- **"Every accepted act ends the turn"** as the turn manager's default, covering item use. The assignment's
  "it costs the shooter their turn" is free only because of this. If the default is otherwise, add one
  line.
- **Drawing an item.** I treated "draws a pistol" as a step in the shared inventory module with no game
  state behind it. The game never knows whether a pistol is in hand, only that `shoot` was used.
- **Two kinds of removal.** `clear` (quiet, a capture) and `destroy` (plays the material's reaction).
- **Cue composition.** A cue as `{ sound, effect, at }`, with `at` a function of state and outcome. The
  brief says cues exist and can be replaced, not what one is made of or how it learns where to play.
- **Camera rigs by name**, and that camera position is per-surface view state the server never sees.
- **Duration strings** (`'30s'`) and `onTimeout: 'pass'`.
- **Not handled:** a full board with no winner. `resolve` would need a draw outcome; I left it out.

## (d) Where two ideas in the brief overlapped or pulled against each other

- **"Assume the default and write nothing" against "silence is a load error."** See (b) 1.
- **Room state's update function against effects.** Two ways to change something. I kept one.
- **Materials react, games interpret, cues never change state.** When the pistol hits a glass stone, three
  parts of the brief each have a claim: the material ("glass shatters"), the game ("your Game interprets
  the affordance"), and the cue (the sound and visual of a break). I let the game decide that the stone is
  gone and let the material supply only how that looks. If materials can change state by themselves, a
  marble stone might survive damage 30 and the assignment's rule would be false.
- **Triggers against `resolve`.** "Five captures wins" is exactly a trigger: a number meets a condition,
  raise an action. But triggers are described over metrics, and captures here is room state. Five in a row
  is not a number at all. So one of the two win conditions fits the trigger model, the other does not, and
  I wrote both as code in `resolve`. The door therefore cannot explain how the game is won.
- **A Room-scoped metric against room state.** `pente:captures` scoped to the Room and `score()` in state
  are the same number with two possible homes. I could not tell which the brief prefers.
- **Joining policy against `enter`, disconnect policy against `exit`.** The same question is asked twice,
  once as a policy and once as a core answer.
- **"Turn-based: nothing happens between moves" against a move timer.** A clock is something happening
  between moves. I put it inside the turn manager so the game stays turn-based.
- **Agents play any game against a 30-second clock.** In the transcript the agent spent 16 seconds on
  three informational commands. A slower model forfeits turns. The game cannot address this.
- **Controls against targets.** The brief has games declare buttons and what action each means. For a
  board game the buttons are the board, so I declared none and derived input from `target`.
- **Eliminated against resolved.** In a two-player match the loser is, in effect, eliminated at the moment
  the Room resolves. I answered `eliminate: na`, but another author could reasonably route the loss
  through elimination.

## (e) What I would change in the model to make this game simpler

- **Let a game name its kind and inherit the core answers.** Something like `kind: 'match'` that states,
  visibly, seat on enter, forfeit on exit, and "not applicable" for eliminate, acquire and vitality. The
  game is not silent, the loader can still check all six, and plain drops five lines.
- **Make every state change an effect, and call one rule-check after effects apply.** That removes the
  preview problem and the question of which channel to use.
- **Make targets a declared part of every action.** One declaration gives input, highlighting, refusal and
  text commands, and replaces the separate controls section for games played by pointing at things.
- **Give affordance use a declarable cost.** `endsTurn`, uses per match, a cooldown, as data beside the
  interpretation. Then the door can say "your pistol works here, once per match" before a traveler enters,
  the same way triggers let the door warn about health.
- **Let an outcome carry a reason and a place.** `{ winner, because, at }` would feed the text client's
  result line and the flourish without the cue recomputing the line.
- **Let win conditions be data where they can be.** If `captures >= 5` were a trigger on room state and
  `line(board, 5)` a built-in pattern, `resolve` would be two data entries, and the door and the text
  client's help could state the rules.
- **Decide who owns "breaks".** Say plainly that materials supply look and sound only, and that state
  changes come from game logic. Or the reverse. Either would have removed my hesitation over `destroy`.
- **Give timers a per-traveler allowance.** Set by the realm or declared by the client, so a text-client
  agent is not held to a clock designed for a thumb.
- **Ship a board kit in the piece library.** Grid, lines, rays, neighbours. Board games are a large share
  of what a family or friend group would ask for, and each one otherwise rewrites the same geometry.
