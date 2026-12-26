import { z } from 'zod';

/** A whole number from 0 up: a client's `seq`, a Room's `rev`, a count of things. */
export const count = z.int().nonnegative();

/** A session's id and its secret. The server mints both on first contact. */
export const session = z.looseObject({ id: z.string(), secret: z.string() });

/** The role a connection asks for in `hello` and is granted in `welcome`. A stage has none. */
export const role = z.enum(['primary', 'companion']);
