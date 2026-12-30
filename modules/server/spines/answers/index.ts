import { readdirSync } from 'node:fs';

/** The six core moments, in the order the loader prints them. */
export const moments = ['enter', 'exit', 'eliminate', 'acquire', 'vitality', 'resolve'] as const;

export type Moment = (typeof moments)[number];

/** A spine's answer where the Game must say: the loader refuses the Game until `core` does. */
export const WRITE_IT = 'WRITE IT';

/**
 * What one spine answers to the six core moments, as data: the table above `Core` in the contract.
 * An answer is one of the words `core` takes, `WRITE_IT`, or a word of the spine's own where `core` has none.
 */
export interface SpineAnswers {
  /** Its answers when it is the Game's only spine. */
  alone: Record<Moment, string>;
  /** How long it keeps a Room, unless the Game's `room.keep` says. */
  keep: 'until-empty' | 'until-resolved' | 'forever';
  /** Whether it has several Rooms at once, or one that everyone joins, unless the Game's `room.many` says. */
  many: boolean;
  /** What it answers in place of a world's own answer, when it runs over a world. */
  overWorld?: Partial<Record<Moment, string>>;
  /** What it answers instead, alone, once the Game's vitality is other than `na`. */
  withVitality?: Partial<Record<Moment, string>>;
  /** One who comes to play after play began takes a seat at once, and the spine holds them out until its next round. */
  late?: true;
}

/**
 * The answers of every spine that is built, by the word a Game names it with (`rounds`, or a world's `kind`).
 * A spine is one file of this folder, named after it: adding a spine adds a file and edits none.
 */
export async function builtSpines(): Promise<Record<string, SpineAnswers>> {
  const names = readdirSync(new URL('.', import.meta.url))
    .filter((file) => /^[a-z-]+\.ts$/.test(file) && file !== 'index.ts')
    .map((file) => file.slice(0, -'.ts'.length))
    .sort();
  const spines: Record<string, SpineAnswers> = {};
  for (const name of names) spines[name] = ((await import(new URL(`./${name}.ts`, import.meta.url).href)) as { default: SpineAnswers }).default;
  return spines;
}
