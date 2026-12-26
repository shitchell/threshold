# TEXT-PLAY — card-game-b (plain), one hand through the text client

Nothing here ran; this is what the declarations should produce. `>` is what the agent types. The agent is **Wren**,
seated with Mara and Pip, carrying an apple. Cards are written rank + suit letter (`8H` = eight of hearts).

```
== card-game-b ==                                              (door card, before entry)
Match the top card by suit or rank, or draw. Empty your hand to score what the others
still hold. First to 100 wins.
2–6 players · turns · lobby · leaving forfeits · a seat that stays disconnected is passed over
Health does not matter here. Nothing can be gained or lost.
You carry: apple — consume works here (vitality).
> enter

Lobby: Mara, Pip, Wren (3 of 2–6). Mara starts the match.
The server shuffles and deals 5 cards each.

Discard: 7H     Draw pile: 36
Mara 5 cards · Pip 5 cards · Wren 5 cards        Score: Mara 0 · Pip 0 · Wren 0
Your hand: 3H 9C 9S KD 4D
Turn: Mara.
You can: (nothing — not your turn) · inventory · help

Mara plays 7D onto discard.
Pip draws a card.
Turn: Wren.                                       Discard: 7D     Draw pile: 35
Your hand: 3H 9C 9S KD 4D
You can: play KD · play 4D · draw · use apple · inventory · help
> play 9C
Refused: 9C is not a legal target for play. (play KD · play 4D)
> play KD
Wren plays KD onto discard.
Turn: Mara.

Mara plays KS onto discard.
Pip plays 2S onto discard.
Turn: Wren.                                       Discard: 2S     Draw pile: 35
Your hand: 3H 9C 9S 4D
You can: play 9S · draw · use apple · inventory · help
> play 9S
Wren plays 9S onto discard.

Mara draws a card.
Pip plays 9D onto discard.
Turn: Wren.                                       Discard: 9D
Your hand: 3H 9C 4D
You can: play 9C · play 4D · draw · use apple · inventory · help
> play 4D
Wren plays 4D onto discard.

Mara plays 4S onto discard.
[Pip has disconnected. Waiting…]                  (stock grace, Pip is on turn)
[Pip is away: passed.]                            (away: 'pass' — Pip keeps their 4 cards and their score)
Turn: Wren.                                       Discard: 4S
Your hand: 3H 9C
You can: draw · use apple · inventory · help
> use apple
Wren eats the apple.                              (the verb's own line: consume uses it up)
Wren has a snack instead of a card.               (this Game's meaning of vitality; the amount, 20, is ignored)
Turn: Mara.

Mara plays 4C onto discard.
[Pip is away: passed.]
Turn: Wren.                                       Discard: 4C
Your hand: 3H 9C
You can: play 9C · draw · inventory · help
> play 9C
Wren plays 9C onto discard.

Mara plays 9H onto discard.
[Pip is back.]
Pip draws a card.
Turn: Wren.                                       Discard: 9H
Your hand: 3H
You can: play 3H · draw · inventory · help
> play 3H
Wren plays 3H onto discard.
Wren: score +26.                                  (Mara held QC = 10; Pip held AC 2H 4H 6D 3S = 16 — not printed, see below)
The server shuffles and deals 5 cards each.

Discard: JC     Draw pile: 36
Mara 5 cards · Pip 5 cards · Wren 5 cards        Score: Mara 0 · Pip 0 · Wren 26
Your hand: 2C 5H JS QD 10H
Turn: Mara.
…                                                 (several hands later)
Wren plays 5H onto discard.
Wren: score +31.
Room resolved: 1. Wren 104 · 2. Mara 67 · 3. Pip 12.     (data-form resolve; ranks by score, the default outcome)
Rematch? (yes / leave)
```

## What the framework generated from the declarations

- The door card: the blurb, seats (`players`), the spine's core answers plus my two (`enter: 'lobby'`, the resolve
  test printed from data: "first to 100 score"), `away`, and "apple works here" (from `interpret.vitality`).
- The lobby, the start, the turn order, "Turn: X", "not your turn" refusals, and ending the turn on an accepted act.
- The whole table view from the one `cards(...)` state piece: pile tops, the stock count, everyone's card counts, and
  **my hand only** — the other hands print as counts.
- The command list each turn: `play <card>` once per card returned by `play.target` (so only legal cards are listed,
  and an illegal one is refused with the legal list), `draw`, and `use apple` from the inventory.
- One printed line per applied effect: "plays KD onto discard", "draws a card", "score +26", "shuffles and deals".
- Disconnect grace, the "away: passed" line, results, ranks by score, rematch.

## What the game supplied by hand

- Two actions (`play`, `draw`) and the matching test (same suit or same rank as the top of the discard).
- Going out: the points sum over the other hands (pip value, faces 10) and the re-deal.
- One sentence for the apple (`fx.say`), and the blurb.
- Nothing at all for the text client itself.

## Where text play still falls short

- **Drawn cards.** "Pip draws a card" must show the card to Pip and hide it from me. I assumed the cards piece prints a
  per-viewer line; the surface says "every applied effect prints itself" but has no notion of an effect line that
  differs per viewer. Same for my own draw (`You draw 6C`).
- **No scoring breakdown.** "score +26" is the `fx.add` line. A card player expects the caught hands to be turned up
  ("Mara held QC"). I would have to write an `fx.say` listing them; plain does not.
- **Card names.** `play KD` relies on the piece choosing short, typeable ids. Unicode suits (`K♦`) read better and type
  worse; the surface gives a Thing an `id` and a `name` but does not say which one the text command uses.
- **Why it is not my turn to eat.** Whether `use apple` is offered only on my turn (I rely on "only the seat on turn
  may act" covering item uses) is not stated anywhere; if it is offered off-turn, eating would do nothing useful.
- **The lobby start.** "Mara starts the match" is a guess: nothing says who starts a lobby game, or when (`players`
  minimum reached? a button?). For a dealt game it matters — a fourth player arriving after the deal has no hand until
  the next one, and the transcript cannot show that because nothing declares it.
- **Personalized only:** `play 8C hearts` needs the second word. The command list would have to print
  `play 8C <clubs|diamonds|hearts|spades>`; that comes from my `choose` escape, not from the surface.
