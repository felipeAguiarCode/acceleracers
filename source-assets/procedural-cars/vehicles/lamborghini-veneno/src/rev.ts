import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 900
const LIMIT = 8500
const CUT_DEPTH = 184
const CUT_HZ = 11.15
const FULL_SWEEP = 1.23
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.62 + 0.97 * t)) * (1 - smooth(1.06, 1.75, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (t: number) => number

// Each oscillator cycle spans two crank revolutions. Twelve pressure
// pulses arrive 60° apart. Each six-cylinder bank has two three-way
// branches followed by a shared collector. The slight length mismatch
// between runners prevents perfect cancellation at lower orders.
function bankWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(181)
  const imag = new Float32Array(real.length)
  const pressure = bank
    ? [1.047, 0.919, 1.008, 0.951, 1.061, 1.026]
    : [0.957, 1.023, 0.986, 1.041, 0.931, 1.055]
  const lag = bank
    ? [0.003, -0.005, 0.004, -0.008, 0.007, -0.004]
    : [-0.004, 0.006, -0.002, 0.006, -0.005, 0.008]
  for (let n = 1; n < real.length; n++) {
    const weight = 1 / (1 + (n / 18.6) ** 1.81)
    for (const [cylinder, level] of pressure.entries()) {
      const phase = n * (((2 * cylinder + bank) * PI) / 6 + lag[cylinder])
      const branch = (cylinder + bank) % 2
      const reflection = phase + n * (0.096 + 0.027 * branch)
      const collector = phase + n * (0.232 - 0.024 * branch)
      const gain = level * weight
      real[n] += gain * (Math.cos(phase) - 0.385 * Math.cos(reflection) + 0.203 * Math.cos(collector))
      imag[n] += gain * (Math.sin(phase) - 0.385 * Math.sin(reflection) + 0.203 * Math.sin(collector))
    }
  }
  // Preserve a little shaft energy and the third crank order on
  // single-speaker playback. The dominant firing tone remains RPM / 10.
  imag[2] += 0.58
  real[3] += 0.28
  imag[6] += 1.95
  real[12] += 1.73
  imag[18] += 0.91
  real[24] += 0.76
  return ctx.createPeriodicWave(real, imag)
}

// The induction note builds alongside the exhaust as the throttles open.
// Its upper partials are intentionally stronger than those of the pipes.
function plenumWave(ctx: AudioContext) {
  const real = new Float32Array(97)
  const imag = new Float32Array(real.length)
  for (const [order, energy, phase] of [
    [6, 0.35, 0.69],
    [9, 0.071, -0.37],
    [12, 0.95, 1.02],
    [18, 0.455, 1.63],
    [24, 0.801, 0.97],
    [30, 0.258, -2.61],
    [36, 0.68, 2.17],
    [42, 0.159, 0.72],
    [48, 0.392, -0.072],
    [54, 0.074, -1.57],
    [60, 0.241, -1.57],
    [72, 0.125, 0.61],
    [84, 0.086, -0.75],
    [96, 0.056, 1.86],
  ]) {
    real[order] = energy * Math.cos(phase)
    imag[order] = energy * Math.sin(phase)
  }
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 6498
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
  const turbulence = noise.connect(filter(ctx, 'lowpass', 42, 0))
  const drift = scale(ctx, 244)
  turbulence.connect(drift)
  const wobble = scale(ctx, 3.3)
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
  const pipes = filter(ctx, 'lowpass', 755, 0.17)
  pipes.connect(pulse)
  const air = scale(ctx, 0.252)
  noise.connect(air)
  const induction = scale(ctx, 0)
  function exhaust(note: OscillatorNode, side: number) {
    const output = ctx.createStereoPanner()
    output.pan.value = side * 0.38
    output.connect(pipes)
    const delay = ctx.createDelay(0.01)
    delay.delayTime.value = side === 1 ? 0.00018 : 0.000081
    note
      .connect(delay)
      .connect(filter(ctx, 'peaking', 152 + side * 11, 1.44, 3.8))
      .connect(filter(ctx, 'peaking', 341 - side * 29, 1.76, 3.61))
      .connect(filter(ctx, 'peaking', 667 + side * 52, 1.9, 3.93))
      .connect(filter(ctx, 'peaking', 1481 - side * 74, 2.24, 2.21))
      .connect(scale(ctx, 0.795 + side * 0.04))
      .connect(output)
    const flow = scale(ctx, 0.124)
    note.connect(scale(ctx, 0.402)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', 745 + side * 132, 1.09))
      .connect(scale(ctx, 0.81))
      .connect(output)
    note.connect(scale(ctx, 0.198)).connect(air.gain)
  }
  exhaust(left, -1)
  exhaust(right, 1)
  const load = scale(ctx, 0)
  throat
    .connect(filter(ctx, 'peaking', 862, 2.02, 3.81))
    .connect(filter(ctx, 'peaking', 1630, 2.78, 3.31))
    .connect(filter(ctx, 'peaking', 2390, 2.33, 2.85))
    .connect(filter(ctx, 'lowpass', 5370, 0))
    .connect(load)
    .connect(pulse)
  throat.connect(scale(ctx, 0.173)).connect(air.gain)
  const intake = filter(ctx, 'bandpass', 700, 1.08)
  air.connect(intake).connect(induction)
  air
    .connect(filter(ctx, 'bandpass', 4210, 1.53))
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
  const reduceGain = scale(ctx, -0.506)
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
    0, 0.644, 0.337, -0.263, 0.066, -0.188, 0.095, 0.123, 0.071, -0.026, 0.029, -0.031,
  ])
  const imag = Float32Array.from([
    0, -0.118, -0.296, 0.352, 0.215, -0.06, 0.11, -0.056, 0.101, -0.042, -0.049, 0.024,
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
    const reed = filter(ctx, 'bandpass', 1260, 0.77)
    const bell = filter(ctx, 'peaking', 1155, 2.18, 2.32)
    const amp = scale(ctx, 0.14)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.036
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.263, 458],
      [0.007, 0.251, 561],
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
  // Short unsynchronised pressure bursts respond to a quick lift at
  // high rpm. They use the same compressor and room reflections.
  const overrun = scale(ctx, 0)
  const combustion = noise.connect(filter(ctx, 'lowpass', 2110, 0.18))
  combustion.connect(filter(ctx, 'bandpass', 581, 0.85)).connect(overrun)
  combustion
    .connect(filter(ctx, 'bandpass', 206, 1.08))
    .connect(scale(ctx, 2.24))
    .connect(overrun)
  overrun.connect(bus)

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
    schedule(engine.cutoff, (x) => 670 + (rise ? 733 + 4170 * x : 2100 * x))
    schedule(engine.level, (x) => (rise ? 0.341 + 0.723 * x : 0.082 + 0.173 * x))
    schedule(engine.plenum, (x) => {
      const opening = smooth(0.16, 0.73, x)
      const rolloff = smooth(0.88, 1, x)
      return rise ? 0.161 + 0.486 * opening - 0.094 * rolloff : 0.072 + 0.123 * x
    })
    schedule(engine.resonance, (x) => 703 + 1741 * x)
    schedule(engine.drift, (x) => 368 - 224 * smooth(0, 0.71, x))
    schedule(engine.wobble, (x) => 3.64 - 1.71 * smooth(0.08, 0.82, x))
    const pop = overrun.gain
    pop.cancelScheduledValues(start)
    pop.setValueAtTime(pop.value, start)
    pop.linearRampToValueAtTime(0, onset)
    if (!rise) {
      const lift = smooth(0.54, 0.97, speed(at(0)))
      for (const [delay, level, width] of [
        [0.05, 2.68, 0.113],
        [0.158, 1.07, 0.079],
        [0.304, 1.53, 0.111],
      ]) {
        const when = onset + delay
        pop.setValueAtTime(0, when)
        pop.linearRampToValueAtTime(lift * level, when + 0.003)
        pop.linearRampToValueAtTime(lift * level * 0.29, when + width * 0.236)
        pop.linearRampToValueAtTime(0, when + width)
      }
    }
    // Closed throttle coasts quietly through the lower resonances.
    schedule(
      bus.gain,
      (x, t) => (0.351 + 0.043 * x) * (rise ? 1 : 0.677 * (1 - smooth(0.975, 2.076, t))),
    )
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
    const wait = immediate ? 0 : 392 - (performance.now() - start)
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
