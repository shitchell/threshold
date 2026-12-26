# Residue — what is knowingly left open, and how each item would be noticed

Written 2026-12-26 by Claude (the operating-files agent of the plan workflow); the owner has confirmed none of it.
Section A is transcribed from `docs/v0/PLAN.md` section 7, which stays the authority for those rows. Section B is what
turned up while the operating files were written. Section C is the running log the build adds to.

**None of this blocks the start. Every item names the place where it would show, so that nobody has to remember to
look. An item with no way of being noticed says so in those words.**

## How to use this file

- **A worker** who meets one of these does not guess silently and does not stop for the owner: it takes the reading
  `.ai/implementer-brief.md` section 4 gives, and writes the choice on the `residue:` line of its result, with the
  item's id if one fits. A worker never edits this file: several workers editing it side by side would collide.
- **A phase manager** reads sections A, B and C once, at its start — C holds the PM's decisions, which bind it, and
  the readings earlier managers took — and copies each worker's `residue:` line into section C when it files the chunk. It is the only writer of section C while it runs; the PM writes there only between managers.
- **The PM** adds a line to section C for each default of the plan it changes (PLAN section 8; never a stop point of
  PLAN section 5) and each contract
  comment or optional key it allows (PLAN section 5, stop 4), and each answer it gives to a `needs-pm` question; it
  marks an item closed when real behaviour settles it.
- **Re-read trigger**: the close of M1-P1 (chunk M1-12), the first time something runs end to end and real behaviour
  can contradict the documents. The phase manager has ARCH 4.3, 5 and 6.4 read against what runs, and files what is found.

## A. Risks and residue carried from the plan

| # | Risk or residue | What the plan does about it | How it would be noticed | Who sees it, and when |
|---|---|---|---|---|
| A-1 | M1-07 is the largest first step and may not fit one worker | the wire schemas were moved ahead of it (M1-05); the rest is cut as `M1-07b` | a worker reaches 120 tool calls before `gate chunk M1-07` passes | the phase manager, when the worker returns `partial`. See B-7 |
| A-2 | Both spines are built after the shared systems, on fixture Games | trivia is brought forward to M1-P3; fixtures use the flat `hall`, a real spine | M1-22 or M1-30 has to change `server/dispatch` or `project()` | the phase manager's diff check; counted in the phase report |
| A-3 | `games/hub` declares `features: ['exchange']`, which M5 builds | a `built-later` warning (M1-09), not a refusal | `threshold check hub` prints `REFUSED`, and C4 is red at M1-09 | `gate chunk M1-09` |
| A-4 | No real M1 Game hands out a pistol or a megaphone | the fixture `armoury`; `threshold up --fixtures armoury` lets a person fetch one | the owner asks where the pistol is; one line in a game file fixes it, to his taste | the owner, at his playtest. The milestone report says how to fetch one |
| A-5 | A scenario assertion that cannot fail | M1-17 is routed Open; the bites of PLAN section 2, rule 4 | `bite` prints `DID NOT BITE` | the phase manager, in each closing chunk |
| A-6 | Tests break whenever wording changes | assertions use short fragments, never whole output | many C3 failures after a change that touched only `shared/words` | `gate chunk` of the chunk that changed the words |
| A-7 | A real 20-second step is short for an agent; `textAllowance` (10s) and `textLease` (120s) are guesses | they are Realm settings; scripted tests use the manual clock | the cold player times out on a step or is marked `away`; its calls per Game are printed | the M1-P5 phase manager, at M1-34 |
| A-8 | A seam that works in one process and not between two | gate member P3, from M1-17 | a file marked `ws` fails only through real processes | `gate phase`, from M1-P2 on |
| A-9 | Two chunks that run side by side edit one file | one file per piece; one `index.ts` per folder from M1-01 | a merge conflict | the phase manager, at the merge; counted in the phase report |
| A-10 | `pnpm install` needs the network and a build script for `esbuild` | nothing; it is the first command of M1-01 | M1-01 fails at once; the build stops there | the M1-P0 phase manager |
| A-11 | ARCH items 6–16 and N1–N17 are cited in the plan and are not in the library yet; `v0:D52`–`D58` are weakly held; the library's convergence runs were never made | cited as ARCH's; the dispatcher's rules sit in one folder | `cairn inspect` fails on an id; or the owner reverses one, and the change stays inside `server/dispatch` | any worker (it reports the failed id on its `residue:` line); the owner |
| A-12 | ARCH item 1 (a spine may answer the core six) and item 3 (arriving with 0 health) are the owner's to decide | both are built with the default and a switch | he flips `requireWrittenCore`, or asks for a third `vitality` word | the owner. Both are listed in the milestone report under "needs the owner" |
| A-13 | `tick-start` judging is proven in M1 by a unit test only | as ARCH 4.3 says; proven again in a ticked Room at M4 | M4-P1's test | whoever builds M4 |
| A-14 | The estimates are ±50% | spend is measured at each phase close against PLAN section 1 | a phase more than half again over its line | the PM, with the spend command in `.ai/agents/pm.md` section 8 |
| A-15 | Owed outside the build, by the top session: ARCH section 9's deferrals and open items 17–20 recorded as `deferred` decisions (`project:R6`), the deferral-ledger migration, the rationale sweep, `GLOSSARY.md` | none of it is in a build phase, M5-P3 included: the top session does it at milestone 1's close, and no build agent edits the library | `.ai/STATE.md` still lists them | the top session |

