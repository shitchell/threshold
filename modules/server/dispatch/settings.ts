/** The dispatcher's settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  effectLogUnits: { default: 500, meaning: "how many units of each Room's effect log are kept, the latest last" },
  followOnBudget: { default: 1000, meaning: 'how many follow-ons one unit may run; one more is a bug of the Game, and the whole unit is undone' },
  strictRules: { default: false, meaning: 'every rule is asked twice, and two different lists of effects are a diagnostic that names the rule; THRESH_STRICT=1 switches it on' },
} as const;
