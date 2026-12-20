import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 8500
const MIN_BLIP = 376
const CUT_HZ = 11.071
const CUT_DROP = 183
const STEP = 0.01
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))

// Polizia changes the exhaust balance and response, preserving the same redline.
let racing = false
let retune: (() => void) | undefined
export function setRaceSound(on: boolean) {
  if (on === racing) return
  racing = on
  retune?.()
}

const decay = (t: number) => Math.exp(-t * (1.61 + 0.852 * t)) * (1 - smooth(1.39, 1.92, t))
const fuelCut = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)
type RPMCurve = (time: number) => number

function riseFrom(from: number, duration: number): RPMCurve {
  return (t) => {
    if (t >= duration) return LIMIT - CUT_DROP * fuelCut(t - duration)
    const u = clamp(t / duration)
    return mix(from, LIMIT, u * (1.016 + u * (0.162 - 0.178 * u)))
  }
}

const IDLE_PRESSURE = 1.72
function createSweep(rise: boolean, from: number, initialOil: number) {
  const race = racing
  const duration = Math.max(0.055, (race ? 1.175 : 1.357) * (1 - speed(from)))
  const rpmAt = rise ? riseFrom(from, duration) : (t: number) => IDLE + (from - IDLE) * decay(t)
  let oil = initialOil
  const envelope = Array.from({ length: 221 }, (_, i) => {
    const t = i * STEP
    const x = rise && t >= duration ? 1 : speed(rpmAt(t))
    const valve = rise ? smooth(race ? 0.041 : 0.278, race ? 0.28 : 0.524, x) : 0
    const target = mix(IDLE_PRESSURE, 5.45, 1 - (1 - smooth(0, 0.82, x)) ** 1.9)
    if (i) oil += (target - oil) * (1 - Math.exp(-STEP / (rise ? 0.108 : 0.16)))
    return { t, x, valve, oil }
  })
  function oilAt(t: number) {
    if (!rise && t >= 1.92) return IDLE_PRESSURE
    const i = clamp(t / STEP, 0, envelope.length - 1)
    return mix(envelope[Math.floor(i)].oil, envelope[Math.ceil(i)].oil, i - Math.floor(i))
  }
  return { rise, race, duration, rpmAt, envelope, oilAt }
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

// One cycle spans two crankshaft turns. Each bank contributes six
// combustion events, with a 60-degree crank offset between the banks.
// Pressure echoes from the paired 3-into-1 headers converge at the
// central exhaust. The sixth engine order reaches 850 Hz at redline.
function bankWave(ctx: AudioContext, right: boolean) {
  const real = new Float32Array(181)
  const imag = new Float32Array(real.length)
  const cylinderLevels = right
    ? [1.053, 0.944, 0.992, 1.064, 0.975, 1.004]
    : [0.935, 1.062, 1.031, 0.969, 0.975, 1.018]
  const paths = right
    ? [0.005, -0.006, -0.003, 0.009, -0.004, 0.003]
    : [-0.006, 0.004, -0.002, 0.003, -0.004, 0.007]
  for (let n = 1; n < real.length; n++) {
    const weight = 1 / (1 + (n / 21.3) ** 1.87)
    for (const [index, strength] of cylinderLevels.entries()) {
      const a = n * ((index * PI) / 3 + (right ? PI / 6 : 0) + paths[index])
      const branch = index % 2
      const b = a + n * (0.129 + 0.038 * branch)
      const c = a + n * (0.271 - 0.027 * branch)
      const level = weight * strength
      real[n] += level * (Math.cos(a) - 0.386 * Math.cos(b) + 0.194 * Math.cos(c))
      imag[n] += level * (Math.sin(a) - 0.386 * Math.sin(b) + 0.194 * Math.sin(c))
    }
  }
  // Retain some shaft and half-bank energy on mono speakers.
  real[2] += 0.537
  imag[3] -= 0.251
  imag[6] += 2.21
  real[12] += 1.821
  imag[12] += 0.733
  imag[18] += 0.77
  real[24] += 0.971
  return ctx.createPeriodicWave(real, imag)
}

type EngineVoice = (wave: PeriodicWave) => OscillatorNode

function createExhaust(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  block: GainNode,
) {
  const cutoff = ctx.createConstantSource()
  cutoff.offset.value = 1060
  const openPipes = scale(ctx, 0)
  openPipes.connect(block)
  for (const side of [-1, 1]) {
    const note = voice(bankWave(ctx, side > 0))
    const pipe = scale(ctx, 1)
    note.connect(pipe)
    const flow = scale(ctx, 0.081)
    note.connect(scale(ctx, 0.415)).connect(flow.gain)
    noise
      .connect(flow)
      .connect(filter(ctx, 'bandpass', 780 + side * 110, 1.3))
      .connect(pipe)
    const collector = pipe
      .connect(filter(ctx, 'peaking', 146 + side * 13, 1.62, 4.42))
      .connect(filter(ctx, 'peaking', 318 - side * 23, 1.64, 4.01))
      .connect(filter(ctx, 'peaking', 741 + side * 62, 1.57, 3.79))
      .connect(pan(ctx, side * 0.32))
    const silencer = filter(ctx, 'lowpass', 0, 0.4)
    cutoff.connect(silencer.frequency)
    const outlet = collector.connect(silencer).connect(scale(ctx, 0.687))
    outlet.connect(block)
    // The short path bypasses the muffler at high load.
    collector
      .connect(filter(ctx, 'highpass', 499, 0.48))
      .connect(filter(ctx, 'peaking', 1796 - side * 103, 2.17, 4.03))
      .connect(filter(ctx, 'lowpass', 4800, 0.132))
      .connect(openPipes)
    const echo = ctx.createDelay(0.01)
    echo.delayTime.value = 0.00323 + side * 0.000155
    outlet
      .connect(echo)
      .connect(filter(ctx, 'lowpass', 1820, 0.22))
      .connect(scale(ctx, -0.137))
      .connect(pan(ctx, -side * 0.35))
      .connect(block)
  }
  return { cutoff, bypass: openPipes.gain }
}

function createIntake(
  ctx: AudioContext,
  voice: EngineVoice,
  noise: AudioBufferSourceNode,
  bus: GainNode,
) {
  const throat = voice(
    harmonicWave(ctx, [
      [2, 0.121, -0.46],
      [6, 0.417, 0.923],
      [9, 0.094, -1.03],
      [12, 0.997, 0.39],
      [18, 0.41, 1.069],
      [24, 0.848, 0.19],
      [30, 0.303, -0.905],
      [36, 0.652, 0.421],
      [42, 0.201, -1.04],
      [48, 0.497, -0.319],
      [54, 0.191, -1.204],
      [60, 0.321, 0.706],
      [66, 0.107, 0.628],
      [72, 0.263, 0.924],
      [78, 0.084, -0.903],
      [84, 0.151, 1.047],
      [96, 0.072, 0.421],
    ]),
  )
  const airbox = pan(ctx, -0.079)
  const plenum = filter(ctx, 'peaking', 905, 1.73, 4.28)
  const induction = scale(ctx, 0)
  throat
    .connect(plenum)
    .connect(filter(ctx, 'peaking', 1696, 2.21, 3.01))
    .connect(filter(ctx, 'peaking', 2440, 2.35, 2.55))
    .connect(filter(ctx, 'highpass', 178, 0.367))
    .connect(filter(ctx, 'lowpass', 5811, 0.39))
    .connect(induction)
    .connect(airbox)
  const resonance = filter(ctx, 'bandpass', 881, 1.71)
  const hiss = scale(ctx, 0.321)
  throat.connect(scale(ctx, 0.498)).connect(hiss.gain)
  const airflow = scale(ctx, 0)
  noise.connect(hiss).connect(resonance).connect(airflow).connect(airbox)
  airbox.connect(bus)
  return {
    plenum: plenum.frequency,
    induction: induction.gain,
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
      [1, 0.059, 0.331],
      [2, 0.39, -0.621],
      [4, 0.103, 0.39],
      [6, 0.786, 0.48],
      [12, 0.48, 1.09],
      [18, 0.271, -0.61],
      [24, 0.179, 0.537],
      [30, 0.248, -0.61],
      [36, 0.216, 1.29],
      [48, 0.185, 1.195],
      [60, 0.117, 0.05],
      [72, 0.136, 0.76],
      [84, 0.074, 0.191],
      [96, 0.047, 0.631],
    ]),
  )
  const mech = scale(ctx, 0)
  timing.connect(filter(ctx, 'highpass', 65, 0.1)).connect(mech)
  const clicks = scale(ctx, 0.104)
  timing.connect(scale(ctx, 0.63)).connect(clicks.gain)
  noise
    .connect(clicks)
    .connect(filter(ctx, 'bandpass', 2712, 1.63))
    .connect(mech)
  mech.connect(pan(ctx, -0.104)).connect(bus)
  return mech.gain
}

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const roughness = noise.connect(filter(ctx, 'lowpass', 32, 0.275))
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
  const { cutoff, bypass } = createExhaust(ctx, voice, noise, block)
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
    bypass,
    limitAt: createLimiter(ctx, shaft, block),
  }
}

