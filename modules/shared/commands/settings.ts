/** The ways a bare word that names both a traveler and another thing a slot could take is taken: by neither, as the thing, as the traveler. */
export const bothAs = ['refused', 'thing', 'traveler'] as const;

export type Both = (typeof bothAs)[number];

const refused: Both = 'refused';

/** The matcher's settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  wordNamingBoth: {
    default: refused,
    meaning:
      'how a typed word with no mark is taken where it names both a traveler and another thing the slot could take: refused takes neither, and the reply prints the form that types each — @name the traveler, %id the thing; thing takes the thing; traveler takes the traveler. A marked word is taken by its mark, whatever this says. Sent with every command list, for the matcher runs where the line is typed',
    oneOf: [...bothAs],
  },
};
