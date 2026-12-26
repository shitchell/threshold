import { messages, type Message } from './messages';

/** What one WebSocket frame holds. */
export type Frame = string | Uint8Array;

/** A frame or a value that is not a declared message, or a wire that is not built. Its message is plain words. */
export class WireError extends Error {}

/** The wire that `THRESH_WIRE` names: `json`, which it also is when nothing is named. */
export function wireFormat(): keyof typeof formats {
  const named = (typeof process === 'undefined' ? undefined : process.env.THRESH_WIRE) ?? 'json';
  if (named === 'json') return named;
  if (named === 'binary') {
    throw new WireError('THRESH_WIRE=binary is not built: this wire speaks JSON only. Unset THRESH_WIRE, or set it to json.');
  }
  throw new WireError(`THRESH_WIRE is ${JSON.stringify(named)}, and it can only be json or binary.`);
}

const formats = {
  json: {
    write: (message: Message): Frame => JSON.stringify(message),
    read: (frame: Frame): unknown => {
      try {
        return JSON.parse(typeof frame === 'string' ? frame : new TextDecoder().decode(frame));
      } catch {
        throw new WireError('this frame is not JSON');
      }
    },
  },
};

function declared(value: unknown): Message {
  const type = (value as { type?: unknown } | null)?.type;
  if (typeof type !== 'string') throw new WireError('this message names no type');
  if (!Object.hasOwn(messages, type)) throw new WireError(`there is no message called ${JSON.stringify(type)}`);

  const checked = messages[type as Message['type']].safeParse(value);
  if (!checked.success) {
    const faults = checked.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new WireError(`this ${type} is not as declared: ${faults.join('; ')}`);
  }
  return checked.data;
}

/** Makes the frame of one declared message. */
export function encode(message: Message): Frame {
  return formats[wireFormat()].write(declared(message));
}

/** Reads one frame as the declared message it holds. */
export function decode(frame: Frame): Message {
  return declared(formats[wireFormat()].read(frame));
}
