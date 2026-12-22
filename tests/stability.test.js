import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StabilityManager } from '../src/stability.js';

test('stability event buffers remain bounded at configured thresholds', () => {
  const manager = new StabilityManager();
  for (let index = 0; index < 2000; index++) {
    manager.recordError(new Error('repeated'));
    manager.recordCrash(new Error('repeated'));
  }

  assert.ok(manager.errorBuffer.length <= manager.thresholds.maxConsecutiveErrors);
  assert.ok(manager.crashBuffer.length <= manager.thresholds.maxCrashesPerMinute);
  assert.equal(manager.metrics.crashCount, 2000);
  assert.equal(manager.state.crashLog.length, 100);
});

test('stability history limits and thresholds reject invalid values', () => {
  const manager = new StabilityManager();
  manager.recordError('one');
  assert.deepEqual(manager.getErrorHistory(0), []);
  assert.throws(() => manager.getErrorHistory(-1), RangeError);
  assert.throws(() => manager.getCrashHistory(1.5), RangeError);
  assert.throws(() => manager.setThresholds({ maxCrashesPerMinute: 0 }), RangeError);
  assert.throws(() => manager.setThresholds({ maxCycleTimeMs: Number.NaN }), RangeError);
  assert.throws(() => manager.setThresholds({ unknown: 1 }), TypeError);
  assert.throws(() => manager.recordCycle(Number.POSITIVE_INFINITY), RangeError);
});

test('stability snapshots preserve typed memory and reports uptime since reset', () => {
  const manager = new StabilityManager();
  const memory = new Uint8Array([1, 2, 3]);
  manager.createSnapshot({ memory });
  memory[0] = 9;

  const restored = manager.restoreSnapshot();
  assert.ok(restored.vmState.memory instanceof Uint8Array);
  assert.deepEqual([...restored.vmState.memory], [1, 2, 3]);
  assert.ok(Number(manager.generateReport().uptime) >= 0);
});
