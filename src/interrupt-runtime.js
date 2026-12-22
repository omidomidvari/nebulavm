/** @typedef {{id: number, interruptId: number, callback: (vm: any) => void, enabled: boolean}} InterruptHandler */

export class InterruptController {
    constructor() {
        /** @type {Map<number, InterruptHandler>} */
        this.handlers = new Map();
        /** @type {number[]} */
        this.interruptQueue = [];
        this.interruptEnabled = true;
        /** @type {number | null} */
        this.currentInterrupt = null;
        this.nextHandlerId = 0;
    }

    /**
     * @param {number} interruptId
     * @param {(vm: any) => void} callback
     */
    registerHandler(interruptId, callback) {
        if (!Number.isInteger(interruptId) || interruptId < 0 || interruptId > 0xff) {
            throw new RangeError('interruptId must be an integer from 0 to 255.');
        }
        if (typeof callback !== 'function') {
            throw new TypeError('Interrupt handler must be a function.');
        }
        const id = this.nextHandlerId++;
        this.handlers.set(id, {
            id,
            interruptId,
            callback,
            enabled: true,
        });
        return id;
    }

    /** @param {number} handlerId */
    unregisterHandler(handlerId) {
        return this.handlers.delete(handlerId);
    }

    /** @param {number} handlerId @param {boolean} enabled */
    setHandlerEnabled(handlerId, enabled) {
        const handler = this.handlers.get(handlerId);
        if (handler) handler.enabled = enabled;
    }

    /** @param {boolean} enabled */
    setInterruptsEnabled(enabled) {
        this.interruptEnabled = enabled;
    }

    /** @param {number} interruptId */
    raiseInterrupt(interruptId) {
        if (!Number.isInteger(interruptId) || interruptId < 0 || interruptId > 0xff) {
            throw new RangeError('interruptId must be an integer from 0 to 255.');
        }
        if (this.interruptEnabled) this.interruptQueue.push(interruptId);
    }

    /** @param {any} vm */
    processPendingInterrupts(vm) {
        if (!this.interruptEnabled || this.interruptQueue.length === 0) return;

        const pendingCount = this.interruptQueue.length;

        for (let index = 0; index < pendingCount; index++) {
            if (!this.interruptEnabled) break;
            const interruptId = this.interruptQueue.shift();
            if (interruptId === undefined) continue;

            const handler = Array.from(this.handlers.values())
                .find(item => item.enabled && item.interruptId === interruptId);
            if (!handler) continue;

            this.currentInterrupt = handler.id;
            try {
                handler.callback(vm);
            } finally {
                this.currentInterrupt = null;
            }
        }
    }

    /** @returns {number | null} */
    getCurrentInterrupt() {
        return this.currentInterrupt;
    }

    /** @returns {InterruptHandler[]} */
    getHandlers() {
        return Array.from(this.handlers.values());
    }

    clearQueue() {
        this.interruptQueue = [];
    }

    reset() {
        this.handlers.clear();
        this.interruptQueue = [];
        this.currentInterrupt = null;
        this.interruptEnabled = true;
        this.nextHandlerId = 0;
    }
}

