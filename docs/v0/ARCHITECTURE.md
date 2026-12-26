# Threshold v0 — architecture

Written 2026-12-26 by Claude (the architecture agent of the plan workflow), while the owner was asleep. Every choice here
that is not a library element is Claude's, and the owner has confirmed none of it. The `.gvp/` library is canonical
(`project:R8`); where this document and the library disagree, the library wins and this document is wrong.

- **The build contract** is `docs/v0/threshold.d.ts`: what a game author writes against, and what the package `threshold`
  must export. It is `docs/sketches/round-2/threshold.v2.d.ts` plus the decisions in section 2.
- **Ids** such as `v0:D52` are library elements (`cairn inspect <id> --no-registry`). `R1`–`R7` are the rulings in
  `docs/sketches/round-2/RULINGS.md`. "§7" means section 7 of `docs/sketches/round-2/SYNTHESIS.md`, and so for any §.
- **Milestones** M1–M5 are defined in section 3. Work is sized in tokens of written code, never in time. Words are
  used as in `GLOSSARY.md`; a **Game** is a Place of type `game` (`v0:D11`, `v0:D12`).

## 1. The shape in one page

**One authoritative server holds all state and runs all rules; a client only shows what it is told and sends what the
player chose. The text client, the browser and the stage are three renderings of the same three things the server sends:
a view, the commands possible now, and one event per applied effect.**

```
games/<id>/game.ts ──▶ loader ──▶ Realm ──▶ Room ──▶ spine: flow, clocks, what it raises, what it does by itself
library/ (items, materials…) ┘                │
   surface ──act──▶ intake ──▶ unit ──▶ batch (judge ▶ apply ▶ commit) ──▶ follow-ons ──▶ store
   surface ◀── view · commands · events ◀── projection (the one visibility rule, per surface)
```

- A Game is one plain object and a few pure rules. A **spine** (`rounds`, `turns`, a `world` kind) is a thick built-in
  piece that brings everything else. (`project:G3`, `project:U5`, R1)
- Every change to state is an **effect**: data a rule returns and one dispatcher applies. (`v0:P6`, `v0:D18`, `v0:D52`–`D55`)
- Each framework piece **prints itself** through one shared module, so no Game writes a line for the text client or the
  browser. Server, text client and browser are TypeScript and import the same modules. (`project:U7`, `v0:D60`, `v0:D4`, `v0:P8`)

## 2. Decisions on open items

**All eleven planner items of §8 are decided, the three the orchestrator settled are applied, the two left for the owner
have a working default he can flip, and the four deferred items stay deferred with their triggers.**

| # | Item (§8) | Decision | Why |
|---|---|---|---|
| 1 | R1: a spine may answer the core six | **Owner's.** Built as ruled. A server setting `requireWrittenCore` (default off) refuses any Game that leaves an answer to its spine, so the stronger form is a switch, not a rebuild. | `project:U4`. The seam costs about 300 tokens, and the question is flagged for him. |
| 2 | Does a borrowed-health Game borrow ammunition? | **Settled by the orchestrator: no.** Item costs are real unless the Game waives a verb's cost with `free`. | `v0:D9`, R4, `project:P8`. |
| 3 | Arriving with 0 health | **Owner's.** v0 keeps what `v0:D46` says: the door warns, the traveler confirms, the trigger fires on entry. The hall cannot heal. The loader refuses a Game whose respawn would leave real health at zero. | No v0 Game uses real health unless it writes `mode: 'real'`, so this cannot bite before he answers. A third `vitality` word is the seam. |
| 4 | Who gets the public view | **Settled: it is a setting of each surface.** The stage shows only it. A text client always gets it. A browser surface shows it by default when the Room has no stage, and the person can switch it either way. | R7 as amended: a player in another house cannot look up at the TV. |
| 5 | The name `cards` | **Settled: renamed `placards`.** | It misled both card-game authors. Breaks `_proof-v2/hub` (one word). |
| 6 | Checked names | **The loader checks every name; a generated file makes the compiler check three families.** A name that changes a rule or state and resolves to nothing **refuses** the Game. A name that only changes presentation (cue, sound, `look`, style, asset) **falls back and warns**. An `on` key that nothing declared raises, or an `interpret` key that nothing installed confers, warns. `threshold names` writes `games/threshold.names.d.ts`, which fills the contract's `Names` interface for `item`, `piece` and `rig`. Every refusal names the nearest valid id. | `v0:D49` (cannot run as declared → does not load); `v0:D44`, `v0:D45` (a missing cue or asset must not break a Game); `v0:P11`; `project:P15`. Materials, cues and conferrals stay strings because a Game may add its own. The seam was tested: 7 wrong ids gave 7 errors, and 5 proof games still passed with names generated. |
| 7 | Rounding of translated amounts | **Never round an amount.** Fractions are real: 30 on a ceiling of 1 takes 0.3 of the heart. The stored value keeps full precision. After a write, a value within one part in 10⁹ of its range from a bound is set to that bound; this removes float error and nothing else, so three one-heart hits on three hearts leave exactly zero. A display may round but never shows a value above zero as zero. | `v0:D37` (never round the stored value), `project:P17`, ruling row 4 (zero means zero). A Game that wants whole-heart hits writes one `interpret` rule (`project:P8`). |
| 8 | Sealing | **`ask` and `poll` steps are sealed.** What the step itself changes about a traveler is applied at once, shown at once to that traveler, and shown to everyone else when the step ends. | The scoreboard must not tell the Room who was right. State is real at once, so rules and `by-score` see it. Seam: a `sealed: false` step option. |
| 9 | The dry run | **One function: run an action against the present state inside a transaction, then roll it back.** The door uses it to word a meaning that is a rule ("for example: guesses +1") and to say what entering or being eliminated would do. The command list uses it: a command that would be refused is not listed; sent anyway, it is refused with its reason; `look --all` lists the hidden ones with reasons. | Rules are pure (gap 17) and the dispatcher already has all-or-nothing batches. `v0:D46`, `project:P11`. Detail in 4.3. |
| 10 | Text players and time | **`go to` is a pilot inside the world kind**: it feeds the body the inputs a controller would, jumps gaps, avoids every hazard it can, and stops short of one it cannot, saying which. Any surface may use it. **A named shot is resolved exactly like a pointed one**: cover, range and a moving target can make it miss; there are no dice. **The clock allowance** (`textAllowance`, default `10s`) starts a text traveler's step or turn clock late by that much. No pause in a shared real-time Room. | R5, `project:U7`. A server-side pilot has exact timing and also gives the browser tap-to-walk. |
| 11 | Order inside one tick | **Player actions first, in arrival order; then what the world raised, in seat order starting one seat further on each tick.** Under `tick-start`, rules see the tick-start state, effects still apply in order to the one real state, and follow-ons run after all of the tick's actions. A contested item still goes to one traveler. | `v0:D55`, `v0:D52`. Rotation is deterministic, fair over time and one line to test. |
| 12 | Creatures | **A creature never runs code. It confers on a traveler when its world kind says so.** In `text`: after each act a traveler makes in its place, on that traveler, as a follow-on; its health is one shared value; nobody waits for anybody. In `side-view`: on touch. Pursuit belongs to `first-person` and is not built. | `v0:D52` (whatever is not a player raises actions as a player does), `project:P13`. |
| 13 | `fx.patch` at run time | **The dispatcher checks every patch against the shape of the declared state**: an unknown key or a value of another type fails the action, loudly. An object that is empty in the declared state is an open map. State pieces change only through their own builders. | The compiler misses one case (§6). `project:P2`. |
| 14 | Small rules | **Rematch** keeps Room, code, seats and watchers, resets what the Room owns, and under `turns` moves the seat order on by one. **A lobby** starts when the minimum is in and anyone in it says `start`, or by itself at the maximum; nobody hosts. **Two hubs**: the Realm's `hub` setting picks; unset, the only unlisted Game, else the first by id with a warning. **`exchange`** needs reach by the world kind's rule. **A step is not held open by an item**: it ends when nobody can make the step's own act. **The minting cap** counts real items one traveler takes from one Game's declared stock per day (`mintPerTravelerPerDay`, default 100; loaners not counted). | Each is the simplest rule that needs no host, no extra command and no waiting on a player who chooses not to act. A per-Room cap would not stop farming by replay (`v0:D38`). |
| 15 | One home or two for a step's rules | **Keep both; they differ in scope.** `Step.on` answers only while that step runs; the Game's `on` answers in every step. Written in both, both run, the step's first. | It matches `Step.interpret`, and it is the only way two polls can answer `right` differently. Breaks no sketch. |
| 16 | `fx.raise` and `v0:D53` | **Keep `fx.raise`.** Read D53's "declared triggers" as "declared raisers": a trigger, a spine's own moment, or an `fx.raise` in a committed effect list. A state change never raises anything by itself. It counts against the follow-on budget. | It keeps D53's reason (no mid-batch cascade) and departs from its letter, so D53's wording should be amended (N14). |
| 17, 18, 19 | A top-down world kind; state with an owner beyond `deck()`; a deal as a round | Deferred, each with its trigger. | Triggers, in that order: the first driving or top-down Game; the first hidden-information Game that is not cards; the first `turns` Game that needs the late-join boundary. |
| 20 | A fresh author for v2's new parts | Deferred. | Trigger: before M3 starts, one agent that saw neither round writes the card game and the sidescroller against `docs/v0/threshold.d.ts`. |

