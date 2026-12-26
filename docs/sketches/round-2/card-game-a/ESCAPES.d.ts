declare module 'threshold' {
  // why: the game IS a deck of cards — a server-shuffled draw pile, a face-up discard pile and a hidden hand per seat —
  // and the surface has no state piece for one. `board` is the only state piece. `state` has no part that only one
  // traveler may see (a metric can be `visible: 'owner'`, but a hand is a list of things, not a number). The server's
  // only randomness is `rounds.each.draw` and Loot, and neither shuffles a pile. And nothing tells the stage to show a
  // COUNT where a traveler's own surface shows FACES. Kept in `state` like a board: it is state, drawing, tap targets
  // and text at once — each seat's hand face up on its own surface only; pile tops and hand counts everywhere.
  function deck(o?: {
    hand?: number                                    // dealt to each seat by deal(); the Room's first deal() happens by itself when play begins, and a seat taken between deals draws this many as it sits down
    points?: Record<string, number>                  // rank → what a card left in a hand is worth; default: ace 1, pips their number, J Q K 10
  }): Deck

  // why: the read side and the effect builders of deck(), as Board is to board(). A card is a Thing of kind 'card'
  // (id '8H', name 'eight of hearts'). A rule runs on the server, so it may read any hand; a surface may not.
  interface Deck {
    hand(who: Thing): Thing[]                        // the cards that seat holds
    top(): Thing                                     // the face-up top of the discard pile; 'nothing' before the first deal
    points(who: Thing): number                       // what the cards in that seat's hand add up to
    deal(): Effect                                   // gather every card, shuffle (the server does), deal `hand` to each seat, turn one up to start the discard pile
    draw(who: Thing, count?: number): Effect         // off the draw pile into their hand. An empty draw pile is first remade from the discard pile, less its top, shuffled; with no card to be had: not applicable
    discard(card: Thing): Effect                     // from its holder's hand, face up onto the discard pile; fails if nobody holds it
    bury(cards: Thing[]): Effect                     // under the draw pile, face down (a leaver's hand)
  }

  // why: a rule has to compare a card with the top discard, and a Thing carries only id, kind and name. Parsing '8H'
  // out of an id would be building it by hand. '' on anything that is not a card.
  interface Basics<M> {
    readonly suit: string                            // 'hearts' | 'diamonds' | 'clubs' | 'spades'
    readonly rank: string                            // 'A', '2' … '10', 'J', 'Q', 'K'
  }

  // why: two needs, one answer. (1) Nothing in the surface says what happens to a turn whose seat has disconnected:
  // "grace" is stock, but not what it ends in, and with no turn clock the table would wait forever or throw the seat
  // out. Here the card table's own answer is: draw for them and move on; they keep seat and hand and may come back.
  // (2) The personalized timer "draws for you", and turns.onTimeout knows only 'pass' | 'forfeit'. The word I wanted
  // was the name of one of the Game's own actions: turns: { onTimeout: 'draw' }, applied to an absent seat as well.
  // `turns` is an inline union, so it cannot be widened from outside; hence a key on the Game.
  interface GameDef<S, M> {
    idle?: string                                    // one of `actions`: taken for the seat on turn when its turn clock runs out, or when it is still disconnected after the stock grace
  }

  // why: (personalized) an eight is played AND a suit is named, in one act. An action carries a target (a Thing) and
  // nothing else; fx.ask is yes/no only; and a second action cannot follow, because "an accepted act ends the turn".
  // Asked after the target is picked; an empty list asks nothing. Text: `play 8H spades`.
  interface Action<S, M> {
    choose?: (c: Ctx<S, M>) => readonly string[]     // the words the actor must pick one of to complete the act
  }

  // why: the read side of Action.choose. '' when nothing was asked, like the rest of Ctx ("never undefined").
  interface Ctx<S, M> {
    choice: string
  }

  // why: (personalized) the house rule needs Room state of its own — the suit an eight named — and extend() fixes S
  // to the base's: `state: { suit: '' }` in a patch is an excess-property error. A value per Room is state, so a
  // metric would be a fake. This overload lets a patch add state keys the way it can already add metrics (N).
  function extend<S, M, T extends object, N extends Metrics = {}>(
    base: Game<S, M>,
    patch: Patch<GameDef<S & T, NoInfer<M> & N>> & { state: T; metrics?: N & { health?: never; height?: never } },
  ): Game<S & T, M & N>
}
