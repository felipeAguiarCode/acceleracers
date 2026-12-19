import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 800
const LIMIT = 6500
const VACUUM = -8
const MIN_BLIP = 514
const CUT_HZ = 6.85
const CUT_DROP = 156
const STEP = 0.01
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

// Both tunes are synthesized for the viewer. The race tune has a freer
// exhaust, quicker rise, greater boost and audible compressor surge.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

const decay = (t: number) => Math.exp(-t * (1.51 + 0.63 * t)) * (1 - smooth(1.38, 1.92, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.65 + u * (1.15 - 0.8 * u)))
  }
}

// A shared envelope drives the boost needle and the compressor. After the
// throttle closes, pressure collapses faster than the turbo can spin down.
function createSweep(rise: boolean, from: number, pressure: number, initialSpool: number) {
  const race = racing
  const duration = Math.max(0.045, (race ? 1.38 : 1.71) * (1 - speed(from)))
  const rpmAt = rise ? riseFrom(from, duration) : (t: number) => IDLE + (from - IDLE) * decay(t)
  let spool = initialSpool
  const envelope = Array.from({ length: 216 }, (_, i) => {
    const t = i * STEP
    const x = rise && t >= duration ? 1 : speed(rpmAt(t))
    const target = rise ? smooth(race ? 0.123 : 0.155, race ? 0.669 : 0.728, x) : 0
    const tau = rise ? (target > spool ? (race ? 0.158 : 0.199) : 0.38) : 0.344
    if (i) spool += (target - spool) * (1 - Math.exp(-STEP / tau))
    const boost = rise
      ? mix(pressure, (race ? 14 : 10) * spool ** 1.34, smooth(0, 0.123, t))
      : mix(pressure, VACUUM - 1.54 * x, smooth(0, 0.121, t))
    return { t, x, spool, boost }
  })
  const sample = (t: number, key: 'boost' | 'spool') => {
    const i = clamp(t / STEP, 0, envelope.length - 1)
    return mix(envelope[Math.floor(i)][key], envelope[Math.ceil(i)][key], i - Math.floor(i))
  }
  return {
    race,
    rise,
    envelope,
    duration,
    rpmAt,
    spoolAt: (t: number) => sample(t, 'spool'),
    boostAt: (t: number) => sample(t, 'boost'),
  }
}

function harmonicWave(ctx: AudioContext, partials: number[][]) {
  const real = new Float32Array(97),
    imag = new Float32Array(real.length)
  for (const [order, level, phase] of partials) {
    real[order] = level * Math.cos(phase)
    imag[order] = level * Math.sin(phase)
  }
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 1988
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    samples[i] = seed / 2147483648 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  source.start()
  return source
}

function scale(ctx: AudioContext, gain: number) {
  const node = ctx.createGain()
  node.gain.value = gain
  return node
}

function filter(ctx: AudioContext, type: BiquadFilterType, hz: number, q: number, db = 0) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = hz
  node.Q.value = q
  node.gain.value = db
  return node
}

function pan(ctx: AudioContext, value: number) {
  const output = ctx.createStereoPanner()
  output.pan.value = value
  return output
}

// The ignition cut softens the sound just before speed drops. Spinning
// the control signal on the audio thread keeps this smooth on slow GPUs.
function createLimiter(ctx: AudioContext, shaft: ConstantSourceNode, drive: GainNode) {
  const cycle = ctx.createBuffer(2, 2048, ctx.sampleRate)
  const pitch = cycle.getChannelData(0),
    trim = cycle.getChannelData(1)
  for (let i = 0; i < pitch.length; i++) {
    const t = i / (pitch.length * CUT_HZ)
    pitch[i] = (-CUT_DROP * fuelCut(t)) / 120
    trim[i] = -0.706 * fuelCut(t + 0.015) ** 2
  }
  let stop: (() => void) | undefined
  return (time?: number) => {
    stop?.()
    stop = undefined
    if (time === undefined) return
    const source = ctx.createBufferSource()
    const gate = scale(ctx, 0)
    const channels = ctx.createChannelSplitter(2)
    source.loop = true
    source.buffer = cycle
    source.playbackRate.value = cycle.duration * CUT_HZ
    source.connect(gate).connect(channels)
    channels.connect(shaft.offset, 0)
    channels.connect(drive.gain, 1)
    gate.gain.setValueAtTime(0, time)
    gate.gain.linearRampToValueAtTime(1, time + 0.015)
    source.onended = () => channels.disconnect()
    source.start(time)
    stop = () => {
      const now = ctx.currentTime
      gate.gain.cancelScheduledValues(now)
      gate.gain.setValueAtTime(gate.gain.value, now)
      gate.gain.linearRampToValueAtTime(0, now + 0.013)
      source.stop(now + 0.013)
    }
  }
}

