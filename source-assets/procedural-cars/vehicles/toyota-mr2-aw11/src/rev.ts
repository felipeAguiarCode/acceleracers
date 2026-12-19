import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 7500
const FULL_SWEEP = 1.313
const MIN_BLIP = 357
const CUT_HZ = 7.84
const CUT_DROP = 176
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.68 + 0.57 * t)) * (1 - smooth(1.21, 1.774, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.882 + u * (0.768 - 0.65 * u)))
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
  let seed = 1587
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

// The oscillator clock advances once per four-stroke cycle. Four impulses
// in firing order 1-3-4-2 give the exhaust its principal order of rpm / 30.
// Alternate pulses travel down different branches of the 4-2-1 collector.
function manifoldWave(ctx: AudioContext, pair: number) {
  const real = new Float32Array(113),
    imag = new Float32Array(real.length)
  const pressure = [1.083, 0.903, 0.938, 1.049]
  const runner = [0.007, 0.028, -0.013, -0.015]
  for (let n = 1; n < real.length; n++) {
    const response = (1 + 0.581 * Math.exp(-(((n - 4) / 4.5) ** 2))) / (1 + (n / 13.71) ** 1.89)
    for (const i of [pair, pair + 2]) {
      const start = n * ((PI * i) / 2 + runner[i])
      const bounce = start + n * (0.192 + 0.018 * pair)
      const w = pressure[i] * response
      real[n] += w * (Math.cos(start) - 0.34 * Math.cos(bounce))
      imag[n] += w * (Math.sin(start) - 0.34 * Math.sin(bounce))
    }
  }
  // Emphasise the first few harmonics for small speakers.
  imag[2] += 0.832
  imag[4] += 2.43
  real[4] += 0.465
  real[8] += 0.579
  imag[12] -= 0.632
  imag[16] += 0.274
  real[20] -= 0.291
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
  const pipe = scale(ctx, 1)
  for (const pair of [0, 1]) {
    const pulses = voice(manifoldWave(ctx, pair))
    const path = ctx.createDelay(0.01)
    path.delayTime.value = pair ? 0.00169 : 0.00143
    const line = pulses
      .connect(path)
      .connect(filter(ctx, 'peaking', pair ? 241 : 219, 1.62, 2.9))
      .connect(filter(ctx, 'peaking', pair ? 619 : 535, 2.32, 2.64))
    line.connect(pan(ctx, pair ? 0.215 : -0.215)).connect(pipe)
    const flow = scale(ctx, 0.163)
    pulses.connect(scale(ctx, 0.99)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', pair ? 436 : 366, 0.92))
      .connect(pan(ctx, pair ? 0.356 : -0.397))
      .connect(pipe)
  }
  const silencer = filter(ctx, 'lowpass', 0, 0.194)
  cutoff.connect(silencer.frequency)
  const outlet = pipe
    .connect(filter(ctx, 'peaking', 133, 1.23, 2.52))
    .connect(filter(ctx, 'peaking', 353, 1.58, 2.45))
    .connect(filter(ctx, 'peaking', 1043, 2.19, 2.77))
    .connect(silencer)
  outlet.connect(combustion)
  const echo = ctx.createDelay(0.011)
  echo.delayTime.value = 0.00518
  outlet
    .connect(echo)
    .connect(filter(ctx, 'lowpass', 831, 0.34))
    .connect(scale(ctx, -0.184))
    .connect(combustion)
  const rasp = scale(ctx, 0)
  pipe
    .connect(filter(ctx, 'highpass', 712, 0.26))
    .connect(filter(ctx, 'lowpass', 3830, 0.19))
    .connect(rasp)
    .connect(combustion)
  return { cutoff, rasp: rasp.gain }
}

// The Roots blower follows the crank through the belt. Its two rotors
// each move two pockets per revolution. The outlet, gear and bearing
// tones all track one rotor frequency, separate from exhaust pulses.
function createBlower(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const rotorRatio = 1.154
  const rotor = voice(
    harmonicWave(ctx, [
      [1, 0.096, -0.35],
      [2, 0.185, 0.75],
      [3, 0.076, 0.23],
      [4, 0.892, 0.47],
      [5, 0.082, -0.67],
      [6, 0.118, -1.26],
      [7, 0.035, 0.262],
      [8, 0.735, -0.621],
      [9, 0.146, 1.563],
      [12, 0.341, 0.96],
      [16, 0.187, -1.15],
      [20, 0.058, 2.28],
      [23, 0.072, 0.35],
      [24, 0.138, 0.44],
      [25, 0.063, 0.95],
      [32, 0.082, 0.741],
    ]),
    2 * rotorRatio,
  )
  const whine = scale(ctx, 0)
  const drive = scale(ctx, 0.984)
  rotor
    .connect(filter(ctx, 'highpass', 164, 0.3))
    .connect(filter(ctx, 'peaking', 895, 1.53, 3.27))
    .connect(filter(ctx, 'peaking', 1681, 2.09, 1.46))
    .connect(filter(ctx, 'lowpass', 3687, 0.19))
    .connect(drive)
    .connect(whine)
    .connect(pan(ctx, 0.168))
    .connect(bus)
  const rattle = noise.connect(filter(ctx, 'lowpass', 72, 0.16))
  rattle.connect(scale(ctx, 3.86)).connect(drive.gain)
  // A little belt flutter broadens the gear lines without losing the
  // relationship between the blower and combustion frequencies.
  rattle.connect(scale(ctx, 213)).connect(rotor.detune)
  const inlet = voice(
    harmonicWave(ctx, [
      [2, 0.186, 0.88],
      [4, 0.739, 0.38],
      [6, 0.205, 0.42],
      [8, 0.628, -0.722],
      [12, 0.823, 0.915],
      [16, 0.521, -0.48],
      [20, 0.397, -1.58],
      [24, 0.611, 1.31],
      [28, 0.312, -2.39],
      [32, 0.178, 0.46],
      [36, 0.277, -2.512],
      [40, 0.171, 0.18],
      [44, 0.128, -0.58],
      [48, 0.134, 1.74],
      [52, 0.114, 0.192],
      [56, 0.096, 1.42],
      [64, 0.07, -1.71],
      [72, 0.057, 0.966],
    ]),
  )
  inlet.connect(scale(ctx, 0.318)).connect(drive.gain)
  const box = pan(ctx, 0.13)
  const resonance = filter(ctx, 'bandpass', 730, 1.12)
  const intake = scale(ctx, 0)
  inlet
    .connect(filter(ctx, 'peaking', 564, 1.65, 2.73))
    .connect(filter(ctx, 'peaking', 1109, 2.11, 3.67))
    .connect(filter(ctx, 'peaking', 2228, 1.74, 2.6))
    .connect(filter(ctx, 'lowpass', 4165, 0.15))
    .connect(intake)
    .connect(box)
  const hiss = scale(ctx, 0.415)
  rotor.connect(scale(ctx, 0.268)).connect(hiss.gain)
  const airflow = scale(ctx, 0)
  noise.connect(hiss).connect(resonance).connect(airflow).connect(box)
  hiss
    .connect(filter(ctx, 'bandpass', 4468, 1.58))
    .connect(scale(ctx, 0.383))
    .connect(airflow)
  box.connect(bus)
  return {
    whine: whine.gain,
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
      [4, 0.529, 1.2],
      [5, 0.103, 0.66],
      [6, 0.279, 0.12],
      [8, 0.211, -1.38],
      [12, 0.157, 0.84],
      [16, 0.084, -1.44],
      [20, 0.15, 1.88],
      [24, 0.118, 0.82],
      [28, 0.033, 0.32],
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
  const blower = createBlower(ctx, voice, noise, bus)
  const timing = createValvetrain(ctx, voice, noise, bus)
  const start = ctx.currentTime + 0.005
  for (const osc of [shaft, cutoff, ...oscillators]) osc.start(start)
  return {
    hz: shaft.offset,
    cutoff: cutoff.offset,
    drift: jitter.gain,
    wobble: flutter.gain,
    ...blower,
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
      [0, 0.217, 404],
      [0.006, 0.225, 497],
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
      rise ? 678 + 2962 * x + 372 * smooth(0.246, 0.76, x) : 438 + 1512 * x,
    )
    schedule(engine.rasp, (x) => (rise ? 0.084 + 0.397 * smooth(0.27, 0.921, x) : 0.045 * x))
    schedule(engine.drift, (x) => 744 - 401 * smooth(0.04, 0.693, x))
    schedule(engine.wobble, (x) => 5.11 - 1.87 * smooth(0.08, 0.91, x))
    // Bypass opens immediately when the driver lifts. The tone lingers
    // for a moment while the blower continues turning with the crank.
    schedule(engine.whine, (x, t) =>
      rise
        ? (0.103 + 0.618 * smooth(0.096, 0.861, x)) * smooth(0.045, 0.215, t)
        : (0.041 + 0.635 * load) * Math.exp(-t * 8.61),
    )
    schedule(engine.intake, (x) => (rise ? 0.176 + 0.571 * smooth(0.127, 0.85, x) : 0.041 + 0.073 * x))
    schedule(engine.resonance, (x) => 611 + 1606 * x)
    schedule(engine.airflow, (x, t) =>
      rise
        ? 0.264 + 0.709 * x + 0.189 * Math.exp(-t * 10)
        : 0.083 + 0.137 * x + 1.348 * load * Math.exp(-t * 8.84),
    )
    schedule(engine.timing, (x) => 0.213 + (rise ? 0.159 : 0.122) * x)
    schedule(
      bus.gain,
      (x, t) =>
        (0.384 + 0.133 * x + 0.045 * Math.exp(-(((x - 0.646) / 0.22) ** 2))) *
        (rise ? 1 : 0.698 * (1 - smooth(1.08, 1.99, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pulse = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        smooth(0.36, 0.91, load) *
        (1.82 * pulse(0.071, 0.014) + 1.29 * pulse(0.152, 0.021) + 0.703 * pulse(0.263, 0.035))
      )
    })
  }
}

export function createThrottle(button: HTMLElement, update: (rpm: number) => void, redraw: () => void) {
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
    if (!inputs.size && rpm <= IDLE && button.getAttribute('aria-pressed') === 'false') changing = false
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm)
    return changing
  }
}
