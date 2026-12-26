declare module 'threshold' {
  // why: two travelers can touch the same coin in the same tick, and a coin is one real item. The game needs
  // "pick this up if it is still lying in the world; if someone already has it, do nothing and say nothing".
  // fx.give does not say what happens when the item has already moved (read literally it would move the coin out
  // of the first traveler's inventory into the second's). fx.move has the right check ("fails if `from` no longer
  // holds it") but `from` must be a Thing and nothing is a Thing for "the level itself"; its failure would also
  // undo the action and show a refusal unless wrapped in fx.attempt. So: one effect that ends "not applicable"
  // (harmless, silent) when the thing no longer lies in the world, and otherwise is the core `acquire`.
  interface Fx { take(who: Thing, thing: Thing): Effect }
}
