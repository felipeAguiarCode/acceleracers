import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 900
const LIMIT = 7000
const MIN_BLIP = 534
const CUT_HZ = 6.84
const CUT_DROP = 156
const STEP = 0.01
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

// A synthesized, loaded rev of the air-cooled 3.4 twin-turbo flat-six.
// The REXY livery selects a more open exhaust and a higher boost target.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

const decay = (t: number) => Math.exp(-t * (1.51 + 0.62 * t)) * (1 - smooth(1.39, 1.92, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.78 + u * (0.83 - 0.61 * u)))
  }
}

// Rotor inertia and manifold pressure have distinct time constants.
// A quick second blip reuses the remaining speed of both compressors.
function createSweep(rise: boolean, from: number, initialBoost: number, initialSpool: number) {
  const race = racing
  const duration = Math.max(0.04, (race ? 1.33 : 1.61) * (1 - speed(from)))
  const rpmAt = rise ? riseFrom(from, duration) : (t: number) => IDLE + (from - IDLE) * decay(t)
  let spool = initialSpool
  const envelope = Array.from({ length: 221 }, (_, i) => {
    const t = i * STEP
    const x = rise && t >= duration ? 1 : speed(rpmAt(t))
    const target = rise ? smooth(race ? 0.115 : 0.145, race ? 0.645 : 0.698, x) : 0
    const tau = rise ? (target > spool ? (race ? 0.135 : 0.18) : 0.36) : 0.401
    if (i) spool += (target - spool) * (1 - Math.exp(-STEP / tau))
    const boost = rise
      ? mix(initialBoost, (race ? 1.35 : 1.1) * spool ** 1.28, smooth(0, 0.115, t))
      : initialBoost * (1 - smooth(0, 0.163, t))
    return { t, x, spool, boost }
  })
  function sample(t: number, key: 'boost' | 'spool') {
    if (!rise && t >= 1.92) return 0
    const i = clamp(t / STEP, 0, envelope.length - 1)
    return mix(envelope[Math.floor(i)][key], envelope[Math.ceil(i)][key], i - Math.floor(i))
  }
  return {
    rise,
    race,
    duration,
    rpmAt,
    envelope,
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
  let seed = 1987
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
    trim[i] = -0.675 * fuelCut(t + 0.015) ** 2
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

// Stereo headers. In one 720-degree cycle the two banks alternate at
// 120 crank degrees, for a combined firing frequency of 3 * rpm / 60 Hz.
// Third-order bank pulses survive the crossover and add a lower growl.
function manifoldWave(ctx: AudioContext, side: number) {
  const real = new Float32Array(151)
  const imag = new Float32Array(real.length)
  const firing = [1, 6, 2, 4, 3, 5]
  const pressure = [1.064, 0.975, 1.032, 1.014, 0.938, 1.031]
  const runner = [-0.018, 0.013, 0.008, 0.021, 0.006, -0.016]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 14.1) ** 1.82)
    for (const [i, cylinder] of firing.entries()) {
      const near = cylinder <= 3 ? side < 0 : side > 0
      const theta = n * ((i * PI) / 3 + runner[cylinder - 1] + (near ? 0 : 0.039))
      const echo = theta + n * (0.128 + 0.009 * side)
      const w = pressure[cylinder - 1] * band * (near ? 1 : 0.182)
      real[n] += w * (Math.cos(theta) - 0.345 * Math.cos(echo))
      imag[n] += w * (Math.sin(theta) - 0.345 * Math.sin(echo))
    }
  }
  real[3] += 1.04
  imag[3] -= 0.44 * side
  real[6] += 4.16
  imag[6] += 2.76
  real[9] += 0.859
  imag[12] -= 1.67
  real[18] += 1.19
  imag[24] -= 0.96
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
  cutoff.offset.value = 660
  const rasp = scale(ctx, 0)
  rasp.connect(combustion)
  for (const side of [-1, 1]) {
    const pulses = voice(manifoldWave(ctx, side))
    const pipe = scale(ctx, 0.82)
    const hiss = scale(ctx, 0.105)
    pulses.connect(pipe)
    pulses.connect(scale(ctx, 0.51)).connect(hiss.gain)
    noise
      .connect(hiss)
      .connect(filter(ctx, 'bandpass', 481 + 42 * side, 1.79))
      .connect(pipe)
    const silencer = filter(ctx, 'lowpass', 0, 0.36)
    cutoff.connect(silencer.frequency)
    const outlet = pipe
      .connect(filter(ctx, 'peaking', 112 + 5 * side, 1.47, 3.73))
      .connect(filter(ctx, 'peaking', 198 + 8 * side, 1.73, 3.26))
      .connect(filter(ctx, 'peaking', 352 + 13 * side, 1.51, 2.31))
      .connect(filter(ctx, 'peaking', 640 + 29 * side, 1.89, 2.16))
      .connect(silencer)
    outlet.connect(pan(ctx, side * 0.39)).connect(combustion)
    const bounce = ctx.createDelay(0.011)
    bounce.delayTime.value = 0.00532 + 0.00029 * side
    outlet
      .connect(bounce)
      .connect(filter(ctx, 'lowpass', 1090, 0.39))
      .connect(scale(ctx, -0.164))
      .connect(pan(ctx, -side * 0.23))
      .connect(combustion)
    pipe
      .connect(filter(ctx, 'highpass', 558, 0.46))
      .connect(filter(ctx, 'peaking', 1410 + 130 * side, 1.69, 2.9))
      .connect(filter(ctx, 'lowpass', 4410, 0.291))
      .connect(pan(ctx, side * 0.46))
      .connect(rasp)
  }
  return { cutoff, rasp: rasp.gain }
}

