import { afterEach, expect, it, vi } from 'vitest';
import { PROTOCOL, WireError, decode, encode, messages, type Message } from './index';

type Name = Message['type'];

const samples: { [N in Name]: Extract<Message, { type: N }> } = {
  hello: {
    type: 'hello',
    protocol: PROTOCOL,
    session: { id: 's-ada', secret: 'k-ada' },
    name: 'ada',
    surface: { kind: 'text', role: 'primary', publicView: true, units: 'metric', layout: 'lines' },
  },
  takeover: { type: 'takeover', seq: 1 },
  door: { type: 'door', seq: 2, to: 'trivia' },
  enter: { type: 'enter', seq: 3, to: 'QZKP', as: 'watch', confirm: true },
  act: { type: 'act', seq: 4, name: 'shoot', item: 'pistol-1', target: 'troll', choice: 'B', text: 'saturn' },
  answer: { type: 'answer', seq: 5, yes: true },
  leave: { type: 'leave', seq: 6 },
  setting: { type: 'setting', seq: 7, key: 'units', value: 'imperial' },
  ping: { type: 'ping', seq: 8 },
  dev: { type: 'dev', seq: 9, ask: 'log', code: 'QZKP', last: 2, failed: true },
  welcome: {
    type: 'welcome',
    session: { id: 's-ada', secret: 'k-ada' },
    traveler: { name: 'ada' },
    role: 'primary',
    realm: { name: 'home' },
    diagnostics: 1,
  },
  card: { type: 'card', card: { name: 'Trivia', game: 'trivia', players: [2, 8], answers: [['enter', 'lobby']], keep: 'until-empty', placed: [{ item: 'apple', count: 2 }], carried: [{ item: 'apple', verb: 'consume', free: false, meanings: [{ confers: 'vitality', amount: 20, kind: 'example', effects: [{ effect: 'add', metric: 'guesses', by: 1 }], during: 'guess', once: 'round' }] }], conditions: [], warnings: [], rooms: [] } },
  view: { type: 'view', rev: 41, blocks: [{ kind: 'header', round: 2 }, { kind: 'scores', rows: [['ada', 8]] }] },
  commands: {
    type: 'commands',
    rev: 41,
    wordNamingBoth: 'refused',
    commands: [
      {
        name: 'guess',
        label: 'guess',
        slots: [
          { slot: 'choice', options: [{ id: 'A' }, { id: 'B', name: 'Saturn' }] },
          { slot: 'target', count: 12 },
        ],
      },
      { name: 'leave', label: 'leave', slots: [] },
    ],
  },
  event: {
    type: 'event',
    rev: 41,
    time: 12.5,
    kind: 'add',
    data: { metric: 'score', from: 0, to: 8 },
    words: 'Ada scores.',
    audience: 'room',
  },
  done: { type: 'done', re: 4, accepted: false, reason: { kind: 'spent', words: 'No guesses left.' } },
  ask: { type: 'ask', say: ['The iron door is heavy.', 'Open it?'] },
  diagnostics: {
    type: 'diagnostics',
    entries: [{ level: 'warning', game: 'trivia', code: 'slow-tick', message: 'a tick took 80 ms', hint: 'do less per tick' }],
  },
  bye: { type: 'bye', reason: 'This server speaks protocol 1, and you speak protocol 2.' },
  truth: { type: 'truth', re: 9, about: 'advance', data: { ms: 20000, now: 20000, rooms: [{ code: 'QZKP', from: 6, to: 8 }] } },
};

const text = (value: unknown): string => JSON.stringify(value);

afterEach(() => {
  vi.unstubAllEnvs();
});

it('declares every message of the two tables of ARCH section 5 and the two of the dev channel (TESTING section 2), and not input', () => {
  const fromClient = ['hello', 'takeover', 'door', 'enter', 'act', 'answer', 'leave', 'setting', 'ping', 'dev'];
  const fromServer = ['welcome', 'card', 'view', 'commands', 'event', 'done', 'ask', 'diagnostics', 'bye', 'truth'];
  expect(Object.keys(messages).sort()).toEqual([...fromClient, ...fromServer].sort());
});

it('every message round-trips encode → decode to a deep-equal value', () => {
  for (const name of Object.keys(messages) as Name[]) {
    expect(decode(encode(samples[name])), name).toEqual(samples[name]);
  }
});

it('decodes the bytes of a frame as it decodes its text', () => {
  expect(decode(new TextEncoder().encode(text(samples.done)))).toEqual(samples.done);
});

it('an unknown key survives', () => {
  const newer = { ...samples.act, combo: 3 };
  expect(decode(encode(newer))).toEqual(newer);

  const fromANewerClient = text({ type: 'hello', protocol: PROTOCOL, surface: { kind: 'text', theme: 'dark' }, locale: 'en' });
  expect(decode(fromANewerClient)).toMatchObject({ locale: 'en', surface: { theme: 'dark' } });
});

it('an act with no seq is rejected', () => {
  const noSeq = text({ type: 'act', name: 'guess', choice: 'B' });
  expect(() => decode(noSeq)).toThrow(WireError);
  expect(() => decode(noSeq)).toThrow(/act.*seq/);
  expect(() => encode({ type: 'act', name: 'guess', choice: 'B' } as never)).toThrow(/act.*seq/);

  expect(decode(text({ type: 'act', seq: 1, name: 'guess', choice: 'B' }))).toMatchObject({ seq: 1, choice: 'B' });
});

it('every request after hello is rejected without its seq', () => {
  for (const name of ['takeover', 'door', 'enter', 'act', 'answer', 'leave', 'setting', 'ping', 'dev'] as const) {
    const { seq: _seq, ...rest } = samples[name];
    expect(() => decode(text(rest)), name).toThrow(/seq/);
  }
});

it('a hello with no protocol version is rejected, and one of another version still decodes', () => {
  const { protocol: _protocol, ...rest } = samples.hello;
  expect(() => decode(text(rest))).toThrow(/hello.*protocol/);

  expect(decode(text({ ...samples.hello, protocol: PROTOCOL + 1 }))).toMatchObject({ protocol: PROTOCOL + 1 });
});

it('what is not a declared message is rejected in plain words', () => {
  expect(() => decode(text({ type: 'shout', seq: 1 }))).toThrow(/no message called "shout"/);
  expect(() => decode(text({ seq: 1 }))).toThrow(/names no type/);
  expect(() => decode('guess b')).toThrow(/not JSON/);
});

it('THRESH_WIRE=binary is refused in plain words', () => {
  vi.stubEnv('THRESH_WIRE', 'binary');
  expect(() => encode(samples.ping)).toThrow(/THRESH_WIRE=binary is not built/);
  expect(() => decode(text(samples.ping))).toThrow(/THRESH_WIRE=binary is not built/);
});

it('THRESH_WIRE=json is the wire, and any other value is refused by name', () => {
  vi.stubEnv('THRESH_WIRE', 'json');
  expect(decode(encode(samples.ping))).toEqual(samples.ping);

  vi.stubEnv('THRESH_WIRE', 'xml');
  expect(() => encode(samples.ping)).toThrow(/THRESH_WIRE is "xml".*json/);
});
