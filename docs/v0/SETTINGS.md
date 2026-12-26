# Threshold v0 — settings

Written 2026-12-26 by Claude (a design agent of the top session), while the build of milestone 1 was running. The owner
asked for it that day, in these words, and has seen none of what follows:

> awesome :) i'd say as a general rule, esp while i'm trying to figure out how i feel, high high high configurability is
> awesome. i also generally love configurataion systems like VScodes where you have a small expression language and can
> configure settings to be true only when certain conditions are met. i'd look at impleenting that, have that settings
> config have access to some global variables to be able to easily manipulate various things (like a setting which pins
> player health to 100 by way of exposing realistic objects/variables), and then a general rule of configurability for
> most things, ESPEcIALLY if you have to ask or make a decision without my input :)

Every choice below that is not a library element or a quotation is Claude's. The `.gvp/` library is canonical
(`project:R8`). `docs/v0/ARCHITECTURE.md` ("ARCH") owns what is built; this document is ARCH section 4's settings written
out, and its decisions are ARCH N18–N27. **For settings, this document is the reading to take**: where an ARCH
section written before it says otherwise about the registry, the layers, conditions, holds, a Game's own settings or
the `settings` commands, this document is right and the disagreement goes on a `residue:` line
(`.ai/implementer-brief.md` rule 3). `docs/v0/PLAN.md` builds it as phase **M1-P6** (chunks M1-35 to M1-43).

- **Words.** A **setting** is a named value that changes what the server does. An **entry** is one value given to a
  setting in one place, with or without a condition. A **layer** is a place entries live. A **condition** is the text
  after `when`. A **variable** is something a condition may read. A **hold** is a setting that keeps an exposed value
  where the Realm's owner put it. The **owner key** is what makes a client the Realm's owner.
- **Examples** show the binding shape of a file, a command and its output; exact wording comes from `shared/words`
  (ARCH 6.1). Sizes are tokens of written code without tests.

## 1. What it is, in ten lines

**One registry of named settings, each decided by the nearest layer that says something, each entry optionally
conditional, all of it decided on the server and explained on request.**

1. Every setting is declared once: a name, a type, a default, one line of meaning, where it may be set, and what a
   condition on it may read (section 2).
2. Its value is the nearest layer's: one Room, one Game, the Realm, the server's file, the built-in default (section 3).
3. Any entry may carry a condition — `when surface.kind == 'text'` — and counts only while the condition holds.
4. Conditions are a small language in the style of VS Code's `when` clauses. It compares and joins comparisons; it does
   not compute, cannot change anything, and always ends (section 4).
5. A condition reads variables from a catalog of realistic objects: `server`, `realm`, `game`, `room`, `traveler`,
   `surface`, `time`. Each is declared with a type and one line (section 5).
6. Only the server decides. A client asks and is told the value, the entry that won, and why the others lost (section 6).
7. A hold acts on an exposed value: `pin.traveler.health` set to `100` keeps it there; `floor.` and `cap.` bound it.
   The dispatcher does it with an ordinary effect inside the batch, so rules stay pure (section 7).
8. A Game names the values of its own that may be tuned, and the Realm's owner changes them without editing the Game
   (section 8). This adds one optional key to the contract.
9. All of it is worked through the text client: `threshold settings`, with `explain`, `set`, `unset` and `variables`
   (section 9).
10. Every default that Claude chose without the owner is now a setting, or has a written reason why it is not
    (section 10). What v0 leaves out, and the seam for each, is section 11.

## 2. The registry

**Every setting is declared once, as one file, and nothing reads a setting any other way. A name the registry does not
know is refused when it is loaded, with the nearest valid name.** (`me:code-common:CP5`, `me:code-common:CP9`,
`project:P2`, ARCH item 6, N18)

**Where.** `modules/server/settings/declared/<name>.ts`, one file per setting, found by file like every other registry
(PLAN section 2, rule 5). A family whose members are not known in advance — `conditions.<id>`, `pin.<variable>`, a
Game's `<game>:<name>` — is one file that says how its members are made.

**What a declaration says.**

| Field | Says | Example |
|---|---|---|
| `name` | the one name: in the file, in every command, in every printed line | `textAllowance` |
| `type` | one of the types below, with its `range` or its `options` where it has them | `duration`, `0s` to `10min` |
| `default` | the value when no layer says anything | `10s` |
| `meaning` | one line, printed by `settings` and `settings explain` | how late a step or turn clock starts for a traveler on a text surface |
| `at` | the layers it may be set at (section 3) | `server`, `realm`, `game`, `room` |
| `when` | whether an entry may carry a condition, and which objects that condition may read beside `server`, `realm` and `time`: exactly the ones that exist where the code reads the setting. `false` means never conditional | `game`, `room`, `traveler`, `surface` |
| `takesEffect` | when a new value is felt: `now`, `next-use` (the meaning line says of what), `next-room`, or `restart` | `next-use`: the next clock that starts |
| `by`, `source` | who chose the default — `owner`, `claude`, or `game` for a Game's own — and where that is recorded | `claude`, `ARCH N5` |
| `tell` | where a traveler is shown that it differs from its default: `door`, `status`, both, or nowhere | holds: both |
| `env` | an environment variable that sets it at launch, where ARCH already names one | `THRESH_WIRE` |

**Types.** `flag` (true or false) · `count` (a whole number, zero or more) · `number` · `duration`, `mass`, `volume`,
`length` (written with their unit — `20s`, `25kg`, `40L`, `1.8m` — and read by `shared/units`, ARCH 4.12) · `text` ·
one of a list of words · the id of an installed Game, item or condition. A family member has the type its family
gives it.

**How code reads one.** A declaration file default-exports a typed handle, and `read(handle, where)` is the only way to
a value: `where` is the Room, the traveler and the surface the reader has in hand. So a reader cannot name an
undeclared setting, cannot get a value of another type, and cannot forget the context a condition needs: all three
are compile errors (`project:P2`). No module holds a default of its own.

