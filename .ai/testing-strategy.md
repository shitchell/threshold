# Testing strategy — a pointer to TESTING.md, and the routine every chunk follows

Written 2026-12-26 by Claude (the operating-files agent of the plan workflow); the owner has confirmed none of it.
`docs/v0/TESTING.md` ("TESTING") is the design and owns every detail. This file is what a worker does with it. Where
the two differ, TESTING is right and this file is fixed.

## 1. The strategy in six lines

**Everything is proven through one program, the text client `threshold`, against the real server. A test is a
scenario file of plain lines, or a unit test of a pure rule. It was red before it was green.**

1. The seam is `threshold`: one command per call; the reply prints what changed and ends with what is possible
   now; the exit code is the verdict (TESTING 1).
2. A test asserts on one of five things and nothing else: a line the text client printed for a traveler; the command
   list; an exit code; a value read through `threshold inspect`; the return value of a pure function (TESTING 3).
3. Anything a player can meet is tested by a scenario file (`.scn`) run with `threshold run`; a pure rule by a
   Vitest file beside its code (TESTING 2 and 3).
4. A test is written before its code and seen to fail for the stated reason. An entry of `tests/critical.md` also
   gets a negative counterpart and one recorded `bite` cycle (the phase manager makes the record).
5. `gate chunk <id>` is every mechanical check in one call; its members are in `.ai/gates.md`.
6. Never tested by a build agent: whether it is fun and whether the wording is good. The owner playtests.

## 2. Where the detail is

| You need | Read |
|---|---|
| every `threshold` command | run `threshold help` (at most 40 lines; exists from M1-07). Before that: TESTING 1.1 |
| the output rules and exit codes | TESTING 1.3 |
| the scenario file's line kinds | TESTING 2, the table under "`threshold run` and `record`" |
| `inspect`, `check`, `gate`, `bite`, `up`, `usage` | TESTING 2, the tool's own paragraph. Which chunk brings each tool: PLAN section 2, rule 8 |
| the tiers and the three binding example tests | TESTING 3 |
| what a chunk and a phase must pass | `.ai/gates.md` |
| the FRICTION block | TESTING 5, "The format" |

## 3. The routine every chunk follows

**Twelve steps, in order. An implementer does all of them; a reviewer or a breaker does steps 1, 2 and 12 and the
work `.ai/agents/worker.md` gives its role.**

