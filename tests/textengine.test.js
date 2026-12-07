import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullout, characterForCode, getTextOutput, writeText, clearTextOutput } from '../textengine.js';

test('text engine exposes characters 0 through 128', () => {
  assert.equal(fullout.length, 129);
  assert.equal(fullout[0], String.fromCharCode(0));
  assert.equal(fullout[128], String.fromCharCode(128));
  assert.equal(Object.isFrozen(fullout), true);
});

test('text output buffer updates through the module API', () => {
  clearTextOutput();
  writeText(65);
  writeText('BC');
  assert.equal(getTextOutput(), 'ABC');
  clearTextOutput();
  assert.equal(getTextOutput(), '');
});

test('character code validation rejects invalid values', () => {
  assert.throws(() => characterForCode(-1), RangeError);
  assert.throws(() => characterForCode(129), RangeError);
  assert.throws(() => writeText({}), TypeError);
});
