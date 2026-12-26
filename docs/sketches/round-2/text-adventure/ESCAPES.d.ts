declare module 'threshold' {
  // why: the troll is fought in turns — after each act a traveler makes in the troll's place (a sword blow, a pistol
  // shot, eating an apple, walking out), the troll takes its turn and hits that traveler with what it `confers`.
  // Looking, examining and reading the inventory are free. Nothing in the API gives a creature a turn: `turns` is a
  // whole-Room spine whose seats are travelers (it would make exploring wait for the seat on turn, and the troll has no
  // seat), and `confers` says what a hit by a thing means but nothing says when a creature in a text world hits. The
  // only hand-built route is to re-write `interpret.damage` and `interpret.vitality` just to append a counter-blow,
  // which throws away the unasked meanings the pistol and the apple are supposed to get.
  interface ThingDef { takesTurns?: boolean }

  // why: "health shown as five wounds" is presentation: the meter, the text client's health line and the printed
  // hurt/heal lines should count health in 5 equal steps and name a lost step a wound ("wounds 2 of 5"). The only way
  // the API makes "five" is core.vitality.ceiling, which is not presentation: it changes the units of every number
  // plain already wrote (troll health 60, the troll's 20, the sword's 20), so a patch would have to restate them all.
  // A HUD module takes `string | object`, so any options type-check and none are known; this declares the two I needed.
  interface Hud { health?: false | string | { steps?: number; lost?: string } }

  // why: "progress saved between visits". room.keep 'until-resolved' keeps the Room (the dead troll, where the key
  // lies, the sprung trap), but the text world's `enter` answer is "anytime, at `start`" and borrowed health restarts
  // at the ceiling, so a returning traveler is back in the cellar, unhurt, without the sword and key they carried.
  // 'as-left' = a returning traveler resumes in the place they left, carrying the Room-only things they carried, with
  // the borrowed health they had. first-person has "where you last stood" built in; no `enter` word asks for it
  // elsewhere (I wanted a word such as enter: 'resume'), and no metric kind can hold a place.
  interface Core<S, M> { reenter?: 'at-start' | 'as-left' }

  // why: themed refusals. The refusals this game itself causes are an action tried without what it is `holding`
  // (attack with no sword, unlock with no key). Those get a stock message built from names; `refuse` words only item
  // uses, `messages` is an open list of stock ids I cannot see, and a rule cannot do it either (fx.refuse needs to know
  // whether the actor carries the key, and a rule cannot read what a traveler carries). `refusal` = the message shown
  // when this action is sent while its target, `holding` or `when` is not met.
  interface Action<S, M> { refusal?: string }
}
