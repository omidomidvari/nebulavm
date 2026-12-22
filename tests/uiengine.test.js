import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UIEngine } from '../dist/src/uiengine.js';

test('UIEngine reports missing canvas and unavailable rendering context', () => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalCanvas = Object.getOwnPropertyDescriptor(globalThis, 'HTMLCanvasElement');
  globalThis.HTMLCanvasElement = class HTMLCanvasElement {
    getContext() { return null; }
  };
  try {
    globalThis.document = { getElementById: () => null };
    assert.throws(() => new UIEngine('missing'), /was not found/);

    globalThis.document = {
      getElementById: () => new globalThis.HTMLCanvasElement(),
    };
    assert.throws(() => new UIEngine('unsupported'), /does not support 2D rendering/);
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
    if (originalCanvas) Object.defineProperty(globalThis, 'HTMLCanvasElement', originalCanvas);
    else delete globalThis.HTMLCanvasElement;
  }
});

test('UIEngine rejects memory shorter than its mapped display address', () => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const originalCanvas = Object.getOwnPropertyDescriptor(globalThis, 'HTMLCanvasElement');
  const context = {
    fillStyle: '',
    fillRect() {},
  };
  globalThis.HTMLCanvasElement = class HTMLCanvasElement {
    getContext() { return context; }
  };
  globalThis.document = {
    getElementById: () => new globalThis.HTMLCanvasElement(),
  };

  try {
    const ui = new UIEngine('screen');
    assert.throws(() => ui.render(new Uint8Array(255)), /at least 256 bytes/);
    assert.doesNotThrow(() => ui.render(new Uint8Array(256)));
  } finally {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else delete globalThis.document;
    if (originalCanvas) Object.defineProperty(globalThis, 'HTMLCanvasElement', originalCanvas);
    else delete globalThis.HTMLCanvasElement;
  }
});