// One period covers two crank revolutions. Cylinder pressure, runner length
// and the reflected pulse differ slightly across the 1-3-4-2 firing order.
// The main exhaust pitch is the fourth harmonic of this period (rpm / 30).
function manifoldWave(ctx: AudioContext) {
  const real = new Float32Array(129)
  const imag = new Float32Array(real.length)
  const firing = [1, 3, 4, 2]
  const pressure = [1.065, 0.91, 0.964, 1.08]
  const runner = [0.032, -0.021, -0.011, 0.026]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 11.6) ** 1.61)
    for (const [i, cylinder] of firing.entries()) {
      const phase = n * ((i * PI) / 2 + runner[cylinder - 1])
      const trail = phase + n * (0.174 + 0.012 * (i % 2))
      const w = pressure[cylinder - 1] * band
      real[n] += w * (Math.cos(phase) - 0.37 * Math.cos(trail))
      imag[n] += w * (Math.sin(phase) - 0.37 * Math.sin(trail))
    }
  }
  // The tailpipe emphasizes the low orders and smooths the highest ones.
  real[2] += 0.93
  imag[4] += 3.94
  real[4] += 4.05
  real[6] += 0.46
  imag[8] -= 2.44
  real[12] += 1.25
  imag[16] -= 0.79
  return ctx.createPeriodicWave(real, imag)
}

type EngineVoice = (wave: PeriodicWave) => OscillatorNode

function createExhaust(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  combustion: GainNode,
) {
  const cutoff = ctx.createConstantSource()
  cutoff.offset.value = 610
  const pulses = voice(manifoldWave(ctx))
  const pipe = scale(ctx, 1.42)
  const hiss = scale(ctx, 0.165)
  pulses.connect(pipe)
  pulses.connect(scale(ctx, 0.71)).connect(hiss.gain)
  noise
    .connect(hiss)
    .connect(filter(ctx, 'bandpass', 362, 1.33))
    .connect(pipe)
  const silencer = filter(ctx, 'lowpass', 0, 0.31)
  cutoff.connect(silencer.frequency)
  const outlet = pipe
    .connect(filter(ctx, 'peaking', 103, 1.49, 3.9))
    .connect(filter(ctx, 'peaking', 184, 1.57, 2.78))
    .connect(filter(ctx, 'peaking', 378, 1.65, 3.04))
    .connect(filter(ctx, 'peaking', 836, 2.11, 2.12))
    .connect(silencer)
  outlet.connect(pan(ctx, -0.12)).connect(combustion)
  const bounce = ctx.createDelay(0.011)
  bounce.delayTime.value = 0.00662
  outlet
    .connect(bounce)
    .connect(filter(ctx, 'lowpass', 750, 0.38))
    .connect(scale(ctx, -0.174))
    .connect(pan(ctx, 0.29))
    .connect(combustion)
  const rasp = scale(ctx, 0)
  pipe
    .connect(filter(ctx, 'highpass', 463, 0.41))
    .connect(filter(ctx, 'peaking', 1278, 1.44, 3.2))
    .connect(filter(ctx, 'lowpass', 4070, 0.21))
    .connect(rasp)
    .connect(combustion)
  return { cutoff, rasp: rasp.gain }
}

