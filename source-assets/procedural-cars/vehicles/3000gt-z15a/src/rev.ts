import { clamp, mix, PI } from './geometry'

const IDLE = 850
const LIMIT = 6500
const speed = (rpm: number) => clamp((rpm - IDLE) / (LIMIT - IDLE))
const decay = (t: number) => Math.exp(-t * 3.4) * (1 - clamp((t - 1.28) / 0.34))
// Model the two exhaust banks individually. Each one produces three
// pulses per four-stroke cycle. The other bank fires 120 crank degrees later.
function engineWave(context: AudioContext, bank: number) {
  const cos = new Float32Array(121)
  const sin = new Float32Array(121)
  const strengths = bank ? [0.944, 1.03, 0.963] : [1, 0.979, 1.052]
  for (let harmonic = 1; harmonic < cos.length; harmonic++) {
    const pulse = 1 / (1 + 0.081 * harmonic) ** 1.28
    const gain = pulse * (1 + 0.49 * Math.exp(-(((harmonic - 6) / 2.4) ** 2)))
    for (const [i, strength] of strengths.entries()) {
      const phase = 2 * PI * (i / 3 + bank / 6 + 0.00125 * Math.sin(11 * i + bank)) * harmonic
      cos[harmonic] += strength * gain * Math.cos(phase)
      sin[harmonic] += strength * gain * Math.sin(phase)
    }
    if (harmonic === 2) sin[harmonic] += 0.28
    if (harmonic === 3) cos[harmonic] += 0.812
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
  const flutter = ctx.createOscillator()
  const drift = ctx.createGain()
  flutter.frequency.value = 12.8
  drift.gain.value = 6
  flutter.connect(drift)
  flutter.start()
  const banks = [0, 1].map((bank) => {
    const exhaust = ctx.createOscillator()
    exhaust.setPeriodicWave(engineWave(ctx, bank))
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.43
    const gain = ctx.createGain()
    gain.gain.value = bank ? 0.59 : 0.654
    const spread = ctx.createStereoPanner()
    spread.pan.value = bank ? 0.275 : -0.275
    const path = ctx.createDelay(0.02)
    path.delayTime.value = bank ? 0.00225 : 0.00107
    drift.connect(exhaust.detune)
    exhaust.connect(filter).connect(path).connect(gain).connect(spread).connect(amp)
    exhaust.start()
    return { exhaust, filter }
  })
  const buf = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
  const data = buf.getChannelData(0)
  let state = 1999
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
    for (const [i, bank] of banks.entries()) {
      animate(bank.exhaust.frequency, (t) => at(t) / 120)
      animate(bank.filter.frequency, (_, x) => 312 + 92 * i + (1490 + 152 * i) * x + (rise ? 243 : 0))
    }
    animate(flutter.frequency, (_, x) => 13.1 + x * 26)
    animate(drift.gain, (_, x) => 9.8 - 6.2 * x)
    animate(amp.gain, (t, x) => (0.168 + 0.224 * x) * (rise ? 1 : 1 - clamp((t - 0.56) / 1.041)))
    animate(rush.hz, (_, x) => 155 + 664 * x)
    animate(rush.gain, (_, x) => 0.207 + 0.421 * x)
    animate(turbine.hz, (_, x) => 935 + 2750 * x)
    animate(turbine.gain, (_, x) => 0.175 * x * x)
    const boost = speed(at(0)) ** 1.49
    animate(release.hz, (t) => 940 + 1910 * Math.exp(-t * 5))
    animate(release.gain, (t) =>
      rise ? 0 : 1.49 * boost * Math.exp(-5.8 * t) * (0.92 + 0.08 * Math.sin(86 * t)),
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
    const duration = Math.max(0.045, 1.43 * (1 - speed(from)))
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
