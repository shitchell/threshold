/** A Realm, a Place or a Room: one node of the tree, with a bag of shared state that the nodes below it can read. */
export interface Node {
  readonly id: string;
  readonly type: string;
  readonly tags: readonly string[];
  readonly parent: Node | undefined;
  readonly state: Map<string, unknown>;
}

export function node(is: { id: string; type: string; tags?: readonly string[] }, parent?: Node): Node {
  return { id: is.id, type: is.type, tags: is.tags ?? [], parent, state: new Map() };
}

/** What `key` is at `at`: its own value, or else the nearest one up the tree. A node never reads down or sideways. */
export function read(at: Node, key: string): unknown {
  for (let here: Node | undefined = at; here !== undefined; here = here.parent) {
    if (here.state.has(key)) return here.state.get(key);
  }
  return undefined;
}
