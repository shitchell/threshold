# Notes — party-prompt ("Punchline")

## (a) Line counts

Non-blank, non-comment lines, counted by hand (nothing was run).

| File | Lines |
|---|---|
| `plain.ts` | 25 |
| `personalized.ts` | 23 |

Of the 25 plain lines: 7 are the prompt list, 6 are the six core things, 1 is the import. The
game itself — what is asked, how it is voted, how it is scored, how it flows, what the megaphone
means — is 9 lines.

Of the 23 personalized lines, 10 are the reveal animation (9 to define the cue, 1 to install
it). The other three customizations (timer, rude-answer hook, audience half-weight) take 5
lines between them plus 2 for the blocklist. The remaining 6 are imports and the brackets of
the override.

## (b) The five biggest sources of boilerplate or friction

1. **The six core things are a quarter of the file and say almost nothing.** Three are `na`,
   one is `standard`, and the other two (`enter`, `resolve`) only carry information because I
   folded the join policy and the ranking rule into them. I also could not tell what `acquire:
   na` commits me to: "this game hands out no items" (what I mean), or "a traveler cannot
   receive an item while in this Room" (a trade from a friend, which I have no reason to block).

2. **The surface model does not describe a TV with eight phones.** The brief says a session has
   one primary surface that controls, plus companions. Here the TV controls nothing and belongs
   to no traveler, and each phone belongs to a different traveler and is that traveler's only
   surface. I assumed a traveler-less "stage" surface and wrote nothing. That made the file
   short, but the game has no word for "put this on the shared screen" versus "put this on the
   phone". It works only because `ask`, `poll` and `reveal` each know where they belong.

3. **Privacy is entirely implicit.** The assignment's hardest requirement — private input the
   others must not see — appears in my code only as a comment. `ask` seals its entries, and
   that is the whole story. The brief has no vocabulary for who may see which part of room
   state. The moment a game needs private state that does not come from an `ask` (a secret
   role, a hidden hand), I do not know what it would write. Rule 6 (an agent sees exactly what
   a player sees) depends on the same missing idea.

4. **The step pieces swallowed the "pure logic returns effects" model.** I never declared a
   room state type or an update function. The only game logic is the one-expression `score`.
   That is the brevity the brief asks for, but it means there are now two ways to write a game
   (a flow of step pieces, or state plus reducer) and I do not know how they meet. Anything off
   the script has no obvious home: a bonus when a vote is unanimous, a tie-break, "skip the
   vote if only one person answered" (I assumed a default for that one).

5. **Interpreting the megaphone needed four inventions in one line.** `interpret: { influence:
   vote.weight }` assumes: that a Game keys on the conferred quantity rather than the verb;
   that a conferral's operation (x2) can be applied to a target that is not a metric; that a
   step exposes a typed handle to a per-traveler number; and that "target does not exist right
   now" turns into "can't use that here". It also leaves a real rule undecided. I could not say
   "once per game" without writing code, so the megaphone works in every round and its holder
   has a standing advantage.

Smaller ones, still real:

- **Personalizing by deep merge is carrying hidden weight.** `plain.with({ steps: { answer:
  {...} } })` reads well, but it needs every step to have an id, and it needs a rule for when an
  override merges and when it replaces. I used object keys in `rounds(3, { answer, vote, reveal
  })` as ids, which makes key order meaningful.
- **The rude-answer hook can only be a toy.** Game logic is pure and does no I/O, so `accept`
  can check a word list and nothing more. A real filter calls a moderation service or a model.
- **The custom animation's duration matters to the server.** `reveal` is paced by the server,
  so it must know the cue lasts 1.2 seconds. But cues are supposed to be presentation that
  never touches state.

## (c) Things I had to invent that the brief did not cover

- A **flow of steps** as the main shape of a Game (`rounds`, `ask`, `poll`, `reveal`). The brief
  offers a turn manager and a ticked simulation; a timed, everyone-at-once phase game is
  neither.
- **Sealed entries**: data that is author-only until a named later step shows it.
- A **stage surface** with no traveler behind it.
- **Roles** inside a Room (`players`, `audience`, host). The brief has "spectate" as a join
  policy but not an audience that takes part. I also did not decide whether audience members
  are full travelers with inventories. In my sketch they are, so an audience member can use a
  megaphone (0.5 x 2 = 1 in personalized).
- **Randomness as data** (`draw(prompts)`). Pure logic cannot roll dice, and the brief does not
  say where random numbers come from.
