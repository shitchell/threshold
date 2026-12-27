import { found } from '../../shared/words/found';

/** What one transaction reads and writes. It reads what it has written itself. */
export interface Transaction {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  delete(key: string): void;
}

/** Where everything the server keeps is kept. One committed unit is one transaction: durable as a whole or not at all. */
export interface Store {
  /** What `key` holds, or nothing. */
  get(key: string): unknown;
  /** The keys that start with `prefix`, in order. */
  keys(prefix: string): string[];
  /** Runs `unit` as one transaction: everything it wrote and deleted is kept, or, where it throws, none of it. */
  transaction<Result>(unit: (tx: Transaction) => Result): Result;
}

/** A new store of the kind the setting `store` names. A kind is one file of this folder, named after it. */
export async function openStore(kind: string): Promise<Store> {
  const open = await found(`store ${kind}`, [kind], () => import(`./${kind}.ts`));
  if (typeof open !== 'function') throw new Error(`store ${kind} has a file whose default export does not open a store`);
  return (open as () => Store)();
}