## 3. Package layout

**One pnpm workspace: five packages (four in M1) and two content folders. The old `packages/` directory is deleted as
the first act of the build; nothing is carried over in place.** (`v0:D4`, `v0:P8`, `v0:D36`, `v0:D60`, `me:code-common:CR3`)

```
modules/
  threshold/   name `threshold` — the authoring package: game, extend, int, budget, flag, board, deck, fx.
               Constructors that return plain data. Its types ARE the contract (below).
  shared/      @threshold/shared — pure TypeScript, no node and no DOM; imported by server, text and web:
                 ids · units (the one units layer, v0:D48) · wire/ (every message as a Zod schema; the codec, v0:D32)
                 view/ (what a surface is told: blocks, commands, events, door card) · words/ (how each piece prints, 6.1)
                 commands/ (parse a typed line, format a command) · client/ (session and connection over an injected socket)
  server/      @threshold/server — node: config, node (Realm/Place/Room), loader/, dispatch/ (intake, unit, batch,
               effects/<name>.ts, follow-ons, dry run), metrics/, items/, conditions/, rooms/, surfaces/, spines/,
               store/ (interface, memory, orm), transport/ (ws, memory)
  text/, web/  @threshold/text — node: the text client · @threshold/web — the browser client; arrives at M2
library/       shared content, found by folder (v0:D45): items/ materials/ pieces/ cues/ conditions/
games/         one folder per Game; the folder name is the Game's id; game.ts default-exports it
bin/threshold  one entry: serve · check · names (server) and every client command (section 6)
```

- **The contract cannot drift from the code.** `modules/threshold/index.d.ts` is generated from `docs/v0/threshold.d.ts`
  by removing the `declare module` wrapper; a test fails if they differ, and a conformance file assigns the implementation
  to the contract's types. Games are compiled against the contract with `lib: ES2022` and `types: []`, so a rule has no
  DOM, no `console`, no timers and no node. (`project:P2`, `project:P15`)
- **No build step for server or text**: both run under `tsx`, and a Game is loaded with `import()`. The web client is
  built with Vite. Tests run under Vitest. Compiler settings are the repository's `tsconfig.base.json`.
- **A variant is its own Game**: `games/trivia-hearts/game.ts` imports `../trivia/game` and calls `extend`.

**Milestones** (the planner may cut them differently; the order of spines is R6's):

| | Delivers |
|---|---|
| M1 | The text-first slice of section 11, with an in-memory store. The build stops here for the owner's go-ahead. |
| M2 | Persistence (4.10); the browser client for what M1 built, with the stage; `threshold names`. |
| M3 | `turns` and `board` (Pente), text first, then web. Before it starts: open item 20. |
| M4 | `side-view`: the tick loop, bodies, the pilot, `tick-start` judging proven in a ticked Room. |
| M5 | The walkable `hall`, the `placards` layout, `exchange`. v0's suite is complete. |

## 4. The server

**One node process serves HTTP and WebSocket on one port, holds every Realm in memory, and writes each committed unit to
a store. Nothing below runs in a client.** (`v0:D2`, `v0:P5`)

Settings live in `threshold.config.ts`. v0 creates one Realm (the locked LAN Realm of `v0:D11`); every id is already
scoped by Realm, so more Realms are data, not a redesign. A Realm's settings are stored as its node's shared state and a
Room reads them up the tree: that is `v0:D34`'s read-up tree, built as part of the node model. Realm, Place and Room
are nodes, each with `{ id, type, tags }` and a shared-state bag (`v0:D12`).

**The settings system is `docs/v0/SETTINGS.md`** ("SETTINGS"; decisions N18–N27; built by PLAN's phase M1-P6): one
registry in which every setting is declared once, a value decided by the nearest layer (a Room, its Game, the Realm,
this file, the default), entries that hold only under a condition, holds such as `pin.traveler.health`, a Game's own
settings, and the text client's `threshold settings`. The table below is its seed: SETTINGS section 2 has the whole
list, and section 10 says, for every default Claude chose, which setting now controls it or why none does.

| Setting | Default | Meaning |
|---|---|---|
| `textAllowance`, `textLease` | `10s`, `120s` | clock allowance for text surfaces; how long a one-shot text session keeps its seat (6.4) |
| `hub`, `grace` | the only unlisted Game, `30s` | which Game a traveler lands in; how long a disconnected surface keeps its place before the spine's away rule applies |
| `followOnBudget` | 1000 | follow-on batches allowed in one unit (`v0:D53`) |
| `mintPerTravelerPerDay`, `inventoryCapacity` | 100, `40L` | item 14 (0 = no cap; may be set per Game); every traveler's root container (`v0:D47`) |
| `conditions`, `wire` | `{}`, `json` | Realm policy per condition: `'on'` makes it act unless a Game refuses (`v0:D41`); `v0:D32` |
| `requireWrittenCore`, `refusedGameStopsBoot` | false, false | item 1; `project:U4` leaves the second to configuration |

### 4.1 The loader

**The loader turns a game file into a loaded Game or a refusal with reasons, and prints the same table either way.
`threshold check <game>` runs it without a server, after running the compiler against the contract.** (`project:U4`, R1,
`v0:D17`, `v0:D49`, `v0:D50`, `project:V10`)

1. Import the file and validate the definition's shape with a Zod schema.
2. **Resolve the spine**: at least one of `world`, `rounds`, `turns`, or refuse. A world with `rounds`: `rounds` answers
   enter, eliminate and resolve, and the world answers the rest.
3. **The six core answers**: for each, `core` if written, else the spine's. Refuse when an answer is `WRITE IT` and
   unwritten, or when two pieces contradict (`out-until-next-round` without `rounds`; a respawn that a dry run shows
   leaves real health at zero).
4. **Refuse what v0 does not build**, naming the piece and its trigger (section 9), and, until its milestone, what
   a later milestone builds (section 11, "Refused in M1, built later").
5. **Resolve every name** (item 6). An action key must not collide with a spine's verb or a stock command.
6. **Register metrics** (4.5) and check each use against its kind: `costs` names a number; a `Test` uses `is` on a flag
   and `atMost` / `atLeast` on a number; `renew: 'round'` needs `rounds`. A misuse refuses the Game (`v0:D49`). A shared
   metric declared elsewhere under the same name with another type is a warning (`v0:D51`).
7. **Compute the static door card**: what library pieces and conditions bring, in the Game's units; placed items
   counted; loot tables; each stock meaning in words.
8. **Print the table**: the spine, the six answers and where each came from (spine or `core`), every unresolved name,
   the amounts, the powers it `needs`, the cues and assets found by folder, and the door card. A refused Game stays in
   the catalogue as a sealed door with its reasons (4.11); refusal is per Game.

**One refusal, one code.** The loader runs every step it can and lists every reason, but a refused Game carries one
code: that of the earliest step that refuses it — `no-spine` at step 2; `core-unwritten`, then `contradiction`, at step
3; `not-built` at step 4; `unknown-name` at step 5; a misused metric at step 6. A check that needs a piece that is not
built yet is skipped, and step 4 then refuses the Game as `not-built`: an unbuilt spine is not asked for its answers,
and an unbuilt `respawn` is not dry-run. So until M4 builds `respawn`, the refusal for a respawn that leaves real health
at zero is reached only by a unit test of step 3, never through `threshold check`.

### 4.2 Realm, Rooms, admission

**A Room is one live instance of a Game with its own state, queue, clocks and dice. A traveler is in exactly one Room at
a time, and the hub is a Room like any other.** (`v0:D11`, `v0:D12`, `v0:D20`, `v0:D34`, `v0:D57`)

- **Admission** has `v0:D20`'s two axes: `room.many` (one Room, or several at once) and `core.enter` (`lobby`, `seat`,
  `anytime`, `watch`). `room.keep` says how long a Room lives. Lifecycle: `lobby → playing → resolved →` rematch or closed.
- **Join** by the Game's door, by a join code (four letters, unique among the Realm's live Rooms) or by a link. The
  powers a Game `needs` are granted by Realm configuration, by default to the hub.
