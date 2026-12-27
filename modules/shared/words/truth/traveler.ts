import type { Words } from '..';

type Told = { name: string; room: { code: string; game: string }; presence: string; scopes: { code: string; game: string; values: Record<string, number | boolean> }[] };

/** A traveler as the server holds them: the Room they are in and how, and under it every value each live Room keeps for them. */
const traveler: Words<Told> = ({ name, room, presence, scopes }) => [
  `${name} · in ${room.code} ${room.game} · ${presence}`,
  ...scopes.map(({ code, game, values }) => `  ${code} ${game}  ${Object.entries(values).map(([metric, value]) => `${metric} ${value}`).join(' · ') || '—'}`),
];

export default traveler;
