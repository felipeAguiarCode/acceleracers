import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 750
const LIMIT = 6600
const CUT_DEPTH = 145
const CUT_HZ = 8.6
const FULL_SWEEP = 1.52
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.45 + 0.78 * t)) * (1 - smooth(1.19, 1.82, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (t: number) => number

// One wavetable period is a full four-stroke cycle. The two banks of
// three alternate every 120 crank degrees. Small differences in header
// length and pressure keep the combined exhaust from sounding like a sine.
function bankWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(121)
  const imag = new Float32Array(real.length)
  const pressure = bank ? [1.044, 0.968, 1.001] : [0.943, 1.018, 1.055]
  const lag = bank ? [0.009, -0.004, 0.011] : [-0.013, 0.003, -0.002]
  for (let n = 1; n < real.length; n++) {
    const envelope = 1 / (1 + (n / 10.9) ** 1.91)
    for (const [cylinder, level] of pressure.entries()) {
      const phase = n * (((2 * cylinder + bank) * PI) / 3 + lag[cylinder])
      const returnPhase = phase + n * (0.155 + 0.014 * (cylinder - bank))
      const energy = level * envelope
      real[n] += energy * (Math.cos(phase) - 0.41 * Math.cos(returnPhase))
      imag[n] += energy * (Math.sin(phase) - 0.41 * Math.sin(returnPhase))
    }
  }
  // Retain a little crank and bank energy through the shared Y-pipe.
  imag[2] += 0.31
  imag[3] += 0.76
  real[6] += 0.96
  real[9] += 0.29
  imag[12] += 0.69
  return ctx.createPeriodicWave(real, imag)
}

// The intake and resonator are centred. At wide throttle, harmonics of
// the six combustion events swell as they pass the VQ's vocal midrange.
function plenumWave(ctx: AudioContext) {
  const real = new Float32Array(79)
  const imag = new Float32Array(real.length)
  for (const [order, energy, phase] of [
    [3, 0.32, 0.45],
    [6, 0.71, 1.21],
    [9, 0.23, -0.34],
    [12, 0.96, 1.27],
    [15, 0.17, -1.47],
    [18, 0.77, 0.61],
    [24, 0.54, 1.95],
    [30, 0.42, -0.37],
    [36, 0.36, -1.47],
    [42, 0.19, 1.03],
    [48, 0.18, -1.22],
    [54, 0.16, -0.24],
    [60, 0.12, 1.21],
    [66, 0.09, -1.93],
    [72, 0.06, 0.92],
    [78, 0.04, 0.55],
  ]) {
    real[order] = energy * Math.cos(phase)
    imag[order] = energy * Math.sin(phase)
  }
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 350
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

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const pulse = scale(ctx, 0.94)
  pulse.connect(bus)
  // A common crank signal keeps both sides in phase throughout each blip.
  const turbulence = noise.connect(filter(ctx, 'lowpass', 31, 0))
  const drift = scale(ctx, 267)
  turbulence.connect(drift)
  const wobble = scale(ctx, 3.8)
  turbulence.connect(wobble)
  wobble.connect(pulse.gain)
  function voice(wave: PeriodicWave) {
    const source = ctx.createOscillator()
    source.setPeriodicWave(wave)
    source.frequency.value = 0
    shaft.connect(source.frequency)
    drift.connect(source.detune)
    return source
  }
  const left = voice(bankWave(ctx, 0))
  const right = voice(bankWave(ctx, 1))
  const throat = voice(plenumWave(ctx))
  const pipes = filter(ctx, 'lowpass', 551, 0)
  pipes.connect(pulse)
  const air = scale(ctx, 0.252)
  noise.connect(air)
  const induction = scale(ctx, 0)
  function exhaust(note: OscillatorNode, side: number) {
    const output = ctx.createStereoPanner()
    output.pan.value = side * 0.42
    output.connect(pipes)
    const delay = ctx.createDelay(0.01)
    delay.delayTime.value = side === 1 ? 0.00031 : 0.00012
    note
      .connect(delay)
      .connect(filter(ctx, 'peaking', 102 + side * 5, 1.67, 3.65))
      .connect(filter(ctx, 'peaking', 202 + side * 12, 1.71, 3.19))
      .connect(filter(ctx, 'peaking', 376 + side * 15, 2.03, 3.07))
      .connect(filter(ctx, 'peaking', 731 - side * 25, 2.41, 2.25))
      .connect(scale(ctx, 0.834 + side * 0.04))
      .connect(output)
    const flow = scale(ctx, 0.124)
    note.connect(scale(ctx, 0.402)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', 509 + side * 97, 1.04))
      .connect(scale(ctx, 0.81))
      .connect(output)
    note.connect(scale(ctx, 0.198)).connect(air.gain)
  }
  exhaust(left, -1)
  exhaust(right, 1)
  const load = scale(ctx, 0)
  throat
    .connect(filter(ctx, 'peaking', 542, 1.91, 4.01))
    .connect(filter(ctx, 'peaking', 841, 2.64, 4.61))
    .connect(filter(ctx, 'peaking', 1358, 2.11, 2.56))
    .connect(filter(ctx, 'lowpass', 3450, 0))
    .connect(load)
    .connect(pulse)
  throat.connect(scale(ctx, 0.173)).connect(air.gain)
  const intake = filter(ctx, 'bandpass', 700, 1.08)
  air.connect(intake).connect(induction)
  air
    .connect(filter(ctx, 'bandpass', 3610, 1.81))
    .connect(scale(ctx, 0.32))
    .connect(induction)
  induction.connect(pulse)
  const ignition = ctx.currentTime + 0.006
  for (const source of [shaft, left, right, throat]) source.start(ignition)
  // A looping audio-rate control signal continues the limiter beyond the
  // acceleration sweep, even if the WebGL frame rate drops.
  const cycle = ctx.createBuffer(1, 1024, ctx.sampleRate)
  const shape = cycle.getChannelData(0)
  for (let i = 0; i < shape.length; i++) shape[i] = limiter(i / (shape.length * CUT_HZ))
  const reducePitch = scale(ctx, -CUT_DEPTH / 120)
  reducePitch.connect(shaft.offset)
  const reduceGain = scale(ctx, -0.453)
  reduceGain.connect(pulse.gain)
  let clearCut: (() => void) | undefined
  function limitAt(time?: number) {
    clearCut?.()
    clearCut = undefined
    if (time === undefined) return
    const cut = ctx.createBufferSource()
    const fade = ctx.createGain()
    cut.buffer = cycle
    cut.loop = true
    cut.playbackRate.value = cycle.duration * CUT_HZ
    cut.connect(fade)
    fade.connect(reducePitch)
    fade.connect(reduceGain)
    cut.onended = () => {
      cut.disconnect()
      fade.disconnect()
    }
    cut.start(time)
    clearCut = () => {
      const now = ctx.currentTime
      fade.gain.setValueAtTime(1, now)
      fade.gain.linearRampToValueAtTime(0, now + 0.014)
      cut.stop(now + 0.014)
    }
  }
  return {
    hz: shaft.offset,
    cutoff: pipes.frequency,
    drift: drift.gain,
    wobble: wobble.gain,
    level: induction.gain,
    plenum: load.gain,
    resonance: intake.frequency,
    limitAt,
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
    0, 0.76, 0.26, -0.34, 0.11, -0.23, 0.075, 0.06, 0.09, -0.034, 0.018, -0.015,
  ])
  const imag = Float32Array.from([
    0, 0.08, -0.22, 0.27, 0.16, -0.03, 0.13, -0.059, 0.017, 0.035, -0.029, 0.043,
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
    const reed = filter(ctx, 'bandpass', 1180, 0.73)
    const bell = filter(ctx, 'peaking', 920, 2.31, 2.6)
    const amp = scale(ctx, 0.149)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.036
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.282, 405],
      [0.003, 0.278, 493],
    ]) {
      const start = base + offset
      const stop = start + duration
      const note = ctx.createOscillator()
      note.setPeriodicWave(wave)
      const f = note.frequency
      f.setValueAtTime(freq * 0.933, start)
      f.exponentialRampToValueAtTime(freq * 1.011, start + 0.012)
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
  const tone = bus.connect(filter(ctx, 'highpass', 31, 0))
  // Leave room in the mix for a simultaneous horn press.
  tone.connect(comp).connect(scale(ctx, 0.88)).connect(ctx.destination)
  // Two quiet, spectrally damped reflections give the close-up mix depth.
  // No feedback or long reverb tail, even when the user blips the throttle.
  const reflected = tone.connect(filter(ctx, 'lowpass', 2900, 0))
  for (const [time, gain, direction] of [
    [0.015, 0.091, -0.54],
    [0.024, 0.063, 0.58],
  ]) {
    const delay = ctx.createDelay(0.03)
    delay.delayTime.value = time
    const pan = ctx.createStereoPanner()
    pan.pan.value = direction
    reflected.connect(delay).connect(scale(ctx, gain)).connect(pan).connect(comp)
  }
  const noise = createNoise(ctx)
  const engine = createEngine(ctx, bus, noise)

  return (rise: boolean, at: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.42)
    const start = ctx.currentTime
    const onset = start + 0.014
    const schedule = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 112; i++) {
        const t = i * 0.02
        const x = rise && t >= duration ? 1 : speed(at(t))
        param.linearRampToValueAtTime(get(x, t), onset + t)
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x) => 458 + (rise ? 621 + 2760 * x : 1520 * x))
    schedule(engine.level, (x) => (rise ? 0.332 + 0.676 * x : 0.082 + 0.173 * x))
    schedule(engine.plenum, (x) => {
      const opening = smooth(0.11, 0.66, x)
      const rolloff = smooth(0.77, 1, x)
      return rise ? 0.139 + 0.438 * opening - 0.081 * rolloff : 0.047 + 0.136 * x
    })
    schedule(engine.resonance, (x) => 515 + 1034 * x)
    schedule(engine.drift, (x) => 417 - 221 * smooth(0, 0.71, x))
    schedule(engine.wobble, (x) => 4.63 - 2.14 * smooth(0.08, 0.82, x))
    // Closed throttle coasts quietly through the lower resonances.
    schedule(bus.gain, (x, t) => (0.328 + 0.053 * x) * (rise ? 1 : 0.726 * (1 - smooth(0.92, 2.12, t))))
  }
}

