import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const threshold = fileURLToPath(new URL('../../bin/threshold', import.meta.url));

interface Reply {
  code: number | null;
  lines: string[];
}

function call(args: string[]): Reply {
  const reply = spawnSync(threshold, args, { encoding: 'utf8' });
  return { code: reply.status, lines: `${reply.stdout}${reply.stderr}`.split('\n').filter((line) => line !== '') };
}

const room = (reply: Reply) => reply.lines.find((line) => line.includes('here:')) ?? '';
const codeOf = (reply: Reply) => / ([A-Z]{4}) · here:/.exec(room(reply))?.[1] ?? '';

describe('a traveler enters a Room as a watcher, through real processes and a real socket', () => {
  const got = {} as Record<'up' | 'ada' | 'cy' | 'bo' | 'after', Reply>;

  beforeAll(() => {
    got.up = call(['up', '--seed', '7', '--fixtures', 'poke']);
    got.ada = call(['do', '--as', 'ada', 'enter poke']);
    got.cy = call(['do', '--as', 'cy', `enter ${codeOf(got.ada)} watch`]);
    got.bo = call(['do', '--as', 'bo', 'enter poke extra']);
    got.after = call(['look', '--as', 'bo']);
  }, 120_000);

  afterAll(() => {
    call(['down']);
  }, 30_000);

  it('cy enters the code of ada’s Room with the word watch: the Room line names ada under here and cy under watching, the last line is the command list, exit code 0', () => {
    expect(got.up.code).toBe(0);
    expect(got.cy.code).toBe(0);
    expect(room(got.cy)).toContain(`poke ${codeOf(got.ada)} · here: ada · watching: cy (you)`);
    expect(got.cy.lines.at(-1)).toMatch(/^commands: /);
  });

  it('bo types another word there: refused in one line that names the form, exit code 1, and he is still in the hub', () => {
    expect(got.bo.code).toBe(1);
    expect(got.bo.lines).toHaveLength(1);
    expect(got.bo.lines[0]).toMatch(/enter <.+> \[<watch\|confirm>\]/);
    expect(room(got.after)).toMatch(/hub [A-Z]{4} · here: bo \(you\)/);
  });
});
