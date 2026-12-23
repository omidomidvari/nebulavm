export class FileEngine {
    static save(name: string, data: Uint8Array) {
        if (typeof name !== 'string' || name.length === 0) {
            throw new TypeError('FileEngine name must be a non-empty string.');
        }
        if (!(data instanceof Uint8Array)) {
            throw new TypeError('FileEngine.save() expects Uint8Array data.');
        }
        if (typeof localStorage === 'undefined') {
            throw new Error('FileEngine requires browser localStorage.');
        }
        if (typeof btoa === 'undefined') {
            throw new Error('FileEngine requires browser btoa support.');
        }
        let binary = '';
        for (let offset = 0; offset < data.length; offset += 0x8000) {
            binary += String.fromCharCode(...data.subarray(offset, offset + 0x8000));
        }
        localStorage.setItem(`nvm_file_${name}`, btoa(binary));
    }

    static load(name: string): Uint8Array | null {
        if (typeof name !== 'string' || name.length === 0) {
            throw new TypeError('FileEngine name must be a non-empty string.');
        }
        if (typeof localStorage === 'undefined') {
            throw new Error('FileEngine requires browser localStorage.');
        }
        if (typeof atob === 'undefined') {
            throw new Error('FileEngine requires browser atob support.');
        }
        const raw = localStorage.getItem(`nvm_file_${name}`);
        if (raw === null) return null;
        const binary = atob(raw);
        return Uint8Array.from(binary, character => character.charCodeAt(0));
    }
}
