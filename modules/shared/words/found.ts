/** A piece's name is its file's name: letters, digits and hyphens. So a name that came off the wire can never spell a path to another file. */
const plain = /^[A-Za-z0-9][A-Za-z0-9-]*$/;

/**
 * How a registry finds a piece: by its file, so that adding a piece adds a file and edits none. `load` is the
 * registry's own `import()` of the file that `names` spell, written there so that the path is relative to the registry;
 * the piece is that file's default export.
 */
export async function found(piece: string, names: readonly string[], load: () => Promise<unknown>): Promise<unknown> {
  if (!names.every((name) => plain.test(name))) throw new Error(`${piece} is not the name of a piece`);
  const file = await load().catch((cause: unknown) => {
    throw new Error(`${piece} has no file that loads`, { cause });
  });
  return (file as { default?: unknown }).default;
}
