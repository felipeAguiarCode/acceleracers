import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 8200
const FULL_SWEEP = 1.49
const MIN_BLIP = 422
const CUT_HZ = 8.7
const CUT_DROP = 195
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
// Demonstration curves for the variable-volume plenum and high-lift cam.
// A short crossfade around each switchover avoids digital zipper noise.
const plenum = (x: number) => smooth(4680, 4920, mix(IDLE, LIMIT, x))
const highLift = (x: number) => smooth(5710, 5890, mix(IDLE, LIMIT, x))
const decay = (t: number) => Math.exp(-t * (1.77 + 0.79 * t)) * (1 - smooth(1.26, 1.717, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.84 + u * (0.71 - 0.55 * u)))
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
  let seed = 3179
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

// The common shaft oscillator follows a full 720° cycle. A C32B
// alternates between two banks of three cylinders every 120 crank
// degrees. Its six pulses per cycle put the firing tone at rpm / 20.
function manifoldWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(127),
    imag = new Float32Array(real.length)
  const pressure = [1.047, 0.971, 1.026, 0.956, 0.948, 1.033]
  const runner = [0.009, 0.012, -0.011, -0.007, 0.003, -0.014]
  for (let n = 1; n < real.length; n++) {
    const response = (1 + 0.36 * Math.exp(-(((n - 6) / 4.9) ** 2))) / (1 + (n / 14.1) ** 1.94)
    for (let i = bank; i < pressure.length; i += 2) {
      const start = n * ((PI * i) / 3 + runner[i])
      const bounce = start + n * (0.121 + 0.021 * bank + 0.004 * i)
      const w = pressure[i] * response
      real[n] += w * (Math.cos(start) - 0.38 * Math.cos(bounce))
      imag[n] += w * (Math.sin(start) - 0.38 * Math.sin(bounce))
    }
  }
  // Preserve some of the individual bank note when folded down to mono.
  imag[2] += 0.46
  imag[3] += 1.18
  real[6] += 2.15
  imag[6] += 1.32
  imag[9] -= 0.43
  real[12] += 1.36
  imag[18] -= 0.66
  real[24] -= 0.44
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
  cutoff.offset.value = 620
  const pipe = scale(ctx, 1)
  for (const bank of [0, 1]) {
    const pulses = voice(manifoldWave(ctx, bank))
    const path = ctx.createDelay(0.01)
    path.delayTime.value = bank ? 0.00182 : 0.00168
    const line = pulses
      .connect(path)
      .connect(filter(ctx, 'peaking', bank ? 222 : 186, 1.62, 2.9))
      .connect(filter(ctx, 'peaking', bank ? 748 : 657, 2.32, 2.64))
    line.connect(pan(ctx, bank ? 0.27 : -0.27)).connect(pipe)
    const flow = scale(ctx, 0.153)
    pulses.connect(scale(ctx, 0.99)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', bank ? 436 : 366, 0.92))
      .connect(pan(ctx, bank ? 0.356 : -0.397))
      .connect(pipe)
  }
  const silencer = filter(ctx, 'lowpass', 0, 0.194)
  cutoff.connect(silencer.frequency)
  const outlet = pipe
    .connect(filter(ctx, 'peaking', 118, 1.5, 2.83))
    .connect(filter(ctx, 'peaking', 327, 1.45, 2.45))
    .connect(filter(ctx, 'peaking', 1140, 2.24, 2.32))
    .connect(silencer)
  outlet.connect(combustion)
  const echo = ctx.createDelay(0.011)
  echo.delayTime.value = 0.00423
  outlet
    .connect(echo)
    .connect(filter(ctx, 'lowpass', 831, 0.34))
    .connect(scale(ctx, -0.165))
    .connect(combustion)
  const rasp = scale(ctx, 0)
  pipe
    .connect(filter(ctx, 'highpass', 712, 0.26))
    .connect(filter(ctx, 'lowpass', 3830, 0.19))
    .connect(rasp)
    .connect(combustion)
  return { cutoff, rasp: rasp.gain }
}

