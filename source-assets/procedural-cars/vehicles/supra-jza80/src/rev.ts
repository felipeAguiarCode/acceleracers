import { clamp, mix, PI } from './geometry'

const IDLE = 850
const LIMIT = 6500
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * 3.4) * (1 - clamp((t - 1.28) / 0.34))
// Plan the same rev envelope on the audio clock and on the tachometer.
// A four-stroke six-cylinder has six exhaust pulses per two revolutions.
function engineWave(context: AudioContext) {
  const cos = new Float32Array(129),
    sin = new Float32Array(129)
  const strengths = [1, 0.85, 0.972, 0.91, 1.1, 0.93]
  for (let harmonic = 1; harmonic < cos.length; harmonic++) {
    const falloff = 1 / Math.pow(1 + harmonic * 0.085, 1.35)
    const gain = falloff * (harmonic === 3 ? 2.1 : 1)
    for (const [k, strength] of strengths.entries()) {
      const phase = 2 * PI * (k / 6 + 0.002 * Math.sin(13 * k)) * harmonic
      cos[harmonic] += strength * gain * Math.cos(phase)
      sin[harmonic] += strength * gain * Math.sin(phase)
    }
    if (harmonic === 3) sin[harmonic] += 1.47
    if (harmonic === 9) cos[harmonic] += 0.56
  }
  return context.createPeriodicWave(cos, sin)
}
function synth() {
  const ctx = new AudioContext()
  const amp = ctx.createGain()
  amp.gain.value = 0
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 4
  amp.connect(comp).connect(ctx.destination)
  const exhaust = ctx.createOscillator()
  exhaust.setPeriodicWave(engineWave(ctx))
  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.Q.value = 0.44
  exhaust.connect(lowpass).connect(amp)
  exhaust.start()
  const flutter = ctx.createOscillator(),
    drift = ctx.createGain()
  flutter.frequency.value = 18.2
  drift.gain.value = 10
  flutter.connect(drift).connect(exhaust.detune)
  flutter.start()
  const buf = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
  const data = buf.getChannelData(0)
  let state = 1994
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    data[i] = state / 2147483648 - 1
  }
  const air = ctx.createBufferSource()
  air.buffer = buf
  air.loop = true
  air.start()
  function noise(q: number) {
    const filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    filter.type = 'bandpass'
    filter.Q.value = q
    gain.gain.value = 0
    air.connect(filter).connect(gain).connect(amp)
    return { gain: gain.gain, hz: filter.frequency }
  }
  const rush = noise(0.84),
    turbine = noise(12.7),
    release = noise(1.92)
  let timeout = 0
  return (rise: boolean, at: (seconds: number) => number) => {
    clearTimeout(timeout)
    void ctx.resume().catch(() => {})
    const t0 = ctx.currentTime
    const animate = (param: AudioParam, fn: (t: number, x: number) => number) => {
      param.cancelScheduledValues(t0)
      param.setValueAtTime(param.value, t0)
      for (let i = 0; i <= 58; i++) {
        const t = i * 0.03
        param.linearRampToValueAtTime(fn(t, speed(at(t))), t0 + 0.016 + t)
      }
    }
    animate(exhaust.frequency, (t) => at(t) / 120)
    animate(lowpass.frequency, (_, x) => 330 + 1410 * x + (rise ? 310 : 0))
    animate(amp.gain, (t, x) => (0.151 + 0.172 * x) * (rise ? 1 : 1 - clamp((t - 0.56) / 1.041)))
    animate(rush.hz, (_, x) => 155 + 664 * x)
    animate(rush.gain, (_, x) => 0.31 + 0.5 * x)
    animate(turbine.hz, (_, x) => 855 + 3110 * x)
    animate(turbine.gain, (_, x) => 0.175 * x * x)
    const boost = speed(at(0)) ** 1.49
    animate(release.hz, (t) => 940 + 1910 * Math.exp(-t * 5))
    animate(release.gain, (t) =>
      rise ? 0 : 1.68 * boost * Math.exp(-5.8 * t) * (0.92 + 0.08 * Math.sin(86 * t)),
    )
    if (!rise)
      timeout = window.setTimeout(() => {
        void ctx.suspend().catch(() => {})
      }, 1950)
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
    const duration = Math.max(0.045, 1.55 * (1 - speed(from)))
    rpmAt = rise
      ? (t) => {
          const h = clamp(t / duration)
          return (
            mix(from, LIMIT, h * (1.28 - 0.28 * h)) -
            (h === 1 ? 26 * (1 - Math.cos(32 * (t - duration))) : 0)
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
