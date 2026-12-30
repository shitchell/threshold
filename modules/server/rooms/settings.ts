import { parse } from '../../shared/units';

/** The Rooms' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  grace: { default: '30s', meaning: "how long a disconnected surface keeps its place before its traveler is away and the spine's away rule applies" },
  textLease: { default: '120s', meaning: 'how long a one-shot text session keeps its seat after its last command; each command renews it' },
  textAllowance: { default: '10s', meaning: 'how late a step or turn clock starts for a traveler on a text surface' },
} as const;

/** A duration as a setting writes it — `30s`, `2min` — in milliseconds; nothing where it is no duration. */
export function milliseconds(written: string): number | undefined {
  const read = parse(written);
  return read?.dimension === 'time' ? read.value * 1000 : undefined;
}
