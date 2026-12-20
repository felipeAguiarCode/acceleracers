import { clamp, mix, PI, smooth } from './geometry'

const MIN_BLIP = 399
const IDLE = 850
const LIMIT = 8000
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (2.18 + 0.65 * t)) * (1 - smooth(1.29, 1.72, t))
const CUT_HZ = 9.8
const CUT_DROP = 170
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
// Sport mode changes the exhaust balance and response, preserving the same redline.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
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

// The ignition cut softens the sound just before speed drops. Spinning
// the control signal on the audio thread keeps this smooth on slow GPUs.
function createLimiter(ctx: AudioContext, shaft: ConstantSourceNode, drive: GainNode) {
  const cycle = ctx.createBuffer(2, 2048, ctx.sampleRate)
  const pitch = cycle.getChannelData(0),
    trim = cycle.getChannelData(1)
  for (let i = 0; i < pitch.length; i++) {
    const t = i / (pitch.length * CUT_HZ)
    pitch[i] = (-CUT_DROP * fuelCut(t)) / 60
    trim[i] = -0.693 * fuelCut(t + 0.012) ** 2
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

// The engine and horn share one audio context. Release the device
// only after all sources have finished.
let shared: AudioContext | undefined
let suspendTimer = 0
let revving = false
let deadline = 0
function soundContext() {
  if (!shared || shared.state === 'closed') shared = new AudioContext()
  return shared
}
function suspendAfter(ctx: AudioContext, seconds: number) {
  clearTimeout(suspendTimer)
  deadline = Math.max(deadline, performance.now() + seconds * 1000)
  if (!revving)
    suspendTimer = window.setTimeout(
      () => {
        if (!revving) void ctx.suspend().catch(() => {})
      },
      Math.max(1, deadline - performance.now()),
    )
}

function playFor(ctx: AudioContext, seconds: number) {
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  suspendAfter(ctx, seconds)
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
      [0, 0.234, 407],
      [0.006, 0.231, 509],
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

// A 13B rotor makes one turn per three shaft revolutions. Its three faces
// produce one exhaust pulse per shaft revolution, with rotor two 180° later.
// A second, softer pulse models the returning pressure wave in each runner.
function rotorWave(context: AudioContext, rear: boolean) {
  const real = new Float32Array(97)
  const imag = new Float32Array(97)
  for (let n = 1; n < real.length; n++) {
    const amp = 1 / (1 + (n / 6.2) ** 1.46)
    const phase = rear ? n * PI : 0
    const echo = phase + n * (rear ? 0.469 : 0.431)
    real[n] = amp * (Math.cos(phase) - 0.397 * Math.cos(echo))
    imag[n] = amp * (Math.sin(phase) - 0.397 * Math.sin(echo))
  }
  return context.createPeriodicWave(real, imag)
}

function createExhaust(ctx: AudioContext, bus: GainNode) {
  const flutter = ctx.createOscillator()
  const drift = ctx.createGain()
  const depth = ctx.createGain()
  const volume = ctx.createGain()
  flutter.frequency.value = 6.8
  drift.gain.value = 15
  depth.gain.value = 0.26
  // Amplitude and speed ripple diminish as the engine clears idle.
  flutter.connect(drift)
  flutter.connect(depth).connect(volume.gain)
  flutter.start()
  volume.connect(bus)
  const start = ctx.currentTime + 0.008
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 60
  shaft.start(start)
  const rotors = [false, true].map((rear) => {
    const rotor = ctx.createOscillator()
    rotor.frequency.value = 0
    shaft.connect(rotor.frequency)
    rotor.setPeriodicWave(rotorWave(ctx, rear))
    drift.connect(rotor.detune)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 395
    filter.Q.value = 0.51
    const runner = ctx.createDelay(0.01)
    runner.delayTime.value = rear ? 0.00113 : 0.001
    const level = ctx.createGain()
    level.gain.value = rear ? 0.865 : 0.942
    const pan = ctx.createStereoPanner()
    pan.pan.value = rear ? 0.107 : -0.107
    rotor.connect(filter).connect(runner).connect(level).connect(pan).connect(volume)
    rotor.start(start)
    return filter.frequency
  })
  // Alternating rotor pulses feed a 2nd-order exhaust note and its upper harmonics.
  const reed = ctx.createOscillator()
  reed.frequency.value = 0
  shaft.connect(reed.frequency)
  const partials = Float32Array.from([
    0, 0, 1, 0, 0.77, 0, 0.39, 0, 0.27, 0, 0.119, 0, 0.09, 0, 0.06,
  ])
  reed.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(partials.length), partials))
  const growl = scale(ctx, 0)
  reed
    .connect(filter(ctx, 'peaking', 402, 0.95, 3.2))
    .connect(growl)
    .connect(volume)
  reed.start(start)
  return {
    rotors,
    ripple: flutter.frequency,
    depth: depth.gain,
    drift: drift.gain,
    shaft: shaft.offset,
    limitAt: createLimiter(ctx, shaft, volume),
    growl: growl.gain,
  }
}

function createAir(ctx: AudioContext, bus: GainNode) {
  const noise = ctx.createBuffer(1, 3 * ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  let state = 1308
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    data[i] = state / 2147483648 - 1
  }
  const air = ctx.createBufferSource()
  air.buffer = noise
  air.loop = true
  air.start()
  function band(q: number, spread: number) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.value = 0
    const pan = ctx.createStereoPanner()
    pan.pan.value = spread
    air.connect(filter).connect(gain).connect(pan).connect(bus)
    return { gain: gain.gain, hz: filter.frequency }
  }
  return {
    induction: band(1.09, 0),
    primary: band(23, -0.29),
    secondary: band(28, 0.24),
    bypass: band(1.6, 0.09),
    overrun: band(1.28, -0.17),
  }
}

