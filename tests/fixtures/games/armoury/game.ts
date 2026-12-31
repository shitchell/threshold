import { fx, game } from 'threshold'

// One of each item of the library lies here. In milestone 1 the armoury is the only source of a pistol or a megaphone.
export default game({
  world: { kind: 'hall', things: { apple: { item: 'apple' }, lantern: { item: 'lantern' }, pistol: { item: 'pistol' }, megaphone: { item: 'megaphone' } } },
  actions: {
    // `take` is the text world's verb, so the armoury's is `grab`: the traveler picks up what lies there.
    grab: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.must(fx.take(c.who, c.target))] },
    // The Room hands the thing over: what does not fit waits in the traveler's mailbox.
    issue: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.give(c.who, c.target)] },
    // The traveler leaves one thing they carry where they stand.
    shed: { target: c => c.who.contents, do: c => [fx.drop(c.who, c.target)] },
  },
})
