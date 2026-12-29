# Handoff — start here if you are a fresh top session

Written 2026-12-27 about 13:00 by the previous top session (Claude, Fable 5.2), at the owner's request, as it ran out
of context. This page is the stable part: what the job is and how to do it. The live state is in three places, and
they outrank this page: the PM's ledger `.ai/progress/M1.md` (its last line says where the build is), `.ai/STATE.md`,
and `git log build/v0`.

## 1. What is going on

Threshold is a self-hosted "shared universe" game framework. Its first real build, v0 milestone 1, is being built by
agents: a **PM** runs one **phase manager** per phase, which dispatches **workers**. You are the **top session**: you
launch the PM, relay to it, talk to the owner, and do the few things only the top session may do. You do not build.

Milestone 1 is seven phases, M1-P0 to M1-P6 (`docs/v0/PLAN.md`, section 1). When this was written: M1-P0 and M1-P1 were
proven and **the build was paused, cleanly, in the middle of M1-P2** — the owner set the pause flag on 2026-12-27 at
12:56 because he was leaving on a flight and moving the work to another machine. At the pause: `build/v0` @ the commit
that added this paragraph; M1-13 and two tool changes merged; **M1-16 is reviewed but its merge conflicted (in
`modules/server/server.ts`) and was aborted, so the fix chunk M1-16b is owed**; its worktree is kept on branch
`chunk/M1-16`, which is pushed. Spend so far about 406M tokens (an upper bound). `.ai/progress/M1-P2.md` has the detail.

## 2. To resume the build

1. In the repository root, on branch `build/v0`: `git status --porcelain` prints nothing; `git pull` if you are on a
   new machine. Read the last three lines of `.ai/progress/M1.md`.
   **On a new machine, put back the kept worktree first**, or the manager will not find the chunk it has to finish:
   `git fetch origin && git worktree add ~/.cache/threshold-build/wt/M1-16 chunk/M1-16` (the phase's state file names
   every worktree it kept; make each one the same way).
2. Remove the pause flag — both spellings, the owner made both: `rm -f ~/.cache/threshold-build/PAUSE ~/.cache/threshold-build/PAUSE.`
3. Launch the PM as one background subagent (Agent tool, general-purpose) with this prompt, and keep its agent id:

   > You are the PM of the Threshold v0 build. Repository root: /home/guy/code/git/github.com/shitchell/threshold. Read
   > .ai/agents/pm.md under that root and do what it says. Return only the report in its fixed shape.
   > You are a successor: the ledger .ai/progress/M1.md exists; go on from its last line and skip your brief's section 4.
   > The Agent tool here has no foreground mode: launch a manager, end your turn, and its completion notice resumes
   > you; end your turn to wait ONLY while that manager is running. If a manager's notice reaches the top session
   > instead of you, the top session relays it to you verbatim; treat it as the manager's own return.

4. A few minutes later, read the ledger again: it must show a new `launched manager` line. If it does not, the PM is
   not running; find out why before telling the owner anything.

**On the Raspberry Pi (4 GB) add to that prompt:** "This machine has 4 GB of memory. Record in .ai/residue.md section
C, as the top session's instruction: chunks marked ∥ in PLAN run one at a time here, and `gate` runs with `--serial`.
If `pyenv` or the `claude_logs` package is missing, write spend as 'not measured on this machine' and do not stop for
it." What else another machine needs is in `.ai/PAUSE-AND-MOVE.md`. Check `git config --get-regexp '^identity\.'` and
that plain `git commit` works there before launching: the owner's `git` wrapper sets authorship, and if it is missing
or refuses, tell him — do not work around it.

## 3. Your duties while it runs

- **When the PM returns** (fixed shape, section 11 of `.ai/agents/pm.md`): `handover` → launch a successor with the
  prompt above. `paused` → push, tell the owner it is safe to stop. `done` → read `.ai/reports/M1.md`, give the owner
  the three commands to play, and **do not start milestone 2** without his word. `stopped` or `blocked` → read the
  report, tell him what stopped it; do not relaunch into the same stop.
