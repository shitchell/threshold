import { game, fx } from 'threshold'

export default game({
  name: 'Kart Race',
  blurb: 'Laps of one track, through every gate in order. The order you cross the line in is the ranking.',
  players: [2, 8],
  room: { judge: 'tick-start' },   // two karts on the line in one tick are a dead heat, not first-come

  world: {
    kind: 'top-down',
    map: [
      '########################',
      '#..........2....o......#',
      '#..........2...........#',
      '#..##################..#',
      '#33##################11#',
      '#..##################..#',
      '#....=....>........o...#',
      '#....=.............>...#',
      '########################',
    ],
    legend: {
      '#': 'wall',
      '>': { zone: 'boost', confers: { boost: 1.5 } },   // speed ×1.5
      o: { zone: 'oil', confers: { spin: 2 } },         // seconds out of control
    },
    course: { gates: ['1', '2', '3'], line: '=', laps: 3 },
  },

  // One race is one round: whoever arrives after the start watches, and the Room resolves by score when all are home.
  rounds: { count: 1, steps: { race: { until: { everyone: { metric: 'score', atLeast: 1 } } } } },
  core: { vitality: 'na' },

  on: {
    // A finisher scores a point for every kart still racing when the tick began, itself included: N for first, 1 for last.
    finish: c => [fx.set(c.who, 'score', c.world.travelers.filter(t => !t.score).length)],
  },

  interpret: {
    boost: c => [fx.boost(c.target, c.amount, '2s')],
    spin: c => [fx.spin(c.target, `${c.amount}s`)],
    damage: c => [fx.spin(c.target, `${c.amount / 15}s`)],   // no health here: a shot kart spins out; a pistol's 30 is two seconds
  },
})
