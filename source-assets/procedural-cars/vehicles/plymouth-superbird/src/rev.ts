import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 6400
const CUT_DEPTH = 188
const CUT_HZ = 7.7
const FULL_SWEEP = 1.69
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.32 + 0.85 * t)) * (1 - smooth(1.33, 1.94, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (t: number) => number

// Each wavetable is one 720° crank cycle. Adjacent firings are 90° apart,
// but each separate exhaust has unequal 90°, 180° and 270° gaps.
const FIRING_ORDER = [1, 8, 4, 3, 6, 5, 7, 2]
const ENERGY = [1.072, 0.917, 0.894, 1.103, 1.042, 1.113, 0.981, 0.953]
const ARRIVAL = [0.012, 0.033, 0.007, 0.027, 0.005, 0.002, -0.024, -0.028]
function bankWave(ctx: AudioContext, left: boolean) {
  const real = new Float32Array(129)
  const imag = new Float32Array(real.length)
  for (let n = 1; n < real.length; n++) {
    const envelope = (1 - Math.exp(-0.48 * n)) / (1 + (n / 10.1) ** 1.62)
    for (const [event, cylinder] of FIRING_ORDER.entries()) {
      if (Boolean(cylinder % 2) !== left) continue
      const phase = n * ((event * PI) / 4 + ARRIVAL[cylinder - 1])
      const energy = ENERGY[cylinder - 1] * envelope
      // The primary positive pulse is followed by a rarefaction.
      const back = phase + n * (left ? 0.12 : 0.137)
      real[n] += energy * (Math.cos(phase) - 0.44 * Math.cos(back))
      imag[n] += energy * (Math.sin(phase) - 0.44 * Math.sin(back))
    }
  }
  // Some energy coupled directly from the block and accessories.
  imag[2] += 0.84
  imag[4] += 0.56
  return ctx.createPeriodicWave(real, imag)
}

// Intake roar is centred. Odd orders of the two exhausts can partially
// cancel in a mono fold-down, so this voice retains their roughness.
function manifoldWave(ctx: AudioContext) {
  const real = new Float32Array(81)
  const imag = new Float32Array(real.length)
  for (const [order, energy, phase] of [
    [3, 0.72, 0.76],
    [5, 0.84, -0.51],
    [8, 0.49, 1.26],
    [11, 0.32, 2.01],
    [13, 0.23, 2.11],
    [16, 0.66, 0.36],
    [19, 0.22, 1.79],
    [21, 0.19, -1.93],
    [24, 0.57, -0.91],
    [32, 0.48, 0.68],
    [40, 0.27, -1.55],
    [48, 0.24, 1.03],
    [56, 0.16, 2.59],
    [64, 0.12, -2.45],
    [72, 0.11, 1.5],
    [80, 0.08, 0.97],
  ]) {
    real[order] = energy * Math.cos(phase)
    imag[order] = energy * Math.sin(phase)
  }
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 426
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
  // Uneven combustion cycles are most pronounced at idle. Use correlated
  // modulation to keep both banks phase-locked throughout a throttle blip.
  const turbulence = noise.connect(filter(ctx, 'lowpass', 30, 0))
  const drift = scale(ctx, 360)
  const wobble = scale(ctx, 4.9)
  turbulence.connect(drift)
  turbulence.connect(wobble)
  wobble.connect(pulse.gain)
  const ignition = ctx.currentTime + 0.006
  shaft.start(ignition)
  function voice(wave: PeriodicWave) {
    const source = ctx.createOscillator()
    source.setPeriodicWave(wave)
    source.frequency.value = 0
    shaft.connect(source.frequency)
    drift.connect(source.detune)
    source.start(ignition)
    return source
  }
  const left = voice(bankWave(ctx, true))
  const right = voice(bankWave(ctx, false))
  const throat = voice(manifoldWave(ctx))
  const pipes = filter(ctx, 'lowpass', 519, -0.2)
  pipes.connect(pulse)
  const air = scale(ctx, 0.263)
  noise.connect(air)
  const induction = scale(ctx, 0)
  // Collector and tailpipe lengths stay fixed while engine orders sweep
  // past their resonances. Use different voicing and stereo position.
  function exhaust(note: OscillatorNode, side: number) {
    const output = ctx.createStereoPanner()
    output.pan.value = side * 0.66
    output.connect(pipes)
    const delay = ctx.createDelay(0.01)
    delay.delayTime.value = side === 1 ? 0.00072 : 0.0001
    note
      .connect(delay)
      .connect(filter(ctx, 'peaking', 88 + side * 3, 1.69, 4.1))
      .connect(filter(ctx, 'peaking', 177 + side * 8, 1.87, 3.77))
      .connect(filter(ctx, 'peaking', 381 + side * 17, 1.6, 2.67))
      .connect(filter(ctx, 'peaking', 731 - side * 23, 2.1, 2))
      .connect(scale(ctx, 0.91 + side * 0.049))
      .connect(output)
    // Air moving through each muffler breathes with its own exhaust pulses.
    const flow = scale(ctx, 0.154)
    note.connect(scale(ctx, 0.403)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', 473 + side * 98, 0.91))
      .connect(scale(ctx, 0.84))
      .connect(output)
    note.connect(scale(ctx, 0.232)).connect(air.gain)
  }
  exhaust(left, -1)
  exhaust(right, 1)
  const load = scale(ctx, 0)
  throat
    .connect(filter(ctx, 'peaking', 478, 1.68, 3.39))
    .connect(filter(ctx, 'peaking', 1032, 1.78, 2.88))
    .connect(filter(ctx, 'lowpass', 3280, 0))
    .connect(load)
    .connect(pulse)
  throat.connect(scale(ctx, 0.177)).connect(air.gain)
  const intake = filter(ctx, 'bandpass', 700, 1.08)
  air.connect(intake).connect(induction)
  air
    .connect(filter(ctx, 'bandpass', 2890, 1.81))
    .connect(scale(ctx, 0.37))
    .connect(induction)
  induction.connect(pulse)
  // A looping audio-rate control signal continues the limiter beyond the
  // acceleration sweep, even if the WebGL frame rate drops.
  const cycle = ctx.createBuffer(1, 1024, ctx.sampleRate)
  const shape = cycle.getChannelData(0)
  for (let i = 0; i < shape.length; i++) shape[i] = limiter(i / (shape.length * CUT_HZ))
  const reducePitch = scale(ctx, -CUT_DEPTH / 120)
  reducePitch.connect(shaft.offset)
  const reduceGain = scale(ctx, -0.531)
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
  // Reedy single-diaphragm tone with a strong second harmonic.
  const real = Float32Array.from([
    0, 0.76, 0.26, -0.34, 0.11, -0.23, 0.075, 0.06, 0.09, -0.034, 0.018, -0.015,
  ])
  const imag = Float32Array.from([
    0, 0.08, -0.22, 0.27, 0.16, -0.03, 0.13, -0.059, 0.017, 0.035, -0.029, 0.043,
  ])
  return ctx.createPeriodicWave(real, imag)
}
export function beep() {
  if (typeof AudioContext === 'undefined' || performance.now() - lastHorn < 421) return
  try {
    const ctx = soundContext()
    playFor(ctx, 0.625)
    lastHorn = performance.now()
    const wave = hornWave(ctx)
    const base = ctx.currentTime + 0.006
    const reed = filter(ctx, 'bandpass', 1470, 0.68)
    const bell = filter(ctx, 'peaking', 1040, 2.44, 3.1)
    const amp = scale(ctx, 0.22)
    const wall = ctx.createDelay(0.049)
    wall.delayTime.value = 0.036
    reed.connect(bell).connect(amp).connect(ctx.destination)
    amp.connect(wall).connect(scale(ctx, 0.12)).connect(ctx.destination)
    for (const [offset, duration, freq] of [
      [0, 0.132, 506],
      [0.196, 0.173, 510],
    ]) {
      const start = base + offset
      const stop = start + duration
      const note = ctx.createOscillator()
      note.setPeriodicWave(wave)
      const f = note.frequency
      f.setValueAtTime(freq * 0.889, start)
      f.exponentialRampToValueAtTime(freq * 1.016, start + 0.012)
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
  const tone = bus.connect(filter(ctx, 'highpass', 26, 0))
  tone.connect(comp).connect(ctx.destination)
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
  const overrun = scale(ctx, 0)
  noise
    .connect(filter(ctx, 'bandpass', 264, 1.51))
    .connect(overrun)
    .connect(bus)

  return (rise: boolean, at: RPMCurve, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.45)
    const start = ctx.currentTime
    const load = speed(at(0))
    const onset = start + 0.014
    const schedule = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 117; i++) {
        const t = i * 0.02
        const x = rise && t >= duration ? 1 : speed(at(t))
        param.linearRampToValueAtTime(get(x, t), onset + t)
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x) => 479 + (rise ? 807 + 2439 * x : 1312 * x))
    schedule(engine.level, (x) => (rise ? 0.41 + 0.723 * x : 0.098 + 0.174 * x))
    schedule(engine.plenum, (x) => (rise ? 0.195 + 0.397 * x : 0.067 + 0.076 * x))
    schedule(engine.resonance, (x) => 418 + 806 * x)
    schedule(engine.drift, (x) => 710 - 423 * smooth(0, 0.61, x))
    schedule(engine.wobble, (x) => 5.79 - 3.04 * smooth(0.08, 0.82, x))
    schedule(bus.gain, (x, t) => (0.38 + 0.028 * x) * (rise ? 1 : 0.79 * (1 - smooth(1.06, 2.248, t))))
    // Three soft, asymmetric exhaust pops on lift-off from high rpm.
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const puff = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        load ** 1.7 *
        (1.06 * puff(0.084, 0.039) + 0.689 * puff(0.23, 0.059) + 0.496 * puff(0.408, 0.051))
      )
    })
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
            mix(from, LIMIT, h * (0.77 + h * (0.656 - 0.426 * h))) -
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
    const wait = immediate ? 0 : 497 - (performance.now() - start)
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
