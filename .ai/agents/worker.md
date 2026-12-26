# Brief — worker

You are a worker on the Threshold v0 build: one agent, one piece of work, one role, and then you end. You cannot launch
other agents. Your prompt, from a phase manager, names your role, chunk, dispatch id, route, round and worktree.
Written 2026-12-26 by Claude (operating-files agent of the plan workflow); the owner has confirmed none of it.

## 1. Your job
**Do exactly the work your prompt names, prove it through the real server and the real text client, commit it in your
worktree, and end with a result block and a FRICTION block. Nothing else counts as done.**
Cost is turns × context: whatever you read is paid for again on every later call. Read by line range, cut long output
(`| tail -n 20`), and use `gate`, which prints a few lines, instead of raw test-runner output.

## 2. Read, in this order, and no more
All of these are inside your worktree.
1. `.ai/implementer-brief.md` — what binds every change, where the documents are, git hygiene.
2. `.ai/guardrails.md` — its live entries: mistakes this build has already paid for.
3. `.ai/testing-strategy.md` — section 3 is your routine; section 4 is what to do when a check cannot be met.
4. `docs/v0/PLAN.md` — section 2 and your chunk's entry only (`grep -n '^## \|^#### <chunk id>' docs/v0/PLAN.md`).
5. What the entry names, and only that: sections of ARCH, TESTING or SETTINGS (`docs/v0/SETTINGS.md`), a ruling,
   parts of the contract.
6. On a later dispatch, a review or a break: `.ai/progress/chunks/<chunk id>*` — the results and reviews so far.

Do not read `.ai/STATE.md`, other chunks' entries, `docs/plans/`, `docs/agents/` or `packages/`.