// The engine, horn and siren share one audio context. Release the device
// only after all sources have finished.
let shared: AudioContext | undefined
let suspendTimer = 0
let revving = false
let deadline = 0
let stopSiren: (() => void) | undefined
let sirenBuffer: AudioBuffer | undefined
function soundContext() {
  if (!shared || shared.state === 'closed') shared = new AudioContext()
  return shared
}
function suspendAfter(ctx: AudioContext, seconds: number) {
  clearTimeout(suspendTimer)
  deadline = Math.max(deadline, performance.now() + seconds * 1000)
  if (!revving && !stopSiren)
    suspendTimer = window.setTimeout(
      () => {
        if (!revving && !stopSiren) void ctx.suspend().catch(() => {})
      },
      Math.max(1, deadline - performance.now()),
    )
}

function playFor(ctx: AudioContext, seconds: number) {
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  suspendAfter(ctx, seconds)
}

// A single loop alternates two notes for 750 ms each. The timbre is
// synthesized directly so cadence is independent of the rendering clock.
function createSiren(ctx: AudioContext) {
  const frames = Math.round(0.75 * ctx.sampleRate)
  const buffer = ctx.createBuffer(1, frames * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const high = i >= frames
    const offset = i % frames
    const t = offset / ctx.sampleRate
    const end = (frames - offset) / ctx.sampleRate
    const fade = smooth(0, 0.007, t) * smooth(0, 0.011, end)
    const angle = 2 * PI * (high ? 622 : 466) * t
    const body =
      Math.sin(angle) + 0.167 * Math.sin(2 * angle - 0.28) + 0.279 * Math.sin(3 * angle + 0.411)
    const reed = 0.112 * Math.sin(5 * angle + 1.06) + 0.054 * Math.sin(7 * angle - 0.43)
    data[i] = (body + reed) * fade * (high ? 0.103 : 0.115)
  }
  return buffer
}

