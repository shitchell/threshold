/** A control character: U+0000 to U+001F but the newline, which ends a line, and U+007F. A terminal shows none of them, and acts on some. */
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/g;

/** A line as it is printed: each control character in it as its escape — `\u001f`, six characters to read — and nothing else of it changed. */
export function printable(line: string): string {
  return line.replace(CONTROL, (each) => `\\u${each.charCodeAt(0).toString(16).padStart(4, '0')}`);
}
