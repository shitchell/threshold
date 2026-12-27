/** The dispatcher's setting, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  effectLogUnits: { default: 500, meaning: "how many units of each Room's effect log are kept, the latest last" },
} as const;
