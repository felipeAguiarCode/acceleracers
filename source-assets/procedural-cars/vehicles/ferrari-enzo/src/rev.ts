import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 1000
const LIMIT = 8200
const FULL_SWEEP = 1.164
const MIN_BLIP = 331
const CUT_HZ = 9.16
const CUT_DROP = 148
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.86 + 0.69 * t)) * (1 - smooth(1.16, 1.685, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (0.816 + u * (0.924 - 0.74 * u)))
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
  let seed = 5998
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
    trim[i] = -0.625 * fuelCut(t + 0.018) ** 2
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

// One period corresponds to two revolutions. Each exhaust bank receives
// six pulses. The second bank is delayed by 60 crank degrees, giving
// a combined firing frequency of rpm / 10. Small differences in primary
// length and pressure leave some texture between the main harmonics.
function createManifoldWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(181),
    imag = new Float32Array(real.length)
  const pressure = bank
    ? [0.934, 1.037, 0.971, 1.069, 0.954, 1.033]
    : [1.061, 0.93, 1.03, 0.948, 1.027, 0.96]
  const offset = bank
    ? [0.005, -0.002, 0.004, -0.003, 0.001, -0.004]
    : [-0.004, 0.001, 0.007, 0.002, -0.005, 0.003]
  for (let n = 1; n < real.length; n++) {
    const response = 1 / (1 + (n / 22.7) ** 1.82)
    for (const [i, power] of pressure.entries()) {
      const phase = n * (((2 * i + bank) * PI) / 6 + offset[i])
      const reflected = phase + n * (0.095 + 0.013 * ((i + bank) % 3))
      const a = power * response
      real[n] += a * (Math.cos(phase) - 0.442 * Math.cos(reflected))
      imag[n] += a * (Math.sin(phase) - 0.442 * Math.sin(reflected))
    }
  }
  // Promote the lower orders so the two banks retain a strong pitched
  // component even when the listening device sums both channels to mono.
  imag[6] += bank ? 4.98 : 4.62
  real[6] += bank ? -0.77 : 1.72
  real[12] += 2.01
  imag[12] -= 1.87
  imag[18] -= 0.95
  imag[24] += 2.31
  real[36] -= 1.26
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
  cutoff.offset.value = 758
  const valve = scale(ctx, 0)
  valve.connect(block)
  for (const bank of [0, 1]) {
    const exhaust = voice(createManifoldWave(ctx, bank))
    const outlet = pan(ctx, bank ? 0.43 : -0.43)
    const pipe = ctx.createDelay(0.01)
    pipe.delayTime.value = bank ? 0.001442 : 0.001324
    const silencer = filter(ctx, 'lowpass', 0, 0.24)
    cutoff.connect(scale(ctx, bank ? 0.949 : 1.05)).connect(silencer.frequency)
    const manifold = exhaust
      .connect(pipe)
      .connect(filter(ctx, 'peaking', bank ? 149 : 177, 1.29, 3.3))
      .connect(filter(ctx, 'peaking', bank ? 368 : 326, 1.57, 3.41))
      .connect(filter(ctx, 'peaking', bank ? 783 : 702, 1.31, 1.78))
      .connect(filter(ctx, 'peaking', bank ? 1543 : 1370, 1.92, 2.15))
    manifold.connect(silencer).connect(outlet)
    // A brighter bypass path opens progressively with throttle and speed.
    manifold
      .connect(filter(ctx, 'highpass', 1025, 0.22))
      .connect(filter(ctx, 'lowpass', 5030, 0.12))
      .connect(pan(ctx, bank ? 0.23 : -0.23))
      .connect(valve)
    const reflection = ctx.createDelay(0.008)
    reflection.delayTime.value = bank ? 0.00471 : 0.00517
    silencer
      .connect(reflection)
      .connect(filter(ctx, 'lowpass', 1190, 0.05))
      .connect(scale(ctx, 0.144))
      .connect(outlet)
    const eddies = scale(ctx, 0.236)
    exhaust.connect(scale(ctx, 0.82)).connect(eddies.gain)
    noise
      .connect(eddies)
      .connect(filter(ctx, 'bandpass', bank ? 437 : 357, 0.73))
      .connect(outlet)
    outlet.connect(block)
  }
  return { cutoff, valve: valve.gain }
}

