/** A text of the Game or of the library with `{who}`, `{target}` and `{item}` filled by the names of whom the action is about, what it is aimed at and the item that is used. */
export const filled = (text: string, { who, target, item = '' }: { who: string; target: string; item?: string }) => text.replaceAll('{who}', who).replaceAll('{target}', target).replaceAll('{item}', item);
