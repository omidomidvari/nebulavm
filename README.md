# 🌌 NebulaVM Dev SDK
**Version 1.1.6 Beta**
**License:** GNU General Public License v3 (GPL-3.0)

<img src="image_4efeb987.jpg" width="600" />
<!-- Row 1: Action Badges -->
<p>
  <a href="https://omidomidvari[DOT]github[DOT]io/nebulavm/"><img src="https://img[DOT]shields[DOT]io/badge/Docs-Live%20Site-2b9246?style=for-the-badge&logo=gitbook&logoColor=white" alt="Docs"></a>
  <a href="https://omidomidvari[DOT]github[DOT]io/nebulavm/#playground"><img src="https://img[DOT]shields[DOT]io/badge/Live%20Sandbox-Try%20NebulaVM-6366f1?style=for-the-badge&logoColor=white" alt="Live Sandbox"></a>
  <a href="https://github[DOT]com/omidomidvari/nebulavm/releases"><img src="https://img[DOT]shields[DOT]io/badge/Releases-v1.1.6%20Beta-555555?style=for-the-badge&logoColor=white" alt="Releases"></a>
</p>

<!-- Row 2: Compact Repo Stats -->
<p>
  <a href="https://github[DOT]com/omidomidvari/nebulavm"><img src="https://img[DOT]shields[DOT]io/github/stars/omidomidvari/nebulavm?style=flat-square" alt="GitHub Stars"></a>
  <a href="LICENSE"><img src="https://img[DOT]shields[DOT]io/badge/License-GPL%20v3-3b82f6?style=flat-square" alt="License"></a>
  <a href="https://github[DOT]com/omidomidvari/nebulavm"><img src="https://img[DOT]shields[DOT]io/badge/TypeScript-8--Bit%20VM-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://github[DOT]com/omidomidvari/nebulavm/commits/main"><img src="https://img[DOT]shields[DOT]io/github/last-commit/omidomidvari/nebulavm?style=flat-square" alt="Last Commit"></a>
</p>




NebulaVM is a small 8-bit virtual machine implemented in TypeScript and
JavaScript. It has two general-purpose registers (`A` and `B`), a program
counter, zero/carry flags, and up to 256 bytes of memory.

## Requirements and commands

Ensure Node.js is installed, then run these commands from the repository root:

```bash
npm ci
npm run build
npm test
```

To start the TypeScript compiler in watch mode, run:

```bash
npm run dev
```

Stop the watcher with `Ctrl+C`.

## Export a VM deployment bundle

Install the package to get the `nebulassembler` command, then run:

```bash
nebulassembler -e docker
# or
nebulassembler -e kubernetes
```

The command prompts for an assembly file and creates a new export directory
without overwriting an existing one. Docker exports include a `Dockerfile` and
`compose.yaml`; Kubernetes exports include a `Dockerfile` and a finite Job
manifest. Both bundles include the selected program and the runtime files.

Build the generated image from its export directory:

```bash
cd worker-docker-export
docker build -t nebulavm-worker:1.0.0-alpha .
docker compose run --rm worker
```

For a Kubernetes export, build/tag the image named in
`kubernetes-job.yaml`, make it available to the cluster, then apply the
manifest. Attach interactively to provide the requested Enter key:

```bash
kubectl apply -f kubernetes-job.yaml
kubectl get pods -l app.kubernetes.io/name=worker
kubectl attach -it pod/<pod-name>
```

The generated container prints `VM runtime code executed. Press ENTER to
exit.` after running the VM and waits for Enter. Ordinary `nebula-vm`
invocations do not wait. Each export directory contains a `README.md` with
commands using the generated VM name.

## Docker executable

Build and run NebulaVM as a container:

```bash
docker build -f docker/Dockerfile -t nebulavm:local .
printf 'LDA 40\nLDB 2\nADD\nHLT\n' | docker run --rm -i nebulavm:local -
```

Published Docker image archives are attached to GitHub Releases. Import one
with `docker load -i nebulavm-docker.tar`, then run it with
`docker run --rm nebulavm:<tag> --help`.

### Troubleshooting TypeScript watch mode

If watch mode reports `TS5055` for a declaration under `dist/` (“would
overwrite input file”), make sure generated output and JavaScript test files
are not TypeScript inputs. In `tsconfig.json`, use:

```json
"include": ["src/**/*.ts", "filemgr/**/*.ts", "main.ts", "nebulalaassembeler.js"],
"exclude": ["node_modules", "dist", "tests"]
```

Then stop and restart the watcher. The tests still run with `npm test`; they do
not need to be compiled by `tsc`.

## Assemble and run a program

```js
import { NebulaAssembler } from 'nebulavm-sdk/assembler';
import { NebulaVM } from 'nebulavm-sdk';

const program = NebulaAssembler.compile(`
  LDA 40
  LDB 2
  ADD
  HLT
`);

const vm = new NebulaVM();
vm.flash(program);
const result = vm.run();

console.log(result.registers.a); // 42
```

The assembler supports all VM instructions, labels, and `;`/`#` line
comments. Immediate values, memory addresses, and jump targets are one byte.
The assembler rejects programs larger than 256 bytes. `flash()` also checks
that a program fits the memory size configured for the VM.

## Instruction set

| Opcode | Instruction | Opcode | Instruction |
| --- | --- | --- | --- |
| `00` | `HLT` | `0D` | `OR` |
| `01` | `LDA` | `0E` | `XOR` |
| `02` | `LDB` | `0F` | `NOT` |
| `03` | `ADD` | `10` | `SHL` |
| `04` | `SUB` | `11` | `SHR` |
| `05` | `CMP` | `12` | `STA` |
| `06` | `JZ` | `13` | `LDM` |
| `07` | `JMP` | `14` | `STM` |
| `08` | `SEI` | `15` | `INC` |
| `09` | `CLI` | `16` | `DEC` |
| `0A` | `MUL` | `17` | `SWAP` |
| `0B` | `DIV` | `18` | `NOP` |
| `0C` | `AND` |  |  |

`LDA`/`LDB` load immediate values into A/B. Arithmetic and logic operate on
A and B, with results written to A. `LDM` loads A from a memory address;
`STA` stores A, and `STM` stores B. `CMP` updates the zero and carry flags
without changing A. `JZ` branches when the zero flag is set; `JMP` always
branches. Arithmetic results wrap to one byte.

## Browser helpers

`UIEngine` renders a 10×10 green square on a 256×256 canvas, using memory
address `255` as its horizontal coordinate. It does not currently implement
keyboard or mouse input, terminal output, or a broader memory-mapped I/O
system.

`FileEngine.save(name, bytes)` and `FileEngine.load(name)` store byte arrays
in browser `localStorage`; they are not a Node.js filesystem API. The
interrupt controller supports registering callbacks and queueing interrupt
IDs. See `src/interrupt.ts` for the available interrupt types.

## Development status

- Core instruction set and VM validation are implemented.
- TypeScript and legacy JavaScript VMs are both included.
- Assembly labels and comments are supported.
- Browser storage and canvas rendering are implemented.
- Integration, interrupt, stability, crash, and opcode tests are included.

See [ROADMAP.md](./ROADMAP.md) for the planned development milestones.

## License

NebulaVM is distributed under the GNU General Public License v3. See
[LICENSE](./LICENSE).
