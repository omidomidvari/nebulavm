const path = require('node:path');
const { fork } = require('node:child_process');

function runWithRestarts(entryPoint, args = [], options = {}) {
  const { maxRestarts = 3, restartDelayMs = 1000, spawnChild = fork } = options;
  if (typeof entryPoint !== 'string' || entryPoint.length === 0) {
    throw new TypeError('Provide a JavaScript entry-point path to supervise.');
  }
  if (!Array.isArray(args) || args.some(argument => typeof argument !== 'string')) {
    throw new TypeError('Child arguments must be an array of strings.');
  }
  if (!Number.isSafeInteger(maxRestarts) || maxRestarts < 0) {
    throw new RangeError('maxRestarts must be a non-negative safe integer.');
  }
  if (!Number.isFinite(restartDelayMs) || restartDelayMs < 0) {
    throw new RangeError('restartDelayMs must be a finite non-negative number.');
  }
  if (typeof spawnChild !== 'function') {
    throw new TypeError('spawnChild must be a function.');
  }

  return new Promise((resolve, reject) => {
    let restartCount = 0;

    const startChild = () => {
      let child;
      try {
        child = spawnChild(entryPoint, args, { stdio: 'inherit' });
      } catch (error) {
        reject(error);
        return;
      }

      let settled = false;
      child.once('error', error => {
        if (settled) return;
        settled = true;
        reject(error);
      });
      child.once('exit', (code, signal) => {
        if (settled) return;
        settled = true;
        const exitCode = code ?? (signal ? 1 : 0);
        if (exitCode === 0) {
          resolve(0);
          return;
        }
        if (restartCount >= maxRestarts) {
          resolve(exitCode);
          return;
        }

        restartCount += 1;
        console.warn(`NebulaVM process exited with code ${exitCode}; restart ${restartCount}/${maxRestarts} in ${restartDelayMs}ms.`);
        setTimeout(startChild, restartDelayMs);
      });
    };

    startChild();
  });
}

if (require.main === module) {
  const [entryPoint, ...args] = process.argv.slice(2);
  if (!entryPoint) {
    console.error('Usage: node crashpad.cjs <javascript-entry-point> [...args]');
    process.exitCode = 2;
  } else {
    runWithRestarts(path.resolve(entryPoint), args)
      .then(code => { process.exitCode = code; })
      .catch(error => {
        console.error('Unable to supervise NebulaVM:', error);
        process.exitCode = 1;
      });
  }
}

module.exports = { runWithRestarts };
