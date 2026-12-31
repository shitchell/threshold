import { parse } from '../../shared/units';

/** The items' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  mintPerTravelerPerDay: { default: 100, meaning: "how many real items one traveler may take out of one Game's declared stock in a day; 0 is no cap" },
  inventoryCapacity: { default: '40L', meaning: "the size of every traveler's inventory, as a volume; a smaller value never ejects what is carried" },
  library: { default: 'library', meaning: 'the folder of shared content, from where the server is installed: under it, items/ holds one folder an item' },
} as const;

/** A volume as a setting writes it — `40L` — in litres; nothing where it is no volume. */
export function litres(written: string): number | undefined {
  const read = parse(written);
  return read?.dimension === 'volume' ? read.value : undefined;
}
