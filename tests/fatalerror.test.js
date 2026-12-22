import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkFatalError,
  fatalErrorDetected,
  normalizeFatalError,
} from '../fatalerror.js';

test('importing the fatal-error module does not report an error', () => {
  assert.equal(fatalErrorDetected, false);
});

test('fatal-error state changes only when an error is checked or normalized', () => {
  assert.equal(checkFatalError(1), false);
  assert.equal(fatalErrorDetected, false);
  normalizeFatalError(new Error('fatal'));
  assert.equal(fatalErrorDetected, true);
});
