import type { Words } from '..';

/** The commands that are not listed because they would be refused now, one on a line, each with why it would be. */
const hidden: Words<{ commands: { label: string; reason: string }[] }> = ({ commands }) => commands.map(({ label, reason }) => `not now: ${label} — ${reason}`);

export default hidden;
