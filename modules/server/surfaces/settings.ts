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
  eliminationUnderSeal: {
    default: 'held',
    meaning: "what becomes of an elimination brought about by a change a sealed step still hides — the hurt that took the last health, or a sealed rule's own eliminate: held keeps back with that change everything the elimination does, told at once to whoever was told the change and to everyone else when the step ends; releases makes it release the seal of that change and of the value it moved, so everyone is told the change and then the elimination",
    oneOf: ['held', 'releases'],
  },
};
