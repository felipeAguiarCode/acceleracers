/**
 * Driver face boxes (R205, R213): a framed portrait slot used on the duel HUD, the rival box, the RIVAL SELECT,
 * the VS screen, the rival's license card (R212) and the result sheet.
 *
 * - Rivals have expression sets (R213): one portrait per expression, cut from the project owner's sheets by
 *   development/assets/crop-rival-sheets.py into assets/faces/<id>/<expression>.webp and listed under "sets" in
 *   assets/faces/index.json. A box shows one expression and can change it (crossfade) at any time.
 * - Rivals can also have a single photo. The player uses a solid silhouette.
 * - Without either, an original line silhouette (head and shoulders, a little different per driver).
 * The list keeps the browser from asking for files that are not there.
 */
export type FaceSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * The expression vocabulary. The usual twelve of a sheet (neutral, smirk, grin, laugh, worried, strain, surprised,
 * panic, defeated, scoff, angry, signature) and the extras some sheets have instead or besides.
 */
export type Expression =
  | 'neutral' | 'smirk' | 'grin' | 'laugh' | 'worried' | 'strain' | 'surprised' | 'panic' | 'defeated' | 'scoff' | 'angry' | 'signature'
  | 'focus' | 'thinking' | 'smug' | 'thumbs' | 'sulk' | 'shocked' | 'talk' | 'shout' | 'content' | 'unamused'
  | 'eat' | 'drink' | 'smoke' | 'shades';

/** What to show when a sheet lacks an expression: the closest ones it may have, in order. */
export const EXPRESSION_FALLBACK: Record<Expression, readonly Expression[]> = {
  neutral: ['focus', 'content', 'smirk'],
  smirk: ['smug', 'content', 'grin'],
  grin: ['talk', 'smirk', 'laugh'],
  laugh: ['grin', 'signature', 'smirk'],
  worried: ['panic', 'surprised', 'strain'],
  strain: ['focus', 'angry', 'shout', 'worried'],
  surprised: ['shocked', 'panic', 'worried'],
  panic: ['shocked', 'worried', 'surprised'],
  defeated: ['sulk', 'unamused', 'worried', 'panic'],
  scoff: ['smug', 'unamused', 'smirk'],
  angry: ['shout', 'strain', 'focus'],
  signature: ['thumbs', 'laugh', 'grin'],
  focus: ['strain', 'thinking', 'neutral'],
  thinking: ['focus', 'neutral'],
  smug: ['scoff', 'smirk', 'signature'],
  thumbs: ['signature', 'grin'],
  sulk: ['defeated', 'unamused', 'scoff', 'worried'],
  shocked: ['surprised', 'panic'],
  talk: ['grin', 'smirk'],
  shout: ['angry', 'panic', 'strain'],
  content: ['smirk', 'grin'],
  unamused: ['scoff', 'sulk', 'neutral'],
  eat: ['content', 'drink', 'smirk'],
  drink: ['content', 'eat', 'smirk'],
  smoke: ['content', 'drink', 'smug'],
  shades: ['smug', 'signature', 'smirk'],
};

/** The available expression closest to `wanted` (breadth-first over the fallbacks), else neutral, else the first. */
export function pickExpression(available: readonly string[], wanted: string): string | null {
  if (!available.length) return null;
  const have = new Set(available);
  const queue: string[] = [wanted];
  const seen = new Set<string>();
  while (queue.length) {
    const next = queue.shift()!;
    if (seen.has(next)) continue;
    seen.add(next);
    if (have.has(next)) return next;
    queue.push(...(EXPRESSION_FALLBACK[next as Expression] ?? []));
  }
  return have.has('neutral') ? 'neutral' : available[0];
}

interface FaceIndex {
  photos: Set<string>;
  sets: Map<string, readonly string[]>;
}

let index: Promise<FaceIndex> | null = null;

