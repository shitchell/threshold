# Text play — one deal of `plain.ts`

Three seats: Ana, Bo, and the agent (Wren), who carries an apple. Lines starting `>` are what the
agent types. Everything else is printed by the text client. Nothing here has run; this is what the
declarations should be enough to produce.

```
== card-game-a ==
Play a card that matches the top one by suit or rank, or draw. First out scores what the others
still hold; first to 100 wins.
2–6 players, in turns. You take a seat; leaving forfeits. The match ends when anyone has score 100.
Health does not matter here. Nothing can be gained or lost.
You carry: apple — cannot be used here.
> enter

You take seat 3. Ana (seat 1), Bo (seat 2).
The cards are shuffled and dealt: 5 each. The seven of spades is turned up.

Discard: 7S (seven of spades)      Draw pile: 36
Ana 5 cards · Bo 5 cards · you 5 cards      Score: Ana 0 · Bo 0 · you 0
Your hand: KD  KH  9H  7H  7C
Turn: Ana.

Ana plays the jack of spades.
Bo plays the jack of diamonds.

Discard: JD (jack of diamonds)     Draw pile: 36
Ana 4 · Bo 4 · you 5
Your hand: KD  KH  9H  7H  7C
Your turn. You can: play KD · draw · inventory · help
> play KD
You play the king of diamonds.

Ana draws a card.
Bo plays the king of spades.
Your turn. You can: play KH · draw · inventory · help
> play KH
You play the king of hearts.

Ana plays the four of hearts.
Bo has disconnected. Waiting for Bo…
Bo is away: Bo draws a card.

Discard: 4H (four of hearts)       Draw pile: 34
Ana 4 · Bo 4 (away) · you 3
Your hand: 9H  7H  7C
Your turn. You can: play 9H · play 7H · draw · inventory · help
> play 7C
You can't play the seven of clubs now.
> inventory
apple (food) — consume: vitality +20. Cannot be used here.
> eat apple
You can't use that here.
> play 9H
You play the nine of hearts.

Ana plays the two of hearts.
Bo is away: Bo draws a card.
Your turn. You can: play 7H · draw · inventory · help
> play 7H
You play the seven of hearts.

Ana plays the seven of diamonds.
Bo is back.
Bo draws a card.

Discard: 7D (seven of diamonds)    Draw pile: 32
Ana 2 · Bo 6 · you 1
Your hand: 7C
Your turn. You can: play 7C · draw · inventory · help
> play 7C
You play the seven of clubs.
Your score: +56 (56).
Wren is out, and scores the 56 points the others still hold.
The cards are shuffled and dealt: 5 each. The three of clubs is turned up.

Discard: 3C (three of clubs)       Draw pile: 36
Ana 5 · Bo 5 · you 5      Score: Ana 0 · Bo 0 · you 56
Your hand: AS  3D  10C  QC  QH
Turn: Ana.
```

## What the framework generated from the declarations

- The door card: the blurb, seats (`players`), "in turns" and the six core answers from the `turns`
  spine, the end condition printed from `core.resolve`'s data test, and "apple — cannot be used
  here" (nothing gives `vitality` a meaning, because the spine answers vitality `na`).
- The commands `play <card>` and `draw`, from the keys of `actions`; the list of cards `play` is
  offered for, from `play.target`; "Your turn" / "Turn: Ana" and the not-your-turn refusal, from
  `turns`; the refusal of `play 7C` (not in the target list); `inventory` and `help`, always.
- One line per applied effect: "You play…", "Ana draws a card.", "Your score: +56 (56)", the deal.
- The apple's stock can't-use message. The game wrote nothing about the apple.
- Seating, the disconnect notice and grace, "Bo is back", the results screen at 100.

## What the game supplied by hand

- The blurb, which is the only place the rules are explained to a player.
- One `fx.say` line: who went out and what they scored.
- Nothing else for text. But note what did the rest: the whole table view (discard top, pile count,
  hand counts, "Your hand"), the card names, the per-viewer wording of a draw, and "Bo is away: Bo
  draws a card" all come from **escapes** (`deck()`, `idle`), not from the published surface. With
  only the published surface there is no text view of this game at all.

## Where the text play still falls short

- **One effect, two printed lines.** "Ana draws a card" must read "You draw the two of hearts" on
  Ana's own client. The brief says every applied effect prints one line; nothing says a line can
  differ by viewer. The deck piece has to own that, and an author's own `fx.say` can leak a hidden
  card by naming it to the whole Room — nothing stops it.
- **No table memory.** The view shows only the top discard. A human remembers what was played; the
  agent has to keep the scrolled lines itself. There is no `history` or `discards` command.
- **The end of a deal hides its arithmetic.** I print the total (56) but not what Ana and Bo were
  caught holding, which is the moment a table turns the hands face up.
- **The apple refusal says nothing useful.** "You can't use that here" does not say whether the
  apple was eaten (it was not, I assume), nor why. A card table could say "No eating at the table."
  only by customizing `refuse`, which plain does not.
- **A turn clock against an agent** (personalized): 20 seconds may be shorter than an agent's
  thinking time, and the view prints no countdown unless the `clock` HUD module also prints in text.
  The agent would be drawn for, repeatedly, and never know why.
- **Picking the suit** (personalized): `play 8H spades` is syntax I made up with the `choose`
  escape; the surface has no text form for an action that takes a second word.
- **Who leads the new deal** is whoever the turn order reaches next. The view says "Turn: Ana" but
  nothing explains it, and the game cannot set it.
