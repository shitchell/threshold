# Threshold v0 — implementation plan

Written 2026-12-26 by Claude (the planning agent of the plan workflow), while the owner was asleep. Every choice here that is not a library element is Claude's, and the owner has confirmed none of it. The `.gvp/` library is canonical (`project:R8`). `docs/v0/ARCHITECTURE.md` ("ARCH") owns what is built, and `docs/v0/threshold.d.ts` is the contract. `docs/v0/TESTING.md` ("TESTING") owns how it is proven. This document owns the order and the cut. Where they disagree, a worker takes ARCH's reading for behaviour and TESTING's for proof, writes the disagreement into `.ai/residue.md`, and carries on.

- **Ids.** `v0:D52` is a library element (`cairn inspect <id> --no-registry`). `R1`–`R7` are the rulings in `docs/sketches/round-2/RULINGS.md`. "ARCH item 9" and "ARCH N4" are the numbered rows of ARCH §2 and §10; they are Claude's decisions and are not library elements yet. "§7 rounds" is that list in `docs/sketches/round-2/SYNTHESIS.md` §7.
- **Words.** A **chunk** is one worker's task, sized to about 100 turns. A **phase** is the chunks one phase manager owns. A **milestone** ends in something a person can play and an agent can test. Chunk ids are `M1-07`; phases are `M1-P0` … `M1-P5`.
- **Sizes are in tokens, two kinds.** *Written* is the code and tests a chunk leaves in the tree (ARCH's sizes, plus about as much again in tests). *Spend* is every token processed to get there, cache reads included: about turns × average context (`agent-token-economics`: 44k to start, 3k more each turn, so 60 turns ≈ 8M, 80 ≈ 13M, 100 ≈ 19M), plus 2M for a reviewer, 4M for a breaker and 2M of the phase manager per chunk. Spend is not the smaller per-agent figure the Workflow tool reports. Both are estimates, good to about ±50%.

## 1. The plan in one page

**v0 is five milestones. Milestone 1 is 34 chunks in six phases — 28 that build and 6 that close a phase — at about 270k tokens written and about 570M tokens of spend. The build stops at the end of milestone 1 for the owner's go-ahead.**

| | Delivers | A person can play | An agent can test | Written · spend |
|---|---|---|---|---|
| **M1** | The text-first slice: server core, the contract as a package, `rounds`, the `text` world, a flat hub, the text client, in memory | trivia, the party game and the text adventure in a terminal (`threshold play`), with Claudes beside them, and an apple from the adventure buying a guess in trivia | scenario files through the real server and text client; a cold play-through | 270k · 570M |
| **M2** | Persistence; the browser client, the stage, phones, surfaces and identity in the browser; `threshold names` | the same three Games in a browser, on a TV with phones, across a LAN; a restart forgets nothing | `restart-remembers.scn`; `threshold page` and `scene` with a parity line | ~115k · ~360M |
| **M3** | `turns` and `board` | Pente on a 3D board (text first) | the text grid; `scene` | ~60k · ~200M |
| **M4** | `side-view`: the tick loop, bodies, the pilot | a side-view platformer, by keys, by phone and by text | verbs above the controls under the manual clock | ~85k · ~300M |
| **M5** | The walkable hall, `placards`, `exchange` | the 3D hub and trading; v0's suite is complete | every Game through both clients | ~45k · ~170M |

| Phase of M1 | Chunks, in order (∥ = may run at the same time) | Ends with | Written · spend |
|---|---|---|---|
| M1-P0 clean slate, contract, gates | 01 → (02 ∥ 03 ∥ 05) → 04 → 06 | the prototype gone; seven Games compiling against the contract; a gate seen to fail | 28k · 56M |
| M1-P1 join and act | (07 ∥ 08 ∥ 09) → 10 → 11 → 12 | a text client joins, enters a Game and sees its act applied | 61k · 120M |
| M1-P2 tests as scripts | (13 ∥ 16) → (14 ∥ 17) → 15 → 18 → 19 | scenario files are the test format; the whole action path; who sees what | 54k · 119M |
| M1-P3 the first real Games | (20 ∥ 21) → 22 → 23 → 24 | trivia and the party game play from lobby to results through the text client | 50k · 99M |
| M1-P4 things that travel | 25 → 26 → 27 → 28 → 29 | an item taken in one Game means something in another; health and conditions; the door card | 45k · 92M |
| M1-P5 the adventure, the hub, acceptance | ((30 → 31) ∥ 32) → 33 → 34 | milestone 1's seven outcomes proven; a cold agent plays all three Games; the build stops | 31k · 84M |

## 2. Rules that hold for every chunk

**A chunk is done when its own check lines hold, `gate chunk` agrees and its worker has filed a friction block. How much review it gets is fixed here by route; a worker does not choose it.**

1. **Where commands run.** From the root of the chunk's own git worktree, after `pnpm install --frozen-lockfile`, `export PATH="$PWD/bin:$PATH"` and `export THRESHOLD_HOME=$(mktemp -d)`. So `threshold`, `gate` and `bite` are always that worktree's code, and two workers never share a server or a profile.
2. **What "Check" means.** The worker copies the chunk's check lines into `tests/acceptance/<id>.list`, each followed by the ids of the tests that prove it (gate member C5), runs the commands and pastes what they printed. An expected result shows the shape; exact words come from `shared/words`, so a test asserts on a short fragment (`guesses 1 → 2`), an exit code, the command list or an `inspect` value (TESTING §3). Then `gate chunk <id>` must exit 0 — or 3 while the only skipped members are the ones rule 4 allows at that chunk. The phase manager runs it again on the merged tree, and that run is the one that counts. **Before `gate` exists.** M1-01 is built before `gate`, and M1-03 and M1-05 run beside M1-02, so none of the three has `gate` in its worktree: for these three the worker runs its Check lines only, and so does the phase manager when it accepts them. M1-03 and M1-05 still write their `.list`, and `gate chunk` first counts at their merge, which comes after M1-02's. M1-01 writes no list: M1-02 writes `tests/acceptance/M1-01.list`, and the phase manager runs `gate chunk M1-01` with M1-02's merge. **The shared lists.** A worker whose test proves a line of its phase's acceptance list (printed under the phase's heading in section 3, each line naming its chunk), of `tests/acceptance/M1.list` or of `tests/critical.md` adds that test's id under the line, in the commit that adds the test. Each entry of those three files is its own paragraph with a blank line after it, so chunks that run side by side never change neighbouring lines. The last building chunk of each phase — M1-04, 11, 18, 23, 28 and 33 — checks that its phase's list is complete: one of its Check lines is `gate phase M1-P<n>` printing P2 `pass`. Where an earlier chunk's line has no id, it adds the id of that chunk's test; a line that no test proves goes on its `left:` line. The phase manager writes no test and adds no id.
3. **Routes** (TESTING §4). *Forced*: one right answer; C1–C6, no review. *Bounded*: test first, one reviewer. *Open*: later chunks stand on it; test first, one reviewer and one breaker. *Novel*: a spike first (none in M1). Each chunk prints its route. A worker who meets a real choice inside a Forced chunk stops and says so, and the phase manager re-routes it. **A breaker before the runner exists.** A breaker writes up to three scenario files and runs them with `threshold run`, which arrives in M1-17. The five Open chunks that are cut before M1-17 has merged — M1-07, 09, 10, 11 and 14 — get their breaker all the same: there it writes up to three Vitest files under `tests/break/` that drive the text client in process (the functions `bin/threshold` wraps: `do`, `look`, `check`) and assert on printed lines or exit codes. C2 runs them like any other Vitest file.
4. **When each gate member starts, and where its bite is recorded.** `tools/gate.subjects.json` says which of C3, C4 and P3 have a subject; only the chunk named here may switch one on.

| Member | `skipped-no-subject` until | Bite recorded in | The bite |
|---|---|---|---|
| C1 types · C2 unit | — | M1-06 | `costs: 'gueses'` in `games/trivia/game.ts` · break `extend`'s merge; a filter that matches no test must fail |
| C5 proof · C6 friction · C7 review | — | M1-06 | a test id that does not exist · a reply with no FRICTION block · a planted `expect(true).toBe(true)` graded high |
| C4 load | M1-09 | M1-12 | delete `core.vitality` from `games/text-adventure`; make a refused fixture valid |
| C3 scenarios · P3 real processes | M1-17 | M1-19 | break a fixture rule; a `.scn` with no assertion must fail · drop `done` in the socket transport only |
| P1 whole tree · P2 acceptance | — | M1-06 | (P1 is C1–C4) · strike a test id from `tests/acceptance/M1-P0.list` |
| P4 cold play | M1-33 finishes its checker; it runs only under `--cold`, in M1-34 | M1-34 | a usage log holding an `inspect` call and an unresolved Room |

5. **Isolation and merging.** One worktree per running worker, cut from the tip of the build branch (named in the PM's brief) after the chunks it needs are merged. The phase manager merges in chunk-id order, reruns the gate, and commits through the `git` wrapper with explicit paths (never `git add -A`; nothing is pushed). Chunks marked "beside" touch different folders. Every registry (effects, words, blocks, metric kinds, spines, the text client's subcommands) finds its pieces by file, so adding a piece adds a file and edits none.
6. **Bounds.** A worker aims at 100 turns and stops at 120: it reports what is done and what is not, and the phase manager cuts the rest as a lettered chunk (`M1-07b`). Such a continuation is not counted against the dispatch cap, and a chunk may have two (section 5, stop 7). A phase manager hands over to a successor at 120 turns or 250k of context, through its status file. Nothing waits for the owner. **A choice this plan gives to the PM** reaches it by the phase manager returning `needs-pm` with one question; the PM writes its answer into the phase's state file and into `.ai/residue.md` section C, and relaunches the manager in `resume` mode (section 5, stop 8 bounds it).
7. **The closing chunk** of each phase is the phase manager's own work: (a) `gate phase M1-P<n>`, whose P2 reads `tests/acceptance/M1-P<n>.list` — the acceptance list printed under the phase's heading in section 3, testable outcomes only — and, in M1-P5, `M1.list` as well. A bite and the cold play are never lines of a list: bites belong to (b), the cold play to P4; (b) make and record, with `bite`, the bites assigned to it; (c) the phase-end friction review of TESTING §5: every repeated want that rule 9 has not already answered gets its line in `.ai/friction/DECISIONS.md` — built, changed or declined — and a tool that no usage log of the phase shows in use is listed for removal. The counting itself is done at every chunk boundary (rule 9), not here; (d) at most ten lines to the PM. It implements `project:R9` and `project:R5`. About 6M each.
8. **Tools arrive when first needed** (TESTING §2): `gate`, `bite` in M1-02 · `up`, `down`, `help`, `usage` in M1-07 · `check` in M1-09 · `inspect`, `advance` in M1-13 · `run`, `record` in M1-17 · `page`, `scene`, `shot` in M2. Before M1-07 a friction block's `used:` line reads `none`.
9. **Friction is counted at every chunk boundary** (TESTING §5; `project:R9`). When it files a chunk, the phase manager pipes each FRICTION block to `gate friction` and counts the phase's file by kind and by tool (`grep -c`, never a re-read). When the evidence repeats (TESTING §5, rule 2) it writes the DECISIONS line — the tool's "done when" and one example with its output — commits `.ai/friction/DECISIONS.md` by name, and dispatches one tool-change worker at that boundary, before it cuts the next chunk: Bounded, id `M1-P<n>-T<k>`, up to 3k of code. At most two a phase; a third, or a bigger one, is the PM's (`needs-pm`). A `[cannot]` report waits for no count: it is fixed at once by a worker of its own (Bounded, id `M1-P<n>-C<k>`, up to 3k of code, its DECISIONS line written and committed first), before any chunk that depends on it, and it is outside that cap. A running worker is never interrupted with a new tool. These workers are not in section 1's estimates (about 8M each); they come out of the quarter that stop 5 adds for rework.

## 3. Milestone 1, chunk by chunk

### M1-P0 — clean slate, contract, gates

**Ends with the old prototype gone, the seven Games compiling against the contract as a real package, and each gate member that has a subject seen to fail once.** "Gone" means no tracked file under `packages/`: the root checkout keeps the prototype's ignored leftovers (`packages/*/node_modules`, `packages/web/dist`), which nothing reads.

**Acceptance list** — the lines of `tests/acceptance/M1-P0.list`, which P2 reads (section 2, rules 2 and 7). Testable outcomes only: the bites are rule 7(b)'s, and the prototype's removal is M1-01's Check.
- `gate` reports each member as `pass`, `fail` or `skipped-<reason>`, and fails a list line whose test id does not exist · M1-02
- the package's types are the contract file's, and the eight proof folders compile against them with 0 errors, `mistakes` with 29 · M1-03
- `game`, `extend`, the metric makers and the 26 `fx` constructors return plain data, and a variant merges over its base · M1-04
- every wire message round-trips through `encode` and `decode` · M1-05

#### M1-01 · Workspace — the prototype is gone and an empty v0 workspace installs, type-checks and runs one test
- Forced · 3k · ~6M · needs nothing · implements `v0:D36`, `v0:D4`, `v0:P8`, `me:code-common:CR3`, ARCH N1, N7
- **Builds:**
  - Removal: tag the present commit `poc-reference` (M4 mines `physics2d` from it), then remove every tracked file under `packages/`, and the old `pnpm-lock.yaml` (`git rm`). "Gone" is a statement about tracked files: after the merge the root checkout still holds the prototype's ignored leftovers (`packages/*/node_modules`, `packages/web/dist`), and nothing reads them.
  - Workspace: root `package.json` (scripts `typecheck`, `test`; dev dependencies `typescript`, `tsx`, `vitest`, `zod`, `ws`, `@types/ws`, `@types/node`), `pnpm-workspace.yaml` (`modules/*`; keep the two `esbuild` build permissions), `vitest.config.ts`, a root `tsconfig.json` over `modules/`, `tools/` and `games/` that extends the unchanged `tsconfig.base.json`.
  - Layout: `modules/{threshold,shared,server,text}/`, each with `package.json` and one `index.ts` per folder ARCH §3 names. Empty `library/`, `games/`, `tests/{scenarios,fixtures/games,fixtures/refused,acceptance}/`. `bin/threshold`: a wrapper over `tsx modules/text/main.ts`, which finds each subcommand by file and has none yet.
- **Check:**
  - `git ls-files packages | wc -l; git tag -l poc-reference` → `0`, then `poc-reference`
  - `pnpm install --frozen-lockfile && pnpm typecheck && pnpm test; echo $?` → `0`; at least 1 test passed, 0 skipped
  - `threshold nope; echo $?` → one usage line; `2`

#### M1-02 · `gate` and `bite` — every mechanical check is one call, and a test can be shown to fail
- Bounded (a tool; its end is its "done when") · 4k · ~12M · needs 01 · beside 03, 05 · implements `project:R5`, `project:V5`, `project:P15`, `project:R9`, `project:R6`, `v0:D25`
- **Builds:** `bin/gate` and `bin/bite` (TypeScript under `tools/`) as TESTING §2 and §4 describe: `gate chunk <id>` (C1–C5, one line per member, three states, at most three failures each with its rerun command), `gate phase <phase> [--cold <home>]` (P1–P3; with `--cold`, P4 as well — its checker needs the usage log, `inspect` and Rooms, so M1-33 finishes it, and until then P4 reports `skipped-no-subject`), `gate friction <phase>` (checks a FRICTION block on stdin, appends it to `.ai/friction/<phase>.md`). `tools/gate.subjects.json`. `.ai/gate-baseline.json`, `.ai/gate-exceptions.md`, `.ai/bites.md`, `.ai/friction/DECISIONS.md`. `tests/critical.md` (TESTING §3's list, each entry naming the chunk that brings its tests), `tests/acceptance/M1.list` (the seven outcomes of ARCH §11) and one `M1-P<n>.list` per phase (the acceptance list printed under each phase's heading in this section), laid out as rule 2 says and with no test ids yet except this chunk's own. `tests/acceptance/M1-01.list`: M1-01's Check lines with the ids of the tests that prove them (M1-01 was built before `gate` and wrote none); `gate chunk M1-01` must pass with it, and the phase manager runs that with this chunk's merge (rule 2).
- **Check:**
  - `gate chunk M1-02; echo $?` → five member lines; C1, C2, C5 `pass`; C3, C4 `skipped-no-subject`; `3`
  - `echo "all done" | gate friction M1-P0; echo $?` → names the missing block; `1`; nothing appended
  - `BITES_FILE=$(mktemp) bite "unknown subcommand exits 2" --in modules/text/main.ts --replace '<the code that exits 2>' '<the same, exiting 0>'` → `broken → red … restored → green, file identical`; the same against a test that cannot fail → `DID NOT BITE`, exit 1, nothing recorded

#### M1-03 · The contract as a package — the declaration file is what `import … from 'threshold'` type-checks against, and the seven Games exist as files
- Forced · 4k · ~6M · needs 01 · beside 02, 05 · implements `project:P2`, `project:P15`, `project:G3`, `project:V10`, ARCH N2, ARCH §11 outcome 7
- **Builds:**
  - The package: `tools/gen-contract.ts` writes `modules/threshold/index.d.ts` from `docs/v0/threshold.d.ts` (the `declare module` wrapper removed). `modules/threshold/contract.test.ts` regenerates and compares. `modules/threshold/proof.test.ts` compiles the nine folders of `docs/sketches/round-2/_proof-v2/` against the package's types (the hub from a copy that says `placards`; the sketches are not edited).
  - The Games: `games/{hub,trivia,trivia-hearts,party-prompt,party-prompt-family,text-adventure,text-adventure-barrow}/game.ts`, copied from `_proof-v2` without their header comments (those describe the sketch): a variant imports `../<base>/game` and calls `extend`; the adventure gains `apple: { item: 'apple', at: 'cellar' }`. `games/tsconfig.json` with `lib: ES2022` and `types: []`.
- **Check:**
  - `pnpm vitest run modules/threshold` → passes: eight proof folders at 0 errors, `mistakes` at exactly 29; editing either copy of the contract alone turns `contract.test.ts` red
  - `pnpm typecheck; echo $?` → `0`, with the seven game files among the files checked
  - `bash docs/sketches/round-2/check.sh docs/sketches/round-2/_proof-v2/mistakes docs/v0/threshold.d.ts` → `"tsc_errors":29` (true today; it guards the contract file itself)

#### M1-04 · The authoring package — `game`, `extend`, the metric makers and all 26 `fx` constructors return plain data
- Bounded (`extend`'s merge has two or three readings) · 10k · ~14M · needs 03 · implements `v0:P6`, `v0:D18`, `project:G3`, `project:P8`, ruling row 7
- **Builds:** in `modules/threshold/`: `game`, `extend` (objects merge by key; scalars, arrays and functions replace; `{ also }` keeps the base's rule and appends), `int`, `budget`, `flag`, `fx` (26 constructors, each returning `{ effect: '<name>', … }`), `board` and `deck` (plain data that the loader will refuse), and `conformance.ts`, which assigns the implementation to the contract's types.
- **Check:**
  - `pnpm vitest run modules/threshold` → passes, including: a patch merges an object by key and replaces an array; `{ also }` runs the base's rule, then the patch's; each of the 26 `fx` names returns data that survives `JSON.stringify`
  - `tsx -e "import('./games/trivia-hearts/game.ts').then(m => console.log(Object.keys(m.default.def.rounds.steps).join(), JSON.stringify(m.default.def.core.vitality)))"` → `guess,reveal {"ceiling":3}`
  - `gate phase M1-P0` → P2 `pass`: every line of `tests/acceptance/M1-P0.list` has a test that ran and passed (rule 2). The list did not exist while M1-03 and M1-05 ran, so this chunk adds the ids for their lines

#### M1-05 · The wire as schemas — every message is declared once, and one pair of functions makes bytes
- Bounded (ARCH §5's tables fix the list; M1-07 is where the wire is tried) · 7k · ~12M · needs 01 · beside 02, 03 · implements `v0:D32`, `v0:P5`, `v0:P11`, `v0:D33`, `v0:P8`
- **Builds:** `modules/shared/ids` (join codes, `<type>-<n>`, `r41.3`; no UUID in brief form). `modules/shared/wire/`: one Zod schema per message of ARCH §5 except `input`, one file each, unknown keys kept; `encode` and `decode`, switched by `THRESH_WIRE`; the protocol version.
- **Check:** `pnpm vitest run modules/shared/wire modules/shared/ids` → passes, including: every message round-trips encode → decode to a deep-equal value; an unknown key survives; an `act` with no `seq` is rejected; `THRESH_WIRE=binary` is refused in plain words; two items of one type get `apple-1` and `apple-2`

#### M1-06 · Close M1-P0 (closing chunk, rule 7)
- **Bites recorded:** C1, C2, C5, C6, C7, P2. **Check:** `gate phase M1-P0; echo $?` → P1 and P2 `pass`, P3 `skipped-no-subject`; `3`; `.ai/bites.md` holds six dated records.

### M1-P1 — join and act

**Ends with a text client that joins a running server, enters a Game, sends an act and reads the applied effect; and with `threshold check` printing six core answers for every Game.**

**Acceptance list** — the lines of `tests/acceptance/M1-P1.list` (section 2, rules 2 and 7):
- two named text clients join a running server's hub, and each reply ends with the commands possible now · M1-07
- a typed line is matched to a command by id, name, letter or unique prefix, and a miss names the nearest word · M1-08
- `threshold check` accepts the seven Games with six core answers each, and refuses each fixture with the code of its folder · M1-09
- a traveler enters a Game, shares its Room by code and leaves to the hall · M1-10
- an act is applied whole and its effect printed; a batch with a failed effect leaves nothing behind · M1-11

#### M1-07 · First join — a server starts in one call, and two named text clients join its hub and are told what they can do
- Open (the session, the transports and the one-shot client are what every later chunk stands on) · 15k · ~27M · needs 05 · beside 08, 09 · implements `v0:D2`, `v0:P5`, `v0:D60`, `project:U7`, `project:U1`, `v0:D13`, `v0:D3`, `v0:D11`, `v0:D12`, `v0:D34`, ARCH N3, N6, N12
- **Builds:**
  - Server: `modules/server/`: `config`, `node` (Realm → Place → Room, each `{ id, type, tags }` with a shared-state bag read up the tree), sessions (an id and a secret minted on first contact; a name), one injectable clock behind every timer, one seeded generator, `transport/{memory,ws}`, `serve --dev --seed N --clock manual`. The hub is one bare Room, hard-wired in this chunk only.
  - Client: `modules/shared/client` (a session over an injected socket; `seq` and `done`). `modules/text/`: `do` and `look` (one command a call; a plain name-and-argument match until M1-16), a profile per name in `$THRESHOLD_HOME`, exit codes 0, 1, 2; `help` (the tool card, with the test that every subcommand has a line) and `usage` with `usage.log`. `threshold up` and `down` (TESTING §2).
- **Check:**
  - `threshold up --seed 7` → one line: `up ws://127.0.0.1:<port> · pid <n> · seed 7 · … store memory (a restart forgets everything) …`
  - `threshold do --as ada look; echo $?` → a hall block that names ada; the last line starts `commands:`; `0`. Then `threshold do --as bo look` → the hall names ada and bo
  - `threshold do --as ada dance; echo $?` → one line with the reason; `1`
  - `THRESHOLD_HOME=$(mktemp -d) threshold up` → a second server on another port while the first runs
  - `threshold help | wc -l` → at most 40; `threshold usage` → a line `used: do×… · look×… · median … lines`
  - `threshold down; threshold do --as ada look; echo $?` → a connection error; `2`; the pid from the first line is no longer alive

#### M1-08 · Shared foundations — units, the command grammar, and the registries that make a piece print itself
- Bounded (ARCH 6.2 and 4.12 state the rules) · 10k · ~15M · needs 01 · beside 07, 09 · implements `v0:D48`, `project:P17`, `v0:D60`, `project:U7`, ARCH 6.1, 6.2
- **Builds:** `shared/units` (parse `'20s'`, `'10min'`, `'25kg'`, `'40L'`, `'1000m'`; format for metric or imperial). `shared/commands` (match a typed line against a command list: the longest name, then slots in order, each by id, name, letter, then unique prefix, any case; an ambiguous word lists its candidates; a miss names the nearest valid word; format a list, showing options up to eight and a count beyond). `shared/words` and `shared/view`: registries found by file, with a test that fails when a registered piece has no words.
- **Check:** `pnpm vitest run modules/shared/units modules/shared/commands modules/shared/words modules/shared/view` → passes, including: `guess sat` matches choice `B` of Jupiter, Saturn, Uranus, Neptune; `guess s` among Saturn and Six is refused with both names; `gues b` answers `did you mean guess?`; `'10min'` is 600 seconds; 1.8 m prints `1.8 m` and, for an imperial viewer, `5 ft 11 in`; a registered piece with no words turns the registry test red

#### M1-09 · The loader, part 1 — a game file becomes a loaded Game or a refusal with reasons, with no server
- Open (the loader) · 12k · ~24M · needs 04 · beside 07, 08 · switches on C4 · implements `project:U4`, `v0:D17`, `v0:D49`, `v0:D50`, `project:V10`, `project:R6`, R1, ARCH item 1, N8
- **Builds:** `server/loader/`: steps 1–4 and 8 of ARCH 4.1 (the shape; the spine; the six answers and where each came from; contradictions that need no dry run; a refusal for each piece of ARCH §9 and of ARCH §11's list "Refused in M1, built later", naming it and its trigger; the printed table), `requireWrittenCore`, `refusedGameStopsBoot`. `server/spines/answers` (the six answers of `rounds`, `text` and `hall`, as data). `server/diagnostics` (ARCH 4.11). `threshold check [game]` (the compiler, then the loader). A piece that a later milestone builds and whose absence leaves every rule intact (`features: ['exchange']`, a `placards` view) loads with a `built-later` warning. `tests/fixtures/refused/{no-spine,core-unwritten,not-built,contradiction}/…`.
- **Check:**
  - `threshold check; echo $?` → one line per Game, ending `7 accepted · 0 refused`; `0`
  - `threshold check trivia` → `trivia · ACCEPTED · spine rounds · players 2–8 …`, then `enter lobby · exit leave · eliminate na · acquire na · vitality na · resolve by score` marked as all six from `rounds`; `threshold check trivia-hearts` → `eliminate spectate`, and `vitality` marked as from `core`
  - `threshold check tests/fixtures/refused/core-unwritten/no-vitality; echo $?` → `no-vitality · REFUSED core-unwritten · vitality: …`; `1`. The same for `not-built/uses-deck`, naming `deck()` and its trigger
  - `gate chunk M1-09` → C4 `pass`: 7 of 7 accepted, and every fixture refused with the code of its folder

#### M1-10 · Rooms, part 1 — the server loads its Games, and a traveler enters one, shares its Room by code, and leaves
- Open (the spine interface is fixed here) · 11k · ~21M · needs 07, 09 · implements `v0:D11`, `v0:D12`, `v0:D20`, `v0:D34`, `v0:D30`, `v0:D52`, ARCH 4.2, 4.10, N11
- **Builds:** the server boots by loading `games/` through the loader (`--games a,b` narrows; `--fixtures a,b` adds from `tests/fixtures/games/`); the hub Room comes from `games/hub`. `server/rooms`: a Room per Game with its own state, queue and generator; `many`, `keep`; four-letter join codes; `enter <game|code>` and `leave` as stock commands; presence `playing` and `watching`. `server/store`: the `Store` interface and the in-memory store. `server/spines/`: the interface of ARCH §8 and its host; the `hall` kind with no space, enough to host a Game's `actions`. `welcome` carries the count of diagnostics, and the text client prints one line when it is above zero. The fixture Game `poke`.
- **Check:**
  - `threshold up --seed 7 --fixtures poke` → the ready line ends `8 games, 0 refused`
  - `threshold do --as ada "enter poke"; echo $?` → a block that shows the Room's four-letter code; `0`. `threshold do --as bo "enter <code>"` → bo's view names ada
  - `threshold do --as ada leave` → ada is in the hall again; `threshold do --as ada "enter nowhere"; echo $?` → refused, naming the nearest Game id; `1`

#### M1-11 · The dispatcher, part 1 — one action is one batch that applies whole or not at all
- Open (the dispatcher) · 13k · ~27M · needs 10 · implements `v0:P6`, `v0:D18`, `v0:D52`, `v0:D54`, `project:P2`, ARCH 4.3, item 13
- **Builds:**
  - The batch: `server/dispatch/`: intake (one queue per Room), the unit, the batch (gate → judge → apply → commit), the frozen `Ctx` with `Thing`s and `WorldView` over the Room's thing table, the three outcomes recorded per effect, one store transaction per unit, the effect log (500 units per Room), one `event` per applied effect, then `done`.
  - Effects: one file each, with its words, for `add`, `set`, `say`, `refuse`, `patch` (checked against the declared state), `must`, `attempt`, `once`, `onceEach`. Game `actions` gated by `when`. The interface the effects call for a metric; behind it only Room-scoped counts and flags until M1-20. A test `effects-cover-contract`, entered in `.ai/gate-exceptions.md` until M1-27 ends it. `poke` gains the actions used below.
- **Check:**
  - `threshold do --as ada "enter poke"; threshold do --as ada poke; echo $?` → a line `score 0 → 1`; `0`
  - `threshold do --as ada overspend; echo $?` → refused with its reason; `1`; `threshold do --as ada look` still shows score 1 (its first effect was undone with the second)
  - `threshold do --as ada try` → the outer effect applied and the attempt's group did not, one line each; `threshold do --as ada typo; echo $?` → names the unknown state key; `1`
  - `pnpm vitest run modules/server/dispatch` → passes: applied, not applicable and failed are each recorded with a reason; `must` turns not applicable into failed; `once` applies once per Room and `onceEach` once per traveler
  - `gate phase M1-P1` → P2 `pass`: every line of `tests/acceptance/M1-P1.list` has a test that ran and passed (rule 2)

#### M1-12 · Close M1-P1 (closing chunk)
- **Bites recorded:** C4; critical entries "a batch applies whole or not at all" and "a Game with an unwritten core answer is refused". **Also:** this is the first end-to-end slice, so the phase manager reads ARCH 4.3, 5 and 6.4 against what now runs and files each contradiction in `.ai/residue.md` for the PM. **Check:** `gate phase M1-P1; echo $?` → `3` (P3 only).

### M1-P2 — tests as scripts, and the whole action path

**Ends with scenario files as the one test format (C3 and P3 live), follow-ons, triggers and the dry run in place, and one rule deciding what each surface is told.**

**Acceptance list** — the lines of `tests/acceptance/M1-P2.list` (section 2, rules 2 and 7):
- `inspect` shows a Room's state and each effect's outcome with its reason, and only on a server started with `--dev` · M1-13
- a follow-on runs after its cause as its own batch, a trigger raises once, and a runaway chain undoes its whole unit · M1-14
- a command whose dry run is refused is not listed, and `look --all` lists it with the reason · M1-15
- `do` prints what changed, another traveler's acts under `since you last looked`, and the commands · M1-16
- a scenario file plays a session and fails when an assertion is false or absent, and a file marked `ws` gives the same transcript through real processes · M1-17
- only a session's primary surface can act, and a private or sealed change reaches only whom it should · M1-18

#### M1-13 · Truth tools — an agent reads server state and the applied effects, and moves the clock, in one call each
- Bounded (a tool) · 6k · ~10M · needs 11 · beside 16 · implements `project:P11`, `project:V5`, `project:P5`, `v0:D54`, TESTING §2, §7
- **Builds:** the dev channel (only with `--dev`; it reads state, reads the effect log and advances a manual clock, and changes nothing else; its list of ended Rooms is M1-14's, which builds `resolve`). `threshold inspect room|log|traveler` (`--last N`, `--failed`; `inspect room` in 25 lines or fewer). `threshold advance <duration>`.
- **Check** (server up with `--seed 7 --clock manual --fixtures poke`; ada has done `poke`, then `overspend`):
  - `threshold inspect room <code>` → a header `<code> poke · r… · playing · … seed 7` and a line for ada that says `playing` and `score 1`
  - `threshold inspect log <code> --failed` → the refused `overspend` with its reason; `--last 1` on an accepted `poke` → `… add ada score +1      applied`
  - `threshold advance 20s` → `advanced 20s · …`; against a server started without `--dev`, `threshold inspect room <code>; echo $?` → refused in plain words; non-zero

#### M1-14 · The dispatcher, part 2 — follow-ons, triggers and the effects that move things
- Open · 13k · ~27M · needs 13 · beside 17 · implements `v0:D53`, `v0:D46`, `v0:D52`, `v0:D54`, `v0:D44`, ARCH 4.3, 4.4, item 16, N13, N15
- **Builds:** the follow-on queue (each `fx.raise`, each trigger whose test the batch made true, the spine's reactions), each its own batch, a failed one undone alone; `followOnBudget` and the undo of a runaway unit with its diagnostic; triggers as data, checked on entry and when a test becomes true; the `When` predicates; `on` tables keyed by id or kind; effect files `raise`, `resolve` (the Room ends; the result block with `because`), `ask` with `answer` (the stock commands `yes` and `no`, listed while a question is open: ARCH 6.2), `cue` (a cue's `text`, names filled in; silence when it has none), `place`, `remove`, `mark`. The dev channel's list of ended Rooms: code, Game, travelers, outcome (TESTING §2, `inspect`). The fixture Game `chain`, which sets `room.keep: 'until-empty'`.
- **Check** (in `chain`):
  - `threshold do --as ada ping` → ping's line, then the follow-on's line, in that order
  - `threshold do --as ada loop; echo $?` → told nothing happened; `1`; `threshold inspect log <code> --failed` shows the whole unit undone at the budget; a later `look` shows the same state, with one line counting a server warning
  - four `threshold do --as ada poke` → `threshold inspect log <code>` shows `win` raised exactly once, when score reached 3, and not again on the fourth
  - `threshold do --as ada dare` (an action that returns `fx.ask`; only a fixture asks one in M1) → the question's lines, and the command list offers `yes` and `no`; `threshold do --as ada yes` → the line of the question's `yes` effects, and neither command is listed any more
  - `threshold do --as ada finish` → `RESOLVED — …` with its `because`; `threshold inspect room <code>` says `resolved`
  - after that `finish`, `threshold do --as ada leave` empties the Room and it is gone; `threshold inspect room <code>` still prints the outcome, read from the list of ended Rooms

#### M1-15 · The dispatcher, part 3 — order inside a tick, and the dry run behind the command list
- Open · 9k · ~19M · needs 14 · implements `v0:D55`, `v0:D52`, `v0:D46`, `project:P11`, `project:P15`, ARCH items 9, 11, N9
- **Builds:** `room.judge: 'tick-start'` as a parameter of the unit (rules see the tick-start state; effects apply in order; follow-ons run after all of the tick's actions; what the world raises goes in seat order, one seat further each tick). The dry run (gate, judge, apply, roll back). The command list filtered by it; `look --all` lists the hidden commands with reasons. `THRESH_STRICT=1`; deep-frozen contexts.
- **Check:**
  - `pnpm vitest run modules/server/dispatch/order.test.ts` → passes: under `tick-start` two travelers each put the other out in one unit and both are out; under `arrival` the second act is refused; a contested thing goes to one of them; the rotation moves one seat per tick
  - in `poke`, `overspend` would fail, so `threshold do --as ada look` does not list it; `threshold do --as ada overspend; echo $?` → the reason; `1`; `threshold look --as ada --all` lists it with that reason
  - under `THRESH_STRICT=1`, a fixture rule that calls `Math.random` → one diagnostic naming the rule

#### M1-16 · The text client, complete — one call prints what changed and what is possible, for a person or an agent
- Bounded (TESTING §1 fixes the output) · 8k · ~15M · needs 11 · beside 13 · implements `project:U7`, `v0:D60`, `project:P11`, ARCH 6.3, 6.4, 6.6
- **Builds:** server: the last `rev` delivered to each session and a backlog of 200 events. Text: the typed line matched through `shared/commands`; `do` with several commands (stops at the first refusal); changed blocks only (a hash per block in the profile); the backlog under `since you last looked`; `wait --for … --timeout` (exit 3; `--timeout 0s` prints the backlog and returns); `-v`; `--json`; `play` (line mode, Tab completion, events above the prompt); `session.log`; a refusal names the nearest valid word.
- **Check:**
  - `threshold do --as ada "enter poke" poke poke` → two `score` lines; the last line starts `commands:`; 15 lines or fewer
  - after `threshold do --as bo "enter <code>"` and `threshold do --as ada poke`: `threshold do --as bo look` → begins `since you last looked:` and contains `ada: score 2 → 3`
  - `threshold do --as ada pkoe; echo $?` → `did you mean poke?`; `1`. `threshold wait --as bo --for change --timeout 1s; echo $?` → `3`
  - `threshold do --as ada --json poke` → one wire message per line; `threshold do --as ada -v poke` → the whole view as well

#### M1-17 · The scenario runner and the recorder — a plain-lines file plays a session and asserts on what each traveler was shown
- Open (every later test stands on it; TESTING's default for a tool is Bounded, raised here) · 7k · ~18M · needs 13, 16 · beside 14 · switches on C3 and P3 · implements `project:R5`, `project:V5`, `project:P5`, `project:U7`, `project:G3`, TESTING §1.4, §2
- **Builds:** `threshold run <file|folder|->` with every line kind of TESTING §2 except the two surface lines (M1-18 adds them), `--keep --until N`, the `ws` header, `restart`; a `games` header finds an id in `games/`, then in `tests/fixtures/games/`. `threshold record`. One Vitest file that registers every `.scn` under `tests/scenarios/` and `games/*/tests/`: that is C3's set. `tests/scenarios/` for the fixtures, one of them marked `ws`; `tests/fixtures/scn/` for files that must fail, which are outside C3's set and are run only by the runner's own tests.
- **Check:**
  - `threshold run tests/scenarios/; echo $?` → `ok` per file with its steps and asserts; a summary with `0 failed · 0 skipped`; `0`
  - `threshold run tests/fixtures/scn/no-assert.scn; echo $?` → `1`; an empty folder → `1`
  - `threshold run tests/fixtures/scn/wrong.scn` → `FAIL wrong.scn:<line>`, what the traveler was shown, the transcript's path and the `--keep --until` command that reproduces it
  - `threshold record $THRESHOLD_HOME/x.scn`, then `threshold run --keep $THRESHOLD_HOME/x.scn` → `threshold inspect room <code>` prints what it printed before the recording
  - `gate chunk M1-17; echo $?` → all five `pass`; `0`. `gate phase M1-P2` → P3 `pass`, files > 0

#### M1-18 · Surfaces and the one visibility rule — only a session's primary surface can act, and one function decides what each surface is told
- Open (`project()`) · 11k · ~24M · needs 15, 17 · implements `v0:D14`, `v0:U1`, `v0:D13`, `project:U1`, R7, ARCH 4.9, items 4, 8, N10
- **Builds:** `server/surfaces`: the surface kinds text and stage, and the roles primary and companion. The role a connection asks for in `hello` (ARCH 4.9: `do` and `play` ask for primary, `watch` for companion; one that asks for primary while another connection of its session holds it attaches as a companion); the set of primaries with at most one member, checked where a role is assigned and again at intake; `takeover`, which demotes the old primary in the same step; `textLease` holds a seat and never the role. `project(room, surface)`: the only code that knows `visible: 'owner'`, a sealed change, a private line and the public-view setting. Text: `watch`, `stage <code>`, and `takeover` as the one command a companion is offered. The runner's `name:companion!`, `name:companion>` and `stage!` lines.
- **Check:**
  - `threshold run tests/scenarios/surfaces-*.scn; echo $?` → `ok`; `0`. The files assert: `ada:companion! poke` and `stage! poke` are refused and `@ ada.score` is unchanged; with ada's companion attached and no primary connected, `ada> poke` is still accepted (a companion never becomes primary by arriving); after `ada:companion> takeover`, `ada:companion> poke` is accepted and `ada! poke` is refused, and `ada> takeover` takes the role back; an `fx.say` to one traveler reaches nobody else (`bo - <its text>`)
  - `pnpm vitest run modules/server/surfaces` → passes: a change marked owner-only reaches its owner's surface alone; a change a spine marks sealed reaches its actor's surface at once and every other surface only on release, and the stored value is already changed; no session ever holds two primaries, whatever the order of `takeover` and disconnect
  - `gate phase M1-P2` → P2 `pass`: every line of `tests/acceptance/M1-P2.list` has a test that ran and passed (rule 2)

#### M1-19 · Close M1-P2 (closing chunk)
- **Bites recorded:** C3, P3; critical entries "a runaway chain undoes its whole unit" and "one primary per session, both checks". **Check:** `gate phase M1-P2; echo $?` → `0`.

### M1-P3 — the first real Games

**Ends with trivia and the party game playable from lobby to results by two or three text clients. From here the owner can play: `threshold up`, then `threshold play --as <name>` in each terminal.**

**Acceptance list** — the lines of `tests/acceptance/M1-P3.list` (section 2, rules 2 and 7):
- a `game`-scoped value is there on a second visit; after the Room has ended (a fixture with `room.keep: 'until-empty'`), a new Room starts the `room`-scoped value afresh; health reaches exactly zero · M1-20
- a lobby offers `start` at its minimum, and a door with a warning is entered only with `confirm` · M1-21
- two text clients play trivia from lobby to results, and a score stays sealed until its step ends · M1-22
- three text clients play the party game and its family variant from lobby to results · M1-23

#### M1-20 · Metrics — five kinds, four scopes, one stored form
- Open (health, items and both spines read and write through it) · 16k · ~27M · needs 14 · beside 21 · implements `v0:D37`, `v0:D38`, `v0:D39`, `v0:D49`, `v0:D51`, `v0:D56`, `v0:D57`, `v0:D59`, `v0:D15`, `v0:D16`, `v0:D48`, `project:P17`, `project:P16`, ARCH 4.5, item 7
- **Builds:** `server/metrics/`: one module per kind (bounded, count, budget, flag, length: its checks, operations, translation and text form); `health`, `height`, `score`; `start`, `range`, `scope`, `renew`, `visible`; `<game>:<name>` and owner-only writes; a shared metric matched by name and kind; the append-only registry; translation by `ceiling` at the Game's edge with the snap at the bounds. The status block: one line per HUD module, its options applied.
- **Check:**
  - `pnpm vitest run modules/server/metrics` → passes, including TESTING §3's `zero means zero` word for word; a spend from an empty budget fails; a write to a metric the Game neither owns nor shares fails
  - `threshold run tests/scenarios/metrics-*.scn` → `ok`. The files assert: a `game`-scoped value is there on a second visit; after the Room has ended (a fixture with `room.keep: 'until-empty'`), a new Room starts the `room`-scoped value afresh; a `shared` metric written in one fixture reads the same in another; `height` prints `1.8 m` for ada and `5 ft 11 in` for bo, whose surface asks for imperial units; an owner-only budget is on its owner's status line and on nobody else's

#### M1-21 · Rooms, part 2 — lobbies, the door's warning, presence and clocks
- Bounded (ARCH 4.2 and item 14 state each rule) · 8k · ~15M · needs 13, 18 · beside 20 · implements `v0:D20`, `v0:D46`, `v0:D57`, `v0:D11`, R5, ARCH 4.2, item 14, N4, N5
- **Builds:** `core.enter` as `lobby` (it starts when the minimum is in and anyone says `start`, or by itself at the maximum), `anytime` and `watch`; past the maximum an arrival watches. `door <game|code>`: the door card with name, blurb, players, the six answers in words, this traveler's trigger warnings and the live Rooms; `enter` refused without `confirm` when there is a warning. Entering as an action (missing metrics created, `on.enter`, triggers checked); leaving raises `exit`. Presence `away` and `gone`, `grace`, `textLease`; a returner put back as they left. Step, turn and condition timers; `textAllowance`. The lifecycle through `resolved` to rematch or closed.
- **Check:** `threshold run tests/scenarios/rooms-*.scn` → `ok`. The files assert: in a two-to-eight lobby `start` is not offered to one traveler and is offered to two; `door danger` prints a warning, `ada! enter danger` is refused, `ada> enter danger confirm` enters and the trigger fires; `advance 121s` after ada's last command gives `@ ada.presence = away`, and a command inside the lease keeps `playing`; leaving and re-entering a kept Room finds its Room metric as it was; after a result, `rematch` keeps the code and puts `score` back to 0

#### M1-22 · `rounds`, part 1 — trivia from lobby to results
- Open (a spine) · 17k · ~29M · needs 20, 21 · implements `project:G3`, `project:U5`, `project:U4`, R1, R6, ARCH §8 `rounds`, items 8, 14, 15; §7 rounds (flow, clocks, `bare`, `poll`, `reveal`, core answers, text view)
- **Builds:**
  - Flow: `server/spines/rounds/`: the lobby with its join code; `start`; per round, reset `renew` metrics, bring back whoever was out, raise `round`, run the steps; `c.round`, `c.step`, `c.entry`; `count`; `each` in order or drawn without repeats; a latecomer watches, then joins at the next round; the ranking, the results block, rematch.
  - Clocks and steps: a clock per step, `c.left`, late by `textAllowance`; a step ends on its clock, when nobody can make its own act, or on `until`. Steps `bare`, `poll` (choices as card Things `A`… made `of` a material; `right` raises `right` or `wrong` and tells the picker alone; a right pick finishes the picker; `costs`, picking again, never the same card twice; `notOwn`) and `reveal` (the table; `shown` raised once per answer; one beat per answer unless `lasts`), which trivia declares and this chunk's Check needs.
  - Around them: `poll` is sealed, through `project`. A step's `on` runs before the Game's. A refusal for `bestOf`, `wonBy`, the round clock and `teams`. Its blocks and words. `games/trivia/tests/*.scn`; `tests/scenarios/sealed-score.scn`, TESTING §3's file word for word.
- **Check:**
  - `threshold run games/trivia/tests/` → `ok`. The files assert the session of TESTING §1.2 (`waiting for 1 more`; `start`; `ROUND 1 of 5 · guess · 20s (+10s for you)`; `guess b` → `Right`, `guesses 1 → 0`); a second guess is refused with the stock none-left line; `advance 30s` brings the reveal and the scores; five rounds end in results ranked by score; `rematch`; a latecomer watches round 1 and plays round 2
  - `threshold run tests/scenarios/sealed-score.scn; echo $?` → `ok`; `0`

#### M1-23 · `rounds`, part 2 — the party game: private answers, votes, the reveal
- Open (a spine) · 9k · ~22M · needs 22 · implements `project:G3`, `project:P8`, `project:U5`, ARCH §8 `rounds`; §7 rounds (`ask`, `poll` without `right`, `audience`)
- **Builds:** `ask` (a private text entry; the question from the step, the entry or `{ draw }`; `accept`, whose rejection goes to the author alone, who may try again; sealed answers; raises `answer`; "n of m answered"). `poll` over an earlier `ask` (shuffled, unsigned); with no `right` it raises `pick`; `audience`. The `reveal` step is M1-22's; here a Game's `shown` rule is used for the first time. Free text accepted only by an `ask` step. `games/party-prompt/tests/` and `games/party-prompt-family/tests/`.
- **Check:** `threshold run games/party-prompt/tests/ games/party-prompt-family/tests/` → `ok`. With three travelers the files assert: `write <text>` shows the others only `2 of 3 answered`; in `vote` nobody is offered their own answer; the reveal names authors and votes, and each `score` moves by the votes its answer got; in the family variant `write damn it` is refused in the Game's words and a second try is accepted, the envelope cue's line prints at the reveal, and a watcher's vote weighs 0.5 there and nothing in the plain Game. And `gate phase M1-P3` → P2 `pass`: every line of `tests/acceptance/M1-P3.list` has a test that ran and passed (rule 2)

#### M1-24 · Close M1-P3 (closing chunk)
- **Bites recorded:** critical entries "zero means zero" (TESTING's bite, as written there) and "a sealed value stays sealed". **Check:** `gate phase M1-P3; echo $?` → `0`.

### M1-P4 — things that travel

**Ends with one real item taken in one Game and used in another, where it means what that Game says; with health real or borrowed, a condition that acts only where it is honoured, and a door that says all of this before entry. This phase is a chain: no two of its chunks run at once.**

**Acceptance list** — the lines of `tests/acceptance/M1-P4.list` (section 2, rules 2 and 7):
- an item taken in one Game is in the inventory in the hall and in another Game, and is in exactly one container · M1-25
- a use means what the Game says: an apple gives one guess in trivia's `guess` step, and outside it is refused and kept · M1-26
- borrowed health is not written back and real health is; a condition ticks only where it is honoured · M1-27
- the door card says what each carried item means there, and a Game with an unknown rule-changing name is refused · M1-28

#### M1-25 · Items, part 1 — one definition, one instance, one container at a time
- Bounded (ARCH 4.6 and 4.8 state the model) · 14k · ~23M · needs 20 · implements `project:U2`, `project:U6`, `v0:D7`, `v0:D8`, `v0:D9`, `v0:D10`, `v0:D29`, `v0:D47`, `v0:P7`, `v0:P10`, `v0:P11`, `v0:P12`, `project:P13`, R4
- **Builds:**
  - The model: `library/items/{apple,lantern,pistol,megaphone}/definition.json` (tags, with implied tags; affordances; dimensions and mass; material; unknown keys kept). The catalogue; instances; a container as a capability, with capacity by volume; the three roots (the inventory with `inventoryCapacity`, the Room's world container, the mailbox). An item seen by a Game only as a `Thing`.
  - Moving and minting: effects `take`, `give` (what does not fit goes to the mailbox), `move`, `drop`. Minting only from a placed `item`, once per Room; `mintPerTravelerPerDay`. Commands `inventory`, `mailbox`, `claim <item>`; the inventory block in every view. The fixture Game `armoury`, which places one of each item behind a `grab` action (`take` is the text world's verb) and is the only source of a pistol or a megaphone in M1.
- **Check:** `threshold run tests/scenarios/items-*.scn` → `ok`. The files assert: after `grab apple` in `armoury`, `inventory` lists `apple-1` there, in the hall and in a second Game; two travelers grab the one apple and `@` finds exactly one in the Realm, held by one of them; into a full inventory `give` lands in `mailbox`, and `claim` moves it once there is room; with `set mintPerTravelerPerDay=1` a second take from that Game's stock is refused and the item stays; a definition with an unknown key and an unknown verb loads with one warning

#### M1-26 · Items, part 2 — what a use means here
- Open (the crossover's heart; many readings) · 13k · ~27M · needs 25, 15, 23 · implements `project:V2`, `project:U5`, `v0:D7`, `v0:D19`, `v0:D43`, `v0:D44`, `v0:D45`, `v0:P10`, `project:P8`, R3, ARCH 4.6, item 2
- **Builds:** the verbs `consume`, `shoot` and `amplify` (the megaphone's: it spends nothing; ARCH names only the first two). The chain of ARCH 4.6 in its order: `refuse`; for each conferral the running step's `interpret`, else the Game's, else the unasked meaning; when nothing would apply, the can't-use chain with nothing spent; otherwise one batch, the verb's mechanics and then the effects. Every `Meaning` form; `once`; the stock `weigh`; `free`. Effects `use` and `strike`. `library/materials/{glass,default}`, `library/pieces/card`, the stock cues. Item commands: the inventory crossed with what each use would do now, listed only when its dry run applies an effect.
- **Check:** `threshold run tests/scenarios/item-use-*.scn games/trivia/tests/items.scn; echo $?` → `ok`; `0`. The files assert: with an apple from `armoury`, trivia's lobby gives `cannot consume apple`, `ada! consume apple` keeps the apple, and during `guess` it gives `guesses 1 → 2` once a round; `shoot pistol B` prints the glass material's line, shows as a `strike` in `inspect log`, and nobody can then pick `B`; in `trivia-hearts` the same shot is refused in that Game's words and no round is spent; `amplify megaphone` doubles its user's vote once in the party game's `vote`. And `grep -c pistol games/trivia/game.ts` → `0`

#### M1-27 · Health, elimination and conditions — real or borrowed, and dormant unless honoured
- Bounded (ARCH 4.7 and 4.8 state each rule) · 10k · ~17M · needs 26 · ends the `effects-cover-contract` exception · implements `v0:D16`, `v0:D31`, `v0:D40`, `v0:D41`, `v0:D58`, `v0:D56`, `v0:D57`, `project:U6`, R2
- **Builds:** `core.vitality`; real and borrowed health, defaulted by how long the Room is kept; health at most 0 raises `eliminate`; effects `hurt`, `heal`, `eliminate` (the answers `na`, `spectate`, `leave`; `respawn` and `out-until-next-round` are refused until M4), `afflict`; a thing's own `health`. `library/conditions/poisoned`; the one policy chain with the Realm's `conditions` setting; pace by act and by round; `endsOn`; `confers` read through `interpret`. The health styles (`hearts`, `steps` with `lost`) and the conditions line.
- **Check:** `threshold run tests/scenarios/health-*.scn tests/scenarios/condition-*.scn games/trivia-hearts/tests/` → `ok`. The files assert: in `trivia-hearts` three wrong picks take health 3 → 2 → 1 → 0, the traveler then watches with no `guess` command, and back in the hall their real health is untouched; in a fixture kept `forever` a hurt is still there in the hall; `poisoned` ticks once per act where a fixture honours it; in `trivia-hearts`, which does not list it, it is carried and never ticks; under `set conditions.poisoned=on` it ticks once a round there, and a Game that says `false` still refuses it; `endsOn` ends it

#### M1-28 · The loader, part 2 — every name checked, and the whole door card
- Open (the loader) · 8k · ~19M · needs 27 · implements `v0:D49`, `v0:D50`, `v0:D46`, `v0:D45`, `v0:D44`, `v0:P11`, `project:P15`, ARCH 4.1, items 6, 9, N17
- **Builds:** steps 5–7 of ARCH 4.1: every name resolved (one that changes a rule or state refuses the Game and names the nearest valid id; one that only changes presentation falls back and warns); the metric checks by kind; a refusal for a respawn that a dry run shows leaving real health at zero (in M1 `respawn` is itself refused as `not-built`, ARCH §11, so no game file reaches this refusal through `threshold check`: a loader unit test proves it); the static door card (amounts in the Game's units, placed items counted, a stock meaning in words, a rule's meaning by dry run after "for example"). `threshold check --carrying a,b`. The live door card gains what could be gained and lost, each carried item's meaning, and the conditions honoured.
- **Check:**
  - `threshold check trivia --carrying apple,pistol` → the shape in TESTING §2: an `apple   consume → for example: guesses +1 …` line and a `pistol  shoot <card> → …` line
  - `threshold check trivia-hearts` → `ACCEPTED`, with a warning that the sound `sad-trombone` was not found and falls back. `threshold check tests/fixtures/refused/unknown-name/item-typo; echo $?` → `REFUSED unknown-name …` with `did you mean apple?`; `1`
  - `threshold run tests/scenarios/door-card.scn` → `ok`: carrying an apple, `door trivia` prints what the apple means there; at 0 health the door of a real-health fixture warns, and entering needs `confirm`
  - `pnpm vitest run modules/server/loader` → passes, including: a respawn that leaves real health at zero is refused as a contradiction. This is a unit test of that loader step: until M4, `threshold check` refuses any `respawn` as `not-built` first (ARCH 4.1, "One refusal, one code")
  - `gate phase M1-P4` → P2 `pass`: every line of `tests/acceptance/M1-P4.list` has a test that ran and passed (rule 2)

#### M1-29 · Close M1-P4 (closing chunk)
- **Bites recorded:** critical entries "the inventory is shown in every Game" and "the minting cap holds"; C3's named bite (make the apple give 2 guesses: red). **Check:** `gate phase M1-P4; echo $?` → `0`.

### M1-P5 — the adventure, the hub, acceptance

**Ends with ARCH §11's seven outcomes each proven by a passing test, a fresh agent playing all three Games from the hub's door with nothing but `threshold help`, and the build stopped.**

**Acceptance list** — the lines of `tests/acceptance/M1-P5.list` (section 2, rules 2 and 7). In this phase P2 also reads `tests/acceptance/M1.list`, the seven outcomes of ARCH §11, which M1-33 completes. The cold play is P4's and the stop is the PM's; neither is a line of a list.
- in the text world, taking a real item moves it into the real inventory, and a Room-only thing stays behind · M1-30
- two travelers play the adventure, and its variant, from the cellar to the iron door · M1-31
- the hall lists a door for every Game, seals the door of a refused Game with its reason, and joins a Room by its code · M1-32

#### M1-30 · The `text` world — places, things, verbs, and items that leave with you
- Open (a spine) · 10k · ~24M · needs 27 · beside 32 · implements `project:U7`, `project:U2`, `v0:D42`, `v0:D29`, `v0:D19`, R6; §7 text (world, actions, core answers, text view)
- **Builds:** `server/spines/text/`: places with text and exits; `look`, `go`, `examine`, `take`, `drop`; a thing with no `at` stays out of the world until `fx.place`; reach is the same place; an `item` thing is minted once per Room, and taking it moves the real item into the real inventory; a `take: true` thing is carried here only and drops where its carrier stood; `arrive`, `take` and `drop` raised after the move; `on` tables keyed by place or thing; actions with `target`, `holding`, `when`, `refusal`; the five stock refusals, each rewordable; its six answers; its blocks.
- **Check:** `threshold run games/text-adventure/tests/world.scn` → `ok`: `look` prints the cellar with the lantern, the sword, the apple and `north`; `go west` gives the stock no-exit line; `take lantern` says it leaves with you; after `take sword` and `leave`, `inventory` in the hall holds the lantern and not the sword, and the sword lies in the cellar again; `cannot attack troll` in the cellar; in the hall, `unlock door` with no key gives the stock not-holding line

#### M1-31 · Creatures — the adventure from the cellar to the iron door, and its variant
- Bounded (ARCH item 12 states the model) · 7k · ~15M · needs 30 · beside 32 · implements `v0:D31`, `v0:D58`, `v0:D43`, `v0:D52`, `project:V2`, `project:P8`, ARCH item 12
- **Builds:** a thing with `health` is hurt, healed and eliminated like a traveler and leaves its `drops`; a creature answers each act a traveler makes in its place with a blow on that traveler, as a follow-on read through `interpret`; looking is free; its health is one shared value; a creature eliminated by an act does not answer it. A condition's pace here is one tick per act. `games/text-adventure/tests/` and `games/text-adventure-barrow/tests/`.
- **Check:** `threshold run games/text-adventure/tests/ games/text-adventure-barrow/tests/` → `ok`. With two travelers the files assert: the first two `attack troll` each cost the attacker 20 health and nobody else; the third fells the troll, which does not answer it; the key appears, and `unlock door` prints `RESOLVED — everyone wins. The iron door swings open.`; `shoot pistol troll` with a pistol from `armoury` hurts the troll; a traveler at 0 health is in the hall; in the barrow variant the dart poisons once, each act ticks it, `drink` ends it, the pistol is refused in the Game's words, and health prints as `wounds n of 5`. And `grep -c pistol games/text-adventure/game.ts` → `0`

#### M1-32 · The flat hall — a door for every Game, sealed doors, the notice
- Open (a spine; the first thing every player sees) · 9k · ~21M · needs 28 · beside 30, 31 · implements `project:G1`, `project:U4`, `v0:D50`, `v0:D46`, `v0:D20`, ARCH §8 `hall`, 4.11; §7 hall (all but walking, `exchange` and the placard layout)
- **Builds:** `server/spines/hall/`, flat: a door for every listed Game, or for each id in `doors`; `door`, `enter`, `enter <code>`, `watch <code>`, `back`; where a Game has several Rooms, join one, start one or watch; a sealed door for a refused Game, with its reasons; `notice`, and the one line on connect; the powers in `needs`, granted by Realm configuration; the Realm's `hub` setting; `on.enter` rules.
- **Check:** `threshold run tests/scenarios/hall-*.scn` → `ok`. The files assert: `look` lists six doors with their players and live Rooms; with a refused fixture loaded its door is sealed, `door <it>` prints the loader's reason and `notice` lists it; with trivia live in two Rooms, `door trivia` lists both codes and `enter <code>` joins the one named; `watch <code>` enters a watcher, who `cannot guess`

#### M1-33 · The seven Games and the milestone's acceptance
- Bounded (the Games are copies; each test must be the right one for its outcome) · 5k · ~12M · needs 31, 32 · implements `project:G1`, `project:V2`, `project:U2`, `project:U5`, `project:U7`, ARCH §11 outcomes 1–7
- **Builds:** `tests/scenarios/apple-buys-a-guess.scn` and `restart-forgets.scn` (TESTING §3, word for word); `pistol-two-games.scn`; one file per Game from the hall's door to a result, marked `ws` (the party game needs three travelers: ARCH §11); `tests/acceptance/M1.list` and `tests/critical.md` complete. P4's checker in `gate` (TESTING §4: from the cold player's home, the server's address, its usage log and its travelers; from the server, a Room per Game that one of them played to a result, live or on the dev channel's list of ended Rooms; it writes nothing in that home), tried on a real play-through's home. Any line of a game file that had to differ from `_proof-v2` is listed in the chunk's report.
- **Check:**
  - `threshold check; echo $?` → `… 7 accepted · 0 refused`; `0`
  - `threshold run tests/scenarios/ games/; echo $?` → every file `ok`; `0 failed · 0 skipped`; `0`
  - `gate phase M1-P5; echo $?` → P1 `pass`; P2 `pass`, `M1.list` 7 of 7 and every line of `M1-P5.list`; P3 `pass`; `0`
  - P4's checker on a real home: `threshold up` in one home; the three Games played to a result by real `threshold do` processes from a second home that holds only the server's address; the travelers then leave each Room, so that every Room has ended and its result is read from the dev channel's list of ended Rooms; then `gate phase M1-P5 --cold <the second home>; echo $?` → P4 `pass`; `0`. After one `threshold inspect room` call made from that second home, the same command → P4 `fail`, naming the `inspect` entry; `1`

#### M1-34 · Close M1-P5 and milestone 1 (closing chunk) · ~12M
- **Check — cold play (P4):** the phase manager starts a server from one home and makes a second, empty home that holds only that server's address (`.ai/testing-strategy.md` section 5). One fresh worker, given that second home and "run `threshold help`", plays trivia, the party game and the adventure from the hall's door to a result. `gate phase M1-P5 --cold <the player's home>; echo $?` → P4 `pass`; `0`. The server is left running and both homes are written into `.ai/reports/M1-P5.md`: the PM's checklist (section 6) reads that server again.
- **Bites recorded:** P4's checker; the seven outcomes of ARCH §11. **Then** the PM walks the checklist of section 6, stops the cold server, writes `.ai/reports/M1.md` and updates `.ai/STATE.md`, and the build stops.

## 4. Later milestones, at phase level

**Four more milestones in ARCH §3's order, twelve phases in all. Each is cut into chunks when it is reached, by its own planner, from what the milestone before it actually built.**

| Phase | Goal | Becomes playable | Main risks | Written · spend |
|---|---|---|---|---|
| M2-P1 persistence | The Drizzle store behind `Store` (SQLite; the Postgres table file); the durable registry; sessions, metric values, items, conditions, the minting ledger, `forever` Rooms; `restart-remembers.scn` replaces `restart-forgets.scn` | stop the server, start it, and still hold the lantern | a native SQLite driver must install; no Postgres is known on this machine, so unless one is found its path reports `skipped-no-subject`; a unit must be durable whole | 20k · 60M |
| M2-P2 browser shell | `modules/web` (Vite, React): connect, identity in `localStorage`, the hub, the door card, the notice, one component per block, a control per command, the event feed; `threshold page` and its parity gate | the hub, the party game and the adventure in a desktop browser | text and browser disagree; a headless browser must be added; debugging by picture (text first is the rule) | 40k · 120M |
| M2-P3 the first Three scene | The engine facade; trivia's stage as a scene with glass cards (`v0:D42`); materials, cues, assets by folder; renderer detection with an override; `threshold scene` | trivia in a browser, and a shot card visibly shatters | on-demand rendering in react-three-fiber is unverified (`v0:D42`): spike first; "it builds" is not "it renders" (the prototype's lesson) | 30k · 100M |
| M2-P4 stage, phones, surfaces | The stage route by code; the public-view setting; phone layout and tap targets; `takeover` in the browser; joining by code or link across the LAN; `threshold names`; cold play through `page` | a party night: a TV, phones, and a Claude in a terminal | reconnects and handoff; a phone layout judged only by numbers until the owner looks | 25k · 80M |
| M3-P1 `turns` and `board`, text first | First, ARCH item 20: one fresh agent writes the card game and the sidescroller against the contract (~3M). Then seats, the turn clock, `away`, forfeit, the outcome; the board as state and a text grid; `games/pente` | Pente in two terminals | these parts of the contract were written against only by their author; rematch and seat order | 30k · 100M |
| M3-P2 the board in 3D | The board scene, stones by material, the `orbit` rig, tap targets and highlights, the winning line | Pente on a 3D board, on a phone too | picking checked through text; camera rigs | 28k · 95M |
| M4-P1 the tick loop and bodies | The per-Room tick, `input`, bodies and collisions (mine `physics2d` from `poc-reference`), map and legend, touch, bonk, fall, checkpoints, `respawn`; `tick-start` in a ticked Room | a level two travelers can run, by text verbs | determinism under the manual clock; order inside a tick | 35k · 120M |
| M4-P2 the pilot | `go to`, the layout of ARCH 6.7, the event feed. Novel: a spike against one fixture level first | an agent finishes a level through the text client | nobody knows what right looks like; without it `project:U7` fails for this Game | 20k · 80M |
| M4-P3 the side view in the browser | A flat camera over the scene, keys and on-screen controls, `look` flavours; `games/sidescroller` | the platformer in a browser and on a phone | feel over a network with no prediction (`v0:D27`) is the owner's judgement | 30k · 100M |
| M5-P1 trading | `exchange`: offer, counter-offer, both confirm, one all-or-nothing swap, "does not fit", reach; text first | two travelers swap items in the hub | duplication and races: a critical-list entry | 15k · 55M |
| M5-P2 the walkable hall | The hall as a 3D room with doors; `placards` for phones; the hub's variant | walk up to a door | taste; drawing cost | 22k · 80M |
| M5-P3 v0 closes | Every Game through both clients; cold play through text and `page`; plain lines per Game printed beside the sketches' counts. No library work: what risk 15 lists is the top session's | all of v0 | owed work with no Game behind it gets dropped | 8k · 35M |

Scope taken from the 2026-07 plan and still in force: persistence across a restart; guest sessions that never merge (`project:U1`, `v0:D13`); the single primary and join codes; the hub as a place; trading as the move of one instance, never a copy. Not carried: accounts, device pairing, a per-stage supervisor.

## 5. Stop points

**There is one planned stop: the end of milestone 1 (1). Seven conditions stop the build earlier (2–5 and 7–9), one precondition guards M3 (6), and the owner can pause the build at any time (10). The list is complete: a brief stops a phase or the build only for a reason numbered here. None of them is a question put to the owner in the middle of a phase.**

1. **End of M1 (M1-34).** The PM reports and stops. "Keep going" from the owner lifts it; after that M2–M5 run back to back unless he says to stop after each.
2. **A chunk still has a high finding after its second review** (TESTING §4). The phase stops and the PM reports. There is no re-cut and no third review: a finding that two reviews could not close is a fact about the instructions, and no build agent may change those.
3. **A phase gate fails and one repair chunk does not fix it.** The PM reports; the next phase does not start.
4. **A change to a user requirement, or to a contract type that makes a proof Game fail.** The PM stops that line of work and reports. A new comment in the contract, or a new optional key, is the PM's call: the phase manager asks with `needs-pm` (section 2, rule 6), and the PM records its answer in `.ai/residue.md` section C.
5. **A usage limit reported by the platform.** Nothing retries into it. *Milestone 1 has no spend stop:* the owner lifted the 730M line on 2026-12-26 ("milestone 1 is good. i wouldn't put a cap on it"). Spend is still measured at each phase close, the way `agent-token-economics` counts it, and reported beside the estimates of section 1.
6. **Before M3:** ARCH item 20 (the fresh author) is done first. It is a precondition and needs nobody's permission.
7. **A chunk reaches its dispatch cap without being accepted.** A chunk gets three counted implementer dispatches: the first, and each one sent because something failed — a Check line or the merged-tree gate, a merge conflict, a high finding to fix, a raised route, a worker that returned `blocked` or nothing usable. A continuation after `partial` (the worker reached its bound and nothing failed) is not counted; a chunk may have two, and needing a third is this stop, reported as "size, not failure". The phase stops and the PM reports.
8. **One phase's manager hands over a third time, or sends a fourth `needs-pm` question.** A handover is a manager that reached its bound, or one that returned nothing usable. Either count says the phase is not converging. The PM reports.
9. **A start check fails and the level above cannot make it true** (`blocked`): another agent's files in the tree, no Agent tool, a missing document. The PM reports.
10. **The owner's pause.** The file `$HOME/.cache/threshold-build/PAUSE` exists. The owner or the top session makes it; it is outside the repository, so it never dirties a tree. A phase manager checks before every cut: if the file is there it cuts nothing new, lets the workers already running return and files them as usual, makes its state file true and returns `paused`. The PM checks before every launch and on every return: it makes the ledger and `.ai/STATE.md` true, commits, and returns `paused`. A pause is not a failure and counts against no cap. To resume: remove the file and relaunch the PM, which launches that phase's manager in `resume` mode.

## 6. What "done" means for milestone 1

**The PM runs these in a clean checkout of the build branch. Every line must hold; a skipped check is not a pass.**

- [ ] `git ls-files packages | wc -l` → `0` (no tracked file; a checkout older than the build may still hold ignored leftovers of the prototype)
- [ ] `pnpm install --frozen-lockfile && pnpm typecheck; echo $?` → `0`
- [ ] `pnpm test; echo $?` → `0`; the number run is at least the number in `.ai/gate-baseline.json`; the only skipped tests are those named in `.ai/gate-exceptions.md`, and every entry there has a trigger later than M1
- [ ] `threshold check; echo $?` → `7 accepted · 0 refused`; `0`. `threshold check tests/fixtures/refused/core-unwritten/no-vitality` and `…/not-built/uses-deck` → each `REFUSED`, with its reason
- [ ] `threshold run tests/scenarios/ games/; echo $?` → `0 failed · 0 skipped`; `0`
- [ ] `gate phase M1-P5 --cold <the cold player's home>; echo $?` → P1, P2 (`M1.list` 7 of 7), P3 and P4 `pass`; `0`. The cold server of M1-34 must still be up for this line; when the checklist is done, stop it (`threshold down` with `THRESHOLD_HOME` set to the server's home; both homes are named in `.ai/reports/M1-P5.md`). If the build stops while that server is still up, the PM stops it the same way
- [ ] `pnpm vitest run modules/threshold` → the eight proof folders at 0 errors and `mistakes` at 29
- [ ] By hand: every entry of `tests/critical.md` and every gate member has one dated record in `.ai/bites.md`
- [ ] `grep -c '\[cannot\]' .ai/friction/M1-P*.md` → every such report is answered by a line in `.ai/friction/DECISIONS.md`
- [ ] In a fresh `THRESHOLD_HOME`: `threshold up`, then `threshold do --as you "enter trivia"` → a lobby with a join code. The three commands the owner needs are the first lines of `.ai/reports/M1.md`
- [ ] `git status --porcelain` prints nothing; nothing has been pushed; `.ai/STATE.md` says milestone 1 is done and what the report found

## 7. Known risks and open residue

**None of these blocks the start. Each has a place where it would show, so nobody has to remember to look.**

| # | Risk or residue | What this plan does about it | How it would be noticed |
|---|---|---|---|
| 1 | M1-07 is the largest first step and may not fit one worker | the wire schemas were moved ahead of it (M1-05); rule 6 cuts the rest as `M1-07b`, which does not count against the dispatch cap | a worker reaches 120 turns before `gate chunk M1-07` passes |
| 2 | Both spines are built after the shared systems, on fixture Games | trivia is brought forward to M1-P3; fixtures use the flat `hall`, a real spine | M1-22 or M1-30 has to change `server/dispatch` or `project()`; the phase report counts such changes |
| 3 | `games/hub` declares `features: ['exchange']`, which M5 builds | the `built-later` warning (M1-09), not a refusal | `threshold check hub` prints `REFUSED`, and C4 is red at M1-09 |
| 4 | No real M1 Game hands out a pistol or a megaphone | the fixture `armoury`; `threshold up --fixtures armoury` lets a person fetch one | the owner asks where the pistol is; one line in a game file fixes it, to his taste |
| 5 | A scenario assertion that cannot fail | M1-17 is routed Open; the bites of rule 4 | `bite` prints `DID NOT BITE` |
| 6 | Tests break whenever wording changes | assertions use short fragments, never whole output (TESTING §3) | many C3 failures after a change that touched only `shared/words` |
| 7 | A real 20-second step is short for an agent; `textAllowance` (10s) and `textLease` (120s) are guesses | they are Realm settings; scripted tests use the manual clock | the cold player times out on a step or is marked `away`; its calls per Game are printed |
| 8 | A seam that works in one process and not between two | P3, from M1-17 | a file marked `ws` fails only through real processes |
| 9 | Two parallel chunks edit one file | one file per piece; one `index.ts` per folder from M1-01 | a merge conflict; the closing chunk counts them |
| 10 | `pnpm install` needs the network and a build script for `esbuild` | nothing; it is the first command of M1-01 | M1-01 fails at once; the build stops there |
| 11 | ARCH items 6–16 and N1–N17 are cited here and are not in the library yet; `v0:D52`–`D58` are weakly held; the library's convergence runs were never made | cited as ARCH's; the dispatcher's rules sit in one folder | `cairn inspect` fails on an id; the owner reverses one, and the change stays inside `server/dispatch` |
| 12 | ARCH item 1 (a spine may answer the core six) and item 3 (arriving with 0 health) are the owner's to decide | both are built with the default and a switch | he flips `requireWrittenCore`, or asks for a third `vitality` word |
| 13 | `tick-start` judging is proven in M1 by a unit test only | as ARCH 4.3 says; proven again in a ticked Room at M4 | M4-P1's test |
| 14 | The estimates are ±50% | spend is measured at each phase close against this table | a phase more than half again over its line |
| 15 | Owed outside the build, by the top session: ARCH §9's deferrals and open items 17–20 recorded as `deferred` decisions (`project:R6`), the deferral-ledger migration, the rationale sweep, `GLOSSARY.md` | none of it is in a build phase, M5-P3 included: the top session does it at milestone 1's close, and no build agent edits the library | `.ai/STATE.md` still lists them |

## 8. Decisions made in this plan

**All Claude's, each a default the PM may change with a line in `.ai/residue.md` — except the stop points of section 5, which no build agent may change.**

- ARCH's five milestones are kept as they are; only M1 is cut into chunks.
- The workspace is the first chunk and `gate` the second: a gate needs something to check. M1-01 is checked by plain commands and again by `gate chunk` once M1-02 lands; M1-02 writes `tests/acceptance/M1-01.list` for that. M1-03 and M1-05, which run beside M1-02, are checked by their Check lines in the worktree and by `gate chunk` at their merge (section 2, rule 2).
- The seven game files go into `games/` in M1-P0, so the contract has real customers and C1 and C4 have subjects from the start. Variant folders are `trivia-hearts`, `party-prompt-family` and `text-adventure-barrow`.
- All wire schemas are declared in M1-P0, ahead of the first join, so parallel chunks never share that folder.
- The dispatcher is three chunks and the loader, Rooms, items and `rounds` two each: no chunk writes more than about 17k.
- Fixture Games use the flat `hall` kind until the real spines exist. `--fixtures` on `up`, and the `games` header's second lookup, are additions to TESTING §7.
- The runner comes after the complete text client and `inspect`, because `@` lines and another traveler's backlog need both. It is routed Open.
- Trivia and the party game are built before items, so a real spine meets the dispatcher mid-milestone.
- `gate phase` takes a phase name and reads that phase's own acceptance list; the milestone's list is read in M1-P5. `BITES_FILE` lets a worker try `bite` without writing the record.
- A piece that a later milestone builds is refused like any unbuilt piece, unless its absence leaves every rule intact; then it loads with a `built-later` warning.
- Three small gaps in ARCH are filled: a third verb, `amplify`, for the megaphone (M1-26); three travelers, not two, for the party game (M1-33; ARCH §11 now says so); the fixture `armoury` as the source of a pistol (M1-25).
- After the owner's go-ahead, later milestones run back to back by default. Milestone 1 has no spend line (the owner lifted it; section 5, stop 5); a later milestone gets one only if he sets it.
- Made when the consistency review's findings were applied (2026-12-26, Claude):
  - A high finding that stands after the second review stops the phase; there is no re-cut. A re-cut would be a third round under another name, by a manager that reads neither ARCH nor the contract.
  - A continuation after `partial` is not a failed dispatch. It has its own bound of two, so that a chunk that was cut too big cannot run without end.
  - Open chunks before M1-17 keep their breaker, which writes Vitest files against the in-process text client. They are the chunks every later one stands on, so they are the last ones to leave unbroken.
  - Friction is counted at every chunk boundary and a tool change may be scheduled there, at most two a phase: the owner asked for this loop, and a phase runs five to seven chunks, so a count made only at the close would help no worker of that phase.
  - A phase manager asks the PM a question by returning `needs-pm`. The PM's answers go in `.ai/residue.md` section C, which every later manager reads.
  - `reveal` is built with trivia (M1-22), which declares it; M1-22 becomes the largest chunk, at about 17k.
