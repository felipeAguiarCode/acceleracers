import * as T from 'three'
import { PI, clamp } from './geometry'
import type { LightTuning, Softbox } from './types'

// Ambiente do Zonda F. Cada carro pode trocar softboxes, posições e intensidades.
const BOXES: Softbox[] = [
  [1.53, -0.26, 0.84, 0.034, 0.73, 0.77, 0.88],
  [-1.6, -0.27, 1.04, 0.054, 0.68, 0.72, 0.85],
  [1.31, -0.47, 0.54, 0.14, 0.43, 0.45, 0.49],
  [-1.29, -0.55, 0.64, 0.12, 0.34, 0.39, 0.43],
  [1.12, 1.12, 0.54, 0.11, 6.4, 6.9, 8.4],
  [-1.21, 1.05, 0.69, 0.085, 7, 8, 9],
  [2.37, 0.58, 0.66, 0.126, 4, 4.95, 6],
  [-2.58, 0.32, 0.69, 0.061, 6.5, 7, 7.7],
  [0.02, 0.65, 0.67, 0.061, 5.5, 5.2, 4.9],
  [-0.05, 0.58, 0.67, 0.016, 6, 6, 6],
  [1.45, 0.26, 0.95, 0.033, 3.8, 4.0, 4.5],
  [-1.53, 0.19, 0.98, 0.03, 4, 4.6, 5.7],
  [0.59, 0.09, 0.18, 0.015, 7, 3.75, 1.36],
  [2.83, 0.14, 0.18, 0.012, 8, 4.1, 2.25],
  [-0.97, 0.4, 0.14, 0.25, 1.7, 2.1, 2.5],
  [2.63, 0.82, 0.3, 0.012, 3.75, 3.8, 4],
  [-0.81, 0.85, 0.49, 0.04, 7.5, 7.5, 7.5],
  [0.69, 1.42, 0.99, 0.08, 4, 4.4, 5.5],
]
const DEFAULT_LIGHT: LightTuning = {
  boxes: {},
  extra: [],
  key: [-4, 6, 2, 0xfff7ee],
  rim: [2.5, 2.3, -3.8, 0x7ab9ff],
  intensity: { key: [1.45, 1.86], rim: [2.22, 1.44], fill: [0.6, 0.85], env: [0.74, 0.94] },
}

// Linear floating-point environment. Long bright strips trace the fender curves.
export function softboxes(scene: T.Scene, renderer: T.WebGLRenderer, tuning: Partial<LightTuning> = {}) {
  const light = { ...DEFAULT_LIGHT, ...tuning }
  const { intensity } = light
  const boxes = [...BOXES.map((box, i) => light.boxes[i] ?? box), ...light.extra]
  const w = 1024,
    h = 512,
    data = new Uint16Array(w * h * 4),
    half = T.DataUtils.toHalfFloat
  for (let j = 0; j < h; j++) {
    const b = PI * ((j + 0.5) / h - 0.5)
    for (let i = 0; i < w; i++) {
      const a = PI * 2 * ((i + 0.5) / w - 0.5),
        k = 4 * (j * w + i)
      const fall = Math.max(0, Math.sin(b))
      const halo = Math.exp(-(((b - 0.1) * 8) ** 2))
      const base =
        b < 0 ? 0.015 + 0.052 * Math.max(0, -Math.sin(2 * b)) : 0.14 + 0.42 * fall + 0.19 * halo
      let r = base * 0.86,
        g = base * 0.963,
        bl = base * 1.18
      for (const [cx, cy, dx, dy, red, green, blue] of boxes) {
        const xa = Math.abs(a - cx)
        const ex = Math.min(xa, PI * 2 - xa) / dx,
          ey = Math.abs(b - cy) / dy
        if (ex > 1.1 || ey > 1.12) continue
        const value = clamp(9 * (1.08 - ex)) * clamp(9 * (1.09 - ey)) * (1 - 0.3 * ex * ex)
        r += red * value
        g += green * value
        bl += blue * value
      }
      data[k] = half(r)
      data[k + 1] = half(g)
      data[k + 2] = half(bl)
      data[k + 3] = half(1)
    }
  }
  const hdr = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType)
  hdr.mapping = T.EquirectangularReflectionMapping
  hdr.needsUpdate = true
  const pm = new T.PMREMGenerator(renderer)
  const target = pm.fromEquirectangular(hdr)
  scene.environment = target.texture
  scene.environmentIntensity = intensity.env[0]
  hdr.dispose()
  pm.dispose()
  scene.add(new T.HemisphereLight(0xd5e4ff, 0x594650, 0.38))
  function directional(x: number, y: number, z: number, color: number, power: number) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  const key = directional(...light.key, intensity.key[0])
  const rim = directional(...light.rim, intensity.rim[0])
  if (light.front) directional(...light.front)
  const fill = directional(-2, 1.6, -1.7, 0xb8d5ff, intensity.fill[0])
  return (studio: boolean) => {
    const pick = ([night, day]: [number, number]) => (studio ? day : night)
    key.intensity = pick(intensity.key)
    rim.intensity = pick(intensity.rim)
    fill.intensity = pick(intensity.fill)
    scene.environmentIntensity = pick(intensity.env)
  }
}
