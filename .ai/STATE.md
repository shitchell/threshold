# STATE — threshold

**A fresh top session starts at `.ai/HANDOFF.md`** (how to resume, your duties, the owner's preferences); this file
and the PM's ledger hold the live state.

**This file is the handoff.** A session ends without warning; this is the only thing that
crosses the gap. Update it before you stop, every time, and prefer stale-but-honest over absent.

**Last updated**: 2027-01-01 23:07 Manila time by Claude (Fable 5.2, the v0 PM) · **Current phase**: 6 Build
(milestone 1: M1-P0 to M1-P4 proven, 5 of 7; **M1-P5 under way, 5 of 10 chunks; nothing runs** — the PM handed over; relaunch it)

Process doctrine: the `ai-infra` skill (read `CHARTER.md` + `registry/FAILURE-MODES.md` first,
then only the phase you are in). Cost doctrine: the `agent-token-economics` skill.

---

## Where we are

threshold is a self-hosted "shared universe" game framework (see `README.md`). A POC exists and
validated the core bets; **no line of the real build (v0) exists yet**. From 2026-07 the project
went through months of planning with nothing built, and the owner paused it for that reason. On
2026-12-26 the owner called time on planning and set the path below. The design conversation is
over; the job now is to get to working software with the least further demand on him.

### The owner's mandate (2026-12-26, verbatim)

> i'm super tired, and i put this framework's development on pause for several months because it
> was just soooo much planning and discussion that went into it without building anything. i
> _think_ you have a lot of my wants down -- enough that we should be able to do well. what i
> think i'd like next:
>
> - ask me any initial questions you think _require_ my input past what i've already given before starting
> - bring the project's GVP library up to par. feel free to apply any patches as you see fit, simply record it as you for provenance
> - launch subagents to build a variety games using a pseudo/non-implemented version of the framework. we don't need or even want the framework to actually be in place, this is a first exercise to explore what the most simplified expression can be. after the first round, we should examine what they built, where there are shared pieces that can be extracted out or abstractions we can manage in the framework with the ultimate goal being to make the development of games as dead simple and easy as possible, especially if they have 0 customization and use all standard / built-in pieces.
> - build a comprehensive implementation plan in phases
>   - ensure to include testing design and setup. agents should be able to interface 100% with the game like a user. we also want to minimize token costs, so where it would be helpful to write our own CLI or own tools that aid in either -- better interfacing with the game in different ways or interfacing in a way that is more intuitive/easy with text for an LLM -- we should plan our own custom utilities.
> - delegate a PM to manage the entirety of building v0 for you. it should have its own phase manager subagents to manage each phase who have their own worker subagents below them. nesting depth of 4: you -> v0 PM -> phase managers -> worker subagents. at the end of each turn, each worker should report any issues it had interfacing / testing, and that should feed back into either building new tools OR tweaking the ones we already use.

Also added before he signed off: *"launch one fable agent to review the design + implementation plan for internal consistency/coherency before you pull the trigger on v0 :)"* and *"night! :) godspeed"* — read as: proceed unattended through to launching v0, behind that review.

Added the same day: the text CLI is also how Claudes play alongside him ("it would be swell if
claudes could readiliy play a trivia game or maybe even a 2D sidescrollers with me ... fully text
based cli tool"), written in TypeScript so "the CLI tool and server and browser can share the same
modules / language". Recorded as `project:U7` + `v0:D60`.

## The five steps — status

| # | Step | State | Evidence / where |
|:--|:---|:---|:---|
| 1 | Ask only the questions that require him | **he signed off before they were asked**; defaults chosen and listed below | "Open decisions needing the human" and "Decisions made in the owner's absence" |
| 2 | GVP library up to par | **done for now** (see "Library" below for what was deliberately left) | `cairn validate` → only the cosmetic `W009` P6 gap + `W006` review flags; patches in `.gvp/patches/2026-12-26-*` |
| 3 | Game sketches against a non-existent framework | **done** (two rounds) | Round 1: 8 games, 339 plain lines by hand count; finding = games are short only on a thick built-in "spine". Rulings: `docs/sketches/round-2/RULINGS.md`. Round 2: the surface as a real declaration file; 13 sketches all type-check; the eight round-1 games take **189 plain lines**, measured by script; every game written twice chose the same spine; verdict *fix-then-build*; surface v2 = `docs/sketches/round-2/threshold.v2.d.ts`. Read `docs/sketches/round-2/SYNTHESIS.md` §1–2 |
| 4 | Comprehensive phased implementation plan (incl. testing design, text CLI, custom tools) | **done** | `docs/v0/ARCHITECTURE.md`, `docs/v0/threshold.d.ts` (the build contract), `docs/v0/TESTING.md`, `docs/v0/PLAN.md`; `.ai/` slots and the three briefs under `.ai/agents/`. **The owner's requested review**: one Fable agent, two rounds, verdict **coherent** — no blocking finding; nine should-fix findings from round 1 fixed and re-checked; the round-2 leftovers (one should-fix, eleven notes) applied afterwards by a separate agent and not re-reviewed |
| 5 | PM → phase managers → workers build v0 | **milestone 1 launched 2026-12-26** on branch `build/v0`; the PM keeps this row and the section "Build — milestone 1" from here | ledger `.ai/progress/M1.md`; brief `.ai/agents/pm.md`; plan `docs/v0/PLAN.md` |

## ai-infra phase status

| Phase | State | Evidence |
|:---|:---|:---|
| 0 Orient | done | this file; session of 2026-12-26 |
| 1 Design | done — owner closed the design conversation 2026-12-26 | decisions `v0:D1`–`D60`, 8 user requirements, in `.gvp/` |
| 2 Guiding | **partial** | library merged and de-duplicated against upstream; **convergence + coherency workflows NOT run** (ai-infra's blind-reconstruction bar is unmet — decide in step 4 whether it is worth its cost; `F-08` warns against mechanism before value) |
| 3 Specify | done | two sketch rounds → `docs/v0/threshold.d.ts`, type-checked against proof games; `docs/v0/ARCHITECTURE.md`. ai-infra's three-lens pre-flight was **not** run as such; the owner's one-agent coherence review stood in for it |
| 4 Prepare | done | `.ai/` slots filled; `docs/v0/PLAN.md` cuts milestone 1 into 7 phases and 43 chunks with runnable checks (the seventh, M1-P6 settings, was added 2026-12-26 at the owner's request; design in `docs/v0/SETTINGS.md`) |
| 5 Gate | inside the build | gates are built and each proven to bite in phase M1-P0 (chunks M1-02, M1-06), so they have something to bite on (`F-08`) |
| 6 Build | **running** | milestone 1, by the PM |
| 7 Reflect | not started | due at milestone 1's close |
| 8 Self-review | **always last** | — |

## Next action

**The PM is running milestone 1** as a background subagent of the top session (launched
2026-12-26; brief `.ai/agents/pm.md`). It launches one phase manager per phase, which launches
workers. The top session does not supervise or poll.

**But the top session must relay.** Observed 2026-12-26: once the PM has ended a turn with no live
agent child (its manager had paused on a backgrounded shell command), the harness treats the PM as
finished, and every later notice from that manager — including its final report — comes to the top
session, not to the PM. The PM then sits idle (it did, for 85 minutes, at the M1-P0 close). So: when
a phase manager's notice arrives here, send it on to the PM at once with SendMessage. To pause or
move the build, see `.ai/PAUSE-AND-MOVE.md`.

When the PM returns (its last message has a fixed shape — see section 11 of its brief):

- `done` → read `.ai/reports/M1.md`; tell the owner the three commands to play; **do not start
  milestone 2** without his go-ahead.
- `handover` → launch a successor PM with the same prompt; it continues from `.ai/progress/M1.md`.
- `stopped` / `blocked` → read `.ai/reports/M1.md`, tell the owner what stopped it and the PM's
  recommended next action. Do not relaunch into the same stop.

If this is a **new session** and no PM is running: `.ai/progress/M1.md` (the PM's ledger) and the
section "Build — milestone 1" below say how far it got; `git log --oneline build/v0 | head` shows
the merged chunks. Relaunch the PM with the prompt in "Known-broken / in flight".

Owed by the top session, not the build: at milestone 1's close, record ARCHITECTURE section 9's
deferrals and open items 17–20 as `deferred` decisions (`project:R6`); migrate the open rows of
`docs/DEFERRALS.md` and `user-wants.md` the same way; run the rationale sweep listed under
"Known-broken"; update `GLOSSARY.md` for the sketch vocabulary (spine, stage, borrowed health).
Before milestone 3: one fresh agent writes the card game and the sidescroller against the contract
(PLAN stop 6).

## Build — milestone 1 (kept by the PM)

- **Status**: **M1-P4 proven 2027-01-01 13:14 Manila time** (the PM's `gate phase M1-P4 --serial` at the root, exit 0).
  **M1-P5 is under way and nothing runs**: manager 3 handed over at 23:05; 5 of 10 chunks merged (C1, C2, T2, C3, T1);
  two questions answered (PM answers 1 and 2). The PM handed over too. **Next: relaunch the PM**; it launches manager 4.
- **Phases proven**: 5 of 7 — M1-P0 to M1-P4 (M1-P4: 1654 tests, 112 scenario files, 17 through real processes).
- **Tip**: `build/v0` — the PM's handover commit of 23:07 (`git log -1`); `81f60a6` was the top session's last push. The
  push is the top session's. Worktrees: the manager's, under the worktree root. `chunk/M1-P4-T3` is parked, unmerged.
- **Reports**: `.ai/reports/M1-P1.md` to `M1-P4.md` (M1-P4: six managers, 0 counted handovers, one question).
- **M1-P5's order** (`.ai/residue.md` C, the PM's lines of 2027-01-01): merged `M1-P5-C1`, `M1-P5-C2` (the timed tests) →
  `M1-P5-T2`, `M1-P5-C3` and `M1-P5-T1` (merged); left: `M1-P5-C1b` (`partOfAName`: ARCH's default) → 30 to 34.
- **Spend**: ≈1420M for every subagent since 2026-12-26 09:35 (upper bound: depth 1 80M, managers 219M, workers 1121M).
  M1-P5 ≈ 132M of 84M so far; M1-P4 ≈ 385M of 92M; M1-P3 ≈ 294M of 99M; M1-P2 ≈ 242M of 119M; M1-P1 ≈ 220M of 120M; M1-P0 ≈ 82M of 56M.
- **Ledger**: `.ai/progress/M1.md` — append-only; its last line says where the build is.

## Open decisions needing the human

**Answered by the owner on 2026-12-26 (~14:10), in the top session's conversation:**

- The six core things (`project:U4`, ruling R1): stays as ruled, with the `requireWrittenCore` setting —
  "i'm good either way, dealer's choice :p as long as it's configurable, we can see how it works once i play".
- Stop after milestone 1, and no spend cap on it: "milestone 1 is good. i wouldn't put a cap on it."
  (Also: "i'm not super concerned about the token cost :) we get 2x usage".)
- GitHub: "yeah, go ahead and push whenever". The top session pushes; build agents never do.
- Arriving at a Game with 0 health: the `v0:D46` default stands — "perfect :)".
- Configurability, as a general rule (~14:30): "high high high configurability is awesome ... a general rule
  of configurability for most things, ESPEcIALLY if you have to ask or make a decision without my input".
  In force as rule 11 of `.ai/implementer-brief.md`, `project:P18`, and the settings phase M1-P6.

- Holds (~17:45): a Realm owner's hold such as `pin.traveler.health = 100` binds in every Game by default, and
  `holdsReach: shared` is the switch — "dealer's choice, but i like more settings :)".
- Who may send a Realm settings command (~17:45): as designed (a keyed connection outside any session is
  accepted), with the stricter reading added as a setting, `ownerCommandsFrom: primary` — "samesies".
- "i like more settings": where a choice exists, add the setting.

**Still open; each has a default in force, chosen by Claude. None blocks the build.**

1. **`fx.raise` and `v0:D53`.** The surface lets a rule raise a follow-on action; D53 said follow-ons come
   only from declared triggers; the library now says "declared raisers". D52–D58 were accepted briefly and
   late, so he should see this.
2. **A `pre-push` hook** that refuses pushes from build agents would make "agents never push" certain. It
   changes his repository configuration, so none was installed (`.ai/residue.md` B-13).
3. **The new principle `project:P18`** reads as personal guidance; promoting it to his personal library is
   his call.
4. **At his first playtest:** whether the text client's terseness and wording suit him.
5. **Who learns of a sealed change before the reveal** (the PM's default, 2026-12-29, `.ai/residue.md` C; built in
   M1-22 as two settings). In a vote, the traveler whose value moved is told at once (ARCH item 8) and not the one who
   voted (what M1-18 had built; the setting's other value). A later open change to a value still under a seal is held
   until the reveal; the other value lets it break the seal. Both are for his playtest of the party game.
6. **Closed 2026-12-31 by the top session's ruling on PLAN stop 8** (Claude's, not the owner's; commit `62961e5`,
   merged as `2adddaa`; `.ai/residue.md` C): a handover counts only if its manager merged nothing. M1-P3 closed with
   0 counted. His to confirm or reverse. As it stood — **The handover cap, at M1-P3** (the PM's note, 2026-12-30). Two
   managers of M1-P3 handed over for context with nothing failing: with one worker at a time and gates in series a
   manager's context holds about two chunks. A third handover stops the phase (PLAN stop 8, which no build agent may
   change). The PM's default: the cap stands; it moved the phase's two owed tool changes to M1-P4 so that manager 3
   can fit M1-22, M1-23 and the close. If manager 3 hands over all the same, the build stops there as "size, not
   failure", and going on is the owner's word or the top session's ruling (as with stop 5 on 2026-12-29).
7. **Whether `score` may hold a fraction** (the PM's default, 2026-12-31, `.ai/residue.md` C; built in M1-23b as a
   setting). In the family party game a watcher's vote weighs 0.5, so an answer can earn 3.5; ARCH 4.5 made `score` a
   whole number and the half-vote sum was refused, paying the author nothing. Default now: `score` takes the fraction
   (the contract types it `number`); counts and budgets stay whole. The setting's other value is ARCH's row as written.
8. **A traveler whose name is a card's letter or a thing's id** (the PM's default, 2026-12-31, `.ai/residue.md` C; to be
   built as `M1-P4-C2`). The contract says a card's id is its letter; the server made a traveler's id their name, so a
   traveler called `A` met card `A`, and M1-22 moved the card's id. Default now: the contract holds to the letter and the
   traveler's key moves; names are typed and shown as before. A typed word that names both a traveler and a thing is a
   setting: refused with how to name each (the PM's pick), or the thing is meant, or the traveler. Not chosen: leaving
   the contract untrue; refusing such a name at a Game's door. Built 2026-12-31 on `chunk/M1-P4-C2` (53 places in 27
   files; not merged yet). The two are typed apart by a mark, `@<name>` and `#<id>` (the PM's pick, for M1-P4-C2b).
9. **Float noise in health and `score`** (the PM's default, 2026-12-31, `.ai/residue.md` C; to be built in M1-27). One
   hit on three hearts read 1.9999999999999998, so a rule's `health >= 2` was false. Default now: a number read from a
   metric is brought to the nearest 10^-9 (a setting; its other value is the raw number), never onto a bound it has not
   reached, and what is printed is unchanged. ARCH item 7 (zero means zero), his ruling, stands as written.
10. **Does PLAN stop 7's cap stop a phase for a tool change?** (put by the PM to the top session, 2026-12-31; his to
   confirm). `M1-P4-T3`, a change to `gate`, was not accepted after two counted dispatches (its gate red 3 of 3 in the
   manager's runs). A third that failed would stop the phase. The PM's default: no third dispatch; the work is parked
   on its branch, unmerged. A build agent may not change a stop point, so the PM did not rule that a tool stops nothing.
   **Answered by the top session, 2027-01-01 (Claude's ruling; the owner's to confirm or reverse):** no. A tool change
   not accepted after two counted dispatches is parked and stops nothing; a fix chunk the PM orders keeps the cap. It
   is in PLAN stop 7 and in `.ai/agents/phase-manager.md` section 5. `M1-P4-T3` stays parked on `chunk/M1-P4-T3`.
11. **A part of a traveler's name where an item is aimed** (the PM's default, 2027-01-01, `.ai/residue.md` C; the setting
   `partOfAName`, built in `M1-P5-C1`, its default moved by `M1-P5-C1b`). ARCH 6.2 lets a unique prefix name a traveler,
   so `shoot pistol b` beside bo is a shot at bo and spends a round. An earlier PM, told that no document decided it, had
   made a part of a name name nobody there (its reason: a wrong aim spends an item and cannot be taken back). Default
   now: ARCH's (`traveler`). The stricter reading is the setting's other value (`nobody`), in every use's target slot.
12. **The build's dead test homes in `/tmp`** (2027-01-01; for the owner or the top session: no build agent deletes in
   `/tmp`). 120,720 folders `/tmp/threshold-*`, about 1.5 GB and most of the 746,095 inodes in use there (72%), left by
   the build's test runs up to 18:00. Since then the build writes under `~/.cache/threshold-build/tmp` (the PM's answer 2
   of M1-P5: through milestone 1) and its managers clear that. To free them while no build gate runs:
   `find /tmp -maxdepth 1 -name 'threshold-*' -mmin +120 -exec rm -rf {} +`

## Known-broken / in flight

- **The PM (milestone 1)** — a background subagent of the top session. Relaunch prompt, if ever
  needed: *"You are the PM of the Threshold v0 build. Repository root:
  /home/guy/code/git/github.com/shitchell/threshold. Read .ai/agents/pm.md under that root and do
  what it says. Return only the report in its fixed shape."*
  **While it runs the repository root is its integration checkout (branch `build/v0`): the top
  session must not edit or commit there** except this file's own sections.
- Plan-and-review workflow — finished ~09:17 (151 minutes, 8 agents), run id `wf_412b53fb-306`.
- Round-2 sketch workflow — finished ~06:42 (103 minutes, 15 agents, ~2.05M subagent tokens), run id `wf_38b6a459-1b1`.
- Round-1 sketch workflow — finished ~04:54 (27 minutes, 9 agents, ~880k subagent tokens), run id `wf_93f3e0bb-9d0` (8 sketch agents, then one synthesis agent that writes `docs/sketches/round-1/SYNTHESIS.md`). Resumable: the Workflow tool with its saved script path + `resumeFromRunId`. While
  a workflow runs, **never `git add -A`** in this repo (ai-infra
  `F-07`/`F-10`): commit with explicit paths.
- `cairn validate` shows ~25 `W006` "unreviewed update" flags. They are honest: the owner has not
  reviewed today's library edits as worded and delegated them. Do not stamp reviews on his behalf.
- The 2026-07 docs (`docs/plans/*`, `docs/agents/*`, `docs/PREFLIGHT.md`,
  `.claude/workflows/threshold-stage.mjs`) describe an execution approach (S0–S5 stages, one
  supervisor) that the mandate above replaces. They carry a banner and are source material only.
- `docs/DEFERRALS.md` and `user-wants.md` are still markdown ledgers; their migration to `deferred`
  decisions is owed by the top session at milestone 1's close (see "Next action").
- A keyword scan flagged ten decisions (D12, D14, D23, D24, D26, D27, D29, D32, D34, D36) that may
  carry deferred or future-version material in their rationale, against the owner's rule that a
  rationale states only what was chosen. Not yet read against that rule.

## Decisions made in the owner's absence (2026-12-26 — he signed off before the questions were asked)

Each is a default he can flip; none was confirmed by him.

- **Pace**: build to the **first playable milestone, then stop** for his go-ahead. Reason: he gave no
  usage line and has six other sessions on the same limit. "keep going" from him lifts the stop.
- **Permissions**: build agents run with prompts skipped. Evidence, not assumption: every one of his
  sessions is started with `--dangerously-skip-permissions` (`ps`, 2026-12-26), and his maintainer
  agent definitions say the same.
- **Human gates**: none blocks the build; he playtests when he likes.
- **GitHub**: no push without his word.
- **Launching v0 is gated** on his requested review: one Fable agent checks design + plan for
  internal consistency. At most two review rounds; if blocking findings remain, do not launch —
  record them here and stop.

## Constraints already worked out for step 5 (do not re-derive)

- **Nesting works natively to exactly the depth he asked for.** Probed 2026-12-26 on Claude Code
  2.1.358: main session → depth 1 (has the `Agent` tool) → depth 2 (has it) → depth 3 (does **not**).
  So: this session → PM → phase manager → worker, and workers cannot spawn. Nothing deeper exists.

- **Topology the owner asked for**: this session → v0 PM → phase managers → workers.
- **Cost model** (`agent-token-economics`): cost ≈ turns × context. The PM and each phase manager are
  nested subagents launched with the Agent tool (a five-minute cache), so the briefs keep them lean:
  a few tool calls per child, state in files, bounded lifetimes (~100–150 turns or ~250k context,
  then a handover). Spend is measured by depth at each phase close; if depths 1 and 2 pass about
  15% of milestone spend, running managers as their own processes (one-hour cache) is the owner's
  option (`.ai/residue.md` B-5).
- **The top session is the debrief interface, not a supervisor.** It launches and reads reports;
  it does not poll.
- **Worker friction reports** are a library rule (`project:R9`): every worker ends its turn by
  reporting interface/testing friction; reports feed tool-building.
- **Agent-facing seam** = the text client (`project:U7`, `v0:D60`): fully text, TypeScript,
  sharing modules with server and browser.
- **v0 is a fresh build** (`v0:D36`): the POC under `packages/` is reference, never a base.
- **Versioning** is inherited: `code-common:CR3` (no backwards compatibility in v0) and `CR4`
  (semver). "v0" is the first real build; the 2026-07 docs called it "V1".

## Library — what "up to par" covered, and what it did not

Done 2026-12-26 (all recorded as authored by Claude, at the owner's instruction):
pin bumped to the current personal library; decisions enriched with recorded alternatives and
tags; v0 rules reclassified (user requirements or decisions); planning decisions D37–D60 merged;
user requirements U2–U7 added; two project principles (P16, P17) and one rule (R9) added;
duplicates of upstream guidance deprecated; stale and ambiguous pointers repaired.

Not done: convergence/coherency runs; the deferral-ledger migration; the rationale sweep above;
`refs` (most decision refs point at the 2026-07 design doc or POC code and will be re-established
as v0 is built). The owner's assent to D52–D58 was brief and late in a long session — treat those
as weakly held (noted in the merge patch header).

## Do not re-derive

- The `.gvp/` library is canonical (`project:R8`); prose docs follow it.
- What the owner said in the lost 2026-07/08 session was recovered from `~/.claude/history.jsonl`
  (session `a85d40cb-…`) and folded into the decisions on 2026-12-26.
- The owner's review bandwidth is a design constraint: long replies get skimmed and assented to.
  Keep chat to short, clearly marked questions; put reasoning in files.
