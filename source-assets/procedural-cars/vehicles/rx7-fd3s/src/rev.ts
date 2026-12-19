import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 8000
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (2.18 + 0.65 * t)) * (1 - smooth(1.29, 1.72, t))
const LIMITER_RAD_S = 2 * PI * 9.8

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
  const rotors = [false, true].map((rear) => {
    const rotor = ctx.createOscillator()
    rotor.frequency.value = IDLE / 60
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
    return { hz: rotor.frequency, cutoff: filter.frequency }
  })
  return { rotors, ripple: flutter.frequency, depth: depth.gain, drift: drift.gain }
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
  comp.attack.value = 0.003
  comp.release.value = 0.15
  const highPass = ctx.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = 39
  bus.connect(highPass).connect(comp).connect(ctx.destination)
  const { rotors, depth, ripple, drift } = createExhaust(ctx, bus)
  const { induction, primary, secondary, bypass } = createAir(ctx, bus)
  let timeout = 0

  // Schedule by the audio clock so a slow WebGL frame cannot interrupt the sound.
  return (rise: boolean, at: (seconds: number) => number) => {
    clearTimeout(timeout)
    void ctx.resume().catch(() => {})
    const start = ctx.currentTime
    const load = speed(at(0))
    const curve = (param: AudioParam, get: (x: number, t: number) => number) => {
      const initial = param.value
      param.cancelScheduledValues(start)
      param.setValueAtTime(initial, start)
      for (let i = 0; i <= 110; i++) {
        const t = i * 0.02
        param.linearRampToValueAtTime(get(speed(at(t)), t), start + 0.014 + t)
      }
    }
    for (const rotor of rotors) {
      curve(rotor.hz, (_, t) => at(t) / 60)
      curve(rotor.cutoff, (x) => 395 + 2745 * x + (rise ? 420 : 0))
    }
    curve(ripple, (x) => 6.8 + 3 * x)
    curve(depth, (x) => 0.05 + 0.242 * (1 - x) ** 4 + 0.125 * smooth(0.94, 1, x))
    curve(drift, (x) => 15 * (1 - x) ** 3 + 2.3 + 6.2 * smooth(0.94, 1, x))
    curve(bus.gain, (x, t) => (0.239 + 0.28 * x) * (rise ? 1 : 0.79 * (1 - smooth(0.77, 2.12, t))))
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
      rise ? 0 : 1.12 * load ** 1.5 * smooth(0, 0.045, t) * Math.exp(-5.9 * t),
    )
    if (!rise)
      timeout = window.setTimeout(() => {
        void ctx.suspend().catch(() => {})
      }, 2375)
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
    const duration = Math.max(0.045, 1.282 * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (0.917 + h * (0.369 - 0.286 * h))) -
            (h === 1 ? 42 * (1 - Math.cos(LIMITER_RAD_S * (t - duration))) : 0)
          )
        }
      : (t) => IDLE + (from - IDLE) * decay(t)
    start = performance.now()
    changing = true
    cycle++
    button.setAttribute('aria-pressed', String(rise))
    try {
      if (!audio && rise && typeof AudioContext !== 'undefined') audio = synth()
      audio?.(rise, rpmAt)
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
