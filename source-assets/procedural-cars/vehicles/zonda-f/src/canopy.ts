import * as T from 'three'
import { PI, V, patch, spline, mix, oval, trace, sweep, mat, smooth } from '../../../shared/geometry'
import type { Finish } from '../../../shared/finish'
import { top } from './body'
const roofline = [
  [-1.19, 0.666, 0.65],
  [-1.12, 0.723, 0.655],
  [-0.965, 0.82, 0.666],
  [-0.68, 0.996, 0.688],
  [-0.42, 1.114, 0.691],
  [-0.215, 1.165, 0.696],
  [0.01, 1.18, 0.707],
  [0.275, 1.156, 0.703],
  [0.46, 1.091, 0.698],
  [0.7, 0.952, 0.69],
  [0.95, 0.828, 0.664],
  [1.15, 0.768, 0.61],
]
const aBase = (t: number) => -1.127 + 0.408 * t ** 3.15
const post = (t: number) => -0.215 - 0.109 * t * t - 0.388 * smooth(0.665, 0.995, t) ** 1.33
const lower = (x: number) => 0.704 + 0.038 * smooth(-0.87, -0.04, x) + 0.069 * smooth(-0.07, 0.68, x)
function canopy(x: number, t: number, s: number, rise = 0) {
  const h = spline(roofline, x),
    w = spline(roofline, x, 2)
  const dz = 0.22 * t * t + 0.78 * (1 - Math.sqrt(Math.max(0, 1 - t ** 3.95)))
  const plane = mix(h, lower(x), dz)
  const scuttle = 0.724 + 0.006 * t * t
  return V(
    x,
    plane +
      (scuttle - mix(spline(roofline, aBase(t)), lower(aBase(t)), dz)) *
        (1 - smooth(aBase(t), aBase(t) + 0.41, x)) +
      rise * 0.7,
    s * t * (w + rise),
  )
}
export function createCanopy(body: T.Group, f: Finish) {
  const { carbon, paint, seal, glass, dark, chrome } = f
  // Remove opaque clamshell samples beneath the cabin.
  for (const obj of body.children) {
    if (!(obj instanceof T.Mesh) || obj.name !== 'Clamshell • crown') continue
    const g: T.BufferGeometry = obj.geometry
    const indices = g.index!,
      pos = g.attributes.position,
      kept: number[] = []
    for (let i = 0; i < indices.count; i += 3) {
      const id = indices.getX(i),
        x = pos.getX(id),
        z = Math.abs(pos.getZ(id))
      if (x > aBase(z / 0.68) + 0.065 && x < 0.633 && z < 0.64) continue
      kept.push(id, indices.getX(i + 1), indices.getX(i + 2))
    }
    g.setIndex(kept)
  }
  // Close the triangular C-pillar returns into the rear deck.
  for (const s of [-1, 1]) {
    patch(
      body,
      'Rear haunch insert',
      carbon,
      22,
      10,
      (u, v) => {
        const x = 0.681 + 0.126 * u
        const z = spline(roofline, 0.681, 2)
        const p = canopy(0.681, 1, s).lerp(top(0.808, z * 1.055, s, 0.004), u)
        return p.lerp(top(x, z + u * 0.055, s, 0.001), v)
      },
      s > 0,
    )
  }
  const rubber = mat(0x090b0e, 0.23, 0.34)
  for (const s of [-1, 1]) {
    const bottom = (t: number) => canopy(aBase(t), t, s)
    const wind = (u: number, v: number) => canopy(mix(aBase(v), post(v), u), v, s)
    patch(body, 'Windscreen', glass, 56, 52, wind, s > 0)
    patch(
      body,
      'Scuttle',
      carbon,
      48,
      8,
      (u, v) => {
        const p = bottom(u)
        return p.lerp(top(p.x - 0.069, u * 0.687, s, 0.002), v)
      },
      s < 0,
    )
    sweep(body, 'Windshield foot', seal, 0.012, bottom)
    sweep(body, 'A-pillar • seal', seal, 0.023, (t) => canopy(post(t), t, s))
    sweep(body, 'A-pillar • carbon', carbon, 0.017, (t) => canopy(post(t), t, s, 0.011))
    const arc = (t: number) => 0.411 - 0.053 * t - 0.018 * t * t
    const border = 0.716
    const roof = (u: number, v: number) => {
      const k = border * v
      return canopy(mix(post(k), arc(k), u), k, s)
    }
    patch(body, 'Roof', carbon, 36, 24, roof, s > 0)
    const backB = (t: number) => 0.443 + 0.047 * t * t + 0.032 * smooth(0.73, 1, t)
    patch(body, 'B-pillar', carbon, 15, 44, (u, t) => canopy(mix(arc(t), backB(t), u), t, s), s > 0)
    patch(
      body,
      'Door glass',
      glass,
      52,
      42,
      (u, v) => {
        const k = mix(border, 1, v)
        return canopy(mix(post(k), arc(k), u), k, s)
      },
      s > 0,
    )
    sweep(body, 'Door arc', seal, 0.013, (u) => roof(u, 1))
    sweep(body, 'B-pillar • seal', seal, 0.01, (t) => canopy(arc(t), t, s))
    const backEnd = (t: number) => 1.117 - 0.436 * t ** 2
    patch(
      body,
      'Rear window',
      glass,
      30,
      30,
      (u, v) => {
        const k = 0.7 * v
        return canopy(mix(backB(k), backEnd(k), u), k, s)
      },
      s > 0,
    )
    patch(
      body,
      'Rear quarters',
      carbon,
      40,
      22,
      (u, v) => {
        const k = mix(0.7, 1, v)
        return canopy(mix(backB(k), backEnd(k), u), k, s)
      },
      s > 0,
    )
    sweep(body, 'Backlight • seal', seal, 0.01, (t) => canopy(backEnd(t), t, s))
    patch(
      body,
      'Rear cowl',
      carbon,
      38,
      7,
      (u, v) => {
        const p = canopy(backEnd(u), u, s)
        return p.lerp(top(p.x + 0.127, Math.abs(p.z) * 1.055, s, 0.004), v)
      },
      s > 0,
    )
    const outerSill = (u: number, v: number) => {
      const x = mix(aBase(1), backEnd(1), u)
      const p = canopy(x, 1, s),
        z = Math.abs(p.z)
      const to = top(x, 0.794 * widthAt(x), s, 0.002)
      const far = to.lerp(V(x, to.y + 0.022, s * (z + 0.035)), 0.12)
      const q = p.lerp(far, v)
      q.y -= 0.012 * Math.sin(v * PI)
      return q
    }
    function widthAt(x: number) {
      return spline(
        [
          [-0.8, 0.943],
          [-0.2, 0.91],
          [0.3, 0.924],
          [0.7, 0.961],
        ],
        x,
      )
    }
    patch(body, 'Window shoulder', paint, 84, 10, outerSill, s > 0)
    sweep(body, 'Sill • seal', rubber, 0.009, (u) => outerSill(u, 0))
    for (const x of [0.34, 0.466])
      sweep(body, 'Door pillar', rubber, 0.003, (t) => canopy(x + 0.035 * t, 0.944 + 0.055 * t, s))
    // Separate, fine stalks and small aerodynamic pods.
    const m = top(-1.14, 0.795, s, 0.003)
    oval(body, 'Mirror foot', carbon, m, 0.039, 0.021, 0.028)
    const peak = V(-1.035, 0.945, 1.057 * s)
    trace(body, 'Mirror stalk', carbon, 0.013, [
      m,
      V(-1.12, 0.822, 0.831 * s),
      V(-1.068, 0.91, 0.941 * s),
      peak,
    ])
    const pod = oval(body, 'Mirror', carbon, peak, 0.091, 0.046, 0.108)
    pod.rotation.y = -0.28 * s
    pod.rotation.x = 0.19 * s
    const mirror = oval(
      body,
      'Mirror glass',
      chrome,
      peak.clone().add(V(0.065, 0, -0.022 * s)),
      0.016,
      0.037,
      0.089,
    )
    mirror.rotation.y = 0.32 * s
    mirror.rotation.x = 0.19 * s
  }
  const w = (u: number) =>
    canopy(-1.074 + 0.171 * u, Math.abs(0.24 - 0.949 * u), u > 0.253 ? -1 : 1, 0.009)
  trace(body, 'Wiper', dark, 0.007, [w(0), w(0.125), w(0.25), w(0.4), w(0.55), w(0.7), w(0.85), w(1)])
  trace(body, 'Wiper arm', seal, 0.009, [V(-1.145, 0.724, 0), V(-1.031, 0.744, -0.052), w(0.54)])
}