function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  // Individual intake events blend into a sharper chord as the runners
  // meet the airbox resonance high in the rev range.
  const throat = voice(
    harmonicWave(ctx, [
      [3, 0.22, -0.17],
      [6, 0.76, 0.54],
      [9, 0.24, 1.57],
      [12, 0.86, 0.63],
      [15, 0.12, -0.96],
      [18, 0.79, -0.29],
      [24, 0.71, 0.91],
      [30, 0.54, 0.58],
      [36, 0.38, -0.17],
      [42, 0.28, 0.37],
      [48, 0.2, 0.21],
      [54, 0.14, -1.19],
      [60, 0.1, 1.14],
      [72, 0.078, 0.47],
    ]),
  )
  const airbox = pan(ctx, 0.076)
  const chamber = filter(ctx, 'peaking', 509, 2.39, 3.53)
  const intake = scale(ctx, 0)
  throat
    .connect(chamber)
    .connect(filter(ctx, 'peaking', 1152, 1.91, 3.12))
    .connect(filter(ctx, 'lowpass', 2910, 0.28))
    .connect(intake)
    .connect(airbox)
  const resonance = filter(ctx, 'bandpass', 831, 1.59)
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

function createValvetrain(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const timing = voice(
    harmonicWave(ctx, [
      [1, 0.055, 0.29],
      [2, 0.31, -0.71],
      [3, 0.41, 0.76],
      [4, 0.16, 1.14],
      [6, 0.65, -0.29],
      [9, 0.223, 0.63],
      [12, 0.231, -1.17],
      [15, 0.139, 0.59],
      [18, 0.19, 0.47],
      [21, 0.094, 1.22],
      [24, 0.158, 0.81],
      [36, 0.117, 0.53],
      [42, 0.059, 0.48],
      [48, 0.079, 0.97],
    ]),
  )
  const mech = scale(ctx, 0)
  timing.connect(filter(ctx, 'highpass', 65, 0.1)).connect(mech)
  const clicks = scale(ctx, 0.104)
  timing.connect(scale(ctx, 0.63)).connect(clicks.gain)
  noise
    .connect(clicks)
    .connect(filter(ctx, 'bandpass', 2712, 1.63))
    .connect(mech)
  mech.connect(pan(ctx, -0.104)).connect(bus)
  return mech.gain
}

// The belt-driven cooling fan follows shaft speed. The narrow tone and
// the broader air noise remain present when the ignition limiter cuts in.
function createFan(
  ctx: AudioContext,
  shaft: ConstantSourceNode,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const blades = ctx.createOscillator()
  blades.frequency.value = 0
  shaft.connect(scale(ctx, 35.2)).connect(blades.frequency)
  const wash = filter(ctx, 'bandpass', 150, 1.66)
  shaft.connect(scale(ctx, 31.6)).connect(wash.frequency)
  const fan = scale(ctx, 0)
  noise.connect(wash).connect(fan)
  blades.connect(scale(ctx, 0.075)).connect(fan)
  fan.connect(pan(ctx, 0.06)).connect(bus)
  blades.start()
  return fan.gain
}

