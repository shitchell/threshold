import { fx, game } from 'threshold'

// A hall where health is the traveler's own and one whose health is gone keeps their seat and watches, and whose `on.enter` does what the hall's state says of its door: nothing, a heal of 50, a refusal, or a throw.
export default game({
  world: { kind: 'hall' },
  core: { vitality: 'health', eliminate: 'spectate' },
  state: { door: 'plain' },
  actions: {
    bruise: { do: c => [fx.hurt(c.who, 30)] },
    salve: { do: () => [fx.patch({ door: 'heals' })] },
    bar: { do: () => [fx.patch({ door: 'refuses' })] },
    crack: { do: () => [fx.patch({ door: 'throws' })] },
  },
  on: {
    enter: c => {
      if (c.state.door === 'throws') throw new Error('the door came off its hinges')
      if (c.state.door === 'refuses') return [fx.refuse('The door sticks.')]
      return c.state.door === 'heals' ? [fx.heal(c.who, 50)] : []
    },
    eliminate: () => [fx.say('{who} is carried to a bed.')],
  },
})
