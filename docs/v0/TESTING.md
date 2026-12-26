# Threshold v0 — testing design and the tools the build makes for itself

Written 2026-12-26 by Claude (the testing agent of the plan workflow), while the owner was asleep. Every choice here that
is not a library element is Claude's, and the owner has confirmed none of it. The `.gvp/` library is canonical
(`project:R8`). `docs/v0/ARCHITECTURE.md` ("ARCH") owns what is built; this document owns how it is proven and what an
agent holds in its hands while building. Section 7 lists what this document asks of the build beyond ARCH.

- **Words.** A **chunk** is one worker's task; a **phase** is the set of chunks one phase manager runs; **milestones**
  M1–M5 are ARCH §3. `docs/v0/PLAN.md` cuts chunks and phases; this document says what each must pass.
- **Examples** show the binding shape of a command and its output; exact wording comes from `shared/words` (ARCH 6.1).
  Sizes are tokens of written code without tests.
- **The owner's rule for every agent, and for every brief that touches a client:** inspect through text first —
  structure, state, logs. A picture is the last check, made once text says all is right.

## 1. The agent-facing seam: the text client

**An agent tests and plays through one program, `threshold`, one command per call. Every reply prints only what
changed, ends with what can be done next, and sets an exit code. Tests drive the same program, so there is no second
harness to keep in step.** (`project:U7`, `v0:D60`, ARCH 6)

### 1.1 The commands

| To | Command | What it does |
|---|---|---|
| get a private world | `export THRESHOLD_HOME=$(mktemp -d)` | Profiles, the server's address, the usage log and the recording live in this folder. Two workers with two folders cannot collide. Unset, it is `$XDG_STATE_HOME/threshold`. |
| start and stop a server | `threshold up [--games a,b] [--seed N] [--clock manual]` · `threshold down` | `up` starts `threshold serve --dev` in the background on a free port, waits until it is ready, prints one line, and writes its address and pid into the home folder, where every later command finds it. `down` stops that server. |
| join | `threshold do --as ada "enter trivia"` | The first use of a name mints a session and a traveler of that name in the hub. There is no login step. |
| be several travelers | a second name: `--as bo` | One profile file per name. For many commands by many travelers in one call, pipe a script to `threshold run -` (section 2). |
| act | `threshold do --as NAME "<command>" ["<command>" …]` | Sends each command in order and stops at the first refusal. |
| read state | nothing — `do` already printed what changed | `threshold look --as NAME` prints the whole view again; `look --all` adds the hidden commands, each with its reason. |
| wait for others | `threshold wait --as NAME --for turn\|step\|change\|resolve [--timeout 30s]` | Blocks until it happens, prints the events, exits 3 on timeout. |
| move the clock | `threshold advance 20s` | Only on a server started with `--clock manual`. Runs every timer that falls due, in order. |
| see the truth | `threshold inspect room\|log\|traveler …` | Server state with no visibility rule applied (section 2). A player never has this; a test does. |
| record | `threshold record <file.scn>` | Writes everything this home folder did since `up` as a scenario file. Recording is always on; nothing has to be planned. |
| replay | `threshold run <file.scn>` · `threshold run --keep [--until N] <file.scn>` | Plays the file and checks its assertions; with `--keep`, plays it and leaves the server up at that point. |
| follow, or play as a person | `threshold watch --as NAME` · `threshold stage <code>` · `threshold play --as NAME` | A companion surface of that session; a Room's public screen (neither can act); the line-mode session of ARCH 6.6. |
| tune the Realm (from M1-P6) | `threshold settings [--as NAME]` · `settings explain <name>` · `settings set <name> <value> [when <condition>] [for …]` · `settings unset …` · `settings variables` | Lists the settings that differ from their default; says which entry decided a value and why; sets or takes back one entry, for the Realm, one Game, one Room or the caller's own surface; lists what a condition may read. Setting needs the owner key, which `up` leaves in this home folder. Section 2 has the tool; `docs/v0/SETTINGS.md` section 9 has every form. |
| learn all of this | `threshold help` | The tool card: every command above, one line each, at most 40 lines. A worker's brief says "run `threshold help` first" and repeats none of it. |
| read the verdict | the exit code | Clients: 0 accepted, 1 refused (the reason is printed), 2 usage or connection, 3 `wait` timed out. `run` and `gate`: 0 all passed, 1 something failed or nothing was asserted, 2 usage, 3 something was skipped and nothing failed. |

### 1.2 A session, end to end

```
$ export THRESHOLD_HOME=$(mktemp -d) && threshold up --seed 7 --clock manual
up ws://127.0.0.1:41873 · pid 5120 · seed 7 · clock manual · store memory (a restart forgets everything) · 7 games, 0 refused
$ threshold do --as ada "enter trivia"
TRIVIA lobby KQXZ · 1 of 2–8 · waiting for 1 more
commands: inventory · leave
$ threshold do --as bo "enter KQXZ" >/dev/null && threshold do --as ada start
since you last looked: bo joined.
ROUND 1 of 5 · guess · 20s (+10s for you)
  Which planet has the most moons?
  A Jupiter · B Saturn · C Uranus · D Neptune   (glass)
  you: score 0 · guesses 1 · carrying: —
commands: guess <A-D> · inventory · leave   [30s left]
$ threshold do --as ada "guess b"
You pick B. Right. score 0 → 20 · guesses 1 → 0
commands: inventory · leave   [30s left]
$ threshold advance 30s && threshold wait --as ada --for step
advanced 30s · KQXZ r6 → r8
REVEAL  B Saturn · ada B right +20 · bo —
scores: ada 20 · bo 0
```

