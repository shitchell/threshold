import { fx, game } from 'threshold'

// A hall where what is carried is used: one conferral for each form a meaning has, and three apples of its own.
export default game({
  world: { kind: 'hall', things: { apple: { item: 'apple' }, spare: { item: 'apple' }, third: { item: 'apple' }, lantern: { item: 'lantern' }, pistol: { item: 'pistol' }, megaphone: { item: 'megaphone' } } },
  actions: {
    grab: { target: c => c.world.things().filter(thing => thing.kind !== 'traveler'), do: c => [fx.must(fx.take(c.who, c.target))] },
    // The Room has a traveler use what they carry, as if they had chosen to.
    feed: { target: c => c.who.contents, do: c => [fx.cue('fed'), fx.use(c.who, c.target)] },
    // The Room has a traveler use one thing twice in one act: each use is judged as its turn comes.
    feast: { target: c => c.who.contents, do: c => [fx.use(c.who, c.target), fx.use(c.who, c.target)] },
  },
  interpret: {
    // `also`: the unasked meaning — a blow — and then the Game's own line; of a traveler it says nothing, and unasked a blow does nothing to one here.
    damage: { also: c => (c.target.kind === 'traveler' ? [] : [fx.say(`{who} hits {target} for ${c.amount}.`)]) },
    // A rule with a use limit: once a Room, for each traveler.
    vitality: { once: 'room', do: c => [fx.say(`{who} feels ${c.amount} better for the ${c.item.name}.`)] },
    // A stock word with targets of its own: a voice that loud breaks glass, and aims at nothing else.
    influence: { do: 'strike', target: 'lantern' },
  },
  free: ['firearm'],
  // A cue of the Game's own that names a stock cue plays that one.
  cues: { fed: 'sad-trombone' },
  messages: { notATarget: '{who} finds no {target} to aim at.', alreadyUsed: 'One {item} is enough for {who}.', cantUse: '{who} has no use for the {item} on {target}.' },
})
