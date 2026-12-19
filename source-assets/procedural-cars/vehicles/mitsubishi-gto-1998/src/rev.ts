import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 750
const LIMIT = 7000
const FULL_SWEEP = 1.36
const WANDER_HZ = 4.85
const WANDER_RPM = 91
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.75 + 0.54 * t)) * (1 - smooth(1.26, 1.92, t))
const wander = (t: number) => {
  const angle = 2 * PI * WANDER_HZ * t
  return WANDER_RPM * (0.385 * (1 - Math.cos(angle)) + 0.115 * (1 - Math.cos(2 * angle)))
}
type RPMCurve = (time: number) => number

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
  let seed = 2972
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

// Hold a fully open throttle just below the top of the demonstration
// range with the same gentle fluctuation as the gauge. The audio keeps
// running independently of the display frame rate.
function setWander(ctx: AudioContext, shaft: ConstantSourceNode) {
  const cycle = ctx.createBuffer(1, 2048, ctx.sampleRate)
  const samples = cycle.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = -wander(i / (samples.length * WANDER_HZ)) / 120
  let stop: (() => void) | undefined
  return (time?: number) => {
    stop?.()
    stop = undefined
    if (time === undefined) return
    const osc = ctx.createBufferSource()
    const gate = ctx.createGain()
    osc.buffer = cycle
    osc.loop = true
    osc.playbackRate.value = cycle.duration * WANDER_HZ
    osc.connect(gate).connect(shaft.offset)
    osc.onended = () => gate.disconnect()
    osc.start(time)
    stop = () => {
      const now = ctx.currentTime
      gate.gain.setValueAtTime(1, now)
      gate.gain.linearRampToValueAtTime(0, now + 0.014)
      osc.stop(now + 0.014)
    }
  }
}

// One oscillator cycle = 720 crank degrees. Three pulses per bank are
// separated by 240 degrees. Stagger the banks by 120 degrees for six
// ignition events per cycle (combined pulse frequency = rpm / 20).
function bankWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(161)
  const imag = new Float32Array(real.length)
  const cylinders = bank ? [0.97, 1.025, 0.94] : [1.055, 0.95, 1.023]
  const timing = bank ? [0.0012, -0.0007, -0.0013] : [-0.0002, 0.0015, 0.0008]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 16) ** 1.67)
    for (const [i, pressure] of cylinders.entries()) {
      const phase = 2 * PI * n * (i / 3 + bank / 6 + timing[i])
      const trail = phase + n * (0.118 + 0.005 * i)
      const gain = pressure * band
      real[n] += gain * (Math.cos(phase) - 0.39 * Math.cos(trail))
      imag[n] += gain * (Math.sin(phase) - 0.39 * Math.sin(trail))
    }
  }
  // The joining of the two branches and the resonator reinforce the
  // first few firing orders. Keep a little bank imbalance in mono.
  real[3] += bank ? -0.23 : 0.97
  imag[3] += bank ? 2.37 : -0.95
  real[6] += 4.82
  imag[6] -= 2.2
  imag[12] += 3.01
  real[18] -= 0.95
  imag[24] -= 0.72
  return ctx.createPeriodicWave(real, imag)
}

