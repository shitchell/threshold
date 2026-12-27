import type { Words } from '..';
import { format } from '../../units';

type Told = { ms: number; now: number; rooms: { code: string; from: number; to: number }[] };

/** The clock moved: by how much, what it reads now, and each Room that changed on the way, from which rev to which. */
const advance: Words<Told> = ({ ms, now, rooms }, viewer) => {
  const time = (milliseconds: number) => format({ dimension: 'time', value: milliseconds / 1000 }, viewer.units);
  const changed = rooms.length === 0 ? 'no Room changed' : rooms.map(({ code, from, to }) => `${code} r${from} → r${to}`).join(' · ');
  return [`advanced ${time(ms)} · clock ${time(now)} · ${changed}`];
};

export default advance;