**Names that do not resolve** (ARCH item 6's rule, applied to settings):

| What does not resolve | Result |
|---|---|
| A setting's name in the framework's own list (`textAlowance`); a value of the wrong type or outside its range; a layer the setting may not be set at | **Refused**, naming the place, the reason and the nearest valid name. In the server's file: the server does not start. In a command: nothing changes and the exit code is 1. |
| A value that names something not installed, where the setting changes a rule (`hub: 'hubb'`) | **Refused**, the same way. |
| A setting in a Game's namespace whose Game is not installed (`pente:boardSize`); an id inside a condition that nothing installed defines (`game.id == 'trivai'`) | **Warned** (`condition-never` or `setting-inert`): the entry is kept and can never apply here. |
| A value that names something not installed, where the setting only changes how things are shown (none in M1's list; the browser's will) | **Falls back** to the default and warns. |

The setting `badSettings` (default `refuse`) may be set to `skip`: then a refused entry of the server's file is skipped,
recorded as a diagnostic that every client can read (ARCH 4.11), and the server starts. `threshold settings check
[file]` runs the whole check with no server.

**How a chunk declares a setting.** Rule 11 of `.ai/implementer-brief.md` ("make it a setting") lands here. From chunk
M1-35 on, a worker who meets a value that someone running a Realm could want different adds one file under
`declared/` with every field above, reads it through its handle, and names it on a `residue:` line. Before M1-35 the
registry does not exist: a worker declares the setting where the settings of `threshold.config.ts` are declared then,
and M1-35 moves it, name and default unchanged.

**The list as designed.** `threshold settings --all` prints the list in force and is the authority once it exists;
this table is the list on 2026-12-26. The first eleven rows are ARCH section 4's table. A name an earlier chunk
already gave to the same thing is kept (M1-37).

| Setting | Type · default | Set at | Condition may read | Meaning |
|---|---|---|---|---|
| `textAllowance` | duration · `10s` | server, realm, game, room | game, room, traveler, surface | how late a step or turn clock starts for a traveler on a text surface |
| `textLease` | duration · `120s` | server, realm | traveler, surface | how long a one-shot text session keeps its seat after its last command |
| `hub` | Game id · the only unlisted Game | server, realm | traveler, surface | the Game a traveler lands in |
| `grace` | duration · `30s` | server, realm, game, room | game, room, traveler, surface | how long a disconnected surface keeps its place before the spine's away rule applies |
| `followOnBudget` | count · `1000` | server, realm, game, room | game, room | follow-on batches allowed in one unit |
| `mintPerTravelerPerDay` | count · `100` (0 = no cap) | server, realm, game | game, traveler | real items one traveler may take from one Game's declared stock in a day |
| `inventoryCapacity` | volume · `40L` | server, realm | traveler | the size of every traveler's inventory; a smaller value never ejects what is carried |
| `conditions.<id>` | `on` or `off` · `off` | server, realm, game | game, traveler | Realm policy for a carried condition: `on` makes it act unless the Game refuses (`v0:D41`) |
| `wire` | `json` · `json` | server | never | the wire's encoding (`THRESH_WIRE`) |
| `requireWrittenCore` | flag · false | server | never | refuse a Game that leaves a core answer to its spine |
| `refusedGameStopsBoot` | flag · false | server | never | a refused Game stops the server from starting |
| `itemCosts` | `real` or `free` · `real` | server, realm, game, room | game, room, traveler | whether using an item spends it; `free` waives every verb's cost, as a Game's own `free` does |
| `doorWarning` | `confirm`, `enter` or `refuse` · `confirm` | server, realm, game | game, traveler | what a door does when entering would set off a trigger: ask for `confirm`, let the traveler in, or keep them out |
| `publicView` | `auto`, `on` or `off` · `auto` | server, realm, surface | never | whether a traveler's own surface shows the public view (`auto`: when the Room has no stage; a text client always gets it) |
| `units` | `metric` or `imperial` · `metric` | server, realm, surface | never | the units a viewer is shown (`v0:D48`; the owner's default) |
| `displayDecimals` | count 0–3 · `0` | server, realm, surface | never | decimals kept when an amount translated to a Game's own scale is shown (health as hearts); a value above zero never shows as zero. A quantity with a unit — a length, a mass, a volume, a duration — is formatted by `shared/units` and is not touched: `1.8 m` stays `1.8 m` |
| `showRefusedCommands` | flag · false | server, realm, surface | never | list the commands that would be refused, each with its reason (what `look --all` prints) |
| `commandOptionsShown` | count · `8` | server, realm, surface | never | a command's options are listed up to this many and counted beyond |
| `strictNames` | flag · false | server | never | a name that only changes presentation and resolves to nothing refuses the Game, where it would warn |
| `sealSteps` | flag · true | server, realm, game, room | game, room | `ask` and `poll` steps hide what they change about a traveler from everyone else until the step ends |
| `rematch` | flag · true | server, realm, game | game | a resolved Room offers a rematch |
| `lobbyStartBy` | `anyone` or `first` · `anyone` | server, realm, game, room | game, room | who may say `start` in a lobby: anyone in it, or only the first traveler in |
| `lobbyAutoStart` | `maximum`, `minimum` or `never` · `maximum` | server, realm, game, room | game, room | when a lobby starts by itself |
| `healthMode` | `by-room`, `real` or `borrowed` · `by-room` | server, realm, game | game | the health a Game uses when it does not say: `by-room` is real if its Room is kept forever, else borrowed |
| `dryRunTargetLimit` | count · `12` | server | never | above this many targets, one dry run with the first target stands for all |
| `backlogSize` | count · `200` | server | never | events kept for a session between its commands |
| `effectLogUnits` | count · `500` | server | never | units of each Room's effect log that the dev channel keeps |
| `joinCodeLength` | count · `4` | server | never | letters in a Room's join code |
| `strictRules` | flag · false | server | never | every rule runs twice and a difference is a diagnostic (`THRESH_STRICT`) |
| `store` | `memory` · `memory` | server | never | where committed units are kept; M2 adds the stores of ARCH 4.10 |
| `timeZone` | text · the machine's | server | never | the zone `time.*` is read in |
| `whoSetsRealm` | `key`, `anyone` or `file` · `key` | server | never | who may change the Realm's settings while the server runs (section 3) |
| `ownerCommandsFrom` | `any` or `primary` · `any` | server | never | which connection may send a keyed settings command: any connection that presents the key, or only a session's primary surface (section 3) |
| `badSettings` | `refuse` or `skip` · `refuse` | server | never | a wrong entry in the server's file stops the server, or is skipped with a diagnostic |
| `holdsReach` | `all` or `shared` · `all` | server, realm | never | what a hold may act on: every exposed value, or only values the Realm shares, never a Game's own (section 7) |
| `gamePaths` | flag · true | server | never | the Realm's owner may set any written value of a Game by its path, not only the ones the Game named (section 8) |
| `conditionMaxLength` | count · `500` | server | never | the longest condition accepted, in characters |
| `holdChainBudget` | count · `8` | server, realm | never | hold actions the server raises for one traveler, one after another, before it stops and files `hold-loop` (section 7, step 7) |
| `pin.<variable>`, `floor.<variable>`, `cap.<variable>` | the variable's · not held | server, realm, game, room | game, room, traveler, surface | hold an exposed value at, at or above, or at or below a value (section 7) |
| `<game>:<name>`, `<game>:@<path>` | what the Game wrote there | server, realm, game, room | game | a value of that Game's own (section 8) |

## 3. Layers and precedence

**A value is decided by walking outward from where it is read — the Room, its Game, the Realm, the server's file, the
default — and stopping at the first layer that has an entry that counts. A condition decides only whether its own
entry counts; it never lifts an entry above a nearer layer.** (ARCH N12, `v0:D34`, `v0:P13`, N19)

This is ARCH N12 built out. The Realm, each Game (a Place of type `game`) and each Room are nodes with a shared-state
bag; a node's entries live in its bag under the key `settings`, and a Room reads up the tree. The server's file is the
root above the Realm, and the declarations are below everything.

| Layer | Its entries live in | Written by | Lasts |
|---|---|---|---|
| `surface` | the surface's own values: the profile, sent in `hello` and by the `setting` message | the traveler, for their own surface (`for me`) — only for a setting whose `at` lists `surface` | the profile |
| `room` | the Room node's bag | the Realm's owner (`for room <code>`) | until the Room ends |
| `game` | the Game's Place node's bag | the Realm's owner (`for game <id>`) | M1: until the server stops. From M2 it is stored (ARCH 4.10) |
| `realm` | the Realm node's bag | the Realm's owner (the default scope of `settings set`) | as `game` |
| `server` | the block `settings` of `threshold.config.ts`; then each `--set name=value` of `threshold serve` and `up`, each `env` name, and a scenario's `set` header, as later entries of the same layer | whoever starts the server | read at each start, and again by `settings reload` |
| `default` | the declaration | the code | — |

**The rule, in four steps.**

1. Start at the innermost layer that the setting's `at` lists and that the reader stands in. A read for a traveler in a
   Room starts at `surface` or `room`; a read at boot starts at `server`.
2. In one layer a setting has a list of entries, oldest first. **The latest entry that counts wins.** An entry with no
   condition always counts. An entry with a condition counts while the condition is true.
3. If no entry of the layer counts, go one layer out. The default always counts.
4. Setting a value whose condition is the same as an existing entry's in that layer (or with none, where one with none
   exists) replaces that entry and makes it the latest. `unset` removes exactly that entry.

**What follows from it.**

- An unconditional `game` entry beats every `realm` entry, conditional or not. To make an exception for one traveler
  inside one Game, write the condition at the `game` layer.
- The server's file reaches one Game only by condition (`when game.id == 'trivia'`). Such an entry is still a `server`
  entry: any `realm` entry for that setting beats it. One mechanism, not two.
- A Game's file says nothing about the framework's settings in v0. What a Game may say about its own values is
  section 8.
- `surface` is innermost because those settings belong to the viewer (`project:P17`): the Realm's value is the default
  for a surface that says nothing.

**Who may write.** The Realm's owner is whoever presents the **owner key** (N26). The server makes a random key when it
starts; `threshold up` writes it to `owner.key` in its home folder, beside the server's address, readable by that user
only. The text client sends it when the file is there, or `--key`, or `THRESHOLD_OWNER_KEY` names it. So in the home
that started the server, `threshold settings set` simply works, and a second home that holds only the address — a
friend on the LAN, the cold player of TESTING section 4 — can list and explain and cannot set. There is no account
(`project:U1`, `v0:D13`). `whoSetsRealm` changes this: `anyone` lets every traveler set the Realm's layers (a party
among friends); `file` lets nobody, so only the server's file speaks. The dev channel cannot set a setting (TESTING
section 2: it changes nothing but the clock).

