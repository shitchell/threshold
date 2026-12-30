import { describe, expect, it } from 'vitest';
import { freshHome, world } from '../../tests/support/in-process';
import { runFile } from './scenario';
import { parse } from './scenario/parse';

const codeOf = (lines: string[]) => / ([A-Z]{4}) · here:/.exec(lines.join('\n'))?.[1] ?? '';

describe('watch and stage: two surfaces that follow and cannot act', () => {
  it('watch --as ada --timeout 0s: the view of her session and takeover as the one command, exit code 0; her own next command is primary still', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['surfaces'] });
    await threshold('do', '--as', 'ada', 'enter surfaces', 'poke');
    const watched = await threshold('watch', '--as', 'ada', '--timeout', '0s');
    expect(watched.code).toBe(0);
    expect(watched.lines.join('\n')).toMatch(/here: ada \(you\)/);
    expect(watched.lines.join('\n')).toMatch(/score 1$/m);
    expect(watched.lines.at(-1)).toBe('commands: takeover');
    expect((await threshold('do', '--as', 'ada', 'poke')).lines).toContain('score 1 → 2');
  });

  it('stage <code> --timeout 0s: the public view of the Room and no command, exit code 0; a code of no live Room is refused in words, exit code 1; no code is a usage error', async () => {
    const { threshold } = world({ games: ['hub'], fixtures: ['surfaces'] });
    const code = codeOf((await threshold('do', '--as', 'ada', 'enter surfaces', 'poke')).lines);
    const shown = await threshold('stage', code, '--timeout', '0s');
    expect(shown.code).toBe(0);
    expect(shown.lines.join('\n')).toMatch(new RegExp(`surfaces ${code} · here: ada$`, 'm'));
    expect(shown.lines.join('\n')).not.toContain('score');
    expect(shown.lines.at(-1)).toBe('commands: —');
    const none = await threshold('stage', 'NOPE', '--timeout', '0s');
    expect(none.code).toBe(1);
    expect(none.lines.join('\n')).toContain('No live Room "NOPE"');
    expect((await threshold('stage')).code).toBe(2);
  });

  it('do as a companion: with another surface of the session in control, a command is refused in words that name takeover, and do takeover takes control', async () => {
    const { threshold, connect: open, home, url } = world({ games: ['hub'], fixtures: ['surfaces'] });
    await threshold('do', '--as', 'ada', 'enter surfaces');
    const { connect } = await import('../shared/client');
    const { readProfile } = await import('./files');
    const held = await connect(open(), { session: readProfile(home, 'ada').servers[url]?.session, name: 'ada', surface: { kind: 'text', role: 'primary' } });
    expect(held.welcome.role).toBe('primary');
    const refused = await threshold('do', '--as', 'ada', 'poke');
    expect(refused.code).toBe(1);
    expect(refused.lines.join('\n')).toMatch(/takeover.*· commands: takeover$/);
    const all = await threshold('look', '--as', 'ada', '--all');
    expect(all.lines.join('\n')).toMatch(/poke.*takeover/);
    expect((await threshold('do', '--as', 'ada', 'takeover', 'poke')).code).toBe(0);
    expect(held.commands()?.commands.map((command) => command.name)).toEqual(['takeover']);
  });
});

describe("the runner's surface lines", () => {
  const run = (text: string) => runFile('typed.scn', text, { home: freshHome(), stem: 'typed', processes: false });

  it('name:companion> and name:companion! are a step sent from the companion of that name, stage! one sent from a stage; a stage line that must be accepted is no line', () => {
    const read = parse('ada> look\nada:companion! poke\nada:companion> takeover\nstage! poke\n  + stage\n');
    expect('steps' in read ? read.steps.map((step) => (step.kind === 'command' ? [step.name, step.surface, step.accepted, step.command] : [])) : read).toEqual([
      ['ada', undefined, true, 'look'],
      ['ada', 'companion', false, 'poke'],
      ['ada', 'companion', true, 'takeover'],
      ['stage', 'stage', false, 'poke'],
    ]);
    expect(parse('stage> poke\n')).toMatchObject({ line: 1, refused: expect.stringContaining('stage! ') });
    expect(parse('stage:companion! poke\n')).toMatchObject({ line: 1 });
    expect(parse('what is this\n')).toMatchObject({ refused: expect.stringMatching(/name:companion.*stage!.*\\#/) });
  });

  it("a companion's act that the server accepts fails the line that says it must be refused", async () => {
    const ran = await run('games hub surfaces\nada> enter surfaces\nada:companion> takeover\nada:companion! poke\n  @ ada.score = 0\n');
    expect(ran.verdict).toBe('FAIL');
    expect(ran.lines[0]).toMatch(/^FAIL typed\.scn:4 .*was accepted/);
  });

  it('a companion of a name that has no session, and a stage before any traveler has a Room, fail in words', async () => {
    const lone = await run('games hub surfaces\nada:companion! poke\n  + takeover\n');
    expect(lone.lines[0]).toMatch(/^FAIL typed\.scn:2 .*ada sends a command first/);
    const bare = await run('games hub surfaces\nstage! poke\n  + stage\n');
    expect(bare.lines[0]).toMatch(/^FAIL typed\.scn:2 .*no traveler has sent a command yet/);
  });

  it("can under a companion's line and under a stage's reads the list that surface was sent, the line that fails names the surface, and no traveler called stage is made", async () => {
    const companion = await run('games hub surfaces\nada> enter surfaces\nada:companion! poke\n  can poke\n');
    expect(companion.lines[0]).toMatch(/^FAIL typed\.scn:4 .*but ada:companion can: takeover$/);
    const stage = await run('games hub surfaces\nada> enter surfaces\nstage! poke\n  can poke\n');
    expect(stage.lines[0]).toMatch(/^FAIL typed\.scn:4 .*but stage can: nothing$/);
    const read = await run('games hub surfaces\nada> enter surfaces\nstage! poke\n  cannot poke\n  @ stage.room = none\n');
    expect(read.lines[0]).toMatch(/^FAIL typed\.scn:5 .*the server holds no traveler stage$/);
  });

  it('a restart ends the surfaces the runner held: the next line of a companion opens one anew', async () => {
    const ran = await run('games hub surfaces\nada> enter surfaces\nada:companion! poke\nrestart\nada> look\nada:companion! look\n  + takeover\n');
    expect(ran.lines).toEqual(['ok   typed.scn    5 steps · 1 asserts']);
  });
});
