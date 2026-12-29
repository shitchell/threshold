import type { Words } from '..';

/** The server has no dev channel: it was not started for development. */
const noDevChannel: Words<unknown> = () => ['This server was not started with --dev, so it shows nothing to inspect and its clock cannot be advanced. threshold up starts one that does, and so does threshold serve --dev.'];

export default noDevChannel;
