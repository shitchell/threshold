import { z } from 'zod';
import { count, role, session } from '../fields';

/** The server's answer to `hello`. A stage belongs to no session, so it gets no session, traveler or role. */
export const welcome = z.looseObject({
  type: z.literal('welcome'),
  session: session.optional(),
  traveler: z.looseObject({ name: z.string() }).optional(),
  /** The role granted, which may not be the one asked for. */
  role: role.optional(),
  realm: z.looseObject({ name: z.string() }),
  /** How many load diagnostics the server holds. */
  diagnostics: count,
});

export type Welcome = z.infer<typeof welcome>;