## B. Found while writing the operating files

Each has: where it comes from; the reading taken; how a wrong reading would be noticed; what follows.
**B-1, B-2 and B-3 are settled by chunk M1-02: the M1-P0 phase manager names them in that worker's dispatch line.**

- **B-1 · What P1 reports while C3 or C4 has no subject.** TESTING 4 says P1 is C1–C4 with "the only state
  permitted here is `pass`". PLAN's M1-06 and M1-12 expect P1 `pass` at a time when C3 (and, at M1-06, C4) has no
  subject. *Reading taken*: P1 passes when every member that has a subject passes; a member without one is not
  P1's failure. *Noticed*: `gate phase M1-P0` at M1-06 prints P1 as anything but `pass`. *Follows*: M1-02's worker
  builds that reading and says so in its result; the PM notes it in `.ai/gates.md` section 6.
- **B-2 · How the C2 baseline is raised.** TESTING 4 says the phase manager's accepting run raises the count in
  `.ai/gate-baseline.json`; neither document names the command. *Reading taken*: `gate` offers one, and M1-02's
  result names it. *Noticed*: at M1-03 the phase manager finds no way to raise it, or C2 passes with fewer tests than
  the chunk before. *Follows*: until a command exists, the phase manager edits the number by hand and logs it in C.
- **B-3 · Ids that `gate friction` must accept.** TESTING 5 shows `## FRICTION M1-07`. The operating files also file
  blocks under lettered ids (`M1-07b`), tool-change ids (`M1-P1-T1`), `cannot`-fix ids (`M1-P1-C1`), and from reviewers, breakers and the cold
  player. *Reading taken*: any id after `## FRICTION` is accepted; the shape check is on `used:`, `raw:` and the
  lines. *Noticed*: `gate friction` refuses a well-formed block at the first re-dispatch or the first review.
- **B-4 · Shell state does not last between an agent's Bash calls.** PLAN section 2, rule 1 reads as if one `export`
  were enough. *Reading taken*: the environment line of `.ai/testing-strategy.md` section 3, step 1, loaded in every
  call. *Noticed*: `which threshold` shows a path outside the worker's worktree (that step asks for the check); or two
  workers report each other's travelers in one server.
