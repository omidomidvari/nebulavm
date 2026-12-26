#!/usr/bin/env node

import { readFileSync } from 'node:fs';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { NebulaAssembler } from './nebulalaassembeler.js';
import { NebulaVM } from './nebulavm.js';
import { exportDeployment } from './deployment-exporter.js';

function usage() {
  return `Usage:
  nebula-vm [options] [source-file]
  nebula-vm [options] --program "LDA 42 HLT"
  echo "LDA 42 HLT" | nebula-vm -

Options:
  --program <assembly>  Assemble assembly text from a command-line argument
  --memory-size <bytes> VM memory size (1-256, default: 256)
  --max-cycles <count>  Maximum execution cycles (default: 10000)
  --json                Print the final VM state as JSON
  --wait-for-enter      Wait for Enter after execution
  -e <target>           Export assembly as docker or kubernetes
  --help                Show this help`;
}

function parseArgs(argv) {
  const options = {
    program: null,
    file: null,
    memorySize: 256,
    maxCycles: 10000,
    json: false,
    waitForEnter: false,
  };

  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (argument === '--help') {
      options.help = true;
    } else if (argument === '--json') {
      options.json = true;
    } else if (argument === '--wait-for-enter') {
      options.waitForEnter = true;
    } else if (argument === '--program') {
      if (index + 1 >= argv.length) throw new Error('--program requires assembly text');
      options.program = argv[++index];
    } else if (argument === '--memory-size') {
      if (index + 1 >= argv.length) throw new Error('--memory-size requires a value');
      options.memorySize = Number(argv[++index]);
    } else if (argument === '--max-cycles') {
      if (index + 1 >= argv.length) throw new Error('--max-cycles requires a value');
      options.maxCycles = Number(argv[++index]);
    } else if (argument.startsWith('-') && argument !== '-') {
      throw new Error(`Unknown option: ${argument}`);
    } else {
      options.file = argument;
    }
  }
  return options;
}

function readSource(options) {
  if (options.program !== null) return options.program;
  if (options.file === null || options.file === '-') {
    if (process.stdin.isTTY) throw new Error('Provide --program, a source file, or pipe assembly on stdin');
    return readFileSync(0, 'utf8');
  }
  return readFileSync(options.file, 'utf8');
}

function formatState(state) {
  return JSON.stringify({
    halted: state.halted,
    cycleCount: state.cycleCount,
    pc: state.pc,
    registers: state.registers,
  }, null, 2);
}

export async function runCli(argv = process.argv.slice(2), io = process) {
  if (argv[0] === '-e') {
    try {
      if (argv.length !== 2) throw new Error('Usage: nebulassembler -e <docker|kubernetes>');
      await exportDeployment(argv[1], {
        cwd: process.cwd(),
        stdin: io.stdin,
        stdout: io.stdout,
      });
      return 0;
    } catch (error) {
      io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
      return 1;
    }
  }

  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  if (options.help) {
    io.stdout.write(`${usage()}\n`);
    return 0;
  }

  try {
    const source = readSource(options);
    const bytecode = NebulaAssembler.compile(source);
    const vm = new NebulaVM(options.memorySize);
    vm.flash(bytecode);
    vm.run(options.maxCycles);
    const state = vm.getState();
    io.stdout.write(options.json ? `${formatState(state)}\n` : `${JSON.stringify(state.registers)}\n`);
    if (options.waitForEnter) {
      io.stdout.write('VM runtime code executed. Press ENTER to exit.\n');
      const readline = createInterface({ input: io.stdin, output: io.stdout });
      try {
        await readline.question('');
      } finally {
        readline.close();
      }
    }
    return 0;
  } catch (error) {
    io.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().then(code => {
    process.exitCode = code;
  });
}
