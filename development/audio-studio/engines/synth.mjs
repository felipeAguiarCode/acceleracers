import { createHash } from 'node:crypto';
import { mulberry32, Svf } from '../eurobeat/eurobeat.ts';

export const SAMPLE_RATE = 32000;
const CURVE_HZ = 40;
const DURATION = 6;
const TAU = Math.PI * 2;

// Exhaust resonance, intake resonance and exhaust balance are voicing choices for the game.
const LAYOUTS = {
  '458':       { cylinders: 8,  exhaust: 265, intake: 1180, balance: 0.81, edge: 0.72, banks: '01010101' },
  f40:         { cylinders: 8,  exhaust: 218, intake: 875,  balance: 0.78, edge: 0.59, banks: '01010101', turbo: true },
  v8us:        { cylinders: 8,  exhaust: 142, intake: 690,  balance: 0.56, edge: 0.47, banks: '01001011' },
  v10:         { cylinders: 10, exhaust: 288, intake: 1380, balance: 0.83, edge: 0.78, banks: '0101010101' },
  aventador:   { cylinders: 12, exhaust: 310, intake: 1510, balance: 0.9,  edge: 0.63, banks: '010101010101' },
  flat12:      { cylinders: 12, exhaust: 240, intake: 1020, balance: 0.78, edge: 0.46, banks: '010101010101' },
  i4:          { cylinders: 4,  exhaust: 230, intake: 1270, balance: 1,    edge: 0.62, banks: '0000' },
  i4t:         { cylinders: 4,  exhaust: 207, intake: 1060, balance: 1,    edge: 0.6,  banks: '0000', turbo: true },
  flat4:       { cylinders: 4,  exhaust: 189, intake: 990,  balance: 0.7,  edge: 0.55, banks: '0101' },
  'flat4-air': { cylinders: 4,  exhaust: 168, intake: 1310, balance: 0.62, edge: 0.85, banks: '0101', airCooled: true },
  i6:          { cylinders: 6,  exhaust: 226, intake: 1090, balance: 1,    edge: 0.45, banks: '000000' },
  i6t:         { cylinders: 6,  exhaust: 245, intake: 1150, balance: 1,    edge: 0.58, banks: '000000', turbo: true },
  v6:          { cylinders: 6,  exhaust: 220, intake: 1210, balance: 0.75, edge: 0.62, banks: '010101' },
  flat6:       { cylinders: 6,  exhaust: 202, intake: 1090, balance: 0.72, edge: 0.67, banks: '010101', airCooled: true },
  rotary:      { cylinders: 4,  exhaust: 286, intake: 1480, balance: 1,    edge: 0.92, banks: '0000', turbo: true },
};

const VOICINGS = {
  'ferrari-testarossa': { layout: 'flat12', exhaust: 223 },
  'ferrari-512tr': { layout: 'flat12', intake: 1120 },
  'ferrari-dino': { layout: 'v6', exhaust: 185, intake: 940 },
  'ferrari-dino-gts': { layout: 'v6', exhaust: 189, intake: 985 },
  'ferrari-166mm': { exhaust: 180, intake: 820, edge: 0.57 },
  'ferrari-250gto': { exhaust: 226, intake: 1130, edge: 0.76 },
  'lamborghini-countach': { exhaust: 247, intake: 1150 },
  'lamborghini-countach-qv': { exhaust: 249, intake: 1270 },
  'lamborghini-diablo': { exhaust: 261, intake: 1220 },
  'pagani-zonda': { exhaust: 254, intake: 1340, edge: 0.78 },
  'chrysler-saratoga': { exhaust: 122, intake: 520, edge: 0.30 },
  'ford-gt': { exhaust: 163, intake: 860, supercharged: true },
  'dodge-viper-gts': { exhaust: 166, intake: 925, balance: 0.58, uneven: 0.16 },
  'subaru-impreza-gdb': { exhaust: 165, balance: 0.56, uneven: 0.23, turbo: true },
  'fiat-uno': { exhaust: 184, intake: 930, edge: 0.42 },
  'honda-s2000': { exhaust: 263, intake: 1470, edge: 0.77 },
  'nissan-300zx': { layout: 'v6', turbo: true },
  'porsche-911': { layout: 'flat6' },
  'porsche-930': { layout: 'flat6', exhaust: 187, turbo: true },
  'mclaren-artura': { layout: 'v6', exhaust: 248, turbo: true },
  'bmw-m5': { exhaust: 175, intake: 805, turbo: true },
};

