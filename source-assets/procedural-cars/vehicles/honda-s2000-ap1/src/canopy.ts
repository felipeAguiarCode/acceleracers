import * as T from 'three'
import { V, mix, smooth, PI, sweep, patch, mat, oval, trace, type Finish } from './geometry'
import { buildDoor, crown } from './body'

export const windshield = (w: number, t: number) => {
  const x = mix(-0.297 + 0.19 * w * w, 0.134 + 0.072 * w * w, t) - 0.01 * Math.sin(t * PI)
  return V(x, mix(0.862 - 0.014 * w * w, 1.25 - 0.028 * w * w, t), w * mix(0.731, 0.589, t))
}
const header = (w: number) => windshield(w, 1)
function screenAssembly(body: T.Group, f: Finish) {
  const { paint, seal, dark } = f
  const screen = (u: number, t: number) => windshield(2 * u - 1, t)
  const glass = f.glass.clone()
  glass.color.setHex(0x254060)
  glass.opacity = 0.262
  glass.side = T.DoubleSide
  glass.clearcoat = 0.2
  glass.name = 'Tinted windscreen'
  const shield = patch(body, 'Windshield', glass, 68, 36, (u, v) =>
    screen(mix(0.023, 0.977, u), mix(0.027, 0.959, v)),
  )
  shield.renderOrder = 2
  for (const i of [0, 1]) {
    const h = (u: number, v: number) => screen(u, i === 0 ? 0.039 * v : 1 - 0.061 * v)
    patch(body, 'Windscreen frame', paint, 72, 8, h)
    sweep(body, 'Screen seal', seal, 0.011, (t) => h(t, 1), 74)
    const edge = (t: number) => screen(i, t)
    const pillar = (u: number, v: number) => screen(i === 0 ? u * 0.032 : 1 - u * 0.032, v)
    patch(body, 'A pillar', paint, 8, 46, pillar)
    sweep(body, 'Windscreen frame', paint, 0.019, edge, 56)
    sweep(body, 'Pillar seal', seal, 0.0102, (v) => pillar(1, v), 51)
    sweep(body, 'Interior trim', dark, 0.022, (t) => edge(t).add(V(0.018, -0.01, 0)), 52)
    sweep(body, 'Inner pillar', dark, 0.02, (t) => pillar(0.58, t).add(V(0.014, -0.02, 0)))
    const blade = (t: number) =>
      screen(0.043 + i * 0.456 + 0.393 * t, 0.049 + 0.032 * Math.sin(PI * t)).add(V(-0.01, 0.008, 0))
    const base = screen(0.39 + i * 0.464, 0).add(V(-0.031, -0.007, 0))
    sweep(body, 'Blade', seal, 0.0068, blade)
    trace(body, 'Wiper arm', dark, 0.0056, [
      base,
      base.clone().add(V(-0.014, 0.029, -0.02)),
      blade(0.44).add(V(-0.006, 0.006, 0)),
    ])
    oval(body, 'Wiper pivot', dark, base, 0.016, 0.011, 0.016, 20)
    const s = i ? 1 : -1
    sweep(
      body,
      'Sun visor',
      dark,
      0.024,
      (u) => header(s * mix(0.215, 0.853, u)).add(V(0.022, -0.038, 0)),
      35,
    )
  }
  sweep(body, 'Windshield header', paint, 0.019, (t) => header(t * 2 - 1), 75)
  sweep(
    body,
    'Windshield header liner',
    dark,
    0.022,
    (t) => header(t * 2 - 1).add(V(0.016, -0.012, 0)),
    75,
  )
  trace(body, 'Mirror stay', dark, 0.009, [V(0.113, 1.232, 0), V(0.163, 1.16, 0)])
  oval(body, 'Rear-view mirror', dark, V(0.163, 1.16, 0), 0.023, 0.034, 0.119)
  oval(body, 'Rear-view mirror glass', f.chrome, V(0.175, 1.161, 0), 0.014, 0.029, 0.111)
  patch(body, 'Parcel shelf', seal, 36, 8, (u, v) =>
    V(mix(1.014, 1.215, v), 0.833 + 0.018 * v, (2 * u - 1) * 0.66),
  )
  for (const s of [-1, 1]) {
    patch(body, 'Cockpit piping', dark, 33, 7, (u, v) =>
      crown(mix(0.804, 1.224, u), s).lerp(V(mix(0.804, 1.224, u), 0.809, 0.66 * s), v),
    )
    patch(body, 'Quarter wall', seal, 21, 12, (u, v) =>
      V(mix(0.802, 1.054, u), mix(0.233, 0.858, v), s * 0.667),
    )
    sweep(body, 'Top clip', seal, 0.016, (u) => V(0.813 + 0.199 * u, 0.864 + 0.023 * u, s * 0.71))
  }
  patch(body, 'Dash extension', seal, 55, 8, (u, v) => screen(u, 0).add(V(0.037 * v, -0.049 * v, 0)))
}
// Parametric panels follow the folding frame. Extra cloth gathers between
// the bows as the front bar travels over the seats into the rear shelf.
function foldingTop(car: T.Group, f: Finish) {
  const group = new T.Group()
  group.name = 'Soft top'
  group.userData.dynamic = true
  car.add(group)
  const fabric = mat(0x181a20, 0.026, 0.84),
    binding = mat(0x070a0f, 0.03, 0.47)
  fabric.name = 'Black canvas'
  binding.name = 'Soft top edging'
  const vinyl = f.glass.clone()
  vinyl.name = 'AP1 • Rear glass'
  vinyl.side = T.DoubleSide
  vinyl.opacity = 0.44
  let extent = 0
  type Surface = (u: number, v: number) => T.Vector3
  const updates: (() => void)[] = []
  const sheet = (name: string, m: T.Material, n: number, k: number, fn: Surface) => {
    const mesh = patch(group, name, m, n, k, fn)
    const g = mesh.geometry
    updates.push(() => {
      const a = g.getAttribute('position')
      for (let i = 0; i < a.count; i++) {
        const p = fn((i % (n + 1)) / n, Math.floor(i / (n + 1)) / k)
        a.setXYZ(i, p.x, p.y, p.z)
      }
      a.needsUpdate = true
      g.computeVertexNormals()
      // A collapsed corner on a folded seam can leave one zero-length normal.
      const normals = g.getAttribute('normal')
      for (let j = 0; j < normals.count; j++) {
        if (normals.getX(j) === 0 && normals.getY(j) === 0 && normals.getZ(j) === 0)
          normals.setXYZ(j, 0, 1, 0)
      }
      g.computeBoundingSphere()
    })
  }
  const lid = (w: number, u: number) => {
    const t = extent,
      rise = Math.sin(t * PI),
      w2 = w * w
    const p = header(w).lerp(
      V(0.986 - 0.098 * w2 - 0.101 * w2 ** 4, 1.246 - 0.048 * w2, 0.603 * w),
      u,
    )
    p.y += 0.041 * Math.sin(PI * u) + 0.006
    p.z += w * 0.01 * Math.sin(PI * u)
    const folded = V(
      1.086 + 0.132 * u + 0.017 * Math.sin(4 * PI * u) - 0.084 * w2,
      0.903 + 0.011 * Math.sin(u * 4 * PI) + 0.02 * Math.sin(u * PI) - 0.011 * w2,
      0.637 * w,
    )
    p.lerp(folded, 1 - t)
    p.y += rise * (0.384 * (1 - u) + 0.06 + 0.074 * Math.sin(PI * u * 3))
    p.x += rise * (0.17 - 0.18 * u)
    return p
  }
  const base = (w: number) => V(1.24 - 0.024 * w * w, 0.898 - 0.01 * w * w, 0.626 * w)
  const rear = (w: number, v: number) => {
    const p = lid(w, 1).lerp(base(w), v)
    p.y += 0.019 * Math.sin(v * PI)
    p.x += 0.034 * Math.sin(v * PI) * extent
    return p
  }
  sheet('Hood canvas', fabric, 39, 30, (u, v) => lid(2 * u - 1, v))
  for (const v of [0, 0.436, 0.95])
    sheet('Bow seam', binding, 43, 2, (u, k) => lid(u * 2 - 1, v + k * 0.012).add(V(0, 0.0012, 0)))
  const cut = (v: number) => 0.809 - 0.083 * (1 - smooth(0, 0.1, v)) - 0.068 * smooth(0.9, 1, v)
  sheet('Clear rear panel', vinyl, 34, 19, (u, v) => rear((2 * u - 1) * cut(v), mix(0.114, 0.816, v)))
  for (const s of [1, -1]) {
    sheet('Rear bow', fabric, 42, 8, (u, v) =>
      rear(2 * u - 1, s === 1 ? v * 0.114 : mix(0.816, 1, v)),
    )
    sheet('Quarter canvas', fabric, 11, 22, (u, v) =>
      rear(mix(cut(v), 1, u) * s, mix(0.114, 0.816, v)),
    )
    sheet('Window welt', binding, 3, 23, (u, v) =>
      rear(mix(cut(v), cut(v) + 0.021, u) * s, mix(0.114, 0.816, v)).add(V(0.001, 0.001, 0)),
    )
    const edge = (v: number) => lid(s, 1).lerp(V(0.828, 0.867, s * 0.717), v)
    sheet('Sail panel', fabric, 18, 26, (u, v) => edge(v).lerp(rear(s, v), u))
    sheet('Top rail', binding, 39, 4, (u, v) => lid(s, u).add(V(0, -0.029 * v, s * 0.004)))
    sheet('Rear rail', binding, 21, 4, (u, v) => edge(u).add(V(-0.013 * v, 0.003, s * 0.005)))
    sheet('Side fold', fabric, 28, 6, (u, v) =>
      lid(s, u).add(V(0, -mix(0.117, 0.025, extent) * v, 0.025 * s * v)),
    )
  }
  return (t: number) => {
    extent = t
    updates.forEach((fn) => fn())
  }
}
function sidePoint(s: number, u: number, t: number) {
  const leading = windshield(s, t).add(V(0.016, -0.006, 0))
  const edge = V(mix(0.807, 0.785, t), mix(0.868, 1.193, t), s * mix(0.723, 0.602, t))
  const p = leading.lerp(edge, u)
  p.y += 0.039 * Math.sin(PI * u) * t
  return p
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish) {
  screenAssembly(body, f)
  const setRoof = foldingTop(car, f)
  const pivots: T.Group[] = [],
    windows: ((v: number) => void)[] = []
  for (const s of [1, -1]) {
    const door = new T.Group()
    door.name = s === 1 ? 'Left door' : 'Right door'
    buildDoor(door, f, s)
    const glass = f.glass.clone()
    glass.name = 'Side window'
    glass.opacity = 0.268
    glass.side = T.DoubleSide
    const runner = new T.Group()
    runner.name = s === 1 ? 'Glass_L' : 'Glass_R'
    const pane = (u: number, v: number) => sidePoint(s, u, v)
    const windowPoints = pane
    patch(door, 'Mirror triangle', f.dark, 8, 7, (u, v) => pane(0.139 * u * (1 - v), 0.207 * v))
    sweep(door, 'Window sill', f.dark, 0.0092, (t) => pane(t, 0), 46)
    const paneGeo = patch(runner, 'Roll-down glass', glass, 36, 32, windowPoints, s < 0).geometry
    windows.push((t) => {
      runner.visible = t < 0.994
      if (!runner.visible) return
      const pos = paneGeo.getAttribute('position')
      for (let j = 0; j <= 32; j++)
        for (let i = 0; i <= 36; i++) {
          const p = windowPoints(i / 36, (j / 32) * (1 - t))
          pos.setXYZ(j * 37 + i, p.x, p.y, p.z)
        }
      pos.needsUpdate = true
      paneGeo.computeVertexNormals()
      paneGeo.computeBoundingSphere()
    })
    const pivot = new T.Group()
    pivot.name = s === 1 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.317, 0.704, 0.811 * s)
    door.position.copy(pivot.position).negate()
    runner.position.copy(door.position)
    pivot.add(door, runner)
    car.add(pivot)
    pivots.push(pivot)
  }
  return {
    setRoof,
    setWindows: (v: number) => windows.forEach((fn) => fn(v)),
    openDoors: (v: number) =>
      pivots.forEach((g, i) => (g.rotation.y = (i === 0 ? -1 : 1) * 1.096 * v)),
  }
}
