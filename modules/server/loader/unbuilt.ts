import type { Def, Thing, World } from './shape';

/**
 * Step 4 of the loader: the typed pieces that are not built. A Game that uses one is refused, naming the piece and
 * its trigger, so that nothing typed is ever silently ignored.
 */

/** One piece that is not built: its name, what would have it built, and whether a definition uses it. */
export interface Unbuilt {
  piece: string;
  /** What has it built: an event, for a piece v0 leaves out; a milestone, for one that a later milestone of v0 builds. */
  trigger: string;
  used: (def: Def, eliminate: unknown) => boolean;
}

const worlds = (def: Def): World[] => [def.world, def.views?.stage, def.views?.phone, def.views?.desktop].filter((world) => world !== undefined);

const things = (def: Def): Thing[] =>
  worlds(def).flatMap((world) => [
    ...Object.values(world.things ?? {}),
    ...(world.kind === 'side-view' ? Object.values(world.legend).filter((entry) => typeof entry !== 'string') : []),
  ]);

/** Whether a state piece of that name is anywhere in the Game's state. */
function holdsPiece(state: unknown, piece: string): boolean {
  if (typeof state !== 'object' || state === null) return false;
  if ((state as { piece?: unknown }).piece === piece) return true;
  return Object.values(state).some((held) => holdsPiece(held, piece));
}

const kind = (name: string) => (def: Def) => worlds(def).some((world) => world.kind === name);
const onThing = (key: 'holds' | 'count' | 'every') => (def: Def) => things(def).some((thing) => thing[key] !== undefined);
const conditions = (def: Def) => Object.values(def.conditions ?? {}).filter((condition) => typeof condition === 'object');

const afterV0 = "after v0's suite";
const teamGame = 'the first team Game';
const cardGame = 'the first card Game';
const declaresOne = 'the first Game that declares one';

/** The piece `eliminate: 'respawn'`, by the name it is refused under. */
export const RESPAWN = "eliminate: 'respawn'";

/** What v0 does not build (ARCHITECTURE.md section 9), then what a later milestone of v0 builds (section 11). */
export const unbuilt: Unbuilt[] = [
  { piece: 'a first-person world', trigger: afterV0, used: kind('first-person') },
  { piece: 'an arena world', trigger: afterV0, used: kind('arena') },
  { piece: 'teams', trigger: teamGame, used: (def) => def.teams !== undefined },
  { piece: 'rounds.bestOf', trigger: teamGame, used: (def) => def.rounds?.bestOf !== undefined },
  { piece: 'rounds.wonBy', trigger: teamGame, used: (def) => def.rounds?.wonBy !== undefined },
  { piece: 'the round clock (rounds.lasts, rounds.onTimeout)', trigger: teamGame, used: (def) => def.rounds?.lasts !== undefined || def.rounds?.onTimeout !== undefined },
  { piece: 'deck()', trigger: cardGame, used: (def) => holdsPiece(def.state, 'deck') },
  { piece: 'choose, in an action', trigger: cardGame, used: (def) => Object.values(def.actions ?? {}).some((action) => action.choose !== undefined) },
  { piece: 'holds, on a thing', trigger: declaresOne, used: onThing('holds') },
  { piece: 'count, on a thing', trigger: declaresOne, used: onThing('count') },
  { piece: 'every, on a thing', trigger: declaresOne, used: onThing('every') },
  { piece: 'items.lend', trigger: declaresOne, used: (def) => def.items?.lend !== undefined },
  { piece: 'items.prize', trigger: declaresOne, used: (def) => def.items?.prize !== undefined },
  { piece: 'acquire.limit', trigger: declaresOne, used: (def) => typeof def.core?.acquire === 'object' },
  { piece: 'drift, on a metric', trigger: declaresOne, used: (def) => Object.values(def.metrics ?? {}).some((metric) => metric.opts.drift !== undefined) },
  { piece: 'while, on a condition', trigger: declaresOne, used: (def) => conditions(def).some((condition) => condition.while !== undefined) },

  { piece: 'turns', trigger: 'milestone M3', used: (def) => def.turns !== undefined },
  { piece: 'board()', trigger: 'milestone M3', used: (def) => holdsPiece(def.state, 'board') },
  { piece: "enter: 'seat'", trigger: 'milestone M3', used: (def) => def.core?.enter === 'seat' },
  { piece: 'a side-view world', trigger: 'milestone M4', used: kind('side-view') },
  { piece: RESPAWN, trigger: 'milestone M4', used: (_, eliminate) => eliminate === 'respawn' },
  { piece: "eliminate: 'out-until-next-round'", trigger: 'milestone M4', used: (_, eliminate) => eliminate === 'out-until-next-round' },
  { piece: 'a pace given as a length of time, on a condition', trigger: 'milestone M4', used: (def) => conditions(def).some((condition) => /^\d/.test(condition.pace ?? '')) },
  { piece: 'a placards world', trigger: 'milestone M5', used: (def) => def.world?.kind === 'placards' },
];

/** What a later milestone builds and whose absence leaves every rule intact: the Game loads, with a warning. */
export const builtLater: Unbuilt[] = [
  { piece: "features: ['exchange']", trigger: 'milestone M5', used: (def) => def.features?.includes('exchange') === true },
  { piece: 'a placards view', trigger: 'milestone M5', used: (def) => [def.views?.stage, def.views?.phone, def.views?.desktop].some((view) => view?.kind === 'placards') },
];