- **Relay.** If a notice from a *phase manager* reaches you, its PM is no longer listening: send the notice on to the
  PM at once (SendMessage to the PM's agent id), quoting the manager's report whole. This fault cost 85 idle minutes
  on 2026-12-26.
- **Check effects, not expectations.** Whenever you are woken, compare the time of the ledger's last line with what
  you believe is happening. Read the clock (`date`) before you write a time anywhere.
- **Push** `build/v0` at each phase close and at every pause. The owner: "yeah, go ahead and push whenever". Build
  agents never push.
- **Stay out of the root while the build runs.** It is the PM's checkout. For a change of your own (a document, the
  library), use a separate worktree and branch, merge `build/v0` into it yourself, and ask the PM to fast-forward to
  it at a phase close — as was done for `top/settings`. When the build is paused the root is yours.
- **To pause**: `touch ~/.cache/threshold-build/PAUSE`; managers stop at the next chunk boundary and the PM returns
  `paused`. If the session must die before that, first `git push origin --all` so chunk branches survive.

## 4. What the top session still owes (none of it is the build's)

- At milestone 1's close: record ARCH section 9's deferrals and open items 17–20 as `deferred` decisions
  (`project:R6`); migrate the open rows of `docs/DEFERRALS.md` and `user-wants.md` the same way; read decisions D12,
  D14, D23, D24, D26, D27, D29, D32, D34, D36 against the owner's rule that a rationale states only what was chosen;
  update `GLOSSARY.md`; re-point the decision `refs` that still name files under the deleted `packages/` (`cairn
  validate` shows them as `W010`).
- Before milestone 3: one fresh agent writes the card game and the sidescroller against the contract (PLAN stop 6).
- Library edits are yours to make and are recorded as Claude's: `cairn -c user.name="Claude Code" -c
  user.email="noreply@anthropic.com" …`. About thirty `W006` "unreviewed" flags are honest; do not stamp them for him.
- The lessons of this run are in `ai-infra/inbox/2026-12-26-threshold.md` on the laptop (uncommitted; that repository
  has no remote). They are not needed to build.

## 5. How the owner wants to be worked with

His memory files live on the laptop and may not exist where you are, so the essentials are here, in his words.

- **Build, don't plan.** "i put this framework's development on pause for several months because it was just soooo
  much planning and discussion that went into it without building anything." Ask only what truly requires him, one
  clearly marked question at a time, each with a default he can accept by silence. Keep replies short: long ones get
  skimmed and assented to.
- **Make it a setting.** "high high high configurability is awesome ... a general rule of configurability for most
  things, ESPEcIALLY if you have to ask or make a decision without my input". And: "dealer's choice, but i like more
  settings :)". A call you make without him gets a named setting with your pick as its default.
- **Tokens are not the constraint** (2026-12-26): "i'm not super concerned about the token cost :) we get 2x usage".
  "milestone 1 is good. i wouldn't put a cap on it." The build stops at the end of milestone 1.
- **The library is yours to edit, as you**: "feel free to apply any patches as you see fit, simply record it as you
  for provenance". His personal library (`gvp-docs`) he asks for one item at a time.
- **A decision's rationale says only what was chosen**; discarded ideas go under `considered`. Quote him exactly; never
  paraphrase his reasons; mark what is yours as yours.
- No time estimates from habit: give measured progress and, if he asks when, a rate-based projection labelled as one.

## 6. What it has cost so far, and the pace

| Phase | Planned | Spent (build agents) | Wall clock |
|---|---|---|---|
| M1-P0 | 56M tokens | about 82M | 09:35 → 14:50, then idle until 16:23 (the relay fault) |
| M1-P1 | 120M | about 220M | 17:48 → 05:49 |
| M1-P2 | 119M | in progress | started 05:53 on 2026-12-27 |

Phases run at about 1.8 times their estimates. Milestone 1 was estimated at 723M in all; expect well over that.

## 7. Where things are

`docs/v0/PLAN.md` (order, chunks, stop points) · `docs/v0/ARCHITECTURE.md` · `docs/v0/TESTING.md` · `docs/v0/SETTINGS.md`
· `docs/v0/threshold.d.ts` (the contract) · `.ai/agents/{pm,phase-manager,worker}.md` · `.ai/implementer-brief.md` ·
`.ai/residue.md` (section C: every decision the PM or a manager made) · `.ai/reports/` (one report per closed phase) ·
`.ai/PAUSE-AND-MOVE.md` · `.gvp/` (the library; `.ai/library-digest.md` is a reading aid that predates D98–D108).
