declare module 'threshold' {
  // why: a traveler walks into a coin lying in the level and it must become theirs — unless someone else got it first
  // in the same tick. fx.give "moves the one real item to them" and does not say it fails when another traveler
  // already holds it (read literally, the second toucher takes it out of the first one's inventory). fx.move does
  // fail safely, but needs a `from` Thing, and the ground / the world is not a Thing a rule can name. The side-view
  // spine answers acquire with 'inventory' but raises only touch, so nothing says touching an item picks it up.
  // take = pick up a thing lying in the world; FAILS (the action is undone) if it no longer lies there.
  interface Fx { take(who: Thing, thing: Thing): Effect }

  // why: "you respawn at a checkpoint" means the last checkpoint THAT traveler touched. The spine knows 'spawn' and
  // answers eliminate with 'respawn', but says nothing about where, and 'checkpoint' is only a zone name. A value
  // per traveler must be a metric, and a metric can only be a number or a flag — none can hold a place — so the
  // honest hand-built version is one flag per checkpoint plus a rule per flag, each showing up as a HUD meter.
  // The word I wanted was eliminate: 'respawn-at-checkpoint' (or a side-view avatar option); neither can be added
  // from outside. 'checkpoint' = wake at the last thing zoned 'checkpoint' you touched, else at spawn.
  interface Core<S, M> { respawnAt?: 'spawn' | 'checkpoint' }
}
