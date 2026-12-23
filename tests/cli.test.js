import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../cli.js', import.meta.url));

test('CLI executes assembly and prints registers', () => {
  const result = spawnSync(process.execPath, [cli, '--program', 'LDA 40\nLDB 2\nADD\nHLT']);
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout.toString()), { a: 42, b: 2, pc: 6, zf: 0, cf: 0, of: 0 });
});

test('CLI JSON mode includes VM execution state', () => {
  const result = spawnSync(process.execPath, [cli, '--json', '--program', 'LDA 0\nHLT']);
  assert.equal(result.status, 0);
  const state = JSON.parse(result.stdout.toString());
  assert.equal(state.halted, true);
  assert.equal(state.registers.a, 0);
  assert.equal(state.registers.zf, 1);
});

test('CLI reports invalid assembly with a non-zero exit', () => {
  const result = spawnSync(process.execPath, [cli, '--program', 'BOGUS']);
  assert.equal(result.status, 1);
  assert.match(result.stderr.toString(), /Unknown instruction/);
});
