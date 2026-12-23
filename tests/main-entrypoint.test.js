import { test } from 'node:test';
import assert from 'node:assert/strict';

test('main entry point can be imported without browser globals', async () => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  delete globalThis.document;
  delete globalThis.window;
  delete globalThis.localStorage;

  try {
    await import(`../dist/main.js?main-entrypoint-test=${Date.now()}`);
    assert.equal(typeof globalThis.nebulavm, 'object');
    assert.equal(typeof globalThis.raiseInterrupt, 'function');
  } finally {
    delete globalThis.nebulavm;
    delete globalThis.raiseInterrupt;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  }
});
