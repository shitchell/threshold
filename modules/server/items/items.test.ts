import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { carry, insideOf, inventoryOf, mailboxOf, mint, mover, noItems, readItems, WORLD, type Definition, type Items } from '.';
import { verbs } from './verb';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const stock = readItems(`${root}library`);
const odd = readItems(`${root}tests/fixtures/library/odd`);

describe('the catalogue: one definition an item, read from the library by folder', () => {
  it('the four items of library/items load, with nothing to report', () => {
    expect([...stock.definitions.keys()]).toEqual(['apple', 'lantern', 'megaphone', 'pistol']);
    expect(stock.diagnostics).toEqual([]);
  });

  it('a tag implies others: an apple is a fruit and so food, and a lantern is neither', () => {
    expect(stock.definitions.get('apple')?.tags).toEqual(expect.arrayContaining(['apple', 'fruit', 'food']));
    expect(stock.definitions.get('lantern')?.tags).toEqual(['lantern', 'light']);
  });

  it('volume is what the dimensions hold, in litres', () => {
    expect(stock.definitions.get('apple')?.volume).toBeCloseTo(0.512, 9);
    expect(stock.definitions.get('lantern')?.volume).toBeCloseTo(3.6, 9);
  });

  it('a definition with an unknown key and an unknown verb loads with one warning: the key is kept, and the affordance is inert', () => {
    const whistle = odd.definitions.get('whistle');
    expect(whistle?.written.origin).toBe('a fairground');
    expect(whistle?.affordances).toEqual([{ verb: 'juggle', confers: { influence: 1 }, inert: true }]);
    expect(odd.diagnostics.map(({ level, code }) => `${level} ${code}`)).toEqual(['warning item-unknown-verb']);
    expect(odd.diagnostics[0]?.message).toContain('juggle');
  });

  it('an affordance whose verb the server knows is not inert', () => {
    expect(stock.definitions.get('apple')?.affordances).toEqual([{ verb: 'consume', confers: { vitality: 20 }, inert: false }]);
  });

  it('a folder that holds no library has no items, and nothing to report', () => {
    expect(readItems(`${root}no-such-folder`)).toEqual({ definitions: new Map(), diagnostics: [] });
  });
});

describe('a verb owns its mechanics', () => {
  it('consume uses the instance up', () => {
    expect(verbs.get('consume')?.({})).toEqual({ usedUp: true });
  });

  it('shoot spends one loaded round, and with none loaded it is refused', () => {
    expect(verbs.get('shoot')?.({ loaded: 2 })).toEqual({ state: { loaded: 1 } });
    expect(verbs.get('shoot')?.({ loaded: 0 })).toEqual({ refused: 'empty' });
  });
});

const bag: Definition = { ...(stock.definitions.get('lantern') as Definition), id: 'bag', name: 'bag', tags: ['bag'], container: { accepts: ['food'], capacity: 1 } };
const definitions = new Map([...stock.definitions, ['bag', bag]]);
const laid = (): Items => {
  const items = noItems();
  mint(items, new Map(), definitions, { apple: { item: 'apple' }, lantern: { item: 'lantern' }, pistol: { item: 'pistol' }, spot: {}, ghost: { item: 'no-such-item' } });
  return items;
};
const moves = (given: Partial<Parameters<typeof mover>[0]> = {}) => mover({ definitions, capacity: 4, cap: 0, givesCount: true, game: 'armoury', day: 0, acquires: true, ...given });
const where = (items: Items) => Object.fromEntries([...items.instances.values()].map(({ id, in: container }) => [id, container]));