function createTurbos(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const shaft = ctx.createConstantSource()
  shaft.offset.value = 890
  const hiss = scale(ctx, 0)
  const whine = scale(ctx, 0)
  const random = filter(ctx, 'lowpass', 64, 0.3)
  noise.connect(random)
  // Separate compressor tones, softened by small changes in blade speed.
  for (const [speed, stereo] of [
    [0.987, -0.37],
    [1.019, 0.37],
  ]) {
    const blade = ctx.createOscillator()
    blade.frequency.value = 0
    shaft.connect(scale(ctx, speed)).connect(blade.frequency)
    random.connect(scale(ctx, 101)).connect(blade.detune)
    blade.connect(pan(ctx, stereo)).connect(whine)
    blade.start()
    const narrow = filter(ctx, 'bandpass', 0, 8.5)
    shaft.connect(scale(ctx, speed * 1.06)).connect(narrow.frequency)
    noise.connect(narrow).connect(pan(ctx, stereo)).connect(hiss)
  }
  noise
    .connect(filter(ctx, 'bandpass', 3810, 0.96))
    .connect(scale(ctx, 0.37))
    .connect(hiss)
  whine.connect(bus)
  hiss.connect(bus)
  shaft.start()
  // Recirculation after closing the throttle gives a short descending
  // rush, with a much quieter tail as the compressors coast down.
  const valve = filter(ctx, 'bandpass', 1500, 1.98)
  const vent = scale(ctx, 0)
  noise.connect(valve).connect(vent)
  noise
    .connect(filter(ctx, 'bandpass', 4930, 1.31))
    .connect(scale(ctx, 0.276))
    .connect(vent)
  vent.connect(pan(ctx, 0.13)).connect(bus)
  return {
    hz: shaft.offset,
    air: hiss.gain,
    whistle: whine.gain,
    vent: vent.gain,
    release: valve.frequency,
  }
}

type EngineVoice = (wave: PeriodicWave) => OscillatorNode
function createExhaust(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  block: GainNode,
) {
  const cutoff = ctx.createConstantSource()
  cutoff.offset.value = 525
  // Distinct acoustic paths through the paired mufflers. Matching
  // oscillator starts keep the cylinder sequence locked across all RPM.
  for (const bank of [0, 1]) {
    const exhaust = voice(bankWave(ctx, bank))
    const pipe = ctx.createDelay(0.009)
    pipe.delayTime.value = bank ? 0.00141 : 0.00112
    const outlet = pan(ctx, bank ? 0.305 : -0.305)
    const muffler = filter(ctx, 'lowpass', 0, 0.25)
    cutoff.connect(scale(ctx, bank ? 0.942 : 1.06)).connect(muffler.frequency)
    exhaust
      .connect(pipe)
      .connect(filter(ctx, 'peaking', bank ? 118 : 104, 1.1, 4.12))
      .connect(filter(ctx, 'peaking', bank ? 254 : 231, 1.76, 3.16))
      .connect(filter(ctx, 'peaking', bank ? 578 : 540, 1.85, 2.14))
      .connect(muffler)
      .connect(outlet)
    const echo = ctx.createDelay(0.015)
    echo.delayTime.value = bank ? 0.00684 : 0.00614
    muffler
      .connect(echo)
      .connect(filter(ctx, 'lowpass', 631, 0.1))
      .connect(scale(ctx, 0.19))
      .connect(outlet)
    const eddies = scale(ctx, 0.074)
    exhaust.connect(scale(ctx, 0.38)).connect(eddies.gain)
    noise
      .connect(eddies)
      .connect(filter(ctx, 'bandpass', bank ? 417 : 389, 0.73))
      .connect(outlet)
    outlet.connect(scale(ctx, 0.98)).connect(block)
  }
  return cutoff
}