- **The entry handshake** (`v0:D46`). `door` returns the door card for this traveler, with a warning for each trigger
  their present values would fire. `enter` is refused without `confirm` when there is a warning. Entering is an action:
  missing metrics are created (`v0:D57`), `on.enter` runs, triggers are checked. It applies however the traveler arrives.
- **Presence** per traveler: `playing`, `watching`, `away`, `gone`. A disconnected surface is held for `grace`; then the
  spine's rule applies (`Turns.away`; a `rounds` step stops waiting; a body is parked). Room-scoped values last until the
  Room ends, and a returner is put back as they left (`v0:D57`). Leaving raises `exit`; Room-only things drop where the
  traveler stood, and the traveler lands in the hub.
- **Clocks and dice.** Step, turn and condition clocks are timers that raise actions. Every random draw (`draw`,
  shuffles, loot) comes from one seeded generator per Room, so a test can fix the seed.

### 4.3 Intake and the dispatcher

**Every action passes through one queue per Room and is applied by one dispatcher, exactly as `v0:D52`–`D55` decided.
Nothing else writes state.**

**Units.** A Room runs one unit at a time, to completion, before the next begins (`v0:D52`). By default a unit is one
action and every follow-on it causes. Under `room.judge: 'tick-start'` a unit is all of one tick's actions, then all
their follow-ons (`v0:D55`). Whatever is not a player raises actions as a player does: a clock, a condition's tick, a
spine's own moment, the world's simulation step. A simulation step is never one batch; each thing it raises is its own.

**One action is one batch** (`v0:D52`, `v0:D18`):

1. **Gate.** The message comes from the session's primary surface (4.9); the traveler is playing, or the spine admits a
   watcher's act (`audience`); the spine allows it now (their turn, an open step); it is one of the Game's `actions` or
   the spine's inputs; `when`, `target`, `holding` and `choose` hold. Otherwise it is refused: nothing applies and only
   the actor is told, in the stock message or `refusal`.
2. **Judge.** Build a frozen context from the state (the present state, or the tick-start state) and call the rules:
   the spine's own behaviour, then the `on` rules that add to it; for an item use, the chain in 4.6. The result is one
   list of effects in the order emitted.
3. **Apply.** Inside a transaction, apply each effect in order. Each ends in one of three recorded outcomes (`v0:D54`):
   **applied**; **not applicable** — the target lacks what the effect acts on, it does nothing and the batch carries on;
   **failed** — the target has it but a precondition is not met, and the whole batch is undone. `fx.must(…)` turns
   not-applicable into failed. `fx.attempt(…)` is best-effort: its group applies all-or-nothing by itself and its failure
   undoes nothing else. `fx.refuse` refuses the whole action. Each effect type is one file that states which of its
   conditions mean which outcome. A write to a metric the Game neither owns nor declared as shared fails (`v0:D38`); a
   patch is checked against the declared state (item 13). From M1-40, after the batch's own effects and before the
   commit, the dispatcher's hold pass may append one `set` for each value the Realm holds (SETTINGS 7; N23).
4. **Commit and report.** On success the batch commits. Every outcome is recorded, in the log and as events to each
   surface that may see it: nothing is silent. How a failure is shown is the Game's choice (`messages`, `refusal`, a
   cue); the framework's message is the default.

**Follow-ons** (`v0:D53`) never join the batch that caused them. After it commits, the dispatcher queues, in order: each
`fx.raise` in the list; each trigger whose test the batch made true; the spine's reactions (a creature's answer, a step
or turn ending, `until`, `resolve`). Each runs first come first served as its own batch, judged against the state at
that moment. A follow-on that fails is undone alone and never undoes its cause. A chain is never cut off at a depth.
Instead a unit may run `followOnBudget` follow-ons, and one more is a bug: the whole unit, the original action included,
is undone, an error is logged and raised as a diagnostic, and the actor is told nothing happened.

**Order** (`v0:D55`, item 11). Arrival order by default: each action is judged against the state the one before it left.
Under `tick-start`, every action of the tick is judged against the tick-start state, then the effect lists apply in
order (players' by arrival, then the world's by rotating seat order). An effect whose target is gone is not applicable
(`fx.take`) or failed (`fx.move`), as always. The option is a parameter of the unit, built in M1 and proven there by a
dispatcher test (two travelers shoot each other in one unit and both go out); M4 proves it again in a ticked Room. No
v0 Game depends on it.

**The dry run** (item 9) is steps 1 to 3 followed by a rollback. It is safe because nothing interleaves with a unit.

- *Commands.* A Game action is listed when its dry run is accepted (an empty effect list is accepted: a pass). An item
  use is listed when its dry run applies at least one effect. For an action with more than twelve targets, one dry run
  with the first target stands for all. Lists are computed when a surface asks or its view has changed; in a ticked
  Room at most twice a second per surface.
- *The door.* A stock meaning prints in words. A rule is run with the entering traveler as `who`, the first legal target
  (or a stand-in) and the live Room's state (or the initial state); its effects print in "would" form after "for
  example", and an empty result prints "depends on the moment". `on.enter`, `on.eliminate` and each trigger that would
  fire are dry-run the same way, so the door can say "you drop all you carry".
- *Purity.* Contexts are deep-frozen. With `THRESH_STRICT=1` (set in tests) every rule is called twice, and a difference
  between the two effect lists is a diagnostic.

### 4.4 Triggers

**A trigger is data — a test on one traveler's metric and the action to raise — so it can be read without running Game
code.** (`v0:D46`) It is checked on entry (once, if the test is already true) and after any batch that wrote the tested
metric; it raises when the test **becomes** true, not again while it stays true (N15). Writing `vitality` brings one
built in: health at most 0 raises `eliminate`. The handshake reads the same data to warn before entry (4.2). `When`
predicates (`everyone`, `anyone`, `everyoneAt`) are checked after every applied action, for `until` and `resolve`.

### 4.5 Metrics

**A metric is a per-traveler value with a declared kind, a scope and an owner. The registry of definitions is
append-only, and a value that travels is stored in one canonical form.** (`v0:D37`–`D39`, `v0:D49`, `v0:D51`, `v0:D56`,
`v0:D57`, `v0:D59`, `project:P17`)

| Kind | Made by | Supports | Stored as |
|---|---|---|---|
| bounded | built-in `health` | add, set, compare; a Game's `ceiling` | a number on the canonical range 0–100, full precision |
| count | `int()`, and `score` | add, set, compare | a whole number |
| budget | `budget()` | as count; a spend from an empty one **fails** | a whole number ≥ 0 |
| flag | `flag()` | set, `is` | true or false |
| length | built-in `height` | add, set, compare | metres; shown through the units layer |

- **Each kind is one module**: its checks, operations, translation and text form. An operation the kind does not support
  is a type error where the compiler can see it and a load refusal otherwise (`v0:D49`).
- **Identity and ownership** (`v0:D38`, `v0:D51`). Built-ins can only be used. A Game's own metric is `<game>:<name>`,
  written only by its owner. `scope: 'shared'` asks for the Realm's metric of that name and kind; two Games share it
  only when both match. From M1-40 one more writer exists: the Realm, for a hold its owner set, and for that origin
  alone (SETTINGS 7, "Who may hold what"; N24; `holdsReach: shared` takes it away for a Game's own metrics).
- **Scope decides where the value lives** (`v0:D15`, `v0:D57`): `room` in the Room, gone when it ends; `game` on the
  traveler, for this Game; `realm` and `shared` on the traveler, for the Realm. `score` is a `room` count every Room gets.
- **Translation** (`v0:D37`, item 7). A Game with `ceiling: 3` reads and writes hearts; the dispatcher multiplies by
  100/3 at the edge and stores the canonical value. Nothing is rounded; float error is snapped at the bounds only.
- **The registry** (`v0:D39`). `declare()` adds a definition and never changes or deletes one; a change of meaning is a
  new definition that supersedes the old. A traveler's value for a metric whose Game is gone is kept. The registry is
  durable from M2 and rebuilt at boot in M1.

### 4.6 Items, inventory, containers

**There is one definition per item, one instance per real thing, and every instance is in exactly one container. Moving
is the only way an item changes hands; nothing is ever copied.** (`v0:D7`–`D10`, `v0:D29`, `v0:D47`, `project:U2`, `project:U6`)

- **Definition**: `library/items/<id>/definition.json` — name, tags (a tag may imply others: apple → food), affordances
  (a verb and what it confers), dimensions and mass in metric, material. Unknown keys are kept (`v0:P11`). No per-Game
  patches (`v0:D9`). **Instance**: an `instanceId`, its type, its own state (quantity, rounds loaded), its container.
- **Container** is a capability on an instance, not a new kind (`project:P13`): what it accepts, by tag, and a capacity
  by volume or mass. Three roots: each traveler's **inventory** (Realm-scoped, shown in every Game on every surface,
  never hidden), each Room's **world container** (what lies in the world), each traveler's **mailbox** (4.8).
