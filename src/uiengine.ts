export class UIEngine {
    private ctx: CanvasRenderingContext2D;
    
    constructor(canvasId: string) {
        if (typeof canvasId !== 'string' || canvasId.length === 0) {
            throw new TypeError('UIEngine expects a non-empty canvas element ID.');
        }
        if (typeof document === 'undefined') {
            throw new Error('UIEngine requires a browser document.');
        }
        if (typeof HTMLCanvasElement === 'undefined') {
            throw new Error('UIEngine requires browser HTMLCanvasElement support.');
        }
        const canvas = document.getElementById(canvasId);
        if (!canvas || !(canvas instanceof HTMLCanvasElement)) {
            throw new Error(`Canvas element "${canvasId}" was not found.`);
        }
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error(`Canvas element "${canvasId}" does not support 2D rendering.`);
        }
        this.ctx = context;
    }

    render(memory: Uint8Array) {
        if (!(memory instanceof Uint8Array) || memory.length < 256) {
            throw new TypeError('UIEngine.render() expects at least 256 bytes of VM memory.');
        }
        // Clear frame
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, 256, 256);

        // Map memory address 255 to X position
        const x = memory[255];
        this.ctx.fillStyle = '#0f0';
        this.ctx.fillRect(x, 100, 10, 10);
    }
}