/** assets/faces/index.json: single photos and expression sets (empty when the list is missing). */
function faceIndex(): Promise<FaceIndex> {
  index ??= fetch('./assets/faces/index.json')
    .then(response => (response.ok ? response.json() : {}))
    .then((data: { faces?: unknown; sets?: unknown }) => {
      const photos = new Set(Array.isArray(data.faces) ? data.faces.filter((name): name is string => typeof name === 'string') : []);
      const sets = new Map<string, readonly string[]>();
      if (data.sets && typeof data.sets === 'object') {
        for (const [id, entry] of Object.entries(data.sets as Record<string, { expressions?: unknown }>)) {
          const list = Array.isArray(entry?.expressions) ? entry.expressions.filter((name): name is string => typeof name === 'string') : [];
          if (list.length) sets.set(id, list);
        }
      }
      return { photos, sets };
    })
    .catch(() => ({ photos: new Set<string>(), sets: new Map<string, readonly string[]>() }));
  return index;
}

/** The expressions a driver has (empty: no set). */
export async function faceExpressions(id: string): Promise<readonly string[]> {
  return (await faceIndex()).sets.get(id) ?? [];
}

export function expressionUrl(id: string, expression: string): string {
  return `./assets/faces/${id}/${expression}.webp`;
}

/** The single photo for a driver id, if listed: webp first, then png, then jpg. */
export async function facePhoto(id: string): Promise<string | null> {
  const list = (await faceIndex()).photos;
  for (const extension of ['webp', 'png', 'jpg']) if (list.has(`${id}.${extension}`)) return `./assets/faces/${id}.${extension}`;
  return null;
}

const preloaded = new Map<string, Promise<void>>();

/** Decode the expressions or the fallback photo before the driver's first appearance. */
export function preloadFaces(id: string): Promise<void> {
  let done = preloaded.get(id);
  if (!done) {
    done = faceExpressions(id).then(async list => {
      const photo = list.length ? null : await facePhoto(id);
      const urls = photo ? [photo] : list.map(expression => expressionUrl(id, expression));
      await Promise.all(urls.map(url => {
        const image = new Image();
        image.src = url;
        return image.decode().catch(() => undefined);
      }));
    });
    preloaded.set(id, done);
  }
  return done;
}

/** A small stable number from the id: picks the silhouette's hair and collar. */
function variant(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return hash;
}