- **A Game sees an item only as a `Thing`** (`is`, `id`, `kind`, `name`, `contents`), so it cannot choke on a field it
  did not ask for (`v0:D8`).
- **A verb owns its mechanics** and is framework code: `consume` uses the instance up; `shoot` spends a loaded round and
  takes an aimed target. An affordance whose verb the server does not know is inert, with a warning. `free` waives the
  cost here (item 2).
- **What a use means**, in order: (1) `refuse` by verb, tag or item id gives the can't-use message and spends nothing;
  (2) for each conferral, the running step's `interpret`, else the Game's, else the unasked meaning — `damage` hurts a
  thing with health and strikes one without, `vitality` heals where health applies, a conferral named after an honoured
  condition afflicts it (R3); (3) if nothing would apply, the can't-use chain — the Game's words, the item's own,
  `messages.cantUse` (`v0:D19`) — and nothing is spent; (4) otherwise one batch: the verb's mechanics, then the effects.
- **A blow** (`fx.strike`) is decided by the thing's material (`v0:D43`): `library/materials/<id>` states the reaction
  and the line it prints ("The glass shatters."). **Acquiring** follows `core.acquire` and can fail (`doesNotFit`).

### 4.7 Conditions

**A condition is carried always and acts only where one policy function says so; its clock runs only there.**
(`v0:D31`, `v0:D40`, `v0:D41`, `v0:D58`, `project:U6`)

- **Definition**: `library/conditions/<id>/definition.json` — name, what each tick confers (canonical amounts), an
  optional duration. It lives on the traveler at Realm scope.
- **One policy chain** (`v0:D41`): `acts(game, realm, condition)` is the Game's declaration (`true` or options: acts;
  `false`: refused), else the Realm's `conditions` policy, else dormant. A later binding level is one more link.
- **Where it acts**, each tick is a raised action and its own batch: it confers on its holder through `interpret`, so
  `damage` is a hurt in the Game's units. `pace` sets the clock: one tick per act of the holder in a text world, per
  round under `rounds`, per turn under `turns`, the condition's own interval in a real-time world. What remains is
  stored in ticks (`v0:D58`). Where it is dormant nothing counts down. `endsOn` ends it here.

### 4.8 Health modes, minting, the mailbox

**Health is real or borrowed, and the door says which. Real items come only from declared data, under a Realm cap. A
grant that does not fit waits in a mailbox and is never dropped.** (R2, R4, `v0:D56`, `v0:D57`, `v0:D29`)

- **Real**: the traveler's one `health`, translated by the Game's ceiling; what happens follows them out. **Borrowed**:
  a Room-scoped bounded metric that this Room treats as `health` — it starts at the ceiling, items heal it, the HUD and
  the door show it, nothing is written back, and nothing is clamped on leaving. **Default**: real if the Room is kept
  forever, otherwise borrowed. Where vitality is `na`, hurt and heal are not applicable and health is still shown. A
  thing's `health` (a creature, a breakable) is a Room value of that thing.
- **Minting.** Only `ThingDef.item`, `Loot`, `items.lend` and `items.prize` create an instance, in the Room's world
  container; the door counts what could be gained. `fx.give` and `fx.move` take existing things. The cap counts what a
  traveler takes out of that stock; at the cap the take is refused and the item stays.
- **The mailbox** is a container with no capacity, one per traveler per Realm. `fx.give` puts there what does not fit;
  `mailbox` lists it and `claim <item>` moves it when there is room.

### 4.9 Surfaces

**A surface is one connection. It has a privacy and a role, and exactly one surface of a session may control.**
(`v0:D14`, `v0:U1`, `v0:D13`, R7, item 4)

| Surface | Privacy | Role | Sees | Sends |
|---|---|---|---|---|
| a traveler's own (browser, text) | private | primary | their own view; the public view if its setting says so (text: always) | actions |
| companion | private | companion | its session's view, as data | nothing that changes state |
| stage | public | none; owned by the Room | the public view only | nothing |

- **The invariant has two checks** (`v0:U1`): no session holds two primaries, checked atomically wherever a role is
  assigned; and no state-changing message is actioned unless it came from the session's primary, checked at intake. The
  model holds "the set of primaries" with at most one member, so the number can change later. From M1-36 a settings
  command that writes the Realm's, a Game's or a Room's layer passes this check like any other message when a
  session's surface sends it; one sent with the owner key on an owner connection, which belongs to no session, is the
  Realm owner's act and is checked by the key (SETTINGS 3, "Which connection may send a settings command"; N26).
- **Roles and handoff.** A connection says in `hello` which role it asks for (section 5): `threshold do`, `play` and a
  browser ask for primary; `threshold watch` asks for companion. A connection that asks for primary gets it only when
  its session has no primary connected; otherwise it attaches as a companion, and `welcome` says so. One that asks for
  companion is never primary by arriving. A companion becomes primary only by sending `takeover`; the server demotes
  the old primary in the same step and tells it. Nothing is promoted silently. `takeover` is the one command the
  server offers a companion, so the text client sends it like any command (`threshold do --as NAME takeover`).
- **Between one-shot commands** a text session has no primary connected. `textLease` (6.4) holds its seat, not the
  role: its next command asks for primary again and gets it at once. A `watch` that attached in the meantime asked for
  companion and stays one, so it cannot take the role from the agent it follows.
- **The companion seam** ships in M1 and is proven there: `threshold watch` attaches as a companion and a test shows its
  writes rejected; second-screen features are not built (`v0:D14`). **The stage** joins a Room by its code, belongs to
  no session and controls nothing; a Room may have several.
- **Projection.** One function, `project(room, surface)`, decides what every surface is told. It is the only place that
  knows `visible: 'owner'`, sealed steps, hidden hands and private lines, so two clients cannot disagree about who sees what.
- **Identity** (`v0:D13`, `project:U1`): a session id and secret minted on first contact, and a changeable name. No
  account, and no merging of sessions.

### 4.10 Persistence

**Everything goes through one `Store` interface. M1 implements it in memory, so a restart forgets everything and the
server says so when it starts; M2 adds the ORM. One committed unit is one store transaction, so a unit is durable as a
whole or not at all.** (`v0:D30`, `v0:D52`)

- **ORM: Drizzle, with SQLite locally and Postgres in production** (N16). The schema is TypeScript, with no generated
  client to go stale. There are no migrations in v0 (`me:code-common:CR3`): the schema is created fresh.
- **Persisted**: Realms and their settings; sessions and names; each traveler's metric values; the metric registry
  (`v0:D39`); item instances and containers; conditions; the minting ledger; Rooms kept `forever` (state, world container,
  seed). Other Rooms end at a restart and their travelers land in the hub with what they carry.

### 4.11 Load diagnostics

**Every load error and warning is kept in one list that any client can read, not only in the log.** (`v0:D50`) An entry
has a level, a Game (if any), a code, a message and a hint. The loader writes them; so do a runaway chain and a slow
tick. The hub shows a refused Game as a sealed door with its reasons, and a notice that opens the list (the power
`server.status`). The text client prints one line on connect and has `notice`. The browser's form is decided at M2; a
toast that opens a page was the owner's first idea.

### 4.12 Units

**Every physical quantity and duration passes through `shared/units`, and nothing else converts.** (`v0:D48`) It parses
unit strings (`'20s'`, `'10min'`, `'25kg'`, `'40L'`, `'1000m'`) into metric numbers and formats a number for a viewer's
setting, metric or imperial. Storage is metric. Formatting happens at the client's edge, because the setting belongs to
the viewer (`project:P17`). `height` is the metric that exercises it (`v0:D59`).

## 5. Wire protocol and codec

**One WebSocket per surface carries plain-data messages. Each message is declared once as a Zod schema in `shared/wire`,
and one encode/decode pair is the only place bytes are made.** (`v0:D32`, `v0:P5`, `v0:D33`)

- **Codec.** `THRESH_WIRE=json|binary` switches the whole wire. v0 ships JSON; binary (MessagePack) is the seam and is
  not built. Schemas keep unknown keys (`v0:P11`). `hello` carries a protocol version, and a mismatch is refused in
  plain words; there is no compatibility layer (`me:code-common:CR3`).
- **The server never parses typed text.** A client sends a structured `act`; a tap in the browser and a typed line in
  the text client produce the same message.
- **`seq` and `done`.** Every client request carries a `seq`. When its unit has run to completion, follow-ons included,
  the server sends `done { re: seq }`. A one-shot client prints everything up to `done` and exits. **`rev`** is the
  Room's count of committed units; views, command lists and events carry it.
- **Netcode tier** (`v0:D27`): Rooms with no tick send on change; ticked Rooms (M4) send at tick rate. Views are sent
  whole in M1; sending differences is a seam (`v0:P14`). Prediction is not built.

