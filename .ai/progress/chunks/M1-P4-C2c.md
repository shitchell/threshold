## RESULT M1-P4-C2c · implementer
status: done
branch chunk/M1-P4-C2 @ 2f2f2a7 (the work; this file is the commit after it) · tree clean: yes
gate chunk: gate chunk M1-P4-C2: pass · 0 of 5 failed · 0 skipped · load 3.3 (exit 0)
checks: 3 of 3 hold — the lines (e) to (g) of `tests/acceptance/M1-P4-C2.list`: the breaker's first file with the review's second medium, the breaker's second file, the review's first medium · failing: none. The eight lines before hold as they did (C5: 11 of 11 lines). Neither of the breaker's files is changed
left: none. The three lows of review 1 are not touched
deviations: the first file is closed at the server and not at the text client. A word typed with `@` that names none of the targets listed is still sent as the id its mark names (the chunk's test of `send.test.ts` stands as it was). The two places of the server that answer "nothing of that id is there" by repeating what was sent — the refusal `no-such-door` (`modules/server/rooms/index.ts`, `behind`) and the record of a pick that failed (`modules/server/spines/rounds/effects/pick.ts`) — now name it as it is typed: `asTyped`, new in `modules/shared/commands/index.ts`, gives `@B` for the id of the thing the traveler B is, and any other id as it is. So the reply is `There is no card @B to pick.` and `No Game or Room "@nowhere" here — did you mean trivia?`, the wire's reason holds `"word":"@trivia"`, and the log's line of that pick holds `pick B @B` (read by the new test of `cards.test.ts`, not by hand)
deviations: it is printed with its mark, and not by the bare name that `called` gives in the nine effects of M1-P4-C2. By the bare name `guess @B`, typed beside the card B, would read "There is no card B to pick", and `enter @trivia` would read `No Game or Room "trivia" here — did you mean trivia?`. A word typed with `%` is repeated without its mark, as it was (`There is no card E to pick.`)
deviations: `say` given a thing that is in the Room and is no traveler is not applicable, with the reason `not-a-traveler`, as `ask` is; it is told to nobody. Inside a `must` that counts as failed. In the tree as cut it was applied and heard by nobody
deviations: in a hidden command only the refusal `both` now stands in place of "No command". A hidden command's other refusals (a word that could be several, one's own, a word that names no target, a slot left out, words left over) still read "No command": older than this chunk, the breaker's fourth `residue:` line, and not this dispatch's
residue: the contract's line 609 ("to one traveler, or to the whole Room") does not say what a line said to a thing that is no traveler does. I took the reading of `ask` in the same folder (not applicable). The other a builder could defend: applied, and heard by nobody. They differ only in the log and inside a `must`
residue: no check catches the next place that repeats a sent id. `asTyped` stands at the two places that exist; a refusal of M1-26 or M1-30 that repeats what was sent has to use it, and only a file like the breaker's first would show one that does not. The review's own answer — `threshold run` fails a file when a line it printed holds a control character — is a tool change and is not built here
residue: no setting is added (brief rule 11): the three changes are what is printed of a sent id, the PM's default for a word that names both, and the contract's line on `say`
outside: the entry is a line of DECISIONS with no Builds, and the line of M1-P4-C2b names `modules/shared/commands/`. Beside it: `modules/server/rooms/index.ts` and `modules/server/spines/rounds/effects/pick.ts` (the two places that repeat a sent id); `modules/server/dispatch/effects/say.ts` (the place of the review's first medium); `modules/text/send.ts` (the place of the breaker's second file); the tests `modules/server/dispatch/not-here.test.ts` and `modules/server/spines/rounds/cards.test.ts`. Under `tests/`: `tests/acceptance/M1-P4-C2.list`, and new, `tests/fixtures/games/round-said/game.ts` and `tests/scenarios/rounds-said-to-a-card.scn`
exception proposed: none

## EVIDENCE

All of it on the committed tree, 2f2f2a7, `git status --porcelain` printing nothing.

**The lines (e) to (g)**, with their test ids in `tests/acceptance/M1-P4-C2.list`.

- (e) and (g), the two scenario files: `threshold run tests/scenarios/break/M1-P4-C2.a-mark-prints-no-id.scn tests/scenarios/rounds-said-to-a-card.scn; echo $?` → `ok   M1-P4-C2.a-mark-prints-no-id.scn    7 steps · 8 asserts`, `ok   rounds-said-to-a-card.scn    7 steps · 4 asserts`, `2 files · 2 passed · 0 failed · 0 skipped · 12 asserts`, `0`.
- (e), (f), (g), the test files: `gate test tests/break/M1-P4-C2.both-in-a-hidden-command.test.ts modules/server/spines/rounds/cards.test.ts modules/server/dispatch/not-here.test.ts modules/text/send.test.ts; echo $?` → `0 red of 24 run · 2.2 s`, `0`.
- By hand, on a server started with `threshold up --seed 7 --games hub,trivia`, each through `cat -v`: `do --as A "enter @nowhere"` → `No Game or Room "@nowhere" here — did you mean trivia?`; `"door @trivia"` → `No Game or Room "@trivia" here — did you mean trivia?`; `"enter @A"` → `No Game or Room "@A" here …`; `do --as A --json "enter @trivia"` → `"reason":{"kind":"no-such-door","word":"@trivia","nearest":"trivia"}`. The exit codes of these calls I did not read; the `A!` line of the breaker's file holds that the first is refused. Before the change, in a Room of trivia with A and B: `do --as B "guess @B"` → `There is no card ^_B to pick.`, and `inspect log` → `r5~1.2 pick B ^_B         failed   no-such-card · own.wrong`.