**Which connection may send a settings command** (ARCH 4.9, `v0:U1`, N26; Claude's reading. Asked on 2026-12-26 the
owner left it to Claude and asked for a setting — "samesies", after "dealer's choice, but i like more settings :)" —
so the stricter reading is one setting away: under `ownerCommandsFrom: primary` a keyed settings command is accepted
only from a session's primary surface). A client that has the key presents it once, in `hello`; a wrong key is no key. Listing and explaining change
nothing, so any connection may ask. A command that sets or unsets comes from one of two kinds of connection, and the
primary check of ARCH 4.9 stands unchanged for the first:

- **A traveler's own** — `threshold settings set … --as NAME`, or the same words typed in `threshold play`. A write
  to the Realm's, a Game's or a Room's layer is a session's state-changing message, so intake asks of it what it asks
  of every such message: it is actioned only from that session's primary surface, and a companion's or a stage's is
  refused. After that it needs the key (or `whoSetsRealm: anyone`). `for me` changes only that surface's own values,
  the ones its `hello` already carries, and is handled as ARCH 4.9 and chunk M1-18 left it. `traveler.owner` is true
  for a traveler whose connection presented the key: in the home that started the server, that is every `--as NAME`.
- **An owner connection** — `threshold settings …` given without `--as`, and the runner's `owner>` and `owner!`
  lines. Its `hello` carries the key and no session, no name and no role, as a stage's carries none. It has no
  traveler: it enters no Place, takes no seat and is shown no Room, and the server accepts from it only the request
  `settings` and the message `setting`. Its write is the Realm owner's act and no session's, so there is no primary
  to ask for, and the key is its check. Without a valid key such a connection may list and explain, and no more.

So both checks of `v0:U1` hold as written for every session, and what is new is one kind of connection that belongs
to no session. The scenario runner keeps the two kinds apart in both of its modes: only `owner>` and `owner!` lines
present the key, and every `NAME>` and `NAME!` line is sent without it — in a `ws` run too, where the travelers'
processes must not pick up the `owner.key` that `threshold up` wrote in the run's home — so the in-process
transcript and the real-process one agree.

**The file.** Plain data, flat names, a value or an entry or a list of entries:

```ts
// threshold.config.ts
export default {
  settings: {
    textAllowance: '15s',                                             // a bare value: one entry, no condition
    'conditions.poisoned': 'on',                                      // a family member, by its full name
    'pin.traveler.health': { value: 100, when: "game.id == 'trivia-hearts'" },
    'trivia:secondsPerQuestion': [                                    // a list: the latest entry that counts wins
      { value: '30s' },
      { value: '45s', when: "time.weekday in ['fri', 'sat'] && time.hour >= 20" },
    ],
  },
}
```

**A worked example.** `textAllowance` for the traveler `claude`, on a text surface, in trivia's Room `KQXZ`:

| Layer | Entries, oldest first | Counts? |
|---|---|---|
| room `KQXZ` | none | — go out |
| game `trivia` | `20s when room.round >= 4` | round 2: no — go out |
| realm | `25s` · then `30s when traveler.name == 'claude'` | the later one is tried first, and it holds: **`30s`** |
| server | `15s` | not reached |
| default | `10s` | not reached |

In round 4 the `game` entry holds and the answer is `20s`, whatever the Realm says.

## 4. The condition language

**A condition is a comparison, or comparisons joined by `&&`, `||` and `!`, over variables of the catalog and literal
values. It is checked against the catalog when it is loaded, always ends, and can change nothing. The parser lives in
`shared`; only the server evaluates.** (the owner: "a small expression language … true only when certain conditions
are met"; N20)

**Grammar.**

```
condition  = or
or         = and { "||" and }
and        = not { "&&" not }
not        = "!" not | comparison
comparison = operand [ ( "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "not" "in" ) operand ]
operand    = literal | variable | list | "(" condition ")"
list       = "[" [ literal { "," literal } ] "]"
literal    = number | quantity | text | "true" | "false"
number     = [ "-" ] digits [ "." digits ]
quantity   = number unit                    the units shared/units reads: 20s 10min 1h 1d · 25kg · 40L · 1.8m
text       = "'" any characters but ' "'"
variable   = name { "." name }              traveler.health · game.id · traveler.metric.trivia-hearts:lives
name       = letter { letter | digit | "_" | "-" | ":" }
```

**Operators, tightest first.** The grammar above is the authority, and this table follows it: a comparison binds
tighter than `!`, `!` tighter than `&&`, `&&` tighter than `||`. The three rows of comparisons are one level, and a
comparison takes one operator: `a == b == c` is refused.

| Operator | Takes | Gives |
|---|---|---|
| `==` `!=` | two values of one type | a flag. A text literal compared with an id (`game.id == 'trivia'`) is checked against what is installed |
| `<` `<=` `>` `>=` | two numbers, two quantities of one kind, or two texts (dictionary order, so dates written `2026-12-31` compare as dates) | a flag |
| `in` · `not in` | a value and a list of its type — a list literal or a list variable | a flag: `'apple' in traveler.carrying` |
| `!` | a flag | a flag. It negates the whole comparison that follows: `!a == b` reads as `!(a == b)`, so `!traveler.name == 'ada'` is valid and true for everyone but ada. (Were `!` the tighter, that condition would be a type error: `!` of a text.) |
| `&&` | two flags | a flag |
| `\|\|` | two flags | a flag |

**Rules that keep it small and total.**

- The whole condition must be a flag. There is no "truthy": `traveler.health` alone is refused, with the hint
  `traveler.health > 0`. A flag variable may stand alone: `traveler.owner`.
- Every variable always has a value. What its subject lacks reads as `0`, `false`, `''` or an empty list — the
  contract's own rule for a `Thing` — so no condition can fail while it runs.
- A condition may read only the objects its setting's `when` lists. A condition on `traveler.name` for
  `followOnBudget`, which is read once per unit with no traveler in hand, is refused when it is loaded.
- There is no loop, no call and no name a user can define, so evaluation is one walk of a tree no longer than
  `conditionMaxLength` characters. The parser returns a tree or an error for every input; it never throws.
- The printer writes a parsed condition back in one canonical spelling. Two conditions are "the same" (section 3,
  step 4) when they print the same.

**Examples.**

| Condition | True when |
|---|---|
| `surface.kind == 'text'` | the reader is on a text surface |
| `game.id in ['trivia', 'trivia-hearts'] && room.players >= 4` | one of the two quizzes, with four or more playing |
| `traveler.name == 'claude' \|\| traveler.owner` | the traveler called claude, or the Realm's owner |
| `!('poisoned' in traveler.conditions) && traveler.health < 50` | not poisoned and under half health |
| `!traveler.name == 'ada'` | the traveler is anyone but ada: a comparison binds tighter than `!`, so this is `!(traveler.name == 'ada')` |
| `time.weekday in ['fri', 'sat'] && time.hour >= 20` | Friday or Saturday evening, by the server's clock |
| `traveler.carryingMass > 20kg` | carrying more than twenty kilograms |
| `room.step == 'guess' && traveler.metric.trivia:guesses == 0` | in the step `guess`, with no guess left |

**Errors are reported when the entry is loaded or set, as data, and worded by `shared/words`.** Each names the setting,
the entry, the column and the fix:

```
textAllowance, entry 2, column 14: use == to compare.                      surface.kind = 'text'
no variable traveler.helth — did you mean traveler.health?
traveler.health is a number and 'full' is text: they cannot be compared.
traveler.health is a number; a condition needs yes or no — did you mean traveler.health > 0?
followOnBudget is read once per unit, where there is no traveler. Its condition may read: server, realm, game, room, time.
a condition compares; it does not compute.                                  room.players + 1 > 4
no Game 'trivai' is installed, so this is never true here — did you mean 'trivia'?      (a warning: the entry is kept)
```

**Deliberately left out**, each with its seam in section 11: arithmetic and any computed value; calls and functions,
built in or defined; pattern matching (`=~`); a three-way choice (`? :`); reading one setting inside another's
condition; assignment; joining texts.

## 5. The variable catalog

**A condition, and a hold, may refer only to a variable the catalog declares. Each variable is one line — a path, a
type, a sentence, and whether it can be held — in one file per object, found by file, so the text client lists them
and a wrong name is caught when it is loaded.** (the owner: "exposing realistic objects/variables"; `project:V10`, N21)

Files: `modules/server/settings/catalog/<object>.ts`. A declaration also holds the function that reads the value from
the server's state; a test fails when a variable has no sentence. Amounts are on the stored scale (`v0:D37`): health
runs 0 to 100 whatever a Game's ceiling, so `100` is full in every Game.

| Object | Variable | Type | One line | Can be held |
|---|---|---|---|---|
| `server` | `server.name` | text | the server's name from its file | |
| | `server.dev` · `server.store` | flag · `memory` | started with `--dev` · where units are kept | |
| | `server.uptime` · `server.travelers` | duration · count | time since it started · travelers connected | |
| `realm` | `realm.name` | text | the Realm's name | |
| | `realm.travelers` · `realm.rooms` | count · count | travelers present · Rooms live | |
| | `realm.games` | list of Game ids | the Games that loaded | |
| `game` | `game.id` · `game.name` | Game id · text | the Game the reader is in (the hub is a Game) | |
| | `game.spines` | list of words | `rounds`, `turns`, and the world's kind: `'rounds' in game.spines` | |
| | `game.health` | `none`, `real` or `borrowed` | the health this Game uses | |
| | `game.playersMin` · `game.playersMax` · `game.listed` | count · count · flag | its `players` range · whether it has a door | |
| `room` | `room.code` · `room.phase` | text · `lobby`, `playing` or `resolved` | the Room's join code · where it is in its life | |
| | `room.players` · `room.watchers` · `room.textPlayers` | count ×3 | playing · watching · playing on a text surface | |
| | `room.travelers` | list of text | the names of those playing | |
| | `room.round` · `room.step` | count · text | the round as printed (0 before the first) · the running step's id | |
| | `room.age` · `room.keep` · `room.stage` | duration · word · flag | time since it opened · how long it is kept · a stage is connected | |
| `traveler` | `traveler.name` · `traveler.owner` | text · flag | their name · their connection presented the owner key (section 3) | |
| | `traveler.presence` · `traveler.idle` | `playing`, `watching`, `away` or `gone` · duration | their presence · time since their last command | |
| | `traveler.health` | number 0–100 | the health that counts where they stand: the Room's borrowed health in a Game that borrows, their real health otherwise | yes |
| | `traveler.realHealth` | number 0–100 | their one real health, wherever they are | yes |
| | `traveler.height` | length | their height (`v0:D59`) | yes |
| | `traveler.score` | number | their score in this Room | yes |
| | `traveler.metric.<game>:<name>` | the metric's kind | a Game's own metric about them: `traveler.metric.trivia:guesses` | yes |
| | `traveler.conditions` | list of condition ids | the conditions they carry, acting here or not | |
| | `traveler.carrying` | list of item ids | the kinds of item in their inventory | |
| | `traveler.carryingCount` · `traveler.carryingMass` · `traveler.carryingVolume` | count · mass · volume | what they carry, in outline | |
| `surface` | `surface.kind` · `surface.role` | `text`, `browser` or `stage` · `primary`, `companion` or `none` | the surface the read is for | |
| | `surface.units` · `surface.publicView` | `metric` or `imperial` · flag | that surface's own settings | |
| `time` | `time.hour` · `time.minute` | count 0–23 · 0–59 | the server's clock, in `timeZone` | |
| | `time.weekday` | `mon` … `sun` | the day of the week | |
| | `time.day` · `time.month` · `time.date` | count · count · text `2026-12-26` | the date | |

`time` reads the one injectable clock (`v0:D93`), so under `--clock manual` a scenario moves it with `advance`. A
variable that arrives with a later milestone (a browser's layout, a tick) is one more file.

## 6. Evaluation

**The server decides every value, at the moment the value is used, from its own state. What is held over time is
decided again only between units, never inside one. Every decision can say which entry won and why each other entry
did not.** (`v0:P5`, `v0:D52`, `project:V5`, `project:P11`, N22)

**Where.** Parsing is in `modules/shared/settings/when` so that the browser can check a condition as it is typed
(M2). Evaluation is in `modules/server/settings` and nowhere else: a client sends the text of a condition and never a
verdict, and it shows what the server said. A client holds no rule and decides nothing (`v0:P5`).

**When.** Three moments, and no others:

1. **At use.** A setting is read when it matters — the allowance when a clock starts for a traveler, the minting cap
   when a take is judged, the budget when a unit begins — and the read evaluates the entries then, against the state
   at that moment. It is always current and nothing is scheduled. Entries are parsed once, when loaded.
2. **After a unit commits in a Room.** That Room's holds (section 7) and its views are decided again. A unit runs to
   completion with nothing between its batches (`v0:D52`), so a condition is never re-decided in the middle of one.
3. **When something outside any unit moves:** the clock passes a minute while an entry in force reads `time.*`; a
   settings command is accepted; a traveler enters or leaves the Realm. Every Room's holds and views are decided again.

A setting's `takesEffect` says what a new value touches: `now`; `next-use` (a clock already running keeps the allowance
it started with; the next one takes the new value); `next-room` (a Game's own values, section 8); `restart`. The reply
to `settings set` always says which.

**How a value explains itself.** `explain(handle, where)` is the same walk as `read`, kept: for each layer, each entry
tried, whether it counted, and the present value of each variable its condition read. The request `settings` returns
that as data and `shared/words` prints it (ARCH N3); `--json` prints the data.

- **To an agent or the owner:** `threshold settings explain <name> [--as NAME]` (section 9).
- **To a player, without asking:** a setting whose `tell` is `status` marks the line it touches (`health 3/3 · held`);
  one whose `tell` is `door` is listed on the door card under "Changed by the Realm here"; a hold that begins, ends or
  acts prints one event line (section 7).
- **To anyone:** `threshold settings --as NAME` lists what differs from its default for that traveler where they stand.

A problem found while deciding — an entry skipped under `badSettings: skip`, a condition that can never be true here,
a hold whose value is outside the variable's range, holds that set each other off — is a diagnostic (ARCH 4.11) with
a code: `setting-unknown`,
`setting-value`, `setting-layer`, `setting-inert`, `condition-syntax`, `condition-type`, `condition-never`, `hold-range`,
`hold-loop`.

## 7. Holds: pins, and the other settings that act on exposed values

**A hold is a setting whose name is `pin.`, `floor.` or `cap.` followed by a variable the catalog marks as holdable. The
dispatcher keeps the value there with an ordinary `set` effect, added inside the same batch as whatever moved it. The
Game's rules run exactly as written and never see the hold; the hold has the last word on that one value; and the
traveler is always told.** (the owner: "a setting which pins player health to 100 by way of exposing realistic
objects/variables"; `v0:D52`–`D54`, `v0:P6`, N23, N24)

**The three holders.** `pin.<variable>` keeps the value equal to the setting's value. `floor.<variable>` keeps it at or
above; `cap.<variable>` at or below (numbers and lengths only). The owner's example is one command:

```
threshold settings set pin.traveler.health 100
```

`floor.traveler.health 1` is "nobody can die here, and every hit still shows". The value is on the stored scale and is
checked against the variable's range when it is set: `pin.traveler.health 150` is refused.

**How it works inside the effect model.**

1. **Rules are untouched.** A rule is judged against the frozen state and returns its effects, as always. No rule
   reads a setting or a hold; under `THRESH_STRICT=1` a rule gives the same list with and without a hold.
2. **The hold pass.** In a batch's *apply* step (ARCH 4.3, step 3), after the batch's own effects have all applied and
   before it commits, the dispatcher looks at each hold in force for each traveler in the Room. Where the value is
   off its hold — not equal to a pin, under a floor, over a cap — it appends one `set` effect that puts it back,
   marked with its origin (`hold pin.traveler.health`). That effect is applied, recorded in the effect log and
   printed, like any other. It is part of the same all-or-nothing batch (`v0:D52`): a batch that fails gets none.
3. **Triggers then judge the held state.** A trigger fires when a committed batch made its test true (ARCH 4.4). With
   health held at 100 the batch commits at 100, so "health at most 0 raises `eliminate`" does not fire. Nothing is
   special-cased.
4. **When a hold begins to apply** to a traveler — the owner sets it, the traveler enters a Room it covers (entering
   is an action, so its batch gets the pass), or a condition becomes true at one of section 6's moments — and no
   batch is at hand, the server raises a hold action about that traveler, as a clock or a condition's tick raises one
   (`v0:D52`). Its batch is the one `set`.
5. **When a hold stops applying,** nothing is put back: the value stays where the hold left it and moves freely from
   then on. v0 keeps no "value before the hold" (`project:P16`: that would be inventing a truth).
6. **The dry run includes the pass** (ARCH item 9), so the door and the command list tell the truth: with
   `pin.traveler.metric.trivia:guesses 1`, `guess` is still listed after a wrong pick.
7. **Holds that set each other off are stopped by a budget.** A hold's condition may read a held value, its own or
   another hold's, so entries can undo each other: `pin.traveler.health` with the two entries
   `100 when traveler.health < 50` and `10 when traveler.health > 90` would alternate without end, each time as a hold
   action of its own (step 4) — outside `followOnBudget`, which counts inside one unit. Evaluating a condition always
   ends; this would not. So the server counts, for each traveler, the hold actions it raises one after another with no
   other unit committed between them in that Room. At `holdChainBudget` (default `8`) it raises no further one for that
   traveler until another unit commits there, leaves the value where the last one put it, and files the diagnostic
   `hold-loop`, which names the traveler and the entries that alternated. Nothing is undone, because each hold action
   had committed. Inside one batch nothing can loop: which holds are in force is decided between units (section 6), and
   the pass adds at most one `set` per held value.

A hold never changes Room `state`, an item or a condition in v0; those are section 11.

**Why it is done this way and not another.** Putting the value back as a follow-on (`v0:D53`) would come too late: the
trigger would already be queued, and a traveler at 100 health would be eliminated. Refusing each write to a held value
("not applicable") would add a fourth outcome to `v0:D54`'s three and could not express a floor. A silent clamp in the
metric module would be a state change that is not an effect.

**What this departs from, said plainly.** The first sentence of `v0:D53` says that consequences triggered by a batch
"do not join that batch". The hold's `set` is a consequence of the batch and it joins the batch. It keeps D53's
reason and departs from that sentence, as ARCH N14 says of `fx.raise`: the `set` runs no rule, raises nothing, and
writes a value that was checked against the variable's range when the hold was set, so it cannot start a cascade
inside the batch or leave a half-finished state. Every consequence that runs a rule — a trigger, a spine's moment, an
`fx.raise` — still runs after the commit, as D53 says.

**Who may hold what.** A hold is the Realm owner's tool: it is set at the `realm`, `game` or `room` layer with the owner
key, or in the server's file. A Game's file cannot declare one and a traveler cannot set one. The hold's `set` is the
Realm's own write: the dispatcher's ownership check (`v0:D38`) admits a write whose origin is a hold on any metric of
that Realm's travelers, and that gives no Game the right to write another's metric.

**How a hold sits with a Game's own rules — said plainly.**

- **The Game decides what happens; the Realm's owner decides the held value.** Every effect the Game's rules return is
  applied. Then the hold puts that one value back. `project:P8` ("Games are sovereign") stands for the rules: a hold
  cannot change, skip or reorder a rule, and everything the Game does to values that are not held stays done.
- **In v0 a Game cannot refuse a hold.** This is not the choice the owner made for carried conditions: there, in
  `v0:D41`, the Realm may switch a condition on "and the Game may still refuse", and a binding level was left for
  later ("i think 2 for now but i'd leave the door open for 3 later"). A hold takes that binding level now, for one
  reason: it is the Realm owner's own named switch, the owner asked for exactly "a setting which pins player health to
  100", and a pin a Game could refuse would fail in the Games where it is wanted. Other operator settings already bind
  every Game (`mintPerTravelerPerDay`, `textAllowance`). Carried conditions keep D41 unchanged: `conditions.<id>` is
  still a policy that a Game may refuse. **The owner, asked on 2026-12-26: "dealer's choice, but i like more settings :)" — so the default stands and
  `holdsReach` is the switch.** With the default `holdsReach: all` it
  sets aside three things he has said, and each is named here so that none is set aside in silence:
  - `v0:D41`, as above: for the nearest case he decided, the Game keeps the last word.
  - `v0:D38`: he asked that a Game could "register its in-game metric as unwritable outside of its world". A hold on
    `traveler.metric.<game>:<name>`, on a Room's `score` or on borrowed health is a write to such a value from outside
    the Game — the Realm's, and nobody else's (see "Who may hold what").
  - `project:U5`: every Game takes part in what is shared with no work, and that half is kept — a hold works in every
    Game. Its other half is not: personalization includes, in his words, "opting-out of or refusing to handle certain
    things outside of the minimum core", and in v0 a Game has no way to opt out of a hold.
- **The other reading is one setting away.** `holdsReach: shared` limits holds to values the Realm shares — a traveler's
  real health and height, and metrics of scope `realm` or `shared`. A Game's own metric, a Room's `score` and borrowed
  health are then out of reach, and a hold aimed at one is refused when it is set. Under that reading a Game refuses a
  hold by owning the value, which is `v0:D38`'s rule, and that is the opt-out `project:U5` speaks of. The build does not
  wait for his answer: one given before chunk M1-40 is cut costs nothing, and one given later changes the tests of
  M1-40 and M1-42.
- **The seam for a Game that must protect one value** is section 11: the decision "does this hold apply here" is one
  function, as `acts(game, realm, condition)` is for conditions, so a Game's own word is one more link.

**How a traveler is told.** A hold's `tell` is always `door` and `status`; it cannot be switched off.

| Where | What is shown |
|---|---|
| The door card (ARCH 6.5) | a block **Held by the Realm here**, one line per hold that would apply to this traveler in this Game: `health held at full (pin.traveler.health)`. A hold that depends on what has not happened yet prints as `may hold: when room.round >= 3` |
| The status block, on every surface and the stage | the held module's line ends `· held`: `health 3/3 · held` |
| The event stream | the Game's own line, then the hold's: `health 3 → 2`, `health 2 → 3 · held by the Realm`. When a hold begins or ends for a traveler: `The Realm now holds your health at full.` · `The Realm no longer holds your health.` |
| `threshold settings explain pin.traveler.health --as NAME` | the entry, its layer, its condition and the values it read |
| `threshold inspect log <code>` | the hold's `set` as a line of the batch, with its origin |

The same door block lists every other Realm setting whose `tell` includes `door` and that differs here from what the
Game or the declaration says, under **Changed by the Realm here** (a Game's own settings: section 8).

## 8. Settings a Game declares

**A Game names the values of its own that may be tuned by pointing at where each is written in its own definition. The
Realm's owner sets a value; the server applies it as a patch — the contract's own `extend` — when a Room starts, after
the loader has checked the result. Nothing changes inside a Room that is already open, and no existing key of the
contract changes.** (`project:G3`, `v0:D61`, `v0:D70`, N25)

**What the Game writes.** One optional key, `settings`: a name, and `at`, the path of keys down to the value.

```ts
export default game({
  settings: {
    secondsPerQuestion: { at: 'rounds.steps.guess.lasts', meaning: 'how long each question stays open', range: ['5s', '2min'] },
    pointsPerRight:     { at: 'state.pointsPerRight' },
  },
  state: { pointsPerRight: 20 },
  rounds: { steps: { guess: { kind: 'poll', lasts: '20s', on: { right: c => [fx.add(c.who, 'score', c.state.pointsPerRight)] } } } },
})
```

- **The type and the default are what is written at the path.** `'20s'` is a duration with the default `20s`; `20` is a
  number; a yes/no is a flag; any other string is text, or one of `options`. `range` and `options` narrow it.
- **A value a rule needs goes in `state`.** A rule is code and cannot be a setting; it reads `c.state.pointsPerRight`,
  which the contract already types. A path that ends at a rule, or names nothing the Game wrote, refuses the Game as
  `unknown-name`, with the nearest path (ARCH item 6).
- **A variant inherits its base's settings** through `extend`, and is its own Game: `trivia-hearts:secondsPerQuestion`
  is not `trivia:secondsPerQuestion`.

**What the Realm's owner sees and does.** Each becomes a setting named `<game>:<name>`, listed by `threshold settings
<game>:` with its meaning, its default and where it points. It may be set at the `server`, `realm`, `game` and `room`
layers, with a condition that reads `server`, `realm`, `game` and `time` — a Room's definition is one for everybody in
it, so not `traveler` or `surface`. "Forty-five seconds a question on Friday nights" is one entry.

**Any written value, by its path.** With `gamePaths` on (the default), the owner may also set a value the Game did not
name: `<game>:@<path>`, for any number, string or yes/no the Game wrote — `trivia:@players.1`,
`text-adventure:@world.things.troll.health`. `threshold settings <game>:@` lists every such path with its present
value. A named setting is the stable form: a path changes when the Game's author moves things, and then the entry is
refused by name.

**How it is applied.**

1. When a value is set, the server forms one patch from this Game's settings in force, takes `extend(def, patch)`, and
   runs **every step of the loader** on the result (ARCH 4.1). A value the loader refuses — a count of 2.5, a word that
   is not one of an enum's, a path that no longer exists — refuses the `set` with the loader's own reason, and the Game
   stays as it was.
2. The patched definition is used for **each Room that starts afterwards, and at a rematch**. A Room that is open keeps
   the definition it started with: its clocks and its state are not re-shaped under its players. A Room kept forever
   (the hub) takes it at the next start of the server.
3. Its `takesEffect` is `next-room`, and the reply to `settings set` says so.

**How a traveler is told.** The door card's block **Changed by the Realm here**: `secondsPerQuestion 45s (the Game's
own: 20s)`. `threshold check <game>` prints the Game's settings in its table.

**The contract.** `docs/v0/threshold.settings.patch` is the whole change to `docs/v0/threshold.d.ts`: the optional key
`GameDef.settings`, the interface `GameSetting` (`at`, `meaning`, `range`, `options`), and one line of the header. It
was checked on 2026-12-26 against a copy of the contract: the proof Games compile as before (seven folders at 0 errors,
the hub at its one known error, `mistakes` at 29), a Game that uses the key compiles, and a misuse is a type error.
**The patch is applied by chunk M1-41, not with this document,** because a test of the build compares the contract
file with the package's generated types (`modules/threshold/contract.test.ts`): the two must change in one commit.
If the contract has moved near one of its hunks by then and `git apply` refuses, M1-41 makes the same three additions
by hand and reports it.

## 9. The text client

**One subcommand, `threshold settings`, lists, explains, sets and unsets, and lists the variables. It prints what
differs and not the whole list, ends with what can be done next, and its exit code is the verdict** (TESTING 1.3).
In `threshold play` the same words are typed at the prompt, without the program's name. `settings` is therefore a word
no Game action may take (ARCH 4.1, step 5).

| To | Command |
|---|---|
| see what differs from its default | `threshold settings [--as NAME] [<prefix>]` · `--all`: every setting · `--unreviewed`: those whose default Claude chose and no layer has set |
| learn why a value is what it is | `threshold settings explain <name> [--as NAME]` |
| set one | `threshold settings set <name> <value> [when <condition>] [for realm \| game <id> \| room <code> \| me]` |
| take one back | `threshold settings unset <name> [when <condition>] [for …]` · `--all`: every entry of that setting in that layer |
| list the variables | `threshold settings variables [<prefix>]` |
| keep what was set | `threshold settings export` prints the run-time entries as lines for `threshold.config.ts` (in M1 a restart forgets them) |
| re-read the file | `threshold settings reload`: whole or not at all — one wrong entry and the old file stays in force |
| check a file with no server | `threshold settings check [file]` |

`--as NAME` gives the traveler whose place, Room and surface the answer is for; without it the answer is for the Realm,
and an entry whose condition needs a traveler prints as it is written. Everything after `when`, up to `for`, is the
condition; in a shell it is one quoted argument. The default scope is `for realm` when the command carries the owner key
and `for me` when it does not. Exit codes: 0 done, 1 refused (the reason, and the nearest valid word), 2 usage or connection.

```
$ threshold settings
3 of 39 settings differ from their default · realm lan
  textAllowance              30s   realm · when traveler.name == 'claude'             (default 10s)
  pin.traveler.health        100   game trivia-hearts                                 (default: not held)
  trivia:secondsPerQuestion  45s   realm · takes effect in the next Room              (the Game's own: 20s)
next: settings explain <name> · settings set <name> <value> [when …] [for …] · settings --all · settings variables

$ threshold settings explain textAllowance --as claude
textAllowance = 30s for claude · trivia KQXZ · text surface                           (default 10s, Claude's: ARCH N5)
  how late a step or turn clock starts for a traveler on a text surface · duration · felt by the next clock that starts
  won    realm    30s  when traveler.name == 'claude'          traveler.name 'claude'
  lost   realm    25s                                           an entry written later counted
  lost   server   15s                                           a nearer layer decided
  lost   default  10s
next: settings set textAllowance <duration> [when …] [for realm|game <id>|room <code>] · settings unset textAllowance …

$ threshold settings set pin.traveler.health 100 when "game.id == 'trivia-hearts'"
set pin.traveler.health = 100 · realm · when game.id == 'trivia-hearts' · now · kept until the server stops (store memory)
  holds for 2 travelers now: ada, bo
next: settings explain pin.traveler.health · settings unset pin.traveler.health when "game.id == 'trivia-hearts'" · settings export

$ threshold settings set textAlowance 30s ; echo $?
no setting textAlowance — did you mean textAllowance?
1
$ threshold settings set textAllowance 30 ; echo $?
textAllowance is a duration: write 30s, not 30
1

$ threshold settings variables traveler.h
traveler.health   number 0–100   the health that counts where they stand (borrowed in a match, real otherwise) · can be held
traveler.height   length         their height · can be held
next: settings variables <prefix> · settings set pin.<variable> <value>
```

From a home without the owner key, `set` answers `only the Realm's owner can set that: run it where the server was
started, or pass --key` and exits 1; `settings` and `explain` work for everyone.

**In a scenario file** (TESTING section 2's table gains three lines): `owner> settings set …` and `owner! settings set …`
send a settings command on an owner connection, with the owner key (section 3), and require it accepted or refused;
`ada> settings …` and `ada! settings …` send one as the traveler ada, from ada's own surface and with no key, in a
`ws` run as well; `@ ada.settings.<name> = <value>` (also `realm.` and `room.`) reads the value in force as server
truth. The header `set name=value` may end `when <condition>`. `owner` is not a traveler's name in a scenario file.

**On the wire.** A request `settings` (list, explain, variables, export) with its reply as data; the message
`setting` (ARCH section 5) widened to carry a layer, a condition and a removal; and `hello` widened to carry the owner
key, and to come with no session, name or role from an owner connection (section 3). One file each in
`shared/wire/messages`; the protocol version goes up by one, with no compatibility layer (`me:code-common:CR3`).

## 10. The audit: every default that was Claude's choice

**Each default below was chosen by Claude without the owner. Each now either has a setting, named here, or a reason it
is not one. The reasons are of four kinds: it is the owner's own decision or requirement; it is something a rule may
rely on, so changing it changes what every Game means; it guards an invariant; or it is how the build is run and not
what the product does.** (the owner: "a general rule of configurability for most things, ESPEcIALLY if you have to ask
or make a decision without my input")

`threshold settings --unreviewed` prints the same list from the registry: every setting whose `by` is `claude` and that
no layer has set. Setting one in the server's file is how the owner makes it his.

**ARCH section 2 — decisions on open items**

| # | The default Claude chose | Now |
|---|---|---|
| 1 | a declared spine may answer the core six | `requireWrittenCore` |
| 2 | a borrowed-health Game does not borrow ammunition: costs are real unless the Game waives them | `itemCosts`; aimed with a condition such as `game.health == 'borrowed'` |
| 3 | arriving with 0 health: the door warns, the traveler confirms, the trigger fires | `doorWarning`. Not a setting: the loader's refusal of a respawn that leaves real health at zero — it keeps `v0:D46`'s "nobody is left alive at zero", and no M1 Game can reach it |
| 4 | the public view is a setting of each surface | `publicView` |
| 5 | `cards` renamed `placards` | not a setting: a name in the contract |
| 6 | a name that changes a rule refuses the Game; one that changes presentation warns | `strictNames` for the presentation case. Not a setting: the refusal — a Game that cannot run as declared does not load (`v0:D49`) |
| 7 | never round an amount; snap within one part in 10⁹ of a bound; a display never shows above zero as zero | `displayDecimals` for what the display of a translated amount keeps (health as hearts); a quantity with a unit is `shared/units`'s to format and is not touched. Not a setting: the snap — it is the guard behind "zero means zero", on the critical list |
| 8 | `ask` and `poll` steps are sealed | `sealSteps` |
| 9 | a command that would be refused is not listed; above twelve targets one dry run stands for all | `showRefusedCommands`, `dryRunTargetLimit` |
| 10 | the clock allowance for text surfaces; no pause; the `go to` pilot; a named shot | `textAllowance`. The rest has no subject in M1: M4 declares its own |
| 11 | the order of actions inside one tick | not a setting: a rule may rely on it (`v0:D55`). Where a Game wrote `room.judge`, the Realm's owner reaches it as `<game>:@room.judge`; a Game that wrote none keeps the default, and the Realm cannot give it one |
| 12 | a creature confers when its world kind says so | not a setting: it is each world kind's stated behaviour in the contract |
| 13 | `fx.patch` is checked when it is applied | not a setting: it guards against a typo writing state in silence (`project:P2`) |
| 14 | rematch; who starts a lobby and when it starts by itself; two hubs; the minting cap | `rematch`, `lobbyStartBy`, `lobbyAutoStart`, `hub`, `mintPerTravelerPerDay`. Not a setting: "a step is not held open by an item" — the other behaviour is not built (ARCH section 9) |
| 15 | a step's rules have two homes | not a setting: contract semantics |
| 16 | `fx.raise` is kept and counts against the budget | `followOnBudget` |
| 17–20 | deferred items | nothing is in force to set |

**ARCH section 4 — the settings table.** All eleven are in the registry under their names (section 2).

**ARCH section 10 — new decisions**

| # | The default Claude chose | Now |
|---|---|---|
| N1, N2, N7 | the package layout; generated types; `tsx` with no build step | not settings: how the source is built |
| N3, N6, N10 | the server computes views and never parses typed text; `seq`, `done`, `rev`; a role asked for in `hello` and an explicit `takeover` | not settings: the protocol, and `v0:U1`'s invariant |
| N4 | a seat lease of 120s; a backlog of 200 events | `textLease`, `backlogSize` |
| N5 | an allowance of 10s | `textAllowance` |
| N8 | an unbuilt typed piece refuses the Game | not a setting: loading it would run the Game other than as declared (`v0:D83`) |
| N9 | `THRESH_STRICT=1` runs each rule twice | `strictRules` |
| N11, N16 | one store transaction per unit; memory in M1; Drizzle in M2 | `store`. Not a setting: the transaction boundary (`v0:D84`) |
| N12 | a Realm's settings are its node's shared state | this document |
| N13 | a follow-on budget of 1000 | `followOnBudget` |
| N14, N15 | the wording of `v0:D53`; a trigger raises when its test becomes true | not settings: a rule may rely on them |
| N17 | a respawn that leaves real health at zero is refused | not a setting (row 3 above) |

**The rulings (`docs/sketches/round-2/RULINGS.md`)**

| # | The default Claude chose | Now |
|---|---|---|
| R1 | the core six may be answered by a declared piece | `requireWrittenCore` |
| R2 | health is real or borrowed; the default follows the Room's lifetime; nothing is clamped on leaving | `healthMode`. Not a setting: no clamp — a clamp would be a hidden reconcile (`project:P16`, `v0:D56`) |
| R3 | a carried item works wherever its conferral can apply, unasked | not a setting: `project:U5` is the owner's requirement. A Game opts out with `refuse`. Where a Game wrote a refusal, its message is reached, to reword it, as `<game>:@refuse.<word>`; the Realm cannot add a refusal or take one away |
| R4 | only declared data creates real items; the Realm caps what a traveler takes | `mintPerTravelerPerDay` |
| R5 | verbs above the controls; no pause; a clock allowance | `textAllowance`; the rest is M4's |
| R6 | the order spines are built in | not a setting: how the build is run |
| R7 | the stage is a surface of its own; who gets the public view | `publicView` |
| rows 4–15 | rules speak the Game's units; a value per player is a metric; rules add to stock behaviour; `extend`; names and shapes | not settings: the contract |
| gap 6 | every change is an effect, and an effect is printable data | not a setting: the invariant behind `v0:P6` and `v0:D54` (every outcome is reported) |
| gap 8 | a check after the effects apply is a follow-on, declared as data | not a setting: a rule may rely on it (`v0:D53`, `v0:D46`). How many may run in one unit is `followOnBudget` |
| gap 12 | a grant that does not fit waits in the mailbox and is never dropped | not a setting: a capacity on the mailbox would drop or refuse a grant (`v0:D68`) |
| gap 16 | a thing may carry health and may confer | not a setting: the contract. Where a Game wrote a thing's health or what it confers, the value is reached by its path, as `text-adventure:@world.things.troll.health` |
| gap 17 | rules are pure, so a dry run is free, and the door and the command list use it | not a setting: the door and the command list rest on it (`v0:D46`). What the list shows is `showRefusedCommands` and `dryRunTargetLimit`; the purity check is `strictRules` |
| Teams | typed in the contract and built with the first team Game | nothing is in force to set: the loader refuses `teams` in v0 (ARCH section 9) |

**PLAN section 8 — decisions made in the plan**

| The default Claude chose | Now |
|---|---|
| the milestones; the order and size of chunks; which chunk brings which tool; fixtures on the flat hall; trivia before items; how `gate phase` reads its lists; the review, continuation and friction rules; `needs-pm` | not settings: how this build is run. The PM may change one with a line in `.ai/residue.md` section C |
| a piece a later milestone builds is refused unless its absence leaves every rule intact | not a setting (as N8) |
| a third verb `amplify`; three travelers for the party game; the fixture `armoury` | not settings: content. The party game's minimum is its own `players`, reached as `party-prompt:@players.0` |
| later milestones run back to back after the go-ahead; no spend line | not settings: the owner's word decides both |

**Numbers written elsewhere in ARCH and TESTING**

| The default Claude chose | Now |
|---|---|
| a four-letter join code (ARCH 4.2) | `joinCodeLength` |
| options listed up to eight (ARCH 6.2) | `commandOptionsShown` |
| the last 500 units of a Room's effect log (TESTING 2) | `effectLogUnits` |
| line budgets: 15 for `do`, 25 for `inspect room`, 8 for a passing `gate`, 40 for the help card (TESTING 1.3) | not settings: measures for whoever builds the tools, printed and not enforced |
| `players` defaulting to 1–8; each spine's defaults; every number a Game writes | a Game's own values: section 8 |
| the stored scale of 0–100; metric storage | not Claude's: the owner's (`v0:D37`, `v0:D48`). `units` is his setting |

**This document's own defaults** are settings too: `whoSetsRealm`, `badSettings`, `holdsReach`, `gamePaths`,
`conditionMaxLength`, `holdChainBudget`, `timeZone`. What it fixed without a setting — the latest entry wins inside a
layer; a hold's value is not restored when the hold ends; a Game's values change only at the next Room; a comparison
binds tighter than `!`; which connection may send a settings command — are in section 11 with their seams, one row
each.

**The check that keeps it true.** Chunk M1-37 adds a test that fails when product code under `modules/` holds a duration
or a quantity as a literal (`'20s'`, `'40L'`) outside `settings/declared/`, unless the file
`modules/server/settings/not-settings.md` names the place and its reason. The "not a setting" rows above start that
file.

## 11. What v0 leaves out, and the seam for each

**Each piece below is left out on purpose, with the place a later change would go and what would bring it.**
(`project:R6`, `v0:P14`). The top session records these as `deferred` decisions with the rest of ARCH section 9.

| Left out | Seam left | Trigger |
|---|---|---|
| Arithmetic in a condition; a value that is computed (`5s` for each player) | the grammar's `operand`; an entry is `{ value, when }` and could take `{ compute }`; names already lex without spaces round `-`, so a spaced `-` can be added without changing any condition | the first setting the owner wants to follow a number and not a case |
| Functions and calls; pattern matching (`=~`); `? :` | one operator table; a pattern operator must use a matcher that cannot run long | the first condition that cannot be written with `in` |
| A condition that reads another setting | `read` is one function; it would need a cycle check when entries are loaded | two settings the owner wants to move together |
| A Game's own word on a hold, or on a framework setting for itself | "does this hold apply here" is one function, as `acts()` is for conditions (`v0:D41`); a Game-author layer would sit between `server` and `realm` | the first Game whose point a hold defeats, or that needs another default of a framework setting |
| Holds on Room `state`, items, conditions, a creature's health | the catalog marks what can be held; the hold pass is generic over metric writes, and `state` would use `fx.patch` | the first ask |
| Putting back the value a hold displaced | the hold action that begins a hold is one place to remember it | the owner finds "it stays where the hold left it" wrong |
| Another order inside one layer (the first entry wins; the most specific condition wins) | "the latest entry that counts" is one comparison in `read`, and `explain` is the same walk | the owner writes two entries and expects the other one to win |
| A Game's value changed inside a Room that is open | the patch is applied in the one place a Room takes its definition, and `takesEffect` already has the words `now` and `next-use` | the owner wants a tuning felt in the next round of a long Room |
| `!` binding tighter than a comparison | one level of the grammar (`not`); every condition written without `!` before a comparison reads the same either way | the owner reads `!a == b` the other way |
| A settings command accepted only from a session's primary, with no owner connection | "which connection may send one" is one check at intake (section 3) | the owner reads `v0:U1` as covering the Realm owner's own commands |
| Accounts and roles for owning a Realm | the owner key is a capability; an account would hold it (`v0:D13`) | accounts |
| Stored run-time layers | the entries are node state, which M2 persists (ARCH 4.10); in M1 `settings export` writes them out | M2-P1 |
| The browser's settings page | the `settings` request returns data; the parser is in `shared` | M2-P2 |
| A layer per traveler; a second Realm | a condition on `traveler.name` covers the first; entries are keyed by node, and ids are Realm-scoped | a second group of players |
| A history of who set what | every `set` passes one function and is an event | the owner wants to undo a tuning he cannot remember |
| Watching the file for changes | `settings reload` is the one place the layer is replaced | reloading by hand is felt |
| Arrays and objects as values (a new question, a new place) | a variant folder and `extend` already do this, by editing a file | tuning content from the terminal |
| One entry for a Game and all its variants (`*:secondsPerQuestion`) | names are matched in one place | a third variant |

Weighed as the owner prefers it shown — (effort saved later × likelihood) ÷ effort now:

| Flexibility | Cost now | Saved later | Likelihood | Call |
|---|---|---|---|---|
| `floor.` and `cap.` beside `pin.` | about 300 tokens: the pass compares three ways | a second pass and its telling | high: "cannot die, still feels the hits" | built |
| Any written value of a Game by path | about 600: the named form already resolves a path | every Game that declared nothing | high while he finds what he likes | built, behind `gamePaths` |
| `settings export` and `reload` | about 600 | a restart that forgets a tuning, in a milestone with no store | high in M1 | built |
| `--unreviewed`, from `by` on each declaration | about 150 | a hand-kept list of Claude's defaults | high: it is his rule | built |
| Arithmetic and computed values | about 2,500 with unit-aware types and their errors | a grammar level, and no change to written conditions | low: a case can be written as a comparison | not built |
| A Game refusing a hold | about 800 and a second contract key | one link in one function | unknown until a Game minds | not built; `holdsReach` is the switch |
