import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FileEngine } from '../dist/filemgr/fileengine.js';

test('file engine round-trips empty, small, and large byte arrays', () => {
  const store = new Map();
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      setItem: (key, value) => store.set(key, value),
      getItem: key => store.has(key) ? store.get(key) : null,
    },
  });

  try {
    for (const bytes of [
      new Uint8Array(),
      new Uint8Array([0, 1, 255]),
      Uint8Array.from({ length: 200_000 }, (_, index) => index & 0xff),
    ]) {
      FileEngine.save('roundtrip', bytes);
      assert.deepEqual(FileEngine.load('roundtrip'), bytes);
    }
    assert.equal(FileEngine.load('missing'), null);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }
});

test('file engine validates names and byte-array data', () => {
  assert.throws(() => FileEngine.save('', new Uint8Array()), /non-empty string/);
  assert.throws(() => FileEngine.save('bad', [1, 2, 3]), /Uint8Array/);
  assert.throws(() => FileEngine.load(''), /non-empty string/);
});

test('file engine reports missing browser storage clearly', () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  if (originalStorage) delete globalThis.localStorage;
  try {
    assert.throws(() => FileEngine.save('boot', new Uint8Array()), /browser localStorage/);
    assert.throws(() => FileEngine.load('boot'), /browser localStorage/);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  }
});
