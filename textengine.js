import { tty0, writeTTY0, clearTTY0 } from './tty0.js';

// Character table for codes 0 through 128 inclusive.
export const fullout = Object.freeze(
  Array.from({ length: 129 }, (_, code) => String.fromCharCode(code)),
);

/** Read the current output buffer. Unlike a copied const, this reflects new writes. */
export function getTextOutput() {
  return tty0;
}

/** Convert a code in the text table to its character. */
export function characterForCode(code) {
  if (!Number.isInteger(code) || code < 0 || code >= fullout.length) {
    throw new RangeError(`Character code must be an integer from 0 to ${fullout.length - 1}.`);
  }
  return fullout[code];
}

/** Append one character code or a string to the output buffer. */
export function writeText(value) {
  if (typeof value === 'number') return writeTTY0(characterForCode(value));
  if (typeof value !== 'string') throw new TypeError('Text output must be a string or character code.');
  return writeTTY0(value);
}

export function clearTextOutput() {
  clearTTY0();
}

export default fullout;
