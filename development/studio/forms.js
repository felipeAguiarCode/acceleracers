export const $ = (s) => document.querySelector(s);
export function element(tag, text = '', cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
export function button(label, fn, cls) {
  const n = element('button', label, cls);
  n.type = 'button';
  n.onclick = fn;
  return n;
}
const closedSections = new Set();
export function section(parent, title) {
  const s = element('details', '', 'section');
  const key = document.body.dataset.module + '/' + title;
  s.open = !closedSections.has(key);
  const summary = element('summary');
  summary.append(element('h3', title));
  s.append(summary);
  s.ontoggle = () => {
    if (!s.isConnected) return;
    if (s.open) closedSections.delete(key);
    else closedSections.add(key);
  };
  parent.append(s);
  return s;
}
export function hint(parent, text) {
  parent.append(element('p', text, 'hint'));
}
export function field(parent, label, value, onChange, options = {}) {
  const row = element('label', '', 'field');
  row.append(element('span', label));
  const input = element(options.choices ? 'select' : 'input');
  input.setAttribute('aria-label', label);
  if (options.choices) {
    for (const entry of options.choices) {
      const [id, name] = Array.isArray(entry) ? entry : [entry, entry];
      const o = element('option', name);
      o.value = id;
      input.append(o);
    }
  } else {
    input.type = options.type ?? (typeof value === 'number' ? 'number' : 'text');
    if (input.type === 'number') input.step = options.step ?? 'any';
    for (const k of ['min', 'max', 'accept', 'placeholder'])
      if (options[k] !== undefined) input[k] = options[k];
  }
  if (input.type === 'checkbox') input.checked = !!value;
  else if (input.type !== 'file')
    input.value = typeof value === 'number' ? Number(value.toFixed(4)) : (value ?? '');
  input.onchange = () => {
    if (!input.reportValidity()) return;
    if (input.type === 'number' && !Number.isFinite(input.valueAsNumber)) {
      input.value = value;
      return;
    }
    onChange(
      input.type === 'number'
        ? input.valueAsNumber
        : input.type === 'checkbox'
          ? input.checked
          : input.type === 'file'
            ? input.files[0]
            : input.value,
    );
  };
  row.append(input);
  parent.append(row);
  return input;
}
export function dialog(title, fill, confirm = 'Confirmar') {
  const node = $('#dialog'),
    body = $('#dialogBody');
  body.replaceChildren();
  $('#dialogTitle').textContent = title;
  $('#confirm').textContent = confirm;
  const result = fill(body);
  node.showModal();
  return new Promise((resolve) => {
    node.addEventListener('close', () => resolve(node.returnValue === 'ok' ? result() : null), {
      once: true,
    });
  });
}
