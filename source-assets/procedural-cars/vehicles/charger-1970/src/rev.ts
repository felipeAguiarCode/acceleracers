import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 6400
const CUT_DEPTH = 188
const CUT_HZ = 7.7
const MIN_BLIP = 435
let racing = false
let retune: (() => void) | undefined

export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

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

// The belt locks the two three-lobe rotors to crank speed. Feed them
// from the same source as the exhaust so the limiter also bends the whine.
function createBlower(ctx: AudioContext, shaft: ConstantSourceNode, air: GainNode, bus: GainNode) {
  const rotor = ctx.createOscillator()
  const harmonics = [0, 0.36, 0.74, 0.52, 0.22, 0.085, 0.12]
  const real = Float32Array.from(harmonics, (a, i) => a * Math.cos(i * i * 1.1))
  const imag = Float32Array.from(harmonics, (a, i) => a * Math.sin(i * i * 1.1))
  rotor.setPeriodicWave(ctx.createPeriodicWave(real, imag))
  rotor.frequency.value = 0
  // Shaft frequency is one complete four-stroke cycle, or two revolutions.
  const rotorDrive = shaft.connect(scale(ctx, 2 * 1.12))
  rotorDrive.connect(scale(ctx, 6)).connect(rotor.frequency)
  const gear = ctx.createOscillator()
  gear.frequency.value = 0
  rotorDrive.connect(scale(ctx, 21)).connect(gear.frequency)
  const flutter = scale(ctx, 0.93)
  air
    .connect(filter(ctx, 'lowpass', 92, 0))
    .connect(scale(ctx, 4.8))
    .connect(flutter.gain)
  const whine = scale(ctx, 0)
  rotor.connect(flutter)
  gear.connect(scale(ctx, 0.196)).connect(flutter)
  flutter
    .connect(filter(ctx, 'highpass', 395, 0))
    .connect(filter(ctx, 'lowpass', 4350, 0))
    .connect(whine)
    .connect(bus)
  // Pulsed air hissing through the intake softens the geared harmonics.
  const breath = scale(ctx, 0.685)
  rotor.connect(scale(ctx, 0.4)).connect(breath.gain)
  air
    .connect(breath)
    .connect(filter(ctx, 'bandpass', 2176, 0.91))
    .connect(scale(ctx, 1.95))
    .connect(whine)
  gear.start()
  rotor.start()
  return whine.gain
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
  const blower = createBlower(ctx, shaft, air, bus)
  const header = scale(ctx, 0)
  header.connect(pulse)
  // A separate, lightly saturated short-pipe path carries the sharper
  // bark of the modified car. The original tailpipe resonances remain.
  const softClip = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(3.1 * (i / 1024 - 1)))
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
    const shaper = ctx.createWaveShaper()
    shaper.curve = softClip
    shaper.oversample = '2x'
    const direct = ctx.createStereoPanner()
    direct.pan.value = side * 0.45
    note
      .connect(shaper)
      .connect(filter(ctx, 'peaking', 203 + side * 12, 1.14, 4.3))
      .connect(filter(ctx, 'lowpass', 1683 + side * 99, -1.8))
      .connect(direct)
      .connect(header)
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
    header: header.gain,
    blower,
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
      [0, 0.234, 398],
      [0.006, 0.231, 487],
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
    const movie = racing
    revving = rise
    playFor(ctx, rise ? 0 : 2.45)
    const start = ctx.currentTime
    const load = speed(at(0))
    const onset = start + 0.014
    const schedule = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 234; i++) {
        const t = i * 0.01
        const x = rise && t >= duration ? 1 : speed(at(t))
        param.linearRampToValueAtTime(get(x, t), onset + t)
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x) => 463 + (rise ? 623 + (movie ? 2588 : 1902) * x : 1061 * x))
    schedule(engine.header, (x) => (movie ? (rise ? 0.204 + 0.175 * x : 0.169 + 0.085 * x) : 0))
    schedule(engine.blower, (x, t) => {
      if (!movie) return 0
      const level = 0.026 + 0.168 * smooth(0.024, 0.91, x)
      return level * (rise ? 1 : 0.31 + 0.69 * Math.exp(-t * 7.9))
    })
    schedule(engine.level, (x, t) =>
      rise ? 0.27 + 0.569 * x + 0.66 * Math.exp(-12 * t) : 0.091 + 0.165 * x,
    )
    schedule(engine.plenum, (x) => (rise ? 0.187 + 0.413 * x : 0.067 + 0.082 * x))
    schedule(engine.resonance, (x) => (movie ? 675 : 418) + 766 * x)
    schedule(engine.drift, (x) => 755 - 560 * smooth(0, 0.65, x))
    schedule(engine.wobble, (x) => 5.39 - 3.27 * smooth(0.08, 0.82, x))
    schedule(
      bus.gain,
      (x, t) => (0.404 + 0.037 * x) * (rise ? 1 : 0.79 * (1 - smooth(1.06, 2.248, t))),
    )
    // The pop amplitude depends on the speed at release. Rolling off a
    // light throttle produces a quiet burble instead of loud bangs.
    schedule(overrun.gain, (_, t) => {
      if (rise || load < 0.22) return 0
      const pop = (time: number) =>
        smooth(time - 0.01, time, t) * Math.exp(-Math.max(0, t - time) * 35)
      const tail = movie ? 1.39 * pop(0.16) + 1.12 * pop(0.39) + 0.66 * pop(0.53) : 0
      return (
        smooth(0.22, 0.97, load) *
        ((movie ? 2.1 : 1.12) * pop(0.09) + 0.851 * pop(0.27) + 0.294 * pop(0.45) + tail)
      )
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
    const duration = Math.max(0.045, (racing ? 1.24 : 1.6) * (1 - speed(from)))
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
    update(rpm)
    return changing
  }
}
