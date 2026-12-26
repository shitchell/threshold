# STATE — threshold

**This file is the handoff.** A session ends without warning; this is the only thing that
crosses the gap. Update it before you stop, every time, and prefer stale-but-honest over absent.

**Last updated**: 2026-12-26 ~06:55 by Claude (Fable 5.2) · **Current phase**: 3 Specify → 4 Prepare
(sketch rounds done; plan-and-review workflow running)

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
| 1 | Ask only the questions that require him | **asked 2026-12-26, awaiting answers** | "Open decisions needing the human" below |
| 2 | GVP library up to par | **done for now** (see "Library" below for what was deliberately left) | `cairn validate` → only the cosmetic `W009` P6 gap + `W006` review flags; patches in `.gvp/patches/2026-12-26-*` |
| 3 | Game sketches against a non-existent framework | **done** (two rounds) | Round 1: 8 games, 339 plain lines by hand count; finding = games are short only on a thick built-in "spine". Rulings: `docs/sketches/round-2/RULINGS.md`. Round 2: the surface as a real declaration file; 13 sketches all type-check; the eight round-1 games take **189 plain lines**, measured by script; every game written twice chose the same spine; verdict *fix-then-build*; surface v2 = `docs/sketches/round-2/threshold.v2.d.ts`. Read `docs/sketches/round-2/SYNTHESIS.md` §1–2 |
| 4 | Comprehensive phased implementation plan (incl. testing design, text CLI, custom tools) | **running** | workflow writes `docs/v0/ARCHITECTURE.md`, `docs/v0/threshold.d.ts` (the build contract), `docs/v0/TESTING.md`, `docs/v0/PLAN.md`, the `.ai/` slots and agent briefs, and `.gvp/patches/2026-12-26-surface-and-plan.yaml` (not imported by it); then one Fable agent reviews for coherence, at most two rounds |
| 5 | PM → phase managers → workers build v0 | not started — needs step 4 and the owner's answers | topology constraints below |

## ai-infra phase status

| Phase | State | Evidence |
|:---|:---|:---|
| 0 Orient | done | this file; session of 2026-12-26 |
| 1 Design | done — owner closed the design conversation 2026-12-26 | decisions `v0:D1`–`D60`, 8 user requirements, in `.gvp/` |
| 2 Guiding | **partial** | library merged and de-duplicated against upstream; **convergence + coherency workflows NOT run** (ai-infra's blind-reconstruction bar is unmet — decide in step 4 whether it is worth its cost; `F-08` warns against mechanism before value) |
| 3 Specify | in progress | sketch round 1; the 2026-07 design doc is source material, to be replaced by the spec that comes out of the sketches |
| 4 Prepare | not started | no `.ai/` slots besides this file; no plan at the hand-off bar |
| 5 Gate | not started | — |
| 6 Build | not started | — |
| 7 Reflect | not started | — |
| 8 Self-review | **always last** | — |

## Next action

When the plan-and-review workflow finishes, look at `final_verdict` in its result:

- `coherent` → (1) read `docs/v0/PLAN.md` (milestone 1) and the three briefs under `.ai/agents/`
  yourself before trusting them; (2) dry-run the library patch on a scratch copy, then import it
  with Claude provenance and validate; (3) commit everything with explicit paths; (4) launch the PM
  (one background subagent, briefed by `.ai/agents/pm.md`) for **milestone 1 only**.
- `blocking-findings` after two rounds → **do not launch.** List the remaining findings here and on
  the status board, and stop for the owner.

**Milestone 1 (Claude's call, per ruling R6): a text-first vertical slice.** Server core + the
authoring surface + the `rounds` spine + the `text` world + the text client + a flat hub, with
trivia, the party game and the text adventure playable end to end through the text client,
including one crossover (an apple taken in the adventure grants a guess in trivia). The owner works
at a terminal, so this is also the first thing he can play. The build stops there for his go-ahead.

Still owed after the launch (not blocking it): the deferral-ledger migration and the rationale sweep
listed under "Known-broken"; `GLOSSARY.md` predates the sketch vocabulary (spine, stage, borrowed
health) and needs updating; one fresh agent should write the card game and the sidescroller against
the final declaration file before the `turns` spine is built (round-2 synthesis, last open item).

## Open decisions needing the human

Asked 2026-12-26; each has a recommended default he can accept wholesale.

1. **Pace of the unattended build** — run phases back to back and pause only on a failed gate
   (recommended), or pause for his OK after every phase? And is there a usage line the build must
   not cross?
2. **Permissions** — may the PM and phase-manager processes run with permission prompts skipped,
   confined to this repo, as his maintainer agents already do? (recommended: yes)
3. **When he is needed** — only to playtest at the end of a phase, never blocking the build
   (recommended)?
4. **GitHub** — nothing has ever been pushed; the whole history exists only on this machine. Push
   the branch?

## Known-broken / in flight

- **Plan-and-review workflow** — started 2026-12-26 ~06:55, run id `wf_412b53fb-306` (architecture → testing → plan → operating files ∥ library patch → Fable review → fix → re-review). Writes `docs/v0/`, `.ai/` (not this file), and one patch file under `.gvp/patches/`.
- Round-2 sketch workflow — finished ~06:42 (103 minutes, 15 agents, ~2.05M subagent tokens), run id `wf_38b6a459-1b1`.
- Round-1 sketch workflow — finished ~04:54 (27 minutes, 9 agents, ~880k subagent tokens), run id `wf_93f3e0bb-9d0` (8 sketch agents, then one synthesis agent that writes `docs/sketches/round-1/SYNTHESIS.md`). Resumable: the Workflow tool with its saved script path + `resumeFromRunId`. While
  a workflow runs, **never `git add -A`** in this repo (ai-infra
  `F-07`/`F-10`): commit with explicit paths.
- `cairn validate` shows ~25 `W006` "unreviewed update" flags. They are honest: the owner has not
  reviewed today's library edits as worded and delegated them. Do not stamp reviews on his behalf.
- The 2026-07 docs (`docs/plans/*`, `docs/agents/*`, `docs/PREFLIGHT.md`,
  `.claude/workflows/threshold-stage.mjs`) describe an execution approach (S0–S5 stages, one
  supervisor) that the mandate above replaces. They carry a banner and are source material only.
- `docs/DEFERRALS.md` and `user-wants.md` are still markdown ledgers. Migrating their open items
  to `deferred` decisions belongs with step 4, when v0's scope is fixed.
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
- **Cost model** (`agent-token-economics`): cost ≈ turns × context; a *subagent* that waits on
  others has a 5-minute cache and pays twice. So the PM and each phase manager should be their own
  `claude -p`/`--bg` process (a main session, 1-hour cache), launched via Bash the way the
  `repo-maintainer` agents are; workers are short-lived subagents that never wait. Bound every
  agent's lifetime (~100–150 turns or ~250k context) and hand off through files.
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
