import type { Words } from '..';

/** What happened while the viewer was away, under its heading: one event beside the heading, several each on a line of its own below it. */
const backlog: Words<{ events: string[] }> = ({ events }) => {
  const [only] = events;
  if (only === undefined) return [];
  return events.length === 1 ? [`since you last looked: ${only}`] : ['since you last looked:', ...events.map((event) => `  ${event}`)];
};

export default backlog;
