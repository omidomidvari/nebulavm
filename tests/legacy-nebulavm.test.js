import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NebulaVM } from '../nebulavm.js';

test('legacy JavaScript VM can be imported and CMP compares A with B', () => {
  const vm = new NebulaVM();
  vm.flash(new Uint8Array([0x01, 5, 0x02, 5, 0x05]));
  vm.run();

  assert.equal(vm.regs.zf, 1);
  assert.equal(vm.regs.cf, 0);
});

test('legacy load instructions update the zero flag like the TypeScript VM', () => {
  const vm = new NebulaVM();
  vm.flash(new Uint8Array([0x01, 4, 0x02, 0]));
  vm.step();
  assert.equal(vm.regs.zf, 0);
  vm.step();
  assert.equal(vm.regs.zf, 1);
});
