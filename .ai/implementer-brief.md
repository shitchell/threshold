# Implementer brief — the standing context every worker receives

Written 2026-12-26 by Claude (the operating-files agent of the plan workflow), while the owner was asleep. He has
confirmed none of it. This is a pointer sheet: it says what Threshold is, what binds every change and where the
documents are, and it repeats none of them. An id such as `project:R5` is a library element; read one with
`cairn inspect <id> --no-registry`.

## 1. What Threshold is, in ten lines

**A self-hosted "shared universe" of games: one traveler walks a hub of doors, each door a Game, and what the
traveler carries means something in every Game.**

1. One authoritative server holds all state and runs all rules. A client shows what it is told and sends what the
   player chose, and decides nothing (`v0:P5`).
2. A Game is one plain object and a few pure rules, written against one contract file. A **spine** (`rounds`, `text`,
   `hall`; later `turns` and more world kinds) is a thick built-in piece that brings everything else (`project:G3`).
3. Every change to state is an **effect**: data a rule returns and one dispatcher applies, whole or not at all
   (`v0:P6`, `v0:D52`).
4. Inventory, health and conditions travel with the traveler, and each Game says what they mean there
   (`project:U2`, `project:U5`, `project:V2`).
5. A Game that leaves one of the six core answers unaddressed does not load (`project:U4`).
6. The text client, `threshold`, is a first-class client: an agent tests and plays through it as a person plays
   (`project:U7`, `v0:D60`).
7. Server, text client and, later, the browser are TypeScript and import the same modules (`v0:D4`, `v0:P8`).
8. v0 is a fresh build. The prototype under `packages/` is deleted by the first chunk and is never a base (`v0:D36`).
9. v0 is five milestones. The one being built is milestone 1: the text-first slice — the server core, `rounds`, the
   `text` world, a flat hub, the text client and seven Games, held in memory — and then, as its last phase (M1-P6),
   the settings system of `docs/v0/SETTINGS.md`.
10. The owner is away and nothing waits for him. Decide inside your chunk, write down why, and report the rest.

## 2. Where the contract and the documents are

**The contract is `docs/v0/threshold.d.ts`. Four documents under `docs/v0/` own everything else; read them by
section, never whole.** Find a section with `grep -n '^#' <file>` and read that line range. Reading a 700-line
document whole is the largest avoidable cost a worker has: everything read is paid for again on every later call.

| File | Owns | Read |
|---|---|---|
| `docs/v0/threshold.d.ts` | the build contract: what a Game is written against and what the package `threshold` exports | the parts your chunk implements |
| `docs/v0/ARCHITECTURE.md` ("ARCH") | what is built, and the decisions behind it | section 1, then only the sections your chunk names |
| `docs/v0/PLAN.md` | the order and the cut: chunks, phases, stop points | section 2 and your own chunk entry |
| `docs/v0/TESTING.md` | how work is proven, and the tools the build makes for itself | the sections `.ai/testing-strategy.md` or your chunk names |
| `docs/v0/SETTINGS.md` ("SETTINGS") | the settings system: the registry, the layers, conditions, holds, a Game's own settings | the sections your chunk names (the chunks of M1-P6); in any chunk, the one row of section 10 that rule 11 sends you to |
| `.ai/testing-strategy.md` | the routine every chunk follows | always |
| `.ai/guardrails.md` | mistakes this build has already paid for | always |
| `.ai/gates.md` · `.ai/routing.md` | what a chunk must pass · how much review it gets | when you need to know why a check exists |
| `.ai/residue.md` | questions knowingly left open, and how each would be noticed | when the documents do not decide something |
| `.gvp/` · `.ai/library-digest.md` | the library: goals, requirements, rules, decisions · a reading aid for it | one id at a time, with `cairn inspect` |
| `docs/sketches/round-2/` | `RULINGS.md` (R1–R7), `SYNTHESIS.md` section 7 (what each spine must build), `_proof-v2/` (the proof Games) | when your chunk cites them |
| `GLOSSARY.md` | vocabulary. It predates the words spine, stage and borrowed health; for those, ARCH is right | when a word is unclear |

Superseded, and binding nothing: `docs/plans/`, `docs/agents/`, `docs/PREFLIGHT.md`, `docs/LESSONS.md`, the code
under `packages/`. Do not read them unless your chunk says to mine something from them.

## 3. The rules that bind every change

**Eleven rules. Where a check enforces one, the check is named. The rest are enforced by the reviewer and by the phase
manager, who reads your diff's file list and runs your checks again itself.**

1. **One clean version** (`me:code-common:CR3`). No backwards compatibility and no trace of an abandoned path: no
   shim, migration, dual code path, old-format reader, kept-but-renamed export, commented-out code, or comment that
   tells the history ("previously", "legacy", "for now"). What is replaced is deleted, with its tests, in the same
   commit. *Caught by:* the reviewer's third question (C7); the phase manager's read of your diff.
2. **Tests must be falsifiable** (`project:R5`). A test goes through the real interfaces — the real server and the
   real text client — and asserts on one of the five things TESTING section 3 lists. It is written first and seen
   to fail for the stated reason. Not tests: a constant-true assertion, a log line as proof, a whole-output
   snapshot, a mock standing in for the server or the client. *Caught by:* `gate` (C2, C3, C5), `bite`, the
   reviewer's first question.
