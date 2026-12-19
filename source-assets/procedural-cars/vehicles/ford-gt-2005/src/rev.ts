import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 800
const LIMIT = 6500
const FULL_SWEEP = 1.59
const MIN_BLIP = 510
const CUT_HZ = 6.67
const CUT_DROP = 154
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.59 + 0.76 * t)) * (1 - smooth(1.26, 1.81, t))

const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.72 + u * (0.93 - 0.65 * u)))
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
  let seed = 5409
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

// The period is 720°. Keep the uneven gaps in each bank of the cross-plane
// V8. At the common collector there are eight firings per cycle, or rpm/15 Hz.
function manifoldWave(ctx: AudioContext, left: boolean) {
  const real = new Float32Array(145)
  const imag = new Float32Array(real.length)
  const order = [1, 3, 7, 2, 6, 5, 4, 8]
  const pressure = [1.07, 1.01, 0.865, 0.958, 1.06, 1.035, 0.995, 0.953]
  const runner = [-0.013, 0.012, -0.018, 0.023, -0.021, -0.009, 0.019, 0.008]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 17.6) ** 1.61)
    for (const [i, cylinder] of order.entries()) {
      const inLeftBank = cylinder > 4
      if (inLeftBank !== left) continue
      const phase = n * ((i * PI) / 4 + runner[cylinder - 1])
      const echo = phase + n * (0.146 + 0.009 * (cylinder % 4))
      const w = pressure[cylinder - 1] * band
      real[n] += w * (Math.cos(phase) - 0.33 * Math.cos(echo))
      imag[n] += w * (Math.sin(phase) - 0.33 * Math.sin(echo))
    }
  }
  // Strong half-orders give the collector a rolling quality in mono, too.
  real[2] += left ? 1.3 : 0.69
  imag[3] -= left ? 0.69 : 1.73
  real[4] += left ? 2.4 : 1.91
  imag[5] += left ? 1.51 : 0.76
  real[8] += 2.94
  imag[8] -= 2.12
  real[16] += 0.76
  return ctx.createPeriodicWave(real, imag)
}

type EngineVoice = (wave: PeriodicWave, ratio?: number) => OscillatorNode

function createExhaust(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  combustion: GainNode,
) {
  const cutoff = ctx.createConstantSource()
  cutoff.offset.value = 620
  const rasp = scale(ctx, 0)
  for (const left of [true, false]) {
    const pulses = voice(manifoldWave(ctx, left))
    const pipe = scale(ctx, left ? 1.06 : 1.12)
    const swish = scale(ctx, 0.097)
    pulses.connect(scale(ctx, 0.68)).connect(swish.gain)
    noise
      .connect(swish)
      .connect(filter(ctx, 'bandpass', left ? 368 : 419, 0.79))
      .connect(pipe)
    const header = ctx.createDelay(0.005)
    header.delayTime.value = left ? 0.00129 : 0.00163
    pulses.connect(header).connect(pipe)
    const muffler = filter(ctx, 'lowpass', 0, 0.23)
    cutoff.connect(scale(ctx, left ? 0.966 : 1.034)).connect(muffler.frequency)
    const branch = pipe
      .connect(filter(ctx, 'peaking', left ? 93 : 107, 1.17, 4.28))
      .connect(filter(ctx, 'peaking', left ? 213 : 249, 1.54, 3.64))
      .connect(filter(ctx, 'peaking', left ? 514 : 564, 1.68, 2.21))
      .connect(filter(ctx, 'peaking', left ? 910 : 1053, 1.46, 1.27))
    const outlet = branch.connect(muffler)
    outlet.connect(pan(ctx, left ? -0.34 : 0.34)).connect(combustion)
    const bounce = ctx.createDelay(0.011)
    bounce.delayTime.value = left ? 0.00524 : 0.00572
    outlet
      .connect(bounce)
      .connect(filter(ctx, 'lowpass', 740, 0.2))
      .connect(scale(ctx, -0.184))
      .connect(pan(ctx, left ? 0.19 : -0.19))
      .connect(combustion)
    branch
      .connect(filter(ctx, 'highpass', 551, 0.28))
      .connect(filter(ctx, 'peaking', 1254, 1.03, 2.84))
      .connect(filter(ctx, 'lowpass', 3645, 0.52))
      .connect(pan(ctx, left ? -0.22 : 0.22))
      .connect(rasp)
  }
  rasp.connect(combustion)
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
      [2, 0.15, 0.43],
      [3, 0.26, 1.22],
      [4, 0.83, -0.42],
      [5, 0.38, -0.28],
      [8, 1, 0.86],
      [12, 0.46, 1.09],
      [16, 0.86, -1.23],
      [20, 0.36, -0.7],
      [24, 0.54, 0.97],
      [32, 0.31, 1.16],
      [40, 0.26, -1.07],
      [48, 0.14, 0.66],
      [56, 0.095, 1.13],
      [64, 0.11, -0.71],
    ]),
  )
  const airbox = pan(ctx, 0.165)
  const chamber = filter(ctx, 'peaking', 438, 1.35, 3.06)
  const intake = scale(ctx, 0)
  throat
    .connect(chamber)
    .connect(filter(ctx, 'peaking', 986, 2.07, 2.51))
    .connect(filter(ctx, 'lowpass', 2930, 0.15))
    .connect(intake)
    .connect(airbox)
  const resonance = filter(ctx, 'bandpass', 483, 1.07)
  const hiss = scale(ctx, 0.43)
  throat.connect(scale(ctx, 0.49)).connect(hiss.gain)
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

