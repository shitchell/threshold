/** The dispatcher's settings, declared as ARCHITECTURE.md section 4's table declares a setting: name, default, meaning. */
export const declared = {
  effectLogUnits: { default: 500, meaning: "how many units of each Room's effect log are kept, the latest last" },
  followOnBudget: { default: 1000, meaning: 'how many follow-ons one unit may run; one more is a bug of the Game, and the whole unit is undone' },
  strictRules: { default: false, meaning: 'every rule is asked twice, and two different lists of effects are a diagnostic that names the rule; THRESH_STRICT=1 switches it on' },
  noHealthWhenPlayBegins: {
    default: 'eliminate',
    meaning: "what becomes of one who plays and has no health as the Room's play begins — a `start`, or a `rematch` — where health matters in the Game: eliminate raises `eliminate` about them once, as an entry does, so nobody plays on at no health; play raises nothing there, and they play until a write brings their health to none again",
    oneOf: ['eliminate', 'play'],
  },
  triggersWhenEnterRefused: {
    default: 'checked',
    meaning: "what becomes of the triggers whose test is true already of one who comes in, where the Game's `on.enter` is refused or throws and the entry stands: checked raises them all the same, so one who comes in at no health is put out as the door warned; skipped raises none of them, and each raises when its test next becomes true — the one built in with vitality when a write brings their health to none again",
    oneOf: ['checked', 'skipped'],
  },
};
