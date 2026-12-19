import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 900
const LIMIT = 8900
const VTEC = 6000
const CUT_DEPTH = 209
const CUT_HZ = 9.4
const FULL_SWEEP = 1.48
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const highLift = (x: number) => smooth(VTEC - 95, VTEC + 95, mix(IDLE, LIMIT, x))
const decay = (t: number) => Math.exp(-t * (1.61 + 1.13 * t)) * (1 - smooth(1.17, 1.62, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)

type RPMCurve = (t: number) => number

// The oscillator tracks one 720° engine cycle. The DC2 has one inline
// four with an even 1-3-4-2 pattern, so the main exhaust note is rpm / 30.
function headerWave(ctx: AudioContext) {
  const real = new Float32Array(97)
  const imag = new Float32Array(real.length)
  const firingOrder = [1, 3, 4, 2]
  const strength = [1.016, 0.943, 0.978, 1.055]
  const offset = [-0.003, 0.0041, 0.0016, -0.0012]
  for (let n = 1; n < real.length; n++) {
    const envelope = 1 / (1 + (n / 8.7) ** 1.85)
    for (const [i, cylinder] of firingOrder.entries()) {
      const phase = n * ((i * PI) / 2 + offset[cylinder - 1])
      const energy = strength[cylinder - 1] * envelope
      // Small pressure return in the four-into-one collector.
      const reflection = phase + n * 0.165
      real[n] += energy * (Math.cos(phase) - 0.32 * Math.cos(reflection))
      imag[n] += energy * (Math.sin(phase) - 0.32 * Math.sin(reflection))
    }
  }
  // A little crank-speed rumble and a stronger first firing harmonic.
  imag[2] += 0.37
  real[4] += 1.63
  imag[8] -= 0.74
  imag[12] += 0.43
  return ctx.createPeriodicWave(real, imag)
}

// Intake pressure components above the fundamental get much more prominent
// as the high-lift cam takes over. No sample playback or resampling.
function plenumWave(ctx: AudioContext) {
  const real = new Float32Array(65)
  const imag = new Float32Array(real.length)
  for (const [order, energy, phase] of [
    [4, 0.25, 0.95],
    [8, 0.78, 1.24],
    [12, 0.86, -0.62],
    [16, 0.57, -1.79],
    [20, 0.65, 2.29],
    [24, 0.26, -0.39],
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
  let seed = 1797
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
  // The header and intake share a crank clock, including fine variations
  // in combustion timing. All pitch and level controls run at audio rate.
  const shaft = ctx.createConstantSource()
  shaft.offset.value = IDLE / 120
  const pulse = scale(ctx, 0.94)
  const turbulence = filter(ctx, 'lowpass', 39, 0)
  noise.connect(turbulence)
  const drift = turbulence.connect(scale(ctx, 229))
  turbulence.connect(scale(ctx, 3.06)).connect(pulse.gain)
  pulse.connect(bus)

  function voice(wave: PeriodicWave) {
    const source = ctx.createOscillator()
    source.setPeriodicWave(wave)
    source.frequency.value = 0
    shaft.connect(source.frequency)
    drift.connect(source.detune)
    return source
  }
  const combustion = voice(headerWave(ctx))
  const intakeTone = voice(plenumWave(ctx))
  const tail = ctx.createStereoPanner()
  const airbox = ctx.createStereoPanner()
  tail.pan.value = -0.15
  airbox.pan.value = 0.22
  tail.connect(pulse)
  airbox.connect(pulse)

  // Resonances stay fixed while the harmonics of the motor sweep through
  // them. Exhaust sound rolls off more rapidly with the throttle closed.
  const exhaust = filter(ctx, 'lowpass', 450, -0.7)
  combustion
    .connect(filter(ctx, 'peaking', 124, 1.35, 3.9))
    .connect(filter(ctx, 'peaking', 288, 1.88, 2.7))
    .connect(filter(ctx, 'peaking', 692, 1.66, 1.8))
    .connect(filter(ctx, 'peaking', 1400, 2.52, 1.36))
    .connect(exhaust)
    .connect(tail)

  // Pulsed induction noise and the resonant growl have independent
  // envelopes. Airbox roar dies quickly on lift-off while the rpm falls.
  const load = scale(ctx, 0)
  intakeTone
    .connect(filter(ctx, 'peaking', 906, 1.91, 3.5))
    .connect(filter(ctx, 'peaking', 2115, 1.69, 3.2))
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
  combustion.start(ignition)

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
    cutoff: exhaust.frequency,
    level: induction.gain,
    plenum: load.gain,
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
  const tone = bus.connect(filter(ctx, 'highpass', 32, 0))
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
    .connect(filter(ctx, 'bandpass', 362, 1.37))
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
    schedule(engine.cutoff, (x) => 450 + (rise ? 381 + 2100 * x + 2490 * highLift(x) : 1310 * x))
    schedule(engine.level, (x) => (rise ? 0.21 + 0.34 * x + 0.63 * highLift(x) : 0.054 + 0.144 * x))
    schedule(engine.plenum, (x) => (rise ? 0.036 + 0.19 * x + 0.64 * highLift(x) : 0.058 * x))
    schedule(engine.resonance, (x) => 485 + 764 * x + 310 * highLift(x))
    schedule(bus.gain, (x, t) => (0.466 + 0.038 * x) * (rise ? 1 : 0.75 * (1 - smooth(0.86, 2.08, t))))
    // A subdued, short exhaust burble as the throttle shuts at high rpm.
    schedule(overrun.gain, (_, t) => {
      if (rise) return 0
      const burst = (time: number, width: number) => Math.exp(-(((t - time) / width) ** 2))
      return (
        load ** 1.75 *
        (0.61 * burst(0.082, 0.043) + 0.36 * burst(0.195, 0.054) + 0.19 * burst(0.341, 0.045))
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
