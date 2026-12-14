import { STARTER_IDS, STORY_CONTENT_VERSION } from './story';
import { newCampaign, settleStoryRun, tuningStep, type Campaign } from './storyProgress';

interface Snapshot {
  campaign: Campaign | null;
  legacyClears: number;
  raw: string | null;
  error: string;
}
const keyOf = (name: string) => 'rosso-story-v2-' + name;
const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
const count = (value: number, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(value) && value >= min && value <= max;
export const storyId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');

function decode(raw: string): Campaign {
  const saved = JSON.parse(raw) as Campaign;
  if (!saved || saved.version !== 1 || saved.contentVersion !== STORY_CONTENT_VERSION ||
      typeof saved.id !== 'string' || typeof saved.name !== 'string' || !STARTER_IDS.some(id => id === saved.car) ||
      !Array.isArray(saved.bindings) || saved.bindings.length !== 10 || !Array.isArray(saved.cards) ||
      !Array.isArray(saved.cleared) || !Array.isArray(saved.seen) || !Array.isArray(saved.titles) || !Array.isArray(saved.paintUnlocked) ||
      !object(saved.stats) || !object(saved.encounters) || !object(saved.rivals) || !object(saved.receipts) || !object(saved.tuning) ||
      !count(saved.rep) || !count(saved.rankXP) || !count(saved.metres) || !count(saved.dp, 0, 99)) throw new Error('Perfil inválido');
  const { bp, bh, ap, extraPower, tp, pending } = saved.tuning;
  if (!count(bp, 0, 10) || !count(bh, 0, 10) || !count(ap, 0, 14) || (ap > 0 && bp + bh !== 20) ||
      !count(extraPower, 0, ap) || !count(tp, 0, 99) || !count(pending, 0, 34 - tuningStep(saved.tuning)) ||
      new Set(saved.bindings.map(card => card.position)).size !== 10 ||
      saved.bindings.some(card => !count(card.position, 1, 10) || typeof card.rival !== 'string') ||
      saved.cards.some((card, i) => card.position !== 10 - i) ||
      (saved.active !== null && (!object(saved.active) || typeof saved.active.id !== 'string'))) throw new Error('Progresso inválido');
  return saved;
}

export function createStoryStore(storage: Storage, driver: () => string) {
  const read = (): Snapshot => {
    let raw: string | null = null;
    let legacyClears = 0;
    try {
      raw = storage.getItem(keyOf(driver()));
      const legacy = Number(storage.getItem('rosso-story-v1-' + driver()));
      legacyClears = count(legacy, 0, 9) ? legacy : 0;
      return { raw, legacyClears, campaign: raw !== null ? decode(raw) : null, error: '' };
    } catch {
      return { raw, legacyClears, campaign: null, error: 'O perfil da campanha não pôde ser lido. Você pode recuperar o backup ou reiniciar com confirmação.' };
    }
  };
  const write = (snapshot: Snapshot, campaign: Campaign) => {
    const key = keyOf(campaign.name);
    if (campaign.name !== driver() || storage.getItem(key) !== snapshot.raw) throw new Error('O perfil mudou em outra janela.');
    storage.setItem(key, JSON.stringify(campaign));
  };
  return {
    read,
    create(car: string, replace = false): Campaign {
      const snapshot = read();
      if (snapshot.raw !== null && !replace) throw new Error('Continue ou reinicie a campanha existente.');
      if (snapshot.error && !replace) throw new Error(snapshot.error);
      if (snapshot.raw !== null) storage.setItem(keyOf(driver()) + '-backup', snapshot.raw);
      const campaign = newCampaign(driver(), car, storyId(), new Date().toISOString(), snapshot.legacyClears);
      write(snapshot, campaign);
      return campaign;
    },
    recover(): Campaign {
      const snapshot = read();
      const raw = storage.getItem(keyOf(driver()) + '-backup');
      if (!raw) throw new Error('Não há backup anterior para este piloto.');
      const campaign = decode(raw);
      write(snapshot, campaign);
      return campaign;
    },
    update(change: (campaign: Campaign) => Campaign): Campaign {
      const snapshot = read();
      if (!snapshot.campaign) throw new Error(snapshot.error || 'Crie uma campanha primeiro.');
      const next = change(snapshot.campaign);
      if (next !== snapshot.campaign) write(snapshot, { ...next, updated: new Date().toISOString() });
      return next;
    },
    interrupt(): void {
      const snapshot = read();
      const campaign = snapshot.campaign;
      if (!campaign?.active) return;
      const settled = settleStoryRun(campaign, campaign.active.id, 'abandoned', 0, new Date().toISOString());
      if (settled) write(snapshot, settled.next);
    },
  };
}
