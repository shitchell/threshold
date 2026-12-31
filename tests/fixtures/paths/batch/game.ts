import { budget, flag, fx, game, int } from 'threshold'

// A Game for the dispatcher's own tests: one action for each way an effect, and a rule, can end.
// An effect the server has no file for: what a rule hands back by hand, or an effect of a newer contract.
const levitate = { effect: 'levitate' } as unknown as ReturnType<typeof fx.say>

export default game({
  world: { kind: 'hall' },
  room: { many: true },
  state: { pokes: 0, title: 'batch', notes: {} as Record<string, string> },
  metrics: { coins: budget({ start: 1 }), ready: flag(), keys: int() },
  actions: {
    gain: { do: c => [fx.add(c.who, 'score', 2)] },
    miss: { do: c => [fx.add(c.target, 'score', 1), fx.say('after the miss, {who}')] },
    spend: { do: c => [fx.add(c.who, 'coins', -1)] },
    insist: { do: c => [fx.add(c.who, 'score', 1), fx.must(fx.add(c.target, 'score', 1))] },
    greet: { do: c => [fx.once(fx.say('the first one here')), fx.onceEach(c.who, fx.add(c.who, 'keys', 1))] },
    rally: { do: c => [...c.world.travelers.map(each => fx.add(each, 'score', 1)), fx.once(fx.say('the first rally'))] },
    hand: { do: c => c.world.travelers.map(each => fx.onceEach(each, fx.add(each, 'keys', 1))) },
    claim: { do: c => [fx.once(fx.add(c.who, 'keys', 1), fx.say('{who} is the first to claim'))] },
    arm: { do: c => [fx.set(c.who, 'ready', true)] },
    fire: { when: c => c.who.ready, refusal: 'Arm first.', do: c => [fx.add(c.who, 'score', 10)] },
    note: { do: c => [fx.patch({ pokes: c.state.pokes + 1, notes: { [c.who.name]: 'was here' } })] },
    retitle: { do: () => [fx.patch({ title: 3 } as never)] },
    shelve: { do: c => [fx.patch({ notes: new Set([c.who.name]) } as never)] },
    whisper: { do: c => [fx.say('only for you', c.who), fx.say('for the one beside you', c.who.opponent)] },
    count: { do: c => [fx.say(`pokes ${c.state.pokes} · notes ${Object.keys(c.state.notes).join(',')} · here ${c.world.travelers.map(each => each.name).join(',')}`)] },
    no: { do: c => [fx.add(c.who, 'score', 5), fx.refuse('Not today.')] },
    boom: { do: () => { throw new Error('the rule broke') } },
    scribble: { do: c => { (c.state as { pokes: number }).pokes = 99; return [] } },
    hurt: { do: c => [fx.add(c.who, 'score', 1), levitate] },
    maim: { do: c => [fx.add(c.who, 'score', 1), fx.attempt(fx.add(c.who, 'keys', 1), levitate)] },
    later: { do: (async () => { throw new Error('too late') }) as never },
    raw: { do: c => [{ effect: 'say', text: 'made by hand', to: c.who } as never] },
  },
})
