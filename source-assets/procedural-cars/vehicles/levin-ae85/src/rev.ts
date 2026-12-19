import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 800
const LIMIT = 6500
const FULL_SWEEP = 1.48
const WANDER_HZ = 3.1
const WANDER_RPM = 57
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.4 + 0.79 * t)) * (1 - smooth(1.26, 1.92, t))
const wander = (t: number) => {
  const angle = 2 * PI * WANDER_HZ * t
  return WANDER_RPM * (0.385 * (1 - Math.cos(angle)) + 0.115 * (1 - Math.cos(2 * angle)))
}
type RPMCurve = (time: number) => number

// The cam turns once per 720 crank degrees. Four unequal pressure pulses
// per cam turn give a firing frequency of RPM / 30. The much quieter
// intervening orders keep some of the putter at idle and on overrun.
function exhaustWave(ctx: AudioContext) {
  const real = new Float32Array(161)
  const imag = new Float32Array(real.length)
  const strengths = [1.015, 0.945, 1.074, 0.969]
  const delays = [0.002, -0.014, 0.006, 0.014]
  for (let n = 1; n < real.length; n++) {
    const band = 1 / (1 + (n / 13.7) ** 1.65)
    for (const [index, power] of strengths.entries()) {
      const phase = n * ((index * PI) / 2 + delays[index])
      const echo = phase + n * (0.125 + (index % 2) * 0.016)
      const gain = band * power
      real[n] += gain * (Math.cos(phase) - 0.46 * Math.cos(echo))
      imag[n] += gain * (Math.sin(phase) - 0.46 * Math.sin(echo))
    }
  }
  // The exhaust can's short pressure tail reinforces the low orders.
  imag[2] += 0.54
  real[4] += 2.04
  imag[4] -= 1.82
  imag[6] += 0.59
  imag[8] += 1.73
  real[12] -= 0.45
  return ctx.createPeriodicWave(real, imag)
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

// Intake pressure is offset from the hotter, faster exhaust pulses.
function airCleanerWave(ctx: AudioContext) {
  return harmonicWave(ctx, [
    [2, 0.16, -0.34],
    [4, 0.85, 0.74],
    [6, 0.13, 0.86],
    [8, 0.58, -1.4],
    [12, 0.88, 1.97],
    [16, 0.74, 0.52],
    [20, 0.61, -1.42],
    [24, 0.26, -2.31],
    [28, 0.32, 0.88],
    [32, 0.19, 0.14],
    [36, 0.12, -0.16],
    [40, 0.148, 2.28],
    [44, 0.14, -1.89],
    [48, 0.094, -1.24],
    [52, 0.067, 0.28],
    [56, 0.042, 0.33],
    [60, 0.051, -1.74],
  ])
}

function timingWave(ctx: AudioContext) {
  return harmonicWave(ctx, [
    [1, 0.11, 0.72],
    [2, 0.41, -0.2],
    [3, 0.14, 1.41],
    [4, 0.45, -2.21],
    [5, 0.057, 0.53],
    [8, 0.11, -0.79],
    [10, 0.074, 2.2],
    [12, 0.24, 0.89],
    [16, 0.09, -0.82],
    [18, 0.17, 2.77],
    [24, 0.096, 2.52],
    [26, 0.072, -1.58],
    [32, 0.079, -0.8],
    [36, 0.064, 1.38],
    [38, 0.032, 0.02],
  ])
}
function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 1452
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

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const combustion = scale(ctx, 1)
  combustion.connect(bus)
  const roughness = noise.connect(filter(ctx, 'lowpass', 39, 0))
  const jitter = scale(ctx, 314)
  roughness.connect(jitter)
  const flutter = scale(ctx, 3.7)
  roughness.connect(flutter)
  flutter.connect(combustion.gain)
  function voice(wave: PeriodicWave) {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(wave)
    osc.frequency.value = 0
    shaft.connect(osc.frequency)
    jitter.connect(osc.detune)
    return osc
  }
  const pipe = voice(exhaustWave(ctx))
  const intake = voice(airCleanerWave(ctx))
  const timing = voice(timingWave(ctx))

  // A small single tailpipe and a damped reflection from the silencer.
  const exhaust = pan(ctx, -0.17)
  const muffler = filter(ctx, 'lowpass', 550, 0.27)
  pipe
    .connect(filter(ctx, 'peaking', 119, 1.3, 4.65))
    .connect(filter(ctx, 'peaking', 248, 1.85, 3.52))
    .connect(filter(ctx, 'peaking', 535, 2.26, 2.9))
    .connect(filter(ctx, 'peaking', 966, 1.17, 1.88))
    .connect(muffler)
  muffler.connect(exhaust)
  const reflection = ctx.createDelay(0.01)
  reflection.delayTime.value = 0.00635
  muffler
    .connect(reflection)
    .connect(filter(ctx, 'lowpass', 780, 0))
    .connect(scale(ctx, 0.184))
    .connect(exhaust)
  const rasp = scale(ctx, 0.128)
  pipe.connect(scale(ctx, 0.519)).connect(rasp.gain)
  noise
    .connect(rasp)
    .connect(filter(ctx, 'bandpass', 645, 0.92))
    .connect(scale(ctx, 0.89))
    .connect(exhaust)
  exhaust.connect(scale(ctx, 1.41)).connect(combustion)

  // A second, slightly separated voice comes from the air cleaner at
  // the front. Opening the carburettor adds hiss above the throat tone.
  const throat = scale(ctx, 0)
  const airbox = pan(ctx, 0.23)
  intake
    .connect(filter(ctx, 'peaking', 398, 1.66, 4.92))
    .connect(filter(ctx, 'peaking', 811, 2.1, 3.42))
    .connect(filter(ctx, 'peaking', 1424, 1.56, 2.89))
    .connect(filter(ctx, 'lowpass', 3100, 0))
    .connect(throat)
    .connect(airbox)
  const venturi = filter(ctx, 'bandpass', 1080, 1.36)
  const airflow = scale(ctx, 0.218)
  const rush = scale(ctx, 0)
  intake.connect(scale(ctx, 0.262)).connect(airflow.gain)
  noise.connect(airflow).connect(venturi).connect(rush)
  airflow
    .connect(filter(ctx, 'bandpass', 3620, 1.91))
    .connect(scale(ctx, 0.43))
    .connect(rush)
  rush.connect(airbox)
  airbox.connect(combustion)

  // The belt and valvetrain are still audible with the throttle shut.
  const mechanism = scale(ctx, 0)
  timing.connect(filter(ctx, 'highpass', 74, 0.13)).connect(mechanism)
  const taps = scale(ctx, 0.118)
  timing.connect(scale(ctx, 0.44)).connect(taps.gain)
  noise
    .connect(taps)
    .connect(filter(ctx, 'bandpass', 2450, 1.95))
    .connect(mechanism)
  mechanism.connect(pan(ctx, 0.14)).connect(bus)
  const start = ctx.currentTime + 0.006
  for (const node of [shaft, pipe, intake, timing]) node.start(start)
  return {
    hz: shaft.offset,
    drift: jitter.gain,
    wobble: flutter.gain,
    cutoff: muffler.frequency,
    throat: throat.gain,
    resonance: venturi.frequency,
    flow: rush.gain,
    timing: mechanism.gain,
    steady: setWander(ctx, shaft),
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
    const reed = filter(ctx, 'bandpass', 1140, 0.81)
    const bell = filter(ctx, 'peaking', 973, 1.81, 2.62)
    const amp = scale(ctx, 0.14)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.036
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.242, 397],
      [0.007, 0.235, 490],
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
  tone.connect(comp).connect(scale(ctx, 0.88)).connect(ctx.destination)
  // Two quiet, spectrally damped reflections give the close-up mix depth.
  // No feedback or long reverb tail, even when the user blips the throttle.
  const reflected = tone.connect(filter(ctx, 'lowpass', 2900, 0))
  for (const [time, gain, direction] of [
    [0.0134, 0.107, -0.54],
    [0.0258, 0.071, 0.58],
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
  noise.connect(filter(ctx, 'bandpass', 178, 1.02)).connect(burble)
  noise
    .connect(filter(ctx, 'bandpass', 347, 0.96))
    .connect(scale(ctx, 0.64))
    .connect(burble)
  burble.connect(bus)
  return (rise: boolean, at: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.4)
    const start = ctx.currentTime
    const onset = start + 0.014
    const schedule = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 111; i++) {
        const t = i * 0.02
        const x = rise && t >= duration ? 1 : speed(at(t))
        param.linearRampToValueAtTime(get(x, t), onset + t)
      }
    }
    engine.steady(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x) => 544 + (rise ? 268 + 2072 * x : 1081 * x))
    schedule(engine.throat, (x) =>
      rise ? 0.24 + 0.41 * smooth(0.08, 0.68, x) - 0.094 * smooth(0.84, 1, x) : 0.07 + 0.08 * x,
    )
    schedule(engine.resonance, (x) => 722 + 1212 * x)
    schedule(engine.flow, (x, t) =>
      rise ? 0.244 + 0.62 * x + 0.236 * Math.exp(-8 * t) : 0.109 + 0.16 * x,
    )
    schedule(engine.timing, (x) => 0.215 + 0.071 * x + (rise ? 0 : 0.168 * x))
    schedule(engine.drift, (x) => 531 - 329 * smooth(0, 0.8, x))
    schedule(engine.wobble, (x) => 4.29 - 2.07 * smooth(0.08, 0.82, x))
    schedule(
      bus.gain,
      (x, t) => (0.403 + 0.068 * x) * (rise ? 1 : 0.713 * (1 - smooth(1.028, 2.152, t))),
    )
    // Brief, muted pressure fluctuations on a fast lift.
    const pop = burble.gain
    const initial = pop.value
    pop.cancelScheduledValues(start)
    pop.setValueAtTime(initial, start)
    pop.linearRampToValueAtTime(0, onset)
    if (!rise) {
      const amount = smooth(0.37, 0.92, speed(at(0)))
      for (const [offset, gain] of [
        [0.062, 0.986],
        [0.173, 0.548],
        [0.321, 0.447],
      ]) {
        const time = onset + offset
        pop.setValueAtTime(0, time)
        pop.linearRampToValueAtTime(gain * amount, time + 0.012)
        pop.linearRampToValueAtTime(0, time + 0.099)
      }
    }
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
            mix(from, LIMIT, h * (0.82 + h * (0.98 - 0.8 * h))) - (h === 1 ? wander(t - duration) : 0)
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
    const wait = immediate ? 0 : 430 - (performance.now() - start)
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
