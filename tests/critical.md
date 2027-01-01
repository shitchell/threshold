# The critical list

What must never break (docs/v0/TESTING.md section 3, "What makes a test count"). Each entry gets a positive test, a
negative counterpart — the same situation, where the thing must be refused or must not happen — and one dated `bite`
record in `.ai/bites.md`, which the phase manager makes. No gate reads this file: it is walked by hand once a phase.

Each entry is its own paragraph: its id, then the chunk that brings its tests, then the two test ids. The worker whose
test proves an entry writes the test's id after `positive:` or `negative:`, in the commit that adds the test, and
changes no other paragraph. Until then the id is `—`.

## The seven acceptance outcomes of ARCHITECTURE.md section 11

**outcome 1** · M1-09 · `threshold check` accepts all seven Games and prints six answers and a door card for each. It refuses a `text` Game that leaves `vitality` unwritten and a Game that uses `deck()`, each with its reason.
- positive: modules/text/subcommands/check.test.ts > threshold check, of each of the seven Games by itself > accepts each, and prints its six answers and a door card for it
- negative: modules/text/subcommands/check.test.ts > threshold check, given a text Game that leaves vitality unwritten > refuses it as core-unwritten, naming vitality · modules/text/subcommands/check.test.ts > threshold check, given a Game that uses deck() > names its trigger

**outcome 2** · M1-33 · Two text clients (three for the party game), driven one command at a time, play each of the three Games from the hub's door to a result.
- positive: —
- negative: —

**outcome 3** · M1-33 · The crossover: `take apple` in the adventure, `leave`, enter trivia, `consume apple` during the poll, and `guesses` goes from 1 to 2. Outside the poll the command is not listed; sent anyway it is refused and the apple is kept.
- positive: —
- negative: —

**outcome 4** · M1-33 · The pistol shatters a glass card in trivia and hurts the troll in the adventure, and neither Game names the pistol.
- positive: —
- negative: —

**outcome 5** · M1-22 · A score earned by a right pick reaches the other client only when the step ends.
- positive: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/sealed-score.scn
- negative: modules/server/spines/rounds/stage.test.ts > what a stage is shown of a round > a score that a right pick moved stays as it was on the stage until the step ends, and is there with the reveal

**outcome 6** · M1-18 · A companion's and a stage's attempts to act are rejected.
- positive: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/surfaces-refused.scn
- negative: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/surfaces-takeover.scn

**outcome 7** · M1-03 · The eight proof Games under `docs/sketches/round-2/_proof-v2/` type-check against the package's own types (the hub in a copy that says `placards`; the sketches are not edited), and `mistakes` reports 29.
- positive: modules/threshold/proof.test.ts > proof folders against the package types > card-game has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > paintball has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > party-prompt has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > sidescroller has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > survival has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > text-adventure has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > trivia has 0 errors
- positive: modules/threshold/proof.test.ts > proof folders against the package types > hub has 0 errors in a copy that says placards
- negative: modules/threshold/proof.test.ts > proof folders against the package types > mistakes has exactly 29 errors

## The invariants

**a batch applies whole or not at all** · M1-11
- positive: tests/processes/batch.test.ts > one act is one batch, through real processes and a real socket > ada pokes: the act is applied whole and its effect printed, a line score 0 → 1, exit code 0
- negative: tests/processes/batch.test.ts > one act is one batch, through real processes and a real socket > the batch with the failed effect left nothing behind: look still shows score 1 and the one coin

**a runaway chain undoes its whole unit** · M1-14
- positive: tests/processes/chain.test.ts > follow-ons, triggers and the effects that end and ask, through real processes and a real socket: up --seed 7 --games hub --fixtures chain > a later look shows the same state — no score, the one coin — with one line counting one server notice more than before
- negative: modules/server/dispatch/follow.test.ts > a unit may run followOnBudget follow-ons, and one more undoes the whole unit > a chain that ends at the budget is kept whole: with a budget of 1, ping and its one follow-on both stand, and no notice is raised

**one primary per session, both checks** · M1-18
- positive: modules/server/surfaces/surfaces.test.ts > the set of primaries > no session ever holds two primaries, whatever the order of takeover and disconnect
- negative: modules/server/surfaces/surfaces.test.ts > through the real server > a companion is welcomed as one, is told what happens as it happens and is refused at intake; after its takeover the old primary is told, and refused

**the inventory is shown in every Game** · M1-25
- positive: modules/server/items/view.test.ts > the inventory block is in the view of every Game > what ada took in the armoury is a block of her whole view there, in the hall and in a second Game · tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/items-inventory.scn
- negative: modules/server/items/view.test.ts > the inventory block is in the view of every Game > bo, who took nothing, has the block too in each of the three, as an inventory of nothing, and ada beside him holds the apple · tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/items-inventory-empty.scn

**zero means zero** · M1-20
- positive: modules/server/metrics/bounded.test.ts > zero means zero
- negative: modules/server/metrics/bounded.test.ts > above zero is not zero: eleven hits on twelve points leave one point, and a sliver the snap does not reach stays

**a sealed value stays sealed** · M1-22
- positive: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/sealed-score.scn
- positive, where the score a sealed change moves holds a fraction (M1-P4-C1): tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/rounds-sealed-fraction.scn
- negative: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/rounds-open-change.scn
- positive, where a sealed hurt takes the last health and raises an elimination (M1-27b): tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/health-sealed.scn
- negative, the same pick under `eliminationUnderSeal=releases` (M1-27b): tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/health-sealed-releases.scn

**a Game with an unwritten core answer is refused** · M1-09
- positive: modules/text/subcommands/check.test.ts > threshold check, given a text Game that leaves vitality unwritten > refuses it as core-unwritten, naming vitality
- negative: modules/text/subcommands/check.test.ts > threshold check, given the same text Game with vitality written > accepts it, with vitality from core

**the minting cap holds** · M1-25
- positive: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/items-mint-cap.scn · modules/server/items/items.test.ts > every instance is in exactly one container, and moving is the only way it changes hands > at the cap a take out of the stock fails and the item stays; the cap is each traveler's, each Game's and each day's, and what was dropped is no stock · modules/server/items/items.test.ts > every instance is in exactly one container, and moving is the only way it changes hands > a give out of the stock counts against the cap of whoever it is given to: at the cap it fails and the item stays, in no mailbox; what was dropped is no stock
- negative: tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/items-mint-cap-next-day.scn
- negative, where only a take counts (`mintCapCounts=take`): tests/scenarios.test.ts > the scenario files, each played in one process as threshold run plays it > tests/scenarios/items-mint-cap-take-only.scn · modules/server/items/items.test.ts > every instance is in exactly one container, and moving is the only way it changes hands > where only a take counts, a give is under no cap and adds nothing to the count
