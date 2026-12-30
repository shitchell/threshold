/** The settings of `rounds`, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  revealBeat: { default: '5s', meaning: 'how long a reveal step shows each answer where the step has no clock of its own; a reveal with no answers holds one beat' },
} as const;