// The naturally aspirated induction sound has two layers. The lower,
// rounder intake note is present throughout the sweep. A higher set of
// harmonics becomes prominent when the long-duration cam lobes engage.
function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const throat = voice(
    harmonicWave(ctx, [
      [3, 0.41, 0.94],
      [6, 0.89, 0.43],
      [9, 0.29, -0.12],
      [12, 0.83, 0.84],
      [15, 0.16, -0.96],
      [18, 0.59, 1.33],
      [24, 0.26, -1.4],
      [30, 0.27, -0.7],
      [36, 0.21, 0.91],
      [42, 0.18, 1.14],
      [48, 0.09, -1.17],
    ]),
  )
  const cam = voice(
    harmonicWave(ctx, [
      [6, 0.24, 0.71],
      [9, 0.19, -0.07],
      [12, 0.76, 0.57],
      [18, 0.81, 1.13],
      [21, 0.19, -0.52],
      [24, 0.92, -1.54],
      [30, 0.68, -0.59],
      [36, 0.48, 0.89],
      [42, 0.56, 1.3],
      [48, 0.39, -1.16],
      [54, 0.25, 0.72],
      [60, 0.28, 2.04],
      [66, 0.13, 1.12],
      [72, 0.14, -1.64],
      [84, 0.08, 0.53],
    ]),
  )
  const box = pan(ctx, 0.125)
  const chamber = filter(ctx, 'peaking', 538, 1.91, 3.81)
  const intake = scale(ctx, 0)
  throat
    .connect(chamber)
    .connect(filter(ctx, 'peaking', 1110, 2.16, 2.58))
    .connect(filter(ctx, 'lowpass', 2820, 0.14))
    .connect(intake)
    .connect(box)
  const highCam = scale(ctx, 0)
  cam
    .connect(filter(ctx, 'highpass', 667, 0.25))
    .connect(filter(ctx, 'peaking', 1542, 1.64, 3.02))
    .connect(filter(ctx, 'peaking', 2379, 2.18, 2.32))
    .connect(filter(ctx, 'lowpass', 4260, 0.18))
    .connect(highCam)
    .connect(box)
  const resonance = filter(ctx, 'bandpass', 649, 1.09)
  const hiss = scale(ctx, 0.392)
  throat.connect(scale(ctx, 0.31)).connect(hiss.gain)
  cam.connect(scale(ctx, 0.146)).connect(hiss.gain)
  const airflow = scale(ctx, 0)
  noise.connect(hiss).connect(resonance).connect(airflow).connect(box)
  hiss
    .connect(filter(ctx, 'bandpass', 4131, 1.42))
    .connect(scale(ctx, 0.302))
    .connect(airflow)
  box.connect(bus)
  return {
    chamber: chamber.frequency,
    highCam: highCam.gain,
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
      [1, 0.082, 0.13],
      [2, 0.43, -0.62],
      [3, 0.209, 0.5],
      [4, 0.183, 1.2],
      [5, 0.103, 0.66],
      [6, 0.52, 0.12],
      [9, 0.194, -1.38],
      [12, 0.257, 0.84],
      [18, 0.113, -1.44],
      [21, 0.102, 1.88],
      [24, 0.118, 0.82],
      [30, 0.043, 0.32],
      [36, 0.056, 0.178],
      [48, 0.054, 0.8],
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
      [0, 0.222, 402],
      [0.006, 0.229, 501],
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
  comp.threshold.value = -12
  comp.knee.value = 9
  comp.ratio.value = 4.2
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
    .connect(filter(ctx, 'bandpass', 1155, 1.2))
    .connect(scale(ctx, 0.22))
    .connect(overrun)
  overrun.connect(bus)
  return (rise: boolean, at: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.23)
    const start = ctx.currentTime
    const onset = start + 0.012
    const load = speed(at(0))
    // Schedule complete envelopes instead of deriving pitch from render
    // frames. A new gesture starts on the active envelope's current value.
    const envelope = Array.from({ length: 170 }, (_, i) => {
      const t = i * 0.012
      const x = rise && t >= duration ? 1 : speed(at(t))
      return { x, t }
    })
    const schedule = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      // End constant tails early. The limiter continues on its own clock.
      let previous = initial
      for (let i = 0; i < envelope.length; i++) {
        const { t, x } = envelope[i]
        const value = get(x, t)
        const next = envelope[i + 1]
        if (previous === value && (!next || get(next.x, next.t) === value)) continue
        param.linearRampToValueAtTime(value, onset + t)
        previous = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)

    schedule(engine.cutoff, (x) =>
      rise ? 718 + 2190 * x + 382 * plenum(x) + 914 * highLift(x) : 431 + 1548 * x,
    )
    schedule(engine.rasp, (x) =>
      rise ? 0.061 + 0.179 * smooth(0.27, 0.86, x) + 0.18 * highLift(x) : 0.045 * x,
    )
    schedule(engine.drift, (x) => 638 - 351 * smooth(0.04, 0.691, x))
    schedule(engine.wobble, (x) => 4.83 - 1.98 * smooth(0.08, 0.89, x))
    schedule(engine.chamber, (x) => 534 + 296 * plenum(x))
    schedule(engine.intake, (x) =>
      rise ? 0.168 + 0.26 * smooth(0.05, 0.62, x) + 0.135 * plenum(x) : 0.036 + 0.082 * x,
    )
    schedule(engine.highCam, (x, t) =>
      rise ? (0.432 + 0.093 * x) * highLift(x) : 0.27 * highLift(load) * Math.exp(-t * 24),
    )
    schedule(engine.resonance, (x) => 642 + 389 * x + 346 * plenum(x) + 453 * highLift(x))
    schedule(engine.airflow, (x, t) =>
      rise
        ? 0.19 + 0.45 * x + 0.37 * highLift(x) + 0.19 * Math.exp(-t * 10)
        : 0.072 + 0.082 * x + 0.75 * load * Math.exp(-t * 13),
    )
    schedule(engine.timing, (x) => 0.154 + (rise ? 0.115 * x + 0.064 * highLift(x) : 0.087 * x))
    schedule(
      bus.gain,
      (x, t) =>
        (0.35 + 0.093 * x + 0.038 * Math.exp(-(((x - 0.535) / 0.22) ** 2))) *
        (rise ? 1 : 0.698 * (1 - smooth(1.08, 1.99, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pulse = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        smooth(0.36, 0.91, load) *
        (1.14 * pulse(0.083, 0.022) + 0.81 * pulse(0.152, 0.027) + 0.43 * pulse(0.252, 0.036))
      )
    })
  }
}

export function createThrottle(
  button: HTMLElement,
  update: (rpm: number) => void,
  redraw: () => void,
) {
  let audio: ReturnType<typeof synth> | undefined
  let start = 0,
    changing = false,
    timer = 0,
    cycle = 0
  let rpmAt = (_t: number) => IDLE
  const label = button.querySelector('span')!
  const current = () => rpmAt(Math.max(0, performance.now() - start) / 1000)
  function transition(rise: boolean) {
    const from = current()
    const duration = Math.max(0.045, FULL_SWEEP * (1 - speed(from)))
    rpmAt = rise ? riseFrom(from, duration) : (t) => IDLE + (from - IDLE) * decay(t)
    start = performance.now()
    changing = true
    cycle++
    button.setAttribute('aria-pressed', String(rise))
    try {
      if (!audio && rise && typeof AudioContext !== 'undefined') audio = synth()
      audio?.(rise, rpmAt, duration)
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
    const rpm = current()
    if (!inputs.size && rpm <= IDLE && button.getAttribute('aria-pressed') === 'false')
      changing = false
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm)
    return changing
  }
}
