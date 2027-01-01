import { describe, expect, it } from 'vitest';
import { travelerId } from '../ids';
import { match, takesBoth, type Command, type Option, type Slot } from './index';

/** A traveler as a slot holds them: the id of their thing, and their name. */
const traveler = (name: string): Option => ({ id: travelerId(name), name });
const bo = traveler('bo');
const bea = traveler('bea');
const lantern: Option = { id: 'lantern-1', name: 'lantern' };
const barrel: Option = { id: 'barrel-1', name: 'barrel' };
const bucket: Option = { id: 'bucket-1', name: 'bucket' };
const shoot = (slot: Omit<Slot, 'slot'>): Command[] => [{ name: 'shoot', label: 'shoot', slots: [{ slot: 'target', ...slot }] }];
const at = (option: Option) => ({ act: { name: 'shoot', target: option.id } });
const noTarget = (word: string) => ({ refusal: { kind: 'unknown', word, expected: 'target' } });

describe('a slot that takes a traveler by their whole name alone', () => {
  it('names nobody by a part of a name: a word that starts the name of one traveler, or of two, is of no target there', () => {
    expect(match('shoot b', shoot({ options: [bo, lantern], wholeNames: true }))).toMatchObject(noTarget('b'));
    expect(match('shoot b', shoot({ options: [bo, bea, lantern], wholeNames: true }))).toMatchObject(noTarget('b'));
    expect(match('shoot be', shoot({ options: [bo, bea, lantern], wholeNames: true }))).toMatchObject(noTarget('be'));
  });

  it('still takes the whole name, in any case, bare or with the mark of a traveler — and a mark with a part of the name names nobody, as in any slot', () => {
    const slot = shoot({ options: [bo, bea, lantern], wholeNames: true });
    expect(match('shoot bo', slot)).toEqual(at(bo));
    expect(match('shoot BO', slot)).toEqual(at(bo));
    expect(match('shoot @bo', slot)).toEqual(at(bo));
    expect(match('shoot bea', slot)).toEqual(at(bea));
    expect(match('shoot @b', slot)).toMatchObject(noTarget('@b'));
  });

  it('names a thing by a part of its name, as any slot does', () => {
    expect(match('shoot lan', shoot({ options: [bo, lantern], wholeNames: true }))).toEqual(at(lantern));
    expect(match('shoot b', shoot({ options: [lantern, barrel], wholeNames: true }))).toEqual(at(barrel));
    expect(match('shoot b', shoot({ options: [lantern, barrel, bucket], wholeNames: true }))).toEqual({ refusal: { kind: 'ambiguous', word: 'b', candidates: [barrel, bucket] } });
  });

  it('makes no aim of what any slot refuses: a word that starts the name of a traveler and of a thing is refused as either, and takes neither', () => {
    const slot: Omit<Slot, 'slot'> = { options: [bo, barrel, lantern] };
    const refused = { refusal: { kind: 'ambiguous', word: 'b', candidates: [bo, barrel] } };
    expect(match('shoot b', shoot(slot))).toEqual(refused);
    expect(match('shoot b', shoot({ ...slot, wholeNames: true }))).toEqual(refused);
  });
});

describe('a slot that is not so marked', () => {
  it("takes a part of a traveler's name: the one traveler it starts is named, and two are refused as either", () => {
    expect(match('shoot b', shoot({ options: [bo, lantern] }))).toEqual(at(bo));
    expect(match('shoot b', shoot({ options: [bo] }))).toEqual(at(bo));
    expect(match('shoot b', shoot({ options: [bo, bea] }))).toEqual({ refusal: { kind: 'ambiguous', word: 'b', candidates: [bo, bea] } });
  });
});

describe('whether a slot takes a traveler and a thing', () => {
  it("is said of what it knows — its options, the sender's own and what a blow took out of it: a traveler and another thing among them", () => {
    expect(takesBoth({ slot: 'target', options: [bo, lantern] })).toBe(true);
    expect(takesBoth({ slot: 'target', options: [bo], gone: [lantern] })).toBe(true);
    expect(takesBoth({ slot: 'target', options: [bo], own: [lantern] })).toBe(true);
    expect(takesBoth({ slot: 'target', options: [lantern], own: [bo] })).toBe(true);
  });

  it('is not said of a slot of travelers alone, of one of things alone, of one that only counts its options, or of free text', () => {
    expect(takesBoth({ slot: 'target', options: [bo, bea] })).toBe(false);
    expect(takesBoth({ slot: 'target', options: [lantern, barrel], gone: [bucket] })).toBe(false);
    expect(takesBoth({ slot: 'target', count: 12 })).toBe(false);
    expect(takesBoth({ slot: 'text' })).toBe(false);
  });
});
