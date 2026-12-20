import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 1050
const LIMIT = 10000
const LOAD_THRESHOLD = 3710
const CUT_DEPTH = 162
const CUT_HZ = 13.52
const MIN_BLIP = 376
let racing = false
let retune: (() => void) | undefined

export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const intakeLevel = (x: number) =>
  smooth(LOAD_THRESHOLD - 1700, LOAD_THRESHOLD + 1650, mix(IDLE, LIMIT, x))
const decay = (t: number) => Math.exp(-t * (2.14 + 1.298 * t)) * (1 - smooth(1.113, 1.527, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)

type RPMCurve = (t: number) => number

// The four stroke inline-four fires at twice the crank frequency. The
// oscillator runs at cam speed, so order four carries the main exhaust pulse.
// A small timing variation on each runner keeps the idle from sounding static.
function headerWave(ctx: AudioContext) {
  const real = new Float32Array(113)
  const imag = new Float32Array(real.length)
  const pulses = [1.03, 0.982, 0.968, 1.022]
  const lag = [0.0028, -0.0031, -0.0013, 0.0045]
  for (let n = 1; n < real.length; n++) {
    const envelope = (1 - Math.exp(-0.513 * n)) / (1 + (n / 16.15) ** 2.13)
    for (let i = 0; i < 4; i++) {
      const phase = n * ((i * PI) / 2 + lag[i])
      const reflected = phase + n * (0.168 + 0.009 * i)
      const level = envelope * pulses[i]
      real[n] += level * (Math.cos(phase) - 0.408 * Math.cos(reflected))
      imag[n] += level * (Math.sin(phase) - 0.408 * Math.sin(reflected))
    }
  }
  real[2] += 0.278
  imag[4] += 2.42
  real[8] += 1.26
  imag[12] -= 0.419
  imag[16] += 0.813
  return ctx.createPeriodicWave(real, imag)
}

// Resonance of the intake runners and the common surge tank.
function plenumWave(ctx: AudioContext) {
  const real = new Float32Array(65)
  const imag = new Float32Array(real.length)
  for (const [order, energy, phase] of [
    [2, 0.17, 0.95],
    [4, 1.119, -0.117],
    [8, 0.92, 1.04],
    [12, 0.891, -0.92],
    [16, 0.533, -1.59],
    [20, 0.254, 2.29],
    [24, 0.676, -0.39],
    [28, 0.19, 0.28],
    [32, 0.33, -1.94],
    [36, 0.28, -2.67],
    [40, 0.175, 1.79],
    [44, 0.16, 0.61],
    [48, 0.115, -1.5],
    [56, 0.09, 2.5],
    [64, 0.062, -2.51],
  ]) {
    real[order] = Math.cos(phase) * energy
    imag[order] = Math.sin(phase) * energy
  }
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 2017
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

// A single compressor on the exhaust side and a recirculation valve.
function createTurbo(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const rotor = ctx.createOscillator()
  const whine = scale(ctx, 0)
  const output = ctx.createStereoPanner()
  output.pan.value = -0.252
  output.connect(bus)
  noise
    .connect(filter(ctx, 'lowpass', 58, 0.42))
    .connect(scale(ctx, 337))
    .connect(rotor.detune)
  rotor.connect(whine).connect(output)
  rotor.start()
  const air = filter(ctx, 'bandpass', 1480, 2.93)
  const spool = scale(ctx, 0)
  noise.connect(air).connect(spool).connect(output)
  const valve = filter(ctx, 'bandpass', 1320, 1.47)
  const vent = scale(ctx, 0)
  noise.connect(valve).connect(vent)
  noise
    .connect(filter(ctx, 'bandpass', 5124, 1.13))
    .connect(scale(ctx, 0.225))
    .connect(vent)
  vent.connect(output)
  return {
    pitch: rotor.frequency,
    whine: whine.gain,
    rush: air.frequency,
    spool: spool.gain,
    release: vent.gain,
    bypass: valve.frequency,
  }
}

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  // The header and intake share a crank clock, including fine variations
  // in combustion timing. All pitch and level controls run at audio rate.
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const pulse = scale(ctx, 0.94)
  const turbulence = filter(ctx, 'lowpass', 44, 0)
  noise.connect(turbulence)
  const drift = turbulence.connect(scale(ctx, 178))
  turbulence.connect(scale(ctx, 2.54)).connect(pulse.gain)
  pulse.connect(bus)

  function voice(wave: PeriodicWave) {
    const source = ctx.createOscillator()
    source.setPeriodicWave(wave)
    source.frequency.value = 0
    shaft.connect(source.frequency)
    drift.connect(source.detune)
    return source
  }
  const exhaustTone = voice(headerWave(ctx))
  const combustion = scale(ctx, 0.947)
  exhaustTone.connect(combustion)
  // Short, high-pitched mesh noise from the sequential transmission.
  const gear = ctx.createOscillator()
  gear.frequency.value = 0
  shaft.connect(scale(ctx, 22)).connect(gear.frequency)
  drift.connect(gear.detune)
  gear.setPeriodicWave(
    ctx.createPeriodicWave(
      new Float32Array([0, 0.67, 0.22, -0.1]),
      new Float32Array([0, 0.32, -0.24, 0.09]),
    ),
  )
  const mesh = scale(ctx, 0)
  gear
    .connect(filter(ctx, 'highpass', 460, 0))
    .connect(mesh)
    .connect(pulse)

  const intakeTone = voice(plenumWave(ctx))
  const tail = ctx.createStereoPanner()
  const airbox = ctx.createStereoPanner()
  tail.pan.value = -0.117
  airbox.pan.value = 0.186
  tail.connect(pulse)
  airbox.connect(pulse)

  // Resonances stay fixed while the harmonics of the motor sweep through
  // them. Exhaust sound rolls off more rapidly with the throttle closed.
  const exhaust = filter(ctx, 'lowpass', 450, -0.7)
  combustion
    .connect(filter(ctx, 'peaking', 172, 1.7, 2.83))
    .connect(filter(ctx, 'peaking', 387, 1.45, 3.67))
    .connect(filter(ctx, 'peaking', 738, 1.93, 3.32))
    .connect(filter(ctx, 'peaking', 1718, 2.06, 3.05))
    .connect(exhaust)
    .connect(tail)

  // Pulsed induction noise and the resonant growl have independent
  // envelopes. Airbox roar dies quickly on lift-off while the rpm falls.
  const load = scale(ctx, 0)
  intakeTone
    .connect(filter(ctx, 'peaking', 973, 2.2, 3.65))
    .connect(filter(ctx, 'peaking', 2592, 1.87, 3.43))
    .connect(load)
    .connect(airbox)
  const airflow = scale(ctx, 0.26)
  const induction = scale(ctx, 0)
  const intake = filter(ctx, 'bandpass', 900, 1.08)
  noise.connect(airflow)
  intakeTone.connect(scale(ctx, 0.166)).connect(airflow.gain)
  combustion.connect(scale(ctx, 0.147)).connect(airflow.gain)
  airflow.connect(intake).connect(induction)
  airflow
    .connect(filter(ctx, 'bandpass', 3940, 1.6))
    .connect(scale(ctx, 0.32))
    .connect(induction)
  induction.connect(airbox)

  const ignition = ctx.currentTime + 0.006
  shaft.start(ignition)
  intakeTone.start(ignition)
  exhaustTone.start(ignition)
  gear.start(ignition)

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
    mesh: mesh.gain,
    cutoff: exhaust.frequency,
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
    const reed = filter(ctx, 'bandpass', 735, 0.51)
    const bell = filter(ctx, 'peaking', 875, 1.29, 1.15)
    const amp = scale(ctx, 0.134)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.034
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.208, 442],
      [0.006, 0.22, 533],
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
  comp.threshold.value = -13.5
  comp.knee.value = 9
  comp.ratio.value = 5.1
  comp.attack.value = 0.002
  comp.release.value = 0.11
  const tone = bus.connect(filter(ctx, 'highpass', 26, 0))
  tone.connect(comp).connect(scale(ctx, 0.75)).connect(ctx.destination)
  // Two quiet, spectrally damped reflections give the close-up mix depth.
  // No feedback or long reverb tail, even when the user blips the throttle.
  const reflected = tone.connect(filter(ctx, 'lowpass', 2900, 0))
  for (const [time, gain, direction] of [
    [0.017, 0.105, -0.54],
    [0.026, 0.072, 0.58],
  ]) {
    const delay = ctx.createDelay(0.03)
    delay.delayTime.value = time
    const pan = ctx.createStereoPanner()
    pan.pan.value = direction
    reflected.connect(delay).connect(scale(ctx, gain)).connect(pan).connect(comp)
  }
  const noise = createNoise(ctx)
  const engine = createEngine(ctx, bus, noise)
  const turbo = createTurbo(ctx, bus, noise)
  // A quiet inverter carrier accompanies initial throttle application.
  const carrier = ctx.createOscillator()
  const assist = scale(ctx, 0)
  carrier.setPeriodicWave(
    ctx.createPeriodicWave(new Float32Array([0, 0.89, 0, 0.167]), new Float32Array([0, 0, 0.3, 0])),
  )
  carrier.connect(assist).connect(bus)
  carrier.start()
  const overrun = scale(ctx, 0)
  for (const [hz, level] of [
    [146, 1.04],
    [349, 0.68],
    [1190, 0.38],
  ]) {
    noise
      .connect(filter(ctx, 'bandpass', hz, 1.14))
      .connect(scale(ctx, level))
      .connect(overrun)
  }
  overrun.connect(bus)

  return (rise: boolean, at: RPMCurve, duration: number) => {
    const track = racing
    revving = rise
    playFor(ctx, rise ? 0 : 2.45)
    const start = ctx.currentTime
    const load = speed(at(0))
    const onset = start + 0.014
    // Inertial compressor speed follows engine load with a short lag. Keep the
    // instantaneous pitch through a lift and any subsequent second press.
    const initialSpool = clamp((turbo.pitch.value - 719 - 232 * load) / 1810) ** (1 / 0.75)
    const pressure = initialSpool ** 1.15
    let spool = initialSpool
    const frame = Array.from({ length: 235 }, (_, i) => {
      const t = i * 0.01
      const x = rise && t >= duration ? 1 : speed(at(t))
      const target = rise ? smooth(0.114, 0.723, x) : 0
      if (i)
        spool += (target - spool) * (1 - Math.exp(-0.01 / (rise ? (track ? 0.097 : 0.161) : 0.376)))
      return { t, x, spool }
    })
    const schedule = (param: AudioParam, get: (x: number, t: number, p: number) => number) => {
      let initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i < frame.length; i++) {
        const { t, x, spool: p } = frame[i]
        const value = get(x, t, p)
        const next = frame[i + 1]
        if (i > 0 && initial === value && (!next || get(next.x, next.t, next.spool) === value))
          continue
        param.linearRampToValueAtTime(value, onset + t)
        initial = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)

    schedule(
      engine.mesh,
      (x, t) =>
        (0.012 + (track ? 0.076 : 0.045) * x) * (rise ? 1 : 0.22 + 0.78 * Math.exp(-t * 10.6)),
    )
    // Airflow opens up the upper partials sharply above the torque plateau.
    schedule(
      engine.cutoff,
      (x) => 538 + (rise ? 658 + (track ? 2960 : 2210) * x + 1090 * intakeLevel(x) : 1590 * x),
    )
    schedule(engine.level, (x, t) =>
      rise
        ? (0.235 + 0.312 * x + 0.48 * intakeLevel(x) + 0.39 * Math.exp(-10 * t)) *
          (track ? 1.26 : 0.96)
        : 0.063 + 0.13 * x,
    )
    schedule(engine.plenum, (x) =>
      rise
        ? 0.078 + (track ? 0.316 : 0.24) * x + (track ? 0.806 : 0.621) * intakeLevel(x)
        : 0.029 + 0.064 * x,
    )
    schedule(engine.resonance, (x) => (track ? 914 : 742) + 916 * x + 394 * intakeLevel(x))
    schedule(carrier.frequency, (x) => 186 + 1434 * x)
    schedule(assist.gain, (x, t, p) =>
      rise ? (0.037 + 0.021 * x) * (1 - 0.67 * p) : 0.026 * Math.exp(-3.1 * t),
    )
    // The recirculation valve opens as soon as the throttle is released.
    // Low pressure releases fade quietly, high boost causes flutter.
    const pulse = (t: number) => {
      if (rise) return 0
      const phase = 3.68 * (1 - Math.exp(-4.19 * t)) + 3.92 * t
      return (0.5 + 0.5 * Math.cos(2 * PI * phase)) ** 1.74
    }
    const flutter = track ? 1 : 0.413
    schedule(
      turbo.pitch,
      (x, t, p) => 719 + 1810 * p ** 0.75 + 232 * x - p * 352 * flutter * pulse(t),
    )
    schedule(
      turbo.whine,
      (x, t, p) =>
        p ** 1.28 *
        (rise ? (track ? 0.032 : 0.024) + 0.011 * x : 0.014 + 0.049 * flutter * pulse(t)),
    )
    schedule(turbo.rush, (x, t, p) => 919 + 1721 * p + 435 * x + p * 425 * flutter * pulse(t))
    schedule(
      turbo.spool,
      (_, t, p) => p * (rise ? (track ? 0.317 : 0.246) : 0.138 + 0.252 * flutter * pulse(t)),
    )
    schedule(
      turbo.bypass,
      (_, t) => 725 + pressure * (1913 + 1021 * flutter * pulse(t)) * Math.exp(-3.72 * t),
    )
    schedule(turbo.release, (_, t) => {
      if (rise) return 0
      const vent =
        (track ? 1.21 + 2.93 * pulse(t) : 2.021 + 0.72 * pulse(t)) *
        Math.exp(-(track ? 4.69 : 5.024) * t)
      return pressure * smooth(0, 0.032, t) * vent
    })
    schedule(
      bus.gain,
      (x, t) => (0.451 + 0.034 * x) * (rise ? 1 : 0.794 * (1 - smooth(0.76, 1.91, t))),
    )
    // The pop amplitude depends on the speed at release. Rolling off a
    // light throttle produces a quiet burble instead of loud bangs.
    schedule(overrun.gain, (_, t) => {
      if (rise || load < 0.22) return 0
      const pop = (time: number) =>
        smooth(time - 0.01, time, t) * Math.exp(-Math.max(0, t - time) * 35)
      const tail = track ? 1.39 * pop(0.16) + 1.12 * pop(0.39) + 0.66 * pop(0.53) : 0
      return (
        smooth(0.22, 0.97, load) *
        ((track ? 2.1 : 1.12) * pop(0.09) + 0.851 * pop(0.27) + 0.294 * pop(0.45) + tail)
      )
    })
  }
}

export function createThrottle(
  button: HTMLElement,
  redraw: () => void,
  update?: (rpm: number, load: number) => void,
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
    const duration = Math.max(0.045, (racing ? 1.219 : 1.539) * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (0.819 + h * (0.698 - 0.517 * h))) -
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
    const rpm = current()
    if (!inputs.size && rpm <= IDLE && button.getAttribute('aria-pressed') === 'false')
      changing = false
    button.toggleAttribute(
      'data-limit',
      rpm >= LIMIT - CUT_DEPTH && button.getAttribute('aria-pressed') === 'true',
    )
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update?.(Math.round(rpm), speed(rpm))
    return changing
  }
}