export function setSiren(enabled: boolean): void {
  if (!enabled) {
    const release = stopSiren
    stopSiren = undefined
    release?.()
    return
  }
  if (stopSiren || typeof AudioContext === 'undefined') return
  try {
    const ctx = soundContext()
    const source = ctx.createBufferSource()
    const output = scale(ctx, 0)
    source.buffer = sirenBuffer ??= createSiren(ctx)
    source.loop = true
    source.connect(output).connect(ctx.destination)
    source.onended = () => {
      source.disconnect()
      output.disconnect()
    }
    const start = ctx.currentTime
    output.gain.setValueAtTime(0, start)
    output.gain.linearRampToValueAtTime(1, start + 0.016)
    source.start(start)
    stopSiren = () => {
      const now = ctx.currentTime
      if (ctx.state !== 'running') {
        output.disconnect()
        source.stop(now)
        // A very short tap can end before the browser resolves resume().
        suspendAfter(ctx, 0.077)
        return
      }
      const value = output.gain.value
      output.gain.cancelScheduledValues(now)
      output.gain.setValueAtTime(value, now)
      output.gain.linearRampToValueAtTime(0, now + 0.018)
      source.stop(now + 0.019)
      suspendAfter(ctx, 0.077)
    }
    playFor(ctx, 0)
  } catch {
    // Visual police lights remain usable when the browser denies sound.
    setSiren(false)
  }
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
  tone.connect(comp).connect(scale(ctx, 0.559)).connect(ctx.destination)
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
  overrun.connect(pan(ctx, -0.094)).connect(bus)
  return ({ rise, race, envelope, duration }: ReturnType<typeof createSweep>) => {
    revving = rise
    playFor(ctx, rise ? 0 : 2.36)
    const start = ctx.currentTime
    const onset = start + 0.012
    const { x: load } = envelope[0]
    // Schedule ramps once, on the audio thread, independent of the 3D frame rate.
    const schedule = (param: AudioParam, get: (x: number, t: number, valve: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      let previous = initial
      for (let i = 0; i < envelope.length; i++) {
        const { x, t, valve } = envelope[i]
        const value = get(x, t, valve)
        const next = envelope[i + 1]
        if (previous === value && (!next || get(next.x, next.t, next.valve) === value)) continue
        param.linearRampToValueAtTime(value, onset + t)
        previous = value
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)

    schedule(engine.cutoff, (x, _, valve) =>
      rise ? 780 + 1047 * x + 1388 * valve + (race ? 553 : 0) : 395 + 1157 * x,
    )
    schedule(engine.bypass, (x, _, valve) =>
      rise ? 0.054 + 0.053 * x + (race ? 0.389 : 0.21) * valve : (race ? 0.128 : 0.072) * x,
    )
    schedule(engine.drift, (x) => 404 - 301 * smooth(0.035, 0.787, x))
    schedule(engine.wobble, (x) => 3.61 - 2.25 * smooth(0.047, 0.78, x))
    schedule(engine.plenum, (x) => 675 + 381 * x)
    schedule(engine.induction, (x, _, valve) =>
      rise ? 0.12 + 0.463 * x + 0.218 * valve + 0.25 * smooth(0.61, 0.965, x) : 0.057 + 0.101 * x,
    )
    schedule(engine.resonance, (x, _, valve) => 708 + 511 * x + 629 * valve)
    schedule(engine.airflow, (x, t, valve) =>
      rise ? 0.165 + 0.228 * x + 0.158 * valve + 0.281 * Math.exp(-18 * t) : 0.081 + 0.091 * x,
    )
    schedule(engine.timing, (x, _, valve) => 0.151 + (rise ? 0.136 : 0.107) * x + 0.029 * valve)
    schedule(
      bus.gain,
      (x, t) =>
        (0.426 + 0.058 * x + 0.039 * Math.exp(-(((x - 0.302) / 0.23) ** 2))) *
        (rise ? 1 : 0.738 * (1 - smooth(1.17, 2.079, t))),
    )
    // A quick, irregular sequence of muted pops trails the closing throttle.
    schedule(overrun.gain, (_, t) => {
      if (rise || load <= 0.22) return 0
      const pop = (at: number) => Math.exp(-Math.max(0, t - at) * 43) * smooth(at - 0.012, at, t)
      const tail = race ? 2.1 * pop(0.181) + 1.19 * pop(0.338) + 0.743 * pop(0.49) : 0
      return (
        smooth(0.22, 0.865, load) *
        ((race ? 2.78 : 1.431) * pop(0.103) + 0.903 * pop(0.256) + 0.443 * pop(0.421) + tail)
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
  let sweep = createSweep(false, IDLE, IDLE_PRESSURE)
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
    button.toggleAttribute('data-limit', sweep.rise && rpm >= 8000)
    label.textContent = changing ? Math.round(rpm).toLocaleString('pt-BR') + ' rpm' : 'Acelerar'
    update(rpm, sweep.oilAt(t))
    return changing
  }
}
