import { InterruptController } from './interrupt-runtime.js';

export interface InterruptHandler {
    id: number;
    interruptId: number;
    callback: (vm: any) => void;
    enabled: boolean;
}

export { InterruptController };

export enum InterruptType {
    TIMER = 0x01,
    KEYBOARD = 0x02,
    MOUSE = 0x03,
    VIDEO_VBLANK = 0x04,
    MEMORY_ACCESS = 0x05,
    MATH_ERROR = 0x06,
    USER_SIGNAL = 0x07,
    IO_COMPLETE = 0x08,
}
