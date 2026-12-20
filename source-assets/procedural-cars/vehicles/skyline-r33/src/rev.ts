import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 8000
const MIN_BLIP = 405
const CUT_HZ = 8.72
const CUT_DROP = 218
const STEP = 0.01
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

// Sport mode changes the exhaust balance and response, preserving the same redline.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

const decay = (t: number) => Math.exp(-t * (1.61 + 0.852 * t)) * (1 - smooth(1.39, 1.92, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.716 + u * (0.93 - 0.646 * u)))
  }
}

const IDLE_PRESSURE = 1.64
const IDLE_BOOST = -0.5
type Gauge = 'oil' | 'boost' | 'spool'

function createSweep(
  rise: boolean,
  from: number,
  initialOil: number,
  initialBoost: number,
  initialSpool: number,
) {
  const race = racing
  const duration = Math.max(0.055, (race ? 1.153 : 1.442) * (1 - speed(from)))
  const rpmAt = rise ? riseFrom(from, duration) : (t: number) => IDLE + (from - IDLE) * decay(t)
  let oil = initialOil,
    boost = initialBoost,
    spool = initialSpool
  // Keep rotor momentum between throttle blips. Both compressors run in
  // parallel, but manifold pressure responds faster than the turbine shaft.
  const approach = (x: number, target: number, tau: number) =>
    mix(x, target, 1 - Math.exp(-STEP / tau))
  const envelope = Array.from({ length: 221 }, (_, i) => {
    const t = i * STEP
    const x = rise && t >= duration ? 1 : speed(rpmAt(t))
    const oilTarget = mix(IDLE_PRESSURE, 5.35, 1 - (1 - smooth(0, 0.82, x)) ** 1.9)
    if (i) {
      oil = approach(oil, oilTarget, rise ? 0.108 : 0.16)
      spool = approach(
        spool,
        rise ? 0.17 * x + 0.83 * smooth(0.148, 0.868, x) : 0,
        rise ? (race ? 0.147 : 0.192) : 0.555,
      )
      const pressure = rise
        ? (race ? 0.94 : 0.74) * smooth(0.023, 0.753, spool)
        : IDLE_BOOST - 0.15 * x
      boost = approach(boost, pressure, rise ? 0.068 : 0.039)
    }
    const valve = rise ? smooth(0.06, 0.76, spool) : 0
    return { t, x, valve, oil, spool, boost }
  })
  function sample(key: Gauge, t: number) {
    if (!rise && t >= 1.92) return key === 'oil' ? IDLE_PRESSURE : key === 'spool' ? 0 : IDLE_BOOST
    const i = clamp(t / STEP, 0, envelope.length - 1)
    return mix(envelope[Math.floor(i)][key], envelope[Math.ceil(i)][key], i - Math.floor(i))
  }
  return { rise, race, duration, rpmAt, envelope, sample }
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
  let seed = 2568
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
    trim[i] = -0.693 * fuelCut(t + 0.012) ** 2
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

// An RB26 six-cylinder firing cycle spans two crank rotations. The two
// three-cylinder exhaust manifolds receive alternating pulses, 120° apart.
// With both groups mixed together the strongest order reaches 400 Hz.
function manifoldWave(ctx: AudioContext, rear: boolean) {
  const real = new Float32Array(127),
    imag = new Float32Array(real.length)
  const strength = [1.04, 0.946, 1.018, 0.971, 0.932, 1.064]
  const distance = [0.007, -0.008, 0.004, -0.004, 0.009, -0.006]
  for (let n = 1; n < real.length; n++) {
    const shape = 1 / (1 + (n / 14.7) ** 1.88)
    for (let i = rear ? 1 : 0; i < 6; i += 2) {
      const angle = n * ((i * PI) / 3 + distance[i])
      const echo = angle + n * (rear ? 0.284 : 0.245)
      const amplitude = shape * strength[i]
      real[n] += amplitude * (Math.cos(angle) - 0.36 * Math.cos(echo))
      imag[n] += amplitude * (Math.sin(angle) - 0.36 * Math.sin(echo))
    }
  }
  // Slight imbalance from the unequal routes to the shared downpipe.
  real[2] += 0.247
  imag[3] += 0.544
  real[6] += 1.215
  imag[6] += 0.673
  imag[9] += 0.239
  real[12] += 0.687
  return ctx.createPeriodicWave(real, imag)
}

type EngineVoice = (wave: PeriodicWave) => OscillatorNode

function createExhaust(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  block: GainNode,
) {
  const cutoff = ctx.createConstantSource()
  cutoff.offset.value = 1060
  const openPipes = scale(ctx, 0)
  openPipes.connect(block)
  for (const side of [-1, 1]) {
    const note = voice(manifoldWave(ctx, side > 0))
    const pipe = scale(ctx, 1)
    note.connect(pipe)
    const flow = scale(ctx, 0.081)
    note.connect(scale(ctx, 0.415)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', 780 + side * 110, 1.3))
      .connect(pipe)
    const collector = pipe
      .connect(filter(ctx, 'peaking', 122 + side * 11, 1.63, 4.04))
      .connect(filter(ctx, 'peaking', 248 - side * 14, 1.64, 3.93))
      .connect(filter(ctx, 'peaking', 625 + side * 54, 1.46, 3.91))
      .connect(pan(ctx, side * 0.128))
    const silencer = filter(ctx, 'lowpass', 0, 0.4)
    cutoff.connect(silencer.frequency)
    const outlet = collector.connect(silencer).connect(scale(ctx, 0.715))
    outlet.connect(block)
    // High-load rasp above the exhaust resonances.
    collector
      .connect(filter(ctx, 'highpass', 499, 0.48))
      .connect(filter(ctx, 'peaking', 1582 - side * 71, 2.17, 4.03))
      .connect(filter(ctx, 'lowpass', 4800, 0.132))
      .connect(openPipes)
    const echo = ctx.createDelay(0.01)
    echo.delayTime.value = 0.00534 + side * 0.00041
    outlet
      .connect(echo)
      .connect(filter(ctx, 'lowpass', 1820, 0.22))
      .connect(scale(ctx, -0.137))
      .connect(pan(ctx, -side * 0.35))
      .connect(block)
  }
  return { cutoff, bypass: openPipes.gain }
}

function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const throat = voice(
    harmonicWave(ctx, [
      [2, 0.121, -0.46],
      [3, 0.16, 0.09],
      [6, 0.974, 0.923],
      [9, 0.094, -1.03],
      [12, 0.611, 0.39],
      [18, 0.565, 1.069],
      [24, 0.51, 0.19],
      [30, 0.303, -0.905],
      [36, 0.384, 0.421],
      [42, 0.201, -1.04],
      [48, 0.296, -0.319],
      [54, 0.191, -1.204],
      [60, 0.192, 0.706],
      [66, 0.107, 0.628],
      [72, 0.263, 0.924],
      [78, 0.084, -0.903],
      [84, 0.151, 1.047],
      [96, 0.072, 0.421],
    ]),
  )
  const airbox = pan(ctx, -0.079)
  const plenum = filter(ctx, 'peaking', 905, 1.73, 4.28)
  const induction = scale(ctx, 0)
  throat
    .connect(plenum)
    .connect(filter(ctx, 'peaking', 1696, 2.21, 3.01))
    .connect(filter(ctx, 'peaking', 2440, 2.35, 2.55))
    .connect(filter(ctx, 'highpass', 178, 0.367))
    .connect(filter(ctx, 'lowpass', 5811, 0.39))
    .connect(induction)
    .connect(airbox)
  const resonance = filter(ctx, 'bandpass', 881, 1.71)
  const hiss = scale(ctx, 0.321)
  throat.connect(scale(ctx, 0.498)).connect(hiss.gain)
  const airflow = scale(ctx, 0)
  noise.connect(hiss).connect(resonance).connect(airflow).connect(airbox)
  airbox.connect(bus)
  return {
    plenum: plenum.frequency,
    induction: induction.gain,
    resonance: resonance.frequency,
    airflow: airflow.gain,
  }
}

// Narrow bands of filtered noise give a breathy whistle without a
// sustained electronic sine tone. The recirculation hiss is much wider.
function createTurboPair(ctx: AudioContext, noise: AudioBufferSourceNode, bus: GainNode) {
  const band = (q: number, spread: number) => {
    const pass = filter(ctx, 'bandpass', 1200, q)
    const level = scale(ctx, 0)
    noise.connect(pass).connect(level).connect(pan(ctx, spread)).connect(bus)
    return { hz: pass.frequency, level: level.gain }
  }
  return {
    front: band(33, 0.19),
    rear: band(37, -0.16),
    charge: band(1.32, 0.15),
    relief: band(1.11, -0.094),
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
      [1, 0.059, 0.331],
      [2, 0.39, -0.621],
      [4, 0.103, 0.39],
      [6, 0.786, 0.48],
      [12, 0.48, 1.09],
      [18, 0.271, -0.61],
      [24, 0.179, 0.537],
      [30, 0.248, -0.61],
      [36, 0.216, 1.29],
      [48, 0.185, 1.195],
      [60, 0.117, 0.05],
      [72, 0.136, 0.76],
      [84, 0.074, 0.191],
      [96, 0.047, 0.631],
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

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const roughness = noise.connect(filter(ctx, 'lowpass', 32, 0.275))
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
  const { cutoff, bypass } = createExhaust(ctx, voice, noise, block)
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
    bypass,
    limitAt: createLimiter(ctx, shaft, block),
  }
}

// The engine and horn share one audio context. Release the device
// only after all sources have finished.
let shared: AudioContext | undefined
let suspendTimer = 0
let revving = false
let deadline = 0
function soundContext() {
  if (!shared || shared.state === 'closed') shared = new AudioContext()
  return shared
}
function suspendAfter(ctx: AudioContext, seconds: number) {
  clearTimeout(suspendTimer)
  deadline = Math.max(deadline, performance.now() + seconds * 1000)
  if (!revving)
    suspendTimer = window.setTimeout(
      () => {
        if (!revving) void ctx.suspend().catch(() => {})
      },
      Math.max(1, deadline - performance.now()),
    )
}

function playFor(ctx: AudioContext, seconds: number) {
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  suspendAfter(ctx, seconds)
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
    const reed = filter(ctx, 'bandpass', 735, 0.51)
    const bell = filter(ctx, 'peaking', 875, 1.29, 1.15)
    const amp = scale(ctx, 0.134)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.034
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.234, 407],
      [0.006, 0.231, 509],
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
  tone.connect(comp).connect(scale(ctx, 0.559)).connect(ctx.destination)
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
  const turbo = createTurboPair(ctx, noise, bus)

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
  overrun.connect(pan(ctx, -0.094)).connect(bus)
  return ({ rise, race, envelope, duration }: ReturnType<typeof createSweep>) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.36)
    const start = ctx.currentTime
    const onset = start + 0.012
    const { x: load } = envelope[0]
    // Schedule ramps once, on the audio thread, independent of the 3D frame rate.
    const schedule = (
      param: AudioParam,
      get: (x: number, t: number, valve: number, spool: number) => number,
    ) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      let previous = initial
      for (let i = 0; i < envelope.length; i++) {
        const { x, t, valve, spool } = envelope[i]
        const value = get(x, t, valve, spool)
        const next = envelope[i + 1]
        if (previous === value && (!next || get(next.x, next.t, next.valve, next.spool) === value))
          continue
        param.linearRampToValueAtTime(value, onset + t)
        previous = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)

    schedule(engine.cutoff, (x, _, valve) =>
      rise ? 533 + 836 * x + 945 * valve + (race ? 585 : 0) : 356 + 922 * x,
    )
    schedule(engine.bypass, (x, _, valve) =>
      rise ? 0.039 + 0.041 * x + (race ? 0.304 : 0.127) * valve : (race ? 0.128 : 0.072) * x,
    )
    schedule(engine.drift, (x) => 404 - 301 * smooth(0.035, 0.787, x))
    schedule(engine.wobble, (x) => 3.61 - 2.25 * smooth(0.047, 0.78, x))
    schedule(engine.plenum, (x) => 537 + 347 * x)
    schedule(engine.induction, (x, _, valve) =>
      rise ? 0.105 + 0.299 * x + 0.138 * valve + 0.122 * smooth(0.61, 0.965, x) : 0.057 + 0.101 * x,
    )
    schedule(engine.resonance, (x, _, valve) => 646 + 529 * x + 745 * valve)
    schedule(engine.airflow, (x, t, valve) =>
      rise ? 0.14 + 0.173 * x + 0.092 * valve + 0.281 * Math.exp(-18 * t) : 0.081 + 0.091 * x,
    )
    schedule(engine.timing, (x, _, valve) => 0.151 + (rise ? 0.136 : 0.107) * x + 0.029 * valve)
    schedule(
      bus.gain,
      (x, t) =>
        (0.426 + 0.058 * x + 0.039 * Math.exp(-(((x - 0.302) / 0.23) ** 2))) *
        (rise ? 1 : 0.738 * (1 - smooth(1.17, 2.079, t))),
    )
    const volume = race ? 1.32 : 1
    const release = Math.max(0, envelope[0].boost)
    schedule(turbo.front.hz, (_x, _t, _v, z) => 673 + 1974 * z)
    schedule(turbo.rear.hz, (_x, _t, _v, z) => 762 + 2018 * z)
    for (const compressor of [turbo.front, turbo.rear]) {
      schedule(
        compressor.level,
        (_x, t, _v, z) =>
          volume * 0.394 * smooth(0.036, 0.74, z) * (rise ? 1 : 0.91 * Math.exp(-1.73 * t)),
      )
    }
    schedule(turbo.charge.hz, (_x, _t, _v, z) => 1238 + 2314 * z)
    schedule(turbo.charge.level, (_x, _t, v) => 0.243 * volume * v)
    schedule(turbo.relief.hz, (_, t) => 925 + (1794 + 978 * release) * Math.exp(-3.44 * t))
    schedule(turbo.relief.level, (_, t) => {
      if (rise || release <= 0) return 0
      const flutter = 1 + (race ? 0.57 : 0.16) * Math.sin(2 * PI * (14.2 * t - 6.16 * t * t))
      return volume * 2.31 * release * flutter * smooth(0, 0.034, t) * Math.exp(-4.41 * t)
    })
    // A quick, irregular sequence of muted pops trails the closing throttle.
    schedule(overrun.gain, (_, t) => {
      if (rise || load <= 0.22) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 43) * smooth(at - 0.012, at, t)
      const tail = race ? 2.1 * pop(0.181) + 1.19 * pop(0.338) + 0.743 * pop(0.49) : 0
      return (
        smooth(0.22, 0.865, load) *
        ((race ? 2.78 : 1.431) * pop(0.103) + 0.903 * pop(0.256) + 0.443 * pop(0.421) + tail)
      )
    })
  }
}

export function createThrottle(
  button: HTMLElement,
  update: (rpm: number, oilBar: number, boostBar: number) => void,
  redraw: () => void,
) {
  let audio: ReturnType<typeof synth> | undefined
  let start = 0,
    changing = false,
    timer = 0,
    cycle = 0
  let sweep = createSweep(false, IDLE, IDLE_PRESSURE, IDLE_BOOST, 0)
  const label = button.querySelector('span')!
  const elapsed = () => Math.max(0, performance.now() - start) / 1000
  function transition(rise: boolean) {
    const t = elapsed()
    sweep = createSweep(
      rise,
      sweep.rpmAt(t),
      sweep.sample('oil', t),
      sweep.sample('boost', t),
      sweep.sample('spool', t),
    )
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
    button.toggleAttribute('data-limit', sweep.rise && rpm >= 7530)
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm, sweep.sample('oil', t), sweep.sample('boost', t))
    return changing
  }
}
