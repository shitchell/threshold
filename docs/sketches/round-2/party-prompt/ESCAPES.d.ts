declare module 'threshold' {
  // why: the game needs "a lobby with a join code": the shared screen shows a short code and each phone types it to
  // land in THAT Room. `core.enter: 'lobby'` only says "wait for the `players` minimum"; nothing on the surface says
  // how a phone finds the Room the TV is showing, that a Room has a code, or that the stage prints one. The word I
  // wanted was `room.join`, but `room` is an inline object type and cannot be added to from outside, so this is a new
  // key. If the stock lobby always shows a code, this is a documentation gap and the key is not needed.
  interface GameDef<S, M> { join?: 'code' | 'open' }
}
