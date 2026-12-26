# Notes — text adventure ("Troll Bridge")

## (a) Line counts

Non-blank, non-comment lines (a code line with a trailing comment counts as code). Counted by
hand; nothing was run.

| File | Lines |
|---|---|
| `plain.ts` | 40 |
| `personalized.ts` | 51 |

`personalized.ts` is written as a whole file so it can be read on its own. Against plain it has
11 added lines and 4 changed lines (the import, the club's damage, the vitality answer, the gate
place). Written as "plain plus overrides" it would be about 17 lines, but one of the four
changes sits inside a function (`fx.hurt(15)` → `fx.hurt(1)`), which an override of data cannot
reach.

Where plain's 40 lines go: 8 are the `core` block, 14 are the world (places and things), 8 are
the two tables of verbs and item uses, 4 are the one function, 6 are everything else.

Which file shows which pistol path: `plain.ts` supports the pistol (it says "anything that
confers damage hurts the troll" and never names a pistol); `personalized.ts` refuses it (it opts
out of the verb `shoot` with a themed message). I chose that direction because it matches rule 2:
compatible with no work, refused only by choosing to.

## (b) The five biggest sources of boilerplate or friction

1. **The six-item core is a fifth of the plain file and says nothing.** All six answers are stock
   answers; a text adventure has no opinion on any of them. Rule 3 forbids silence, so I wrote
   eight lines whose only content is "the usual".

2. **I could not tell what an affordance is keyed by.** An affordance is "a verb plus what it
   confers". I interpreted by what is conferred (`damage`), so the pistol works unasked, and
   refused by verb (`shoot`), so the personalized Game can ban guns but keep swords. That gave
   me two tables (`uses`, `refuse`) with a precedence rule between them. It works, but I invented
   the rule, and a different author would key both by verb or both by item.

3. **The troll and the key have no home in the model.** Health, triggers, conditions and
   affordance targets exist only for travelers; items exist only as Realm-wide definitions. So
   the troll's health is a bare number in Room state, "troll at zero" is an `if` in my function
   rather than a trigger, the pistol's damage is wired to it by hand, and the troll cannot be
   poisoned. The key needed an invented kind of thing (`take: true`: carried, but only in this
   Room). The one function in the Game exists entirely because the troll is not something the
   framework understands.

4. **Changing the health ceiling changed the meaning of a number in my logic.** With five
   wounds, `fx.hurt(15)` had to become `fx.hurt(1)`. The apple translated by itself; my own
   number did not. Every number in a Game's logic is silently in "ceiling units", and the stored
   0–100 value will not land on whole wounds (45 health is 2.25 of 5; poison drains in
   fractions). I do not know what "Wounds 3 of 5" should mean for 2.25.

5. **Narration for more than one traveler.** A text adventure speaks in the second person, but
   several travelers stand in the same place. I invented `{you}` and kept travelers as the
   object of every sentence to dodge verb agreement ("you hit" / "Ash hits"). Who hears a
   `fx.say` (the actor, the place, the Room) is a default I made up.

Smaller ones:

- **"Fight in turns" did not use the turn manager.** The standard one sounds Room-wide; I wanted
  free exploration with turns only around the troll, and the troll is not a participant. I wrote
  "it hits back whoever hit it" by hand instead.
- **Thing id and item id repeat** (`lantern: { at: 'clearing', item: 'lantern' }`).
- **The troll's state is invisible** unless descriptions become functions of state.

## (c) Things I had to invent that the brief did not cover

- **A text world piece** (`text({ start, places, things })`) that owns positions and generates
  the standard adventure verbs. The brief says a text Game "is drawn as text in the page" but
  not what a text world is made of. Without this piece the plain file would be several times
  longer.
- **Room-only things that can be carried.** The key must not leave, so it cannot be a real item,
  yet rule 4 says inventory is never hidden. I show it in a second list ("Here only").
- **Minting.** The lantern appears in every fresh Room and leaves with whoever takes it, so the
  Game is an endless lantern tap. "Nothing is ever copied" covers moving, not creating.
- **What happens after elimination.** Health is the one real value, so a traveler eliminated
  here walks the hub at 0 health and is eliminated again at the next door with the same trigger.
  My Game cannot fix this, because it has no business restoring a shared metric. The transcript
  shows the traveler back in the hub at 0.
