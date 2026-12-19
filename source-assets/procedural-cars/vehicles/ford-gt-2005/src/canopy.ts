import * as T from 'three'
import { PI, patch, sweep, oval, trace, mix, V, type Finish } from './geometry'
import { top } from './shape'
import { A, B, C, WIN, waist, windshieldX, doorBase } from './body'

const R = 0.613,
  DIV = 0.296
const lead = (z: number) => -0.215 + 0.105 * (z / R) ** 2
export function roof(x: number, z: number) {
  return V(x, 1.125 - 0.023 * ((x - 0.161) / 0.42) ** 2 - 0.048 * (Math.abs(z) / R) ** 3.2, z)
}
const glass = (u: number, t: number) => {
  const z = WIN * u
  const b = top(windshieldX(z), z)
  const a = roof(lead(u * R), u * R)
  return b
    .lerp(a, t)
    .add(V(-0.052, 0.051, Math.sign(u) * 0.041 * Math.abs(u) ** 2).multiplyScalar(4 * t * (1 - t)))
}
function sideGlass(u: number, v: number, s: number) {
  const w = glass(s, v)
  const p = waist(mix(A, B, u), s)
  const h = roof(mix(lead(R), B, u), s * R)
  p.lerp(h, v)
  return p
    .add(w.sub(waist(A, s).lerp(roof(lead(R), s * R), v)).multiplyScalar(1 - u))
    .add(V(0, 0, s * 0.023 * u * 4 * v * (1 - v)))
}
function capPart(g: T.Group, f: Finish, a: number, b: number, end: number) {
  const surface = (u: number, v: number) => {
    const z = mix(a, b, u)
    return roof(mix(lead(z), end, v), z)
  }
  patch(g, 'GT roof', f.paint, 28, 32, surface)
  patch(g, 'Headliner', f.dark, 20, 17, (u, v) => surface(u, v).add(V(0, -0.023, 0)), true)
  for (const i of [0, 1]) {
    patch(g, 'Roof frame', f.paint, 36, 2, (t, v) => surface(i, t).add(V(0, -0.023 * v, 0)))
    patch(g, 'Roof flange', f.paint, 36, 2, (t, v) => surface(t, i).add(V(0, -0.023 * v, 0)))
  }
}
function windshield(g: T.Group, f: Finish) {
  const tint = f.glass.clone()
  tint.name = 'Laminated windscreen'
  tint.opacity = 0.606
  tint.roughness = 0.102
  patch(g, 'Windscreen', tint, 74, 28, (u, v) => glass(2 * u - 1, v))
  for (const j of [0, 1]) {
    sweep(g, 'Screen seal', f.seal, j ? 0.012 : 0.015, (t) => glass(t * 2 - 1, j))
    patch(g, 'Ceramic trim', f.dark, 64, 3, (u, v) =>
      glass(2 * u - 1, j ? 1 - 0.045 * v : 0.034 * v).add(V(0.002, -0.002, 0)),
    )
  }
  for (const s of [-1, 1]) {
    patch(g, 'A post', f.paint, 46, 8, (u, v) =>
      glass(s, u).add(
        V(0.02 * Math.cos(PI * v), 0.029 * Math.cos(PI * v), s * 0.017 * Math.sin(PI * v)),
      ),
    )
    sweep(g, 'Pillar', f.dark, 0.024, (t) => glass(s, t).add(V(0.009, -0.012, -s * 0.009)))
    sweep(g, 'Rain channel', f.paint, 0.014, (t) => glass(s, t).add(V(0.003, 0.011, s * 0.005)))
    sweep(g, 'Seal', f.seal, 0.005, (t) => glass(0.985 * s, t))
    const base = s < 0 ? -0.75 : 0.055
    const w = (u: number) =>
      glass(base + 0.764 * u, 0.054 + 0.025 * u + 0.006 * s).add(V(-0.005, 0.006, 0))
    sweep(g, 'Wiper blade', f.seal, 0.007, w, 32)
    sweep(g, 'Wiper rail', f.dark, 0.004, (t) => w(t).add(V(-0.008, 0.009, 0)), 32)
    trace(g, 'Wiper arm', f.dark, 0.007, [
      glass(base - 0.026, 0.01),
      w(0.08).add(V(-0.004, 0.019, 0)),
      w(0.491).add(V(-0.007, 0.013, 0)),
    ])
  }
}
function mirrors(door: T.Group, f: Finish, s: number) {
  const foot = waist(-0.61, s)
  const center = V(-0.525, 0.805, s * 1.006)
  const pod = new T.Group()
  pod.position.copy(center)
  pod.rotation.y = -s * 0.217
  door.add(pod)
  oval(door, 'Mirror base', f.seal, foot, 0.064, 0.023, 0.039)
  trace(door, 'Mirror arm', f.dark, 0.017, [
    foot,
    V(-0.594, 0.763, s * 0.879),
    V(-0.55, 0.795, s * 0.962),
  ])
  trace(door, 'Mirror support', f.paint, 0.015, [
    foot,
    V(-0.602, 0.763, s * 0.884),
    V(-0.552, 0.8, s * 0.963),
  ])
  const shell = (u: number, v: number) => {
    const a = 2 * PI * u
    return V(
      -0.085 * Math.cos(v * 1.77),
      0.054 * Math.sin(v * 1.77) * Math.sin(a),
      0.111 * Math.sin(v * 1.77) * Math.cos(a),
    )
  }
  patch(pod, 'Mirror cap', f.paint, 36, 12, shell)
  oval(pod, 'Mirror rim', f.dark, V(0.017, 0, 0), 0.01, 0.055, 0.11)
  oval(pod, 'Mirror lens', f.chrome, V(0.024, 0, 0), 0.008, 0.048, 0.099)
}
function doorWindow(door: T.Group, runner: T.Group, f: Finish, s: number) {
  const tint = f.glass.clone()
  tint.name = 'Side glass'
  tint.opacity = 0.616
  const q = (u: number, v: number) => sideGlass(u, v, s)
  const split = (v: number) => 0.287 * (1 - v) + 0.069
  patch(runner, 'Side light', tint, 36, 24, (u, v) => q(mix(split(v), 0.952, u), v * 0.945), s < 0)
  patch(door, 'Quarter light', tint, 19, 24, (u, v) => q(mix(0.024, split(v), u), v * 0.945), s < 0)
  sweep(door, 'Window channel', f.dark, 0.01, (t) => q(split(t), t * 0.945))
  patch(door, 'B post trim', f.dark, 5, 18, (u, v) => q(mix(0.949, 1, u), v))
  sweep(door, 'B post', f.paint, 0.02, (t) => q(1, t))
  sweep(door, 'Window surround', f.dark, 0.013, (t) => q(0.957, t))
  sweep(door, 'Window trim', f.seal, 0.012, (t) => q(t, 0.016))
  sweep(door, 'Door glass seal', f.dark, 0.019, (t) => q(t, 0.95))
  sweep(door, 'Door cant rail', f.paint, 0.016, (t) => q(t, 0.987))
  sweep(door, 'Guide rail', f.dark, 0.009, (t) => q(0.019, t))
  mirrors(door, f, s)
}
export function canopy(body: T.Group, car: T.Group, f: Finish) {
  windshield(body, f)
  capPart(body, f, -DIV, DIV, C)
  const hinges: T.Group[] = [],
    runners: T.Group[] = []
  for (const s of [1, -1]) {
    const pivot = new T.Group(),
      door = new T.Group(),
      runner = new T.Group()
    const key = s === 1 ? 'L' : 'R'
    pivot.name = 'Door_' + key
    door.name = 'Door shell ' + key
    runner.name = 'Glass_' + key
    runner.userData.dynamic = true
    pivot.position.set(A, 0.488, s * 0.834)
    door.position.copy(pivot.position).negate()
    car.add(pivot)
    pivot.add(door)
    door.add(runner)
    doorBase(door, f, s)
    doorWindow(door, runner, f, s)
    capPart(door, f, s * DIV, s * R, B)
    sweep(door, 'Roof door cut', f.seal, 0.0033, (t) => roof(mix(lead(DIV), B, t), s * DIV))
    sweep(door, 'Roof door cut', f.seal, 0.0033, (t) => roof(B, s * mix(DIV, R, t)))
    // Fixed T bar behind the cut-away door roofs.
    patch(body, 'T bar', f.paint, 22, 15, (u, v) => roof(mix(B, C, u), mix(DIV, R, v) * s))
    patch(body, 'B post', f.paint, 16, 24, (u, v) => {
      const a = sideGlass(1, v, s)
      const b = top(C, s * 0.83)
        .lerp(roof(C, s * R), v)
        .add(V(0, 0, s * 0.024 * 4 * v * (1 - v)))
      return a.lerp(b, u)
    })
    sweep(body, 'Cabin seal', f.dark, 0.018, (t) => sideGlass(1, t, s).add(V(0.002, 0, -0.026 * s)))
    const post = V(B + 0.047, 0.855, s * 0.679)
    oval(body, 'B post inner', f.dark, post, 0.054, 0.117, 0.04)
    hinges.push(pivot)
    runners.push(runner)
  }
  return {
    openDoors(t: number) {
      hinges.forEach((h, i) => {
        h.rotation.y = (i ? 1 : -1) * 1.054 * t
        h.position.z = (i ? -1 : 1) * (0.834 + t * 0.047)
        h.position.y = 0.488 + t * 0.032
      })
    },
    setWindows(t: number) {
      runners.forEach((g, i) => {
        g.position.set(-0.023 * t, -0.385 * t, (i ? -1 : 1) * 0.025 * t)
        g.visible = t < 0.97
      })
    },
  }
}
