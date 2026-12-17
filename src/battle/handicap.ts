import preset from './rubberBandPresets.json';

export const RIVAL_COMEBACK = { engageM: 600, releaseM: 340, accelBonus: 0.14, topBonus: 0.075 } as const;
const { maxTickS, epsilon, playerCaps, rivalCaps, ...tunablePreset } = preset;

export const DEFAULT_HANDICAP = {
  ...tunablePreset,
  playerScale: 1,
  rivalScale: 1,
  comebackEngageM: RIVAL_COMEBACK.engageM as number,
  comebackReleaseM: RIVAL_COMEBACK.releaseM as number,
  comebackAccelBonus: RIVAL_COMEBACK.accelBonus as number,
  comebackTopBonus: RIVAL_COMEBACK.topBonus as number,
};

export type HandicapTuning = typeof DEFAULT_HANDICAP;
export type HandicapKey = keyof HandicapTuning;
export interface HandicapSlider {
  key: HandicapKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export const HANDICAP_SLIDERS: readonly HandicapSlider[] = [
  { key: 'playerScale', label: 'Potência do jogador', hint: 'Multiplica o bônus de aceleração do jogador. A 100%, vale o limite normal definido pela dificuldade do rival.', min: 0, max: 250, step: 5, unit: '%' },
  { key: 'rivalScale', label: 'Potência do rival', hint: 'Multiplica o bônus de aceleração normal do rival. A dificuldade ainda define o limite de base.', min: 0, max: 250, step: 5, unit: '%' },
  { key: 'topBonus', label: 'Velocidade extra', hint: 'Aumento máximo da velocidade final pelo catch-up normal, para ambos os carros.', min: 0, max: 15, step: 0.5, unit: '%' },
  { key: 'engageM', label: 'Início da ajuda', hint: 'Distância até o líder que liga o catch-up para quem está atrás.', min: 5, max: 300, step: 1, unit: 'm' },
  { key: 'releaseM', label: 'Fim da ajuda', hint: 'Ao reduzir a diferença até esta distância, o catch-up começa a cair. A diferença entre ligar e desligar evita oscilações.', min: 0, max: 295, step: 1, unit: 'm' },
  { key: 'neutralM', label: 'Zona neutra', hint: 'Dentro desta distância do líder, o catch-up deixa de pedir potência, mesmo se ainda estiver ligado.', min: 0, max: 300, step: 1, unit: 'm' },
  { key: 'saturationM', label: 'Distância de potência máxima', hint: 'Diferença em que o catch-up solicita toda a potência disponível.', min: 25, max: 1200, step: 1, unit: 'm' },
  { key: 'riseS', label: 'Subida da potência', hint: 'Tempo de resposta ao pedir mais potência. Um valor menor faz a ajuda aparecer mais rápido.', min: 0.1, max: 8, step: 0.1, unit: 's' },
  { key: 'fallS', label: 'Queda da potência', hint: 'Tempo de resposta ao pedir menos potência. Um valor maior prolonga a ajuda durante a aproximação.', min: 0.1, max: 8, step: 0.1, unit: 's' },
  { key: 'startGraceS', label: 'Espera na largada', hint: 'Tempo após o sinal verde antes de o catch-up começar a atuar.', min: 0, max: 15, step: 0.5, unit: 's' },
  { key: 'startRampS', label: 'Rampa na largada', hint: 'Tempo que a ajuda leva para ficar totalmente disponível depois da espera na largada.', min: 0.5, max: 15, step: 0.5, unit: 's' },
  { key: 'minSpeedMps', label: 'Velocidade mínima', hint: 'Abaixo desta velocidade o carro fica sem a ajuda do catch-up.', min: 0, max: 25, step: 1, unit: 'm/s' },
  { key: 'closingStartMps', label: 'Redução na aproximação', hint: 'Quanto o carro de trás precisa estar mais rápido que o líder para a ajuda começar a diminuir.', min: 0, max: 25, step: 1, unit: 'm/s' },
  { key: 'closingFullMps', label: 'Redução máxima na aproximação', hint: 'Diferença de velocidade que leva a ajuda ao seu menor valor durante a aproximação.', min: 1, max: 40, step: 1, unit: 'm/s' },
  { key: 'minClosingFactor', label: 'Ajuda restante na aproximação', hint: 'Parcela da ajuda que permanece quando o carro de trás atinge a diferença de velocidade da redução máxima.', min: 0, max: 100, step: 5, unit: '%' },
  { key: 'approachS', label: 'Redução na reta final', hint: 'Tempo estimado até a chegada em que a ajuda começa a desaparecer.', min: 1, max: 60, step: 1, unit: 's' },
  { key: 'lockS', label: 'Bloqueio na chegada', hint: 'Tempo estimado até a chegada em que a ajuda é cortada para os dois carros.', min: 0, max: 30, step: 1, unit: 's' },
  { key: 'recoveryS', label: 'Recuperação após impacto', hint: 'Tempo para recuperar a potência do catch-up após o período de perda de controle ou colisão.', min: 0.2, max: 8, step: 0.1, unit: 's' },
  { key: 'comebackEngageM', label: 'Início da recuperação do rival', hint: 'Vantagem do jogador que ativa uma reserva adicional de potência para o rival.', min: 20, max: 1400, step: 5, unit: 'm' },
  { key: 'comebackReleaseM', label: 'Fim da recuperação do rival', hint: 'Ao alcançar esta distância atrás do jogador, o rival perde a reserva adicional.', min: 0, max: 1395, step: 5, unit: 'm' },
  { key: 'comebackAccelBonus', label: 'Aceleração de recuperação', hint: 'Aceleração extra máxima da reserva do rival quando ele está muito atrás.', min: 0, max: 40, step: 1, unit: '%' },
  { key: 'comebackTopBonus', label: 'Velocidade de recuperação', hint: 'Velocidade final extra máxima da reserva do rival quando ele está muito atrás.', min: 0, max: 20, step: 0.5, unit: '%' },
];

export function handicapBounds(field: HandicapSlider, tuning: HandicapTuning): { min: number; max: number } {
  let { min, max } = field;
  switch (field.key) {
    case 'engageM': min = Math.max(min, tuning.releaseM + 1); break;
    case 'releaseM': max = Math.min(max, tuning.engageM - 1); break;
    case 'saturationM': min = Math.max(min, tuning.neutralM + 1); break;
    case 'neutralM': max = Math.min(max, tuning.saturationM - 1); break;
    case 'closingFullMps': min = Math.max(min, tuning.closingStartMps + 1); break;
    case 'closingStartMps': max = Math.min(max, tuning.closingFullMps - 1); break;
    case 'approachS': min = Math.max(min, tuning.lockS + 1); break;
    case 'lockS': max = Math.min(max, tuning.approachS - 1); break;
    case 'comebackEngageM': min = Math.max(min, tuning.comebackReleaseM + 5); break;
    case 'comebackReleaseM': max = Math.min(max, tuning.comebackEngageM - 5); break;
  }
  return { min, max };
}

export function handicapSliderValue(tuning: HandicapTuning, field: HandicapSlider): number {
  return Number((tuning[field.key] * (field.unit === '%' ? 100 : 1)).toFixed(2));
}

export function setHandicapSlider(tuning: HandicapTuning, field: HandicapSlider, value: number): void {
  if (!Number.isFinite(value)) return;
  const { min, max } = handicapBounds(field, tuning);
  const snapped = Math.round(value / field.step) * field.step;
  tuning[field.key] = Number((Math.max(min, Math.min(max, snapped)) / (field.unit === '%' ? 100 : 1)).toFixed(4));
}

export function parseHandicap(saved: string): HandicapTuning {
  const tuning = { ...DEFAULT_HANDICAP };
  try {
    const values: Partial<HandicapTuning> = JSON.parse(saved);
    if (!values || typeof values !== 'object') return tuning;
    // Restore both sides of a threshold pair even if they moved past the previous defaults.
    for (let pass = 0; pass < 2; pass++) {
      for (const field of HANDICAP_SLIDERS) {
        if (typeof values[field.key] === 'number') setHandicapSlider(tuning, field, handicapSliderValue(values as HandicapTuning, field));
      }
    }
  } catch { /* A missing or invalid save uses the race defaults. */ }
  return tuning;
}
