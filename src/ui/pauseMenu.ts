/**
 * Pause menu in the style of Japanese arcade racers (Initial D-like list, Miami neon palette):
 * a skewed vertical list with a sliding highlight, values changed with ←/→, a description panel and a
 * controls page with presets and key rebinding. Fully navigable by keyboard, gamepad and mouse.
 */
import { ACTIONS, KEYBOARD_PRESETS, DEFAULT_BINDINGS, keyLabel, mergeBindings, type Action, type Bindings, type InputController } from '../input';
import type { Volumes } from '../audio';

export type MenuEdge = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';
export type UiSound = 'cursor' | 'confirm' | 'cancel' | 'change' | 'error';

interface Setting<T> { get(): T; set(value: T): void }

export interface PauseMenuHost {
  resume(): void;
  restart(): void;
  garage(): void;
  camera: Setting<number> & { labels: string[] };
  cinematic: Setting<boolean>;
  /** Time of day (index into labels). */
  headlights: Setting<boolean>;
  sound: Setting<boolean>;
  music: Setting<boolean>;
  volumes: { get(): Volumes; set(volumes: Partial<Volumes>): void };
  quality: Setting<'high' | 'low'>;
  fullscreen: { get(): boolean; toggle(): Promise<void> };
  controls: InputController;
  saveBindings(bindings: Bindings): void;
  playUi?(sound: UiSound): void;
}

type Page = 'main' | 'controls' | 'sound';

interface BaseItem { id: string; label: string; jp: string; hint: string }
type Item =
  | BaseItem & { kind: 'action'; run: () => void | Promise<void> }
  | BaseItem & { kind: 'choice'; options: () => string[]; index: () => number; choose: (index: number) => void | Promise<void> }
  | BaseItem & { kind: 'bind'; action: Action }
  | BaseItem & { kind: 'page'; page: Page };

const ACTION_LABELS: Record<Action, [string, string]> = {
  steerLeft: ['VIRAR À ESQUERDA', '左'],
  steerRight: ['VIRAR À DIREITA', '右'],
  throttle: ['ACELERAR', 'アクセル'],
  brake: ['FREAR · TOQUE = DRIFT', 'ブレーキ'],
  shiftDown: ['REDUZIR MARCHA', 'シフトダウン'],
  shiftUp: ['SUBIR MARCHA', 'シフトアップ'],
  camera: ['TROCAR CÂMERA', '視点'],
  pause: ['PAUSA', 'ポーズ'],
  driftTap: ['ATALHO DE DRIFT', 'ドリフト'],
};

const PRESETS: { label: string; bindings: Bindings }[] = [
  { label: 'SETAS + WASD', bindings: DEFAULT_BINDINGS },
  { label: 'SETAS · ARCADE', bindings: KEYBOARD_PRESETS.arcade },
  { label: 'WASD', bindings: KEYBOARD_PRESETS.wasd },
];

const sameBindings = (a: Bindings, b: Bindings) => ACTIONS.every(action => a[action].join() === b[action].join());
const onOff = (value: boolean) => value ? 1 : 0;

export interface PauseMenu {
  readonly element: HTMLElement;
  /** True while waiting for a key to rebind: the caller must not treat keys as game/menu shortcuts. */
  readonly busy: boolean;
  open(): void;
  /** Applies a menu edge; `back` on the top page resumes the race. */
  handle(edge: MenuEdge): void;
  refresh(): void;
}

