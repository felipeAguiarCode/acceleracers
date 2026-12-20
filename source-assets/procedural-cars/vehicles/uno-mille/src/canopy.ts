import * as T from 'three'
import { V, mix, patch, sweep, smooth, PI, mat, type Finish } from './geometry'
import { box, buildDoor } from './body'

type Edge = (t: number) => T.Vector3
type Surface = (u: number, v: number) => T.Vector3
function fill(g: T.Group, name: string, m: T.Material, a: Edge, b: Edge) {
  patch(g, name, m, 48, 5, (u, v) => a(u).lerp(b(u), v))
}
function surround(g: T.Group, f: Finish, fn: Surface, r = 0.011) {
  for (const end of [0, 1]) {
    sweep(g, 'Window gasket', f.seal, r, (u) => fn(end, u))
    sweep(g, 'Glass surround', f.seal, r, (u) => fn(u, end))
  }
}
function roof(x: number, t: number) {
  const y = 0.017 * Math.sin((PI * (x + 0.103)) / 1.668)
  return V(x, 1.445 + y - (0.049 + y * 0.85) * (0.45 * t * t + 0.55 * t ** 6), 0.649 * t)
}
function screen(u: number, v: number) {
  const bottom = V(-0.612 - 0.04 * (1 - u * u), 0.868 - 0.017 * u * u, 0.703 * u)
  return bottom.lerp(roof(-0.103, u), v).add(V(-0.013 * Math.sin(v * PI) * (1 - 0.7 * u * u), 0, 0))
}
const belt = (x: number) => mix(0.861, 0.873, (x + 0.59) / 2.323)
const sill = (x: number) => mix(0.737, 0.75, (x + 0.59) / 2.323)
function side(x: number, t: number, s: number) {
  return V(
    x,
    mix(belt(x), roof(x, s).y, t),
    s * (mix(sill(x), 0.649, t) + 0.005 * Math.sin(PI * t)),
  )
}
const doorStart = (v: number) => mix(-0.59, -0.077, v) - 0.005 * Math.sin(PI * v)
const doorEnd = (v: number) => mix(0.61, 0.574, v)
const rearEnd = (v: number) => mix(1.733, 1.565, v)
function pane(u: number, v: number, s: number) {
  const t = 0.014 + 0.918 * v
  const r = 0.022 * ((1 - smooth(0, 0.06, v)) ** 2 + smooth(0.94, 1, v) ** 2)
  const p = side(mix(doorStart(t) + 0.043 + r, doorEnd(t) - 0.043 - r, u), t, s)
  return p.add(V(0, 0, -0.003 * s))
}
function rearPane(u: number, v: number, s: number) {
  const t = 0.02 + 0.919 * v
  const r = 0.036 * (1 - smooth(0, 0.08, v)) ** 2 + 0.013 * smooth(0.95, 1, v) ** 2
  return side(mix(doorEnd(t) + 0.089 + r, rearEnd(t) - 0.093 - r, u), t, s).add(V(0, 0, -s * 0.006))
}
function buildRoof(g: T.Group, f: Finish) {
  const lining = mat(0x8d8982, 0.01, 0.8)
  const tile = (u: number, t: number) => roof(mix(-0.103, 1.565, u), 2 * t - 1)
  patch(g, 'Roof', f.paint, 54, 40, tile, true)
  patch(g, 'Headliner', lining, 24, 18, (u, v) => tile(u, v).add(V(0, -0.029, 0)))
  const wind = f.glass.clone()
  wind.name = 'Laminated windshield'
  wind.opacity = 0.405
  wind.color.setHex(0x1b2c39)
  wind.roughness = 0.206
  wind.metalness = 0.13
  const glass = patch(g, 'Windshield', wind, 60, 24, (u, v) => screen(2 * u - 1, v))
  glass.renderOrder = 4
  surround(g, f, (u, v) => screen(2 * u - 1, v), 0.013)
  const tint = f.glass.clone()
  tint.name = 'Quarter glass'
  tint.opacity = 0.561
  for (const s of [-1, 1]) {
    const pane = (u: number, v: number) => rearPane(u, v, s)
    const back = patch(g, 'Rear window', tint, 29, 30, pane, s < 0)
    back.renderOrder = 2
    surround(g, f, pane, 0.014)
    const end = (t: number) => side(rearEnd(t), t, s)
    const second = (t: number) => side(doorEnd(t), t, s)
    const start = (t: number) => side(doorStart(t), t, s)
    for (const e of [0, 1]) {
      fill(g, 'Window post', f.paint, e ? end : second, (u) => pane(e, u))
      fill(
        g,
        'Window rail',
        f.paint,
        (u) => pane(u, e),
        (u) => side(mix(doorEnd(e), rearEnd(e), u), e, s),
      )
    }
    fill(g, 'A pillar', f.paint, (t) => screen(s, t), start)
    fill(
      g,
      'Cowl corner',
      f.paint,
      (t) => screen(s, 0).lerp(start(0), t),
      (t) => V(mix(-0.652, -0.59, t), mix(0.841, 0.861, t), s * mix(0.674, 0.737, t)),
    )
    patch(g, 'Cowl bridge', f.dark, 28, 4, (u, v) =>
      screen(s * u, 0).lerp(V(-0.652, 0.841, s * 0.674 * u), v),
    )
    for (const [i, edge] of [start, second, end].entries()) {
      const dir = i === 1 ? 1 : -1
      const inner = (t: number) =>
        edge(t).add(V(i === 0 ? 0.022 : 0.021 * dir, i === 0 ? -0.006 : 0, -s * 0.039))
      fill(g, 'Pillar reveal', f.paint, edge, inner)
      if (i === 0) fill(g, 'Pillar return', f.paint, (t) => screen(s, t), inner)
      sweep(g, 'Interior pillar', i === 0 ? lining : f.dark, 0.016, inner)
      sweep(g, 'Upper frame seal', f.seal, 0.0029, edge)
    }
    sweep(g, 'B pillar belt', f.seal, 0.019, (t) =>
      V(0.643 - 0.017 * t, 0.47 + 0.78 * t, s * (0.624 - 0.032 * t)),
    )
    box(g, 'Belt guide', f.dark, 0.629, 1.245, 0.583 * s, 0.048, 0.065, 0.029, 0.011)
    sweep(
      g,
      'Roof gutter',
      f.paint,
      0.009,
      (u) => tile(u, s === 1 ? 1 : 0).add(V(0, 0, 0.005 * s)),
      86,
    )
    sweep(
      g,
      'Drip moulding',
      f.dark,
      0.006,
      (u) => tile(u, s === 1 ? 1 : 0).add(V(0, 0.004, 0.011 * s)),
      86,
    )
    fill(
      g,
      'Cant rail',
      lining,
      (u) => tile(u, s === 1 ? 1 : 0),
      (u) => tile(u, s === 1 ? 1 : 0).add(V(0, -0.032, -0.041 * s)),
    )
    box(g, 'Sun visor', lining, 0.036, 1.383, 0.336 * s, 0.177, 0.024, 0.434, 0.012).rotation.z =
      0.084
  }
  box(g, 'Interior lamp', lining, 0.052, 1.392, 0, 0.12, 0.024, 0.087, 0.008)
  box(g, 'Frosted cover', mat(0xd8c392), 0.052, 1.378, 0, 0.081, 0.008, 0.067)
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  buildRoof(body, f)
  const pivots: T.Group[] = []
  const sliders: ((t: number) => void)[] = []
  const glass = f.glass.clone()
  glass.name = 'Door glass'
  glass.opacity = 0.47
  glass.roughness = 0.18
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s > 0 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const surface = (u: number, v: number) => pane(u, v, s)
    surround(door, f, surface, 0.011)
    for (const i of [0, 1]) {
      fill(
        door,
        'Door frame',
        f.paint,
        (v) => surface(i, v),
        (v) => side(i ? doorEnd(v) : doorStart(v), v, s),
      )
      fill(
        door,
        'Window top',
        f.paint,
        (u) => surface(u, i),
        (u) => side(mix(doorStart(i), doorEnd(i), u), i, s),
      )
      sweep(door, 'Door frame seam', f.seal, 0.0023, (v) =>
        side(i ? doorEnd(v) : doorStart(v), v, s),
      )
    }
    patch(door, 'Mirror sail', f.seal, 9, 8, (u, v) =>
      surface(u * (0.001 + 0.136 * (1 - v)), v * 0.346).add(V(0, 0, s * 0.003)),
    )
    sweep(door, 'Weatherstrip', f.dark, 0.011, (t) => surface(t, 0))
    sweep(door, 'Inner seal', f.seal, 0.009, (t) => surface(t, 1).add(V(0, 0, -0.007 * s)))
    const runner = new T.Group()
    runner.name = s === 1 ? 'Glass_L' : 'Glass_R'
    const win = patch(runner, 'Side window', glass, 27, 26, surface, s < 0)
    win.renderOrder = 3
    sliders.push((t) => {
      runner.visible = t < 0.994
      if (!runner.visible) return
      const pos = win.geometry.getAttribute('position')
      for (let j = 0; j <= 26; j++)
        for (let i = 0; i <= 27; i++) {
          const p = surface(i / 27, (j / 26) * (1 - t))
          pos.setXYZ(j * 28 + i, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      win.geometry.computeVertexNormals()
      win.geometry.computeBoundingSphere()
    })
    const pivot = new T.Group()
    pivot.name = s > 0 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.586, 0.528, 0.753 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    pivots.push(pivot)
    car.add(pivot)
  }
  return {
    openDoors: (t: number) =>
      pivots.forEach((p, i) => (p.rotation.y = (i === 0 ? -1 : 1) * 1.138 * t)),
    setWindows: (t: number) => sliders.forEach((slide) => slide(t)),
  }
}
