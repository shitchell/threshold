import type { Diagnostics } from '../../shared/wire/messages/diagnostics';

/** One load error or warning: a level, a Game if it is about one, a code, a message and a hint. */
export type Diagnostic = Diagnostics['entries'][number];

/** The one list every load error and warning is kept in, so that any client can read it and not only the log. */
export interface DiagnosticList {
  add(...entries: Diagnostic[]): void;
  entries(): readonly Diagnostic[];
}

export function diagnosticList(): DiagnosticList {
  const kept: Diagnostic[] = [];
  return {
    add: (...entries) => void kept.push(...entries),
    entries: () => kept,
  };
}