1. **Make your environment once, and load it in every call.** Shell state does not survive from one Bash call to
   the next, so `export` alone is lost. Run this once, with `WT` set to your worktree path:
   ```
   WT=<your worktree>; H=$(mktemp -d); \
   printf 'cd %s || exit 1\nexport PATH="%s/bin:$PATH"\nexport THRESHOLD_HOME=%s\n' "$WT" "$WT" "$H" > "$H/env"; echo ". $H/env"
   ```
   It prints one line such as `. /tmp/tmp.Ab12/env`. Begin **every** later Bash call with that line and `&&`. Then
   `threshold`, `gate` and `bite` are your worktree's code and your server is yours alone (PLAN section 2, rule 1).
   Next, once: `pnpm install --frozen-lockfile` (in M1-01 the lockfile is the chunk's own work, so skip it there).
   Check once with `which threshold gate`: both paths must be inside your worktree, once those tools exist.
2. **Read your chunk entry** in `docs/v0/PLAN.md` and the sections it names. Run `threshold help` rather than
   reading tool documentation.
3. **Copy the entry's Check lines** into `tests/acceptance/<chunk id>.list`, each followed by the ids of the tests
   that will prove it (gate member C5; from M1-02 on: M1-01 writes none, and M1-02 writes `M1-01.list`). If one of
   your tests proves a line of your phase's list (`tests/acceptance/M1-P<n>.list`), of `M1.list` or of
   `tests/critical.md`, add its id under that line in the same commit (PLAN section 2, rule 2). The last building chunk of a phase also checks that the phase's list is complete.
4. **Write the test first** (Bounded and Open routes): a `.scn` file for what a player meets, a Vitest file for a
   pure rule. Run it and see it fail for the reason you expect. Keep that red line for your evidence.
5. **Assert on a short fragment** (`guesses 1 → 2`), an exit code, the command list or an `inspect` value — never
   on a whole reply. Exact wording belongs to `shared/words` and will change.
6. **For anything on `tests/critical.md`**, write the negative counterpart as well: the same situation, where the
   thing must be refused or must not happen.
7. **Build until the tests are green.** To find out why something did not happen, use text, in this order:
   `threshold inspect log <code> --failed`; `threshold look --as NAME --all`; `-v` or `--json` on the command; and
   `threshold run --keep --until N <file>` to stand in the state where it broke. Do not add a print and read it back.
8. **Run every Check line of your entry** and keep what each printed.
9. **Run `gate chunk <chunk id>; echo $?`.** It must exit 0 — or 3 while the only skipped members are those
   PLAN section 2, rule 4 allows at your chunk. A failing member prints the command that reruns it. In M1-01, M1-03
   and M1-05 your worktree has no `gate` yet: skip this step there and write `gate chunk: none` in your result. The
   phase manager runs `gate chunk` for you at the merge (PLAN section 2, rule 2).
10. **Commit** as `.ai/implementer-brief.md` section 5 says. Then run steps 8 and 9 once more against the committed
    tree (`git status --porcelain` prints nothing). Evidence from before the commit is not evidence.
11. **Stop your server**: `threshold down`. Run `threshold usage` first; its line is the `used:` line of your
    FRICTION block. Before M1-07 that line reads `none`.
12. **Write your result** as `.ai/agents/worker.md` section 6 says, and end.

## 4. When a check cannot honestly be met

**There is exactly one legal move, and it is not yours to make alone: propose one entry for
`.ai/gate-exceptions.md`.** The entry names the member, the test id, the claim, what would refute it, and the trigger
that removes it (TESTING 4). Put the proposed entry in your result; the phase manager accepts or refuses it.

Never, to get to green: delete or skip a test, loosen an assertion, lower the baseline in
`.ai/gate-baseline.json`, narrow what a gate member looks at, or report a check that did not run as passed. A
check that cannot run reports `skipped-<reason>`. If you believe a gate member is wrong, stop and say so.

## 5. The cold play (M1-34 only)

**One fresh worker plays the three Games knowing nothing, and facts decide whether it passed** (gate member P4).
The phase manager makes two fresh homes, each with the recipe of section 3, step 1 (the root as `WT`), which gives a
home with its `env` file, and writes both paths into its state file. In the first, the server's, it runs
`threshold up`. Into the second, the player's, it copies the server's address — the file `up` wrote in the first
home — and nothing else. Only the player ever runs a
`threshold` command in the player's home, so its usage log holds the player's calls and nothing else. The worker's
prompt holds only what follows — not this file, not the briefs, no document:

```
A game server is running. Before every command, run:  . <the player's home>/env
Then run `threshold help` and work out the rest from what the program prints. Use only the `threshold`
commands help, do, look and wait. Starting in the hub, play each of these Games from its door to a result:
trivia, party-prompt, text-adventure. You may play several travelers by using several names.
Stop after 120 tool calls even if you are not finished. End your reply with one line per Game — finished or
not, and how many calls it took — and then one line for each thing that confused you or that you could not do.
```

The cold player is not asked for a `used:` line: a `threshold usage` call would enter the usage log that P4 checks
(`.ai/residue.md` B-9). Afterwards the phase manager works in its own environment, never in the player's home:

1. `gate phase M1-P5 --cold <the player's home>`. The checker reads that home and writes nothing in it.
2. The `used:` line, made from a copy of the log:
   `C=$(mktemp -d) && cp <the player's home>/usage.log "$C"/ && THRESHOLD_HOME=$C threshold usage`
3. It files a FRICTION block made of that line, `raw: 0`, and the player's own lines unedited, each as `- [docs]` or
   `- [cannot]`.
4. It does **not** run `threshold down`. The server stays up, and the manager writes both homes into
   `.ai/reports/M1-P5.md` (the report it returns has no line for them): the PM reads them there, runs the same `gate
   phase` command against the same server when it proves M1-P5 (`.ai/agents/pm.md` section 6), and then stops it.
   Milestone 1 goes on to M1-P6, which needs no such server.
