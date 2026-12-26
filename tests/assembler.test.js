import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NebulaAssembler } from '../nebulalaassembeler.js';
import { checkCorruptedFile } from '../corruptedfilechecker.js';

test('assembler produces valid bytecode for the boot program', () => {
  const source = `
    LDA 0
    LDB 1
    ADD
    STA 255
    SEI
    HLT
  `;
  const binary = NebulaAssembler.compile(source);
  assert.deepEqual([...binary], [0x01, 0, 0x02, 1, 0x03, 0x12, 255, 0x08, 0x00]);
  assert.equal(checkCorruptedFile(binary).valid, true);
});

test('assembler resolves labels and strips comments', () => {
  const binary = NebulaAssembler.compile('START: JMP START ; loop');
  assert.deepEqual([...binary], [0x07, 0]);
});

test('assembler rejects unknown instructions, missing operands, and invalid bytes', () => {
  assert.throws(() => NebulaAssembler.compile('BOGUS'), SyntaxError);
  assert.throws(() => NebulaAssembler.compile('LDA'), SyntaxError);
  assert.throws(() => NebulaAssembler.compile('STA 256'), RangeError);
});

test('assembler rejects empty or comment-only source', () => {
  assert.throws(
    () => NebulaAssembler.compile(' \n; comment\n# another comment\n'),
    /at least one instruction/,
  );
});

test('assembler accepts a full memory image and rejects programs larger than memory', () => {
  const fullMemoryProgram = NebulaAssembler.compile(Array(256).fill('NOP').join('\n'));
  assert.equal(fullMemoryProgram.length, 256);
  assert.throws(
    () => NebulaAssembler.compile(Array(257).fill('NOP').join('\n')),
    RangeError,
  );
});
