/** The conditions' settings: one family, `conditions.<id>`, a member for each condition of the library. */
export const families = {
  conditions: {
    default: 'off',
    oneOf: ['on', 'off'],
    meaning: "the Realm's policy for one carried condition, as conditions.<id>: on makes it act in every Game that does not refuse it; off leaves it dormant wherever a Game does not honour it (v0:D41)",
  },
};
