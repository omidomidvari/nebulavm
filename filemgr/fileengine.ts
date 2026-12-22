export class FileEngine {
    static save(name: string, data: Uint8Array) {
        let binary = '';
        for (let offset = 0; offset < data.length; offset += 0x8000) {
            binary += String.fromCharCode(...data.subarray(offset, offset + 0x8000));
        }
        localStorage.setItem(`nvm_file_${name}`, btoa(binary));
    }

    static load(name: string): Uint8Array | null {
        const raw = localStorage.getItem(`nvm_file_${name}`);
        if (raw === null) return null;
        const binary = atob(raw);
        return Uint8Array.from(binary, character => character.charCodeAt(0));
    }
}
