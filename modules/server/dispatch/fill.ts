/** A text of the Game with `{who}` and `{target}` filled by the names of whom the action is about. */
export const filled = (text: string, { who, target }: { who: string; target: string }) => text.replaceAll('{who}', who).replaceAll('{target}', target);
