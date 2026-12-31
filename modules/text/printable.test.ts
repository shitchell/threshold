import { describe, expect, it } from 'vitest';
import { printable } from './printable';

describe('printable: a line as the text client prints it', () => {
  it('each control character — U+0000 to U+001F, and U+007F — is its escape, six characters to read', () => {
    const controls = [...Array.from({ length: 0x20 }, (_, code) => code).filter((code) => code !== 0x0a), 0x7f];
    for (const code of controls) {
      expect(printable(`a${String.fromCharCode(code)}b`)).toBe(`a\\u${code.toString(16).padStart(4, '0')}b`);
    }
    expect(printable('No Game or Room "\u001fnowhere" here')).toBe('No Game or Room "\\u001fnowhere" here');
    expect(printable('\u001f\u001f\u007f')).toBe('\\u001f\\u001f\\u007f');
  });

  it('the newline, which ends a line, is left', () => {
    expect(printable('one\ntwo\n')).toBe('one\ntwo\n');
  });

  it('nothing else of a line changes: not a mark, a letter of another script, a backslash, or six characters that read as an escape', () => {
    const line = 'LAN · hub AHXS — “é” 日本 🎲 ~ \\ \\u001f \u0080\u00a0 here: ada (you)';
    expect(printable(line)).toBe(line);
    expect(printable(printable('a\u001fb'))).toBe('a\\u001fb');
  });
});
