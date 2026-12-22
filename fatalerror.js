export const FATAL_ERROR_CODE = 10000;

export let fatalErrorDetected = false;
export let screenError = false;

export class NormalizedFatalError extends Error {
  constructor(error, details = {}) {
    super(error instanceof Error ? error.message : String(error));
    this.name = error instanceof Error ? error.name : 'FatalError';
    this.code = details.code ?? error?.code ?? FATAL_ERROR_CODE;
    this.details = details;
    this.stack = error instanceof Error ? error.stack : new Error(this.message).stack;
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      details: this.details,
      stack: this.stack,
    };
  }
}

export function checkFatalError(errorCode = FATAL_ERROR_CODE) {
  fatalErrorDetected = errorCode === FATAL_ERROR_CODE;
  return fatalErrorDetected;
}

export function fatalErrorMessage(timeout = 0) {
  if (!fatalErrorDetected) return false;
  setTimeout(() => {
    screenError = true;
    console.error('Fatal error detected. Please check the error code and resolve the issue.');
  }, timeout);
  return true;
}

export function normalizeFatalError(error, details = {}) {
  if (error instanceof NormalizedFatalError) return error;
  const normalized = new NormalizedFatalError(error, details);
  checkFatalError(normalized.code);
  return normalized;
}
