import type { Words } from '..';
import type { Card, Carried, Meaning } from '../../wire/messages/card';
import type { Live, Warning } from '../../wire/messages/card';

type Door = Pick<Card['card'], 'health' | 'placed' | 'carried' | 'conditions'>;

/** A number of the door: two decimals at most, and never a float's noise. */
const shown = (value: number): string => String(Number(value.toFixed(2)));

/** One effect of a dry run: `guesses +1`, `score = 3`, `health −1`; any other effect by its name. */
function effect({ effect: name, metric, by, value }: NonNullable<Meaning['effects']>[number]): string {
  const moved = typeof by === 'number' ? `${by < 0 ? '−' : '+'}${shown(Math.abs(by))}` : `to ${by}`;
  if (name === 'add' && metric !== undefined) return `${metric} ${moved}`;
  if (name === 'set' && metric !== undefined) return `${metric} = ${String(value)}`;
  if (name === 'heal') return `health ${moved}`;
  if (name === 'hurt') return `health ${typeof by === 'number' ? `−${shown(by)}` : moved}`;
  return name;
}

const STOCK: Record<string, (amount: string) => string> = {
  hurt: (amount) => `by ${amount}`,
  heal: (amount) => `by ${amount}`,
  strike: (amount) => `with ${amount}`,
  weigh: (amount) => `${amount} more`,
};

/** What one conferral means behind the door, in a few words. */
function meant({ kind, word = '', on, amount, effects = [], materials = [], confers, during, once }: Meaning): string {
  const when = [...(during === undefined ? [] : [`during ${during}`]), ...(once === undefined ? [] : [`once a ${once}`])].join(', ');
  const tail = when === '' ? '' : ` (${when})`;
  if (kind === 'example') return `for example: ${effects.length === 0 ? 'nothing' : effects.map(effect).join(', ')}${tail}`;
  if (kind === 'rule') return `by a rule of the Game${tail}`;
  if (kind === 'stock') return `${word}s${on === undefined ? '' : ` a ${on}`}${Object.hasOwn(STOCK, word) ? ` ${STOCK[word]?.(shown(amount))}` : ''}${tail}`;
  if (kind === 'afflict') return `afflicts ${confers}${tail}`;
  if (kind === 'nothing') return `${confers} means nothing here`;
  const kinds = [...new Set(materials.map(({ of }) => of))];
  return kinds.map((of) => `the ${of}'s material decides: ${materials.filter((each) => each.of === of).map(({ name, breaks }) => `${name} ${breaks ? 'shatters' : 'holds'}`).join(', ')}`).join(' · ');
}

/** One use of a carried item in one line: `apple   consume → for example: guesses +1 (during guess, once a round)`. */
export function use({ item, verb, aim, free, refused, meanings }: Carried): string {
  const means = refused === undefined ? `${meanings.map(meant).join(' · ')}${free ? ' · costs nothing here' : ''}` : `refused here: ${refused}`;
  return `${item.padEnd(7)} ${verb}${aim === undefined || refused !== undefined ? '' : ` <${aim.join('|')}>`} → ${means}`;
}

/** What is at stake behind the door, in sentences: what could be gained and lost, and whose health it is. */
export function stakes({ health, placed }: Pick<Door, 'health' | 'placed'>): string {
  const gain = placed.length === 0 ? [] : [`To gain: ${placed.map(({ item, count }) => `${count} ${item}`).join(', ')}.`];
  const lose = health?.mode === 'real' ? ['To lose: your real health.'] : [];
  const matters = health === undefined ? 'Health does not matter here.' : `Health matters here: ${shown(health.ceiling)} at most, ${health.mode === 'real' ? 'real — what happens to it follows you out' : 'borrowed — nothing of it follows you out'}.`;
  return [...(gain.length + lose.length === 0 ? ['Nothing to gain or lose.'] : [...gain, ...lose]), matters].join(' ');
}

/** Under the stakes: a line for each use of each carried item, then one for each condition that acts there. */
export function meanings({ carried, conditions }: Pick<Door, 'carried' | 'conditions'>): string[] {
  const honoured = conditions.map(({ name, pace, confers }) => `honours ${name} — each ${pace}: ${Object.entries(confers).map(([key, amount]) => `${key} ${shown(amount)}`).join(', ') || 'nothing'}`);
  return [...carried.map(use), ...honoured];
}

/** A warning in one line. */
export const warned = ({ raise, metric, value }: Warning): string => `warning: ${raise} is raised about you as you enter — your ${metric} is ${value}`;

const live = ({ code, status, playing, watching }: Live): string => `${code} ${status} · ${playing} playing${watching === 0 ? '' : ` · ${watching} watching`}`;

/** The door card: name, blurb and seats; the six answers; what is at stake; what each carried item means and the conditions that act; this traveler's warnings; the live Rooms; and how to go in. */
const card: Words<Card['card']> = ({ name, game, blurb, players: [min, max], answers, keep, warnings, rooms, ...door }) => {
  const confirm = warnings.length === 0 ? '' : ' confirm';
  const codes = rooms.length === 0 ? [] : [`enter <code>${confirm}`, 'enter <code> watch'];
  return [
    `DOOR ${name}${name === game ? '' : ` (${game})`} · ${min === max ? `${min} players` : `${min}–${max} players`} · Room kept ${keep.replaceAll('-', ' ')}`,
    ...(blurb === undefined ? [] : [`  ${blurb}`]),
    `  ${answers.map(([moment, answer]) => `${moment} ${answer}`).join(' · ')}`,
    `  ${stakes(door)}`,
    ...meanings(door).map((line) => `  ${line}`),
    ...warnings.map((warning) => `  ${warned(warning)}`),
    ...(rooms.length === 0 ? ['  no live Room: entering opens one'] : rooms.map((room) => `  Room ${live(room)}`)),
    `  then: ${[`enter ${game}${confirm}`, ...codes].join(' · ')}`,
  ];
};

export default card;