function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  block: GainNode,
) {
  const plenum = voice(
    harmonicWave(ctx, [
      [3, 0.19, 0.31],
      [6, 1.09, 0.24],
      [9, 0.23, 0.72],
      [12, 0.59, 1.67],
      [15, 0.18, -0.24],
      [18, 0.73, -1.17],
      [24, 0.54, 1.31],
      [30, 0.47, 0.37],
      [36, 0.19, -2.09],
      [42, 0.18, 1.45],
      [48, 0.137, 0.77],
      [54, 0.106, 0.81],
      [60, 0.052, 0.31],
      [66, 0.07, 1.2],
      [72, 0.08, -1.9],
    ]),
  )
  const throat = scale(ctx, 0),
    airbox = pan(ctx, 0.172)
  plenum
    .connect(filter(ctx, 'peaking', 354, 1.24, 3.28))
    .connect(filter(ctx, 'peaking', 739, 2.46, 4.06))
    .connect(filter(ctx, 'peaking', 1590, 1.66, 2.6))
    .connect(filter(ctx, 'lowpass', 2950, 0.4))
    .connect(throat)
    .connect(airbox)
  const venturi = filter(ctx, 'bandpass', 720, 1.02)
  const air = scale(ctx, 0.245),
    flow = scale(ctx, 0)
  plenum.connect(scale(ctx, 0.294)).connect(air.gain)
  noise.connect(air).connect(venturi).connect(flow).connect(airbox)
  airbox.connect(block)

  return { throat: throat.gain, resonance: venturi.frequency, flow: flow.gain }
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
      [2, 0.25, -0.62],
      [3, 0.29, 0.5],
      [4, 0.211, 1.2],
      [5, 0.103, 0.66],
      [6, 0.23, 0.12],
      [9, 0.242, -1.38],
      [12, 0.157, 0.84],
      [14, 0.084, -1.44],
      [18, 0.139, 1.88],
      [24, 0.118, 0.82],
      [28, 0.033, 0.32],
      [36, 0.056, 0.178],
      [44, 0.017, 0.8],
    ]),
  )
  const mech = scale(ctx, 0)
  timing.connect(filter(ctx, 'highpass', 92, 0.1)).connect(mech)
  const clicks = scale(ctx, 0.104)
  timing.connect(scale(ctx, 0.42)).connect(clicks.gain)
  noise
    .connect(clicks)
    .connect(filter(ctx, 'bandpass', 2290, 1.63))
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
  const cutoff = createExhaust(ctx, voice, noise, block)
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
    steady: setWander(ctx, shaft),
    turbo: createTurbos(ctx, bus, noise),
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
  // Twin electric horns share a short, pitched attack.
  const real = Float32Array.from([
    0, 0.594, 0.441, -0.263, 0.066, -0.188, 0.095, 0.123, 0.071, -0.026, 0.029, -0.031,
  ])
  const imag = Float32Array.from([
    0, -0.118, -0.296, 0.352, 0.168, -0.13, 0.11, -0.056, 0.101, -0.042, -0.049, 0.024,
  ])
  return ctx.createPeriodicWave(real, imag)
}
export function beep() {
  if (typeof AudioContext === 'undefined' || performance.now() - lastHorn < 359) return
  try {
    const ctx = soundContext()
    playFor(ctx, 0.625)
    lastHorn = performance.now()
    const wave = hornWave(ctx)
    const base = ctx.currentTime + 0.006
    const reed = filter(ctx, 'bandpass', 1030, 0.69)
    const bell = filter(ctx, 'peaking', 1050, 1.62, 2.62)
    const amp = scale(ctx, 0.124)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.036
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.259, 414],
      [0.007, 0.252, 511],
    ]) {
      const start = base + offset
      const stop = start + duration
      const note = ctx.createOscillator()
      note.setPeriodicWave(wave)
      const f = note.frequency
      f.setValueAtTime(freq * 0.918, start)
      f.exponentialRampToValueAtTime(freq * 1.024, start + 0.012)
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
  const tone = bus.connect(filter(ctx, 'highpass', 25, 0))
  // Leave room in the mix for a simultaneous horn press.
  tone.connect(comp).connect(scale(ctx, 0.78)).connect(ctx.destination)
  // Two quiet, spectrally damped reflections give the close-up mix depth.
  // No feedback or long reverb tail, even when the user blips the throttle.
  const reflected = tone.connect(filter(ctx, 'lowpass', 2900, 0))
  for (const [time, gain, direction] of [
    [0.0122, 0.096, -0.54],
    [0.0284, 0.081, 0.58],
  ]) {
    const delay = ctx.createDelay(0.03)
    delay.delayTime.value = time
    const pan = ctx.createStereoPanner()
    pan.pan.value = direction
    reflected.connect(delay).connect(scale(ctx, gain)).connect(pan).connect(comp)
  }
  const noise = createNoise(ctx)
  const engine = createEngine(ctx, bus, noise)
  const burble = scale(ctx, 0)
  noise.connect(filter(ctx, 'bandpass', 109, 0.81)).connect(burble)
  noise
    .connect(filter(ctx, 'bandpass', 302, 0.95))
    .connect(scale(ctx, 0.66))
    .connect(burble)
  burble.connect(bus)
  let spoolAt = (_time: number) => 0
  return (rise: boolean, at: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.38)
    const start = ctx.currentTime
    const onset = start + 0.012
    const dt = 0.016
    const steps = 139
    let spool = spoolAt(start)
    const priorBoost = spool
    // Estimate the compressor's inertia independently of crank speed.
    // A quick blip from idle hardly produces any vent sound. Reapplying
    // the gas mid-release picks up where the previous sweep left off.
    const envelope = Array.from({ length: steps + 1 }, (_, i) => {
      const t = dt * i
      const x = rise && t >= duration ? 1 : speed(at(t))
      const target = rise ? smooth(0.104, 0.88, x) * (0.6 + 0.4 * x) : 0.18 * x
      const tau = rise ? 0.146 : 0.266
      if (i > 0) spool += (target - spool) * (1 - Math.exp(-dt / tau))
      return { t, x, spool }
    })
    spoolAt = (time) => envelope[Math.round(clamp((time - onset) / dt, 0, steps))].spool
    const schedule = (param: AudioParam, get: (x: number, t: number, p: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (const { x, t, spool } of envelope) param.linearRampToValueAtTime(get(x, t, spool), onset + t)
    }
    engine.steady(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x, _, p) => (rise ? 621 + 1291 * x + 444 * p : 418 + 897 * x))
    schedule(engine.drift, (x) => 519 - 317 * smooth(0, 0.74, x))
    schedule(engine.wobble, (x) => 3.83 - 2.51 * smooth(0.03, 0.73, x))
    schedule(engine.throat, (x, _, p) =>
      rise ? 0.18 + 0.28 * smooth(0.01, 0.79, x) + 0.12 * p : 0.066 + 0.09 * x,
    )
    schedule(engine.resonance, (x) => 601 + 1232 * x)
    schedule(engine.flow, (x, t, p) =>
      rise ? 0.21 + 0.27 * x + 0.28 * p + 0.19 * Math.exp(-9 * t) : 0.09 + 0.14 * x,
    )
    schedule(engine.timing, (x) => 0.134 + (rise ? 0.054 : 0.145) * x)
    schedule(engine.turbo.hz, (_, __, p) => 871 + 2310 * p ** 0.81)
    schedule(engine.turbo.whistle, (_, __, p) => p ** 1.65 * (rise ? 0.014 : 0.009))
    schedule(engine.turbo.air, (x, _, p) => p * (rise ? 0.193 + 0.083 * x : 0.136))
    schedule(engine.turbo.release, (_, t) => 947 + 2170 * priorBoost * Math.exp(-4.73 * t))
    schedule(engine.turbo.vent, (_, t) => {
      if (rise) return 0
      const swell = (1 - Math.exp(-79 * t)) * Math.exp(-5.96 * t)
      const ripple = 1 + 0.17 * Math.sin(56 * t + 21 * (1 - Math.exp(-3 * t)))
      return 1.98 * priorBoost * swell * ripple
    })
    schedule(
      bus.gain,
      (x, t, p) => (0.345 + 0.059 * x + 0.028 * p) * (rise ? 1 : 0.706 * (1 - smooth(1.12, 2.158, t))),
    )
    const pulse = (t: number, center: number) => Math.exp(-(((t - center) / 0.036) ** 2))
    const load = rise ? 0 : smooth(0.4, 0.88, speed(at(0)))
    schedule(
      burble.gain,
      (_, t) => load * (0.87 * pulse(t, 0.093) + 0.5 * pulse(t, 0.22) + 0.35 * pulse(t, 0.351)),
    )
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
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return mix(from, LIMIT, h * (0.67 + h * (1.33 - h))) - (h === 1 ? wander(t - duration) : 0)
        }
      : (t) => IDLE + (from - IDLE) * decay(t)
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
    const wait = immediate ? 0 : 385 - (performance.now() - start)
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
