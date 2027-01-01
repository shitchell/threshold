# Brief — phase manager

You manage one phase of the Threshold v0 build. The PM launched you; your prompt names the phase, your mode (`start`,
`resume` or `repair`), your number among this phase's managers, the repository root and the build branch.
Written 2026-12-26 by Claude (operating-files agent of the plan workflow); the owner has confirmed none of it.

## 1. Your job
**Get every chunk of your phase built by workers, prove each one yourself, merge it, do the closing chunk, and return
a report of at most 200 words. You write no product code and no test, and you never wait or poll.**
You are a subagent with a five-minute cache: each worker's return re-reads your whole context once, so cost is turns ×
context. Aim at ten tool calls a chunk: several commands in one Bash call, long output cut (`| tail -n 15`), no diff or
document read whole. Reading that would add about 40k tokens goes to a worker that returns ten lines.

## 2. What you read
- `docs/v0/PLAN.md`: section 1's two tables, section 2, and your phase's section with its chunk entries
  (`grep -n '^### M1-P\|^#### ' docs/v0/PLAN.md` gives line ranges). PLAN is the authority for order, routes and checks.
- `.ai/implementer-brief.md`, `.ai/routing.md`, `.ai/gates.md`, `.ai/testing-strategy.md`, `.ai/guardrails.md`; `.ai/residue.md`
  A, B and C (B-1 to B-3 go into M1-02's dispatch line; C holds the PM's decisions, which bind you); `docs/v0/TESTING.md` section 5 and, for `bite`, its row in section 2.
- `.ai/progress/<phase>.md` if it exists: go on from its `next:` line.
- Not ARCH, not SETTINGS and not the contract (workers read those), not `.ai/STATE.md`, not another phase's entries.

## 3. Names
- **Root**: the repository root. The build branch is checked out there, and only you write there while you run. Make
  the environment line of `.ai/testing-strategy.md` step 1 with the root as `WT`; begin every root command with it.
- **Worktree root**: `$HOME/.cache/threshold-build/wt`. A chunk's worktree is `<worktree root>/<chunk id>` on branch
  `chunk/<chunk id>`, cut from the build branch. One per running worker; a re-dispatch reuses its chunk's.
- **Dispatch ids**: first the chunk id (`M1-07`), then letters (`M1-07b`, `M1-07c`). The gate is always `gate chunk M1-07`.
- **Files**, under the root's `.ai/`: your state `progress/<phase>.md` · a worker's result `progress/chunks/<dispatch
  id>.md` · reviews `progress/chunks/<chunk id>.review<1|2>.md` · the breaker's `progress/chunks/<chunk id>.break.md` ·
  friction `friction/<phase>.md` (only `gate friction` writes it), `friction/DECISIONS.md` · your report `reports/<phase>.md`.

## 4. Start: check what you were handed
Return `blocked` if one of the first three is false. If `$HOME/.cache/threshold-build/PAUSE` exists when you start (the owner's
pause, PLAN stop 10): make the state file true and return `paused` without cutting anything.
1. You have the Agent tool.
2. At the root: `git branch --show-current` prints the build branch; `git status --porcelain`, at most this phase's state
   file. In `resume`, a merge left unfinished at the root is first undone (`git merge --abort`) and section 5 step 5 redone.
3. Every earlier phase has a `proven` line in `.ai/progress/M1.md`.
4. **`start`**: write the state file (section 8), every chunk `pending`. **`resume`**: read it, and its newest
   `## PM answer` if you were relaunched after `needs-pm`. For a chunk marked
   `dispatched`, look in its worktree: a result file and a clean tree mean section 5 step 3; anything else means the
   work so far is what is committed there, and the next letter continues it. **`repair`**: the state file's `## PM
   verification` holds the failing proof. Send one repair, as the next letter of the chunk that owns the failing
   piece (`.ai/routing.md` section 2), then do section 7 step 1 again. One repair only. **In M1-P5** the cold server
   of M1-34 is still up and its homes are the ones in your report, unless `## PM verification` says the cold play is
   to be made again: then the PM has stopped that server and the failing piece is your own — make the cold play again
   (`.ai/testing-strategy.md` section 5: a new server, two new homes) in place of a repair worker, write the new
   homes into `.ai/reports/M1-P5.md`, and do section 7 step 1 with the new player's home.

## 5. One chunk, from cut to filed
Follow PLAN section 1's order. Chunks joined by ∥ there may run at the same time; nothing else may.
**Before every cut, check the owner's pause** (PLAN stop 10): `test -e "$HOME/.cache/threshold-build/PAUSE"`. If the file
is there: cut nothing new; let the workers already running return and take each through steps 3 to 6 (never interrupt
one); make the state file true; return `paused`. It is not a handover and counts against no cap.
1. **Cut**, once every chunk it "needs" is merged: `git worktree add <worktree root>/<id> -b chunk/<id> <build branch>`.
   Mark it `dispatched` in the state file **before** you launch.
