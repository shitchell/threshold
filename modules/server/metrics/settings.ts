/** The metrics' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  displayDecimals: {
    default: 0,
    meaning: "how many decimals are kept when an amount translated to a Game's own scale is shown — health as hearts; an amount above zero never shows as zero, and a quantity with a unit is not touched",
  },
  scoreFraction: {
    default: 'kept',
    meaning: "what becomes of an amount that is not whole when a rule adds it to the built-in score or sets the score to it — a watcher's half vote: kept writes it as it is, and nothing is rounded; refused fails the write as not-whole, as every other count does. A count a Game declares and a budget take no fraction under either",
    oneOf: ['kept', 'refused'],
  },
};
