import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 7500
const FULL_SWEEP = 1.51
const MIN_BLIP = 516
const CUT_HZ = 7.62
const CUT_DROP = 180
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

let rally = false

// This alternate exhaust is a sound design choice for the rally livery.
export function setRallySound(on: boolean) {
  rally = on
}

const decay = (t: number) => Math.exp(-t * (1.77 + 0.79 * t)) * (1 - smooth(1.26, 1.717, t))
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
  let seed = 1998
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
  const pressure = [1.04, 0.94, 1.02, 0.98]
  const runner = [0.019, -0.014, -0.016, 0.021]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 12.1) ** 1.77)
    for (const [i, cylinder] of firing.entries()) {
      const phase = n * ((i * PI) / 2 + runner[cylinder - 1])
      const trail = phase + n * (0.146 + 0.007 * (i % 2))
      const w = pressure[cylinder - 1] * band
      real[n] += w * (Math.cos(phase) - 0.37 * Math.cos(trail))
      imag[n] += w * (Math.sin(phase) - 0.37 * Math.sin(trail))
    }
  }
  // The tailpipe emphasizes the low orders and smooths the highest ones.
  real[2] += 0.59
  imag[4] += 3.12
  real[4] += 4.62
  imag[8] -= 2.06
  real[12] += 1.16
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
  const hiss = scale(ctx, 0.133)
  pulses.connect(pipe)
  pulses.connect(scale(ctx, 0.71)).connect(hiss.gain)
  noise
    .connect(hiss)
    .connect(filter(ctx, 'bandpass', 408, 1.24))
    .connect(pipe)
  const silencer = filter(ctx, 'lowpass', 0, 0.31)
  cutoff.connect(silencer.frequency)
  const outlet = pipe
    .connect(filter(ctx, 'peaking', 126, 1.54, 3.5))
    .connect(filter(ctx, 'peaking', 236, 1.3, 2.76))
    .connect(filter(ctx, 'peaking', 450, 1.77, 2.25))
    .connect(filter(ctx, 'peaking', 953, 2.3, 1.93))
    .connect(silencer)
  outlet.connect(pan(ctx, -0.12)).connect(combustion)
  const bounce = ctx.createDelay(0.011)
  bounce.delayTime.value = 0.00547
  outlet
    .connect(bounce)
    .connect(filter(ctx, 'lowpass', 750, 0.38))
    .connect(scale(ctx, -0.174))
    .connect(pan(ctx, 0.29))
    .connect(combustion)
  const rasp = scale(ctx, 0)
  pipe
    .connect(filter(ctx, 'highpass', 593, 0.41))
    .connect(filter(ctx, 'peaking', 1370, 1.2, 2.9))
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
  const airbox = pan(ctx, 0.21)
  const chamber = filter(ctx, 'peaking', 510, 1.85, 3.2)
  const intake = scale(ctx, 0)
  throat
    .connect(chamber)
    .connect(filter(ctx, 'peaking', 1190, 2.18, 3.17))
    .connect(filter(ctx, 'lowpass', 2940, 0.18))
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

  const jet = filter(ctx, 'bandpass', 1430, 2.37)
  const spool = scale(ctx, 0)
  noise.connect(jet).connect(spool).connect(pan(ctx, 0.33)).connect(bus)
  const valve = filter(ctx, 'bandpass', 1030, 1.21)
  const release = scale(ctx, 0)
  noise.connect(valve).connect(release)
  noise
    .connect(filter(ctx, 'bandpass', 5030, 0.9))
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
      [0, 0.222, 410],
      [0.006, 0.229, 499],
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
    .connect(filter(ctx, 'bandpass', 1655, 1.27))
    .connect(scale(ctx, 0.31))
    .connect(overrun)
  overrun.connect(pan(ctx, -0.17)).connect(bus)
  let spoolAt = (_time: number) => 0
  return (rise: boolean, at: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.23)
    const start = ctx.currentTime
    const onset = start + 0.012
    const load = speed(at(0))

    // Schedule the full sweep on the audio thread. Integrate a first-order
    // rotor response, preserving residual spool if the user presses again.
    const initialSpool = spoolAt(start)
    const step = 0.012
    let spool = initialSpool
    const envelope = Array.from({ length: 171 }, (_, i) => {
      const t = i * step
      const x = rise && t >= duration ? 1 : speed(at(t))
      const target = rise ? smooth(0.106, 0.748, x) : 0
      const tau = rise ? (target > spool ? 0.165 : 0.395) : 0.338
      if (i) spool += (target - spool) * (1 - Math.exp(-step / tau))
      return { x, t, spool }
    })
    spoolAt = (time: number) =>
      envelope[Math.round(clamp((time - onset) / step, 0, envelope.length - 1))].spool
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
      rise ? 624 + 1630 * x + 486 * p + (rally ? 590 : 0) : 372 + 1230 * x,
    )
    schedule(engine.rasp, (x, _, p) =>
      rise ? 0.051 + 0.139 * x + (rally ? 0.216 : 0.079) * p : 0.051 * x,
    )
    schedule(engine.drift, (x) => 684 - 402 * smooth(0.04, 0.69, x))
    schedule(engine.wobble, (x) => 5.26 - 2.78 * smooth(0.08, 0.89, x))
    schedule(engine.chamber, (x) => 508 + 239 * x)
    schedule(engine.intake, (x, _, p) => (rise ? 0.204 + 0.224 * x + 0.245 * p : 0.051 + 0.123 * x))
    schedule(engine.resonance, (x, _, p) => 625 + 312 * x + 597 * p)
    schedule(engine.airflow, (x, t, p) =>
      rise ? 0.21 + 0.32 * x + 0.26 * p + 0.216 * Math.exp(-10 * t) : 0.102 + 0.075 * x,
    )
    schedule(engine.timing, (x) => 0.16 + (rise ? 0.15 : 0.082) * x)
    const turbo = engine.turbo
    schedule(turbo.pitch, (x, _, p) => 663 + 1534 * p ** 0.76 + 342 * x)
    schedule(turbo.whine, (x, _, p) => p ** 1.45 * (rise ? 0.022 + 0.009 * x : 0.016))
    schedule(turbo.rush, (x, _, p) => 818 + 1530 * p + 686 * x)
    schedule(turbo.spool, (_, __, p) => p * (rise ? 0.235 : 0.081))
    schedule(turbo.bypass, (_, t) => 795 + 2541 * initialSpool * Math.exp(-4.73 * t))
    schedule(turbo.release, (_, t) => {
      if (rise) return 0
      const surge = 1 + 0.26 * Math.sin(2 * PI * (18 * t - 7 * t * t)) * Math.exp(-2.5 * t)
      return 2.37 * initialSpool * smooth(0.007, 0.053, t) * Math.exp(-5.31 * t) * surge
    })
    schedule(
      bus.gain,
      (x, t) =>
        (0.443 + 0.102 * x + 0.036 * Math.exp(-(((x - 0.546) / 0.22) ** 2))) *
        (rise ? 1 : 0.702 * (1 - smooth(1.07, 1.99, t))),
    )
    schedule(overrun.gain, (_, t) => {
      if (rise || !rally) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 51) * smooth(at - 0.011, at, t)
      return smooth(0.38, 0.94, load) * (4.46 * pop(0.12) + 2.87 * pop(0.228) + 1.65 * pop(0.384))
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
