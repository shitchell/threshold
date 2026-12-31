/** How one effect ended, and the condition of its file that decided it. */
export interface Ended {
  outcome: 'applied' | 'not-applicable' | 'failed';
  reason: string;
}

/** One effect as the log keeps it. */
export interface Recorded extends Ended {
  effect: string;
  /** The rule that returned it: `actions.<name>` for a Game's action, `own.<name>` for what a spine does itself. */
  rule: string;
  /** What its words are built from: texts and numbers, never what a rule handed over as it came. */
  data: Record<string, unknown>;
  /** The Game's own wording, where it gave one. */
  words?: string;
  /** The one traveler who is told of it, by their name; where there is none, the whole Room is. */
  only?: string;
  /** Of a `raise`: the ids of the things its follow-on is about, which `data` names. */
  about?: { who?: string; target?: string };
  /** Whom a sealed action is about, where a spine raised the action that did this sealed: one traveler is told of it at once — whose value it moved, or this one, as `surfaces` decides — and everyone else when the Room's sealed changes are released. */
  sealed?: string;
  /** The effect of the same unit whose result raised the action that did this: the write that brought health to none, of the `eliminate` it raised; a rule's own `eliminate`, of what `on.eliminate` adds. Where a seal holds that one back, `surfaces` decides what becomes of this. */
  after?: Recorded;
  /** For an effect that holds a group: how each effect of the group ended, as far as the group went. */
  group?: Recorded[];
  /** It applied, and was undone with the follow-on it was part of, which failed. */
  undone?: true;
}

export const failed = (record: Recorded) => record.outcome === 'failed';

/** How an effect that holds a group ended: failed where an effect of the group did, and applied otherwise. */
export function grouped(group: Recorded[]): Omit<Recorded, 'effect' | 'rule'> {
  return { ...(group.some(failed) ? { outcome: 'failed', reason: 'group-failed' } : { outcome: 'applied', reason: 'group-applied' }), data: {}, group };
}

/** The record that says why this one ended as it did: itself, or the effect of its group that stopped it. */
export function decider(record: Recorded): Recorded {
  const inner = record.group?.find(failed) ?? (record.outcome === 'applied' ? undefined : record.group?.find((each) => each.outcome === 'not-applicable'));
  return inner === undefined ? record : decider(inner);
}
