import { InterruptController } from './interrupt.js';

export interface Registers {
    a: number;
    b: number;
    pc: number;
    zf: number;
    cf: number;
    of: number;
}

export interface ExecutionSnapshot {
    pc: number;
    op: number;
    registers: Registers;
}

export interface VMState {
    halted: boolean;
    cycleCount: number;
    registers: Registers;
    memory: Uint8Array;
    pc: number;
}

export interface DebugInfo {
    debugLog: string[];
    executionHistory: ExecutionSnapshot[];
    currentState: VMState;
}

export interface ExecutionResult {
    cyclesRun: number;
    totalCycles: number;
    halted: boolean;
    registers: Registers;
}

export class NebulaVM {
    private memSize: number;
    private mem: Uint8Array;
    private regs: Registers;
    private halted: boolean;
    private cycleCount: number;
    private interruptController: InterruptController;
    private enableDebug: boolean;
    private debugLog: string[];
    private executionHistory: ExecutionSnapshot[];
    private maxHistorySize: number;
    private programLength: number;

    constructor(memSize: number = 256, enableDebug: boolean = false) {
        if (!Number.isInteger(memSize) || memSize < 1 || memSize > 256) {
            throw new RangeError('memSize must be an integer from 1 to 256.');
        }
        this.memSize = memSize;
        this.mem = new Uint8Array(memSize);
        this.regs = {
            a: 0,
            b: 0,
            pc: 0,
            zf: 0,
            cf: 0,
            of: 0,
        };
        this.halted = true;
        this.cycleCount = 0;
        this.interruptController = new InterruptController();
        this.enableDebug = enableDebug;
        this.debugLog = [];
        this.executionHistory = [];
        this.programLength = 0;
        this.maxHistorySize = 100;
        this.programLength = 0;
    }

    flash(bytes: Uint8Array): void {
        if (!(bytes instanceof Uint8Array)) {
            throw new Error('flash() expects Uint8Array');
        }
        if (bytes.length > this.memSize) {
            throw new Error(`Program too large: ${bytes.length} > ${this.memSize}`);
        }

        this.mem.fill(0);
        this.mem.set(bytes);
        this.regs = { a: 0, b: 0, pc: 0, zf: 0, cf: 0, of: 0 };
        this.halted = false;
        this.cycleCount = 0;
        this.debugLog = [];
        this.executionHistory = [];
        this.programLength = bytes.length;

        if (this.enableDebug) {
            this.debug(`Program flashed: ${bytes.length} bytes`);
        }
    }

    step(): void {
        // Dispatch queued hardware events before fetching the next instruction.
        try {
            this.interruptController.processPendingInterrupts(this);
        } catch (error) {
            if (this.enableDebug) {
                this.debug(`Interrupt error: ${error instanceof Error ? error.message : String(error)}`);
            }
            this.halted = true;
            return;
        }

        if (this.halted) return;

        const currentPC = this.regs.pc;
        if (!Number.isInteger(currentPC) || currentPC < 0 || currentPC >= this.memSize) {
            if (this.enableDebug) this.debug(`Program counter out of bounds: ${currentPC}`);
            this.halted = true;
            return;
        }
        const op = this.mem[this.regs.pc++];

        if (this.enableDebug) {
            this.debug(`PC: 0x${currentPC.toString(16).padStart(2, '0')} | OP: 0x${op.toString(16).padStart(2, '0')}`);
        }

        this.recordExecution(currentPC, op);

        try {
            if ([0x01, 0x02, 0x06, 0x07, 0x12, 0x13, 0x14].includes(op) &&
                (this.regs.pc >= this.memSize || this.regs.pc >= this.programLength)) {
                if (this.enableDebug) this.debug(`Missing operand for opcode 0x${op.toString(16).padStart(2, '0')}`);
                this.halted = true;
                this.cycleCount++;
                return;
            }
            switch (op) {
                case 0x00: this.instr_HLT(); break;
                case 0x01: this.instr_LDA(); break;
                case 0x02: this.instr_LDB(); break;
                case 0x03: this.instr_ADD(); break;
                case 0x04: this.instr_SUB(); break;
                case 0x05: this.instr_CMP(); break;
                case 0x06: this.instr_JZ(); break;
                case 0x07: this.instr_JMP(); break;
                case 0x08: this.instr_SEI(); break;
                case 0x09: this.instr_CLI(); break;
                case 0x0A: this.instr_MUL(); break;
                case 0x0B: this.instr_DIV(); break;
                case 0x0C: this.instr_AND(); break;
                case 0x0D: this.instr_OR(); break;
                case 0x0E: this.instr_XOR(); break;
                case 0x0F: this.instr_NOT(); break;
                case 0x10: this.instr_SHL(); break;
                case 0x11: this.instr_SHR(); break;
                case 0x12: this.instr_STA(); break;
                case 0x13: this.instr_LDM(); break;
                case 0x14: this.instr_STM(); break;
                case 0x15: this.instr_INC(); break;
                case 0x16: this.instr_DEC(); break;
                case 0x17: this.instr_SWAP(); break;
                case 0x18: this.instr_NOP(); break;
                default:
                    if (this.enableDebug) {
                        this.debug(`Invalid opcode: 0x${op.toString(16).padStart(2, '0')}`);
                    }
                    this.halted = true;
            }
        } catch (error) {
            if (this.enableDebug) {
                this.debug(`Execution error: ${error instanceof Error ? error.message : String(error)}`);
            }
            this.halted = true;
        }

        this.cycleCount++;
    }