function synth() {
  const ctx = soundContext()
  const bus = ctx.createGain()
  bus.gain.value = 0
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -12
  comp.knee.value = 9
  comp.ratio.value = 4
  comp.attack.value = 0.003
  comp.release.value = 0.15
  const highPass = ctx.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = 39
  bus.connect(highPass).connect(comp).connect(ctx.destination)
  const { rotors, depth, ripple, drift, shaft, limitAt, growl } = createExhaust(ctx, bus)
  const { induction, primary, secondary, bypass, overrun } = createAir(ctx, bus)

  // Schedule by the audio clock so a slow WebGL frame cannot interrupt the sound.
  return (rise: boolean, at: (seconds: number) => number, duration: number) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.41)
    const race = racing
    const start = ctx.currentTime
    const load = speed(at(0))
    const curve = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 220; i++) {
        const t = i * 0.01
        param.linearRampToValueAtTime(get(speed(at(t)), t), start + 0.014 + t)
      }
    }
    curve(shaft, (_, t) => (rise && t >= duration ? LIMIT : at(t)) / 60)
    limitAt(rise ? start + duration + 0.014 : undefined)
    for (const cutoff of rotors) {
      curve(cutoff, (x) => 410 + (race ? 3920 : 2790) * x + (rise ? 420 : 0))
    }
    curve(growl, (x) => (race ? 0.25 : 0.184) * (0.32 + 0.68 * x))
    curve(overrun.hz, (_, t) => 141 + 187 * Math.exp(-3.64 * t))
    curve(overrun.gain, (_, t) => {
      if (rise || load < 0.18) return 0
      const pop = (at: number) => smooth(at - 0.014, at, t) * Math.exp(-Math.max(0, t - at) * 46)
      return (
        smooth(0.18, 0.77, load) *
        ((race ? 2.23 : 1.36) * pop(0.113) +
          0.974 * pop(0.21) +
          (race ? 1.61 * pop(0.354) + 0.87 * pop(0.56) : 0))
      )
    })
    curve(ripple, (x) => 6.8 + 3 * x)
    curve(depth, (x) => 0.04 + 0.252 * (1 - x) ** 4)
    curve(drift, (x) => 15 * (1 - x) ** 3 + 2.3 + 6.2 * smooth(0.94, 1, x))
    curve(bus.gain, (x, t) => (0.209 + 0.248 * x) * (rise ? 1 : 0.79 * (1 - smooth(0.77, 2.12, t))))
    curve(induction.hz, (x) => 246 + 845 * x)
    curve(induction.gain, (x) => 0.184 + (rise ? 0.44 : 0.194) * x)
    // The primary starts first. A second, higher whistle joins around 4,500 rpm.
    // A short residual spool and recirculation hiss follow a throttle lift.
    const spool = (x: number, t: number) => (rise ? x : Math.max(x, load * Math.exp(-1.35 * t)))
    curve(primary.hz, (x, t) => 752 + 2222 * spool(x, t))
    curve(primary.gain, (x, t) => 0.315 * smooth(0.105, 0.58, spool(x, t)))
    curve(secondary.hz, (x, t) => 1353 + 2440 * spool(x, t))
    curve(secondary.gain, (x, t) => 0.231 * smooth(0.439, 0.638, spool(x, t)))
    curve(bypass.hz, (_, t) => 930 + 1320 * load * Math.exp(-3.5 * t))
    curve(bypass.gain, (_, t) =>
      rise
        ? 0
        : (race ? 1.87 : 1.23) *
          load ** 1.45 *
          smooth(0, 0.04, t) *
          Math.exp(-4.57 * t) *
          (1 + (race ? 0.48 : 0.27) * Math.sin(2 * PI * t * (15 - 7 * t))),
    )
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
    const duration = Math.max(0.045, (racing ? 1.013 : 1.282) * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (0.917 + h * (0.369 - 0.286 * h))) -
            (h === 1 ? CUT_DROP * fuelCut(t - duration) : 0)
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
    button.toggleAttribute('data-limit', inputs.size > 0 && rpm >= 7530)
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm)
    return changing
  }
}