function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  block: GainNode,
) {
  const plenum = voice(
    harmonicWave(ctx, [
      [6, 0.55, 0.52],
      [12, 0.53, 0.56],
      [18, 0.555, -0.81],
      [24, 0.66, 1.82],
      [30, 0.2, -0.57],
      [36, 0.66, -1.24],
      [42, 0.21, 1.45],
      [48, 0.41, -2.08],
      [54, 0.113, 0.38],
      [60, 0.159, 0.98],
      [66, 0.08, -1.42],
      [72, 0.136, 2.23],
      [84, 0.07, -1.15],
      [96, 0.043, 2.32],
    ]),
  )
  const trumpets = scale(ctx, 0)
  const intake = pan(ctx, 0.126)
  plenum
    .connect(filter(ctx, 'peaking', 626, 1.43, 3.12))
    .connect(filter(ctx, 'peaking', 1291, 1.98, 3.24))
    .connect(filter(ctx, 'peaking', 2497, 1.57, 2.59))
    .connect(filter(ctx, 'lowpass', 4450, 0.44))
    .connect(trumpets)
    .connect(intake)
  const throat = filter(ctx, 'bandpass', 711, 1.24)
  const air = scale(ctx, 0.385),
    flow = scale(ctx, 0)
  plenum.connect(scale(ctx, 0.36)).connect(air.gain)
  noise.connect(air).connect(throat).connect(flow).connect(intake)
  air
    .connect(filter(ctx, 'bandpass', 4830, 1.24))
    .connect(scale(ctx, 0.338))
    .connect(flow)
  intake.connect(block)
  return { trumpets: trumpets.gain, resonance: throat.frequency, flow: flow.gain }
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
      [2, 0.33, -0.62],
      [3, 0.62, 0.5],
      [4, 0.371, 1.2],
      [5, 0.103, 0.66],
      [6, 0.275, 0.12],
      [9, 0.114, -1.38],
      [12, 0.157, 0.84],
      [16, 0.084, -1.44],
      [18, 0.139, 1.88],
      [24, 0.118, 0.82],
      [28, 0.033, 0.32],
      [36, 0.056, 0.178],
      [48, 0.054, 0.8],
    ]),
  )
  const mech = scale(ctx, 0)
  timing.connect(filter(ctx, 'highpass', 65, 0.1)).connect(mech)
  const clicks = scale(ctx, 0.104)
  timing.connect(scale(ctx, 0.42)).connect(clicks.gain)
  noise
    .connect(clicks)
    .connect(filter(ctx, 'bandpass', 3280, 1.63))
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
  const { cutoff, valve } = createExhaust(ctx, voice, noise, block)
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
    valve,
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
  // Two bright trumpets with a slight delay in response.
  const real = Float32Array.from([
    0, 0.421, 0.586, -0.315, 0.066, -0.188, 0.095, 0.123, 0.071, -0.026, 0.029, -0.031,
  ])
  const imag = Float32Array.from([
    0, -0.118, -0.296, 0.352, 0.168, -0.13, 0.11, -0.056, 0.101, -0.042, -0.049, 0.024,
  ])
  return ctx.createPeriodicWave(real, imag)
}
export function beep() {
  if (typeof AudioContext === 'undefined' || performance.now() - lastHorn < 391) return
  try {
    const ctx = soundContext()
    playFor(ctx, 0.625)
    lastHorn = performance.now()
    const wave = hornWave(ctx)
    const base = ctx.currentTime + 0.006
    const reed = filter(ctx, 'bandpass', 1270, 0.69)
    const bell = filter(ctx, 'peaking', 1690, 1.62, 2.62)
    const amp = scale(ctx, 0.149)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.031
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.275, 513],
      [0.009, 0.262, 637],
    ]) {
      const start = base + offset
      const stop = start + duration
      const note = ctx.createOscillator()
      note.setPeriodicWave(wave)
      const f = note.frequency
      f.setValueAtTime(freq * 0.839, start)
      f.exponentialRampToValueAtTime(freq * 1.024, start + 0.021)
      f.exponentialRampToValueAtTime(freq, start + 0.056)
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
      note.stop(stop + 0.056)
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
  const tone = bus.connect(filter(ctx, 'highpass', 37, 0))
  // Leave room in the mix for a simultaneous horn press.
  tone.connect(comp).connect(scale(ctx, 0.78)).connect(ctx.destination)
  // Two quiet, spectrally damped reflections give the close-up mix depth.
  // No feedback or long reverb tail, even when the user blips the throttle.
  const reflected = tone.connect(filter(ctx, 'lowpass', 4120, 0))
  for (const [time, gain, direction] of [
    [0.0136, 0.12, -0.54],
    [0.0267, 0.093, 0.58],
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
  noise.connect(filter(ctx, 'bandpass', 181, 0.85)).connect(overrun)
  noise
    .connect(filter(ctx, 'bandpass', 524, 1.46))
    .connect(scale(ctx, 0.63))
    .connect(overrun)
  noise
    .connect(filter(ctx, 'bandpass', 1720, 1.2))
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
      for (const { t, x } of envelope) param.linearRampToValueAtTime(get(x, t), onset + t)
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x) =>
      rise ? 919 + 3452 * x + 621 * smooth(0.44, 0.73, x) : 641 + 1975 * x,
    )
    schedule(engine.valve, (x) => (rise ? 0.36 * smooth(0.41, 0.62, x) : 0))
    schedule(engine.drift, (x) => 519 - 290 * smooth(0.07, 0.73, x))
    schedule(engine.wobble, (x) => 3.84 - 1.77 * smooth(0.02, 0.79, x))
    schedule(engine.trumpets, (x) =>
      rise ? 0.139 + 0.37 * smooth(0.1, 0.83, x) + 0.14 * smooth(0.72, 0.89, x) : 0.022 + 0.081 * x,
    )
    schedule(engine.resonance, (x) => 669 + 1901 * x)
    schedule(engine.flow, (x, t) =>
      rise ? 0.23 + 0.53 * x + 0.19 * Math.exp(-8 * t) : 0.071 + 0.163 * x,
    )
    schedule(engine.timing, (x) => 0.194 + (rise ? 0.12 : 0.198) * x)
    schedule(
      bus.gain,
      (x, t) =>
        (0.333 + 0.05 * x + 0.083 * Math.exp(-(((x - 0.726) / 0.196) ** 2))) *
        (rise ? 1 : 0.711 * (1 - smooth(0.845, 1.96, t))),
    )
    // Only a hard lift produces the short crackle in the exhaust.
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pulse = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        smooth(0.36, 0.93, load) *
        (2.85 * pulse(0.085, 0.017) +
          1.83 * pulse(0.163, 0.024) +
          1.32 * pulse(0.279, 0.028) +
          0.37 * pulse(0.451, 0.035))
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
