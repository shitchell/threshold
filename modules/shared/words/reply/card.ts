import type { Words } from '..';
import type { Card, Live, Warning } from '../../wire/messages/card';

/** A warning in one line. */
export const warned = ({ raise, metric, value }: Warning): string => `warning: ${raise} is raised about you as you enter — your ${metric} is ${value}`;

const live = ({ code, status, playing, watching }: Live): string => `${code} ${status} · ${playing} playing${watching === 0 ? '' : ` · ${watching} watching`}`;

/** The door card: name, blurb and seats; the six answers; this traveler's warnings; the live Rooms; and how to go in. */
const card: Words<Card['card']> = ({ name, game, blurb, players: [min, max], answers, keep, warnings, rooms }) => {
  const confirm = warnings.length === 0 ? '' : ' confirm';
  const codes = rooms.length === 0 ? [] : [`enter <code>${confirm}`, 'enter <code> watch'];
  return [
    `DOOR ${name}${name === game ? '' : ` (${game})`} · ${min === max ? `${min} players` : `${min}–${max} players`} · Room kept ${keep.replaceAll('-', ' ')}`,
    ...(blurb === undefined ? [] : [`  ${blurb}`]),
    `  ${answers.map(([moment, answer]) => `${moment} ${answer}`).join(' · ')}`,
    ...warnings.map((warning) => `  ${warned(warning)}`),
    ...(rooms.length === 0 ? ['  no live Room: entering opens one'] : rooms.map((room) => `  Room ${live(room)}`)),
    `  then: ${[`enter ${game}${confirm}`, ...codes].join(' · ')}`,
  ];
};

export default card;
