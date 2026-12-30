/** The surfaces' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  publicView: {
    default: 'auto',
    meaning: "whether a traveler's own surface shows the public view: auto shows it while the Room has no stage; a text client always gets it, and a surface that says which it wants is taken at its word",
    oneOf: ['auto', 'on', 'off'],
  },
  sealedToldTo: {
    default: 'owner',
    meaning: "who is told at once what a sealed step changes, everyone else being told when the step ends: owner is the traveler whose value it moved, and whoever acted where it moved no traveler's; actor is whoever acted, whoever's value it moved",
    oneOf: ['owner', 'actor'],
  },
  openChangeUnderSeal: {
    default: 'held',
    meaning: 'what becomes of an open change to a value a sealed step still hides: held keeps it back with the seal, from whoever the seal hides the value from, until the step ends; releases makes it release the seal of that one value, so everyone is told both changes',
    oneOf: ['held', 'releases'],
  },
};
