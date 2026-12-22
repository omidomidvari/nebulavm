import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { runWithRestarts } = require('../crashpad.cjs');

test('crashpad requires an explicit target and bounds restart configuration', () => {
  assert.throws(() => runWithRestarts(''), TypeError);
  assert.throws(() => runWithRestarts('entry.js', [], { maxRestarts: -1 }), RangeError);
  assert.throws(() => runWithRestarts('entry.js', [], { restartDelayMs: -1 }), RangeError);
});

test('crashpad restarts failed children only up to its configured limit', async () => {
  const exitCodes = [1, 2, 1];
  let starts = 0;
  const result = await runWithRestarts('entry.js', [], {
    maxRestarts: 2,
    restartDelayMs: 0,
    spawnChild: () => {
      const child = new EventEmitter();
      const code = exitCodes[starts++];
      setImmediate(() => child.emit('exit', code, null));
      return child;
    },
  });

  assert.equal(result, 1);
  assert.equal(starts, 3);
});

test('crashpad reports success without restarting a clean child', async () => {
  let starts = 0;
  const result = await runWithRestarts('entry.js', [], {
    spawnChild: () => {
      starts += 1;
      const child = new EventEmitter();
      setImmediate(() => child.emit('exit', 0, null));
      return child;
    },
  });

  assert.equal(result, 0);
  assert.equal(starts, 1);
});