// The two banks have independent turbine tones and outlet resonances.
// Filtered bypass noise vents to the sides when the throttle snaps shut.
function createTurbo(ctx: AudioContext, side: number, bus: GainNode, noise: AudioBufferSourceNode) {
  const rotor = ctx.createOscillator()
  const whine = scale(ctx, 0)
  const output = pan(ctx, side * 0.47)
  output.connect(bus)
  noise
    .connect(filter(ctx, 'lowpass', 45 + 8 * side, 0.42))
    .connect(scale(ctx, 287 + 90 * side))
    .connect(rotor.detune)
  rotor.connect(whine).connect(output)
  rotor.start()
  const air = filter(ctx, 'bandpass', 1480, 2.54 + 0.38 * side)
  const spool = scale(ctx, 0)
  noise.connect(air).connect(spool).connect(output)
  const valve = filter(ctx, 'bandpass', 1320, 1.48 + 0.23 * side)
  const vent = scale(ctx, 0)
  noise.connect(valve).connect(vent)
  noise
    .connect(filter(ctx, 'bandpass', 4940 + 486 * side, 1.13))
    .connect(scale(ctx, 0.225))
    .connect(vent)
  vent.connect(output)
  return {
    side,
    pitch: rotor.frequency,
    whine: whine.gain,
    rush: air.frequency,
    spool: spool.gain,
    release: vent.gain,
    bypass: valve.frequency,
  }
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
    fan: createFan(ctx, shaft, noise, bus),
    turbos: [-1, 1].map((side) => createTurbo(ctx, side, bus, noise)),
    timing,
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
    playFor(ctx, 0.615)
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
      [0, 0.226, 406],
      [0.007, 0.233, 489],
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
    playFor(ctx, rise ? 0 : 2.36)
    const start = ctx.currentTime
    const onset = start + 0.012
    const { x: load, boost: pressure } = envelope[0]
    // Schedule ramps once, on the audio thread, independent of the 3D frame rate.
    const schedule = (param: AudioParam, get: (x: number, t: number, spool: number) => number) => {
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
      rise ? 531 + 1410 * x + 535 * p + (race ? 773 : 0) : 349 + 1014 * x,
    )
    schedule(engine.rasp, (x, _, p) =>
      rise ? 0.051 + 0.106 * x + (race ? 0.29 : 0.119) * p : 0.073 * x,
    )
    schedule(engine.drift, (x) => 651 - 361 * smooth(0.054, 0.696, x))
    schedule(engine.wobble, (x) => 4.87 - 2.38 * smooth(0.056, 0.77, x))
    schedule(engine.chamber, (x, _, p) => 457 + 141 * x + 229 * p)
    schedule(engine.intake, (x, _, p) =>
      rise ? 0.236 + 0.237 * x + (race ? 0.281 : 0.201) * p : 0.071 + 0.108 * x,
    )
    schedule(engine.resonance, (x, _, p) => 605 + 311 * x + 455 * p)
    schedule(engine.airflow, (x, t, p) =>
      rise ? 0.24 + 0.32 * x + 0.246 * p + 0.31 * Math.exp(-13 * t) : 0.098 + 0.091 * x,
    )
    schedule(engine.timing, (x) => 0.213 + (rise ? 0.135 : 0.109) * x)
    schedule(engine.fan, (x) => 0.131 + 0.22 * x)
    for (const turbo of engine.turbos) {
      const s = turbo.side
      // Undulations spread apart on lift as the impellers slow. The two
      // valves are staggered slightly so the release moves across stereo.
      const pulse = (t: number) => {
        if (rise) return 0
        const phase = 3.05 * (1 - Math.exp(-4.09 * t)) + 3.27 * t + 0.043 * s
        return (0.5 + 0.5 * Math.cos(2 * PI * phase)) ** 1.64
      }
      const flutter = race ? 1 : 0.29
      schedule(
        turbo.pitch,
        (x, t, p) =>
          (601 + 1543 * p ** 0.75 + 234 * x + (race ? 169 * p : 0) - p * 317 * flutter * pulse(t)) *
          (1 + 0.0086 * s),
      )
      schedule(
        turbo.whine,
        (x, t, p) =>
          p ** 1.35 * (rise ? (race ? 0.026 : 0.016) + 0.009 * x : 0.01 + 0.036 * flutter * pulse(t)),
      )
      schedule(
        turbo.rush,
        (x, t, p) => 745 + 1433 * p + 507 * x + 103 * s + p * 333 * flutter * pulse(t),
      )
      schedule(
        turbo.spool,
        (_, t, p) => p * (rise ? (race ? 0.191 : 0.123) : 0.053 + 0.176 * flutter * pulse(t)),
      )
      schedule(
        turbo.bypass,
        (_, t) => 680 + 91 * s + pressure * (2130 + 1055 * flutter * pulse(t)) * Math.exp(-3.42 * t),
      )
      schedule(turbo.release, (_, t) => {
        if (rise) return 0
        const lift = t - (s > 0 ? 0.021 : 0.002)
        const opening = smooth(0, 0.026, lift)
        const air =
          (race ? 0.811 + 2.77 * pulse(t) : 1.37 + 0.36 * pulse(t)) *
          Math.exp(-(race ? 4.37 : 5.63) * lift)
        return pressure * opening * air
      })
    }
    schedule(
      bus.gain,
      (x, t) =>
        (0.398 + 0.111 * x + 0.042 * Math.exp(-(((x - 0.546) / 0.22) ** 2))) *
        (rise ? 1 : 0.656 * (1 - smooth(1.13, 2.14, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 51) * smooth(at - 0.011, at, t)
      return (
        smooth(0.41, 0.89, load) *
        (race
          ? 3.95 * pop(0.12) + 1.83 * pop(0.19) + 2.57 * pop(0.35) + 0.89 * pop(0.55)
          : 0.99 * pop(0.13) + 0.58 * pop(0.26))
      )
    })
  }
}

export function createThrottle(
  button: HTMLElement,
  update: (rpm: number, boostBar: number) => void,
  redraw: () => void,
) {
  let audio: ReturnType<typeof synth> | undefined
  let start = 0,
    changing = false,
    timer = 0,
    cycle = 0
  let sweep = createSweep(false, IDLE, 0, 0)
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
