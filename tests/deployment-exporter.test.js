import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { exportDeployment } from '../deployment-exporter.js';

function captureStream() {
  let output = '';
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      output += chunk.toString();
      callback();
    },
  });
  return { stream, get output() { return output; } };
}

test('exporter prompts for assembly and generates Docker Compose bundle', async () => {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'nebula-docker-export-'));
  try {
    writeFileSync(path.join(cwd, 'Hello World.asm'), 'LDA 42\nHLT\n');
    const stdout = captureStream();
    const outputPath = await exportDeployment('docker', {
      cwd,
      stdin: Readable.from(['Hello World.asm\n']),
      stdout: stdout.stream,
    });

    assert.equal(path.basename(outputPath), 'hello-world-docker-export');
    assert.equal(readFileSync(path.join(outputPath, 'program.asm'), 'utf8'), 'LDA 42\nHLT\n');
    assert.match(readFileSync(path.join(outputPath, 'compose.yaml'), 'utf8'), /stdin_open: true/);
    assert.match(readFileSync(path.join(outputPath, 'Dockerfile'), 'utf8'), /FROM node:22-slim/);
    assert.match(stdout.output, /Export created at/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('exporter creates Kubernetes Job bundle and refuses overwrite', async () => {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'nebula-kubernetes-export-'));
  const input = () => Readable.from(['worker.asm\n']);
  try {
    writeFileSync(path.join(cwd, 'worker.asm'), 'HLT\n');
    const outputPath = await exportDeployment('kubernetes', {
      cwd,
      stdin: input(),
      stdout: captureStream().stream,
    });
    const manifest = readFileSync(path.join(outputPath, 'kubernetes-job.yaml'), 'utf8');
    assert.match(manifest, /kind: Job/);
    assert.match(manifest, /stdin: true/);
    assert.match(manifest, /tty: true/);
    await assert.rejects(
      exportDeployment('kubernetes', {
        cwd,
        stdin: input(),
        stdout: captureStream().stream,
      }),
      /EEXIST/,
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('exporter rejects unsupported targets', async () => {
  await assert.rejects(exportDeployment('compose'), /docker.*kubernetes/);
});

test('exporter rejects invalid assembly before creating output', async () => {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'nebula-invalid-export-'));
  try {
    writeFileSync(path.join(cwd, 'broken.asm'), 'NOT_AN_OPCODE\n');
    await assert.rejects(
      exportDeployment('docker', {
        cwd,
        stdin: Readable.from(['broken.asm\n']),
        stdout: captureStream().stream,
      }),
      /Unknown instruction/,
    );
    assert.deepEqual(readdirSync(cwd), ['broken.asm']);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test('exporter rejects empty assembly before creating output', async () => {
  const cwd = mkdtempSync(path.join(os.tmpdir(), 'nebula-empty-export-'));
  try {
    writeFileSync(path.join(cwd, 'empty.asm'), '');
    await assert.rejects(
      exportDeployment('docker', {
        cwd,
        stdin: Readable.from(['empty.asm\n']),
        stdout: captureStream().stream,
      }),
      /at least one instruction/,
    );
    assert.deepEqual(readdirSync(cwd), ['empty.asm']);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