/** Original head-and-shoulders silhouette (viewBox 64 × 64), drawn in lines. */
export function silhouette(id: string): string {
  const v = variant(id);
  const hair = [
    'M20 27q1-13 12-14 12 1 12 14-3-6-12-6t-12 6z',
    'M19 29q-1-16 13-16 14 0 13 16-2-9-7-10l-6 4-6-4q-5 1-7 10z',
    'M21 26q2-12 11-12t11 12q-5-3-11-3t-11 3z',
    'M19 31q0-18 13-18t13 18l-3-1q-1-8-10-9-9 1-10 9z',
  ][v % 4];
  const collar = ['M22 49l10 8 10-8', 'M24 48l8 5 8-5', 'M20 50q12 7 24 0'][Math.floor(v / 4) % 3];
  return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 63q2-15 22-16 20 1 22 16" fill="currentColor" fill-opacity=".12"/>
    <path d="M26 41v6m12-6v6"/>
    <ellipse cx="32" cy="29" rx="11" ry="13" fill="currentColor" fill-opacity=".12"/>
    <path d="${hair}" fill="currentColor" fill-opacity=".35"/>
    <path d="${collar}"/>
  </svg>`;
}

interface FaceState {
  id: string;
  name: string;
  portrait: HTMLElement;
  /** The driver's expressions (null until the index answers; empty: no set). */
  expressions: readonly string[] | null;
  /** Expression asked for (kept until the set is known) and the one on screen. */
  wanted: string;
  shown: string | null;
}

const states = new WeakMap<HTMLElement, FaceState>();

/**
 * How a face box changes expression: at once, a crossfade, or (R222) the arcade cut of the racing cabinets' rival
 * portraits: the new face snaps in from the side with a white flash and a light streak while the old one slides
 * out the other way, about a fifth of a second, never an empty frame.
 */
export type FaceTransition = boolean | 'cut';

function showExpression(box: HTMLElement, state: FaceState, fade: FaceTransition): void {
  const pick = pickExpression(state.expressions ?? [], state.wanted);
  if (!pick || pick === state.shown) return;
  state.shown = pick;
  box.dataset.expression = pick;
  const image = new Image();
  image.alt = state.name;
  image.decoding = 'async';
  image.className = 'face-img';
  image.src = expressionUrl(state.id, pick);
  const place = () => {
    if (state.shown !== pick) return;
    const old = Array.from(state.portrait.children);
    if (!fade || !box.classList.contains('has-photo')) {
      state.portrait.replaceChildren(image);
    } else if (fade === 'cut') {
      // The cut: the old face slides out and burns off, the new one snaps in over it; flash and streak on top.
      for (const node of old) { node.classList.remove('face-in', 'face-cut-in'); node.classList.add('face-cut-out'); }
      image.classList.add('face-cut-in');
      state.portrait.append(image);
      state.portrait.classList.remove('face-cut');
      void state.portrait.offsetWidth;
      state.portrait.classList.add('face-cut');
      window.setTimeout(() => { for (const node of old) node.remove(); }, 260);
    } else {
      // Crossfade: the new face fades in over the old one, which then goes.
      image.classList.add('face-in');
      state.portrait.append(image);
      window.setTimeout(() => { for (const node of old) node.remove(); }, 220);
    }
    box.classList.add('has-photo');
  };
  if (image.complete) place();
  else { image.onload = place; image.onerror = () => { if (state.shown === pick) state.shown = null; }; }
}

/** Change the expression on a face box (a crossfade, or the arcade cut); boxes without a set ignore it. */
export function setFaceExpression(box: HTMLElement, expression: string, fade: FaceTransition = true): void {
  const state = states.get(box);
  if (!state) return;
  state.wanted = expression;
  if (state.expressions) showExpression(box, state, fade);
}

/** A face box: the portrait (expression, photo or silhouette), the name under it, the side's colour. */
export function faceBox(id: string, name: string, options: { size?: FaceSize; side?: 'player' | 'rival'; label?: boolean; expression?: string } = {}): HTMLElement {
  const box = document.createElement('div');
  box.className = `face-box face-${options.size ?? 'md'} face-${options.side ?? 'rival'}`;
  box.dataset.face = id;
  const portrait = document.createElement('div');
  portrait.className = 'face-portrait';
  const player = options.side === 'player';
  portrait.innerHTML = player
    ? '<svg viewBox="0 0 80 80" aria-hidden="true"><path fill="#000" d="M0 80c1-11 6-17 18-21l11-4 3-6c-5-4-7-9-8-16-2-12 4-23 16-24 12-1 20 9 19 21l2 8-4 2c-1 6-4 11-8 13l3 4 12 5c10 4 15 10 16 18Z"/></svg>'
    : silhouette(id);
  box.append(portrait);
  if (options.label !== false) {
    const caption = document.createElement('span');
    caption.className = 'face-name';
    caption.textContent = name;
    box.append(caption);
  }
  if (player) return box;
  const state: FaceState = { id, name, portrait, expressions: null, wanted: options.expression ?? 'neutral', shown: null };
  states.set(box, state);
  void faceExpressions(id).then(list => {
    state.expressions = list;
    if (list.length) { showExpression(box, state, false); return; }
    void facePhoto(id).then(url => {
      if (!url) return;
      const image = new Image();
      image.alt = name;
      image.decoding = 'async';
      image.onload = () => { portrait.replaceChildren(image); box.classList.add('has-photo'); };
      image.src = url;
    });
  });
  return box;
}
