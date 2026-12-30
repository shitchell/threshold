/** The surfaces' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  publicView: {
    default: 'auto',
    meaning: "whether a traveler's own surface shows the public view: auto shows it while the Room has no stage; a text client always gets it, and a surface that says which it wants is taken at its word",
    oneOf: ['auto', 'on', 'off'],
  },
};
