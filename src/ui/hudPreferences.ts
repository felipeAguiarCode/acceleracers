/** Visibility is a presentation preference. The widgets keep their timing and scoring state. */
export const HUD_PARTS = [
  ['speed', 'Speedometer', '.rh-tach > svg, .rh-tach::before, .rh-tach-readout > strong, .rh-tach-readout > small'],
  ['rpm', 'Tachometer', '.rh-revs'],
  ['gear', 'Gear indicator', '.rh-gear'],
  ['gearbox', 'Shift pattern', '.rh-gearbox'],
  ['shift', 'Shift light', '.rh-shift'],
  ['map', 'Minimap', '.rh-map'],
  ['stage', 'Stage name', '.rh-stage-head'],
  ['route', 'Route progress', '.rh-route, .rh-route-cap'],
  ['time', 'Race clock', '.rh-time, .bh-pos-time'],
  ['challenge', 'Mission', '.rh-challenge'],
  ['corner', 'Corner warnings', '.rh-corner'],
  ['checkpoint', 'Checkpoint bonus', '.rh-check'],
  ['music', 'Now playing', '.rh-np'],
  ['score', 'Score', '.rh-score'],
  ['chain', 'Drift chain', '.rh-chain-top, .rh-chain-timer'],
  ['angle', 'Drift angle', '.rh-balance'],
  ['feed', 'Skill feed', '.rh-feed'],
  ['bank', 'Banked points', '.rh-banked'],
  ['draft', 'Draft meter', '.dm'],
  ['calls', 'Drift calls', '.rh-call'],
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
  ['battle-calls', 'Duel callouts', '.bh-pops'],
  ['talk', 'Rival dialogue', '.bh .tc'],
  ['phone', 'Rival messages', '.rp:not(.heart-phone)'],
  ['passenger', 'Passenger contact', '.hp-handset'],
  ['request', 'Passenger messages', '.hp-message, .hp-detail'],
  ['contract', 'Trip requirement', '.hp-trip'],
  ['rating', 'Passenger rating', '.hp-stars, .hp-rating'],
  ['fork', 'Taxi route choices', '.rh-heart-preview'],
] as const;

export type HudPart = typeof HUD_PARTS[number][0];
export function createHudPreferences(read: (key: string, fallback: string) => string, save: (key: string, value: string) => void) {
  const hidden = new Set<HudPart>();
  const style = document.createElement('style');
  style.id = 'hud-visibility';
  document.head.append(style);
  const key = (part: HudPart) => 'rosso-hud-visible-' + part;
  for (const [part] of HUD_PARTS) if (read(key(part), part === 'corner' ? '0' : '1') === '0') hidden.add(part);
  function apply() {
    const selectors: string[] = HUD_PARTS.filter(([part]) => hidden.has(part)).map(([, , selector]) => selector);
    if (hidden.has('chain') && hidden.has('angle')) selectors.push('.rh-chain');
    if (hidden.has('request') && hidden.has('contract') && hidden.has('rating')) selectors.push('.hp-bubble');
    if (hidden.has('time') && hidden.has('position') && hidden.has('laps')) selectors.push('.bh-pos');
    style.textContent = selectors.length ? selectors.join(', ') + ' { display: none !important; }' : '';
  }
  apply();
  return {
    get: (part: HudPart) => !hidden.has(part),
    set(part: HudPart, visible: boolean) {
      if (visible) hidden.delete(part); else hidden.add(part);
      save(key(part), visible ? '1' : '0');
      apply();
    },
  };
}
