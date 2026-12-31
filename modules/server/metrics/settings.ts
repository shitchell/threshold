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
  metricDecimals: {
    default: 9,
    meaning: "how many decimals a number read from a metric is brought to — by a rule, by inspect, by a block, by the runner — so that it holds no float noise: after one hit on three hearts health reads 2, and three payments of 0.1 read 0.3. It never reads a value as a bound the value has not reached, and it changes neither what is stored nor what is printed, which displayDecimals owns; -1 reads the number as the arithmetic left it",
  },
};
