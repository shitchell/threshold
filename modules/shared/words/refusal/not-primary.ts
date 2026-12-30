import type { Words } from '..';

/** What was sent came from a surface that does not control: a companion of its session, or a stage. */
const notPrimary: Words<{ surface: string }> = ({ surface }) => [
  surface === 'stage' ? 'A stage shows a Room and controls nothing.' : 'Another surface of this session is in control, and only it can act: takeover takes control here.',
];

export default notPrimary;