export function createPauseMenu(root: HTMLElement, host: PauseMenuHost): PauseMenu {
  let page: Page = 'main';
  let cursor = 0;
  let busy = false;
  let rebinding: Action | null = null;
  const remembered: Record<Page, number> = { main: 0, controls: 0, sound: 0 };
  const BAR_STEPS = 10;
  const bars = Array.from({ length: BAR_STEPS + 1 }, (_, level) => '■'.repeat(level) + '□'.repeat(BAR_STEPS - level));
  const volumeItem = (key: keyof Volumes, label: string, jp: string, hint: string): Item => ({
    kind: 'choice', id: `volume-${key}`, label, jp, hint, options: () => bars,
    index: () => Math.round(host.volumes.get()[key] * BAR_STEPS),
    choose: index => host.volumes.set({ [key]: index / BAR_STEPS }),
  });
  const sound = (kind: UiSound) => host.playUi?.(kind);

  const pages: Record<Page, Item[]> = {
    main: [
      { kind: 'action', id: 'resume', label: 'VOLTAR À PISTA', jp: 'レース再開', hint: 'Continua a corrida de onde parou.', run: () => host.resume() },
      {
        kind: 'choice', id: 'camera', label: 'CÂMERA', jp: 'カメラ視点', hint: 'OUTRUN e MODELLISTA ficam colados no carro; ALTA mostra mais pista; CAPÔ é a visão do piloto.',
        options: () => host.camera.labels, index: () => host.camera.get(), choose: index => host.camera.set(index),
      },
      {
        kind: 'choice', id: 'cinematic', label: 'CÂMERA DE DRIFT', jp: 'ドリフトカメラ', hint: 'No drift sustentado a câmera desce, chega perto da traseira e gira para dentro da curva.',
        options: () => ['DESLIGADA', 'CINEMATOGRÁFICA'], index: () => onOff(host.cinematic.get()), choose: index => host.cinematic.set(index === 1),
      },
      {
        kind: 'choice', id: 'headlights', label: 'FARÓIS', jp: 'ヘッドライト', hint: 'Faróis do carro à noite. Atalho na corrida: H.',
        options: () => ['DESLIGADOS', 'LIGADOS'], index: () => onOff(host.headlights.get()), choose: index => host.headlights.set(index === 1),
      },
      { kind: 'page', id: 'controls', label: 'CONTROLES', jp: '操作設定', hint: 'Escolha o preset de teclado ou redefina cada tecla.', page: 'controls' },
      {
        kind: 'choice', id: 'sound', label: 'SOM', jp: 'サウンド', hint: 'Motor, pneus, efeitos e vozes.',
        options: () => ['DESLIGADO', 'LIGADO'], index: () => onOff(host.sound.get()), choose: index => host.sound.set(index === 1),
      },
      { kind: 'page', id: 'sound-page', label: 'SOM E MÚSICA', jp: 'サウンド設定', hint: 'Rádio Coast FM e volume de cada canal: motor, efeitos, música e menus.', page: 'sound' },
      {
        kind: 'choice', id: 'quality', label: 'GRÁFICOS', jp: 'グラフィック', hint: 'LEVE desliga sombras e reduz a resolução para placas integradas.',
        options: () => ['LEVE', 'ALTA'], index: () => host.quality.get() === 'high' ? 1 : 0, choose: index => host.quality.set(index === 1 ? 'high' : 'low'),
      },
      {
        kind: 'choice', id: 'fullscreen', label: 'TELA CHEIA', jp: '全画面', hint: 'Ocupa a tela inteira, como no gabinete.',
        options: () => ['NÃO', 'SIM'], index: () => onOff(host.fullscreen.get()), choose: () => host.fullscreen.toggle(),
      },
      { kind: 'action', id: 'restart', label: 'RECOMEÇAR CORRIDA', jp: 'リスタート', hint: 'Volta para a largada com o mesmo carro.', run: () => host.restart() },
      { kind: 'action', id: 'garage', label: 'MENU PRINCIPAL', jp: 'メニュー', hint: 'Abandona a corrida e volta ao menu (percurso, carro, opções).', run: () => host.garage() },
    ],
    controls: [
      {
        kind: 'choice', id: 'preset', label: 'PRESET DE TECLADO', jp: 'プリセット', hint: 'SETAS + WASD deixa as duas colunas ativas ao mesmo tempo.',
        options: () => {
          const labels = PRESETS.map(preset => preset.label);
          return presetIndex() < 0 ? [...labels, 'PERSONALIZADO'] : labels;
        },
        index: () => { const index = presetIndex(); return index < 0 ? PRESETS.length : index; },
        choose: index => {
          const preset = PRESETS[index % PRESETS.length];
          host.controls.setBindings(preset.bindings);
          host.saveBindings(host.controls.bindings);
        },
      },
      ...(['throttle', 'brake', 'steerLeft', 'steerRight', 'shiftDown', 'shiftUp', 'camera', 'driftTap'] as Action[]).map((action): Item => ({
        kind: 'bind', id: `bind-${action}`, action, label: ACTION_LABELS[action][0], jp: ACTION_LABELS[action][1],
        hint: 'ENTER e depois a nova tecla. ESC cancela. A tecla sai de qualquer outra ação.',
      })),
      {
        kind: 'action', id: 'defaults', label: 'RESTAURAR PADRÃO', jp: '初期設定', hint: 'Setas + WASD, Q/E nas marchas, C câmera, ESC pausa.',
        run: () => { host.controls.setBindings(DEFAULT_BINDINGS); host.saveBindings(host.controls.bindings); },
      },
      { kind: 'page', id: 'back', label: 'VOLTAR', jp: '戻る', hint: 'Volta ao menu de pausa.', page: 'main' },
    ],
    sound: [
      {
        kind: 'choice', id: 'sound', label: 'SOM', jp: 'サウンド', hint: 'Liga ou desliga todo o áudio do jogo.',
        options: () => ['DESLIGADO', 'LIGADO'], index: () => onOff(host.sound.get()), choose: index => host.sound.set(index === 1),
      },
      {
        kind: 'choice', id: 'music', label: 'RÁDIO COAST FM', jp: 'BGM', hint: 'Trilha sintetizada original durante a corrida.',
        options: () => ['DESLIGADA', 'LIGADA'], index: () => onOff(host.music.get()), choose: index => host.music.set(index === 1),
      },
      volumeItem('master', 'VOLUME GERAL', '全体音量', 'Volume de saída do jogo inteiro.'),
      volumeItem('engine', 'MOTOR', 'エンジン', 'Ronco do motor, turbo e estalos do escapamento.'),
      volumeItem('sfx', 'EFEITOS', '効果音', 'Pneus, vento, batidas, guard-rail e fanfarras.'),
      volumeItem('music', 'MÚSICA', '音楽', 'Volume da rádio Coast FM.'),
      volumeItem('ui', 'MENUS', 'システム音', 'Cursor, confirmação e avisos dos menus.'),
      { kind: 'page', id: 'back', label: 'VOLTAR', jp: '戻る', hint: 'Volta ao menu de pausa.', page: 'main' },
    ],
  };

  function presetIndex(): number {
    return PRESETS.findIndex(preset => sameBindings(mergeBindings(preset.bindings), host.controls.bindings));
  }

  root.innerHTML = `
    <div class="am-pause" role="dialog" aria-modal="true" aria-labelledby="am-pause-title">
      <div class="am-sun" aria-hidden="true"></div>
      <div class="am-grid" aria-hidden="true"></div>
      <div class="am-stripes" aria-hidden="true"></div>
      <header class="am-head">
        <span class="am-jp" aria-hidden="true">一時停止</span>
        <h2 id="am-pause-title" class="am-title">PAUSE</h2>
        <span class="am-tab" data-tab></span>
      </header>
      <ol class="am-list" data-list></ol>
      <aside class="am-info" aria-live="polite">
        <span class="am-info-jp" data-info-jp></span>
        <strong class="am-info-title" data-info-title></strong>
        <p class="am-info-text" data-info-text></p>
        <div class="am-gamepad">
          <b>GAMEPAD · LAYOUT OUTRUN 2 (XBOX / PS5)</b>
          <span><kbd>RT</kbd><kbd>R2</kbd> ACELERA</span><span><kbd>LT</kbd><kbd>L2</kbd> FREIO · TOQUE = DRIFT</span>
          <span><kbd>X</kbd><kbd>▢</kbd> SOBE MARCHA</span><span><kbd>B</kbd><kbd>○</kbd> REDUZ MARCHA</span>
          <span><kbd>Y</kbd><kbd>△</kbd> CÂMERA</span><span><kbd>START</kbd> PAUSA</span>
        </div>
      </aside>
      <footer class="am-foot"><span><kbd>↑</kbd><kbd>↓</kbd> SELECIONAR</span><span><kbd>←</kbd><kbd>→</kbd> ALTERAR</span><span><kbd>ENTER</kbd> CONFIRMAR</span><span><kbd>ESC</kbd> VOLTAR</span></footer>
    </div>`;
  const list = root.querySelector<HTMLOListElement>('[data-list]')!;
  const tab = root.querySelector<HTMLElement>('[data-tab]')!;
  const infoJp = root.querySelector<HTMLElement>('[data-info-jp]')!;
  const infoTitle = root.querySelector<HTMLElement>('[data-info-title]')!;
  const infoText = root.querySelector<HTMLElement>('[data-info-text]')!;

  function valueOf(item: Item): string {
    if (item.kind === 'choice') return item.options()[item.index()] ?? '';
    if (item.kind === 'bind') return rebinding === item.action ? 'PRESSIONE UMA TECLA…' : host.controls.bindings[item.action].map(keyLabel).join(' / ');
    if (item.kind === 'page') return item.page === 'main' ? '' : '▶';
    return '';
  }

  /** Rows of the page currently in the DOM (rebuilt only when the page changes, so hover never replays the entry animation). */
  let rows: HTMLLIElement[] = [];
  let builtPage: Page | null = null;

  function build(): void {
    const items = pages[page];
    builtPage = page;
    tab.textContent = page === 'main' ? 'MENU' : page === 'controls' ? 'CONTROLES · 操作設定' : 'SOM · サウンド設定';
    list.innerHTML = '';
    rows = items.map((item, index) => {
      const row = document.createElement('li');
      row.style.setProperty('--i', String(index));
      row.dataset.index = String(index);
      const arrows = item.kind === 'choice';
      row.innerHTML = `<span class="am-cursor" aria-hidden="true">▶</span><span class="am-label"><b></b><small></small></span><span class="am-value">${arrows ? '<i class="am-arrow" data-dir="-1">◀</i>' : ''}<em></em>${arrows ? '<i class="am-arrow" data-dir="1">▶</i>' : ''}</span>`;
      row.querySelector('b')!.textContent = item.label;
      row.querySelector('small')!.textContent = item.jp;
      row.addEventListener('pointerenter', () => { if (!busy && cursor !== index) { cursor = index; sound('cursor'); render(false); } });
      row.addEventListener('click', event => {
        if (busy) return;
        cursor = index;
        const arrow = (event.target as HTMLElement).closest<HTMLElement>('.am-arrow');
        if (arrow) void change(Number(arrow.dataset.dir)); else void activate();
      });
      list.append(row);
      return row;
    });
  }

  /** Updates selection, values and the info panel in place. */
  function render(scroll = true): void {
    if (builtPage !== page) build();
    const items = pages[page];
    cursor = Math.max(0, Math.min(items.length - 1, cursor));
    items.forEach((item, index) => {
      const row = rows[index];
      row.className = `am-item am-${item.kind}${index === cursor ? ' selected' : ''}${item.kind === 'bind' && rebinding === item.action ? ' waiting' : ''}`;
      const value = valueOf(item);
      const holder = row.querySelector<HTMLElement>('.am-value')!;
      holder.hidden = !value;
      const em = holder.querySelector('em')!;
      if (em.textContent !== value) em.textContent = value;
    });
    // Keyboard/gamepad only: scrolling under a hovering mouse would select the next row by itself.
    if (scroll) rows[cursor]?.scrollIntoView({ block: 'nearest' });
    const selected = items[cursor];
    infoJp.textContent = selected.jp;
    infoTitle.textContent = selected.kind === 'choice' ? valueOf(selected) : selected.label;
    infoText.textContent = selected.hint;
  }

  async function change(direction: number): Promise<void> {
    const item = pages[page][cursor];
    if (item.kind !== 'choice') return;
    const options = item.options();
    const next = (item.index() + direction + options.length) % options.length;
    sound('change');
    await item.choose(next);
    render();
  }

  async function activate(): Promise<void> {
    const item = pages[page][cursor];
    if (item.kind === 'choice') { await change(1); return; }
    if (item.kind === 'page') { sound(item.page === 'main' ? 'cancel' : 'confirm'); goTo(item.page); return; }
    if (item.kind === 'action') { sound('confirm'); await item.run(); render(); return; }
    // Rebind: wait for the next key (Escape cancels inside the input controller).
    busy = true;
    rebinding = item.action;
    sound('confirm');
    render();
    const code = await host.controls.rebind(item.action);
    rebinding = null;
    if (code) host.saveBindings(host.controls.bindings);
    sound(code ? 'confirm' : 'cancel');
    render();
    // Let the key that finished the rebind settle before menu keys work again.
    setTimeout(() => { busy = false; }, 120);
  }

  function goTo(next: Page): void {
    remembered[page] = cursor;
    page = next;
    cursor = next === 'main' ? remembered.main : 0;
    render();
  }

  return {
    element: root,
    get busy() { return busy; },
    open() { page = 'main'; cursor = 0; busy = false; rebinding = null; builtPage = null; render(); },
    handle(edge) {
      if (busy) return;
      const items = pages[page];
      if (edge === 'up' || edge === 'down') {
        cursor = (cursor + (edge === 'down' ? 1 : -1) + items.length) % items.length;
        sound('cursor');
        render();
      } else if (edge === 'left' || edge === 'right') {
        void change(edge === 'right' ? 1 : -1);
      } else if (edge === 'confirm') {
        void activate();
      } else if (edge === 'back') {
        if (page !== 'main') { sound('cancel'); goTo('main'); } else { sound('cancel'); host.resume(); }
      }
    },
    refresh: () => render(false),
  };
}
