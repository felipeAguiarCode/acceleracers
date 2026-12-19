import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 900
const LIMIT = 8270
const IDLE_OIL = 1.6
const MIN_BLIP = 402
const CUT_HZ = 8.18
const CUT_DROP = 121
const STEP = 0.01
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

// A stationary, unloaded blip of a naturally aspirated 4.0 flat-six.
// Both liveries select the same brighter, less muffled exhaust mix.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

const decay = (t: number) => Math.exp(-t * (1.81 + 0.77 * t)) * (1 - smooth(1.13, 1.68, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (1.07 + u * (0.27 - 0.34 * u)))
  }
}

// Follow the same RPM envelope for sound, tachometer and oil pressure.
// The gauge lags the pump slightly and holds steady at the relief setting.
function createSweep(rise: boolean, from: number, initialOil: number) {
  const race = racing
  const duration = Math.max(0.04, (race ? 1.12 : 1.33) * (1 - speed(from)))
  const rpmAt = rise ? riseFrom(from, duration) : (t: number) => IDLE + (from - IDLE) * decay(t)
  let oil = initialOil
  const envelope = Array.from({ length: 191 }, (_, i) => {
    const t = i * STEP
    const x = rise && t >= duration ? 1 : speed(rpmAt(t))
    const target = IDLE_OIL + 3.2 * (1 - (1 - clamp(x / 0.69)) ** 2)
    if (i > 0) oil += (target - oil) * (rise ? 0.16 : 0.111)
    const lift = smooth(0.45, 0.72, x)
    return { t, x, lift, oil }
  })
  function oilAt(t: number) {
    if (!rise && t >= 1.68) return IDLE_OIL
    const i = clamp(t / STEP, 0, envelope.length - 1)
    return mix(envelope[Math.floor(i)].oil, envelope[Math.ceil(i)].oil, i - Math.floor(i))
  }
  return { rise, race, duration, rpmAt, oilAt, envelope }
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
  let seed = 2025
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
    trim[i] = -0.584 * fuelCut(t + 0.011) ** 2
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
  const pressure = [1.044, 0.98, 1.012, 1.009, 0.968, 1.021]
  const runner = [-0.014, 0.005, 0.01, 0.017, 0.003, -0.011]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 17.4) ** 1.58)
    for (const [i, cylinder] of firing.entries()) {
      const near = cylinder <= 3 ? side < 0 : side > 0
      const theta = n * ((i * PI) / 3 + runner[cylinder - 1] + (near ? 0 : 0.039))
      const echo = theta + n * (0.109 + 0.006 * side)
      const w = pressure[cylinder - 1] * band * (near ? 1 : 0.253)
      real[n] += w * (Math.cos(theta) - 0.345 * Math.cos(echo))
      imag[n] += w * (Math.sin(theta) - 0.345 * Math.sin(echo))
    }
  }
  real[3] += 0.84
  imag[3] -= 0.39 * side
  real[6] += 3.81
  imag[6] += 2.17
  real[9] += 0.715
  imag[12] -= 1.45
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
      .connect(filter(ctx, 'peaking', 125 + 6 * side, 1.57, 3.78))
      .connect(filter(ctx, 'peaking', 221 + 15 * side, 1.64, 2.94))
      .connect(filter(ctx, 'peaking', 395 + 9 * side, 1.81, 2.19))
      .connect(filter(ctx, 'peaking', 767 + 36 * side, 1.57, 2.85))
      .connect(silencer)
    outlet.connect(pan(ctx, side * 0.39)).connect(combustion)
    const bounce = ctx.createDelay(0.011)
    bounce.delayTime.value = 0.00421 + 0.00019 * side
    outlet
      .connect(bounce)
      .connect(filter(ctx, 'lowpass', 1350, 0.35))
      .connect(scale(ctx, -0.164))
      .connect(pan(ctx, -side * 0.23))
      .connect(combustion)
    pipe
      .connect(filter(ctx, 'highpass', 733, 0.47))
      .connect(filter(ctx, 'peaking', 1760 + 125 * side, 1.9, 3.0))
      .connect(filter(ctx, 'lowpass', 5950, 0.235))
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
  const chamber = filter(ctx, 'peaking', 656, 2.78, 4.6)
  const intake = scale(ctx, 0)
  throat
    .connect(chamber)
    .connect(filter(ctx, 'peaking', 1426, 2.07, 4.31))
    .connect(filter(ctx, 'lowpass', 4080, 0.24))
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
    .connect(filter(ctx, 'bandpass', 3105, 1.83))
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
    playFor(ctx, 0.561)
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
      [0, 0.214, 410],
      [0.009, 0.223, 504],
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
    playFor(ctx, rise ? 0 : 2.13)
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
      rise ? 618 + 2000 * x + 888 * lift + (race ? 846 : 0) : 396 + 1310 * x,
    )
    schedule(engine.rasp, (x, _, lift) =>
      rise ? 0.062 + 0.122 * x + (race ? 0.397 : 0.128) * lift : 0.077 * x,
    )
    schedule(engine.drift, (x) => 590 - 379 * smooth(0.054, 0.696, x))
    schedule(engine.wobble, (x) => 4.37 - 2.28 * smooth(0.056, 0.77, x))
    schedule(engine.chamber, (x, _, lift) => 578 + 161 * x + 402 * lift)
    schedule(engine.intake, (x, _, lift) =>
      rise ? 0.29 + 0.24 * x + (race ? 0.39 : 0.272) * lift : 0.08 + 0.106 * x,
    )
    schedule(engine.resonance, (x, _, lift) => 674 + 614 * x + 348 * lift)
    schedule(engine.airflow, (x, t, lift) =>
      rise ? 0.21 + 0.36 * x + 0.22 * lift + 0.39 * Math.exp(-17 * t) : 0.088 + 0.087 * x,
    )
    schedule(engine.timing, (x) => 0.18 + (rise ? 0.144 : 0.095) * x)
    schedule(
      bus.gain,
      (x, t) =>
        (0.404 + 0.113 * x + 0.037 * Math.exp(-(((x - 0.546) / 0.22) ** 2))) *
        (rise ? 1 : 0.641 * (1 - smooth(0.94, 1.88, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 51) * smooth(at - 0.011, at, t)
      return (
        smooth(0.41, 0.89, load) *
        (race
          ? 3.65 * pop(0.09) + 1.63 * pop(0.16) + 2.16 * pop(0.3) + 0.77 * pop(0.54)
          : 0.99 * pop(0.13) + 0.58 * pop(0.26))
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
  let sweep = createSweep(false, IDLE, IDLE_OIL)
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
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm, sweep.oilAt(t))
    return changing
  }
}