- **B-5 · The cost model and the topology pull apart.** `.ai/STATE.md` worked out that a manager is cheapest as its
  own process with a one-hour cache; the topology the owner fixed is nested subagents, whose cache lasts five minutes,
  so a manager's whole context is written again after each child that ran longer than that. *Reading taken*: nested
  subagents, with managers kept lean (few calls, small context, foreground calls, no polling). *Noticed*: the PM's
  spend line by depth shows depths 1 and 2 above about 15% of the total (an earlier build measured 12.6%).
  *Follows*: the figure goes in the milestone report. A longer cache for subagents, or managers as their own
  processes, is a configuration choice for the owner; no build agent changes configuration.
- **B-6 · A foreground call that lasts a whole phase is unproven.** The probe of 2026-12-26 tested how deep agents
  nest, not how long a parent's call can stay open. *Noticed*: the PM's ledger holds a `launched` line with no report
  line after it. *Follows*: every agent's state is in files, so the parent launches a successor in `resume` mode; this
  counts as a handover, and a third in one phase stops the build (PLAN section 5, stop 8).
- **B-7 · A chunk that was merely too big.** A-1 expects M1-07 to need at least one continuation, and a cap that
  counted continuations as failures would stop the build for size. *Reading taken* (PLAN section 5, stop 7): a
  continuation after `partial` is not counted against the three dispatches, and a chunk may have two. *Noticed*: an
  escalation in which every dispatch returned `partial` and none failed a check. *Follows*: the build stops as for
  any escalation; the report says "size, not failure", and re-cutting the chunk in PLAN is one decision for the top
  session.
- **B-8 · Turn bounds are counted by the agent that must obey them.** Nothing stops a worker at 120 calls.
  *Noticed*: the PM's spend command lists every agent over 150 calls at each phase close; A-14's line is passed.
- **B-9 · The cold player's usage log.** P4 passes only if the player's home's log holds `help`, `do`, `look` and
  `wait`, and every `threshold` call enters the log of the home it runs in: `up`, `inspect` and `usage` too. *Reading
  taken*: the server is started from one home and the player plays from a second that holds only the server's
  address; the gate's checker and the phase manager write nothing there, and the `used:` line is made from a copy of
  the log (`.ai/testing-strategy.md` section 5). *Noticed*: P4 fails on an `up`, `inspect` or `usage` entry.
