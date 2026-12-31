/** One item as a line names it: its name, and the id of the one real thing it is. */
export const one = ({ id, name }: { id: string; name: string }): string => `${name} (${id})`;

/** A list of items in one line; `nothing` where there is none. */
export const several = (items: readonly { id: string; name: string }[]): string => (items.length === 0 ? 'nothing' : items.map(one).join(' · '));
