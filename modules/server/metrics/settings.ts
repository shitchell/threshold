/** The metrics' settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  displayDecimals: {
    default: 0,
    meaning: "how many decimals are kept when an amount translated to a Game's own scale is shown — health as hearts; an amount above zero never shows as zero, and a quantity with a unit is not touched",
  },
} as const;