function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const throat = voice(
    harmonicWave(ctx, [
      [2, 0.17, 0.23],
      [4, 0.69, -0.34],
      [6, 0.08, -0.38],
      [8, 0.8, 0.86],
      [12, 0.76, 1.14],
      [16, 0.61, -1.4],
      [20, 0.56, -0.7],
      [24, 0.42, 0.87],
      [28, 0.28, 0.9],
      [32, 0.22, 1.16],
      [40, 0.12, -1.07],
      [48, 0.1, 0.66],
    ]),
  )
  const airbox = pan(ctx, 0.235)
  const chamber = filter(ctx, 'peaking', 510, 1.85, 3.2)
  const intake = scale(ctx, 0)
  throat
    .connect(chamber)
    .connect(filter(ctx, 'peaking', 1085, 2.04, 3.17))
    .connect(filter(ctx, 'lowpass', 2630, 0.18))
    .connect(intake)
    .connect(airbox)
  const resonance = filter(ctx, 'bandpass', 653, 1.13)
  const hiss = scale(ctx, 0.38)
  throat.connect(scale(ctx, 0.32)).connect(hiss.gain)
  const airflow = scale(ctx, 0)
  noise.connect(hiss).connect(resonance).connect(airflow).connect(airbox)
  airbox.connect(bus)
  return {
    chamber: chamber.frequency,
    intake: intake.gain,
    resonance: resonance.frequency,
    airflow: airflow.gain,
  }
}

// A narrow whistle and the broader turbulence both follow the compressor's
// own speed. A separate bypass path opens momentarily on throttle lift.
function createTurbo(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const whistle = ctx.createOscillator()
  const whine = scale(ctx, 0)
  const flutter = noise.connect(filter(ctx, 'lowpass', 62, 0.32))
  flutter.connect(scale(ctx, 337)).connect(whistle.detune)
  whistle.connect(whine).connect(pan(ctx, 0.25)).connect(bus)
  whistle.start()

  const jet = filter(ctx, 'bandpass', 1380, 2.56)
  const spool = scale(ctx, 0)
  noise.connect(jet).connect(spool).connect(pan(ctx, 0.33)).connect(bus)
  const valve = filter(ctx, 'bandpass', 967, 1.64)
  const release = scale(ctx, 0)
  noise.connect(valve).connect(release)
  noise
    .connect(filter(ctx, 'bandpass', 4510, 0.9))
    .connect(scale(ctx, 0.234))
    .connect(release)
  release.connect(pan(ctx, -0.24)).connect(bus)
  return {
    pitch: whistle.frequency,
    whine: whine.gain,
    rush: jet.frequency,
    spool: spool.gain,
    release: release.gain,
    bypass: valve.frequency,
  }
}

function createValvetrain(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const timing = voice(
    harmonicWave(ctx, [
      [1, 0.05, 0.19],
      [2, 0.39, -0.65],
      [3, 0.11, 0.74],
      [4, 0.64, 1.27],
      [6, 0.22, 0.13],
      [8, 0.31, 0.48],
      [12, 0.193, -1.31],
      [14, 0.077, 0.95],
      [16, 0.151, 0.39],
      [20, 0.093, 1.46],
      [24, 0.134, 0.82],
      [32, 0.082, 0.34],
      [40, 0.052, 0.31],
      [48, 0.055, 0.87],
    ]),
  )
  const mech = scale(ctx, 0)
  timing.connect(filter(ctx, 'highpass', 65, 0.1)).connect(mech)
  const clicks = scale(ctx, 0.104)
  timing.connect(scale(ctx, 0.63)).connect(clicks.gain)
  noise
    .connect(clicks)
    .connect(filter(ctx, 'bandpass', 2516, 1.61))
    .connect(mech)
  mech.connect(pan(ctx, -0.104)).connect(bus)
  return mech.gain
}

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const roughness = noise.connect(filter(ctx, 'lowpass', 34, 0.3))
  const jitter = scale(ctx, 285),
    flutter = scale(ctx, 3.12)
  const block = scale(ctx, 1)
  roughness.connect(jitter)
  roughness.connect(flutter).connect(block.gain)
  block.connect(bus)
  const oscillators: OscillatorNode[] = []
  function voice(wave: PeriodicWave) {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(wave)
    osc.frequency.value = 0
    shaft.connect(osc.frequency)
    jitter.connect(osc.detune)
    oscillators.push(osc)
    return osc
  }
  const { cutoff, rasp } = createExhaust(ctx, voice, noise, block)
  const intake = createIntake(ctx, voice, noise, block)
  const timing = createValvetrain(ctx, voice, noise, bus)
  const start = ctx.currentTime + 0.005
  for (const osc of [shaft, cutoff, ...oscillators]) osc.start(start)
  return {
    hz: shaft.offset,
    cutoff: cutoff.offset,
    drift: jitter.gain,
    wobble: flutter.gain,
    ...intake,
    timing,
    turbo: createTurbo(ctx, bus, noise),
    rasp,
    limitAt: createLimiter(ctx, shaft, block),
  }
}

