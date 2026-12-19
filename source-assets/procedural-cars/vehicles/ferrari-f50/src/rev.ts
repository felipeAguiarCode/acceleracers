import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 1100
const LIMIT = 8700
const CUT_DEPTH = 162
const CUT_HZ = 10.6
const FULL_SWEEP = 1.31
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.76 + 1.09 * t)) * (1 - smooth(1.17, 1.62, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)

type RPMCurve = (t: number) => number

// One full period spans 720 crank degrees. Each collector hears six
// cylinders. The other bank fires halfway between successive pulses.
function collectorWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(121)
  const imag = new Float32Array(121)
  const pressure = bank ? [1.04, 0.95, 1.075, 0.96, 1.01, 0.942] : [1, 0.91, 1.07, 0.97, 0.93, 1.08]
  for (let n = 1; n < real.length; n++) {
    // Short exhaust pulses with an inverted pressure return at the collector.
    const weight = 1 / (1 + (n / 18.5) ** 1.78)
    for (const [i, power] of pressure.entries()) {
      const phase = n * (((2 * i + bank) * PI) / 6 + 0.0052 * Math.sin(3.8 * i + bank))
      const echo = phase + n * (0.119 + 0.017 * ((i + bank) % 3))
      const amplitude = power * weight
      real[n] += amplitude * (Math.cos(phase) - 0.44 * Math.cos(echo))
      imag[n] += amplitude * (Math.sin(phase) - 0.44 * Math.sin(echo))
    }
  }
  // Weight the collector, firing frequency and its upper harmonics.
  // Let some third order energy survive the downmix to mono.
  imag[6] += 1.72
  real[12] += 1.41
  imag[18] += 0.7
  imag[24] -= 0.55
  imag[36] -= 0.46
  return ctx.createPeriodicWave(real, imag)
}

// A second timbre for the intake trumpets. They share the same crank
// reference, but their resonant harmonics emerge progressively under load.
function plenumWave(ctx: AudioContext) {
  const real = new Float32Array(73)
  const imag = new Float32Array(73)
  for (const [order, energy, offset] of [
    [6, 0.21, 0.96],
    [12, 0.57, 0.41],
    [18, 0.33, -0.59],
    [24, 0.69, 1.24],
    [30, 0.14, -1.92],
    [36, 0.46, 2.17],
    [42, 0.12, -0.66],
    [48, 0.24, -1.22],
    [60, 0.15, 2.86],
    [72, 0.074, 0.75],
  ]) {
    real[order] = Math.cos(offset) * energy
    imag[order] = Math.sin(offset) * energy
  }
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 4698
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
  // One shared shaft clock for both banks, including small combustion
  // irregularities. All oscillator frequencies are driven at audio rate.
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const pulse = scale(ctx, 0.93)
  const turbulence = filter(ctx, 'lowpass', 41, 0)
  noise.connect(turbulence)
  const drift = turbulence.connect(scale(ctx, 192))
  turbulence.connect(scale(ctx, 3.23)).connect(pulse.gain)
  const exhaust = filter(ctx, 'lowpass', 610, 0.3)
  exhaust.connect(pulse).connect(bus)

  const intake = filter(ctx, 'bandpass', 900, 1.22)
  const induction = scale(ctx, 0)
  intake.connect(induction).connect(pulse)
  const airflow = scale(ctx, 0.215)
  noise.connect(airflow).connect(intake)
  const hiss = filter(ctx, 'bandpass', 4370, 1.55)
  airflow.connect(hiss).connect(scale(ctx, 0.32)).connect(induction)

  // Faster pulsations ride on top of the body of the exhaust. The intake
  // sound tapers away on lift-off while the pitch continues down naturally.
  const intakeTone = ctx.createOscillator()
  intakeTone.setPeriodicWave(plenumWave(ctx))
  intakeTone.frequency.value = 0
  shaft.connect(intakeTone.frequency)
  drift.connect(intakeTone.detune)
  const resonance = filter(ctx, 'peaking', 2570, 1.41, 2.4)
  const load = scale(ctx, 0)
  intakeTone.connect(resonance).connect(load).connect(pulse)
  intakeTone.connect(scale(ctx, 0.083)).connect(airflow.gain)

  const banks = [0, 1].map((bank) => {
    const voice = ctx.createOscillator()
    voice.setPeriodicWave(collectorWave(ctx, bank))
    voice.frequency.value = 0
    shaft.connect(voice.frequency)
    drift.connect(voice.detune)
    // Different pipe lengths shift the resonances of each manifold.
    const header = filter(ctx, 'peaking', bank ? 195 : 225, 1.45, 4.1)
    const pipe = filter(ctx, 'peaking', bank ? 760 : 911, 1.82, 3.3)
    const tail = filter(ctx, 'peaking', bank ? 1650 : 1468, 2.45, 2.18)
    const pan = ctx.createStereoPanner()
    pan.pan.value = bank ? 0.41 : -0.41
    const travel = ctx.createDelay(0.01)
    travel.delayTime.value = bank ? 0.000145 : 0.000091
    voice.connect(header).connect(pipe).connect(tail).connect(travel).connect(pan).connect(exhaust)
    voice.connect(scale(ctx, 0.46)).connect(intake)
    voice.connect(scale(ctx, 0.23)).connect(airflow.gain)
    return voice
  })
  // Start together to preserve the phase of the alternating pulses,
  // even if the browser took several render quanta to build the graph.
  const ignition = ctx.currentTime + 0.006
  shaft.start(ignition)
  intakeTone.start(ignition)
  for (const voice of banks) voice.start(ignition)

  // A looping audio-rate control signal continues the limiter beyond the
  // acceleration sweep, even if the WebGL frame rate drops.
  const cycle = ctx.createBuffer(1, 1024, ctx.sampleRate)
  const shape = cycle.getChannelData(0)
  for (let i = 0; i < shape.length; i++) shape[i] = limiter(i / (shape.length * CUT_HZ))
  const reducePitch = scale(ctx, -CUT_DEPTH / 120)
  reducePitch.connect(shaft.offset)
  const reduceGain = scale(ctx, -0.41)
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
    cutoff: exhaust.frequency,
    level: induction.gain,
    trumpets: load.gain,
    resonance: intake.frequency,
    limitAt,
  }
}

