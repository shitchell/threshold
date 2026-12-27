import type { Words } from '..';

/** The clock of the server is the machine's, and nobody can move that. */
const clockNotManual: Words<unknown> = () => ["This server's clock is the machine's and moves by itself. Only a server started with --clock manual can be advanced: threshold up --clock manual."];

export default clockNotManual;