### 1.3 Output rules (binding on every command in this document)

1. **Changes, not dumps.** `do` prints the events it caused and the blocks that differ from what this profile last
   printed (ARCH 6.4). Only `look` prints a whole view.
2. **One line per event; the last line says what is possible now.** No call is ever spent asking "what can I do".
3. **Brief by default, loud on demand** (`project:P11`): `-v` adds the whole view; `--json` prints the wire messages,
   one per line. No colour, boxes, banner or padding to a width unless the output is a terminal.
4. **Short, stable ids, by construction.** A Room is its four-letter code; a traveler is their name; a thing is the id
   its Game gave it (`troll`, `B`, `coin-3`); an item instance is `<type>-<n>`, counted per Realm (`apple-3`); a unit
   is `r41` and its third effect `r41.3`. No UUID in brief form. A fixed `--seed` repeats codes, draws and shuffles.
5. **The exit code is the verdict; a refusal teaches**, giving the reason and the nearest valid word (`did you mean guess?`).
6. **Budgets are measured**: `do` aims at 15 lines or fewer, `inspect room` at 25, a passing `gate` at 8; the runner
   and the usage log print lines per command on every run (section 4, "printed, not gated").

### 1.4 Record and replay

**A recording is a scenario file without assertions, and a scenario file is a test: one file reproduces a bug, drops
an agent back into the state where it happened, and then guards against it.** Every client command appends a line to
`$THRESHOLD_HOME/session.log`; `threshold record` turns the log into a scenario, with an `advance` line wherever the
clock moved between two commands, and the author adds the few assertion lines that state the point. `threshold run
--keep --until 9 found-it.scn` replays its first nine lines on a fresh server and leaves it up, profiles in place, for
`do` and `inspect` by hand. A race narrower than a tenth of a second is not reproduced; the recorder says so in the file.

## 2. The tools to build