function synth() {
  const ctx = new AudioContext()
  const bus = scale(ctx, 0)
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -12
  comp.knee.value = 9
  comp.ratio.value = 4.2
  comp.attack.value = 0.002
  comp.release.value = 0.11
  const tone = bus.connect(filter(ctx, 'highpass', 43, 0))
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
    .connect(filter(ctx, 'bandpass', 488, 1.41))
    .connect(overrun)
    .connect(bus)
  let timeout = 0

  return (rise: boolean, at: RPMCurve, duration: number) => {
    clearTimeout(timeout)
    void ctx.resume().catch(() => {})
    const start = ctx.currentTime
    const load = speed(at(0))
    const onset = start + 0.014
    const schedule = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 110; i++) {
        const t = i * 0.02
        const x = rise && t >= duration ? 1 : speed(at(t))
        param.linearRampToValueAtTime(get(x, t), onset + t)
      }
    }
    engine.limitAt(rise ? onset + duration : undefined)
    schedule(engine.hz, (x) => mix(IDLE, LIMIT, x) / 120)
    schedule(engine.cutoff, (x) => 610 + (rise ? 350 + 4760 * x : 2220 * x))
    schedule(engine.level, (x) => (rise ? 0.18 + 0.72 * x : 0.065 + 0.19 * x))
    schedule(engine.trumpets, (x) => (rise ? 0.033 + 0.37 * smooth(0.21, 0.96, x) : 0.056 * x))
    schedule(engine.resonance, (x) => 590 + 1380 * x)
    schedule(bus.gain, (x, t) => (0.315 + 0.066 * x) * (rise ? 1 : 0.72 * (1 - smooth(0.86, 2.08, t))))
    // Brief, soft exhaust burble when the throttles close at high speed.
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const burst = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        load ** 1.75 *
        (0.92 * burst(0.093, 0.046) + 0.72 * burst(0.192, 0.038) + 0.45 * burst(0.375, 0.051))
      )
    })
    if (!rise)
      timeout = window.setTimeout(() => {
        void ctx.suspend().catch(() => {})
      }, 2300)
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
            mix(from, LIMIT, h * (0.843 + h * (0.766 - 0.609 * h))) -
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
    const wait = immediate ? 0 : 440 - (performance.now() - start)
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
