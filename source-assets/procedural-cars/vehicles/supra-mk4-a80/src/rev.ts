import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 6800
const CUT_DEPTH = 146
const CUT_HZ = 7.25
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.76 + 0.92 * t)) * (1 - smooth(1.32, 1.79, t))
const limiter = (t: number) => 0.5 - 0.5 * Math.cos(2 * PI * CUT_HZ * t)

type RPMCurve = (t: number) => number

// One oscillator period spans two crankshaft rotations. Each of the six
// evenly spaced pulses has a direct component and a quieter reflection.
function engineWave(ctx: AudioContext) {
  const real = new Float32Array(121)
  const imag = new Float32Array(121)
  const pulses = [1, 0.85, 0.96, 0.79, 1.055, 0.865]
  for (let n = 1; n < real.length; n++) {
    const weight = 1 / (1 + (n / 12) ** 1.52)
    for (const [i, power] of pulses.entries()) {
      const phase = n * ((i * PI) / 3 + 0.008 * Math.sin(i * 4))
      const echo = phase + n * (i % 2 ? 0.291 : 0.202)
      const amplitude = power * weight
      real[n] += amplitude * (Math.cos(phase) - 0.32 * Math.cos(echo))
      imag[n] += amplitude * (Math.sin(phase) - 0.32 * Math.sin(echo))
    }
  }
  // Keep some low orders from the two groups of three cylinders under
  // the dominant six pulses, especially as the note climbs under load.
  imag[3] += 1.65
  real[6] += 1.05
  imag[9] += 0.81
  return ctx.createPeriodicWave(real, imag)
}

function createNoise(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 2997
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

function createEngine(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  const source = ctx.createOscillator()
  source.setPeriodicWave(engineWave(ctx))
  source.frequency.value = IDLE / 120
  const volume = ctx.createGain()
  const lowPass = ctx.createBiquadFilter()
  lowPass.type = 'lowpass'
  lowPass.frequency.value = 325
  lowPass.Q.value = 0.25
  const collector = ctx.createBiquadFilter()
  collector.type = 'peaking'
  collector.frequency.value = 139
  collector.Q.value = 1.14
  collector.gain.value = 4.3
  const runner = ctx.createBiquadFilter()
  runner.type = 'peaking'
  runner.frequency.value = 657
  runner.Q.value = 1.68
  runner.gain.value = 2.23
  source.connect(lowPass).connect(collector).connect(runner).connect(volume).connect(bus)
  source.start()

  // Slow random amplitude and pitch changes keep sustained notes organic.
  const unevenness = ctx.createBiquadFilter()
  unevenness.type = 'lowpass'
  unevenness.frequency.value = 29
  const drift = ctx.createGain()
  drift.gain.value = 232
  const depth = ctx.createGain()
  depth.gain.value = 3.3
  noise.connect(unevenness)
  unevenness.connect(drift).connect(source.detune)
  unevenness.connect(depth).connect(volume.gain)

  // A looping control signal continues the limiter beyond the end of
  // the acceleration envelope, independently of WebGL frame rate.
  const cycle = ctx.createBuffer(1, 1024, ctx.sampleRate)
  const shape = cycle.getChannelData(0)
  for (let i = 0; i < shape.length; i++) shape[i] = limiter(i / (shape.length * CUT_HZ))
  const reducePitch = ctx.createGain()
  reducePitch.gain.value = -CUT_DEPTH / 120
  reducePitch.connect(source.frequency)
  const reduceGain = ctx.createGain()
  reduceGain.gain.value = -0.58
  reduceGain.connect(volume.gain)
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
    cut.start(time)
    clearCut = () => {
      // A quick release in the middle of a cut must not click.
      const now = ctx.currentTime
      fade.gain.setValueAtTime(1, now)
      fade.gain.linearRampToValueAtTime(0, now + 0.014)
      cut.stop(now + 0.014)
    }
  }
  return { hz: source.frequency, cutoff: lowPass.frequency, limitAt }
}

function createAir(ctx: AudioContext, bus: GainNode, noise: AudioBufferSourceNode) {
  function band(q: number, spread: number) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    const level = ctx.createGain()
    level.gain.value = 0
    const pan = ctx.createStereoPanner()
    pan.pan.value = spread
    noise.connect(filter).connect(level).connect(pan).connect(bus)
    return { gain: level.gain, hz: filter.frequency }
  }
  return {
    intake: band(1.15, -0.06),
    primary: band(30, 0.22),
    secondary: band(39, -0.17),
    relief: band(1.43, 0.087),
  }
}

function synth() {
  const ctx = new AudioContext()
  const bus = ctx.createGain()
  bus.gain.value = 0
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -12
  comp.knee.value = 9
  comp.ratio.value = 4
  comp.attack.value = 0.002
  comp.release.value = 0.105
  const highPass = ctx.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = 31
  bus.connect(highPass).connect(comp).connect(ctx.destination)
  const noise = createNoise(ctx)
  const engine = createEngine(ctx, bus, noise)
  const { intake, primary, secondary, relief } = createAir(ctx, bus, noise)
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
    schedule(engine.cutoff, (x) => 320 + (rise ? 264 + 1854 * x : 1040 * x))
    schedule(bus.gain, (x, t) => (0.282 + 0.18 * x) * (rise ? 1 : 0.78 * (1 - smooth(0.96, 2.13, t))))
    schedule(intake.hz, (x) => 198 + 871 * x)
    schedule(intake.gain, (x) => 0.18 + (rise ? 0.435 : 0.176) * x)

    // The second turbo comes up later in the simulated rev sweep. Let
    // both turbines spin down more slowly than the engine on liftoff.
    const spool = (x: number, t: number) =>
      rise ? mix(load, x, 1 - Math.exp(-4.43 * t)) : Math.max(x, load * Math.exp(-1.2 * t))
    schedule(primary.hz, (x, t) => 671 + 2133 * spool(x, t))
    schedule(primary.gain, (x, t) => 0.48 * smooth(0.136, 0.51, spool(x, t)) * (1 - 0.36 * x))
    schedule(secondary.hz, (x, t) => 1388 + 2370 * spool(x, t))
    schedule(secondary.gain, (x, t) => 0.439 * smooth(0.478, 0.682, spool(x, t)))
    schedule(relief.hz, (_, t) => 882 + 1985 * load * Math.exp(-3.85 * t))
    schedule(relief.gain, (_, t) => {
      if (rise) return 0
      const flutter = 1 + 0.183 * Math.sin(2 * PI * (13 * t - 4.5 * t * t))
      return 1.64 * load ** 1.37 * smooth(0, 0.037, t) * Math.exp(-5.1 * t) * flutter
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
    const duration = Math.max(0.045, 1.462 * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (0.712 + h * (0.922 - 0.634 * h))) -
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