// One lazy context services both user gestures. Release the device after
// the engine has coasted down and the last horn note has decayed.
let shared: AudioContext | undefined
let suspendTimer = 0
let revving = false
let deadline = 0
function soundContext() {
  if (!shared || shared.state === 'closed') shared = new AudioContext()
  return shared
}
function playFor(ctx: AudioContext, seconds: number) {
  clearTimeout(suspendTimer)
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  deadline = Math.max(deadline, performance.now() + seconds * 1000)
  if (!revving)
    suspendTimer = window.setTimeout(
      () => {
        if (!revving) void ctx.suspend().catch(() => {})
      },
      Math.max(1, deadline - performance.now()),
    )
}

let lastHorn = -Infinity
function hornWave(ctx: AudioContext) {
  // Two short disc-horn notes with slightly different attack times.
  const real = Float32Array.from([
    0, 0.515, 0.311, -0.409, 0.066, -0.188, 0.095, 0.123, 0.071, -0.026, 0.029, -0.034,
  ])
  const imag = Float32Array.from([
    0, -0.118, -0.296, 0.352, 0.168, -0.13, 0.11, -0.056, 0.101, -0.042, -0.049, 0.024,
  ])
  return ctx.createPeriodicWave(real, imag)
}
export function beep() {
  if (typeof AudioContext === 'undefined' || performance.now() - lastHorn < 328) return
  try {
    const ctx = soundContext()
    playFor(ctx, 0.625)
    lastHorn = performance.now()
    const wave = hornWave(ctx)
    const base = ctx.currentTime + 0.006
    const reed = filter(ctx, 'bandpass', 1072, 0.69)
    const bell = filter(ctx, 'peaking', 1160, 1.62, 2.62)
    const amp = scale(ctx, 0.132)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.034
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.242, 397],
      [0.007, 0.253, 484],
    ]) {
      const start = base + offset
      const stop = start + duration
      const note = ctx.createOscillator()
      note.setPeriodicWave(wave)
      const f = note.frequency
      f.setValueAtTime(freq * 0.905, start)
      f.exponentialRampToValueAtTime(freq * 1.024, start + 0.014)
      f.exponentialRampToValueAtTime(freq, start + 0.047)
      f.linearRampToValueAtTime(freq * 0.997, stop - 0.016)
      f.exponentialRampToValueAtTime(freq * 0.93, stop + 0.023)
      const gate = scale(ctx, 0)
      gate.gain.setValueAtTime(0, start)
      gate.gain.linearRampToValueAtTime(1.07, start + 0.009)
      gate.gain.linearRampToValueAtTime(0.941, start + 0.037)
      gate.gain.linearRampToValueAtTime(1, stop - 0.008)
      gate.gain.exponentialRampToValueAtTime(0.0001, stop + 0.052)
      note.connect(gate).connect(reed)
      note.start(start)
      note.stop(stop + 0.057)
    }
  } catch {
    // A browser without audio support can continue rendering the model.
  }
}
function synth() {
  const ctx = soundContext()
  const bus = scale(ctx, 0)
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -12.9
  comp.knee.value = 9
  comp.ratio.value = 4.7
  comp.attack.value = 0.002
  comp.release.value = 0.11
  const tone = bus.connect(filter(ctx, 'highpass', 27, 0))
  // Leave room in the mix for a simultaneous horn press.
  tone.connect(comp).connect(scale(ctx, 0.659)).connect(ctx.destination)
  // Two quiet, spectrally damped reflections give the close-up mix depth.
  // No feedback or long reverb tail, even when the user blips the throttle.
  const reflected = tone.connect(filter(ctx, 'lowpass', 3284, 0))
  for (const [time, gain, direction] of [
    [0.0118, 0.12, -0.54],
    [0.0248, 0.093, 0.58],
  ]) {
    const delay = ctx.createDelay(0.03)
    delay.delayTime.value = time
    const pan = ctx.createStereoPanner()
    pan.pan.value = direction
    reflected.connect(delay).connect(scale(ctx, gain)).connect(pan).connect(comp)
  }
  const noise = createNoise(ctx)
  const engine = createEngine(ctx, bus, noise)

  const overrun = scale(ctx, 0)
  noise.connect(filter(ctx, 'bandpass', 151, 1.03)).connect(overrun)
  noise
    .connect(filter(ctx, 'bandpass', 381, 1.02))
    .connect(scale(ctx, 0.63))
    .connect(overrun)
  noise
    .connect(filter(ctx, 'bandpass', 1655, 1.27))
    .connect(scale(ctx, 0.31))
    .connect(overrun)
  overrun.connect(pan(ctx, -0.17)).connect(bus)
  return ({ rise, race, envelope, duration }: ReturnType<typeof createSweep>) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.32)
    const start = ctx.currentTime
    const onset = start + 0.012
    const { spool: initialSpool, x: load } = envelope[0]
    // Schedule ramps once, on the audio thread, independent of the 3D frame rate.
    const schedule = (param: AudioParam, get: (x: number, t: number, p: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      let previous = initial
      for (let i = 0; i < envelope.length; i++) {
        const { x, t, spool } = envelope[i]
        const value = get(x, t, spool)
        const next = envelope[i + 1]
        if (previous === value && (!next || get(next.x, next.t, next.spool) === value)) continue
        param.linearRampToValueAtTime(value, onset + t)
        previous = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x, _, p) =>
      rise ? 508 + 1390 * x + 458 * p + (race ? 938 : 0) : 308 + 1020 * x,
    )
    schedule(engine.rasp, (x, _, p) =>
      rise ? 0.046 + 0.122 * x + (race ? 0.298 : 0.068) * p : 0.068 * x,
    )
    schedule(engine.drift, (x) => 735 - 405 * smooth(0.059, 0.677, x))
    schedule(engine.wobble, (x) => 5.63 - 2.91 * smooth(0.056, 0.79, x))
    schedule(engine.chamber, (x) => 419 + 217 * x)
    schedule(engine.intake, (x, _, p) => (rise ? 0.218 + 0.242 * x + 0.221 * p : 0.063 + 0.114 * x))
    schedule(engine.resonance, (x, _, p) => 593 + 235 * x + 533 * p)
    schedule(engine.airflow, (x, t, p) =>
      rise ? 0.24 + 0.36 * x + 0.29 * p + 0.249 * Math.exp(-13 * t) : 0.126 + 0.081 * x,
    )
    schedule(engine.timing, (x) => 0.18 + (rise ? 0.133 : 0.092) * x)
    const turbo = engine.turbo
    // The closed-throttle pulses space out as the wheel loses speed.
    const surge = (t: number) =>
      race && !rise
        ? (0.5 + 0.5 * Math.cos(2 * PI * (2.96 * (1 - Math.exp(-4.41 * t)) + 3.45 * t))) ** 1.53
        : 0
    schedule(
      turbo.pitch,
      (x, t, p) => 589 + 1480 * p ** 0.77 + 318 * x + (race ? 206 * p : 0) - 288 * p * surge(t),
    )
    schedule(
      turbo.whine,
      (x, t, p) => p ** 1.36 * (rise ? (race ? 0.044 : 0.021) + 0.012 * x : 0.016 + 0.057 * surge(t)),
    )
    schedule(turbo.rush, (x, t, p) => 753 + 1491 * p + 550 * x + p * 340 * surge(t))
    schedule(turbo.spool, (_, t, p) => p * (rise ? (race ? 0.354 : 0.208) : 0.078 + 0.349 * surge(t)))
    schedule(
      turbo.bypass,
      (_, t) => 658 + initialSpool * (2160 + 1401 * surge(t)) * Math.exp(-2.98 * t),
    )
    schedule(turbo.release, (_, t) => {
      if (rise) return 0
      const vent = race ? (1.42 + 6.03 * surge(t)) * Math.exp(-4.14 * t) : 2.31 * Math.exp(-5.25 * t)
      return initialSpool * smooth(0.005, 0.031, t) * vent
    })
    schedule(
      bus.gain,
      (x, t) =>
        (0.418 + 0.124 * x + 0.051 * Math.exp(-(((x - 0.546) / 0.22) ** 2))) *
        (rise ? 1 : 0.674 * (1 - smooth(1.13, 2.11, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise || !race) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 51) * smooth(at - 0.011, at, t)
      return (
        smooth(0.33, 0.89, load) *
        (4.24 * pop(0.1) + 1.85 * pop(0.18) + 3.16 * pop(0.36) + 0.92 * pop(0.57))
      )
    })
  }
}