// A simulated dyno take. The same trace drives the synthesis and the granular sampler's RPM map.
const TRACE = [
  { time: 0, rpmShare: 0, load: 0.06, label: 'idle' },
  { time: 0.65, rpmShare: 0, load: 0.06, label: 'rise' },
  { time: 0.90, rpmShare: 0.07, load: 0.76, label: 'rise' },
  { time: 1.45, rpmShare: 0.36, load: 0.94, label: 'rise' },
  { time: 2.30, rpmShare: 0.90, load: 1, label: 'rise' },
  { time: 2.65, rpmShare: 1, load: 0.96, label: 'hold' },
  { time: 2.85, rpmShare: 1, load: 0.94, label: 'hold' },
  { time: 2.95, rpmShare: 1, load: 0.15, label: 'fall' },
  { time: 3.75, rpmShare: 0.55, load: 0.09, label: 'fall' },
  { time: 4.80, rpmShare: 0.06, load: 0.08, label: 'fall' },
  { time: 5.25, rpmShare: 0, load: 0.06, label: 'idle' },
  { time: DURATION, rpmShare: 0, load: 0.06, label: 'idle' },
];

export const PREVIEW = { start: 0.52, end: 4.24, gain: 1.12 };

// Monotone cubic interpolation keeps the crank from changing acceleration abruptly at the trace markers.
const SECTIONS = TRACE.slice(0, -1).map((from, index) => {
  const to = TRACE[index + 1];
  const duration = to.time - from.time;
  const slope = (a, b) => (b.rpmShare - a.rpmShare) / (b.time - a.time);
  const tangent = (a, b) => a * b > 0 ? 2 * a * b / (a + b) * duration : 0;
  const here = slope(from, to);
  return {
    from, to, duration,
    inTangent: index === 0 ? 0 : tangent(slope(TRACE[index - 1], from), here),
    outTangent: index + 2 === TRACE.length ? 0 : tangent(here, slope(to, TRACE[index + 2])),
  };
});

function filter(frequency, q) {
  const svf = new Svf();
  svf.set(frequency, q, SAMPLE_RATE);
  return svf;
}