    run(maxCycles: number = 10000): ExecutionResult {
        if (!Number.isSafeInteger(maxCycles) || maxCycles < 0) {
            throw new RangeError('maxCycles must be a non-negative safe integer.');
        }
        let cycles = 0;
        while (!this.halted && cycles < maxCycles) {
            this.step();
            cycles++;
        }

        return {
            cyclesRun: cycles,
            totalCycles: this.cycleCount,
            halted: this.halted,
            registers: { ...this.regs },
        };
    }

    private instr_HLT(): void {
        this.halted = true;
        if (this.enableDebug) this.debug('HLT: Halt');
    }

    private instr_LDA(): void {
        const val = this.mem[this.regs.pc++];
        this.regs.a = val;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`LDA 0x${val.toString(16).padStart(2, '0')} -> A`);
    }

    private instr_LDB(): void {
        const val = this.mem[this.regs.pc++];
        this.regs.b = val;
        this.updateZeroFlag(this.regs.b);
        if (this.enableDebug) this.debug(`LDB 0x${val.toString(16).padStart(2, '0')} -> B`);
    }

    private instr_ADD(): void {
        const result = this.regs.a + this.regs.b;
        this.regs.cf = result > 0xff ? 1 : 0;
        this.regs.a = result & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`ADD: A(0x${this.regs.a.toString(16).padStart(2, '0')}) + B = 0x${result.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_SUB(): void {
        const result = this.regs.a - this.regs.b;
        this.regs.cf = result < 0 ? 1 : 0;
        this.regs.a = result & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`SUB: A(0x${this.regs.a.toString(16).padStart(2, '0')}) - B = 0x${result.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_CMP(): void {
        const result = this.regs.a - this.regs.b;
        this.regs.cf = result < 0 ? 1 : 0;
        this.updateZeroFlag(result & 0xff);
        if (this.enableDebug) this.debug(`CMP: A=0x${this.regs.a.toString(16).padStart(2, '0')}, B=0x${this.regs.b.toString(16).padStart(2, '0')}, ZF=${this.regs.zf}, CF=${this.regs.cf}`);
    }

    private instr_JZ(): void {
        const addr = this.mem[this.regs.pc++];
        if (this.regs.zf) {
            if (addr >= this.memSize) {
                if (this.enableDebug) this.debug(`JZ: Jump address out of bounds: 0x${addr.toString(16).padStart(2, '0')}`);
                this.halted = true;
                return;
            }
            this.regs.pc = addr;
            if (this.enableDebug) this.debug(`JZ: Jump to 0x${addr.toString(16).padStart(2, '0')} (taken)`);
        } else if (this.enableDebug) {
            this.debug(`JZ: Jump to 0x${addr.toString(16).padStart(2, '0')} (not taken)`);
        }
    }

    private instr_JMP(): void {
        const addr = this.mem[this.regs.pc++];
        if (addr >= this.memSize) {
            if (this.enableDebug) this.debug(`JMP: Jump address out of bounds: 0x${addr.toString(16).padStart(2, '0')}`);
            this.halted = true;
            return;
        }
        this.regs.pc = addr;
        if (this.enableDebug) this.debug(`JMP: Unconditional jump to 0x${addr.toString(16).padStart(2, '0')}`);
    }

    private instr_SEI(): void {
        this.interruptController.setInterruptsEnabled(true);
        if (this.enableDebug) this.debug('SEI: Interrupts enabled');
    }

    private instr_CLI(): void {
        this.interruptController.setInterruptsEnabled(false);
        if (this.enableDebug) this.debug('CLI: Interrupts disabled');
    }

    private instr_MUL(): void {
        const result = this.regs.a * this.regs.b;
        this.regs.cf = result > 0xff ? 1 : 0;
        this.regs.a = result & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`MUL: A(0x${this.regs.a.toString(16).padStart(2, '0')}) * B = 0x${result.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_DIV(): void {
        if (this.regs.b === 0) {
            this.raiseInterrupt(0x06);
            if (this.enableDebug) this.debug('DIV: Division by zero!');
            return;
        }

        const result = Math.floor(this.regs.a / this.regs.b);
        this.regs.a = result & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`DIV: A(0x${this.regs.a.toString(16).padStart(2, '0')}) / B = 0x${result.toString(16).padStart(2, '0')}`);
    }

    private instr_AND(): void {
        this.regs.a = this.regs.a & this.regs.b;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`AND: A &= B -> 0x${this.regs.a.toString(16).padStart(2, '0')}`);
    }

    private instr_OR(): void {
        this.regs.a = this.regs.a | this.regs.b;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`OR: A |= B -> 0x${this.regs.a.toString(16).padStart(2, '0')}`);
    }

    private instr_XOR(): void {
        this.regs.a = this.regs.a ^ this.regs.b;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`XOR: A ^= B -> 0x${this.regs.a.toString(16).padStart(2, '0')}`);
    }

    private instr_NOT(): void {
        this.regs.a = (~this.regs.a) & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`NOT: A = ~A -> 0x${this.regs.a.toString(16).padStart(2, '0')}`);
    }

    private instr_SHL(): void {
        this.regs.cf = (this.regs.a & 0x80) ? 1 : 0;
        this.regs.a = (this.regs.a << 1) & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`SHL: A <<= 1 -> 0x${this.regs.a.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_SHR(): void {
        this.regs.cf = this.regs.a & 0x01;
        this.regs.a = this.regs.a >> 1;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`SHR: A >>= 1 -> 0x${this.regs.a.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_STA(): void {
        const addr = this.mem[this.regs.pc++];
        if (addr >= this.memSize) {
            if (this.enableDebug) this.debug(`STA: Address out of bounds: 0x${addr.toString(16).padStart(2, '0')}`);
            return;
        }
        this.mem[addr] = this.regs.a;
        if (this.enableDebug) this.debug(`STA: A(0x${this.regs.a.toString(16).padStart(2, '0')}) -> [0x${addr.toString(16).padStart(2, '0')}]`);
    }

    private instr_LDM(): void {
        const addr = this.mem[this.regs.pc++];
        if (addr >= this.memSize) {
            if (this.enableDebug) this.debug(`LDM: Address out of bounds: 0x${addr.toString(16).padStart(2, '0')}`);
            return;
        }
        this.regs.a = this.mem[addr];
        if (this.enableDebug) this.debug(`LDM: [0x${addr.toString(16).padStart(2, '0')}](0x${this.regs.a.toString(16).padStart(2, '0')}) -> A`);
    }

    private instr_STM(): void {
        const addr = this.mem[this.regs.pc++];
        if (addr >= this.memSize) {
            if (this.enableDebug) this.debug(`STM: Address out of bounds: 0x${addr.toString(16).padStart(2, '0')}`);
            return;
        }
        this.mem[addr] = this.regs.b;
        if (this.enableDebug) this.debug(`STM: B(0x${this.regs.b.toString(16).padStart(2, '0')}) -> [0x${addr.toString(16).padStart(2, '0')}]`);
    }

    private instr_INC(): void {
        const result = this.regs.a + 1;
        this.regs.cf = result > 0xff ? 1 : 0;
        this.regs.a = result & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`INC: A++ -> 0x${this.regs.a.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_DEC(): void {
        const result = this.regs.a - 1;
        this.regs.cf = result < 0 ? 1 : 0;
        this.regs.a = result & 0xff;
        this.updateZeroFlag(this.regs.a);
        if (this.enableDebug) this.debug(`DEC: A-- -> 0x${this.regs.a.toString(16).padStart(2, '0')}, CF=${this.regs.cf}`);
    }

    private instr_SWAP(): void {
        [this.regs.a, this.regs.b] = [this.regs.b, this.regs.a];
        if (this.enableDebug) this.debug(`SWAP: A <-> B (A=0x${this.regs.a.toString(16).padStart(2, '0')}, B=0x${this.regs.b.toString(16).padStart(2, '0')})`);
    }

    private instr_NOP(): void {
        if (this.enableDebug) this.debug('NOP: No operation');
    }

    private updateZeroFlag(value: number): void {
        this.regs.zf = value === 0 ? 1 : 0;
    }

    private debug(message: string): void {
        if (this.enableDebug) {
            this.debugLog.push(`[Cycle ${this.cycleCount}] ${message}`);
            if (this.debugLog.length > 1000) {
                this.debugLog.shift();
            }
        }
    }

    private recordExecution(pc: number, op: number): void {
        this.executionHistory.push({ pc, op, registers: { ...this.regs } });
        if (this.executionHistory.length > this.maxHistorySize) {
            this.executionHistory.shift();
        }
    }

    getInterruptController(): InterruptController {
        return this.interruptController;
    }

    raiseInterrupt(interruptId: number): void {
        this.interruptController.raiseInterrupt(interruptId);
    }

    getState(): VMState {
        return {
            halted: this.halted,
            cycleCount: this.cycleCount,
            registers: { ...this.regs },
            memory: new Uint8Array(this.mem),
            pc: this.regs.pc,
        };
    }

    getDebugInfo(): DebugInfo {
        return {
            debugLog: [...this.debugLog],
            executionHistory: [...this.executionHistory],
            currentState: this.getState(),
        };
    }

    reset(): void {
        this.mem.fill(0);
        this.regs = { a: 0, b: 0, pc: 0, zf: 0, cf: 0, of: 0 };
        this.halted = true;
        this.cycleCount = 0;
        this.debugLog = [];
        this.executionHistory = [];
    }
}

export default NebulaVM;