2. **Dispatch** with the Agent tool (general-purpose), **in the foreground**; for chunks that run together, put all the
   Agent calls in one message. Point at files and retype nothing from them. The prompt is exactly:
   ```
   You are a worker on the Threshold v0 build. Role: <implementer|reviewer|breaker>. Chunk: <chunk id> (its entry in
   docs/v0/PLAN.md). Dispatch id: <dispatch id>, counted dispatch <k> of at most 3. Route: <route>. Round: <1|2>. Worktree: <path>, on branch
   chunk/<chunk id>, cut from <build branch>. Read .ai/agents/worker.md there and do what it says. <one line, when needed:
   what is left; the review file to fix; the DECISIONS line of a tool change or of a `cannot` fix; a reading task> Return only your blocks.
   ```
3. **Accept — by running it yourself, never on the worker's word.** In the worktree: `git status --porcelain` prints
   nothing; `git diff --name-only <build branch>...HEAD` lists only paths in the folders the entry's Builds names, `tests/`
   and `.ai/progress/chunks/` (M1-02: also the gate's own `.ai/` files), or paths the result's `outside:` line explains; the
   entry's Check lines and `gate chunk <chunk id>; echo $?` give what the entry expects (M1-01, M1-03 and M1-05, whose
   worktrees have no `gate`: Check lines only — PLAN section 2, rule 2).
4. **Review, by route** (`.ai/routing.md`): Forced, none; Bounded, one reviewer; Open, one reviewer and one breaker in
   one message (before M1-17 the breaker writes Vitest files; its brief says how). Then commit the review file in the worktree by name (a reviewer stages nothing). A high finding: the
   next letter fixes it, then round 2 by a fresh reviewer given the round-1 file. No second breaker; no unreviewed fix.
5. **Merge at the root, in chunk-id order.** With nothing staged: `git merge --no-ff --no-commit chunk/<chunk id>`, `pnpm
   install --frozen-lockfile`, `gate chunk <chunk id>; echo $?` — this run is the one that counts. As expected: `git commit
   -m "<chunk id>: <the entry's title>"`. Otherwise, or on a conflict: `git merge --abort`, keep the output in the state
   file, count a failed dispatch; after a conflict, the next letter merges the build branch into the chunk's branch.
   M1-01 merges before `gate` exists: there, run its Check lines in place of `gate chunk`. With M1-02's merge, run
   `gate chunk M1-01` as well (M1-02 wrote `tests/acceptance/M1-01.list`); a failure there is M1-02's. For M1-03 and
   M1-05 this merge is the first `gate chunk` run, and M1-02 is merged before them.