3. **The library is canonical** (`project:R8`). Where a document and the library disagree, the library is right.
   Among the documents: ARCH for behaviour (SETTINGS for settings, where an ARCH section written before it says
   otherwise), TESTING for proof, PLAN for order. Never edit `.gvp/`, and run `cairn`
   only as `inspect`, `query` or `export`, always with `--no-registry`. A disagreement, or a library change you
   think is needed, goes on a `residue:` line of your result. *Caught by:* the phase manager's diff check.
4. **Report friction** (`project:R9`). Every worker ends with a FRICTION block in the format of TESTING section 5,
   even when it says `- none`. *Caught by:* `gate friction` (C6).
5. **Verify through text first.** Inspect structure, state and logs as text; a picture is the last check, made once
   text says all is right. Milestone 1 has no pictures at all. A log line is never proof: observe the effect — a
   printed line, an exit code, a value from `threshold inspect`.
6. **Report what you observed** (`project:V5`): the command, what it printed, its exit code. A guess about cause is
   labelled a guess. An empty search is evidence about the search, not about the thing searched for.
7. **Nothing is dropped or deferred in silence** (`project:R6`, `project:R7`). A check you cannot honestly meet gets
   a proposed entry for `.ai/gate-exceptions.md` with its trigger. Every finding is reported, however small.
8. **Do exactly your chunk.** No extra feature, tool, refactor or dependency. A defect outside your chunk is
   reported, not fixed — unless it blocks you: then fix the least that unblocks you and say so.
9. **The contract moves only upward.** If your chunk seems to need a change to a type in `docs/v0/threshold.d.ts`,
   or touches a user requirement (`project:U1`–`U7`, `v0:U1`), stop and report (PLAN section 5, stop 4). The one
   change the plan itself makes is the optional key that chunk M1-41 adds.
10. **Three shapes are not negotiable**: no rule or state in a client; no state change outside an effect; every
    registry finds its pieces by file, so adding a piece adds a file and edits none (PLAN section 2, rule 5).
11. **Make it a setting** (the owner, 2026-12-26; `me:personal:P21`, `me:code-common:CP5`, `CP9`). He wants high
    configurability while he finds out what he likes: "high high high configurability is awesome … a general rule
    of configurability for most things, ESPEcIALLY if you have to ask or make a decision without my input". So a
    value or behaviour that someone running a Realm could reasonably want different — and every default that was
    Claude's choice and not the owner's (ARCH sections 2 and 10, the rulings) — is a named setting: declared once,
    and read at a node through the tree (ARCH N12), never an inline constant. **Except** what `docs/v0/SETTINGS.md`
    section 10 marks "not a setting" — an invariant, something a rule relies on, the owner's own decision, how the
    build is run: read there the row for the ARCH item, N-decision or ruling your chunk implements
    (`grep -n '^## 10\.\|^## 11\.' docs/v0/SETTINGS.md` gives the line range), and do not expose what a
    "not a setting" row names. **Where it is declared:** until chunk
    M1-35 has merged, where the settings of `threshold.config.ts` are declared (ARCH section 4's table: name,
    default, meaning); from M1-35 on, as one file in the registry, with every field `docs/v0/SETTINGS.md` section 2
    lists. Name each setting your chunk adds on a `residue:` line: M1-35 and M1-37 read those lines to move it.
    Conditions on settings (a small expression language, like VS Code's `when` clauses), holds such as a pin on
    health, and a Game's own settings are phase M1-P6, designed in `docs/v0/SETTINGS.md`: do not build any of that
    in a chunk of an earlier phase. *Caught by:* the reviewer.

## 4. When the documents do not decide

**Do not guess silently, and do not stop for the owner.** Take ARCH's reading for behaviour (SETTINGS's for
settings) and TESTING's for proof;
if neither decides, take the reading that the next run of an existing check would expose if it were wrong. Put the
choice on a `residue:` line of your result, with the id from `.ai/residue.md` if one fits. If a wrong choice would
only show after later chunks had built on it, stop and return `blocked` with the question in one line.

## 5. Git hygiene

**Work only in the worktree you were given; commit only files you name one by one; never push.**

- Your worktree and its branch are yours alone. Write nowhere else: not the repository root, not another worktree.
  Your prompt gives the path; start every command there (`.ai/testing-strategy.md`, step 1).
- Use the plain `git` command. It is the owner's wrapper and it sets authorship and signing. Never call
  `/usr/bin/git`, never pass `--no-verify`, never set an author. If `git` refuses a commit, stop and report its
  output; do not work around it.
- To commit: run `git status --porcelain` and read the list; `git add -- <file> <file> …`, naming each file; run
  `git status --porcelain` again and confirm that only those are staged; `git commit -m "<chunk id>: <what>"`.
  Never `git add -A`, `git add .`, `git add -u`, or `git add <directory>`: a directory is `-A` wearing a scope.
- Never `git push`, `git stash` (the stash is shared by every worktree), `git rebase`, `git commit --amend`,
  `git reset --hard`, or `git checkout`/`git switch` to another branch. Merging is the phase manager's work.
- Commit before you end, whatever state you are in, so that your worktree is clean and a successor can go on.
