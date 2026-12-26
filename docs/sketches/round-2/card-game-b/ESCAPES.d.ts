declare module 'threshold' {
  // why: a deck of playing cards as Room state. The only state piece is board(); nothing holds piles, and a rule has no
  // dice, so nothing can shuffle either (`draw` exists only for a round's entries, Loot only for real items). This piece
  // is a standard 52 that the SERVER shuffles and deals when the Room starts: `hand` cards to each seat, one turned up
  // onto the `up` pile, the rest face down on the `stock` pile. Dealing as data also stands in for a "the match began"
  // action, which the turns spine does not raise.
  function cards(o: { hand: number; stock: string; up?: string }): Cards

  // why: private hands. Room state is public (the stage shows it) and `visible: 'owner'` exists only on a metric, which
  // is a number or a flag — a hand is a list of things per traveler. So the piece itself keeps one hand per seat and
  // shows its faces ONLY on the holder's own surface and text view; every other surface, and the stage, get card backs
  // and a count, plus the top of each pile. Like a board it is state, drawing, tap targets and text at once.
  interface Cards {
    hand(who: Thing): Card[]                         // that seat's cards (a rule runs on the server, so it may read any hand)
    top(pile: string): Card                          // the top card of a pile; 'nothing' (suit '', rank 0) if it is empty
    draw(who: Thing, count?: number): Effect         // top of the stock into that seat's hand. When the stock runs dry the server shuffles the up pile, all but its top, back into it; with no card anywhere: not applicable.
    move(card: Thing, to: string): Effect            // a card onto the top of a pile, from wherever it is
    deal(): Effect                                   // gather all 52 (also what a departed seat held), shuffle on the server, deal again as declared
  }

  // why: a rule must compare two cards ("same suit or same rank") and add up what a hand is worth. A Thing has only
  // id, kind, name and is(tag) — is() can test a suit but cannot read one. A card is a Thing of kind 'card' (id '8H'),
  // drawn with the library `card` piece, and tagged with its suit and its rank: is('hearts'), is('8').
  interface Card extends Thing { readonly suit: string; readonly rank: number }  // rank: 1 ace … 11 jack, 12 queen, 13 king

  // why: a seat that disconnects on its turn. The brief promises "grace for disconnects", but no key says what a turns
  // Game does once grace runs out with that seat still on turn — and with no turn clock the table would wait forever.
  // 'wait' holds the turn · 'pass' skips the seat every time round until they are back, keeping their hand and score ·
  // 'forfeit' treats it as an exit. `turns` is an inline union and cannot be widened, hence a key of its own.
  interface GameDef<S, M> { away?: 'wait' | 'pass' | 'forfeit' }

  // why: "a turn timer that draws for you". turns.onTimeout allows only 'pass' | 'forfeit'; I wanted a third word, the
  // name of one of my own actions: onTimeout: 'draw'. This key names the action (a key of `actions`) that the server
  // performs for the seat on turn when its clock runs out, in place of turns.onTimeout.
  interface GameDef<S, M> { onTimeout?: string }

  // why: playing an eight must carry a second choice, the suit named, inside the SAME act (the act ends the turn, so a
  // follow-up question would let the next seat play first). An action carries only a `target`, a thing; fx.ask is
  // yes/no only. `choose` lists words to pick one from after the target (text: `play 8C hearts`); an empty list asks nothing.
  interface Action<S, M> { choose?: readonly string[] | ((c: Ctx<S, M>) => readonly string[]) }

  // why: the read side of `choose` above — the word the player picked; '' when the action asked for none.
  interface Ctx<S, M> { choice: string }

  // why: the house rule needs Room state of its own (the suit an eight named). extend() fixes S to the base's state, so
  // a patch cannot add a state key — unlike metrics, which it can add through N. This overload does for state what N
  // does for metrics.
  function extend<S, M, T, N extends Metrics = {}>(base: Game<S, M>, patch: Patch<GameDef<S & NoInfer<T>, NoInfer<M> & N>> & { state: T; metrics?: N & { health?: never; height?: never } }): Game<S & T, M & N>
}
