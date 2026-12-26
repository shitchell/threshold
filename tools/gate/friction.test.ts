import { describe, expect, it } from 'vitest';
import { frictionBlock } from './friction';

const block = [
  '## FRICTION M1-07',
  'used: do×31 (4 refused) · run×9 (2 failed) · median 6 lines',
  'raw: 3',
  '- [see] 5 calls · tool: inspect · did: compared two Rooms by eye · wanted: one command for both',
  '- [cannot] tool: do · did: nothing worked · wanted: to answer the yes/no question',
].join('\n');

const without = (line: number): string => block.split('\n').filter((_, at) => at !== line).join('\n');
const refusal = (text: string): string => {
  const read = frictionBlock(text);
  return 'refused' in read ? read.refused : '';
};

describe('frictionBlock, given a well-formed block', () => {
  it('finds the block at the end of a longer reply and gives it back unedited', () => {
    expect(frictionBlock(`## RESULT M1-07 · implementer\nstatus: done\n\n${block}\n\n`)).toMatchObject({ id: 'M1-07', block });
  });

  it('counts its lines, and those of the kind cannot', () => {
    expect(frictionBlock(block)).toMatchObject({ lines: 2, cannot: 1 });
  });

  it('accepts a block with nothing to report', () => {
    expect(frictionBlock('## FRICTION M1-01\nused: none\nraw: 0\n- none\n')).toMatchObject({ id: 'M1-01', lines: 0, cannot: 0 });
  });

  it.each(['M1-07b', 'M1-P1-T1', 'M1-P1-C1', 'M1-02 · review 1', 'cold player'])('accepts the id %s', (id) => {
    expect(frictionBlock(`## FRICTION ${id}\nused: none\nraw: 0\n- none\n`)).toMatchObject({ id });
  });

  it('accepts a friction line that goes on, indented, on the next line', () => {
    const wrapped = '## FRICTION M1-07\nused: none\nraw: 1\n- [docs] 2 calls · tool: PLAN · did: read two entries\n  · wanted: one line naming the folder';
    expect(frictionBlock(wrapped)).toMatchObject({ lines: 1 });
  });
});

describe('frictionBlock, given something else', () => {
  it('refuses a reply with no block, and names the header it looked for', () => {
    expect(refusal('all done\n')).toContain('## FRICTION');
  });

  it('refuses a header with no id', () => {
    expect(refusal('## FRICTION\nused: none\nraw: 0\n- none\n')).toContain('## FRICTION');
  });

  it('refuses a block with no used: line', () => {
    expect(refusal(without(1))).toContain('used:');
  });

  it('refuses a block with no raw: line', () => {
    expect(refusal(without(2))).toContain('raw:');
  });

  it('refuses a raw: line that is not a count', () => {
    expect(refusal(block.replace('raw: 3', 'raw: a few'))).toContain('raw:');
  });

  it('refuses a block with no line after raw:', () => {
    expect(refusal('## FRICTION M1-07\nused: none\nraw: 0\n')).toContain('- none');
  });

  it('refuses a kind that is not one of the eight', () => {
    expect(refusal(block.replace('[see]', '[annoyed]'))).toContain('[annoyed]');
  });

  it('refuses a friction line with no wanted:', () => {
    expect(refusal(block.replace(' · wanted: one command for both', ''))).toContain('wanted:');
  });

  it('refuses a friction line with no count of calls, unless its kind is cannot', () => {
    expect(refusal(block.replace('5 calls · ', ''))).toContain('calls');
  });

  it('refuses - none beside a friction line', () => {
    expect(refusal(`${block}\n- none`)).toContain('- none');
  });
});
