# Interrupt Support

## Overview

NebulaVM includes an interrupt controller for callbacks raised by host code.
It queues interrupt IDs and dispatches matching handlers at the beginning of a
VM step. The controller does not itself provide timer, keyboard, mouse, or
other hardware input sources.

## Architecture

### Interrupt Controller

The `InterruptController` manages:
- **Handler Registration** - Register a callback for an interrupt ID
- **Interrupt Queue** - Manages pending interrupts in FIFO order
- **Global Enable/Disable** - Control all interrupts at once

### Interrupt Types

Predefined interrupt types via the `InterruptType` enum:

| Type | Value | Description |
|------|-------|-------------|
| `TIMER` | 0x01 | Timer/clock interrupt |
| `KEYBOARD` | 0x02 | Keyboard input |
| `MOUSE` | 0x03 | Mouse input |
| `VIDEO_VBLANK` | 0x04 | Vertical blanking interval |
| `MEMORY_ACCESS` | 0x05 | Memory access violation |
| `MATH_ERROR` | 0x06 | Division by zero, overflow |
| `USER_SIGNAL` | 0x07 | User-defined signal |
| `IO_COMPLETE` | 0x08 | I/O operation complete |

## Usage

### 1. Register an Interrupt Handler

```typescript
import { NebulaVM } from './dist/src/nebulavm.js';
import { InterruptType } from './src/interrupt.js';

const vm = new NebulaVM();
const interruptCtrl = vm.getInterruptController();

// Register a handler for the timer interrupt ID
const handlerId = interruptCtrl.registerHandler(
    InterruptType.TIMER,
    (vm) => {
        console.log('Interrupt handled!');
        // Your interrupt logic here
        // Keep host-side handling here; VM registers are not a public API.
    }
);
```

### 2. Trigger an Interrupt

From JavaScript:
```typescript
// Trigger from your application
vm.raiseInterrupt(InterruptType.TIMER);

// Or via global (when exposed)
globalThis.raiseInterrupt(InterruptType.KEYBOARD);
```

The `SEI` and `CLI` instructions enable and disable interrupt dispatch; they
do not raise interrupts by themselves.

From NVM Assembly:
```asm
; Enable interrupts
SEI

; Your program here
LDA 100
STA 255

; Disable interrupts
CLI
```

### 3. Interrupt Control Opcodes

| Opcode | Mnemonic | Value | Description |
|--------|----------|-------|-------------|
| SEI | Set interrupt Enable | 0x08 | Enable all interrupts |
| CLI | Clear interrupt (disable) | 0x09 | Disable all interrupts |

## Example: Timer Interrupt

```typescript
const vm = new NebulaVM();
const interruptCtrl = vm.getInterruptController();

// Register a handler for a host-generated event
interruptCtrl.registerHandler(InterruptType.TIMER, (vm) => {
    console.log('Timer event handled at cycle', vm.getState().cycleCount);
});

// Host code is responsible for producing timer events and advancing the VM.
setInterval(() => {
    vm.raiseInterrupt(InterruptType.TIMER);
    vm.step();
}, 16); // ~60 FPS
```

## Example: Host input events

```typescript
const vm = new NebulaVM();
const interruptCtrl = vm.getInterruptController();

// Keyboard handler
interruptCtrl.registerHandler(InterruptType.KEYBOARD, (vm) => {
    console.log('Keyboard event handled at cycle', vm.getState().cycleCount);
});

// Mouse handler
interruptCtrl.registerHandler(InterruptType.MOUSE, (vm) => {
    console.log('Mouse event handled at cycle', vm.getState().cycleCount);
});

// These listeners raise events only; they do not write input data into VM
// memory. The application must also schedule calls to vm.step().
document.addEventListener('keydown', () => {
    vm.raiseInterrupt(InterruptType.KEYBOARD);
});

document.addEventListener('mousemove', (e) => {
    vm.raiseInterrupt(InterruptType.MOUSE);
});
```

## API Reference

### `InterruptController` Methods

#### `registerHandler(interruptId, callback): number`
Register a handler for an interrupt source.
- **interruptId**: The ID passed to `raiseInterrupt`.
- **callback**: Function that receives the VM instance
- **Returns**: Handler ID for later management
Only the first registered, enabled handler matching an interrupt ID is invoked.

#### `unregisterHandler(handlerId): boolean`
Remove a registered handler.

#### `setHandlerEnabled(handlerId, enabled): void`
Enable or disable a specific handler.

#### `setInterruptsEnabled(enabled): void`
Globally enable/disable all interrupts.

#### `raiseInterrupt(interruptId): void`
Trigger an interrupt.

#### `processPendingInterrupts(vm): void`
**Called automatically** during `vm.step()`. Processes the interrupts that were queued before the step began, in FIFO order. Interrupts raised by a handler wait until the next step.

#### `getCurrentInterrupt(): number | null`
Get the ID of the interrupt currently being processed.

#### `getHandlers(): InterruptHandler[]`
List all registered handlers.

#### `clearQueue(): void`
Clear all pending interrupts.

#### `reset(): void`
Reset the controller to initial state.

### `NebulaVM` Interrupt Methods

#### `getInterruptController(): InterruptController`
Get the VM's interrupt controller instance.

#### `raiseInterrupt(interruptId): void`
Trigger an interrupt on this VM.

## Implementation Details

### Execution Flow

1. **VM Step Cycle** - Each `vm.step()` call:
   - Processes pending interrupts first
   - Executes the next instruction
   - Returns control to caller

2. **Handler Execution** - Handlers are:
   - Executed synchronously
   - Matched by interrupt ID; the first registered enabled matching handler runs
   - Can modify VM state (registers, memory)
   - Can raise additional interrupts

3. **Interrupt Queue** - Interrupts are:
   - Queued in FIFO order
   - Processed immediately on next `vm.step()`
   - Deferred if interrupts are disabled after being queued; events raised
     while disabled are ignored

### Dispatch Order

Pending interrupts are processed in FIFO order. If an interrupt is raised while a handler is running, it is left queued for the next VM step.

## Best Practices

1. **Keep handlers fast** - Interrupt handlers should complete quickly to avoid blocking the main loop.

2. **Register matching IDs** - The ID passed to `registerHandler` must match the ID passed to `raiseInterrupt`.

3. **Enable/disable wisely** - Use `SEI`/`CLI` opcodes to control interrupts during critical sections.

4. **Avoid recursive interrupts** - A handler shouldn't raise the same interrupt type indefinitely.

5. **Test thoroughly** - Interrupts can introduce subtle timing bugs. Test edge cases.

## Planned Enhancements

- [ ] Interrupt vectors (jump table for handlers)
- [ ] Maskable vs non-maskable interrupts
- [ ] Interrupt nesting levels
- [ ] Hardware-specific interrupt simulation (real timing)

