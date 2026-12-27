import type { Store } from './index';

/** Marks a key that a transaction deleted. */
const gone = Symbol('deleted');

/** The store that lives in this process: a restart forgets everything. */
export default function memory(): Store {
  const kept = new Map<string, unknown>();
  return {
    get: (key) => kept.get(key),
    keys: (prefix) => [...kept.keys()].filter((key) => key.startsWith(prefix)).sort(),
    transaction: (unit) => {
      const written = new Map<string, unknown>();
      const result = unit({
        get: (key) => (written.has(key) ? (written.get(key) === gone ? undefined : written.get(key)) : kept.get(key)),
        set: (key, value) => void written.set(key, value),
        delete: (key) => void written.set(key, gone),
      });
      for (const [key, value] of written) {
        if (value === gone) kept.delete(key);
        else kept.set(key, value);
      }
      return result;
    },
  };
}
