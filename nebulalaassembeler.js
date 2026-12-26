const instructions = new Map([
    ['HLT', { opcode: 0x00, operands: 0 }],
    ['LDA', { opcode: 0x01, operands: 1 }],
    ['LDB', { opcode: 0x02, operands: 1 }],
    ['ADD', { opcode: 0x03, operands: 0 }],
    ['SUB', { opcode: 0x04, operands: 0 }],
    ['CMP', { opcode: 0x05, operands: 0 }],
    ['JZ', { opcode: 0x06, operands: 1 }],
    ['JMP', { opcode: 0x07, operands: 1 }],
    ['SEI', { opcode: 0x08, operands: 0 }],
    ['CLI', { opcode: 0x09, operands: 0 }],
    ['MUL', { opcode: 0x0a, operands: 0 }],
    ['DIV', { opcode: 0x0b, operands: 0 }],
    ['AND', { opcode: 0x0c, operands: 0 }],
    ['OR', { opcode: 0x0d, operands: 0 }],
    ['XOR', { opcode: 0x0e, operands: 0 }],
    ['NOT', { opcode: 0x0f, operands: 0 }],
    ['SHL', { opcode: 0x10, operands: 0 }],
    ['SHR', { opcode: 0x11, operands: 0 }],
    ['STA', { opcode: 0x12, operands: 1 }],
    ['LDM', { opcode: 0x13, operands: 1 }],
    ['STM', { opcode: 0x14, operands: 1 }],
    ['INC', { opcode: 0x15, operands: 0 }],
    ['DEC', { opcode: 0x16, operands: 0 }],
    ['SWAP', { opcode: 0x17, operands: 0 }],
    ['NOP', { opcode: 0x18, operands: 0 }],
]);

export const NebulaAssembler = {
    compile(source) {
        if (typeof source !== 'string') {
            throw new TypeError('Assembly source must be a string.');
        }

        const labels = new Map();
        const parsedInstructions = [];
        let address = 0;

        for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
            let line = rawLine.replace(/[;#].*$/, '').trim();
            if (!line) continue;

            const labelMatch = /^([A-Za-z_]\w*):(?:\s*(.*))?$/.exec(line);
            if (labelMatch) {
                const [, label, remainder = ''] = labelMatch;
                if (labels.has(label)) {
                    throw new SyntaxError(`Duplicate label "${label}" on line ${index + 1}.`);
                }
                labels.set(label, address);
                line = remainder.trim();
                if (!line) continue;
            }

            const [mnemonic, ...tokens] = line.split(/\s+/);
            const name = mnemonic.toUpperCase();
            const instruction = instructions.get(name);
            if (!instruction) {
                throw new SyntaxError(`Unknown instruction "${mnemonic}" on line ${index + 1}.`);
            }
            if (tokens.length !== instruction.operands) {
                throw new SyntaxError(
                    `${name} expects ${instruction.operands} operand(s) on line ${index + 1}.`,
                );
            }

            parsedInstructions.push({ name, instruction, operand: tokens[0], line: index + 1 });
            address += 1 + instruction.operands;
            if (address > 0x100) {
                throw new RangeError(`Program exceeds the 256-byte address space on line ${index + 1}.`);
            }
        }

        if (parsedInstructions.length === 0) {
            throw new SyntaxError('Assembly source must contain at least one instruction.');
        }

        const binary = [];
        for (const { name, instruction, operand, line } of parsedInstructions) {
            binary.push(instruction.opcode);
            if (instruction.operands === 0) continue;

            const value = labels.has(operand) ? labels.get(operand) : Number(operand);
            if (!Number.isInteger(value) || value < 0 || value > 0xff) {
                throw new RangeError(
                    `${name} operand "${operand}" must be a byte value or a valid label on line ${line}.`,
                );
            }
            binary.push(value);
        }

        return new Uint8Array(binary);
    },
};
