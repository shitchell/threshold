import { travelerId } from '../../shared/ids';
import type { Block } from '../../shared/view';
import { line as conditionsLine } from '../conditions/policy';
import { setting } from '../config';
import type { Row } from '../dispatch/table';
import type { Room } from '../rooms';
import type { Traveler } from '../sessions';
import type { Shown, Value } from './kind';
import type { Sheet } from './sheet';

/** One line of a status block: a HUD module by its name, its value as its kind shows it, and the module's options. */
export type Line = Shown & { name: string; decimals?: number; style?: string } & Record<string, unknown>;

/**
 * The HUD modules of a Game that are metrics, one line each, for one traveler: health where vitality matters, each
 * metric the Game declares, then `score` and `height` once something has written them. The Game's `hud` says of each:
 * `false` omits it, a string is its named style, an object its options, which go with the line.
 */
export function lines(sheet: Sheet, row: Row | undefined, carried: Record<string, Value> | undefined, decimals: number): Line[] {
  const held: Line[] = [];
  for (const entry of sheet.entries.values()) {
    if (!entry.shows || entry.module === false) continue;
    const stored = entry.where === 'room' ? row?.values[entry.key] : carried?.[entry.key];
    if (stored === undefined) continue;
    const shown = entry.kind.shown(stored, entry.at);
    const options = typeof entry.module === 'string' ? { style: entry.module } : typeof entry.module === 'object' && entry.module !== null ? entry.module : {};
    held.push({ ...options, name: entry.name, ...shown, ...(shown.of === undefined ? {} : { decimals }) });
  }
  return held;
}

/** The status block of a traveler who plays in a Room: their own values there, one line per HUD module, and last the conditions they carry, unless the Game's `hud` omits them. None, where there is no line. */
export function status(room: Room, traveler: Traveler): Block[] {
  if (room.present.get(traveler) !== 'playing') return [];
  const held = lines(room.sheet, room.things.get(travelerId(traveler.name)), room.carried.get(traveler.name), setting(room.node, 'displayDecimals'));
  const conditions = room.game.def?.hud?.conditions === false ? undefined : conditionsLine(room, traveler.name);
  if (conditions !== undefined) held.push(conditions);
  return held.length === 0 ? [] : [{ kind: 'status', lines: held }];
}
