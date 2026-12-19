import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 950
const LIMIT = 7000
const CUT_DEPTH = 118
const CUT_HZ = 7.8
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.49 + 1.24 * t)) * (1 - smooth(1.26, 1.74, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)

type RPMCurve = (t: number) => number

// One full period spans 720 crank degrees. Each collector hears six
// cylinders. The other bank fires halfway between successive pulses.
function collectorWave(ctx: AudioContext, bank: number) {
  const real = new Float32Array(121)
  const imag = new Float32Array(121)
  const pressure = bank ? [1.03, 0.95, 1.1, 0.91, 1.02, 0.925] : [1, 0.89, 1.04, 0.98, 0.86, 1.09]
  for (let n = 1; n < real.length; n++) {
    // Short exhaust pulses with an inverted pressure return at the collector.
    const weight = 1 / (1 + (n / 15) ** 1.72)
    for (const [i, power] of pressure.entries()) {
      const phase = n * (((2 * i + bank) * PI) / 6 + 0.0075 * Math.sin(3.8 * i + bank))
      const echo = phase + n * (0.154 + 0.03 * ((i + bank) % 3))
      const amplitude = power * weight
      real[n] += amplitude * (Math.cos(phase) - 0.47 * Math.cos(echo))
      imag[n] += amplitude * (Math.sin(phase) - 0.47 * Math.sin(echo))
    }
  }
  // Weight the collector, firing frequency and its upper harmonics.
  // Let some third order energy survive the downmix to mono.
  imag[6] += 1.4
  real[12] += 1.28
  imag[18] += 0.48
  imag[24] += 0.89
  imag[36] -= 0.46
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 4942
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
  const pulse = scale(ctx, 0.96)
  const turbulence = filter(ctx, 'lowpass', 32, 0)
  noise.connect(turbulence)
  const drift = turbulence.connect(scale(ctx, 258))
  turbulence.connect(scale(ctx, 3.9)).connect(pulse.gain)
  const exhaust = filter(ctx, 'lowpass', 480, 0.3)
  exhaust.connect(pulse).connect(bus)

  const intake = filter(ctx, 'bandpass', 880, 1.32)
  const induction = scale(ctx, 0)
  intake.connect(induction).connect(pulse)
  const airflow = scale(ctx, 0.29)
  noise.connect(airflow).connect(intake)
  const hiss = filter(ctx, 'bandpass', 3600, 1.6)
  airflow.connect(hiss).connect(scale(ctx, 0.23)).connect(induction)

  const banks = [0, 1].map((bank) => {
    const voice = ctx.createOscillator()
    voice.setPeriodicWave(collectorWave(ctx, bank))
    voice.frequency.value = 0
    shaft.connect(voice.frequency)
    drift.connect(voice.detune)
    // Different pipe lengths shift the resonances of each manifold.
    const header = filter(ctx, 'peaking', bank ? 168 : 185, 1.3, 4.3)
    const pipe = filter(ctx, 'peaking', bank ? 698 : 633, 1.7, 2.9)
    const pan = ctx.createStereoPanner()
    pan.pan.value = bank ? 0.42 : -0.42
    const travel = ctx.createDelay(0.01)
    travel.delayTime.value = bank ? 0.00018 : 0.00008
    voice.connect(header).connect(pipe).connect(travel).connect(pan).connect(exhaust)
    voice.connect(scale(ctx, 0.6)).connect(intake)
    voice.connect(scale(ctx, 0.22)).connect(airflow.gain)
    return voice
  })
  // Start together to preserve the phase of the alternating pulses,
  // even if the browser took several render quanta to build the graph.
  const ignition = ctx.currentTime + 0.006
  shaft.start(ignition)
  for (const voice of banks) voice.start(ignition)

  // A looping audio-rate control signal continues the limiter beyond the
  // acceleration sweep, even if the WebGL frame rate drops.
  const cycle = ctx.createBuffer(1, 1024, ctx.sampleRate)
  const shape = cycle.getChannelData(0)
  for (let i = 0; i < shape.length; i++) shape[i] = limiter(i / (shape.length * CUT_HZ))
  const reducePitch = scale(ctx, -CUT_DEPTH / 120)
  reducePitch.connect(shaft.offset)
  const reduceGain = scale(ctx, -0.49)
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
  bus
    .connect(filter(ctx, 'highpass', 34, 0))
    .connect(comp)
    .connect(ctx.destination)
  const noise = createNoise(ctx)
  const engine = createEngine(ctx, bus, noise)
  const overrun = scale(ctx, 0)
  noise
    .connect(filter(ctx, 'bandpass', 390, 1.3))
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
    schedule(engine.cutoff, (x) => 480 + (rise ? 340 + 3250 * x : 1660 * x))
    schedule(engine.level, (x) => (rise ? 0.18 + 0.57 * x : 0.08 + 0.15 * x))
    schedule(engine.resonance, (x) => 450 + 1150 * x)
    schedule(bus.gain, (x, t) => (0.29 + 0.12 * x) * (rise ? 1 : 0.74 * (1 - smooth(0.95, 2.13, t))))
    // Brief, soft exhaust burble when the throttles close at high speed.
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const burst = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        load ** 1.75 * (1.1 * burst(0.1, 0.041) + 0.76 * burst(0.22, 0.03) + 0.5 * burst(0.4, 0.048))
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
    const duration = Math.max(0.045, 1.375 * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (0.893 + h * (0.692 - 0.585 * h))) -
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