export function synthesizeEngine(car, family) {
  const preset = VOICINGS[car.taxiBase ?? car.id];
  const voice = { ...LAYOUTS[preset?.layout ?? family], ...preset };
  if (!voice.banks) throw new Error(`Missing engine layout for ${car.id}: ${family}`);
  const random = mulberry32(createHash('sha256').update(car.id).digest().readUInt32LE());
  const vary = (amount) => 1 + (2 * random() - 1) * amount;
  const exhaustHz = voice.exhaust * vary(0.11);
  const intakeHz = voice.intake * vary(0.14);
  const idle = Math.round((voice.airCooled ? 950 : 1030) * vary(0.07));
  const firing = Array.from(voice.banks, (bank, index) => ({
    phase: (index + 0.22 + (index % 2) * (voice.uneven ?? 0)) / voice.cylinders,
    // This collector favours one bank, and each runner has a slightly different pulse.
    level: Number(bank) === 0 ? vary(0.12) : voice.balance * vary(0.12),
  }));
  const exhaust = filter(exhaustHz, 1.3);
  const pipe = filter(exhaustHz * 2.75, 0.95);
  const intake = filter(intakeHz, 1.05);
  const valve = filter(intakeHz * (voice.airCooled ? 2.07 : 1.57), 1.2);
  const air = filter(voice.airCooled ? 3200 : 2150, 0.8);
  const dcCut = filter(38, 0.71);
  const flywheel = 2.8 * vary(0.28);
  const pcm = new Float32Array(DURATION * SAMPLE_RATE);
  const curve = [];
  const crankCycles = [];
  const loadCurve = [];
  // Alternate collector paths soften the dry ignition impulses and add a resonant exhaust tail.
  const reflection = new Float32Array(Math.round(SAMPLE_RATE * 0.0048 * vary(0.12) * (265 / exhaustHz) ** 0.55));
  let reflectionIndex = 0;
  let step = 0;
  let eventIndex = 0;
  let cycleCount = 0;
  let cycle = 0;
  let delayed = 0;
  let chargerPhase = 0;
  let power = 0;

  for (let sample = 0; sample < pcm.length; sample++) {
    const time = sample / SAMPLE_RATE;
    if (time >= TRACE[step + 1].time) step++;
    const { from, to, duration, inTangent, outTangent } = SECTIONS[step];
    const t = (time - from.time) / duration;
    const eased = t * t * (3 - 2 * t);
    const rpmShare = from.rpmShare + (to.rpmShare - from.rpmShare) * eased
      + t * (1 - t) * (inTangent * (1 - t) - outTangent * t);
    const load = from.load + (to.load - from.load) * eased;
    const wobble = (1 - rpmShare) ** 3 * (17 * Math.sin(TAU * flywheel * time) + 8 * Math.sin(TAU * 7.3 * time));
    const rpm = idle + (car.redline - idle) * rpmShare + wobble;
    if (sample % (SAMPLE_RATE / CURVE_HZ) === 0) {
      curve.push(Math.round(rpm));
      crankCycles.push(Math.round(cycle * 100000) / 100000);
      loadCurve.push(Math.round(load * 1000) / 1000);
    }

    // Integrate crank motion. A four-stroke cycle spans two revolutions; here two Wankel rotors
    // also give four pulses over those two revolutions. Split impulses across fractional samples.
    const advance = rpm / (120 * SAMPLE_RATE);
    const event = firing[eventIndex];
    const untilFire = cycleCount + event.phase - cycle;
    let pulse = delayed;
    delayed = 0;
    if (untilFire <= advance) {
      const fraction = Math.max(0, untilFire / advance);
      const pressure = event.level * (0.39 + 0.61 * load) * vary(0.13 - rpmShare * 0.08);
      pulse += pressure * (1 - fraction);
      delayed = pressure * fraction;
      eventIndex = (eventIndex + 1) % firing.length;
      if (eventIndex === 0) cycleCount++;
    }
    cycle += advance;

    const reflected = reflection[reflectionIndex];
    reflection[reflectionIndex] = pulse + 0.24 * reflected;
    reflectionIndex = (reflectionIndex + 1) % reflection.length;
    exhaust.run(pulse + 0.32 * reflected);
    pipe.run(pulse - 0.22 * reflected);
    intake.run(pulse * (0.21 + 0.79 * load));
    valve.run(pulse);
    air.run(2 * random() - 1);
    chargerPhase += TAU * (580 + 2100 * rpmShare) / SAMPLE_RATE;
    const whine = voice.supercharged ? 0.025 * Math.sin(chargerPhase) * load * rpmShare : 0;
    const texture = air.bp * (0.007 + 0.022 * load + (voice.airCooled ? 0.023 : 0.008) * rpmShare);
    const intakeTone = intake.bp * voice.edge * (0.65 + 1.1 * load * (0.4 + 0.6 * rpmShare));
    dcCut.run(exhaust.bp * 3 + pipe.bp * (0.58 + voice.edge * (0.55 + 0.52 * load))
      + intakeTone + valve.bp * (0.13 + 0.22 * rpmShare) + texture + whine);
    pcm[sample] = dcCut.hp;
    power += dcCut.hp ** 2;
  }

  const volume = 0.21 / Math.sqrt(power / pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    const edge = Math.min(1, i / (0.035 * SAMPLE_RATE), (pcm.length - i - 1) / (0.05 * SAMPLE_RATE));
    pcm[i] = 0.79 * Math.tanh(pcm[i] * volume / 0.79) * edge;
  }
  // Avoid grains starting in the initial fade. The end is bounded by the sampler's grain margin.
  curve[0] = 0;
  const segments = TRACE.slice(0, -1).map((from, index) => {
    const to = TRACE[index + 1];
    const rpmAt = (point) => Math.round(idle + (car.redline - idle) * point.rpmShare);
    return {
      start: from.time, end: to.time, rpmStart: rpmAt(from), rpmEnd: rpmAt(to),
      load: from.label === 'rise' || from.label === 'hold' ? 'on' : 'off', label: from.label,
    };
  });
  return {
    pcm,
    rpmMap: {
      cylinders: voice.cylinders, turbo: !!voice.turbo, idleRpm: idle, redlineRpm: car.redline,
      rpmRange: [Math.min(...curve.slice(1)), car.redline], curveHz: CURVE_HZ, curve, crankCycles, loadCurve, segments,
    },
  };
}