export function createThrottle(button: HTMLElement, update: (rpm: number) => void, redraw: () => void) {
  let audio: ReturnType<typeof synth> | undefined
  let start = 0,
    changing = false,
    held = false,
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
          return (
            mix(from, LIMIT, h * (0.88 + h * (0.586 - 0.466 * h))) -
            (h === 1 ? CUT_DEPTH * limiter(t - duration) : 0)
          )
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
  function press() {
    if (held) return
    clearTimeout(timer)
    held = true
    transition(true)
  }
  function release(immediate = false) {
    if (!held && !immediate) return
    held = false
    clearTimeout(timer)
    if (!changing || button.getAttribute('aria-pressed') !== 'true') return
    const token = cycle
    const end = () => {
      if (token === cycle && !held) transition(false)
    }
    const wait = immediate ? 0 : 461 - (performance.now() - start)
    if (wait <= 0) end()
    else timer = window.setTimeout(end, wait)
  }
  button.onpointerdown = (e) => {
    if (e.button !== 0) return
    button.setPointerCapture(e.pointerId)
    press()
  }
  button.onpointerup = () => release()
  button.onpointercancel = () => release(true)
  button.onlostpointercapture = () => {
    if (held) release()
  }
  button.oncontextmenu = (e) => e.preventDefault()
  button.onclick = (e) => {
    if (e.detail === 0) {
      press()
      release()
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
    if (e.key.toLowerCase() === 'a') press()
  })
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 'a') release()
  })
  window.addEventListener('blur', () => release(true))
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) release(true)
  })
  return () => {
    if (!changing) return false
    const rpm = current()
    if (!held && rpm <= IDLE && button.getAttribute('aria-pressed') === 'false') changing = false
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm)
    return changing
  }
}
