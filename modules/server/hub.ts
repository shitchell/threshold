import { setting } from './config';
import { node, type Node } from './node';
import type { Traveler } from './sessions';

/** The hub: one bare Room where every traveler lands, with one command. */
export class Hub {
  readonly node: Node;
  /** How many times this Room has changed. */
  rev = 0;
  private readonly here: Traveler[] = [];

  constructor(place: Node, code: string) {
    this.node = node({ id: code, type: 'room', tags: ['hub'] }, place);
  }

  arrive(traveler: Traveler): void {
    this.here.push(traveler);
    this.rev += 1;
  }

  view() {
    const hall = { kind: 'hall', realm: setting(this.node, 'realmName'), code: this.node.id, here: this.here.map(({ name }) => ({ name })) };
    return { type: 'view' as const, rev: this.rev, blocks: [hall] };
  }

  commands() {
    return { type: 'commands' as const, rev: this.rev, commands: [{ name: 'look', label: 'look', slots: [] }] };
  }
}
