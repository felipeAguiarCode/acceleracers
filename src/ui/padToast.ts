/**
 * Controller toast (R185): when a gamepad connects (in the menus or in a race) a notice slides up at the bottom
 * centre with the controller drawn in line art, the model and the main buttons; it leaves on its own after a few
 * seconds. Unplugging shows the same notice, in red. Lives on the body, over every screen.
 */
import { PAD, isSonyPadId, mergePadBindings, padButtonLabel, type PadBindings, type PadStyle } from '../input';
import { padArt } from './controlArt';
import { isWheelDevice, type RacingWheelProfile } from '../racingWheel';

export const PAD_TOAST = { seconds: 4.2 };

export interface PadToast {
  show(connected: boolean, gamepadId: string, padBindings: PadBindings, racingWheel?: RacingWheelProfile | null): void;
  readonly element: HTMLElement;
}

/** PlayStation pads by their id (vendor 054c or the names they report; an Xbox pad never is one). */
export const isSonyPad = isSonyPadId;

/** Short model line for the toast: the family and the name the browser reports (without the driver details). */
export function padModel(id: string): string {
  const family = isSonyPad(id) ? 'PLAYSTATION' : 'XBOX / XINPUT';
  const name = id.replace(/\(.*$/, '').replace(/[^\w\s\-+.]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).toUpperCase();
  return name && !/^[0-9A-F-]+$/.test(name) ? `${family} · ${name}` : family;
}

/** The main buttons in one line, with the player's buttons (R179 gears, R336 pedals; a partial set takes the defaults). */
export function padHints(style: PadStyle, given: Partial<PadBindings>): string {
  const padBindings = mergePadBindings(given);
  const named = (index: number) => padButtonLabel(index, style);
  const list = (indices: number[]) => indices.map(named).join('/');
  const rear = padBindings.rearView.length ? ` · ${list(padBindings.rearView)} OLHA ATRÁS` : '';
  return `${named(padBindings.throttle[0] ?? PAD.RT)} ACELERA · ${named(padBindings.brake[0] ?? PAD.LT)} FREIA · ${list(padBindings.shiftUp)} SOBE · ${list(padBindings.shiftDown)} REDUZ${rear} · ${named(PAD.START)} PAUSA`;
}

const escape = (text: string) => text.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

export function createPadToast(parent: HTMLElement = document.body): PadToast {
  const element = document.createElement('div');
  element.className = 'pad-toast';
  element.setAttribute('role', 'status');
  element.setAttribute('aria-live', 'polite');
  parent.appendChild(element);
  let timer = 0;
  return {
    element,
    show(connected, gamepadId, padBindings, racingWheel = null) {
      const style: PadStyle = isSonyPad(gamepadId) ? 'playstation' : 'xbox';
      const wheel = isWheelDevice(gamepadId, racingWheel);
      const wheelReady = racingWheel && Object.values(racingWheel.axes).some(axis => axis.device === gamepadId);
      element.innerHTML = `${wheel ? '' : `<span class="pad-toast-art">${padArt(style, new Set(), 96)}</span>`}
        <span class="pad-toast-text">
          <b>${wheel ? 'VOLANTE' : 'CONTROLE'} ${connected ? 'CONECTADO' : 'DESCONECTADO'}</b>
          <em>${escape(wheel ? gamepadId.split('(')[0].trim().slice(0, 36) : padModel(gamepadId))}</em>
          <small>${connected ? wheel ? wheelReady ? 'CALIBRAÇÃO CARREGADA' : 'CONTROLS · CALIBRATE WHEEL' : escape(padHints(style, padBindings))
            : 'TECLADO ATIVO · CONECTE DE NOVO PARA VOLTAR'}</small>
        </span>`;
      element.classList.toggle('off', !connected);
      element.classList.remove('show');
      void element.offsetWidth;
      element.classList.add('show');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => element.classList.remove('show'), PAD_TOAST.seconds * 1000);
    },
  };
}
