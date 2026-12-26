declare module 'threshold' {
  // why: the apple's extra guess is only worth anything while the question is open; eaten in the lobby or during the
  // reveal it is renewed away at the next round and the apple is wasted, so the rule must refuse it there. A rule
  // cannot tell which step is running. The step's own `interpret` is the data way to say "only in this step", but it
  // holds only "for travelers who can still act in it" — and the player who most needs the apple has just spent their
  // last guess. No action marks a step starting or ending either, so a flag cannot stand in for it.
  // The id of the running step (its key in `rounds.steps`); '' in the lobby and between rounds.
  interface Ctx<S, M> { step: string }
}
