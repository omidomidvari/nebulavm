import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync, constants } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { NebulaAssembler } from './nebulalaassembeler.js';

const runtimeFiles = [
  ['cli.js', new URL('./cli.js', import.meta.url)],
  ['deployment-exporter.js', new URL('./deployment-exporter.js', import.meta.url)],
  ['nebulalaassembeler.js', new URL('./nebulalaassembeler.js', import.meta.url)],
  ['nebulavm.js', new URL('./nebulavm.js', import.meta.url)],
  ['src/interrupt-runtime.js', new URL('./src/interrupt-runtime.js', import.meta.url)],
];

function safeName(filePath) {
  const baseName = path.basename(filePath, path.extname(filePath))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return baseName || 'nebula-vm';
}

async function askForProgramFile(stdin, stdout) {
  const readline = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await readline.question('Assembly file path: ');
    if (!answer.trim()) throw new Error('Assembly file path cannot be empty.');
    return answer.trim();
  } finally {
    readline.close();
  }
}

function dockerfile() {
  return `FROM node:22-slim
WORKDIR /app
COPY cli.js deployment-exporter.js nebulalaassembeler.js nebulavm.js ./
COPY src/ ./src/
COPY program.asm ./program.asm
ENTRYPOINT ["node", "/app/cli.js"]
CMD ["--wait-for-enter", "/app/program.asm", "--json"]
`;
}

function composeFile(name, image) {
  return `services:
  ${name}:
    build:
      context: .
      dockerfile: Dockerfile
    image: ${image}
    stdin_open: true
    tty: true
    command: ["--wait-for-enter", "/app/program.asm", "--json"]
`;
}

function kubernetesFile(name, image) {
  return `apiVersion: batch/v1
kind: Job
metadata:
  name: ${name}
  labels:
    app.kubernetes.io/name: ${name}
spec:
  backoffLimit: 0
  template:
    metadata:
      labels:
        app.kubernetes.io/name: ${name}
    spec:
      restartPolicy: Never
      containers:
        - name: ${name}
          image: ${image}
          imagePullPolicy: IfNotPresent
          command: ["node", "/app/cli.js"]
          args: ["--wait-for-enter", "/app/program.asm", "--json"]
          stdin: true
          tty: true
`;
}

function bundleReadme(name, target, image) {
  const runInstructions = target === 'docker'
    ? `docker compose run --rm ${name}`
    : `kubectl apply -f kubernetes-job.yaml
kubectl get pods -l app.kubernetes.io/name=${name}
kubectl attach -it pod/<pod-name>`;
  return `# NebulaVM export: ${name}

Target: ${target}
Image: ${image}

Build the image from this directory:

\`\`\`bash
docker build -t ${image} .
\`\`\`

Run the exported VM:

\`\`\`bash
${runInstructions}
\`\`\`

The container prints "VM runtime code executed. Press ENTER to exit." and
waits for Enter. For Kubernetes, make the built image available to your
cluster before applying the Job manifest.
`;
}

export async function exportDeployment(target, {
  cwd = process.cwd(),
  stdin = process.stdin,
  stdout = process.stdout,
} = {}) {
  if (!['docker', 'kubernetes'].includes(target)) {
    throw new TypeError('Export target must be "docker" or "kubernetes".');
  }

  const enteredPath = await askForProgramFile(stdin, stdout);
  const sourcePath = path.resolve(cwd, enteredPath);
  const program = readFileSync(sourcePath, 'utf8');
  NebulaAssembler.compile(program);
  const name = safeName(sourcePath);
  const image = `nebulavm-${name}:1.0.0-alpha`;
  const outputPath = path.join(cwd, `${name}-${target}-export`);

  mkdirSync(outputPath);
  try {
    mkdirSync(path.join(outputPath, 'src'));
    writeFileSync(path.join(outputPath, 'program.asm'), program, { flag: 'wx' });
    for (const [relativePath, url] of runtimeFiles) {
      const destination = path.join(outputPath, relativePath);
      if (relativePath.includes('/')) {
        mkdirSync(path.dirname(destination), { recursive: true });
      }
      copyFileSync(fileURLToPath(url), destination, constants.COPYFILE_EXCL);
    }
    writeFileSync(path.join(outputPath, 'Dockerfile'), dockerfile(), { flag: 'wx' });
    if (target === 'docker') {
      writeFileSync(path.join(outputPath, 'compose.yaml'), composeFile(name, image), { flag: 'wx' });
    } else {
      writeFileSync(path.join(outputPath, 'kubernetes-job.yaml'), kubernetesFile(name, image), { flag: 'wx' });
    }
    writeFileSync(path.join(outputPath, 'README.md'), bundleReadme(name, target, image), { flag: 'wx' });
  } catch (error) {
    rmSync(outputPath, { recursive: true, force: true });
    throw new Error(`Failed to create export in "${outputPath}": ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }

  stdout.write(`Export created at ${outputPath}\n`);
  stdout.write(`Build the image with: docker build -t ${image} "${outputPath}"\n`);
  return outputPath;
}