export function createThrottle(
  button: HTMLElement,
  update: (rpm: number, boostPsi: number) => void,
  redraw: () => void,
) {
  let audio: ReturnType<typeof synth> | undefined
  let start = 0,
    changing = false,
    timer = 0,
    cycle = 0
  let sweep = createSweep(false, IDLE, VACUUM, 0)
  const label = button.querySelector('span')!
  const elapsed = () => Math.max(0, performance.now() - start) / 1000
  function transition(rise: boolean) {
    const t = elapsed()
    sweep = createSweep(rise, sweep.rpmAt(t), sweep.boostAt(t), sweep.spoolAt(t))
    start = performance.now()
    changing = true
    cycle++
    button.setAttribute('aria-pressed', String(rise))
    try {
      if (!audio && rise && typeof AudioContext !== 'undefined') audio = synth()
      audio?.(sweep)
    } catch {
      /* The gauge also works in browsers with audio disabled. */
    }
    redraw()
  }
  // Mouse, keyboard and touch can overlap. Stop only when the last
  // input is released. Ignore the synthetic click after a pointer tap.
  const inputs = new Set<string | number>()
  let pressedAt = 0
  retune = () => {
    if (inputs.size) transition(true)
  }
  function press(input: string | number) {
    if (inputs.has(input)) return
    inputs.add(input)
    if (inputs.size !== 1) return
    pressedAt = performance.now()
    clearTimeout(timer)
    transition(true)
  }
  function release(input?: string | number, immediate = false) {
    if (input === undefined) inputs.clear()
    else if (!inputs.delete(input)) return
    if (inputs.size) return
    clearTimeout(timer)
    if (!changing || button.getAttribute('aria-pressed') !== 'true') return
    const token = cycle
    const end = () => {
      if (token === cycle && !inputs.size) transition(false)
    }
    const wait = immediate ? 0 : MIN_BLIP - (performance.now() - pressedAt)
    if (wait <= 0) end()
    else timer = window.setTimeout(end, wait)
  }
  button.onpointerdown = (e) => {
    if (e.button !== 0) return
    button.setPointerCapture(e.pointerId)
    press(e.pointerId)
  }
  button.onpointerup = (e) => release(e.pointerId)
  button.onpointercancel = (e) => release(e.pointerId, true)
  button.onlostpointercapture = (e) => release(e.pointerId)
  button.oncontextmenu = (e) => e.preventDefault()
  button.onclick = (e) => {
    if (e.detail === 0) {
      press('click')
      release('click')
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (e.key.toLowerCase() === 'a') press('key')
  })
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'a') release('key')
  })
  window.addEventListener('blur', () => release(undefined, true))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release(undefined, true)
  })
  return () => {
    if (!changing) return false
    const t = elapsed()
    const rpm = sweep.rpmAt(t)
    if (!inputs.size && rpm <= IDLE && button.getAttribute('aria-pressed') === 'false')
      changing = false
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm, sweep.boostAt(t))
    return changing
  }
}
