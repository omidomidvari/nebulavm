import { NebulaVM } from './src/nebulavm.js';
import { InterruptType } from './src/interrupt.js';
import { NebulaAssembler } from './nebulalaassembeler.js';
import { UIEngine } from './src/uiengine.js';
import { FileEngine } from './filemgr/fileengine.js';
import { assertValidProgram } from './corruptedfilechecker.js';
import { triggerCrashScreen } from './crashscreen.js';

declare global {
  var nebulavm: NebulaVM;
  var raiseInterrupt: (id: number) => void;
}

const vm = new NebulaVM();
const interruptCtrl = vm.getInterruptController();

interruptCtrl.registerHandler(InterruptType.TIMER, () => console.log('Timer interrupt fired!'));
interruptCtrl.registerHandler(InterruptType.KEYBOARD, () => console.log('Keyboard interrupt fired!'));

const programSource = `
  LDA 0
  LDB 1
  ADD
  STA 255
  SEI
  HLT
`;

const bin = assertValidProgram(NebulaAssembler.compile(programSource), 256);
vm.flash(bin);

function loop(ui: UIEngine) {
  try {
    vm.step();
    ui.render(vm.getState().memory);
    if (typeof requestAnimationFrame === 'function' && !vm.getState().halted) {
      requestAnimationFrame(() => loop(ui));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    triggerCrashScreen('NEBULA_SYSTEM_FAILURE', {
      source: 'main.ts', reason: message, stack: error instanceof Error ? error.stack || '' : '',
    });
    throw error;
  }
}

if (typeof window !== 'undefined') {
  FileEngine.save('boot', bin);
  const ui = new UIEngine('screen');
  loop(ui);
}

(globalThis).nebulavm = vm;
(globalThis).raiseInterrupt = (id) => vm.raiseInterrupt(id);
