# Pausing the build, and moving it to another machine

Written 2026-12-26 by Claude (the top session) at the owner's request. Parts marked *unverified* were not tried.

## Pause cleanly

1. `touch ~/.cache/threshold-build/PAUSE`
2. Wait. Each phase manager checks the file before it starts a new chunk; workers already running finish and are
   merged and filed first. Then the manager returns `paused`, the PM writes the ledger and `.ai/STATE.md`, commits, and
   returns `paused` to the top session. Expect up to one chunk's worth of work before that happens.
3. The top session pushes `build/v0` and says so. **Then it is safe to kill the session.**

A manager started before this file existed in its brief (anything launched before the merge that added PLAN stop 10)
does not look for the flag: it stops at its phase's end instead.

## If the session dies without a pause (crash, lid closed, no network)

Nothing in the repository is lost: every merged chunk is a commit on `build/v0`, and the state of the phase is in
`.ai/progress/`. What is lost is the work of chunks in flight — whatever a worker had not yet committed in its worktree
under `~/.cache/threshold-build/wt/`. A relaunched PM continues from `.ai/progress/M1.md`, and its phase manager treats a
half-done chunk as the briefs say (what is committed in the worktree is the work so far).

*Unverified:* how the agents behave through a long network outage. Expected: API calls fail after retries, each agent
ends with an error, and the level above treats it as "nothing usable came back" (a successor, counted as a handover —
three in one phase stop the build). So a long outage most likely ends in a stopped build, not a damaged one.

## Resume on this machine

`rm ~/.cache/threshold-build/PAUSE`, then in a session at the repository root launch the PM with the prompt in
`.ai/STATE.md` ("Known-broken / in flight"). A new session works as well as the old one: the state is in files.

## Move to another machine

Pause first. Then the other machine needs:

- **The repository at the same absolute path**, `/home/guy/code/git/github.com/shitchell/threshold`, on branch `build/v0`
  (`git clone`, `git switch build/v0`; everything the build needs is committed). The briefs name this path, and
  `/home/guy/code/git/github.com/shitchell/ai-infra` for the doctrine files.
- **The tools the build calls**: node 22 and pnpm 11; `cairn` 5.1; the `git` wrapper with its identity classes and
  Claude's signing key; `pyenv` with the `claude_logs` package (the PM's spend command); the personal library at
  `~/.gvp/library` (the project pins it by commit, so cairn can also fetch it).
- **Claude Code, logged in**, started with the same permission mode as here.
- *Optional — this conversation.* Its transcript is
  `~/.claude/projects/-home-guy-code-git-github-com-shitchell-threshold/1a8fe990-5f0d-4e3e-9d5d-193ec3c7f37b.jsonl`
  plus the folder of the same name beside it (subagent transcripts; the PM's spend figures are computed from them, so
  without it spend restarts from zero) and the `memory/` folder. *Unverified:* that `claude --resume
  1a8fe990-5f0d-4e3e-9d5d-193ec3c7f37b` picks it up on a different machine; a fresh session that reads `.ai/STATE.md`
  needs none of it.

Nothing under `~/.cache/threshold-build/` needs copying after a clean pause: the worktrees are gone by then.