- **Whether using an item spends it.** I assumed the verb says so (`consume` spends the apple,
  `shoot` does not spend the pistol). Ammunition is not modelled.
- **Preconditions as data** (`target`, `holding`) so the framework can refuse, and can list a
  command only when it is possible.
- **Effects aimed at "whoever acted" by default.** This is what lets the dart trap be plain data.
- **`once(...)`**, with a flag the framework keeps in Room state.
- **A condition's clock in a turn-based Room.** "Its clock runs only where it acts", but nothing
  ticks here. I assumed one tick each time the poisoned traveler changes place.
- **A table of stock message keys** (`cantUse`, `noExit`, `notHere`) so wording can be themed.
- **What saved progress belongs to.** I chose one kept Room, shared by whoever comes back, until
  it resolves. Then I needed a rule for a traveler who leaves holding the key (it drops where
  they stood), or one absent player blocks everyone.
- **An "abandoned" outcome** for a Room that empties without resolving.

## (d) Where ideas in the brief overlapped or pulled against each other

- **"Silence is a load error" against "a Game that customizes nothing should be nearly empty".**
  These are in direct conflict for the six core items. See friction 1.
- **Vitality, the health metric, the health-zero trigger and "eliminated" are four statements of
  one fact.** I wrote `vitality: 'health'`, `eliminate: 'leave'` and a trigger joining them. If
  health matters, I cannot think of a Game that would not want the trigger.
- **"A Game uses the one real value — there are no copies" against "a Game states its own
  ceiling and values translate".** A five-step ceiling over a 0–100 store is a lossy view; a
  Game that hurts in whole wounds writes multiples of 20 and still shows fractions that other
  Games created.
- **Real health against a casual game.** Losing a text adventure costs real health everywhere.
  The alternative the brief offers ("declare its own metric") would detach the apple, the stock
  health display and the door warning, which are the parts that made the Game short.
- **"An item never says what happens in your Game" against "an item-specific refusal message".**
  The item does carry some game-facing text. Also the stock `heal` is close to the item deciding
  what happens after all.
- **Room state, the world piece's state, and metrics scoped to the Room** are three places for a
  per-Room fact. The troll's health could be any of the three; none of them gives it triggers.
- **The HUD, "drawn as text in the page", and the text client.** In a pure-text Game the browser
  page and the text client print almost the same thing. I treated them as one renderer, and I
  am not sure what a "themeable HUD module" is when the page is text.
- **Conditions and triggers.** Both are "something happens to a metric because of a declared
  rule", with different opt-in rules (triggers are the Game's, conditions are the traveler's).
- **Effects default to all-or-nothing against narration.** If a `fx.say` is in a list that
  fails, the player presumably sees a refusal instead. That is right, but it means each effect
  needs a sensible stock failure message.

## (e) What I would change in the model to make this Game simpler

1. **Let the core have stock answers by silence, or one-word presets.** Keep the load error for
   contradiction, not for silence: a Game that declares a world piece and names no core answer
   gets the standard six, and the hub can still print them. That removes 8 of 40 lines.
2. **Fold the health-zero trigger into `vitality`.** Saying health matters should imply
   "at 0, eliminate" unless the Game says otherwise. The trigger list stays for unusual rules.
3. **Give non-traveler actors the traveler's machinery.** If the troll could be declared as
   `troll: { at: 'bridge', health: 60, strikes: 15 }`, then damage affordances, triggers,
   conditions and the display of its state would all apply, and `strike`, `state` and the
   `damage` line would disappear. The plain file would be pure data.
4. **Give items the same scopes metrics have** (Room, this Game across visits, Realm), so the
   key is an ordinary item that cannot leave, in the one inventory list.
5. **State the affordance key.** My vote: Games interpret by what is conferred; verbs are for
   wording, command names and refusal.
6. **Pick one unit for Game logic and say so.** Either logic always speaks stored units and the
   ceiling is display only, or logic speaks ceiling units and the framework rounds on entry.
7. **Say what a traveler's health is after elimination**, Realm-wide. For example: leaving a
   Game never leaves you below 1, or the hub restores to a floor.
8. **Say what a clock is in a turn-based Room**, so a condition's drain is predictable.
9. **Say who may mint real items and how often.**
