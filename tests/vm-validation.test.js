import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NebulaVM as LegacyVM } from '../nebulavm.js';
import { NebulaVM as TypedVM } from '../dist/src/nebulavm.js';

test('both VM implementations reject unsupported memory sizes', () => {
  for (const VM of [LegacyVM, TypedVM]) {
    for (const size of [0, -1, 1.5, 257]) {
      assert.throws(() => new VM(size), RangeError);
    }
    assert.doesNotThrow(() => new VM(256));
  }
});

test('both VM implementations reject unbounded or invalid run limits', () => {
  for (const VM of [LegacyVM, TypedVM]) {
    const vm = new VM();
    for (const limit of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => vm.run(limit), RangeError);
    }
    assert.equal(vm.run(0).cyclesRun, 0);
  }
});

test('both VM implementations halt on invalid opcodes, truncated instructions, and bad jumps', () => {
  for (const VM of [LegacyVM, TypedVM]) {
    for (const { memorySize, program } of [
      { memorySize: 8, program: [0xff] },
      { memorySize: 8, program: [0x01] },
      { memorySize: 8, program: [0x07, 20] },
    ]) {
      const vm = new VM(memorySize);
      vm.flash(new Uint8Array(program));
      const result = vm.run(10);
      assert.equal(result.halted, true);
      assert.ok(result.cyclesRun < 10);
    }
  }
});

test('both VM implementations stop cleanly when an interrupt handler throws', () => {
  for (const VM of [LegacyVM, TypedVM]) {
    const vm = new VM();
    vm.getInterruptController().registerHandler(1, () => {
      throw new Error('handler failure');
    });
    vm.flash(new Uint8Array([0x00]));
    vm.raiseInterrupt(1);

    assert.doesNotThrow(() => vm.step());
    assert.equal(vm.getState().halted, true);
    assert.equal(vm.getState().pc, 0);
  }
});

test('both VM implementations halt immediately on missing operands and out-of-range jumps', () => {
  for (const VM of [LegacyVM, TypedVM]) {
    for (const program of [
      [0x01],
      [0x02],
      [0x06],
      [0x07],
      [0x12],
      [0x13],
      [0x14],
      [0x07, 20],
    ]) {
      const vm = new VM(8);
      vm.flash(new Uint8Array(program));
      const result = vm.run(10);
      assert.equal(result.halted, true);
      assert.ok(result.cyclesRun < 10);
    }

    const vm = new VM(8);
    vm.flash(new Uint8Array([0x01, 0, 0x06, 20]));
    vm.run(10);
    assert.equal(vm.getState().halted, true);
  }
});
