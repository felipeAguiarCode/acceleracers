/** Race HUD presentation preferences. */
export const HUD_PARTS = [
  ['drift', 'Drift Box System', '.rh-chain, .rh-feed, .rh-banked, .rh-call:not(.duel)'],
  ['corner', 'Curve Warning System', '.rh-corner'],
  ['speed', 'Speedometer', '.rh-tach > svg, .rh-tach::before, .rh-tach-readout > strong, .rh-tach-readout > small'],
  ['rpm', 'Tachometer', '.rh-revs'],
  ['gear', 'Gear indicator', '.rh-gear'],
  ['gearbox', 'Shift pattern', '.rh-gearbox'],
  ['shift', 'Shift light', '.rh-shift'],
  ['map', 'Minimap', '.rh-map'],
  ['stage', 'Stage name', '.rh-stage-head'],
  ['route', 'Route progress', '.rh-route, .rh-route-cap, .bh-route'],
  ['time', 'Race clock', '.rh-time, .bh-pos-time'],
  ['challenge', 'Mission', '.rh-challenge'],
  ['checkpoint', 'Checkpoint bonus', '.rh-check'],
  ['music', 'Now playing', '.rh-np'],
  ['score', 'Score', '.rh-score'],
  ['draft', 'Draft meter', '.dm'],
  ['comic', 'Comic sound effects', '#sfx-layer'],
  ['start', 'Starting lights', '.rh-start, .rh-go'],
  ['banner', 'Race announcements', '#race-banner'],
  ['crash', 'Crash overlay', '.crash-cam'],
  ['duel', 'Duel bars', '.bh-top'],
  ['rival', 'Rival portrait', '.bh-rbox'],
  ['position', 'Race position', '.bh-pos-rank'],
  ['laps', 'Lap and distance', '.bh-pos-km, .bh-remain'],
  ['gap', 'Rival advantage', '.bh-adv'],
  ['marker', 'Rival markers', '.bh-marker, .bh-edge'],
  ['battle-calls', 'Duel callouts', '.rh-call.duel, .bh-pops'],
  ['talk', 'Rival dialogue', '.bh .tc'],
  ['phone', 'Rival messages', '.rp:not(.heart-phone)'],
  ['passenger', 'Passenger contact', '.hp-handset'],
  ['request', 'Passenger messages', '.hp-message, .hp-detail'],
  ['contract', 'Trip requirement', '.hp-trip'],
  ['rating', 'Passenger rating', '.hp-stars, .hp-rating'],
  ['fork', 'Taxi route choices', '.rh-heart-preview'],
] as const;

export type HudPart = typeof HUD_PARTS[number][0];
type HudAssist = 'drift' | 'corner' | 'none';
const KEY = 'rosso-hud-assist';
const visibilityKey = (part: string) => 'rosso-hud-visible-' + part;
const isAssist = (part: HudPart): part is Exclude<HudAssist, 'none'> => part === 'drift' || part === 'corner';

export function createHudPreferences(read: (key: string, fallback: string) => string, save: (key: string, value: string) => void) {
  const hidden = new Set<HudPart>();
  const style = document.createElement('style');
  style.id = 'hud-visibility';
  document.head.append(style);
  const savedAssist = read(KEY, '');
  const legacyDrift = ['calls', 'chain', 'angle', 'feed', 'bank'].some(part => read(visibilityKey(part), '0') === '1');
  let assist: HudAssist = savedAssist === 'corner' || savedAssist === 'drift' || savedAssist === 'none' ? savedAssist
    : legacyDrift ? 'drift' : read(visibilityKey('corner'), '1') === '0' ? 'none' : 'corner';
  for (const [part] of HUD_PARTS) if (!isAssist(part) && read(visibilityKey(part), '1') === '0') hidden.add(part);
  const get = (part: HudPart) => isAssist(part) ? assist === part : !hidden.has(part);
  function apply() {
    const selectors: string[] = HUD_PARTS.filter(([part]) => !get(part)).map(([, , selector]) => selector);
    if (hidden.has('request') && hidden.has('contract') && hidden.has('rating')) selectors.push('.hp-bubble');
    style.textContent = selectors.length ? selectors.join(', ') + ' { display: none !important; }' : '';
  }
  apply();
  return {
    get,
    set(part: HudPart, visible: boolean) {
      if (get(part) === visible) return;
      if (isAssist(part)) {
        assist = visible ? part : 'none';
        save(KEY, assist);
      } else {
        if (visible) hidden.delete(part); else hidden.add(part);
        save(visibilityKey(part), visible ? '1' : '0');
      }
      apply();
    },
  };
}
