declare module 'threshold' {
  // why: paintball must not run down what the traveler really owns. "The verb owns its mechanics (shoot spends a
  // round)", so every paint shot burns a real bullet from the survival game, a traveler who walks in with an empty
  // pistol cannot play at all (they are not lent one, because they have one), and nothing says a loaner comes loaded.
  // `interpret` only re-means the conferred number and `refuse` only turns a verb away; nothing waives a verb's cost.
  // Listed verbs keep their mechanics (aim, cue, the action raised) but spend nothing of the real item here.
  interface GameDef<S, M> { free?: string[] }

  // why: a round with a clock (`lasts`) and `wonBy: 'last-team-standing'` has no stated result when the clock runs
  // out with both teams still standing, no action is listed as raised when a round's clock ends, and no effect awards
  // a round to a side, so a rule cannot settle it either. I wanted a third word beside `wonBy`'s two; that union
  // cannot be widened. 'most-standing': the side with more travelers still in wins the round, and a tie is a draw.
  // 'draw': nobody wins it. A drawn round is not counted towards `bestOf` and is played again.
  interface Rounds<S, M> { timeout?: 'draw' | 'most-standing' }
}
