import { clamp, mix, PI, smooth } from './geometry'

const IDLE = 850
const LIMIT = 7900
const LIMITER_HZ = 8.3
const LIMITER_RAD_S = 2 * PI * LIMITER_HZ
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * (1.98 + 0.74 * t)) * (1 - smooth(1.28, 1.72, t))

// Each 720° cycle fires 1, 3 on the right bank and 2, 4 on the left.
// These are even firing intervals. The two runners below have unequal
// propagation delays, so the pulses reach the collector unevenly.
function bankWave(ctx: AudioContext, left: boolean) {
  const real = new Float32Array(129)
  const imag = new Float32Array(129)
  const offset = left ? PI : 0
  for (let n = 1; n < real.length; n++) {
    const weight = 1 / (1 + (n / 9) ** 1.47)
    for (const phase of [offset, offset + PI / 2]) {
      const angle = n * phase
      const reflection = angle + n * 0.196
      const level = weight * (phase === offset ? 1 : 0.91)
      real[n] += level * (Math.cos(angle) - 0.26 * Math.cos(reflection))
      imag[n] += level * (Math.sin(angle) - 0.26 * Math.sin(reflection))
    }
  }
  return ctx.createPeriodicWave(real, imag)
}

function createAir(ctx: AudioContext, bus: GainNode) {
  const noise = ctx.createBuffer(1, 4 * ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  let state = 2212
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
    induction: band(0.98, 0),
    turbo: band(26, -0.19),
    bypass: band(1.36, 0.07),
    air,
  }
}

function createExhaust(ctx: AudioContext, bus: GainNode, air: AudioBufferSourceNode) {
  const ripple = ctx.createOscillator()
  const drift = ctx.createGain()
  const depth = ctx.createGain()
  const volume = ctx.createGain()
  ripple.frequency.value = 6.2
  drift.gain.value = 14
  depth.gain.value = 0.18
  ripple.connect(drift)
  ripple.connect(depth).connect(volume.gain)
  ripple.start()

  // Gentle shared variations in pulse strength and timing keep the engine
  // from sounding like a perfectly repeating loop at a steady speed.
  const variation = ctx.createBiquadFilter()
  variation.type = 'lowpass'
  variation.frequency.value = 31
  const roughness = ctx.createGain()
  roughness.gain.value = 3.15
  const detune = ctx.createGain()
  detune.gain.value = 231
  air.connect(variation)
  variation.connect(roughness).connect(volume.gain)
  variation.connect(detune)
  const chamber = ctx.createBiquadFilter()
  chamber.type = 'peaking'
  chamber.frequency.value = 117
  chamber.Q.value = 1.23
  chamber.gain.value = 4
  volume.connect(chamber).connect(bus)

  const start = ctx.currentTime + 0.008
  const banks = [false, true].map((left) => {
    const cylinders = ctx.createOscillator()
    cylinders.frequency.value = IDLE / 120
    cylinders.setPeriodicWave(bankWave(ctx, left))
    drift.connect(cylinders.detune)
    detune.connect(cylinders.detune)
    const collector = ctx.createBiquadFilter()
    collector.type = 'lowpass'
    collector.frequency.value = 333
    collector.Q.value = 0.48
    const runner = ctx.createDelay(0.01)
    runner.delayTime.value = left ? 0.00349 : 0.00129
    const level = ctx.createGain()
    level.gain.value = left ? 0.78 : 1
    const pan = ctx.createStereoPanner()
    pan.pan.value = left ? 0.115 : -0.115
    cylinders.connect(runner).connect(collector).connect(level).connect(pan).connect(volume)
    cylinders.start(start)
    return { hz: cylinders.frequency, cutoff: collector.frequency }
  })
  return { banks, ripple: ripple.frequency, depth: depth.gain, drift: drift.gain }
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
  highPass.frequency.value = 34
  bus.connect(highPass).connect(comp).connect(ctx.destination)
  const { air, induction, turbo, bypass } = createAir(ctx, bus)
  const { banks, depth, ripple, drift } = createExhaust(ctx, bus, air)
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
    for (const bank of banks) {
      curve(bank.hz, (_, t) => at(t) / 120)
      curve(bank.cutoff, (x) => 333 + 1740 * x + (rise ? 330 : 0))
    }
    const cut = (x: number) => smooth(0.941, 0.98, x)
    curve(ripple, (x) => mix(6.2, LIMITER_HZ, x))
    curve(depth, (x) => 0.045 + 0.18 * (1 - x) ** 4 + 0.33 * cut(x))
    curve(drift, (x) => 14 * (1 - x) ** 3 + 2.5 + 5.7 * cut(x))
    curve(bus.gain, (x, t) => (0.273 + 0.235 * x) * (rise ? 1 : 0.78 * (1 - smooth(0.87, 2.12, t))))
    curve(induction.hz, (x) => 195 + 650 * x)
    curve(induction.gain, (x) => 0.173 + (rise ? 0.401 : 0.151) * x)

    // A single turbo spools up under load. When the throttle closes, the
    // turbine runs down more slowly than the crank and the bypass opens.
    const spool = (x: number, t: number) =>
      rise ? mix(load, x, 1 - Math.exp(-4.2 * t)) : Math.max(x, load * Math.exp(-1.35 * t))
    curve(turbo.hz, (x, t) => 710 + 2410 * spool(x, t))
    curve(turbo.gain, (x, t) => 0.382 * smooth(0.17, 0.69, spool(x, t)))
    curve(bypass.hz, (_, t) => 974 + 1500 * load * Math.exp(-3.6 * t))
    curve(bypass.gain, (_, t) =>
      rise ? 0 : 1.31 * load ** 1.45 * smooth(0, 0.045, t) * Math.exp(-5.31 * t),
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
    const duration = Math.max(0.045, 1.495 * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (0.805 + h * (0.72 - 0.525 * h))) -
            (h === 1 ? 65 * (1 - Math.cos(LIMITER_RAD_S * (t - duration))) : 0)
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
