declare module 'threshold' {
  // why: the race is seen from above and its bodies are karts — steered and throttled, with momentum, on a phone
  // with on-screen steering and a pedal. No world kind is that: side-view runs and jumps, first-person and arena
  // are walked through the traveler's eyes, text, hall and cards have no body to steer. Raises touch. A character
  // not in the legend is open ground. Plays the looped cue `engine` under throttle, pitched by speed.
  // Its row in the spine table, which a declaration cannot carry (same as side-view and arena):
  //   enter lobby, then on the grid (at `spawn` zones without a course) · exit leave · eliminate respawn ·
  //   acquire inventory · vitality WRITE IT · resolve WRITE IT · kept until empty
  interface Worlds {
    'top-down': {
      kind: 'top-down'
      map: readonly string[]
      legend: Record<string, string | ThingDef>
      things?: Record<string, ThingDef>
      course?: Course
    }
  }

  // why: "three laps through checkpoints in order" is a route, and only the world can know a route: with it the
  // world lines the karts up behind the line facing the first gate, draws and names the gates, counts laps for the
  // HUD and the text view, and raises `lap` (who = the kart, amount = laps it has done) and, once per kart,
  // `finish`. Gates can be faked as conferrals plus two metrics and two rules (see NOTES), but then nothing knows
  // which way the track runs or where a kart stands in the field.
  interface Course {
    gates: readonly string[]                         // map characters to cross, in order
    line: string                                     // map character of the start/finish line, crossed after the last gate
    laps?: number                                    // default 1
  }

  // why: "the last-placed kart gets a stronger boost" needs each kart's standing while the race is still on. Laps and
  // gates passed only say which stretch a kart is on; two karts on one stretch are told apart by distance along the
  // course, which a rule cannot read. 1 = in front; a kart that has finished keeps the place it finished in; 0 where
  // the world has no course.
  interface Basics<M> { readonly place: number }

  // why: a boost pad has to make a kart faster for a moment, and no effect reaches a body's motion: fx.place
  // teleports, fx.strike is a blow, and a condition cannot say what it does to a body. `factor` multiplies top speed
  // and acceleration; a newer boost replaces the one in force.
  interface Fx { boost(body: Thing, factor: number, lasts: Duration): Effect }

  // why: an oil slick (and, here, a pistol shot) has to take the steering away and turn the kart around for a
  // moment. Same gap as boost — nothing reaches a body's motion — but a different motion, so a different effect.
  interface Fx { spin(body: Thing, lasts: Duration): Effect }
}
