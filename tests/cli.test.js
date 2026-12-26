import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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

test('CLI flags an empty assembly file', () => {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'nebulavm-empty-assembly-'));
  try {
    const source = path.join(cwd, 'empty.asm');
    writeFileSync(source, '');
    const result = spawnSync(process.execPath, [cli, source], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /at least one instruction/);
    assert.equal(result.stdout, '');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('CLI completion prompt waits for Enter when explicitly enabled', () => {
  const result = spawnSync(
    process.execPath,
    [cli, '--wait-for-enter', '--program', 'HLT'],
    { input: '\n' },
  );
  assert.equal(result.status, 0);
  assert.match(result.stdout.toString(), /VM runtime code executed\. Press ENTER to exit\./);
});

test('nebulassembler -e docker prompts for a file and exports a bundle', () => {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'nebulassembler-cli-'));
  try {
    writeFileSync(path.join(cwd, 'example.asm'), 'HLT\n');
    const result = spawnSync(process.execPath, [cli, '-e', 'docker'], {
      cwd,
      input: 'example.asm\n',
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Assembly file path:/);
    assert.match(readFileSync(path.join(cwd, 'example-docker-export', 'compose.yaml'), 'utf8'), /example/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