- **B-10 · A reviewer and a breaker share one worktree at the same time.** *Reading taken*: the reviewer writes one
  file and stages nothing; the breaker commits only files it names. *Noticed*: the phase manager's `git status
  --porcelain` and diff check before the merge; a breaker commit that holds a review file.
- **B-11 · One writer for this file.** PLAN's opening says a worker "writes the disagreement into `.ai/residue.md`".
  *Reading taken*: the worker writes it on its `residue:` line and the phase manager files it here, for the reason
  TESTING gives `gate friction` sole charge of the friction files. *Noticed*: a merge conflict in this file.
- **B-12 · The build branch and where worktrees live.** PLAN says the build branch is "named in the PM's brief": it is
  `build/v0`, cut from the commit that holds the plan. `build/poc-scaffold` holds the prototype (the README calls it
  the archive) and is left alone. Worktrees are outside the repository (`$HOME/.cache/threshold-build/wt`): inside
  it, the root's own test and type-check runs would find the worktrees' files and count them twice. *Noticed*: the
  PM's start check; a C2 count at the root far above the baseline.
- **B-13 · No hook enforces the git rules.** "Name each file", "never push" and "plain `git`" are written rules.
  *Noticed*: a swept-up file shows in the phase manager's diff check before each merge. **A push would be noticed
  only at the end**, by the last line of PLAN section 6 — and by then it cannot be undone. *Follows*: a `pre-push`
  hook that refuses would close this; installing one changes the owner's repository configuration, so it is put to
  the top session and not done by a build agent.

## C. Log

Append-only. One line each: `<date> · <who: PM, or the manager of which phase> · <chunk or phase> · <what the documents
left open, or which two disagreed> · <the reading taken> · <how a wrong reading would be noticed> · <A- or B- id, if one fits>`.
A decision recorded here is the agent's own, with its own reason. Nothing here is the owner's decision unless it
quotes him.

2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · Versions. The entry names the seven dev dependencies without versions. Kept the ranges this repository already resolved — `typescript ^5.6.3` (5.9.3), `vitest ^2.1.8` (2.1.9), `tsx ^4.19.2` (4.23.16), `ws ^8.18.0` (8.23.4), `@types/ws ^8.5.13` (8.18.2), `@types/node ^22.9.0` (22.20.8; the machine runs node 22.14.0) — and not the registry's latest majors (typescript 7.1.2, vitest 5.1.2, @types/node 26.6.12). `zod` is new: `^4.6.7`, the latest. Why: the root checkout has typescript 5.9.3 installed, so M1-03's expected counts ("0 errors, `mistakes` with 29") were, as a guess, measured with it. If the choice is wrong, M1-03's Check shows it.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · Check line 1 has no test. It is a statement about git (tracked files, a tag), which is none of the five things TESTING 3 lets a test assert, so I wrote none. M1-02 writes `tests/acceptance/M1-01.list` and C5 wants a test id under every line: that line needs a decision. `poc-reference` is a lightweight tag on 7662841, local to this repository (nothing is pushed).
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · Subcommands. The documents name neither the folder nor the shape. `modules/text/main.ts` looks for `modules/text/subcommands/<name>.ts` and calls its default export, `(args: string[]) => number | Promise<number>`, the exit code. The found branch has no test, because the chunk has no subcommand; seen once by hand with a temporary file (EVIDENCE). M1-07 is the first to stand on it.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · The usage line is printed on stderr. TESTING 1.3 does not say which stream; the test reads both.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · `modules/server/dispatch/effects/index.ts` exists: I read ARCH section 3's "effects/<name>.ts" as a folder it names. The files without a slash there (`ids`, `units`, `config`, `node`) got nothing.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · The root `package.json` has no `name`: it was `threshold`, which ARCH section 3 gives to `modules/threshold`.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · No module declares a dependency on another, and the root does not depend on `threshold` (the entry lists only the seven dev dependencies). The first chunk that imports across modules, or compiles a Game against `threshold`, adds `workspace:*` and changes `pnpm-lock.yaml`; two chunks doing that side by side will conflict on the lockfile.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · `vitest.config.ts` runs `{modules,tools,games,tests}/**/*.test.ts`. The root `tsconfig.json` covers `modules/`, `tools/` and `games/`, as the entry says, so a Vitest file under `tests/` (such as `tests/break/`) runs but is not type-checked by `pnpm typecheck`.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · Empty folders are held by a `.gitkeep` file each (six), since git tracks no empty directory.
2026-12-26 · manager of M1-P0 · M1-01, from the worker's `residue:` line · Outside this chunk, not changed: `README.md` still describes the `packages/` layout (line 41) and the POC.
2026-12-26 · manager of M1-P0 · M1-P0 · `.ai/agents/phase-manager.md` says dispatch in the foreground and never wait or poll; in this session the Agent tool launches a worker async only and a Bash call is moved to the background after 180s · the manager keeps its turn open with one blocking Bash call of at most 165s at a time, on the worker's result file and tree (it reads no transcript), and counts each such call; the worker's return then arrives as a notification inside the turn. The manager's own reading: ending the turn with a worker running risked handing the PM a non-report · noticed: tool calls so far rising by about one per three minutes of worker time; a handover for count, not for context · B-6
2026-12-26 · manager of M1-P0 · M1-01 · PLAN says the root keeps only the prototype's *ignored* leftovers; M1-01 removed the tracked `packages/web/.gitignore` with everything else, so five never-tracked leftover files under `packages/web/e2e/` and `packages/web/test-results/` now show as `?? packages/` at the root · left in place: the manager deletes no file of the owner's, adds no ignore line for a removed path (rule 1 of the brief) and changes no repository configuration; no chunk reads or writes `packages/`, so nothing depends on it · noticed: `git status --porcelain` at the root prints `?? packages/` — a successor's start check 2 and the PM's clean-tree check see it; put to the PM in the phase report
