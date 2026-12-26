declare module 'threshold' {
  // why: the apple's extra guess must be refused while no question is open (eaten in the lobby or during the reveal it
  // would be used up for nothing, because `guesses` renews each round). A game-level `interpret` rule cannot tell which
  // step is running, and the step-level `interpret` holds only "for travelers who can still act", which shuts out
  // exactly the player the apple is for: the one who has just spent their guess on a wrong answer.
  interface Ctx<S, M> { readonly step: string }  // id of the running step; '' in the lobby and between steps

  // why: the answer cards are glass and a pistol shot shatters one (fx.strike), but nothing says what a destroyed card
  // means to the poll it belongs to. The game needs "that choice can no longer be picked this round". I wanted this as
  // an option of the `poll` step kind (or simply its stated stock behaviour), but a member of `Steps<M>` cannot be
  // widened from outside, so it sits on `Rounds`. A rule cannot do it by hand: it cannot see whether the strike broke
  // the card (that is the material's call), and no effect takes a choice out of a poll.
  interface Rounds<S, M> { broken?: 'out' | 'stays' }
}