**Nine small tools in the first six phases of M1 (about 10k tokens of code on top of ARCH's 140k), a tenth,
`threshold settings`, with the settings phase (M1-P6), and three more when the browser arrives (section 6). Each replaces a habit that costs calls, since cost ≈ turns × context, and each has a "done when".**

### `threshold run` and `record` — the scenario runner (M1, the chunk after the text client's `do`; ~3.6k)

`run` plays a scripted session by any number of travelers through the real server and the real text client, and asserts
on what each traveler was shown. A scenario file is plain lines:

| Line | Meaning |
|---|---|
| `seed 7` · `games hub trivia` · `set textAllowance=0s` · `ws` | Header, all optional: the seed (default 1); which Games load (default: all of `games/`); a server setting; `ws` = also run through real processes over a real socket and require the same transcript. |
| `ada> take apple` · `ada! consume apple` | ada sends it and it must be accepted; ada sends it and it must be refused. `{ada.room}` is replaced by the code of ada's Room. |
| `ada:companion! guess C` · `stage! guess C` | The runner plays a misbehaving client: the act is sent from a surface that is not primary. It must be refused. `ada:companion` is a second connection of ada's session that asked for the companion role in `hello` (ARCH 4.9); the runner opens it at its first use and holds it open to the end of the file. |
| `ada:companion> takeover` · `ada> takeover` | The handoff: the companion asks for the primary role and must get it. From then on its `ada:companion> …` lines are accepted and a plain `ada! …` is refused, until `ada> takeover` takes the role back. |
| `advance 20s` · `restart` | Move the manual clock; stop the server and start it again on the same store (an assertion under `restart` reads the server's ready line). |
| `  + text` · `  - text` · `  ~ regex` | Under a command: some line printed for the sender contains it; no line does; some line matches. |
| `  bo + text` (also `-`, `~`) | The same, on what bo would be shown next (bo's backlog, which this consumes). |
| `  can guess B` · `  cannot consume apple` | The sender's command list offers it now; does not. |
| `  @ ada.guesses = 2` · `@ ada.inventory has apple` · `@ room.phase = resolved` | Server truth, read through `inspect`. Operators: `= != > < has lacks`. |
| `owner> settings set pin.traveler.health 100` · `owner! settings set nosuch 1` (from M1-36) | The Realm's owner sends a `settings` command on an owner connection: with the owner key, as no traveler and in no session (SETTINGS 3, "Which connection may send a settings command"). It must be accepted, or refused. `owner` is not a traveler's name in a scenario file. |
| `ada> settings explain textAllowance` · `ada! settings set grace 1s` (from M1-36) | The traveler ada sends a `settings` command from her own surface, with no key. The runner gives the key to `owner` lines only — in a `ws` run too, where a traveler's process must not pick up the `owner.key` that `threshold up` wrote — so both transcripts agree. |
| `  @ ada.settings.textAllowance = 30s` (also `realm.` and `room.`; from M1-36) | Server truth: the value in force for that traveler where they stand. The header `set name=value` may end `when <condition>` from M1-39. |

```
$ threshold run tests/scenarios/
ok   apple-buys-a-guess.scn    8 steps · 7 asserts
FAIL sealed-score.scn:12      bo - "score"     but bo was shown: "ada: score 0 → 20"
     transcript $THRESHOLD_HOME/runs/sealed-score.txt (38 lines) · reproduce: threshold run --keep --until 12 tests/scenarios/sealed-score.scn
2 files · 1 passed · 1 failed · 0 skipped · 14 asserts · median 6 lines per command
$ threshold record tests/scenarios/found-it.scn
wrote 9 steps · 2 travelers · seed 7 · 0 assertions — add at least one; a file with none fails
```

By default the runner holds server and clients in one process, joined by ARCH's in-memory transport, under the manual
clock and `THRESH_STRICT=1`. Each line still runs the one-shot `do` — connect, send, read to `done`, disconnect — so the
profile, the lease and the backlog are exercised by every test; `bin/threshold` is a thin wrapper over the same
functions. One Vitest file registers every `.scn` under `tests/scenarios/` and `games/*/tests/` as a test, so `pnpm
test` runs them; a file that must fail lives under `tests/fixtures/scn/`, outside that set, and is run only by the
runner's own tests. **Replaces:** a hand-written
socket test per behaviour; long shell sessions to reach a state; a failing sequence rebuilt from memory; whole-output
snapshots. **Done when** the three `.scn` files of section 3 pass and each fails when its behaviour is broken; a file
with no assertion and a folder with no files each exit 1; a recorded session replays to the same `inspect room` output.

### `threshold check` — the loader check (M1, the loader chunk; ARCH 4.1's table, ~0.5k more for the brief form)
```
$ threshold check trivia --carrying apple,pistol
trivia · ACCEPTED · spine rounds · players 2–8 · Room kept until empty
  enter lobby · exit leave · eliminate na · acquire na · vitality na · resolve by score        (all six from rounds)
  metrics trivia:guesses budget 1/round · score        names 1 resolved, 0 unresolved · 0 warnings
  door  Trivia. 2–8 players. Nothing to gain or lose. Health does not matter here.
        apple   consume → for example: guesses +1 (during guess, once a round)
        pistol  shoot <card> → the card's material decides: glass shatters
$ threshold check tests/fixtures/refused/core-unwritten/no-vitality ; echo "exit $?"
no-vitality · REFUSED core-unwritten · vitality: the text world leaves it to the Game — write core.vitality: 'na' or 'health'
exit 1
```

It prints the door card and the six core answers with where each came from, and needs no server. `--carrying` dry-runs
what named items would mean there; with no Game named it prints one line for all of them (`hub ok · trivia ok · … · 7
accepted · 0 refused`). **Replaces:** starting a server to learn whether a Game loads; reading loader source
to learn what a spine answers; playing to a door to read it. **Done when** ARCH §11 acceptance 1 holds.

### `threshold inspect` — state and applied effects (M1, the dispatcher chunk; ~2.5k with the dev channel)
```
$ threshold inspect room KQXZ
KQXZ trivia · r12 · playing · round 1/5 · step guess 18s left · seed 7
  ada  playing · primary text · score 20 (sealed until the step ends) · guesses 1 · carrying pistol-1
  bo   playing · primary text · score 0 · guesses 1 · carrying —
$ threshold inspect log KQXZ --last 2
r11 ada consume apple-3 → accepted
  r11.1 remove apple-3          applied
  r11.2 add ada guesses +1      applied          interpret.vitality, once a round
r12 ada guess B → accepted
  r12.1 add ada guesses -1      applied          costs
  r12.2 add ada score +20       applied          on.right
```

`inspect log --failed` shows only refusals and failed or not-applicable effects, each with its reason; `inspect traveler
ada` shows every scope's metrics (stored and translated), items, conditions, the mailbox and surfaces. All of it reads
the dev channel: messages the server accepts only when started with `--dev` (`up` passes it; a plain `serve` does not).
The channel may read state, read the last 500 units of each Room's effect log, and advance a manual clock; it can
change nothing else. It also keeps a list of the Rooms that have ended since the server started — code, Game, travelers
and outcome — because a Room is gone once it empties (ARCH 4.2) and a result must still be readable afterwards (gate
member P4 reads it): `inspect room <code>` answers for an ended Room from that list, and `inspect room` with no code
prints one line per Room, live and ended. **Replaces:** adding log lines and reading them back; one-off dump scripts; guessing from a player's
view why an effect did nothing. **Done when** all three outcomes of `v0:D54` and a refused action each show with a
reason, and a sealed value shows in `inspect` while `look` hides it.

### `bin/gate` — every mechanical check in one call (M1, the first chunk; ~1.5k)
```
$ gate chunk M1-07
C1 types      pass   412 files · 0 errors
C2 unit       pass   388 run (baseline 371) · 0 failed · 0 skipped
C3 scenarios  FAIL   41 files · 1 failed · 163 asserts → sealed-score.scn:12   rerun: threshold run tests/scenarios/sealed-score.scn
C4 load       pass   7 of 7 accepted · 5 of 5 fixtures refused as expected
C5 proof      pass   4 of 4 acceptance lines have a passing test
gate chunk M1-07: FAIL · 1 of 5 failed · 0 skipped
```

`gate chunk` runs C1–C5; `gate phase` runs P1–P3 and, given the cold player's home folder, P4's check (section 4). It
prints one line per member with its number and threshold, then the aggregate; a failing member prints at most three
failures, each with the command that reruns it. `gate friction <phase>` reads a worker's friction block on stdin, checks
its shape and files it (section 5). **Replaces:** four separate runs and several hundred lines of test-runner output
read on every turn. **Done when** each member has its bite record.

### `threshold settings` — list, explain, set (M1-P6: chunks M1-35, M1-36 and M1-39; ~2.5k)
```
$ threshold settings
2 of 39 settings differ from their default · realm lan
  textAllowance        30s   realm · when traveler.name == 'claude'     (default 10s)
  pin.traveler.health  100   game trivia-hearts                         (default: not held)
next: settings explain <name> · settings set <name> <value> [when …] [for …] · settings --all · settings variables
$ threshold settings explain textAllowance --as claude
textAllowance = 30s for claude · trivia KQXZ · text surface             (default 10s, Claude's: ARCH N5)
  won    realm    30s  when traveler.name == 'claude'     traveler.name 'claude'
  lost   default  10s
next: settings set textAllowance <duration> [when …] [for realm|game <id>|room <code>] · settings unset textAllowance …
$ threshold settings set textAlowance 30s ; echo "exit $?"
no setting textAlowance — did you mean textAllowance?
exit 1
```

It follows the output rules of section 1.3: the list holds only what differs from its default (`--all` prints every
setting, `--unreviewed` those whose default Claude chose and nobody has set), the last line says what can be done next,
and a refusal names the nearest valid word. `--as NAME` answers for that traveler where they stand; `set` and `unset`
need the owner key, except for the caller's own surface. `settings check [file]` checks a settings file with no server.
`docs/v0/SETTINGS.md` section 9 is the design. **Replaces:** reading source to learn a default; restarting a server to
try another value; guessing why a clock or a health bar behaves as it does. **Done when** the acceptance lines of
PLAN's M1-P6 hold, and the cold settings run of M1-43 has been made and its result printed.

### Four smaller tools (M1)

| Tool | For | Example and output | First needed · size | Replaces | Done when |
|---|---|---|---|---|---|
| `threshold up` / `down` | a server in one call | section 1.2 | the first chunk with a server · ~0.8k | `nohup … &`, a sleep, a poll for the port, a forgotten process, two workers fighting over one port | two homes run two servers at once, and `down` leaves no process behind |
| `bin/bite` | break it, see red, restore, record | `bite "zero means zero" --in modules/server/metrics/bounded.ts --replace 'snap(next, range)' 'next'` prints `broken → red: expected 3.55e-15 to be 0 · restored → green, file identical · recorded in .ai/bites.md`. If the broken run stays green it prints `DID NOT BITE` and exits 1: that is the finding. | with `gate` · ~0.6k | six calls of manual break-and-restore, and a break left behind in the tree | it has recorded one cycle and has refused to record a test that stayed green |
| `threshold usage` | what was actually used | the `used:` line of section 5. Every `threshold` call appends its subcommand, exit code and output line count to `$THRESHOLD_HOME/usage.log`. | with the text client · ~0.3k | guessing which tools earn their keep; a friction report written from recall | the line prints from a real session |
| `threshold help` | the tool card of section 1.1 | one line per command, at most 40 lines | with the text client · ~0.2k | tool lists copied into every brief | a test fails when a registered subcommand has no line or the card passes 40 lines |

### Weighed and not built now

| Flexibility | Cost now | Saved later | Likelihood | Call |
|---|---|---|---|---|
| An MCP server wrapping the text client | ~4k | no shell quoting; typed arguments | low: `do` is already one call, and tool schemas are paid for on every turn | not built; trigger: two friction reports about quoting or shell limits |
| `look <block>`; a query language over `inspect` | ~1k each | fewer lines per call | unknown | not built; trigger: the usage line shows `look` or `inspect` above its budget |
| A mutation-testing run; a coverage threshold | a package and ~2k | finds tests that cannot fail | `bite` covers the critical list; coverage with no outcome check proves nothing (`project:R5`) | not built; trigger: a defect reaches a later phase that a mutation would have caught |

## 3. Test tiers

**Four tiers, each proving one thing the tier below cannot. The server is the authority, so most tests sit in tiers 1
and 2 and need no socket and no browser. A test asserts on one of five things and nothing else: a line the text client
printed for a traveler; the command list; an exit code; a value read through `inspect`; the return value of a pure
function.** (`project:R5`, `project:V5`)

| Tier | Proves | Lives in | Runs |
|---|---|---|---|
| 1 Unit | A pure rule gives the right answer: an effect type, a metric kind, translation, the command grammar, a `words` entry, a loader step, the dispatcher against a fixture Game. | `modules/*/**/*.test.ts`, beside the code | Vitest, no I/O |
| 2 Transcript | A player gets the right experience: the real server, the real text client, one traveler's printed lines and commands. | `games/<id>/tests/*.scn` for one Game; `tests/scenarios/*.scn` across Games | `threshold run` |
| 3 Multi-client | What one traveler does reaches the others correctly, and only those it should: visibility, sealing, order, the single-primary rule, the stage. | the same folders; files with two or more names | `threshold run`; files marked `ws` also through real processes |
| 4 Restart | What must survive a restart does, and what must not does not. | `tests/scenarios/restart-*.scn` | `threshold run` with `restart`; from M2 against the real store |

Fixture Games live in `tests/fixtures/games/<id>/game.ts` (ARCH §11: what no M1 Game exercises is proven by a fixture).
A Game author's whole test suite is tier 2: a few `.scn` files and no code (`project:G3`, `project:V10`).

**Tier 1 — zero means zero.** Red when the snap of ARCH item 7 is removed: twelve subtractions of 100/12 leave 3.55e-15,
and a traveler at 3.55e-15 is never eliminated. The ceiling is 12 on purpose: with a ceiling of 3 the same sum lands at
−1.4e-14, the ordinary clamp at zero hides the missing snap, and the test could not fail. (Both figures computed with node.)
```ts
// modules/server/metrics/bounded.test.ts   (function names are the implementer's; the assertions are binding)
test('zero means zero', () => {
  let v = 100                                                            // stored health, full
  for (let i = 0; i < 12; i++) v = bounded.add(v, -1, { ceiling: 12 })   // twelve one-point hits on twelve points
  expect(v).toBe(0)                                                      // toBe, never toBeCloseTo
  expect(bounded.add(100, -0.3, { ceiling: 1 })).toBeCloseTo(70, 9)      // a fraction is real: not 100, not 0
})
```

**Tier 2 — the crossover (ARCH §11 acceptance 3).** Red if trivia's `interpret.vitality` is removed, if a refused use
spends the item, or if the inventory does not travel (`project:U2`). The `ada!` line is its negative counterpart.
```
# tests/scenarios/apple-buys-a-guess.scn
seed 7
ada> enter text-adventure
ada> take apple
  @ ada.inventory has apple
ada> leave
ada> enter trivia
  cannot consume apple              # the lobby is outside the poll
ada! consume apple                  # sent anyway: refused …
  @ ada.inventory has apple         # … and the apple is kept
bo> enter {ada.room}
ada> start
  can consume apple
ada> consume apple
  + guesses 1 → 2
  cannot consume apple
  @ ada.inventory lacks apple
```

**Tier 3 — a sealed score and the single primary (ARCH §11 acceptance 5 and 6).** Red if `project()` stops hiding a
sealed change, or if intake stops checking the primary (`v0:U1`).
```
# tests/scenarios/sealed-score.scn
seed 7
ws
ada> enter trivia
bo> enter {ada.room}
ada> start
ada:companion! guess B              # a second surface of ada's session tries to act
  @ ada.guesses = 1                 # nothing was spent
stage! guess B
ada> guess B
  ~ score 0 → [1-9]                 # ada is told at once
  bo - score                        # bo is told nothing about it
  @ ada.score > 0                   # yet it is real on the server
bo> look
  + ada 0                           # bo's scoreboard still says 0
bo> guess C                         # the step ends: nobody can still act
  ~ scores: ada [1-9]
```

**Tier 4 — a restart, honestly.** M1 has no persistence, so the true statement is that a restart forgets and the server
says so; writing it now also proves the `restart` line before M2 depends on it. At M2 the file is deleted, not kept
beside its successor (`me:code-common:CR3`), and `restart-remembers.scn` asserts: ada still holds the lantern and her
Realm-scoped metrics; a Room kept `forever` has its state; a match Room is gone and its travelers stand in the hub with
what they carry; a unit cut off mid-way left nothing behind (ARCH 4.10).
```
# tests/scenarios/restart-forgets.scn        true in M1; replaced at M2 by restart-remembers.scn
ada> enter text-adventure
ada> take lantern
restart
  + store memory                    # the server says so when it starts
ada> inventory                      # accepted: her old session is unknown, so she is a new traveler
  - lantern
```

**What makes a test count:**

- **It was red first.** A test is written before the code it tests and is seen to fail for the stated reason. That first
  red run is the bite proof of an ordinary test and costs nothing extra.
- **The critical list gets more** (`project:R5`): a negative counterpart and one recorded `bite` cycle each. The list is
  `tests/critical.md`, one line per entry: its id, its positive test, its negative test. For M1 it holds the seven
  acceptance outcomes of ARCH §11 and these invariants: a batch applies whole or not at all; a runaway chain undoes its
  whole unit; one primary per session, both checks; the inventory is shown in every Game; zero means zero; a sealed
  value stays sealed; a Game with an unwritten core answer is refused; the minting cap holds. M1-P6 adds three for
  settings: a held value is where the hold put it after every unit; a wrong setting changes nothing; only the owner
  key sets a Realm setting.
- **A whole-output snapshot is not one of the five things.** It is re-approved wholesale and then asserts nothing anyone chose.

## 4. Gates

**A chunk passes seven members and a phase passes four more. Each member states what it defends against, what "met"
looks like, what it leaves to others, and how severe a finding outside its bar may be; each is proven to bite once.
Every member says what is permitted. The threat in every row is a careless implementer, not an adversary. How much a
chunk gets is set by how many defensible readings it has, not by its size:**

| Route | For | Gets |
|---|---|---|
| Forced | one right answer: the workspace, library content, a Game copied from `_proof-v2` | C1–C6; no review |
| Bounded | one module with a clear contract: an effect type, a metric kind, a `words` entry, a tool of section 2 | test first; C1–C6; C7 with one reviewer |
| Open | what later chunks stand on: the dispatcher, `project()`, the loader, a spine, the wire | test first; C1–C6; C7 with one reviewer and one breaker |
| Novel | nobody knows what right looks like: the `go to` pilot (M4) | a spike against one fixture level first; then as Open |

### The chunk gate — the worker runs `gate chunk <id>` and pastes its output; the phase manager runs it again

| Member | Defends against | Met when | Out of scope (what covers it) | Cap outside the bar | First bite |
|---|---|---|---|---|---|
| C1 types | code, or a Game, that no longer compiles against the contract | `tsc --noEmit` under the repository's strict settings exits 0 over the workspace and `games/`; files checked > 0 | behaviour (C2, C3); whether a type could be tighter | minor | write `costs: 'gueses'` in trivia: red |
| C2 unit | a pure rule that changed its answer; a test dropped to get to green | Vitest: failed 0; run > 0; run ≥ the count in `.ai/gate-baseline.json`, which the phase manager's accepting run raises; the skipped tests are exactly those named in the exceptions file | what a player sees (C3) | minor | remove the snap: "zero means zero" red. Filter to zero tests: fail, not pass |
| C3 scenarios | behaviour broken as a player meets it | `threshold run` over every `.scn` under `tests/scenarios/` and `games/*/tests/`: failed 0; files > 0; every file has ≥ 1 assertion. The files that must fail, under `tests/fixtures/scn/`, are not in this set: only the runner's own tests run them | wording and taste (the owner's playtest) | minor | make the apple give 2 guesses: red. Run a file with no assertion: fail |
| C4 load | a Game that stops loading, or one that loads when it must not | every folder under `games/` is accepted; every folder under `tests/fixtures/refused/<code>/` is refused with exactly that code; folders checked > 0 | play (C3) | minor | delete `core.vitality` from the adventure: red. Make a refused fixture valid: red |
| C5 proof | "done" with no test behind it | every line of `tests/acceptance/<chunk>.list` — the chunk's acceptance lines from `PLAN.md`, each followed by its test ids — names at least one test, and each ran and passed in this run; lines > 0 | whether the test is a good one, and whether the list matches the plan (C7) | medium | name a test id that does not exist: red |
| C6 friction | `project:R9` written down and not lived | the worker's final message ends with a `FRICTION` block that `gate friction` accepts, `used:` and `raw:` included (section 5) | whether the report is complete | minor | pipe in a reply without the block: fail |
| C7 review | a test that cannot fail; work that passes its tests and still departs from the contract | the reviewer answers three questions and grades no finding high: (1) for each new test, the one-line change to product code that turns it red; (2) for each acceptance line of the plan, its test and which of the five things that test asserts on; (3) each place the chunk departs from `docs/v0/threshold.d.ts` or the ARCH section it names | style, naming, other designs; anything a member above would catch on its next run | medium, logged, not fixed now | once: plant `expect(true).toBe(true)` in a scratch copy; the reviewer must grade it high under question 1 |

- **C7 grades by when a wrong answer would surface**: on the next run of an existing member, at most medium; only after
  later chunks have built on it, high. Only high blocks. The reviewer is told that success is "buildable, with medium
  and low findings listed". The loop is review first, at most two rounds: if a high finding stands after the second
  review, the chunk stops, its phase stops with it and the PM reports (`PLAN.md` section 5, stop 2). There is no re-cut,
  and no unreviewed fix is accepted.
- **The breaker** (Open route) may do one thing: write up to three scenario files that try to break the chunk's
  acceptance lines through the player seam, and run them. A file that fails is a high finding and becomes a test.
  Before `threshold run` exists — in a chunk cut before M1-17 has merged — its files are Vitest files that drive the text
  client in process and assert on printed lines or exit codes (`PLAN.md` section 2, rule 3).
- **Three states per member**: `pass`, `fail`, `skipped-<reason>`. A member whose subject is not built yet reports
  `skipped-no-subject` (C3 until `threshold run` exists, C4 until the loader does); `PLAN.md` names the chunk that ends each.
- **The legal move** when a member cannot honestly be met is one entry in `.ai/gate-exceptions.md`: the member, the
  test id, the claim, what would refute it, and the trigger that removes it (`project:R6`). The phase manager accepts
  or refuses it. Lowering the C2 baseline is such an entry.

### The phase gate — the phase manager runs `gate phase <phase>` before reporting to the PM

| Member | Defends against | Met when | Out of scope (what covers it) | Cap outside the bar | First bite |
|---|---|---|---|---|---|
| P1 whole tree | chunks that each passed and do not hold together | C1–C4 on the whole tree, every member `pass`; the only state permitted here is `pass` | review of old chunks | minor | the bites of C1–C4 |
| P2 acceptance | a phase or a milestone called done with an outcome unproven | every line of `tests/acceptance/<phase>.list` names test ids that ran and passed, and in a milestone's last phase every line of `<milestone>.list` too (M1: the seven of ARCH §11). A list holds testable outcomes only, printed in `PLAN.md` under the phase's heading; the worker whose test proves a line adds its id. A bite and the cold play are never lines of a list | outcomes of later milestones | high for a listed line; none for an unlisted one | strike one test id from the file: red |
| P3 real processes | a seam that works in one process and not between two | every scenario marked `ws` passes through `threshold up`, real `threshold do` processes and a real socket, and its transcript equals the in-process one; files > 0 | load and speed | medium | drop the `done` message in the socket transport only: in-process green, P3 red |
| P4 cold play | a text client that passes scripted tests and that a new agent cannot work out (`project:U7`) | one fresh worker, given only a server address and "run `threshold help`", plays each Game of the milestone from the hub's door to a result. The server is started from one home, and the player gets a second, empty home that holds only the server's address, so that home's usage log holds the player's calls and nothing else. The server stays up until the PM has read it once more, when it proves the phase the cold play closes (in M1: M1-P5; the PM then stops it, and M1-P6 needs no such server). Checked by facts, read from the player's home and written nowhere in it: for each Game, `inspect` shows a Room that one of that home's travelers played to a result (a live Room, or one on the dev channel's list of ended Rooms), and that home's usage log holds only `help`, `do`, `look` and `wait` | playing well; winning; wording it disliked (a friction report) | minor | run the checker on a log holding an `inspect` call and an unresolved Room: fail |

- **Walked by hand once per phase, with no exit code:** every entry of `tests/critical.md` has at least its two tests and a dated
  record in `.ai/bites.md`. A record is one cycle per gate member and per critical entry, made once, never re-run for
  freshness, never an input to a gate, and remade only when its member or test is replaced. The phase manager makes
  each cycle itself with `bite`; a worker's word is not the record.
- **Printed, not gated** (whether a number is good is a judgement): lines per command by tool; the cold player's calls
  per Game; the friction tally. **P4 costs one worker, once per milestone: about 100k–150k tokens by the per-agent
  figure. That is not spend: with cache reads counted, it is part of the 12M that `PLAN.md` gives chunk M1-34**; it is
  the only direct test of what the owner asked for: that a Claude can sit down and play.
- **The roster is provisional.** `.ai/gates.md` holds the operating copy, reviewed whenever a gate fires, whenever a
  defect gets past one, and at every phase end. A member that twice fails to get a reachable "met" becomes a printed report.

## 5. The friction loop

**Every worker ends every turn with one fixed block. The phase manager files it, counts it, and at the next chunk
boundary changes a tool, builds one, or writes down why not. A running worker is never interrupted with a new tool:
the next worker inherits it.** (`project:R9`, `project:P5`)

**The format** — the last thing in a worker's final message:
```
## FRICTION M1-07
used: do×31 (4 refused) · run×9 (2 failed) · inspect×6 · look×5 · check×3 · wait×2 · median 6 lines     ← `threshold usage`, pasted
raw: 3                                             ← calls made to see or drive the game that were not `threshold` or `gate`
- [see] 5 calls · tool: inspect · did: ran `inspect traveler` in two Rooms and compared by eye · wanted: one command that shows a traveler's metrics in two Games side by side
- [assert] 2 calls · tool: run · did: wrote `~ score 0 → [1-9]` because the clock made the number unknowable · wanted: `@ ada.score = left`
- [cannot] tool: do · did: nothing worked · wanted: to answer the yes/no question an `fx.ask` put to me
```

- One line per friction. The kind is one of `see`, `act`, `wait`, `setup`, `assert`, `debug`, `docs`, `cannot`; `cannot`
  means a player could do it and the text client could not, or an outcome could not be asserted at all. `calls` is the
  tool calls it cost, `did` the command shape used, `wanted` one line naming the command that would have done it.
  With nothing to report, the block is the header, `used:`, `raw:` and the line `- none`.

**Where it is kept.** The phase manager pipes each block, unedited, to `gate friction <phase>`, which appends it to
`.ai/friction/<phase>.md`; nothing else writes that file, so parallel workers cannot collide. What was done goes in
`.ai/friction/DECISIONS.md`, one line per decision: the reports it answers; `built`, `changed` or `declined`; the
reason; the tool's "done when". **Who reads it, and when.** The phase manager: as each chunk returns it files the block
and looks only for `cannot`; at each chunk boundary it re-counts the file by kind and by tool (a `grep`, not a
re-read); at the phase end it sends the PM at most ten lines — the top three frictions; what was built, changed and
declined; the usage line summed over the phase. The top session shows that to the owner.

**The rule for acting:**

1. **`cannot` is a defect in the seam, not a wish.** It is fixed at once by a worker of its own (Bounded, with its own
   id), before any chunk that depends on it. It waits for no count and is outside the cap of rule 4.
2. **Build or change when the evidence repeats:** the same `wanted` from two workers; ten or more calls in one report;
   or `raw` of five or more for one command shape. Frequency alone is not enough: a cheap call needs no wrapper.
3. **Change a tool before adding one.** Each new command is a line of the help card that every worker reads.
4. **Bound it before building it.** Write the "done when" and one example with its output first. Up to about 3k tokens
   of code, the phase manager schedules it as a Bounded chunk at the chunk boundary where the evidence repeated, at
   most two a phase. Past either limit the PM decides: the phase manager asks by returning `needs-pm`.
5. **Declining is a legal answer**, recorded with its reason. Everything else waits in the file for the phase-end review.
6. **Check that it worked.** If two workers report the same friction after the change, the tool is wrong: change it once
   more or remove it. A tool with no use in a whole phase's usage logs is listed for removal at the phase end.

## 6. Later milestones

**The browser and 3D get the same treatment: make the picture into text, assert on the text, and compare it with what
the text client prints for the same traveler. A screenshot is taken last, for the owner, and is never a pass or a
fail.** Each tool is built when its subject exists, not before.

- **`threshold page --as NAME [--viewport phone]`** (M2, the first browser chunk; ~3k and a headless browser, which the
  M2 plan must add) opens the web client as that traveler and prints the page as text: each block with its kind and
  words; each control with its role, name and whether it is enabled; counts of console errors and failed requests;
  `scrollWidth` against `clientWidth`; each image's loaded size. Its last line is the parity check: `parity with text:
  0 blocks missing · 0 commands without a control · 0 controls without a command`. Browser and text client render the
  same `view` and `commands` messages (ARCH 6.8), so any difference is a defect in one of them. A browser test is still
  a `.scn` file, with `page` assertion lines. **Replaces:** screenshots to see whether anything rendered; selectors.
- **`threshold scene --as NAME [--map]`** (the first chunk that draws a Three scene, M2 or M3; ~3k) prints what one
  debug function behind the engine facade (`v0:D21`) returns: each named entity with its position, size, material and
  whether it is visible and in the camera's view; draw calls; the canvas size; the share of sampled pixels that are not
  background; with `--map`, a character map from above or the side. Its parity line: every Thing the view says is
  visible has an entity within tolerance of its server position. **Replaces:** a picture to learn whether the board is there.
- **`threshold shot`** (M2; ~0.3k) writes a PNG. An agent opens one only when `page` and `scene` are clean and the
  question left is one of taste. **A visual question gets a number first**: alignment is bounding boxes; colour is a
  computed style; "did the image load" is its natural width; a phone layout is overflow and tap-target sizes.
- **Real-time worlds (M4)** are tested through the text client's verbs above the controls and its event feed (ARCH
  6.7), under the manual clock, with `advance` stepping ticks: `go to flag` arrives, or stops and names the hazard.
- **Gates arrive with their subjects:** at M2, P4 runs a second time through `page`, and a new member requires a clean
  parity line for every M1 scenario replayed in the browser; each gets its four fields and its bite then. **What
  always needs a person** is whether it is fun and looks right: the owner playtests when he likes; nothing waits for him.

## 7. What this asks of the build beyond ARCHITECTURE.md, and the decisions made here

**Seven additions to the server and the text client, all small and all in M1. The planner should treat them as part
of ARCH 4.2 and 6; the reviewer should check that the two documents agree on them.**

| Addition | Where | Why |
|---|---|---|
| `THRESHOLD_HOME` holds profiles, the server address, `session.log`, `usage.log`, `runs/` | text client | parallel workers must not share state; ARCH names only `$XDG_STATE_HOME` |
| `threshold up` / `down`; `serve --dev --seed --clock manual` | server, `bin/threshold` | one call to a ready server; repeatable runs |
| One injectable clock behind every timer; `advance` | server (ARCH 4.2, "clocks") | a 60-second step must not cost 60 real seconds, and a replay must be exact |
| The dev channel: read state, read the effect log (last 500 units per Room), keep the list of ended Rooms with their outcome, advance the clock | server, only with `--dev` | `inspect`, the `@` assertions, and P4's check after a Room has emptied |
| `do` accepts several commands; `wait --timeout 0s` prints the backlog and returns | text client | fewer calls; how the runner reads another traveler's backlog over a socket |
| Short readable ids; item instances as `<type>-<n>` | `shared/ids` | output rule 4 |
| `run`, `record`, `inspect`, `usage`, `help`; the scripts `bin/gate` and `bin/bite` | `modules/text`, `bin/` | section 2 |

Decisions, all Claude's: (1) the scenario file is the one test format for anything a player can meet, and a recording
is a scenario; (2) tests run in one process by default, and a marked subset also through real processes; (3) truth is
read through a dev channel that is absent unless asked for; (4) recording and usage logging are always on; (5) the
critical list, not every test, gets a recorded bite; (6) no coverage threshold and no mutation run in v0; (7) a cold
play-through by a fresh agent is a phase gate; (8) one script is the only writer of the friction files. (9) From the
2026-07 charter, kept: a log line is never proof — observe the effect; report what was observed, never inferred; debug
lines stay, quiet by default (`project:P11`). Not carried over: per-stage verification arrays, `playlite`, the debugger.