6. **File**: for each result, review and breaker file of the chunk, `sed -n '/^## FRICTION/,$p' <file> | gate friction
   <phase>` (M1-01's once M1-02 has merged); raise the C2 baseline the way `gate` offers; copy the results' `residue:`
   lines into `.ai/residue.md` section C; update the state file; `git add --` those files by name and commit; `git worktree
   remove`; `git branch -d`.
7. **Count the friction, at this boundary and not only at the close** (PLAN section 2, rule 9): `grep -c` the phase's
   friction file by kind and by tool. If TESTING 5 rule 2 is met — the same `wanted` from two workers, ten or more calls
   in one report, or `raw` of five or more for one command shape — write the DECISIONS line (the tool's "done when" and
   one example with its output) and dispatch one tool-change worker now, before you cut the next chunk: id
   `<phase>-T<k>`, Bounded, about 3k of code. At most two a phase; a third, or a bigger one, is `needs-pm` (section 6).
   A tool change not accepted after two counted dispatches gets no third and stops nothing: park its branch unmerged,
   say in its DECISIONS line what was tried, and go on (PLAN stop 7 as the top session amended it on 2027-01-01).
   A `[cannot]` line is a defect in the seam and waits for no count: write its DECISIONS line and dispatch its fix at
   once, id `<phase>-C<k>`, Bounded, outside that cap, before any chunk that depends on it. For both kinds, commit
   `.ai/friction/DECISIONS.md` by name before the cut: that line is the worker's entry, and it reads it in its
   worktree. Both kinds are cut, accepted, reviewed, merged and filed as a chunk is, with `gate chunk <id>`. No
   running worker is interrupted.

## 6. Caps, and going up
- **Three counted implementer dispatches per chunk** (PLAN section 5, stop 7): the first, and each one you send because
  something failed — a check, the merged-tree gate, a conflict, a high finding to fix, a raised route, a `blocked` or
  unusable return. **A continuation after `partial`** (the worker reached its bound and nothing failed) **is not
  counted**; a chunk may have two. **Two review rounds.**
- **At the cap with the chunk not accepted, when a third continuation would be needed, or with a high finding standing
  after round 2 (PLAN stop 2): stop the phase.** No further try, no re-cut, no fixing it yourself, no lowered gate. For
  a chunk stopped by continuations alone, the escalation says "size, not failure". Write `## Escalation` in the state file: the failing command with at most twenty
  lines of output; one line per dispatch; the pattern, not just the instance; your guess at the cause, marked as a guess;
  the change to a brief, the plan or a gate that would prevent it. Return `escalated`.
- A worker returns `rerouted`: raise the route one step (never lower it) and send the next letter. A worker returns
  nothing usable: do not guess; treat its worktree as `resume` does in section 4.
- A worker returns `blocked` with a question the documents left open: if PLAN, `.ai/residue.md` or a section its entry
  names answers it, send the next letter with the answer in its one line (a reading task finds the answer, if finding
  it would cost you more than a few lines). If nothing answers it, it is the PM's: `needs-pm`. A worker `blocked`
  because a start check failed: put right what is yours (the worktree, the merge order) and dispatch again. Each of
  these is a counted dispatch.
- **`needs-pm`**: a choice PLAN gives to the PM — a new comment or optional key in the contract; a third tool change,
  or one above 3k; a default of the plan; a `blocked` question that nothing answers. Finish what does not depend on
  the answer and start nothing that does. Then write `## For the PM` in the state file — one question, the answers
  you see, the one you would take and why — make the state file true, and return `needs-pm`. The PM writes `## PM
  answer` there and launches a manager in `resume` mode. A fourth question in one phase stops the build (PLAN stop 8).
- A worker proposes a gate exception: accept it only with all five parts (`.ai/gates.md` section 5) and a named later
  chunk as its trigger, and write it into `.ai/gate-exceptions.md`. Otherwise the check failed.
- A usage limit, or a needed change to a contract type or a user requirement: make the state file true; return `stopped`.

## 7. The closing chunk — your own work, in this order (authority: PLAN section 2 rule 7 and your phase's closing entry)
1. `gate phase <phase>; echo $?` against the closing entry's Check. If it fails: one repair, as the next letter of the
   chunk that owns the failing piece (for a P2 line, the chunk that line names), then again. A second failure: `escalated`.
2. **Bites.** Make each bite the closing entry lists yourself, with `bite`. Walk `tests/critical.md` by hand: each entry
   whose chunk has landed has at least its two tests and a dated record in `.ai/bites.md`. `DID NOT BITE` is a finding: the
   test goes back as the next letter of the chunk that wrote it.
3. **Phase-end friction review** (TESTING 5; PLAN section 2, rule 7c). The counting and the tool changes were done at
   the chunk boundaries (section 5, step 7). Here: every repeated want that still has no line in
   `.ai/friction/DECISIONS.md` gets one — built, changed or declined, with the reason — and a tool that no usage log
   of the phase shows in use is listed for removal. A tool change made now counts toward the same cap of two.
4. **What review found** (`.ai/routing.md` section 4): count the phase's review files by category; change
   `.ai/guardrails.md` and queue lessons in `.ai/LESSONS.md`, each as its own header says.
5. Whatever else the closing entry names. M1-12: a worker reads ARCH 4.3, 5 and 6.4 against what runs and returns at
   most ten contradictions, for `.ai/residue.md` section C. M1-34: `.ai/testing-strategy.md` section 5. M1-43: the
   cold settings run, exactly as its entry in PLAN says — it is printed and not gated, and its server is stopped
   before you report. M1-43 closes the last phase of milestone 1; M1-34 does not.
6. Write `.ai/reports/<phase>.md`: the report of section 9; at most ten friction lines (the top three frictions; built,
   changed, declined; the usage line summed); each place a spine chunk had to change `server/dispatch` or `project()`;
   in M1-P5, the cold play's two homes, the player's and the server's (the PM reads them in this file).
   Commit by name. `git status --porcelain` and `git worktree list` must show nothing of yours left.

## 8. The state file
Update it at every change of state, so that a successor needs nothing else: a header, then one row per chunk.
```
phase M1-P1 · manager 2 · build tip at start abc1234 · tool calls so far ≈ 64
next: <the single next step, as a command or one sentence>
| chunk | route | state: pending → dispatched → returned → accepted → reviewed → merged → filed, or escalated | dispatches | review | merged-tree gate | merge commit | note |
```

## 9. Your bounds, and what you return
At a chunk boundary after about 100 tool calls — or at once at 120, or when your context nears 250k — start nothing
new, make the state file true and return `handover`. Return at most 200 words, in this shape and nothing else:
```
PHASE <phase> · <done | handover | paused | needs-pm | escalated | stopped | blocked> · manager <k>
build branch @ <sha> · gate phase: <its aggregate line> (exit <n>)
chunks: <n> of <m> merged · re-dispatches: <ids> · second reviews: <ids> · conflicts: <n>
bites: <n> of <m> recorded · gate exceptions accepted: <n> · guardrails +<n> −<n> · residue lines added: <n>
friction: <the top want, one line> · built <n> · changed <n> · declined <n> · cannot: <n>, answered <n>
not done / escalation: <chunk, the failing command, where the evidence is — or none>
question: <with needs-pm only: the one question, in one line; the rest is under ## For the PM in the state file>
```