describe('every instance is in exactly one container, and moving is the only way it changes hands', () => {
  it('minting makes one instance for each placed item the library defines, in the world, and counts each type from 1', () => {
    const items = laid();
    expect(where(items)).toEqual({ 'apple-1': WORLD, 'lantern-1': WORLD, 'pistol-1': WORLD });
    const minted = new Map<string, number>();
    mint(items, minted, definitions, { one: { item: 'apple' } });
    mint(items, minted, definitions, { other: { item: 'apple' }, at: { item: 'bag', at: 'cellar' } });
    expect(items.instances.get('apple-2')).toEqual({ id: 'apple-2', type: 'apple', state: {}, in: WORLD, stock: true });
    expect(items.instances.get('bag-1')?.at).toBe('cellar');
  });

  it('a new pistol starts with the state its definition gives, and that state is its own', () => {
    const pistol = laid().instances.get('pistol-1');
    expect(pistol?.state).toEqual({ loaded: 6 });
    if (pistol !== undefined) pistol.state.loaded = 0;
    expect(stock.definitions.get('pistol')?.state).toEqual({ loaded: 6 });
  });

  it("of two takes of the one apple the second finds nothing lying there, and the apple is the first taker's alone", () => {
    const items = laid();
    expect(moves().take(items, 'ada', 'apple-1')).toMatchObject({ outcome: 'applied', reason: 'taken' });
    expect(moves().take(items, 'bo', 'apple-1')).toMatchObject({ outcome: 'not-applicable', reason: 'not-lying-here' });
    expect(where(items)).toEqual({ 'apple-1': inventoryOf('ada'), 'lantern-1': WORLD, 'pistol-1': WORLD });
  });

  it('a take that does not fit fails, and so does every take where the Game answers acquire with na: the item stays', () => {
    const items = laid();
    moves().take(items, 'ada', 'lantern-1');
    expect(moves().take(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'failed', reason: 'does-not-fit' });
    expect(moves({ acquires: false }).take(items, 'bo', 'pistol-1')).toMatchObject({ outcome: 'not-applicable', reason: 'acquire-na' });
    expect(where(items)['pistol-1']).toBe(WORLD);
  });

  it('a give that does not fit waits in the mailbox, and claim moves it once there is room', () => {
    const items = laid();
    moves().take(items, 'ada', 'lantern-1');
    expect(moves().give(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'applied', reason: 'mailed' });
    expect(where(items)['pistol-1']).toBe(mailboxOf('ada'));
    expect(moves().claim(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'failed', reason: 'does-not-fit' });
    expect(where(items)['pistol-1']).toBe(mailboxOf('ada'));
    expect(moves().drop(items, 'ada', 'lantern-1', 'porch')).toMatchObject({ outcome: 'applied', reason: 'dropped' });
    expect(items.instances.get('lantern-1')).toMatchObject({ in: WORLD, at: 'porch' });
    expect(moves().claim(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'applied', reason: 'claimed' });
    expect(where(items)).toEqual({ 'apple-1': WORLD, 'lantern-1': WORLD, 'pistol-1': inventoryOf('ada') });
  });

  it('a give that fits goes into the inventory; one of what another traveler holds fails; a claim of what does not wait fails', () => {
    const items = laid();
    expect(moves().give(items, 'ada', 'apple-1')).toMatchObject({ outcome: 'applied', reason: 'given' });
    expect(moves().give(items, 'bo', 'apple-1')).toMatchObject({ outcome: 'failed', reason: 'held-by-another' });
    expect(moves().give(items, 'ada', 'apple-1')).toMatchObject({ outcome: 'not-applicable', reason: 'already-theirs' });
    expect(moves().claim(items, 'bo', 'apple-1')).toMatchObject({ outcome: 'failed', reason: 'not-in-mailbox' });
    expect(where(items)['apple-1']).toBe(inventoryOf('ada'));
  });

  it("at the cap a take out of the stock fails and the item stays; the cap is each traveler's, each Game's and each day's, and what was dropped is no stock", () => {
    const items = laid();
    mint(items, new Map([['apple', 1]]), definitions, { second: { item: 'apple' }, third: { item: 'apple' } });
    const capped = (given = {}) => moves({ cap: 1, capacity: 40, ...given });
    capped().take(items, 'ada', 'apple-1');
    expect(capped().take(items, 'ada', 'lantern-1')).toMatchObject({ outcome: 'failed', reason: 'mint-cap' });
    expect(where(items)['lantern-1']).toBe(WORLD);
    capped().drop(items, 'ada', 'apple-1', undefined);
    expect(capped().take(items, 'ada', 'apple-1').outcome).toBe('applied');
    expect(capped().take(items, 'bo', 'lantern-1').outcome).toBe('applied');
    expect(capped({ game: 'cellar' }).take(items, 'ada', 'pistol-1').outcome).toBe('applied');
    expect(capped().take(items, 'ada', 'apple-2')).toMatchObject({ outcome: 'failed', reason: 'mint-cap' });
    expect(capped({ day: 1 }).take(items, 'ada', 'apple-2').outcome).toBe('applied');
    expect(capped({ day: 1 }).take(items, 'ada', 'apple-3')).toMatchObject({ outcome: 'failed', reason: 'mint-cap' });
    expect(where(items)).toMatchObject({ 'apple-2': inventoryOf('ada'), 'apple-3': WORLD });
  });

  it('a give out of the stock counts against the cap of whoever it is given to: at the cap it fails and the item stays, in no mailbox; what was dropped is no stock', () => {
    const items = laid();
    const capped = (given = {}) => moves({ cap: 1, capacity: 40, ...given });
    expect(capped().give(items, 'ada', 'apple-1')).toMatchObject({ outcome: 'applied', reason: 'given' });
    expect(capped().give(items, 'ada', 'lantern-1')).toMatchObject({ outcome: 'failed', reason: 'mint-cap', data: { to: 'ada', item: 'lantern-1', cap: 1 } });
    expect(capped().take(items, 'ada', 'lantern-1')).toMatchObject({ outcome: 'failed', reason: 'mint-cap' });
    expect(where(items)['lantern-1']).toBe(WORLD);
    expect(capped({ capacity: 0 }).give(items, 'bo', 'lantern-1')).toMatchObject({ outcome: 'applied', reason: 'mailed' });
    expect(capped({ capacity: 0 }).give(items, 'bo', 'pistol-1')).toMatchObject({ outcome: 'failed', reason: 'mint-cap' });
    expect(where(items)).toEqual({ 'apple-1': inventoryOf('ada'), 'lantern-1': mailboxOf('bo'), 'pistol-1': WORLD });
    capped().drop(items, 'ada', 'apple-1', undefined);
    expect(capped().give(items, 'ada', 'apple-1')).toMatchObject({ outcome: 'applied', reason: 'given' });
    expect(capped({ day: 1 }).give(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'applied', reason: 'given' });
  });

  it('where only a take counts, a give is under no cap and adds nothing to the count', () => {
    const items = laid();
    const taken = moves({ cap: 1, capacity: 40, givesCount: false });
    expect(taken.give(items, 'ada', 'apple-1')).toMatchObject({ outcome: 'applied', reason: 'given' });
    expect(taken.take(items, 'ada', 'lantern-1').outcome).toBe('applied');
    expect(taken.take(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'failed', reason: 'mint-cap' });
    expect(taken.give(items, 'ada', 'pistol-1')).toMatchObject({ outcome: 'applied', reason: 'given' });
    expect(items.taken.get('ada')).toEqual({ armoury: { day: 0, count: 1 } });
  });

  it('a move fails where the one it is taken from does not hold it, or the one it goes to is no container; and otherwise it is in the other', () => {
    const items = laid();
    moves().take(items, 'ada', 'apple-1');
    expect(moves().move(items, 'apple-1', inventoryOf('bo'), inventoryOf('cy'))).toMatchObject({ outcome: 'failed', reason: 'not-held' });
    expect(moves().move(items, 'apple-1', inventoryOf('ada'), insideOf('lantern-1'))).toMatchObject({ outcome: 'failed', reason: 'not-a-container' });
    expect(moves().move(items, 'apple-1', inventoryOf('ada'), undefined)).toMatchObject({ outcome: 'failed', reason: 'not-a-container' });
    expect(where(items)['apple-1']).toBe(inventoryOf('ada'));
    expect(moves().move(items, 'apple-1', inventoryOf('ada'), inventoryOf('bo'))).toMatchObject({ outcome: 'applied', reason: 'moved' });
    expect(where(items)['apple-1']).toBe(inventoryOf('bo'));
  });

  it('a container is a capability of an instance: it takes what it accepts, as far as its capacity by volume, and never itself', () => {
    const items = laid();
    const minted = new Map([['apple', 1]]);
    mint(items, minted, definitions, { bag: { item: 'bag' }, second: { item: 'apple' } });
    const all = moves({ capacity: 40 });
    for (const id of ['bag-1', 'apple-1', 'apple-2', 'pistol-1']) all.take(items, 'ada', id);
    expect(all.move(items, 'apple-1', inventoryOf('ada'), insideOf('bag-1'))).toMatchObject({ outcome: 'applied', reason: 'moved' });
    expect(all.move(items, 'pistol-1', inventoryOf('ada'), insideOf('bag-1'))).toMatchObject({ outcome: 'failed', reason: 'not-accepted' });
    expect(all.move(items, 'apple-2', inventoryOf('ada'), insideOf('bag-1'))).toMatchObject({ outcome: 'failed', reason: 'does-not-fit' });
    expect(all.move(items, 'bag-1', inventoryOf('ada'), insideOf('bag-1'))).toMatchObject({ outcome: 'failed', reason: 'into-itself' });
    expect(where(items)).toMatchObject({ 'apple-1': insideOf('bag-1'), 'apple-2': inventoryOf('ada'), 'bag-1': inventoryOf('ada'), 'pistol-1': inventoryOf('ada') });
  });

  it('what a traveler holds goes with them to another Room — inventory, mailbox, what a bag of theirs holds, and the count of what they had out of the stock, taken or given — and nothing else does', () => {
    const from = laid();
    const to = noItems();
    mint(from, new Map(), definitions, { bag: { item: 'bag' } });
    const all = moves({ capacity: 40, cap: 5 });
    all.take(from, 'ada', 'bag-1');
    all.take(from, 'ada', 'apple-1');
    all.move(from, 'apple-1', inventoryOf('ada'), insideOf('bag-1'));
    moves({ capacity: 0 }).give(from, 'ada', 'pistol-1');
    carry(from, to, 'ada');
    expect(where(to)).toEqual({ 'apple-1': insideOf('bag-1'), 'pistol-1': mailboxOf('ada'), 'bag-1': inventoryOf('ada') });
    expect(where(from)).toEqual({ 'lantern-1': WORLD });
    expect(to.taken.get('ada')).toEqual({ armoury: { day: 0, count: 3 } });
    expect(from.taken.size).toBe(0);
  });
});