| Client → server | Carries |
|---|---|
| `hello` | protocol version; session id and secret (absent on first contact); name; surface `{ kind: text / browser / stage, role: primary / companion, publicView, units, layout }` — `role` is the role asked for (4.9); a stage sends none |
| `takeover`, `door` | a companion takes the primary role (4.9; the mailbox's `claim <item>` is another thing, a stock command); a Game, a Room or a code → the door card for this traveler |
| `enter` | a Game, a Room or a code; `as: play / watch`; `confirm` |
| `act` | `seq`; `{ name, item?, target?, choice?, text? }` |
| `input` | real-time controls (M4): axes and buttons |
| `answer`, `leave`, `setting`, `ping` | yes or no to an `fx.ask`; the rest as named |

From M1-35 and M1-36 the wire also carries the settings system (SETTINGS 9, "On the wire"): a request `settings` with
its reply as data; `setting` widened to carry a layer, a condition and a removal; and `hello` widened to carry the
owner key, and to come with no session from an owner connection (SETTINGS 3).

| Server → client | Carries |
|---|---|
| `welcome`, `card` | session id and secret, the traveler, the role granted, the Realm, a count of diagnostics; a door card |
| `view` | `rev`; a list of typed blocks (6.1) |
| `commands` | `rev`; a list of `{ name, label, slots: [{ slot, options or count }] }` |
| `event` | `rev`; Room time; kind; data; any wording the Game supplied; audience (you, or the Room) |
| `done` | `re`; accepted or refused; the reason |
| `ask`, `diagnostics`, `bye` | as named |

## 6. The text client

**The text client is a full player with no screen: everything a browser shows it prints, and everything a browser lets
a player do it accepts as a typed command. A Game writes nothing for it. It is also the test harness, and the way an
agent plays beside a person.** (`project:U7`, `v0:D60`, R5, round-1 synthesis §6)

### 6.1 How every piece prints itself

**`shared/words` is the one place where a framework piece becomes text, and a piece with no entry there fails the
build.** The server uses it for logs and the door's wording, the text client prints it, and the browser uses it for its
event feed and its accessible labels.

| Piece | Its words | Example |
|---|---|---|
| Effect type (26) | one line per applied effect, told to "you" or by name | `score 0 → 8` · `You take the lantern. It is yours: it leaves with you.` |
| Metric kind, HUD module | a value in the viewer's units; one line per module, its options applied (`steps`, `lost`, a named style) | `guesses 1` · `height 1.8 m` · `health 80/100` · `wounds 2 of 5` · `carrying: apple, pistol` |
| Spine block, state piece | a layout of lines; for a state piece also a line per builder | the round header, a place, a board grid, the doors · `places a stone on J10` |
| Material, cue | a material's reaction to a blow; a cue's `text` with `{who}` and `{target}` filled (none means silence) | `The glass shatters.` · `Ada: "Last card!"` |
| Condition | a status line | `poisoned: 1 heart every 10s` |
| Refusal | a stock message built from names, or the Game's wording | `No guesses left.` |
| Core answers, door card | the six in words; gains; what each carried item means here; warnings; live Rooms | 6.5 |
| Outcome | the result block, with `because` | `RESOLVED — everyone wins. The iron door swings open.` |
| Clock, diagnostics | seconds left, on the header and after every command list; the `notice` block | `[14s left]` · `1 server warning` |

A **view** is a list of typed **blocks** that the spine produces and `project` filters: for `rounds`, a header, the
question, the choices, progress, the reveal table and the scores; for `text`, the place, what and who is here and the
exits; for every Game, a status block (the HUD modules as lines) and the inventory. Each block kind has a schema in
`shared/view`, a layout here and, from M2, a component in `web`. Words are made at the client's edge, so "you", names and
units are the viewer's.

### 6.2 Commands

**The server derives the command list from what is declared; the client only matches a typed line against it.**

- **Sources**: (1) the spine's inputs possible now — a step's key or `label` with a choice or text (`guess saturn`,
  `write …`), a world's verbs (`look`, `go north`, `examine`, `take`, `drop`); (2) the Game's `actions`, by key, with
  legal targets from `target`, listed only while `holding` is carried, `when` is true and the target is in reach, plus a
  second word for `choose`; (3) item verbs — the inventory crossed with what each use would mean now (4.6); (4) the
  stock commands `inventory`, `mailbox`, `help`, `leave`, and in the hub `door`, `enter`, `notice`; and `yes` and `no`,
  listed only while an `fx.ask` question is open for this traveler (each sends `answer`, section 5).
- **Filter**: the dry run (4.3). A command that would be refused is not listed.
- **Grammar** (`shared/commands`): the longest command name that starts the line, then its slots in order — `[item]
  [target] [choice or text]`. A slot matches an option by id, by name, by letter, then by unique prefix, whatever the
  case (`guess b`, `guess sat`). A traveler holding one item with the verb may leave the item out (`shoot troll`). An
  ambiguous word is refused with the candidates. Free text is accepted only by an `ask` step.
- **Listing**: each command with its slots, showing the options when there are at most eight and a count otherwise:
  `guess <A-D> · consume apple · shoot pistol <A-D> · inventory · leave`.

### 6.3 The event stream

**A player is told things between their own commands, so the client reads a stream, not replies.** There is one event
per applied effect the surface may see, in `rev` order, with the Room's time in a real-time world. Interactive and
`watch` modes hold the socket and print events as they arrive. One-shot mode cannot, so the server keeps for each
session the `rev` it last delivered and a backlog of later events (the last 200); the next command prints the backlog
first, under "since you last looked".

### 6.4 How an agent drives it

**One command in, text out, exit code set. No daemon and no screen.**

```
threshold do   [--as NAME] "<command>"     send one command; print what it caused, what changed, the commands now
threshold look [--as NAME] [--all]         print the whole view and the commands (--all: hidden ones, with reasons)
threshold wait [--as NAME] [--for turn|step|change|resolve] [--timeout 30s]   block until it happens; print the events
threshold watch | stage <code> | play      follow as a companion | show a Room's public view | interactive (6.6)
```

- **Identity.** `--as NAME` selects a profile file (`$XDG_STATE_HOME/threshold/NAME.json`): the session id and secret,
  the last `rev` seen, and a hash of each block last printed. Two agents use two names. `--url` or `THRESHOLD_URL` names
  the server.
- **Output of `do`**, in order: the backlog; one line per event the command caused, up to `done`; the blocks that
  changed since this profile last printed them; the command list, ending with the time left on the clock (the header
  shows the clock and the allowance). Output is plain — no boxes, no colour unless a terminal, about fifteen lines a
  command. `--json` prints the wire messages, one per line, for tools and tests.
- **Exit codes**: 0 accepted, 1 refused (the reason is printed), 2 usage or connection, 3 `wait` timed out.
- **Presence without a socket** (N4). A one-shot process disconnects after each command. So that an agent between
  commands is not treated as gone, a text session keeps its seat for `textLease` after its last command, and each
  command renews it. When the lease runs out, the usual `grace` and away rules apply. The lease holds the seat only,
  never the primary role: each command asks for that role again and gets it (4.9).

```
$ threshold do --as ada start
ROUND 1 of 5 · guess · 20s (+10s for you)
  Which planet has the most moons?
  A Jupiter · B Saturn · C Uranus · D Neptune   (glass)
  you: score 0 · guesses 1 · carrying: apple, pistol
commands: guess <A-D> · consume apple · shoot pistol <A-D> · inventory · leave      [29s left]
$ threshold do --as ada "consume apple"
You eat the apple. guesses 1 → 2
commands: guess <A-D> · shoot pistol <A-D> · inventory · leave                      [24s left]
```

### 6.5 The door card

**Before entering, a traveler is told what entering means, from data alone.** The card prints: name, blurb, players; the
six answers in words; health (whether it matters, the ceiling, real or borrowed); what could be gained (placed items
counted, loot tables, the prize) and lost; for each carried item, whether it works here and what it means (a stock word,
a dry run, "costs nothing here"); the conditions honoured and what each does per tick; this traveler's warnings from the
triggers; the live Rooms. Then the commands `enter`, `enter <code>`, `watch <code>`, `back`. From M1-40 and M1-41 the
card has two more blocks, **Held by the Realm here** and **Changed by the Realm here** (SETTINGS 7 and 8).

### 6.6 What a person sees in a terminal

**`threshold play` is a line-mode session: the view, then a prompt, with events printed above the prompt as they
happen.** It holds the socket, so presence is real. The prompt carries the clock; Tab completes from the command list;
`help` prints the list with one line each. It is not a full-screen interface: a person reads the same lines an agent
reads, so the two can compare notes.

### 6.7 Real-time worlds (M4)

**A text player gets verbs above the controls from the world kind, and an event feed in place of a moving picture.**
(R5) `go to <thing>`, `left`, `right`, `jump`, `stop`, `aim at <name>`, `shoot <name>` are inputs of the world kind,
carried out by its pilot on the server (item 10). A command that takes time returns when the pilot arrives, is stopped,
or the traveler is eliminated, and prints what happened on the way. The view lists named things with distance and
direction, and a goal line (`GOAL everyone at exit (0 of 2)`). There is no pause, and `textAllowance` does not apply to
a tick.

### 6.8 What it shares with the server

| Module in `@threshold/shared` | Server | Text client | Browser |
|---|---|---|---|
| `wire` | encodes and validates | the same | the same |
| `view` | produces blocks | reads them | reads them |
| `words` | logs, door wording, tests | prints | event feed, labels, door card |
| `commands` | formats the list | parses the line | formats buttons |
| `client` | the other end of the in-memory transport | its session | its session |
| `units` | parses declarations | formats for the viewer | formats for the viewer |

The server offers an in-memory transport, and the text client's session object runs against it in the same process. A
test is therefore a player: it joins, sends typed commands and reads printed lines, with no socket and no browser.

## 7. The browser client (outline; M2 onward)

**The browser renders the same blocks, commands and events with React and draws worlds with Three; it decides nothing.**
(`project:U3`, `v0:D5`, `v0:D6`, `v0:D21`, `v0:D22`, `v0:D28`, `v0:D35`, `v0:D42`–`D45`)

- A shell (connect, identity in `localStorage`, the hub, the door card, the diagnostics notice) and one React component
  per block kind; the HUD is always DOM (`project:U1`, `v0:D28`).
- A Game with shared world objects is a Three scene behind an engine facade, drawn on demand; 2D is an orthographic
  camera; a text-only world is drawn in the DOM (`v0:D42`, `v0:D6`, `v0:D21`).
- A control, a tap target and a key for every listed command, derived as the text commands are; on-screen controls on a
  phone (`v0:D22`, `project:V8`).
- The stage is a route that joins a Room by code and shows the public view. `views` picks a layout per kind of surface.
- Assets by folder and `look` (`v0:D45`); cues with the shared default (`v0:D44`); materials (`v0:D43`). It imports
  `wire`, `view`, `words`, `commands`, `client` and `units` from `@threshold/shared`.

## 8. Spines

**A spine is a built-in module with a server half, a words half and, later, a web half. It owes its Games everything on
its §7 checklist; that checklist is its acceptance list, and a Game author writes none of it.**

Every spine implements one interface in `server/spines`:

| Member | What it gives |
|---|---|
| `answers`, `validate(def)` | its six core answers, with `WRITE IT` where the Game must say; load-time checks and contradictions |
| `start(room)`, `inputs`, `handle(input)` | its flow and clocks; what a surface may send; the actions it raises |
| `own(action)`, `after(batch)` | what it does by itself about an action it raised, as effects, before any `on` rule adds; its reactions as follow-ons (a step or turn ending, a creature's answer, `resolve`) |
| `view(room, traveler)`, `commands(room, traveler)` | its blocks and its commands |

`rounds` or `turns` composes with at most one world. Each spine's six core answers are the table above `Core` in the
contract. What every spine shares (§7 "Shared by every spine", "The door card", "The loader's printed table") is the
server core of section 4, not the spine's. `first-person` and `arena` are typed and not built in v0: their §7 lists
stand as their specification, and until then the loader refuses a Game that names either kind.

**`rounds` — M1**

- **Flow**: a lobby (item 14) showing the join code; `start`; per round, reset `renew` metrics, bring back whoever was
  out, raise `round`, run the steps in order; `c.round` and `c.step`; `count`; `each` in order or drawn without repeats;
  latecomers watch and join at the next round; ranking by score, results, rematch.
- **Clocks**: one per step, stamped into `c.left`, late by `textAllowance` for a text traveler. A step ends when its
  clock does, when nobody can make its own act, or when `until` holds.
- **Steps**: `bare`; `ask` (a private entry, `accept`, raises `answer`, "n of m answered"); `poll` (each choice a card
  Thing made `of` a material; a destroyed card is out; raises `right` / `wrong` or `pick`; `notOwn`, `costs`, `audience`,
  the stock `weigh`); `reveal` (the table, `shown` per answer, its own pacing). A step's `on` and `interpret` hold only
  while it runs (item 15). `ask` and `poll` are sealed (item 8).
- **Not built in v0**: `bestOf`, `wonBy`, the round clock and `onTimeout`, teams.

**`text` — M1**

- **World**: places with text and exits; things `at` a place; a thing with no `at` is out of the world until `fx.place`.
  Reach is the same place. Raises `arrive`, `take`, `drop`, each after the move; `on` tables keyed by place or thing.
- **Things**: `item` things are minted once per Room, and taking one moves the real item into the real inventory;
  `take: true` things are carried here only and drop when their carrier leaves or is eliminated; things with `health` are
  hurt, healed and eliminated like a traveler and leave their `drops`. A creature answers each act made in its place
  (item 12).
- **Actions**: `target`, `holding`, `when`, `refusal`; the stock refusals `noExit`, `notHere`, `notHolding`,
  `notATarget`, `cantUse`, each rewordable.
- A condition's default pace here is one tick per act of its holder.

**`hall` — flat in M1, walkable in M5**

- **M1, flat**: the `hall` kind with no space, so everything is in reach. A door for every listed Game or each id in
  `doors`; the door card; trigger warnings and the confirmation; travel; where a Game has several Rooms, join one, start
  one or watch; a sealed door for a refused Game; the notice. The hub's game file is the same file in M1 and in M5.
- **M5**: walking; the `placards` layout for `views.phone`; `exchange` (offer, counter-offer, both confirm, an
  all-or-nothing swap, "does not fit", reach); the web half.

**`turns` and `board` — M3**

- **Turns**: seats and seat order; `who.opponent`; only the seat on turn may act, and one accepted act (an action, or an
  item use that has a meaning) ends the turn; the turn clock and `onTimeout`; disconnect grace and `away`;
  `exit: 'forfeit'`; `resolve` is `WRITE IT` and is asked after every applied action; the outcome (`winner`, `winners`,
  `ranks` with ties, `because`, `at`); `start` when the minimum of seats is taken.
- **Board**: `board(columns, rows, { stones })` is state, drawing, tap targets and a text grid at once; cells are Things;
  `empty`, `heldBy`, `at`, `rays`, `line`; `put` and `clear` print themselves; a material per seat's stones; target
  lists drive taps, highlights, refusals and `place <cell>`. **Not built in v0**: `deck()`, `choose`.

**`side-view` — M4**

- **World and bodies**: a map of character rows and a legend; kinds and ids for legend things (`coin-3`); bodies that run
  and jump; collisions; the tick loop; a flat camera over the 3D scene; keys and on-screen controls; the library pieces
  floor, block, spikes, flag, door.
- **What it does by itself**: `touch` once as contact begins — the thing confers, an `item` thing is taken, and of two
  travelers reaching one item in a tick one gets it (item 11); `bonk` is a blow; `fall` eliminates; a traveler respawns
  at their own last checkpoint. Rules in `on` add. The pilot (item 10) and the text layout of 6.7.

## 9. What v0 does not build, and the seam for each

**Each piece below is left out on purpose. The loader refuses a Game that uses a typed piece from this list and names
its trigger, so nothing typed is ever silently ignored.** (`project:R6`, `v0:P14`)

What a later milestone of v0 builds, and M1 refuses until then, is listed in section 11. The rows below are not library
elements yet: the top session, not the build, records them and open items 17–20 of section 2 as `deferred` decisions at
milestone 1's close (`project:R6`). No build agent edits the library.

| Not built | Seam left | Trigger |
|---|---|---|
| `first-person`, `arena` | `Worlds` is an open interface; a kind is one spine module | after v0's suite (R6) |
| `teams`, `bestOf`, `wonBy`, the round clock | `rounds` has a "round won" hook; `Thing.team` reads empty | the first team Game |
| `deck()`, `Action.choose` | state pieces are modules; the grammar already has a `choice` slot | the first card Game |
| `holds`, `count`, `every`; `items.lend`, `items.prize`; `acquire.limit`; `drift`, `Condition.while` | minting and containers are built, and each is a new source or a new cap; the last two are timer-raised actions | the first Game that declares one |
| Items 17, 18, 19 of §8 | as in §4 | their triggers in section 2 |
| A `sealed: false` step; a third `vitality` word; holding a step open for an item | one option each; the dry run already knows the answer | the first Game that asks |
| Binary wire; sending view differences; prediction | the codec pair; `rev` on every view; rules are shared TypeScript | measured need (`v0:D32`, `v0:P14`); a real-time Game that feels bad over a network (`v0:D27`) |
| Accounts; second-screen features | a session is the identity, and an account would claim one; the companion role | `v0:D13`; the first Game that needs one (`v0:D14`) |
| More than one Realm; Place types other than `game` | ids are Realm-scoped; nodes carry `type` and `tags` | a second group of players; the first non-game Place |
| A binding Realm override for conditions; rates and ceilings for shared metrics other than health; reading another Game's metric | one more link in the policy chain; the registry keeps kind and owner | `v0:D41`, option 3; the first Game that declares one |
| Pursuit by creatures; sub-tick ordering; remapping controls; a non-TypeScript client | the world kind owns "when a creature confers"; one ordering function; derived controls are data; the wire is plain data | `first-person`; a Game where rotation is felt; `v0:D22`; `v0:D33` |

Weighed as the owner prefers it shown — (effort saved later × likelihood) ÷ effort now:

| Flexibility | Cost now | Saved later | Likelihood | Call |
|---|---|---|---|---|
| The `Names` / `Id` seam in the contract | 2 names, 7 fields | no contract change when names are generated | high: 12 of 13 sketches asked | built |
| `requireWrittenCore` | about 300 tokens | a loader change if the owner wants the stronger R1 | moderate: flagged | built |
| A JSON-file store for M1 | about 1,500 tokens | a restart that remembers, for one milestone | high | not built: a second persistence path is a shim (`me:code-common:CR3`) |
| `prize`, `lend` | about 1,500 tokens each | little: each is additive | no v0 Game declares one | not built |

## 10. New decisions

**The library is silent on each of these. Each is Claude's, with its reason and what was weighed, so that it can be
recorded.** Items 6 to 16 of section 2 are new decisions too and are not repeated here.

| # | Decision | Why | Alternatives |
|---|---|---|---|
| N1 | Five packages under `modules/` (`threshold`, `shared`, `server`, `text`, later `web`); content under `library/` and `games/`. | A fresh top-level name makes "`packages/` is gone" checkable (`v0:D36`); `shared` is exactly what three clients import (`v0:D60`). | Reuse `packages/`; one package; a package per subsystem. |
| N2 | The contract file is the authoring package's types, by generation and a conformance test. | The contract and the code cannot drift (`project:P2`). | Hand-kept types; types inferred from the implementation. |
| N3 | The server computes a view, a command list and events per surface; words are made at the client's edge by one shared module. The server never parses typed text: `shared/commands` does, at the client. | Thin clients (`v0:P5`); the viewer's units and "you" belong to the edge (`project:P17`); one visibility rule; a tap and a typed line are the same message. | The server sends finished text; each client derives its own commands; the server parses lines. |
| N4 | A text session keeps its seat for `textLease` (120s) after a one-shot command, and the server keeps a per-session event backlog. | An agent runs one process per command; without this it is "away" between commands. No daemon to orphan. | A background daemon per agent; presence only by socket. |
| N5 | `textAllowance` starts a text traveler's clock late; default `10s`. | About one model turn; `left` stays honest for speed scoring (R5). | No allowance; a multiplier; a pause. |
| N6 | `seq` / `done` close a command after its whole unit; `rev` numbers committed units. | "One command in, text out" needs a definite end. | Timeouts; a reply per message. |
| N7 | Server and text run under `tsx` with no build step. | Fewer moving parts for an unattended build. | Compile to JavaScript first. |
| N8 | A typed piece that v0 does not build is a load refusal that names it. | Silence would make the contract lie (`project:V5`, `project:R6`). | Ignore; warn. |
| N9 | With `THRESH_STRICT=1` each rule runs twice, as a purity check. | The compiler cannot see `Math.random`, and the dry run depends on purity (`project:P15`). | Trust; a lint rule. |
| N10 | A connection asks for its role in `hello`; primary handoff is an explicit `takeover` by a companion of the same session. | "No silent promotion" (`v0:D14`) with no pairing flow to build. A role given by order of arrival would make a `threshold watch` the primary of a one-shot text session between two of its commands. | Confirmation on the old surface; last connection wins; the role by order of arrival. |
| N11 | One store transaction per unit; only `forever` Rooms survive a restart. M1 keeps state in memory, and persistence is the first work of M2. | A unit can be undone whole (`v0:D53`), so it must be durable whole. Match Rooms are cheap to replay. The slice proves the model; a second store for M1 would be a shim. | Per batch; persist every Room; persistence in M1; a JSON file. |
| N12 | A Realm's settings are its node's shared state, read up the tree. | Builds `v0:D34` as part of the node model, with a real consumer. | A separate configuration object. |
| N13 | `followOnBudget` defaults to 1000. | "Generous" (`v0:D53`): far above any chain the sketches produce. | 100; unlimited. |
| N14 | `v0:D53` should read "raised only by declared raisers: a trigger, a spine's moment, `fx.raise`". | Item 16. D52–D58 are weakly held. | Remove `fx.raise`. |
| N15 | A trigger raises when its test becomes true, and once on entry if it is already true. | Otherwise a traveler at zero is eliminated on every action until the budget trips. | Raise while true. |
| N16 | The ORM is Drizzle: SQLite locally, Postgres in production, behind `Store`. | Schema as TypeScript, with no generated client to go stale (`project:V10`, `project:P15`). Cost: one thin table file per dialect. | Prisma (largest ecosystem and one schema, but a generate step and install scripts); Kysely (not an ORM). |
| N17 | The loader refuses a Game whose respawn leaves real health at zero. | `v0:D46`: nobody is left alive at zero. | A stock full heal on respawn (a free heal: open item 3). |
| N18 | Every setting is declared once, as one file in a registry found by file: name, type, default, meaning, where it may be set, what a condition on it may read. A name the registry does not know is refused when it is loaded, with the nearest valid name. (SETTINGS 2) | The owner's rule of 2026-12-26 ("a general rule of configurability for most things"), `me:code-common:CP5`, `CP9`; a typed handle makes an undeclared read a compile error (`project:P2`); item 6's rule for names. | A free-form settings object; names checked only where they are read; warn and ignore. |
| N19 | A value is the nearest layer's: the Room's, its Game's, the Realm's, the server's file, the default. A condition decides only whether its own entry counts; in one layer the latest entry that counts wins. (SETTINGS 3) | N12 and `v0:D34` built out; one rule that `settings explain` can state in a line. | A conditional entry beats an unconditional one across layers; the most specific condition wins; the first-written wins. |
| N20 | A condition is a small language in the style of VS Code's `when` clauses: comparisons, `in`, `!`, `&&`, `\|\|`, typed against the catalog, total. It compares and does not compute. The parser is in `shared`; only the server evaluates. (SETTINGS 4) | The owner asked for it by name; with no loop, call or arithmetic it cannot fail or run long, and every error is found when the entry is loaded. | A JavaScript function in the settings file; an existing rule language (JSONLogic, CEL); arithmetic and computed values now. |
| N21 | Conditions and holds refer only to variables a catalog declares — `server`, `realm`, `game`, `room`, `traveler`, `surface`, `time` — each with a type and one line; what a subject lacks reads as zero, false or empty. (SETTINGS 5) | The owner's "exposing realistic objects/variables"; names are checked when loaded and listed by the text client (`project:V10`). | Raw paths into server state; the rule context `Ctx`. |
| N22 | A setting is decided on the server at the moment it is used; holds and views are decided again only after a unit commits, when a minute passes, or when a settings command is accepted; every value can say which entry won and why. (SETTINGS 6) | `v0:P5`; nothing interleaves with a unit (`v0:D52`); an explanation is the evidence (`project:V5`). | A timer that re-decides everything; deciding in the client; re-deciding inside a batch. |
| N23 | A hold — `pin.`, `floor.` or `cap.` and a variable — is a setting. The dispatcher puts a held value back with an ordinary `set` effect inside the same batch; rules run unchanged and never see it. (SETTINGS 7) | `v0:D52`–`D54`: every change is an effect and a batch is whole; triggers then judge the held state, so nothing is special-cased. Like N14, it keeps `v0:D53`'s reason and departs from its letter: D53's first sentence says a consequence of a batch does "not join that batch", and the hold's `set` joins it. It runs no rule and raises nothing, so no cascade starts inside the batch. Holds that set each other off are stopped at `holdChainBudget` with a diagnostic. | Putting it back as a follow-on (the trigger has already fired); refusing each write (a fourth outcome, and no floor); a silent clamp in the metric module. |
| N24 | In v0 a hold binds in every Game: the Game's rules decide what happens, the Realm's owner decides the held value, and the traveler is always told. `holdsReach: shared` limits holds to values the Realm shares. ⚑ For the owner: it sets aside three things he has said — for carried conditions he chose that a Game may refuse (`v0:D41`); a Game may keep its own metric "unwritable outside of its world" (`v0:D38`), and a hold writes it; a Game may opt out of what lies outside the minimal core (`project:U5`), and in v0 it cannot opt out of a hold. (SETTINGS 7) | It is the Realm owner's own named switch, and his example is a pin on health; operator settings already bind every Game (`mintPerTravelerPerDay`, `textAllowance`). | A Game may refuse a hold; holds reach only shared values by default. |
| N25 | A Game exposes a value of its own by naming where it is written in its definition; the Realm's value is an `extend` patch applied when a Room starts, after the loader has checked it. Any written value is reachable by its path (`gamePaths`). One optional key, `settings`, is added to the contract. (SETTINGS 8) | No existing key of the contract changes; `extend` is already the contract's patch (`v0:D70`); a Game that declared nothing is still tunable. | A `setting()` reference inside data fields; `c.settings` in a rule's context; a file beside the game file. |
| N26 | The Realm's owner is whoever presents the owner key that the server writes beside its address when it starts. There is no account. `whoSetsRealm` opens it to anyone or closes it to the file. A keyed command comes from a traveler's own primary surface, or from an owner connection that belongs to no session, as a stage belongs to none; both checks of `v0:U1` stand as written for every session — a reading of `v0:U1` the owner has not seen. (SETTINGS 3) | `project:U1`, `v0:D13`: v0 has no accounts; a key is a capability an account can hold later. | A traveler's name; the first traveler to join; the dev channel. |
| N27 | The settings system is a seventh phase of milestone 1 (M1-P6), built after the slice is proven. The cold play stays at M1-P5's close, and the contract's new key is added by a chunk of that phase together with the generated types. | The build was running; no earlier chunk changes; the two copies of the contract are compared by a test and must change in one commit. | Folding settings into the running phases; leaving them for milestone 2; changing the contract file with the plan. |

## 11. Milestone 1 boundary

**M1 is the whole dispatcher and shared systems, two spines and a flat hub, the text client, and seven Games — in
memory, with no browser — and then the settings system of SETTINGS. The slice is proven when text clients — two, and
three for the party game — can play trivia, the party game and the text adventure end to end from the hub, and an apple
taken in the adventure buys a guess in trivia. M1 is done when the settings phase (PLAN's M1-P6) is proven too.**
(STATE.md "Milestone 1", R6, `v0:D89`)

Rule for the cut: the server core is built whole, because it must not be rebuilt (`project:G5`, `project:V9`); what no
M1 Game exercises is proven by fixture Games in tests (`v0:D55`'s precedent); spines and content are cut to what M1
plays. Sizes are tokens of written code without tests (about 140k in all); tests are about as much again.

**M1 then ends with the settings phase** (PLAN's M1-P6, added 2026-12-26 at the owner's request): the whole of
`docs/v0/SETTINGS.md`, through the text client, in memory — about 30k more of written code. It is built after the slice
below is proven, changes none of it, and is the last row of the table. The build stops after it.

| Component | M1 needs exactly | Not in M1 |
|---|---|---|
| Workspace | `packages/` deleted; the layout of section 3 without `web`; `tsx`, Vitest, Zod, `ws`; `bin/threshold`. (~2k) | Vite, `web` |
| `threshold` package | `game`, `extend`, `int`, `budget`, `flag`, `fx` (all 26 constructors); `board` and `deck` exist and make the loader refuse; the generated types and the conformance test. (~6k) | `board` (M3) |
| `shared` | `ids`, `units`, `wire`, `view`, `words`, `commands`, `client`, each for what M1 sends: every effect type, the five metric kinds, the HUD modules, the blocks of `rounds`, `text` and the flat hall, the door card, the stock messages. (~25k) | words and blocks of later spines |
| Loader (4.1) | All eight steps; `threshold check`; `requireWrittenCore`; refusal of unbuilt pieces. (~8k) | `threshold names` (M2) |
| Realm and Rooms (4.2) | One Realm; nodes with shared state; `many`, `keep`, join codes; `lobby`, `anytime` and `watch`; the entry handshake; presence, `grace`, `textLease`; clocks; the seeded generator; rematch. (~8k) | `seat` (M3); more Realms |
| Dispatcher, triggers (4.3, 4.4) | Units, batches, the three outcomes, `must`, `attempt`, `once`, `onceEach`, follow-ons and the budget, arrival order, `tick-start` as a unit parameter with its test, the dry run, the strict check, the patch check. All 26 effect types. Triggers (4.4) as written. (~19k) | the tick loop (M4) |
| Metrics (4.5) | The five kinds; `health`, `height`, `score`; four scopes; ownership; translation and snapping; `renew`, `range`, `visible`; the append-only registry in memory. (~7k) | durability (M2); `drift` |
| Items (4.6) | Definitions and the catalogue; instances; containers with capacity by volume; the three roots; `consume` and `shoot`; the meaning chain; `refuse`, `free`; the material `glass` and a default; minting from a placed `item` and from `drops`; the cap. (~10k) | `holds`, `lend`, `prize`, `exchange` |
| Conditions, health, mailbox (4.7, 4.8) | `poisoned`; `afflict`; the policy chain with the Realm policy; pace by action and by round; `endsOn`; `confers`. Real and borrowed health; the default by Room lifetime; a thing's health; the mailbox with `mailbox` and `claim`. (~6k) | `while`; timed pace (M4) |
| Surfaces (4.9) | Text and stage surfaces; the primary and companion roles, asked for in `hello`; both checks of the invariant; `takeover`; `project` with owner-only metrics, sealed steps and private lines. (~5k) | browser surfaces; hidden hands |
| Store, diagnostics, units (4.10–4.12) | The `Store` interface and the in-memory store, one transaction per unit; diagnostics and units as written. (~4k) | the ORM (M2); the browser's form |
| Wire (5) | Every message but `input`; JSON; the WebSocket and in-memory transports. (~4k) | binary; differences |
| Spines (8) | `rounds`: its list, less what v0 does not build (~12k). `text`: its list (~9k). `hall`: the flat list (~5k). | the web halves (M2); walking, `placards`, `exchange` (M5) |
| Text client (6) | `do`, `look`, `wait`, `watch`, `stage`, `play`; profiles; the backlog; `--json`; exit codes. (~8k) | 6.7 (M4) |
| Library | Items `apple`, `lantern`, `pistol`, `megaphone`; the material `glass` and a default; the piece `card`; the condition `poisoned`; the stock cues with their text. (~2k) | everything else |
| Games | `hub`; `trivia`, `party-prompt`, `text-adventure` as in `_proof-v2`, each with its personalized variant as a second Game; the adventure also places an `apple`. (~2k) | Pente, the sidescroller |
| Settings (SETTINGS; M1-P6) | The registry with every setting of SETTINGS section 2; the layers; the condition language and the catalog; holds; a Game's own settings and the contract's optional `settings` key; `threshold settings`. (~30k) | stored run-time layers and the browser's page (M2); what SETTINGS section 11 lists |

**Refused in M1, built later.** Section 9 lists what v0 never builds. The typed pieces below are built by a later
milestone of v0; until then the loader refuses a Game that uses one exactly as it refuses a piece of section 9 (code
`not-built`), naming the piece and, as its trigger, the milestone:

| Refused in M1 | Built in |
|---|---|
| `turns`; `board()`; `core.enter: 'seat'` | M3 |
| a `side-view` world; `core.eliminate: 'respawn'` and `'out-until-next-round'`; a condition's `pace` given as a duration | M4 |

Not refused: `features: ['exchange']` and a `placards` view (both M5). Their absence leaves every rule intact, so the
Game loads with a `built-later` warning.

**Acceptance for the cut** (the testing design owns the tests; these are the observable outcomes):

1. `threshold check` accepts all seven Games and prints six answers and a door card for each. It refuses a `text` Game
   that leaves `vitality` unwritten and a Game that uses `deck()`, each with its reason.
2. Two text clients (three for the party game), driven one command at a time, play each of the three Games from the
   hub's door to a result.
3. The crossover: `take apple` in the adventure, `leave`, enter trivia, `consume apple` during the poll, and `guesses`
   goes from 1 to 2. Outside the poll the command is not listed; sent anyway it is refused and the apple is kept.
4. The pistol shatters a glass card in trivia and hurts the troll in the adventure, and neither Game names the pistol.
5. A score earned by a right pick reaches the other client only when the step ends.
6. A companion's and a stage's attempts to act are rejected.
7. The eight proof Games under `docs/sketches/round-2/_proof-v2/` type-check against the package's own types (the hub
   in a copy that says `placards`; the sketches are not edited), and `mistakes` reports 29.

These seven are proven at the close of M1-P5 and once more at the close of M1-P6, with the settings in the tree. The
settings phase has its own acceptance list, printed in PLAN under M1-P6; it adds no eighth outcome here.
