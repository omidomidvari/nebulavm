export let tty0 = '';

/** Append text to the VM's simple text-output buffer. */
export function writeTTY0(value) {
  tty0 += String(value);
  return tty0;
}

/** Clear the output buffer. */
export function clearTTY0() {
  tty0 = '';
}
