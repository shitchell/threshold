import { describe, expect, it } from 'vitest';
import { world } from '../../../../tests/support/in-process';

/** Trivia on the real server, ada and bo in one Room that has started, through the real text client; `stage` prints what a stage of the Room is shown now. */
async function started() {
  const { threshold } = world({ games: ['hub', 'trivia'] });
  const as = (name: string) => (typed: string) => threshold('do', '--as', name, typed);
  const code = / lobby ([A-Z]{4}) /.exec((await as('ada')('enter trivia')).lines.join('\n'))?.[1] ?? '';
  await as('bo')(`enter ${code}`);
  await as('ada')('start');
  const stage = async () => (await threshold('stage', code, '--timeout', '0s')).lines;
  return { ada: as('ada'), bo: as('bo'), stage };
}

describe('what a stage is shown of a round', () => {
  it('the question, its cards and the scoreboard while a poll runs, and nobody’s picks', async () => {
    const { stage } = await started();

    const shown = await stage();

    expect(shown).toContain('ROUND 1 of 5 · guess · 20s · 20s left');
    expect(shown).toContain('  A Jupiter · B Saturn · C Uranus · D Neptune   (glass)');
    expect(shown).toContain('scores: ada 0 · bo 0');
    expect(shown.join('\n')).not.toContain('you picked');
  });

  it('a score that a right pick moved stays as it was on the stage until the step ends, and is there with the reveal', async () => {
    const { ada, bo, stage } = await started();

    expect((await ada('guess B')).lines).toContain('score 0 → 20');
    const sealed = await stage();
    await bo('guess C');
    const revealed = await stage();

    expect(sealed).toContain('scores: ada 0 · bo 0');
    expect(sealed.join('\n')).not.toContain('you picked');
    expect(revealed).toContain('REVEAL  B Saturn · ada B right +20 · bo C');
    expect(revealed).toContain('scores: ada 20 · bo 0');
  });

  it('a stage held open through an ask is told and shown how many have answered and no word of an answer; at the reveal it is shown each answer with its author', async () => {
    const { threshold, holding } = world({ games: ['hub', 'party-prompt'] });
    const as = (name: string) => (typed: string) => threshold('do', '--as', name, typed);
    const code = / lobby ([A-Z]{4}) /.exec((await as('ada')('enter party-prompt')).lines.join('\n'))?.[1] ?? '';
    await as('bo')(`enter ${code}`);
    await as('cy')(`enter ${code}`);
    await as('ada')('start');

    const { held } = await holding('stage', code, '--timeout', '1s');
    await as('ada')('write not again');
    await as('bo')('write run for it');
    const told = (await held).lines.join('\n');
    const during = (await threshold('stage', code, '--timeout', '0s')).lines.join('\n');
    await as('cy')('write who is she');
    await as('ada')('vote who is she');
    await as('bo')('vote who is she');
    await as('cy')('vote run for it');
    const revealed = (await threshold('stage', code, '--timeout', '0s')).lines.join('\n');

    expect(told).toContain('2 of 3 answered');
    expect(told).not.toContain('not again');
    expect(told).not.toContain('run for it');
    expect(during).toContain('2 of 3 answered');
    expect(during).not.toContain('not again');
    expect(during).not.toContain('run for it');
    expect(revealed).toMatch(/ — (ada|bo|cy) · picked by /);
  });
});
