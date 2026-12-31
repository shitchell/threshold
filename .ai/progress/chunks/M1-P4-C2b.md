## RESULT M1-P4-C2b · implementer
status: done
branch chunk/M1-P4-C2 @ e1a9ea8 (the work; this file is the commit after it) · tree clean: yes
gate chunk: gate chunk M1-P4-C2: pass · 0 of 5 failed · 0 skipped · load 2.8 (exit 0)
checks: 4 of 4 hold — (a) to (d) of the `left:` line of M1-P4-C2 · failing: none. The four of M1-P4-C2 hold as they did (C3: 67 files; C5: 8 of 8 lines)
left: the scenario file through the server is not written, and cannot be in M1-P4: no verb of M1 has a slot that holds both a traveler and another thing. It is the PM's to the first chunk whose verb takes both (M1-26 or M1-30). Two things wait for it, which no test holds today: a bare word that names both typed through `threshold do`, and that `can` and `cannot` of a scenario file judge by the list's `wordNamingBoth` — that is built (`modules/text/scenario/play.ts`, `held.ts`) and was never seen red
deviations: `%<word>` names a thing by each way a bare word names one outright — its id first, then its name, then its letter — and not by its id alone, as the PM's line has it; the form a refusal prints is `%<id>`, the first of them. `@<word>` names a traveler by their name alone. Neither names by a start
deviations: a marked word is tried by its mark first and falls to the bare ways where its mark names nothing, so an option whose own words begin with a mark (an answer card that reads `@home`) is still named by its words
deviations: a traveler in a slot is never printed by the id of their thing: `handles` gives `@<name>` where it gives ids (the list, the candidates of an `ambiguous` word), and the nearest word of an `unknown` refusal is their name. Not on the `left:` line: the matcher printed `\u001fada` in both places for a slot that holds a traveler, so it is closed here, test first
deviations: the wire's `commands` message has a required field, `wordNamingBoth`, and one without it is no commands message. Tests that existed moved with it: the sample of `wire.test.ts`; the sample and the test "every kind of refusal is one the grammar can give" of `commands.test.ts`; a stage's list in `surfaces.test.ts`; the defaults in `config.test.ts`
deviations: `match` takes the value as a third argument and, given none, takes the setting's declared default (`modules/shared/commands/settings.ts`): its callers with no list, which are tests, give none
deviations: `matched` of `modules/text/send.ts` is exported and takes the list as it was sent, so that a test of a pure function holds that the text client passes the value on
residue: setting added (brief rule 11): `wordNamingBoth` — `refused` (the default), `thing`, `traveler` — declared in `modules/shared/commands/settings.ts`, merged in `modules/server/config.ts`, read at the Room's node (`wordNamingBoth(room)`, `modules/server/rooms/index.ts`) and sent as `wordNamingBoth` on every `commands` message. For M1-35 and M1-37
residue: the thing's mark is `%` and not `#` (the PM's rule: a mark already taken gives way to the nearest free one). In a scenario file a `#` that starts a line or follows a space starts a note (`modules/text/scenario/parse.ts:91`): `ada> take #lamp` is read as `ada> take`, which is why `threshold record` writes `\#`; and an unquoted `#lamp` is a note to the shell. Nearest free, along the keyboard's row from `#`: `@` is the traveler's, `$` is expanded by the shell inside the double quotes that `do "<command>"` is typed in, `!` ends the name of a scenario step, and `%` is taken by none of the text client, a scenario file and the shell. `@` stays: a scenario file reads it only at the start of a line, where no step's command stands. The choice of `%` among the free ones is mine
residue: in a slot that lists only how many there are, a bare word is sent as it was typed and the server takes it for an id, so the setting is not asked there — the client cannot know the word names both; a mark is honoured (`@ada` is sent as the id of ada's thing). Shows only when a slot over the count holds both. Read at the matcher, not run through the server
residue: two travelers whose names differ only in case can both be here (a name is taken only where it is the same to the letter, `modules/server/sessions.ts:53`), and `@ada` names both: the reply is `ambiguous`, as it is for the bare word. Not built
residue: two places outside the matcher would print the id of a traveler's thing once a slot holds one, and neither is changed: Tab in `threshold play` completes to `option.id` (`modules/text/complete.ts:18`), and the words of `own` print `option.id` (`modules/shared/words/command/own.ts`). No slot of M1 holds a traveler. Read, not run
residue: ARCH's lines on the grammar (`docs/v0/ARCHITECTURE.md` 462 to 465) know neither the marks nor the refusal `both`, and `threshold help` names neither: under `thing` or `traveler` no reply ever teaches a mark. Neither document is mine to change
residue: `Config` gives `string` for every setting that is a text, so the one reader casts to the three values (`as Both`, `modules/server/rooms/index.ts`); `configure` refuses any other value before a server starts
outside: the dispatch line names `modules/shared/commands/`. Beside it: `modules/shared/words/command/both.ts` (the words, as (c) says); `modules/shared/wire/messages/commands.ts` and `wire.test.ts` (the field); `modules/server/config.ts` and `config.test.ts` (the setting, merged where the others are); `modules/server/rooms/index.ts`, `modules/server/surfaces/project.ts` and `surfaces.test.ts` (the three places a command list is made); `modules/text/send.ts`, `send.test.ts`, `scenario/play.ts` and `scenario/held.ts` (the three callers of `match` in the text client); `tests/acceptance/M1-P4-C2.list`
exception proposed: none

## EVIDENCE

All of it on the committed tree, e1a9ea8, `git status --porcelain` printing nothing.

**The lines (a) to (d)** are in `tests/acceptance/M1-P4-C2.list` with their test ids. `gate test modules/shared/commands/both.test.ts modules/text/send.test.ts modules/server/config.test.ts modules/shared/words/words.test.ts modules/server/surfaces/surfaces.test.ts; echo $?` → `0 red of 51 run · 2.4 s`, `exit 0`.

- (a) the setting, its three values, the default: `config.test.ts` > "hold wordNamingBoth: …"; through the text client, `printf 'set wordNamingBoth=neither\nada> look\n  can enter trivia\n' | threshold run -` → `FAIL -:1      it sets wordNamingBoth to "neither", and it can only be: refused, thing, traveler.`, exit 1; the same file with `thing` → `ok   -    1 steps · 1 asserts`, exit 0.
- (b) sent with the command list: `surfaces.test.ts` > "every command list says how a word that names both …" (a real server, three values; a primary, a companion, a stage, and `threshold look --json`); on a server started with `threshold up`, `threshold look --as ada --json | grep -o '"wordNamingBoth":"[a-z]*"'` → `"wordNamingBoth":"refused"`; `send.test.ts` > "takes a word that names both … as that list says".
- (c) the refusal `both` and its words: `both.test.ts`, its first five tests; `words.test.ts` > "every registered piece has words". The words, for `poke ada`: `"ada" is a traveler and a thing here — type @ada for the traveler, %ada for the thing.`
- (d) the marks: `both.test.ts` > "a mark in front of a word" (seven tests) and "a traveler in a slot, as they are printed" (two); `send.test.ts` > "sends a marked word that names none of the targets listed …".

**`gate chunk M1-P4-C2`**
```
C1 types  pass  346 files · 0 errors · 57.1 s
C2 unit  pass  1462 run (baseline 1420) · 0 failed · 1 skipped · 488.1 s
C3 scenarios  pass  67 files · 0 failed · 0 skipped · 325.1 s
C4 load  pass  7 of 7 accepted · 8 of 8 fixtures refused as expected · 16.0 s
C5 proof  pass  8 of 8 lines of M1-P4-C2.list have a passing test · 0.0 s
gate chunk M1-P4-C2: pass · 0 of 5 failed · 0 skipped · load 2.8
exit 0
```

**Red first.**
- `both.test.ts`, when written, on the tree as cut (040b5a1): `14 red of 16 run`. Among them: "is refused where nothing says otherwise …" · `expected { Object (act) } to deeply equal { refusal: { kind: 'both', …(3) } }` (the thing was meant); "types the traveler of that name with @ …" · `expected { refusal: { kind: 'unknown', …(3) } } to deeply equal { act: { name: 'poke', …(1) } }`; "is shown by their mark and name …" · `expected 'poke <\u001fada|statue-1>' to be 'poke <@ada|statue-1>'`; "is the nearest word by their name …" · `expected 'No target "xada" here — did you mean …' to contain 'did you mean ada?'`; "is no commands message without it …" · `expected true to be false`.
- `send.test.ts` > "takes a word that names both … as that list says", with `matched` exported and the value not yet passed on: `expected { refusal: { kind: 'both', …(3) } } to deeply equal { Object (act) }`, `1 red of 2 run`.
- `config.test.ts` and `surfaces.test.ts`: not run before the code was written — my mistake in the order. Seen red afterwards in a copy of the committed tree as cut that held only the two test files (`bite --with modules/server/config.test.ts modules/server/surfaces/surfaces.test.ts -- <the same two>`): `4 red of 28 run` — "hold wordNamingBoth: …" · `expected undefined to be 'refused'`; "are their defaults …" · `expected { realmName: 'LAN', …(18) } to deeply equal { realmName: 'LAN', …(19) }`; "every command list says …" · `expected [ undefined, undefined, undefined ] to deeply equal [ 'refused', 'refused', 'refused' ]`; "… a stage is offered nothing" · `expected { type: 'commands', rev: 2, …(1) } to deeply equal { type: 'commands', rev: 2, …(2) }`.
- Three tests passed when they were written, for they hold what stays: "a word that names one of the two alone is taken as it was …", "names nothing of the other sort …" (both of `both.test.ts`) and "sends a marked word that names none of the targets listed …" (`send.test.ts`, written after the matcher took marks). Each was seen red under a break of the matcher, in a copy (`bite --breaks <three breaks> -- both.test.ts send.test.ts`): `%` naming a traveler too → `2 red of 18 run`, the second named; `||` for `&&` where both sorts are counted → `3 red of 18 run`, the first named; a count-only slot sending the word as typed → `2 red of 18 run`, the third named. `3 breaks · 3 turned something red · 11 tests never red`.

**Not proven**, as the `left:` line says: nothing through the server holds a bare word that names both, and nothing at all holds the value's road to `can` and `cannot`.

## FRICTION M1-P4-C2b
used: run×4 (2 refused) · check×2 · down×1 · help×1 · look×1 · serve×1 · up×1 · usage×1 · median 1.5 lines
raw: 1
- [wait] 3 calls · tool: gate · did: `gate wait <report>` answered `still running` twice (168 s, 347 s) before the gate had ended · wanted: `gate wait --until-done <report>`, one answer inside the 25-minute bound
- [docs] 1 call · tool: bite · did: wrote `--with` once for each file and got the whole usage line, exit 2; both paths after one `--with` ran · wanted: the refusal to name the argument it could not read
- [docs] 1 call · tool: check · did: `threshold check hub --set wordNamingBoth=thing` answered `no setting "wordNamingBoth" · did you mean refusedGameStopsBoot?`, for `check --set` takes the loader's settings alone; a scenario header `set` took it · wanted: the refusal to say that `check` takes only the settings a Game is loaded by, and that `run` takes them all
- [see] 2 calls · tool: bite · did: to read the words of the refusal `both` as they print, ran a throwaway test with vitest by hand (it printed nothing), then the same file through `bite --with <file>=<path> -- <path>`, whose red line gave them · wanted: nothing more than the second; a line of TESTING that says a throwaway test is run so
- [assert] 0 calls · tool: none · did: proved a word that names both at the matcher, with lists written by hand, for no Game of M1 has a verb that takes a traveler or a thing · wanted: a fixture Game with such a verb, once M1-26 lets an action take a target
