declare module 'threshold' {
  // why: "loot all" has to move every item a chest holds, one best-effort move each, so that what fits is taken
  // and the rest stays in the chest. A rule can point at the chest (c.target) but nothing on a Thing or on
  // c.world lists what a container holds, so the rule has no items to name. (fx.give is not it: what does not
  // fit goes to the Realm mailbox instead of staying put.)
  interface Basics<M> { readonly contents: Thing<M>[] }

  // why: starving must hurt its holder on every tick of its clock for as long as hunger sits at 100. A local
  // condition has `while` and `pace` but nowhere to say what one tick DOES; a trigger fires when a test is met,
  // not for as long as it holds; `drift` cannot be put on the built-in health. Key = condition name; c.who = its holder.
  interface GameDef<S, M> { ticks?: Record<string, Rule<S, M>> }
}
