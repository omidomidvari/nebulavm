import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InterruptController } from '../src/interrupt-runtime.js';

test('interrupts raised by a handler wait until the next processing step', () => {
  const controller = new InterruptController();
  let calls = 0;
  controller.registerHandler(1, () => {
    calls += 1;
    if (calls === 1) controller.raiseInterrupt(1);
  });

  controller.raiseInterrupt(1);
  controller.processPendingInterrupts({});
  assert.equal(calls, 1);
  controller.processPendingInterrupts({});
  assert.equal(calls, 2);
});

test('current interrupt is cleared when a handler throws', () => {
  const controller = new InterruptController();
  const handlerId = controller.registerHandler(1, () => {
    throw new Error('handler failure');
  });

  controller.raiseInterrupt(1);
  assert.throws(() => controller.processPendingInterrupts({}), /handler failure/);
  assert.equal(controller.getCurrentInterrupt(), null);
  assert.equal(handlerId, 0);
});

test('interrupt handlers validate IDs and callbacks', () => {
  const controller = new InterruptController();
  assert.throws(() => controller.registerHandler(-1, () => {}), RangeError);
  assert.throws(() => controller.registerHandler(256, () => {}), RangeError);
  assert.throws(() => controller.registerHandler(1, null), TypeError);
  assert.throws(() => controller.raiseInterrupt(1.5), RangeError);
});

test('disabling interrupts in a handler defers remaining queued interrupts', () => {
  const controller = new InterruptController();
  const calls = [];
  controller.registerHandler(1, () => {
    calls.push(1);
    controller.setInterruptsEnabled(false);
  });
  controller.registerHandler(2, () => calls.push(2));
  controller.raiseInterrupt(1);
  controller.raiseInterrupt(2);
  controller.processPendingInterrupts({});
  assert.deepEqual(calls, [1]);
  controller.setInterruptsEnabled(true);
  controller.processPendingInterrupts({});
  assert.deepEqual(calls, [1, 2]);
});

test('handler changes take effect for later pending interrupts in the same step', () => {
  const controller = new InterruptController();
  const calls = [];
  let firstHandlerId;
  firstHandlerId = controller.registerHandler(3, () => {
    calls.push('first');
    controller.setHandlerEnabled(firstHandlerId, false);
  });
  controller.registerHandler(3, () => calls.push('second'));

  controller.raiseInterrupt(3);
  controller.raiseInterrupt(3);
  controller.processPendingInterrupts({});

  assert.deepEqual(calls, ['first', 'second']);
});
