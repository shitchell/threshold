import { parse } from '../../shared/units';

/** The items' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  mintPerTravelerPerDay: { default: 100, meaning: "how many real items one traveler may take out of one Game's declared stock in a day; 0 is no cap" },
  mintCapCounts: {
    default: 'take-and-give',
    meaning:
      "what counts against mintPerTravelerPerDay: take-and-give counts an item of a Room's stock that a traveler takes and one the Room gives them, and at the cap either fails and the item stays; take counts only what they take, so a Game that gives its stock out is under no cap",
    oneOf: ['take-and-give', 'take'],
  },
  inventoryCapacity: { default: '40L', meaning: "the size of every traveler's inventory, as a volume; a smaller value never ejects what is carried" },
  library: { default: 'library', meaning: 'the folder of shared content, from where the server is installed: under it, items/ holds one folder an item, and materials/, pieces/ and cues/ one folder each of theirs' },
  aimAtSelf: { default: false, meaning: 'whether a use that takes an aim — a shot — offers its user among its targets, where the meaning names no targets of its own' },
};

/** A volume as a setting writes it — `40L` — in litres; nothing where it is no volume. */
export function litres(written: string): number | undefined {
  const read = parse(written);
  return read?.dimension === 'volume' ? read.value : undefined;
}