- **Timers on steps**, with a default length and early finish. The brief says a timer can raise
  an action but not how one is declared.
- **A handle to step-local state** (`vote.weight`) that an affordance can be aimed at.
- **Use policy for affordances**: once per step, not consumed. The item definition says what an
  affordance confers but not whether using it spends the item, or how often it may be used.
- **A validation hook** (`accept`) that sits before an input becomes state. It is not an action,
  an effect or a trigger.
- **Game inheritance** (`plain.with(...)`) and overriding a step by id.
- **Keyframe cues** attached to a scene piece, and **named cue slots** published by step pieces
  (`"reveal.choice"`).
- **Who starts the game**: I assumed a host and a start button.
- **Where effects land in time**: I hung `then: score` on `reveal` rather than on `vote`, so the
  scoreboard does not spoil the reveal. That is a presentation concern deciding where state
  changes.

## (d) Where ideas in the brief overlapped or pulled against each other

- **"Silence is a load error" against "a game that customizes nothing should be nearly empty."**
  Both are stated firmly. The six lines in friction 1 are the cost of the first rule.
- **The six core things against the Joining and Room-state capabilities.** "Entering" and the
  join policies are the same subject. So are "resolving" and "when the Room resolves it reports
  an outcome". I merged each pair into one key; the brief presents them as separate ideas.
- **Metrics against room state.** The score could be a Room-scoped metric or a field of room
  state. I chose a metric because the scoreboard and the ranking bind to metrics. Vote weight
  is the same kind of number and I put it in step state instead. I have no principle for the
  difference.
- **Conditions against a temporary boost.** "Your vote counts double until this vote closes" is
  a short-lived status on a traveler. That is close to what a condition is, but conditions are
  described as things a traveler carries *into* a Game.
- **Triggers, follow-on actions and a step's `then`.** Three ways to say "when this happens, do
  that". I used only the third.
- **Controls against step inputs.** The brief's controls are joysticks and buttons mapped to
  actions. My inputs are a text box and a list of choices, and the steps supplied them. I
  declared no controls and no actions.
- **Turn-based against ticked.** Neither is right for a countdown that everyone watches. I wrote
  nothing and assumed timers work without ticking the game.
- **Cues never change state, but reveals are paced.** See the last bullet of (b).
- **Primary and companion surfaces against a shared TV.** See friction 2.
- **Pure logic against content moderation.** See the rude-answer bullet in (b).
- **"The Game interprets affordances" against "compatible by default".** If no party game
  interprets `influence`, the megaphone is dead weight in all of them. Compatibility by default
  would want some shared meaning for common conferrals inside common pieces: a `poll` could
  honour `influence` unless told not to. Then my `interpret` line would vanish, and so would the
  Game's say over it.

## (e) What I would change in the model to make this game simpler

1. **Let declarations answer the core six, and make the loader print what it inferred.** A
   `flow` plus a ranked metric already answers "resolve"; a join policy already answers "enter".
   Require an explicit word only where nothing else speaks. Or offer named profiles, so a party
   game writes `core: party` and overrides one entry. Also split "acquire" into "this Game gives
   items" and "items may arrive here".
2. **Make the stage a first-class surface kind**, separate from primary and companion: shared,
   owned by the Room, public state only. Then "phones are the controllers" is the normal case
   for a party Room, not a special reading of "companion".
3. **Make visibility a property of state**, with three or four named levels (public, mine,
   sealed-until, role-only). `ask` would then be a convenience over something a Game can also
   use directly, and the text client would get its "what can this agent see" answer from the
   same place.
4. **Name the step flow as the third timing model**, beside turn-based and ticked, and say how
   it sits on top of actions and effects: each step kind is a small reducer the framework
   ships, and a Game may drop to writing its own step as state plus update function.
5. **Pin down affordance use**: whether a Game keys on verb or conferral; what a conferral may
   be aimed at; and a small use policy as data (`once: "step" | "round" | "room"`, `spends:
   boolean`) that a Game can set next to its interpretation.
6. **Add a declared, non-pure gate** for inputs: a server-side check that may do I/O and may
   take time, runs before an action is accepted, and can only accept, reject or rewrite the
   input. It keeps game logic pure and makes real moderation possible.
7. **Give cues a declared duration and an optional text line.** The server could pace on the
   duration without treating the cue as state, and an agent on the text client would be told
   that something was shown.
8. **Give steps a display label separate from their id**, defaulting to the id, so the text
   client's verbs are not an accident of variable names.
