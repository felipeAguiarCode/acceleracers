import { PAD, readPadLayout } from '../input';
import { browserGamepads, isWheelDevice } from '../racingWheel';
import { PHOTO_DEFAULTS, PHOTO_STYLES, photoFrame, type PhotoSettings } from '../photoMode';
import type { PhotoMovement } from '../render/photoCamera';

interface PhotoHost {
  start(settings: PhotoSettings): void;
  stop(): void;
  back(): void;
  resetCamera(): void;
  move(delta: PhotoMovement): void;
  inclination(): number;
  focus(x: number, y: number): number | null;
  capture(): Promise<Blob | null>;
}

const selects = (key: keyof PhotoSettings, label: string, options: [string | number, string][]) =>
  `<label class="photo-row"><span>${label}</span><select data-photo-setting="${key}">${options.map(([value, name]) => `<option value="${value}">${name}</option>`).join('')}</select></label>`;
const range = (key: keyof PhotoSettings, label: string, min: number, max: number, step: number, unit = '') =>
  `<label class="photo-row photo-range"><span>${label}</span><output data-photo-output="${key}" data-unit="${unit}"></output><input type="range" data-photo-setting="${key}" min="${min}" max="${max}" step="${step}"></label>`;
const check = (key: keyof PhotoSettings, label: string) =>
  `<label class="photo-row"><span>${label}</span><input type="checkbox" data-photo-setting="${key}"></label>`;

const eyes = '<span class="photo-eye" aria-hidden="true"></span>';
const deadzone = (n: number) => Math.sign(n) * Math.max(0, Math.abs(n) - .17) / .83;
const activePad = () => Array.from(browserGamepads()).find(pad => pad?.connected && !isWheelDevice(pad.id, null) && pad.axes.length >= 2 && pad.buttons.length >= 10);