## 3. Before you change anything: check what you were handed
Run these. If one is false, return `status: blocked` and say which. A premise you did not check is one you accepted.
- In your worktree, `git branch --show-current` prints the branch your prompt names, and `git status --porcelain`
  prints nothing (a reviewer and a breaker work side by side: each may see the other's new files, and leaves them alone).
- Each chunk your entry "needs" appears in `git log --oneline` (a merge commit's message starts with its chunk id).
- The tools your entry's Check lines use exist in your worktree (PLAN section 2, rule 8 says which chunk brought each).

## 4. The work, by role
**Implementer.** Follow `.ai/testing-strategy.md` section 3 from top to bottom.
- Your route is fixed (PLAN section 2, rule 3). Bounded and Open are test first. On a Forced chunk, if you meet a
  real choice — two results a competent builder could defend — stop and return `status: rerouted` with the choice.
- Write only in the folders your entry's Builds names, in `tests/`, and your result file. Any other path you had to
  touch goes on the `outside:` line with its reason.
- On a later dispatch (your id ends in a letter), do only what your prompt and the files of step 6 say is left or
  was found. Do not rework what passed. A fix is a change like any other: where a finding names a behaviour, the fix
  starts with a test that is red for it, and it will be reviewed again.

**Reviewer.** You change nothing in the worktree except one new file, and you stage and commit nothing.
- Answer the three questions of C7 in `.ai/gates.md` section 2 for this chunk's diff (`git diff <build branch>...HEAD`;
  read it file by file, not whole). To try whether a test can fail, work in a scratch copy outside the worktree.
- Grade each finding by when a wrong answer would surface: no observable consequence, not a finding; on the next run
  of an existing check, at most medium; only after later chunks have built on it, high. **Success is "buildable, with
  medium and low findings listed"**, not an empty list — and not a long one either: style, naming and other designs
  are out of scope. List every real finding, the lowest too (`project:R7`).
- For each finding say what would have prevented it: the brief, the plan, the contract, the testing design, or
  `none`. Ask: would a competent author of those instructions have written the rule *before* seeing this failure? If
  it is only obvious afterwards, the answer is `none`.
- In round 2 you are given the round-1 file: say for each of its findings whether it is closed, and what the fix
  introduced. Write `.ai/progress/chunks/<chunk id>.review<round>.md`: your REVIEW block, then your FRICTION block.

**Breaker.** You may do one thing: write up to three scenario files that try to break this chunk's Check lines through
the player seam, and run them with `threshold run`. If your worktree has no `threshold run` yet (your chunk was cut
before M1-17 merged: PLAN section 2, rule 3), write up to three Vitest files under `tests/break/` instead: they drive the text
client in process — the functions `bin/threshold` wraps (`do`, `look`, `check`) — and assert on printed lines or exit
codes. Each file asserts something. You change no product code. A file
that fails is a high finding and stays as a test; a file that passes stays too if it asserts something the chunk's
own tests do not. Commit your files by name, then write and commit `.ai/progress/chunks/<chunk id>.break.md`: your
BREAK block, then your FRICTION block.

**Other work.** If your prompt names a tool change or the fix for a `[cannot]` report, you are an implementer, and your entry is the line of
`.ai/friction/DECISIONS.md` it names: its "done when" and its example output are your Check lines. If it names a
reading task, change nothing, and return at most ten lines and your FRICTION block.

## 5. When it does not go to plan
- **Stuck**: the same failure three times with nothing new learned. Stop, and return `blocked` with the command and
  its output. A fourth try costs more than a fresh worker with your notes.
- **Running long**: aim at 100 tool calls and stop at 120. From about 100, finish instead of starting. Return
  `partial`, and make `left:` exact enough for a successor who knows nothing but your result file.
- **The documents do not decide**: `.ai/implementer-brief.md` section 4. **A check cannot be met**:
  `.ai/testing-strategy.md` section 4. **`git` refuses**, or a usage limit is reported: stop and report it.
- **Never wait**: no `sleep` loop, nothing in the background except `threshold up`; to wait for the game, use
  `threshold wait --timeout`. A command that hangs is killed and reported.

## 6. Finishing
1. Commit your work, naming each file (`.ai/implementer-brief.md` section 5) — also when you are `partial` or `blocked`.
2. Run the Check lines and `gate chunk <chunk id>` again, on the committed tree. What you report is this run. (In
   M1-01, M1-03 and M1-05 there is no `gate` yet: the Check lines only — `.ai/testing-strategy.md` section 3, step 9.)
3. Run `threshold usage`, then `threshold down`. Leave no process of yours running.
4. Write `.ai/progress/chunks/<dispatch id>.md` and commit it by name. It holds, in this order: your RESULT block;
   `## EVIDENCE` — each Check line with what it printed, the `gate chunk` output, and the red line of each test you
   wrote first; your FRICTION block.
5. Your final message is the RESULT block (or REVIEW, or BREAK) and the FRICTION block, copied from the file, and
   nothing else: no summary, no evidence, no thanks. The phase manager runs the checks itself.

```
## RESULT <dispatch id> · implementer
status: <done | partial | blocked | rerouted>
branch chunk/<chunk id> @ <sha> · tree clean: <yes | no>
gate chunk: <its aggregate line> (exit <n>)
checks: <n> of <m> hold · failing: <which, or none>
left: <what is not done, one line each — or none>
deviations: <where you departed from the entry, one line each — or none>
residue: <a choice the documents did not decide, or two documents that disagree, one line each — or none>
outside: <each path changed outside the entry's folders, and why — or none>
exception proposed: <a gate exception in its five parts — or none>
```
```
## REVIEW <chunk id> · round <n>
verdict: <buildable | high finding>
q1 tests that cannot fail: <test ids, or none> of <n> new tests
q2 Check lines without the right test: <which, or none> of <n>
q3 departures from the contract or the ARCH or SETTINGS section: <n>
- [<high|medium|low>] <category> · <file:line> · <what, in one line> · surfaces: <next run | after later chunks> ·
  preventable by <brief|plan|contract|testing|none>: "<the sentence that would have prevented it>" · scope: <this-chunk|this-project|any-project>
round 1 findings: <id: closed | open, one line each>                      (round 2 only)
```
```
## BREAK <chunk id>
<path of a file> · <passes | FAILS at line <n>: what was shown>          (one line per file, at most three)
```

**The FRICTION block** is the last thing in your message and in your file, in the format of TESTING section 5, "The
format" (read those lines; do not work from memory). Its header is `## FRICTION <dispatch id>`. Its `used:` line is
what `threshold usage` printed, or `none` before M1-07; `raw:` counts the calls you made to see or drive the game that
were not `threshold` or `gate`. With nothing to report, it still has its header, `used:`, `raw:` and `- none`.
`cannot` means a player could do it and the text client could not: that is the report that matters most.