// The belt drives the rotors directly. The bypass changes their loudness on
// lift-off, but their pitch always tracks the same crank signal as the V8.
function createSupercharger(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const pulleyRatio = 2.16
  const rotor = voice(
    harmonicWave(ctx, [
      [1, 0.068, -0.43],
      [2, 0.104, 1.23],
      [3, 0.67, 0.91],
      [4, 0.084, -0.64],
      [5, 0.055, 0.71],
      [6, 1, 0.15],
      [9, 0.37, 0.68],
      [12, 0.186, -1.33],
      [18, 0.083, 0.72],
    ]),
    2 * pulleyRatio,
  )
  const whine = scale(ctx, 0)
  rotor
    .connect(filter(ctx, 'highpass', 343, 0.12))
    .connect(filter(ctx, 'peaking', 1490, 1.3, 2.38))
    .connect(filter(ctx, 'lowpass', 3855, 0.16))
    .connect(whine)
    .connect(pan(ctx, -0.13))
    .connect(bus)
  const bearing = filter(ctx, 'bandpass', 856, 3.43)
  const flow = scale(ctx, 0)
  const air = scale(ctx, 0.69)
  rotor.connect(scale(ctx, 0.51)).connect(air.gain)
  noise.connect(air).connect(bearing).connect(flow).connect(pan(ctx, 0.214)).connect(bus)
  return { whine: whine.gain, rush: bearing.frequency, flow: flow.gain }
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
    .connect(filter(ctx, 'bandpass', 2869, 1.63))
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
  function voice(wave: PeriodicWave, ratio = 1) {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(wave)
    osc.frequency.value = 0
    shaft.connect(scale(ctx, ratio)).connect(osc.frequency)
    jitter.connect(osc.detune)
    oscillators.push(osc)
    return osc
  }
  const { cutoff, rasp } = createExhaust(ctx, voice, noise, block)
  const intake = createIntake(ctx, voice, noise, block)
  const timing = createValvetrain(ctx, voice, noise, bus)
  const blower = createSupercharger(ctx, voice, noise, bus)
  const start = ctx.currentTime + 0.005
  for (const osc of [shaft, cutoff, ...oscillators]) osc.start(start)
  return {
    hz: shaft.offset,
    cutoff: cutoff.offset,
    drift: jitter.gain,
    wobble: flutter.gain,
    ...intake,
    timing,
    blower,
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
      [0, 0.227, 401],
      [0.004, 0.232, 508],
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
  comp.threshold.value = -13.2
  comp.knee.value = 9
  comp.ratio.value = 4.86
  comp.attack.value = 0.002
  comp.release.value = 0.11
  const tone = bus.connect(filter(ctx, 'highpass', 30, 0))
  // Leave room in the mix for a simultaneous horn press.
  tone.connect(comp).connect(scale(ctx, 0.708)).connect(ctx.destination)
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
  return (rise: boolean, at: RPMCurve, boost: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.22)
    const start = ctx.currentTime
    const onset = start + 0.012
    const load = speed(at(0))

    // Schedule the full gesture on the audio thread, independent of GPU speed.
    // The separate audio-rate limiter takes over when the sweep reaches redline.
    const envelope = Array.from({ length: 171 }, (_, i) => {
      const t = i * 0.012
      const x = rise && t >= duration ? 1 : speed(at(t))
      return { x, t, p: clamp(boost(t) / 12) }
    })
    const schedule = (param: AudioParam, get: (x: number, t: number, p: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      let previous = initial
      for (let i = 0; i < envelope.length; i++) {
        const { x, t, p } = envelope[i]
        const value = get(x, t, p)
        const next = envelope[i + 1]
        if (previous === value && (!next || get(next.x, next.t, next.p) === value)) continue
        param.linearRampToValueAtTime(value, onset + t)
        previous = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x, _, p) => (rise ? 617 + 1892 * x + 695 * p : 335 + 1238 * x))
    schedule(engine.rasp, (x, _, p) => (rise ? 0.053 + 0.134 * x + 0.139 * p : 0.061 * x))
    schedule(engine.drift, (x) => 781 - 495 * smooth(0.062, 0.74, x))
    schedule(engine.wobble, (x) => 6.14 - 3.5 * smooth(0.09, 0.81, x))
    schedule(engine.chamber, (x) => 419 + 267 * x)
    schedule(engine.intake, (x, _, p) => (rise ? 0.254 + 0.25 * x + 0.214 * p : 0.081 + 0.118 * x))
    schedule(engine.resonance, (x, _, p) => 463 + 379 * x + 491 * p)
    schedule(engine.airflow, (x, t, p) =>
      rise ? 0.226 + 0.42 * x + 0.28 * p + 0.31 * Math.exp(-13 * t) : 0.088 + 0.131 * x,
    )
    schedule(engine.timing, (x) => 0.194 + (rise ? 0.12 : 0.091) * x)
    const blower = engine.blower
    schedule(blower.whine, (x, _, p) => 0.004 + 0.013 * x + p * (0.058 + 0.059 * x))
    schedule(blower.rush, (x) => 447 + 1669 * x)
    schedule(blower.flow, (x, _, p) => 0.012 + 0.05 * x + 0.245 * p)
    schedule(
      bus.gain,
      (x, t) =>
        (0.315 + 0.327 * x + 0.049 * Math.exp(-(((x - 0.49) / 0.273) ** 2))) *
        (rise ? 1 : 0.605 * (1 - smooth(1.11, 1.99, t))),
    )
    // Soft irregular crackles in the pipes after a high-load throttle lift.
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pulse = (start: number) =>
        Math.exp(-Math.max(0, t - start) * 38) * smooth(start - 0.011, start, t)
      return (
        smooth(0.27, 0.92, load) *
        (1.93 * pulse(0.096) + 1.26 * pulse(0.168) + 0.96 * pulse(0.312) + 0.46 * pulse(0.504))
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
  let rpmAt: RPMCurve = () => IDLE
  let pressureAt: RPMCurve = () => -9
  const label = button.querySelector('span')!
  const elapsed = () => Math.max(0, performance.now() - start) / 1000
  function transition(rise: boolean) {
    const t0 = elapsed()
    const from = rpmAt(t0)
    const pressure = pressureAt(t0)
    const duration = Math.max(0.045, FULL_SWEEP * (1 - speed(from)))
    rpmAt = rise ? riseFrom(from, duration) : (t) => IDLE + (from - IDLE) * decay(t)
    pressureAt = rise
      ? (t) => mix(pressure, 1.3 + 10.7 * smooth(0, 0.892, speed(rpmAt(t))), smooth(0, 0.122, t))
      : (t) => mix(pressure, -9, smooth(0, 0.164, t))
    start = performance.now()
    changing = true
    cycle++
    button.setAttribute('aria-pressed', String(rise))
    try {
      if (!audio && rise && typeof AudioContext !== 'undefined') audio = synth()
      audio?.(rise, rpmAt, pressureAt, duration)
    } catch {
      /* The gauge also works in browsers with audio disabled. */
    }
    redraw()
  }
  // Mouse, keyboard and touch can overlap. Stop only when the last
  // input is released. Ignore the synthetic click after a pointer tap.
  const inputs = new Set<string | number>()
  function press(input: string | number) {
    if (inputs.has(input)) return
    inputs.add(input)
    if (inputs.size !== 1) return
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
    const wait = immediate ? 0 : MIN_BLIP - (performance.now() - start)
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
    const rpm = rpmAt(t)
    if (!inputs.size && rpm <= IDLE && button.getAttribute('aria-pressed') === 'false')
      changing = false
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm, pressureAt(t))
    return changing
  }
}
