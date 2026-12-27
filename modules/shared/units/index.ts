/** What a quantity measures. Its number is stored in the metric unit: seconds, kilograms, litres, metres. */
export type Dimension = 'time' | 'mass' | 'volume' | 'length';

/** A duration or a physical quantity, as it is stored. */
export type Quantity = { dimension: Dimension; value: number };

/** A viewer's setting. */
export type System = 'metric' | 'imperial';

/** The units a declaration may be written in, largest first within a dimension, each with its size in the stored unit. */
const written: Record<string, { dimension: Dimension; size: number }> = {
  d: { dimension: 'time', size: 86400 },
  h: { dimension: 'time', size: 3600 },
  min: { dimension: 'time', size: 60 },
  s: { dimension: 'time', size: 1 },
  kg: { dimension: 'mass', size: 1 },
  L: { dimension: 'volume', size: 1 },
  m: { dimension: 'length', size: 1 },
};

const declaration = new RegExp(`^(\\d+(?:\\.\\d+)?)(${Object.keys(written).join('|')})$`);

/** A string that carries its unit — `'20s'`, `'10min'`, `'25kg'`, `'40L'`, `'1000m'` — as its metric number. Anything else is not a quantity. */
export function parse(text: string): Quantity | undefined {
  const [, number, unit] = declaration.exec(text) ?? [];
  const known = unit === undefined ? undefined : written[unit];
  if (number === undefined || known === undefined) return undefined;
  return { dimension: known.dimension, value: Number(number) * known.size };
}

/** The unit a mass or a volume is shown in, with the stored amount that makes one of it. A pound is the avoirdupois pound; a gallon is the US gallon. */
const shown = {
  mass: { metric: { unit: 'kg', size: 1 }, imperial: { unit: 'lb', size: 0.45359237 } },
  volume: { metric: { unit: 'L', size: 1 }, imperial: { unit: 'gal', size: 3.785411784 } },
};

const METRES_IN_AN_INCH = 0.0254;
const INCHES_IN_A_FOOT = 12;

/** A stored quantity in a viewer's units: `1.8 m`, `5 ft 11 in`, `10min`. Time is the same for both. */
export function format(quantity: Quantity, system: System): string {
  const { dimension, value } = quantity;
  if (value < 0) return `-${format({ dimension, value: -value }, system)}`;
  if (dimension === 'time') return duration(value);
  if (dimension === 'length') return system === 'metric' ? `${amount(value)} m` : feet(value);
  const { unit, size } = shown[dimension][system];
  return `${amount(value / size)} ${unit}`;
}

/** A number to two decimals at most. An amount above zero that would round to zero keeps its first digit instead. */
function amount(value: number): string {
  const rounded = Number(value.toFixed(2));
  return rounded === 0 && value > 0 ? value.toPrecision(1) : String(rounded);
}

/** Feet and whole inches, without the part that is zero; under half an inch, inches alone. */
function feet(metres: number): string {
  const inches = metres / METRES_IN_AN_INCH;
  const whole = Math.round(inches);
  if (whole === 0) return `${amount(inches)} in`;
  const parts = [
    [Math.floor(whole / INCHES_IN_A_FOOT), 'ft'],
    [whole % INCHES_IN_A_FOOT, 'in'],
  ] as const;
  return parts.flatMap(([count, unit]) => (count === 0 ? [] : [`${count} ${unit}`])).join(' ');
}

/** Days, hours, minutes and seconds as a declaration writes them, without the parts that are zero. */
function duration(seconds: number): string {
  let hundredths = Math.round(seconds * 100);
  if (hundredths === 0) return `${amount(seconds)}s`;
  const parts: string[] = [];
  for (const [unit, { dimension, size }] of Object.entries(written)) {
    if (dimension !== 'time') continue;
    const count = unit === 's' ? hundredths / 100 : Math.floor(hundredths / (size * 100));
    hundredths -= count * size * 100;
    if (count > 0) parts.push(`${count}${unit}`);
  }
  return parts.join(' ');
}
