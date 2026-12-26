import { z } from 'zod';
import { role, session } from '../fields';

/** The first message of a connection: which protocol it speaks, who it is, and what kind of surface it is. */
export const hello = z.looseObject({
  type: z.literal('hello'),
  protocol: z.int(),
  /** Absent on first contact. */
  session: session.optional(),
  name: z.string().optional(),
  surface: z.looseObject({
    kind: z.enum(['text', 'browser', 'stage']),
    /** The role asked for. */
    role: role.optional(),
    publicView: z.boolean().optional(),
    units: z.enum(['metric', 'imperial']).optional(),
    layout: z.string().optional(),
  }),
});

export type Hello = z.infer<typeof hello>;
