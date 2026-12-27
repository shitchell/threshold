import type { z } from 'zod';
import { act } from './act';
import { answer } from './answer';
import { ask } from './ask';
import { bye } from './bye';
import { card } from './card';
import { commands } from './commands';
import { dev } from './dev';
import { diagnostics } from './diagnostics';
import { done } from './done';
import { door } from './door';
import { enter } from './enter';
import { event } from './event';
import { hello } from './hello';
import { leave } from './leave';
import { ping } from './ping';
import { setting } from './setting';
import { takeover } from './takeover';
import { truth } from './truth';
import { view } from './view';
import { welcome } from './welcome';

const fromClient = { hello, takeover, door, enter, act, answer, leave, setting, ping, dev };
const fromServer = { welcome, card, view, commands, event, done, ask, diagnostics, bye, truth };

/** Every message of the wire, under the name its `type` carries. */
export const messages = { ...fromClient, ...fromServer };

type Declared<Table extends Record<string, z.ZodType>> = { [Name in keyof Table]: z.infer<Table[Name]> }[keyof Table];

export type ClientMessage = Declared<typeof fromClient>;
export type ServerMessage = Declared<typeof fromServer>;
export type Message = ClientMessage | ServerMessage;
