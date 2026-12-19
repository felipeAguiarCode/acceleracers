import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 9000
const VTEC = 6000
const MIN_BLIP = 395
const CUT_HZ = 8.19
const CUT_DROP = 181
const STEP = 0.01
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

// F20C. At full throttle the cam followers engage the high-lift profile
// around 6000 rpm. The model crossfades two airbox spectra over about 32 ms.
// Both sport liveries keep the original redline and have less silencing.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

const decay = (t: number) => Math.exp(-t * (1.57 + 0.63 * t)) * (1 - smooth(1.39, 1.92, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (1.038 + u * (0.087 - 0.125 * u)))
  }
}

const IDLE_PRESSURE = 1.55
// Oil pressure is retained in the callback for shared instrument implementations.
function createSweep(rise: boolean, from: number, initialOil: number) {
  const race = racing
  const duration = Math.max(0.04, (race ? 1.32 : 1.555) * (1 - speed(from)))
  const rpmAt = rise ? riseFrom(from, duration) : (t: number) => IDLE + (from - IDLE) * decay(t)
  let oil = initialOil
  const envelope = Array.from({ length: 221 }, (_, i) => {
    const t = i * STEP
    const x = rise && t >= duration ? 1 : speed(rpmAt(t))
    const lift = rise ? smooth(VTEC - 80, VTEC + 96, mix(IDLE, LIMIT, x)) : 0
    const target = mix(IDLE_PRESSURE, 5.03, 1 - (1 - smooth(0, 0.746, x)) ** 1.8)
    if (i) oil += (target - oil) * (1 - Math.exp(-STEP / (rise ? 0.101 : 0.149)))
    return { t, x, lift, oil }
  })
  function oilAt(t: number) {
    if (!rise && t >= 1.92) return IDLE_PRESSURE
    const i = clamp(t / STEP, 0, envelope.length - 1)
    return mix(envelope[Math.floor(i)].oil, envelope[Math.ceil(i)].oil, i - Math.floor(i))
  }
  return { rise, race, duration, rpmAt, envelope, oilAt }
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
  let seed = 2002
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

// One cycle is 720 crank degrees. Four nearly even impulses reach the
// exhaust collector, one every 180 degrees. Small runner differences and
// the reflection from the muffler give some body at low engine speed.
function manifoldWave(ctx: AudioContext) {
  const real = new Float32Array(129)
  const imag = new Float32Array(real.length)
  const firing = [1, 3, 4, 2]
  const pressure = [1.026, 0.986, 1.012, 0.975]
  const runner = [0.006, -0.008, -0.005, 0.012]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 16.3) ** 1.737)
    for (const [i, cylinder] of firing.entries()) {
      const theta = n * ((i * PI) / 2 + runner[cylinder - 1])
      const echo = theta + n * 0.164
      const weight = pressure[cylinder - 1] * band
      real[n] += weight * (Math.cos(theta) - 0.324 * Math.cos(echo))
      imag[n] += weight * (Math.sin(theta) - 0.324 * Math.sin(echo))
    }
  }
  real[2] += 0.294
  real[4] += 3.71
  imag[4] += 1.185
  imag[8] += 0.896
  real[12] += 0.845
  imag[16] -= 0.316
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
  cutoff.offset.value = 725
  const pulses = voice(manifoldWave(ctx))
  const pipe = scale(ctx, 1.17)
  const hiss = scale(ctx, 0.093)
  pulses.connect(pipe)
  pulses.connect(scale(ctx, 0.471)).connect(hiss.gain)
  noise
    .connect(hiss)
    .connect(filter(ctx, 'bandpass', 612, 1.73))
    .connect(pipe)

  // Both rear silencers share the collector. Slightly different reflections
  // and outlet resonance keep the two channels spatially distinct.
  const collector = pipe
    .connect(filter(ctx, 'peaking', 143, 1.62, 4.55))
    .connect(filter(ctx, 'peaking', 256, 1.39, 3.58))
    .connect(filter(ctx, 'peaking', 483, 1.63, 1.79))
  for (const side of [-1, 1]) {
    const silencer = filter(ctx, 'lowpass', 0, 0.517)
    cutoff.connect(silencer.frequency)
    const outlet = collector
      .connect(filter(ctx, 'peaking', 794 + 21 * side, 1.87, 1.97))
      .connect(silencer)
      .connect(scale(ctx, 0.599))
    outlet.connect(pan(ctx, side * 0.395)).connect(combustion)
    const bounce = ctx.createDelay(0.011)
    bounce.delayTime.value = 0.00577 + side * 0.000294
    outlet
      .connect(bounce)
      .connect(filter(ctx, 'lowpass', 1548, 0.355))
      .connect(scale(ctx, -0.152))
      .connect(pan(ctx, -side * 0.29))
      .connect(combustion)
  }
  const rasp = scale(ctx, 0)
  pipe
    .connect(filter(ctx, 'highpass', 570, 0.569))
    .connect(filter(ctx, 'peaking', 1618, 1.89, 2.93))
    .connect(filter(ctx, 'lowpass', 4120, 0.44))
    .connect(pan(ctx, 0.139))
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
  // The two cam profiles run from the same cycle oscillator frequency so
  // the firing pulses stay aligned as the secondary lobes take over.
  const throat = voice(
    harmonicWave(ctx, [
      [2, 0.099, -0.32],
      [4, 0.878, 0.223],
      [6, 0.042, 1.23],
      [8, 0.586, 0.402],
      [10, 0.059, -0.74],
      [12, 0.471, -0.309],
      [16, 0.361, 0.933],
      [20, 0.221, 0.364],
      [24, 0.195, -0.191],
      [28, 0.101, 0.406],
      [32, 0.079, 0.189],
      [36, 0.067, -1.38],
      [40, 0.042, 1.12],
    ]),
  )
  const highCam = voice(
    harmonicWave(ctx, [
      [2, 0.072, 0.54],
      [4, 0.561, 0.226],
      [8, 0.966, 0.449],
      [10, 0.096, -0.91],
      [12, 1.0, -0.298],
      [14, 0.059, 0.132],
      [16, 0.936, 0.905],
      [20, 0.871, 0.321],
      [24, 0.683, -0.154],
      [28, 0.497, 0.471],
      [32, 0.432, 0.1],
      [36, 0.452, -1.017],
      [40, 0.34, 1.165],
      [44, 0.308, -0.877],
      [48, 0.263, 0.702],
      [52, 0.166, 1.133],
      [56, 0.158, -0.743],
      [60, 0.116, 0.48],
      [64, 0.094, -0.994],
    ]),
  )
  const airbox = pan(ctx, -0.165)
  const camGain = scale(ctx, 0)
  const plenum = filter(ctx, 'peaking', 900, 1.683, 4.85)
  highCam
    .connect(plenum)
    .connect(filter(ctx, 'peaking', 1839, 1.91, 3.16))
    .connect(filter(ctx, 'highpass', 329, 0.694))
    .connect(filter(ctx, 'lowpass', 5514, 0.594))
    .connect(camGain)
    .connect(airbox)
  const chamber = filter(ctx, 'peaking', 477, 2.11, 3.11)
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
    highCam: camGain.gain,
    plenum: plenum.frequency,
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
      [3, 0.052, 0.76],
      [4, 0.78, 0.91],
      [6, 0.103, -0.39],
      [8, 0.431, 0.63],
      [12, 0.246, -1.17],
      [14, 0.103, 0.59],
      [16, 0.201, 0.47],
      [20, 0.094, 1.22],
      [24, 0.158, 0.81],
      [32, 0.117, 0.53],
      [40, 0.059, 0.48],
      [48, 0.079, 0.97],
      [54, 0.055, 0.537],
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
      [0, 0.215, 401],
      [0.006, 0.222, 495],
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
    const { x: load } = envelope[0]
    // Schedule ramps once, on the audio thread, independent of the 3D frame rate.
    const schedule = (param: AudioParam, get: (x: number, t: number, lift: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      let previous = initial
      for (let i = 0; i < envelope.length; i++) {
        const { x, t, lift } = envelope[i]
        const value = get(x, t, lift)
        const next = envelope[i + 1]
        if (previous === value && (!next || get(next.x, next.t, next.lift) === value)) continue
        param.linearRampToValueAtTime(value, onset + t)
        previous = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x, _, lift) =>
      rise ? 599 + 851 * x + 926 * lift + (race ? 659 : 0) : 384 + 967 * x,
    )
    schedule(engine.rasp, (x, _, lift) =>
      rise ? 0.055 + 0.076 * x + (race ? 0.259 : 0.153) * lift : 0.069 * x,
    )
    schedule(engine.drift, (x) => 434 - 293 * smooth(0.047, 0.754, x))
    schedule(engine.wobble, (x) => 3.94 - 2.54 * smooth(0.061, 0.78, x))
    schedule(engine.chamber, (x) => 338 + 137 * x)
    schedule(engine.intake, (x, _, lift) =>
      rise ? (0.193 + 0.221 * x) * (1 - 0.67 * lift) : 0.065 + 0.076 * x,
    )
    schedule(engine.plenum, (x) => 794 + 447 * x)
    schedule(
      engine.highCam,
      (x, _, lift) => lift * (0.714 + 0.238 * smooth(0.64, 0.881, x) + (race ? 0.228 : 0)),
    )
    schedule(engine.resonance, (x, _, lift) => 653 + 438 * x + 581 * lift)
    schedule(engine.airflow, (x, t, lift) =>
      rise ? 0.181 + 0.283 * x + 0.194 * lift + 0.247 * Math.exp(-17 * t) : 0.092 + 0.11 * x,
    )
    schedule(engine.timing, (x, _, lift) => 0.122 + (rise ? 0.124 : 0.077) * x + 0.033 * lift)
    schedule(
      bus.gain,
      (x, t, lift) =>
        (0.367 + 0.087 * x + 0.024 * lift + 0.047 * Math.exp(-(((x - 0.483) / 0.217) ** 2))) *
        (rise ? 1 : 0.712 * (1 - smooth(1.15, 2.079, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 51) * smooth(at - 0.011, at, t)
      return (
        smooth(0.41, 0.89, load) *
        (race ? 2.42 * pop(0.133) + 1.59 * pop(0.214) + 0.773 * pop(0.292) : 0.488 * pop(0.154))
      )
    })
  }
}

export function createThrottle(
  button: HTMLElement,
  update: (rpm: number, oilBar: number) => void,
  redraw: () => void,
) {
  let audio: ReturnType<typeof synth> | undefined
  let start = 0,
    changing = false,
    timer = 0,
    cycle = 0
  let sweep = createSweep(false, IDLE, IDLE_PRESSURE)
  const label = button.querySelector('span')!
  const elapsed = () => Math.max(0, performance.now() - start) / 1000
  function transition(rise: boolean) {
    const t = elapsed()
    sweep = createSweep(rise, sweep.rpmAt(t), sweep.oilAt(t))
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
    button.toggleAttribute('data-vtec', sweep.rise && rpm >= VTEC)
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm, sweep.oilAt(t))
    return changing
  }
}
