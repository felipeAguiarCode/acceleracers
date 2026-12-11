import { $, element } from './forms.js';

const paths = {
  car: 'M3 14v-3l3-1 2-4h8l3 4 2 1v5h-2m-12 0H5v-2m2 2a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm8 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM8 10h9',
  objects: 'm12 2 9 5v10l-9 5-9-5V7Zm0 10 9-5M3 7l9 5v10',
  track: 'M6 20c-4 0-4-5-1-8l7-8c2-2 5-1 6 1l3 6c1 3-1 5-4 4l-4-2-4 6c-1 1-2 1-3 1Z',
  camera: 'M3 7h12v11H3zM15 11l6-4v11l-6-4M5 4h7',
  environment: 'M3 16h18M2 20h20M6 14a6 6 0 0 1 12 0M12 2v3M3 6l2 2m16-2-2 2',
  traffic: 'M3 21 8 3m13 18L16 3M12 4v3m0 3v4m0 4v3',
  effects: 'm14 2-9 12h6l-1 8 9-13h-6z',
  audio: 'M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4',
  drive: 'M4 16a9 9 0 1 1 16 0M12 12l5-4M5 12h2m5-8v2m-4 13h8',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1 5 6 6',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  undo: 'M8 5 3 10l5 5m-5-5h10c5 0 7 3 7 8',
  redo: 'm16 5 5 5-5 5m5-5H11c-5 0-7 3-7 8',
};
export function icon(key) {
  const ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', paths[key]);
  svg.append(path);
  return svg;
}
export function selectPanel(panel) {
  document.body.dataset.panel = panel;
  document
    .querySelectorAll('[data-panel-button]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.panelButton === panel)));
}
export function setupShell() {
  document.querySelectorAll('[data-icon]').forEach((n) => n.prepend(icon(n.dataset.icon)));
  document
    .querySelectorAll('[data-panel-button]')
    .forEach((n) => (n.onclick = () => selectPanel(n.dataset.panelButton)));
  selectPanel('workspace');
  $('#focusMonitor').onclick = () => {
    const focused = document.body.classList.toggle('focused');
    const b = $('#focusMonitor'),
      label = focused ? 'Restaurar painéis' : 'Ampliar monitor';
    b.setAttribute('aria-pressed', String(focused));
    b.setAttribute('aria-label', label);
    b.title = label;
    selectPanel('workspace');
  };
}
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
export function readouts(values) {
  const host = $('#readouts');
  values.forEach(([label, value, unit = ''], i) => {
    let cell = host.children[i];
    if (!cell) {
      cell = element('div');
      const dd = element('dd');
      dd.append(element('b'), element('small'));
      cell.append(element('dt'), dd);
      host.append(cell);
    }
    const [dt, dd] = cell.children,
      formatted = typeof value === 'number' ? number.format(value) : value;
    if (dt.textContent !== label) dt.textContent = label;
    if (dd.firstChild.textContent !== formatted) dd.firstChild.textContent = formatted;
    if (dd.lastChild.textContent !== unit) dd.lastChild.textContent = unit;
  });
  while (host.children.length > values.length) host.lastChild.remove();
}
export function telemetry(s) {
  readouts([
    ['Velocidade', Math.round(s.speed), 'km/h'],
    ['Motor', Math.round(s.rpm), 'rpm'],
    ['Marcha', String(s.gear)],
    ['Ângulo de drift', Math.round((s.slip * 180) / Math.PI), '°'],
  ]);
}
export function gearChart(parent, limits, select) {
  const figure = element('figure', '', 'gearChart');
  figure.append(element('figcaption', 'Velocidade por marcha · km/h'));
  const max = Math.max(1, ...limits);
  limits.forEach((v, i) => {
    const b = element('button', '', 'gearRow');
    b.type = 'button';
    b.title = 'Editar marcha ' + (i + 1);
    b.setAttribute('aria-label', b.title + ' · ' + number.format(v) + ' km/h');
    const rail = element('span', '', 'gearRail'),
      fill = element('i');
    fill.style.width = Math.max(0, Math.min(100, (100 * v) / max)) + '%';
    rail.append(fill);
    b.append(element('b', String(i + 1)), rail, element('span', number.format(v)));
    b.onclick = () => select(i);
    figure.append(b);
  });
  parent.append(figure);
}