**`gate chunk M1-P4-C2`**
```
C1 types  pass  346 files · 0 errors · 57.1 s
C2 unit  pass  1471 run (baseline 1420) · 0 failed · 1 skipped · 482.4 s
C3 scenarios  pass  70 files · 0 failed · 0 skipped · 313.5 s
C4 load  pass  7 of 7 accepted · 8 of 8 fixtures refused as expected · 14.6 s
C5 proof  pass  11 of 11 lines of M1-P4-C2.list have a passing test · 0.0 s
gate chunk M1-P4-C2: pass · 0 of 5 failed · 0 skipped · load 3.3
exit 0
```
C1 printed `346 files` as it did for M1-P4-C2b, with one fixture Game more in the tree: whether C1 reads `tests/fixtures/games/` I did not check. The fixture is loaded by the real loader each time its scenario file is played.

**Red first**, each seen before the place it holds was changed: the breaker's two files on the tree as it was handed over (e56b1c2), the three new ones as each was written.
- The breaker's first file, as it was: `FAIL M1-P4-C2.a-mark-prints-no-id.scn:11      ~ ^[^\x1f]*nowhere[^\x1f]*$   but A was shown: "No Game or Room \"\u001fnowhere\" here — did you mean trivia? · commands: look · door trivia · enter trivia [<watch|confirm>]"`, exit 1. A file stops at its first red line, so I did not see its lines 16 and 19 red there.
- `cards.test.ts` > "a word typed with @, the mark of a traveler, where a card is picked > names no card, …" (new; the place of lines 16 and 19): `expected 'There is no card \u001fB to pick. · c…' to contain 'card @B'`, `1 red of 1 run`.
- The breaker's second file, as it was: `… > is refused by default there too, and the line says how to type each — not that there is no such command · expected 'No command "prod" here — did you mean…' to contain '@ada'`, `1 red of 3 run`.
- `tests/scenarios/rounds-said-to-a-card.scn` (new, with the fixture Game `round-said`: the card A reads `Bee`, and a traveler called Bee sits in the Room): `FAIL rounds-said-to-a-card.scn:15      Bee - psst   but Bee was shown: "since you last looked: psst, to the card A"`, exit 1.
- `not-here.test.ts` > "a line said to a thing that is in the Room and is no traveler > is not applicable, and is for nobody …" (new): `expected { outcome: 'applied', …(3) } to match object { outcome: 'not-applicable', …(2) }`, `1 red of 12 run`.
- One test passed when it was written, for it holds what stays: `not-here.test.ts` > "… > is said to a traveler who is there, and to them alone". Seen red under the third break below.

**Each changed place, put back in a copy of the committed tree** (`bite`, "made in a copy · nothing recorded").
- `rooms/index.ts`, `word: asTyped(to)` → `word: to`, `--by 'threshold run <the breaker's first file>'`: `red: threshold run … · exit 1`, `1 red of 1 run`.
- `pick.ts`, `card: asTyped(String(card ?? ''))` → `card: String(card ?? '')`, the same `--by`: `1 red of 1 run` — so the file is red for the pick with the door mended; `bite` prints the exit code and not the line, which I did not read. Under `--breaks`: the new test of `cards.test.ts` red.
- `say.ts`, `heard.kind !== 'traveler'` → `heard.kind === 'traveler'`, under `--breaks`: `3 red of 22 run` — both tests of the new `describe` of `not-here.test.ts`, and `cards.test.ts` > "a table of `on` … is read by the id of the card, its letter, and then by its kind …", which needs a line said to a traveler. And with the check taken out (`if (heard !== undefined && heard.kind !== 'traveler')` → `if (false)`), `--by 'threshold run tests/scenarios/rounds-said-to-a-card.scn'`: `1 red of 1 run`.
- `send.ts`, ` || unlisted.refusal.kind === 'both'` taken out, under `--breaks`: the third test of the breaker's second file red, `1 red of 22 run`.
- Two lines of these runs are not evidence, and I say so that nobody reads them as such. The `--breaks` run, given the two scenario files beside three test files, printed `0 red of 22 run` for the break of `rooms/index.ts`: the 22 are the tests of the three test files, and the scenario files were not played, so that line says nothing of the place — the `--by` run above does. And a break of `say.ts` I wrote wrongly (`heard.kind === 'card'`, which leaves a card not applicable and a traveler told, as the fix does) gave `0 red of 1 run` for the scenario file: it is no break.

## FRICTION M1-P4-C2c
used: do×11 (8 refused) · run×5 (2 refused) · down×2 · inspect×2 · serve×2 · up×2 · help×1 · median 1 lines
raw: 0
- [see] 2 calls · tool: bite · did: gave `bite --breaks <file> -- <two .scn files and three test files>` and read `0 red of 22 run` for a break that one of the scenario files is red under; the 22 were the tests of the test files alone, so I played each scenario file again with `--by 'threshold run <file>'` · wanted: `--breaks … -- <files>` to play a `.scn` among them as `--with` does, or to refuse it by name
- [see] 4 calls · tool: do · did: piped `threshold do`, `run` and `inspect log` through `cat -v` to see whether a line held the character 0x1f · wanted: the text client printing a control character in a line as its escape (`\u001f`)
- [wait] 3 calls · tool: gate · did: `gate wait <report>` answered `still running` at 163 s and at 336 s before the gate ended · wanted: `gate wait --until-done <report>`, one answer inside the 25-minute bound
- [assert] 1 call · tool: run · did: a scenario file cannot read a line of the log, so that the log names `@B` is held by a test file that plays the text client in process and reads `inspect log --failed` · wanted: a line of a scenario file that reads the log of the sender's Room, such as `log + pick B @B`
