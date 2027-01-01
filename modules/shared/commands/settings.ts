/** The ways a bare word that names both a traveler and another thing a slot could take is taken: by neither, as the thing, as the traveler. */
export const bothAs = ['refused', 'thing', 'traveler'] as const;

export type Both = (typeof bothAs)[number];

const refused: Both = 'refused';

/** What a bare word that only starts a traveler's name names in a slot that takes a traveler and a thing: nobody, or the traveler. */
export const partAs = ['nobody', 'traveler'] as const;

export type Part = (typeof partAs)[number];

const nobody: Part = 'nobody';

/** The matcher's settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  wordNamingBoth: {
    default: refused,
    meaning:
      'how a typed word with no mark is taken where it names both a traveler and another thing the slot could take: refused takes neither, and the reply prints the form that types each — @name the traveler, %id the thing; thing takes the thing; traveler takes the traveler. A marked word is taken by its mark, whatever this says. Sent with every command list, for the matcher runs where the line is typed',
    oneOf: [...bothAs],
  },
  partOfAName: {
    default: nobody,
    meaning:
      "what a typed word with no mark names where it only starts the name of a traveler, in a slot that takes a traveler and another thing — one that knows both, among its options, the sender's own and what a blow took out of it: nobody — there a traveler is named by their whole name alone, for a wrong aim spends an item and cannot be taken back, and a word that starts the names of travelers and of nothing else is of no target; traveler — the traveler whose name it starts, as in a slot of travelers alone. A part of a thing's name names the thing, whatever this says. Read at the Room each time a command list is made there, and sent with the list as the mark `wholeNames` of each such slot, for the matcher runs where the line is typed",
    oneOf: [...partAs],
  },
};