export function createPhotoMenu(root: HTMLElement, host: PhotoHost) {
  root.innerHTML = `
    <div class="photo-surface" data-photo-surface aria-hidden="true"></div>
    <div class="photo-frame" data-photo-frame aria-hidden="true">
      <div class="photo-grid" data-photo-grid></div><i class="photo-level" data-photo-level></i>
      <i class="photo-focus-mark" data-photo-focus hidden></i>
    </div>
    <section class="photo-panel" data-photo-panel aria-labelledby="photo-title">
      <header class="photo-header"><h2 id="photo-title">Modo Foto</h2><button type="button" class="photo-close" data-photo-action="back" aria-label="Voltar à pausa" title="Voltar (Esc)">×</button></header>
      <nav class="photo-tabs" aria-label="Ajustes da foto">
        <button type="button" data-photo-tab="camera">Câmera</button>
        <button type="button" data-photo-tab="image">Imagem</button>
        <button type="button" data-photo-tab="frame">Composição</button>
      </nav>
      <div class="photo-options" data-photo-page="camera">
        ${selects('camera', 'Perspectiva', [['player', 'Câmera do jogador'], ['free', 'Câmera livre']])}
        ${range('zoom', 'Zoom', .5, 5, .05, '×')}
        ${selects('focus', 'Foco', [['auto', 'Automático'], ['manual', 'Manual']])}
        ${range('focusDistance', 'Distância do foco', 1, 120, .1, ' m')}
        ${check('portrait', 'Retrato')}
        ${range('aperture', 'Abertura', 1.4, 16, .1)}
        ${range('roll', 'Inclinação', -45, 45, 1, '°')}
        <button type="button" class="photo-text-action" data-photo-action="recenter">Recentralizar câmera</button>
      </div>
      <div class="photo-options" data-photo-page="image" hidden>
        ${range('exposure', 'Exposição', -2, 2, .1, ' EV')}
        ${selects('flash', 'Flash', [['off', 'Desligado'], ['auto', 'Automático'], ['on', 'Ligado']])}
        ${selects('style', 'Estilo', Object.entries(PHOTO_STYLES).map(([id, preset]) => [id, preset.label]))}
        ${range('tone', 'Tom', -1, 1, .05)}
        ${range('warmth', 'Temperatura', -1, 1, .05)}
        ${range('intensity', 'Intensidade do estilo', 0, 1, .05)}
      </div>
      <div class="photo-options" data-photo-page="frame" hidden>
        ${selects('ratio', 'Proporção', [['native', 'Tela inteira'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', '1:1']])}
        ${selects('grid', 'Grade', [['off', 'Desligada'], ['thirds', 'Regra dos terços'], ['quarters', 'Grade 4 × 4'], ['golden', 'Proporção áurea'], ['cross', 'Mira central']])}
        ${check('level', 'Nível')}
        ${selects('timer', 'Temporizador', [[0, 'Desligado'], [3, '3 segundos'], [5, '5 segundos'], [10, '10 segundos']])}
      </div>
      <footer class="photo-footer">
        <button type="button" class="photo-shutter" data-photo-action="capture">Salvar foto</button>
        <button type="button" class="photo-text-action" data-photo-action="reset">Restaurar</button>
        <a class="photo-text-action" data-photo-download hidden>Baixar novamente</a>
      </footer>
      <p class="photo-hint" data-photo-help></p>
      <p class="photo-status" role="status" data-photo-status hidden></p>
    </section>
    <button type="button" class="photo-toggle" data-photo-action="toggle" aria-pressed="false" title="Mostrar ou esconder a interface (H)">${eyes}<span>Esconder interface</span><kbd>H</kbd></button>
    <div class="photo-count" data-photo-count role="status" hidden></div>`;

  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const fields = Array.from(root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-photo-setting]'));
  const frame = q('[data-photo-frame]');
  const surface = q('[data-photo-surface]');
  const panel = q('[data-photo-panel]');
  const grid = q('[data-photo-grid]');
  const level = q('[data-photo-level]');
  const marker = q('[data-photo-focus]');
  const toggle = q<HTMLButtonElement>('[data-photo-action="toggle"]');
  const shutter = q<HTMLButtonElement>('[data-photo-action="capture"]');
  const status = q('[data-photo-status]');
  const count = q('[data-photo-count]');
  const download = q<HTMLAnchorElement>('[data-photo-download]');
  const help = q('[data-photo-help]');
  const backButton = q('[data-photo-action="back"]');
  const playerCamera = q<HTMLOptionElement>('[data-photo-setting="camera"] option[value="player"]');
  const settings: PhotoSettings = { ...PHOTO_DEFAULTS };
  const keys = new Set<string>();
  let active = false;
  let hidden = false;
  let busy = false;
  let deadline = 0;
  let generation = 0;
  let focusUntil = 0;
  let tab = 'camera';
  let url: string | undefined;
  let lastPad: number | undefined;
  let prior: boolean[] = [];
  let usePad = false;
  let pointer: { id: number; x: number; y: number; moved: boolean; pan: boolean } | undefined;

  function resize() {
    if (!active) return;
    const rect = photoFrame(root.clientWidth, root.clientHeight, settings.ratio);
    Object.assign(frame.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  }

  function refreshHelp() {
    help.textContent = usePad
      ? 'Analógicos para mover e olhar · Gatilhos à altura · X/□ foto · Y/△ interface · B/○ voltar'
      : settings.camera === 'free' ? 'WASD move · Q/E altura · arraste para olhar · Espaço fotografa'
        : 'Arraste na câmera livre · Clique na cena para focar · Espaço fotografa';
  }

  function refresh() {
    for (const field of fields) {
      const key = field.dataset.photoSetting as keyof PhotoSettings;
      const value = settings[key];
      if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = !!value;
      else field.value = String(value);
      field.disabled = key === 'aperture' && !settings.portrait || key === 'focusDistance' && settings.focus !== 'manual';
      const output = root.querySelector<HTMLOutputElement>(`[data-photo-output="${key}"]`);
      if (output) {
        const label = Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
        output.value = key === 'aperture' ? `f/${label}` : `${label}${output.dataset.unit}`;
      }
    }
    grid.dataset.grid = settings.grid;
    level.hidden = !settings.level;
    surface.dataset.camera = settings.camera;
    refreshHelp();
    resize();
  }

  function switchTab(next: string) {
    tab = next;
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-photo-tab]')) button.setAttribute('aria-pressed', String(button.dataset.photoTab === tab));
    for (const page of root.querySelectorAll<HTMLElement>('[data-photo-page]')) page.hidden = page.dataset.photoPage !== tab;
  }

  function toggleInterface() {
    const panelFocused = panel.contains(document.activeElement);
    hidden = !hidden;
    panel.hidden = frame.hidden = hidden;
    toggle.setAttribute('aria-pressed', String(hidden));
    toggle.querySelector('span:not(.photo-eye)')!.textContent = hidden ? 'Mostrar interface' : 'Esconder interface';
    if (hidden && panelFocused) toggle.focus({ preventScroll: true });
  }

  function message(text: string) {
    status.textContent = text;
    status.hidden = !text;
  }

  function discardDownload() {
    const old = url;
    if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1500);
    url = undefined;
    download.hidden = true;
    download.removeAttribute('href');
  }

  function resetTimer() {
    deadline = 0;
    count.hidden = true;
    shutter.textContent = 'Salvar foto';
  }

  async function save() {
    busy = shutter.disabled = true;
    const request = generation;
    try {
      const png = await host.capture();
      if (!active || request !== generation) return;
      if (!png) { message('A foto não pôde ser salva.'); return; }
      discardDownload();
      url = URL.createObjectURL(png);
      download.href = url;
      download.download = `rosso-coast-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      download.hidden = false;
      download.click();
      message('Foto salva em PNG.');
    } catch {
      if (active && request === generation) message('A foto não pôde ser salva.');
    } finally {
      if (request === generation) busy = shutter.disabled = false;
    }
  }

  function trigger() {
    if (busy) return;
    if (deadline) { resetTimer(); return; }
    message('');
    if (!settings.timer) { void save(); return; }
    deadline = performance.now() + settings.timer * 1000;
    shutter.textContent = 'Cancelar foto';
    count.textContent = String(settings.timer);
    count.hidden = false;
  }

  function zoom(delta: number) {
    settings.zoom = Math.min(5, Math.max(.5, Math.round((settings.zoom + delta) * 20) / 20));
    refresh();
  }

  root.addEventListener('input', event => {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    const key = field.dataset.photoSetting as keyof PhotoSettings | undefined;
    if (!key) return;
    const previous = settings[key];
    const value = typeof previous === 'number' ? Number(field.value) : typeof previous === 'boolean' ? (field as HTMLInputElement).checked : field.value;
    Object.assign(settings, { [key]: value });
    refresh();
  });
  root.addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button.dataset.photoTab) switchTab(button.dataset.photoTab);
    switch (button.dataset.photoAction) {
      case 'back': host.back(); break;
      case 'toggle': toggleInterface(); break;
      case 'capture': trigger(); break;
      case 'recenter': host.resetCamera(); settings.roll = 0; refresh(); break;
      case 'reset': Object.assign(settings, PHOTO_DEFAULTS); resetTimer(); host.resetCamera(); refresh(); break;
    }
  });

  surface.addEventListener('wheel', event => { event.preventDefault(); zoom(event.deltaY < 0 ? .15 : -.15); }, { passive: false });
  surface.addEventListener('contextmenu', event => event.preventDefault());
  surface.addEventListener('pointerdown', event => {
    if (pointer || event.button > 2) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, pan: event.button !== 0 || event.shiftKey };
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const x = event.clientX - pointer.x, y = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(x, y) < 4) return;
    pointer.moved = true;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    host.move(pointer.pan ? { right: -x * .028, up: y * .028, forward: 0, yaw: 0, pitch: 0 }
      : { right: 0, up: 0, forward: 0, yaw: x * .004, pitch: y * .004 });
  });
  surface.addEventListener('pointerup', event => {
    const click = pointer?.id === event.pointerId && !pointer.moved && !pointer.pan;
    pointer = undefined;
    if (!click) return;
    const sceneRect = surface.getBoundingClientRect();
    const x = event.clientX - sceneRect.left, y = event.clientY - sceneRect.top;
    const crop = photoFrame(sceneRect.width, sceneRect.height, settings.ratio);
    if (x < crop.x || y < crop.y || x >= crop.x + crop.width || y >= crop.y + crop.height) return;
    const distance = host.focus(x / sceneRect.width * 2 - 1, 1 - y / sceneRect.height * 2);
    if (distance === null) return;
    settings.focus = 'manual';
    settings.focusDistance = Math.round(distance * 10) / 10;
    marker.style.left = `${x - crop.x}px`;
    marker.style.top = `${y - crop.y}px`;
    marker.hidden = false;
    focusUntil = performance.now() + 950;
    refresh();
  });
  surface.addEventListener('lostpointercapture', () => { pointer = undefined; });
  window.addEventListener('resize', resize);

  function navigatePad(edge: number) {
    if (hidden) return;
    const controls = Array.from(root.querySelectorAll<HTMLElement>('button, input, select, a[href]'))
      .filter(node => !node.closest('[hidden]') && !node.matches(':disabled'));
    const current = controls.indexOf(document.activeElement as HTMLElement);
    if (edge === PAD.UP || edge === PAD.DOWN) {
      const next = current < 0 ? 0 : (current + (edge === PAD.DOWN ? 1 : -1) + controls.length) % controls.length;
      controls[next]?.focus();
      return;
    }
    const field = controls[current];
    if (edge === PAD.A) {
      if (field instanceof HTMLButtonElement || field instanceof HTMLAnchorElement || field instanceof HTMLInputElement && field.type === 'checkbox') field.click();
      return;
    }
    const step = edge === PAD.RIGHT ? 1 : -1;
    if (field instanceof HTMLSelectElement) field.selectedIndex = (field.selectedIndex + step + field.length) % field.length;
    else if (field instanceof HTMLInputElement && field.type === 'range') field.stepUp(step);
    else if (field?.dataset.photoTab) {
      const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-photo-tab]'));
      const next = buttons[(buttons.indexOf(field as HTMLButtonElement) + step + buttons.length) % buttons.length];
      switchTab(next.dataset.photoTab!);
      next.focus();
      return;
    } else return;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  return {
    get active() { return active; },
    open(context: 'race' | 'garage' = 'race') {
      if (active) return;
      playerCamera.textContent = context === 'garage' ? 'Câmera do estúdio' : 'Câmera do jogador';
      backButton.setAttribute('aria-label', context === 'garage' ? 'Voltar à Garage' : 'Voltar à pausa');
      active = true;
      usePad = false;
      const pad = activePad();
      lastPad = pad?.index;
      prior = pad ? readPadLayout(pad).pressed : [];
      Object.assign(settings, PHOTO_DEFAULTS);
      document.body.classList.add('photo-active');
      root.hidden = false;
      root.focus({ preventScroll: true });
      switchTab('camera');
      refresh();
      host.start(settings);
    },
    close() {
      if (!active) return;
      generation++;
      active = false;
      root.hidden = true;
      if (hidden) toggleInterface();
      document.body.classList.remove('photo-active');
      keys.clear();
      if (pointer && surface.hasPointerCapture(pointer.id)) surface.releasePointerCapture(pointer.id);
      pointer = undefined;
      marker.hidden = true;
      busy = shutter.disabled = false;
      resetTimer();
      message('');
      discardDownload();
      host.stop();
    },
    clearKeys() { keys.clear(); },
    keyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      usePad = false;
      refreshHelp();
      if (event.code === 'Escape' || event.code === 'KeyH' || event.code === 'KeyP' ||
        event.code === 'Space' && (hidden || !(event.target instanceof HTMLElement && event.target.matches('button, input, select, a')))) {
        event.preventDefault();
        if (event.repeat) return;
        if (event.code === 'Escape') host.back();
        else if (event.code === 'KeyH') toggleInterface();
        else trigger();
      } else if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
        event.preventDefault();
        keys.add(event.code);
      }
    },
    keyUp(event: KeyboardEvent) { keys.delete(event.code); },
    update(dt: number) {
      if (settings.level && !hidden) {
        const tilt = host.inclination();
        level.style.setProperty('--photo-roll', `${tilt.toFixed(1)}deg`);
        level.classList.toggle('level', Math.abs(tilt) <= 1);
      }
      if (focusUntil && performance.now() >= focusUntil) { marker.hidden = true; focusUntil = 0; }
      if (deadline) {
        const seconds = Math.ceil((deadline - performance.now()) / 1000);
        if (seconds <= 0) { resetTimer(); void save(); }
        else if (count.textContent !== String(seconds)) count.textContent = String(seconds);
      }
      const pad = activePad();
      const read = pad ? readPadLayout(pad) : undefined;
      const buttons = read?.pressed ?? [];
      const rising = lastPad === pad?.index ? buttons.map((pressed, i) => pressed && !prior[i]) : [];
      prior = buttons;
      lastPad = pad?.index;
      if (rising[PAD.B] || rising[PAD.START]) { host.back(); return; }
      if (rising[PAD.Y]) toggleInterface();
      if (rising[PAD.X]) trigger();
      for (const edge of [PAD.UP, PAD.DOWN, PAD.LEFT, PAD.RIGHT, PAD.A]) if (rising[edge]) navigatePad(edge);
      const right = deadzone(read?.axisX ?? 0), forward = deadzone(-(read?.axisY ?? 0));
      const yaw = deadzone(read?.rightX ?? 0), pitch = deadzone(read?.rightY ?? 0);
      const up = (read?.value[PAD.RT] ?? 0) - (read?.value[PAD.LT] ?? 0);
      if (!usePad && (right || forward || yaw || pitch || up || rising.some(Boolean))) { usePad = true; refreshHelp(); }
      if (settings.camera !== 'free') return;
      const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') || buttons[PAD.R3] ? 16 : 6) * dt;
      host.move({ right: (right + Number(keys.has('KeyD')) - Number(keys.has('KeyA'))) * speed,
        forward: (forward + Number(keys.has('KeyW')) - Number(keys.has('KeyS'))) * speed,
        up: (up + Number(keys.has('KeyE')) - Number(keys.has('KeyQ'))) * speed, yaw: yaw * dt * 1.8, pitch: pitch * dt * 1.8 });
    },
  };
}
