import * as T from 'three'
import {
  V,
  mat,
  mix,
  clamp,
  smooth,
  spline,
  sweep,
  patch,
  trace,
  tex,
  PI,
  type Finish,
} from './geometry'
import { tools, rail, createDoorSkin, oriented, deckBase } from './body'

const LEAD = -0.011,
  FIRST = 0.038,
  LAST = 0.437,
  REAR = 0.563
const spine = 0.055,
  edge = 0.566
const top = (x: number, z: number) => {
  const t = (x - LEAD) / (REAR - LEAD)
  const b = Math.abs(z) / edge
  return V(
    x - 0.083 * (1 - b * b) * (1 - smooth(0, 0.23, t)),
    1.243 +
      0.008 * Math.sin(t * PI) -
      0.012 * (1 - smooth(0, 0.38, t)) -
      0.016 * t ** 4 -
      0.033 * b ** 2 -
      0.004 * b ** 8,
    z,
  )
}
const wind = (u: number, t: number) => {
  const a = V(-0.855 + 0.166 * (0.37 * u * u + 0.63 * u ** 6), 0.786 + 0.005 * (1 - u * u), 0.723 * u)
  const b = top(LEAD, u * edge)
  return a
    .lerp(b, t)
    .add(V(-0.026 * Math.sin(t * PI), 0.021 * Math.sin(t * PI), u * 0.012 * Math.sin(t * PI)))
}
const side = (u: number, t: number) => {
  const x = mix(-0.689, 0.449, u)
  const p = rail(x).lerp(top(mix(LEAD, LAST, u), edge), t)
  p.z += 0.018 * Math.sin(PI * t)
  p.x -= 0.026 * (1 - u) * Math.sin(PI * t)
  p.y += 0.021 * (1 - u) * Math.sin(PI * t)
  return p
}
const end = (u: number, t: number) => {
  const base = rail(mix(0.449, 1.188, u))
  const cap = top(mix(LAST, REAR, u), edge)
  return base.lerp(cap, t).add(V(0, 0, 0.018 * Math.sin(PI * t)))
}
const division = (t: number) => 0.626 - 0.417 * t
function quarter(body: T.Group, f: Finish, s: number, frame: T.Material) {
  const { line, panel } = tools(body, s)
  const glass = f.glass.clone()
  glass.side = T.DoubleSide
  glass.name = 'Rear quarter window'
  glass.opacity = 0.736
  const pane = (u: number, t: number) => end(division(t) * u, t)
  panel('Rear quarter window', glass, 26, 24, pane).renderOrder = 2
  const pillar = (u: number, t: number) => end(mix(division(t), 1, u), t)
  panel('Roof buttress', f.paint, 24, 28, pillar)
  panel('Inside pillar', f.dark, 12, 16, (u, t) => pillar(u, t).add(V(0, -0.006, -0.015)))
  line('Door frame', frame, 0.016, (t) => end(0, t))
  line('Quarter seal', frame, 0.015, (t) => pane(1, t))
  line('Lower window rubber', frame, 0.012, (u) => end(u, 0))
  line('Trailing edge', frame, 0.012, (t) => end(1, t))
  panel('Hatch trim', frame, 14, 9, (u, t) => pillar(u, 0.17 * t).add(V(0, 0, 0.003)))
  for (let i = 0; i < 4; i++)
    line('B pillar fin', f.dark, 0.0038, (u) =>
      pillar(0.23 + 0.747 * u, 0.023 + 0.034 * i).add(V(0, 0, 0.007)),
    )
  panel('Quarter frit', frame, 14, 4, (u, v) => pane(u, v * 0.053).add(V(0, 0, 0.002)))
  panel('Pillar foot', f.paint, 20, 5, (u, v) => {
    const x = mix(0.55, 1.188, u)
    return rail(x).lerp(deckBase(x), v)
  })
  panel('Inner buttress', f.paint, 30, 10, (u, v) =>
    end(1, u).lerp(V(0.569, mix(0.859, 1.186, u), mix(0.631, 0.558, u)), v),
  )
  line('Deck moulding', f.dark, 0.005, (t) => deckBase(mix(0.57, 1.316, t)))
}
function windshield(body: T.Group, f: Finish, frame: T.Material) {
  const g = f.glass.clone()
  g.name = 'Windscreen'
  g.side = T.DoubleSide
  g.opacity = 0.589
  patch(body, 'AW11 windscreen', g, 76, 24, (u, t) => wind(2 * u - 1, t)).renderOrder = 3
  for (const j of [0, 1]) {
    sweep(body, 'Screen gasket', frame, 0.009, (u) => wind(2 * u - 1, j))
    patch(body, 'Windscreen frit', frame, 74, 4, (u, v) =>
      wind(2 * u - 1, mix(j, 1 - j, 0.047 * v)).add(V(-0.001, 0.001, 0)),
    )
  }
  const cowl = (u: number, t: number) => {
    const b = wind(2 * u - 1, 0)
    return b.lerp(V(-0.583, 0.691, b.z * 0.936), t).add(V(0, 0.038 * Math.sin(PI * t), 0))
  }
  patch(body, 'Padded dash extension', f.dark, 50, 16, cowl)
  patch(body, 'Lower bead', f.seal, 56, 4, (u, v) => wind(u * 2 - 1, 0).add(V(0.013 * v, -0.039 * v, 0)))
  for (const s of [-1, 1]) {
    const { panel, line } = tools(body, s)
    line('A pillar', frame, 0.024, (t) => wind(1, t))
    line('A pillar reveal', f.dark, 0.007, (t) => wind(1, t).add(V(-0.016, 0.012, 0.009)))
    panel('Glass surround', frame, 6, 26, (u, t) => wind(1 - u * 0.05, t).add(V(-0.001, 0.001, 0)))
    panel('Front pillar', frame, 18, 4, (u, t) => wind(1, u).lerp(side(0.038, u), t))
    const blade = (u: number) =>
      wind((s > 0 ? -0.913 : -0.075) + 0.734 * u, 0.072 + 0.032 * (1 - u)).add(V(-0.009, 0.009, 0))
    sweep(body, 'Wiper blade', f.seal, 0.006, blade)
    sweep(body, 'Wiper rail', f.dark, 0.004, (t) =>
      blade(0.076 + t * 0.844).add(V(-0.003, 0.007 * Math.sin(t * PI), 0)),
    )
    trace(body, 'Wiper arm', f.seal, 0.007, [
      wind(s > 0 ? -0.045 : 0.781, 0.012),
      blade(0.825).add(V(0.02, -0.016, 0)),
      blade(0.503).add(V(-0.002, 0.009, 0)),
    ])
  }
}
function roofPanel(
  g: T.Group,
  f: Finish,
  m: T.Material,
  s: number,
  from: number,
  to: number,
  outer: number,
  inner = 0,
) {
  const { panel, line } = tools(g, s)
  const p = (u: number, v: number) => top(mix(from, to, u), mix(inner, outer, v))
  panel('Roof panel', m, 22, 22, p, true).renderOrder = 2
  if (!m.transparent) panel('Roof lining', f.dark, 21, 9, (u, v) => p(u, v).add(V(0, -0.025, 0)))
  for (const i of [0, 1]) {
    if (i || inner > 0) {
      panel('Roof rim', f.seal, 28, 2, (u, v) => p(u, i).add(V(0, -0.023 * v, 0)))
      line('Roof channel', f.dark, 0.005, (u) => p(u, i))
    }
    panel('Frame', f.seal, 28, 2, (u, v) => p(i, u).add(V(0, -0.025 * v, 0)))
    if (m.transparent) {
      panel('Glass border', f.dark, 22, 3, (u, v) => p(u, mix(i, 1 - i, 0.071 * v)).add(V(0, 0.0009, 0)))
      panel('Glass border', f.dark, 22, 3, (u, v) => p(mix(i, 1 - i, 0.061 * v), u).add(V(0, 0.0012, 0)))
    }
  }
}
function mirrors(door: T.Group, f: Finish, s: number, frame: T.Material) {
  const { panel, line, block } = tools(door, s)
  const p = (x: number, y: number, z: number) => V(x, y, z)
  panel('Door gusset', frame, 12, 3, (u, v) => side(0.157 * u, 0.324 * (1 - u) * v).add(V(0, 0, 0.008)))
  block('Mirror foot', f.paint, p(-0.551, 0.824, 0.771), [0.131, 0.054, 0.127], 0.019)
  block('Mirror stalk', f.paint, p(-0.527, 0.846, 0.814), [0.054, 0.049, 0.077], 0.016)
  const shape = (u: number, t: number) => {
    const ang = u * PI * 2
    const signed = (a: number) => Math.sign(a) * Math.abs(a) ** 0.49
    const z = signed(Math.cos(ang)),
      y = signed(Math.sin(ang))
    const scale = spline(
      [
        [0, 0.2],
        [0.3, 0.76],
        [0.68, 0.984],
        [1, 1],
      ],
      t,
    )
    return V(
      -0.604 + 0.117 * t + 0.015 * z,
      0.861 + 0.059 * scale * y + 0.002 * z,
      0.888 + 0.107 * scale * z,
    )
  }
  panel('Mirror pod', f.paint, 54, 16, shape)
  const silver = mat(0xabbac6, 0.79, 0.175)
  silver.name = 'Reflective mirror'
  panel('Mirror glass', silver, 52, 5, (u, v) => shape(u, 1).lerp(V(-0.483, 0.861, 0.888), v))
  line('Mirror seal', f.seal, 0.005, (t) => shape(t, 1))
  panel('Mirror cap', f.paint, 52, 3, (u, v) => shape(u, 0).lerp(V(-0.606, 0.861, 0.888), v))
}
function rearWindow(body: T.Group, f: Finish, frame: T.Material) {
  const g = f.glass.clone()
  g.side = T.DoubleSide
  g.opacity = 0.613
  g.name = 'Rear screen'
  const rear = (u: number, t: number) =>
    V(mix(0.568, 0.601, 1 - t), mix(0.846, 1.19, t) - 0.019 * u * u, u * mix(0.637, 0.564, t))
  patch(body, 'Rear glass', g, 42, 12, (u, t) => rear(2 * u - 1, t)).renderOrder = 2
  for (const side of [0, 1]) {
    sweep(body, 'Rear gasket', frame, 0.016, (u) => rear(2 * u - 1, side))
    sweep(body, 'Rear window edge', frame, 0.012, (t) => rear(2 * side - 1, t))
  }
  for (let i = 1; i <= 9; i++)
    sweep(body, 'Heating element', f.dark, 0.00065, (u) =>
      rear(1.98 * u - 0.99, i * 0.087).add(V(0.001, 0, 0)),
    )
  const visor = mat(0x16151c, 0.15, 0.259)
  visor.name = 'Toyota sun visor'
  visor.opacity = 0.86
  visor.transparent = true
  const wing = (u: number, t: number) =>
    top(REAR, 0.566 * u).add(V(0.128 * t, -0.016 * t - 0.026 * t * t, 0.037 * u * t))
  patch(body, 'Rear sun visor', visor, 44, 8, (u, t) => wing(2 * u - 1, t), true).renderOrder = 4
  sweep(body, 'Deflector lip', f.dark, 0.004, (t) => wing(2 * t - 1, 1))
  const badge = mat(0xffffff, 0.2, 0.385)
  badge.map = tex(1024, 138, (ctx) => {
    ctx.fillStyle = '#e4e5e7'
    ctx.font = '900 119px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('T O Y O T A', 512, 113, 990)
  })
  badge.alphaTest = 0.24
  badge.name = 'TOYOTA • visor'
  patch(body, 'Deflector lettering', badge, 40, 6, (u, t) =>
    wing(0.462 - 0.924 * u, 0.91 - 0.82 * t).add(V(0.001, 0.002, 0)),
  )
  patch(body, 'Head rail', frame, 38, 3, (u, v) =>
    rear(u * 2 - 1, 1).lerp(top(REAR, (u * 2 - 1) * edge), v),
  )
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const frame = mat(0x0e1016, 0.23, 0.274)
  frame.name = 'Gloss black frames'
  windshield(body, f, frame)
  rearWindow(body, f, frame)
  const tTop = new T.Group()
  tTop.name = 'T_bar_panels'
  car.add(tTop)
  const glass = f.glass.clone()
  glass.name = 'T-bar glass'
  glass.side = T.DoubleSide
  glass.opacity = 0.675
  const windows: ((t: number) => void)[] = []
  const pivots: T.Group[] = []
  for (const s of [1, -1]) {
    roofPanel(body, f, f.paint, s, LEAD, FIRST, edge)
    roofPanel(body, f, frame, s, FIRST, LAST, spine)
    roofPanel(body, f, f.paint, s, LAST, REAR, edge)
    roofPanel(tTop, f, glass, s, FIRST, LAST, edge, spine)
    quarter(body, f, s, frame)
    const door = new T.Group()
    door.name = 'Door card and skin'
    createDoorSkin(door, f, s)
    mirrors(door, f, s, frame)
    const { line, panel } = tools(door, s)
    line('Door window seal', frame, 0.009, (t) => side(t, 0))
    panel('Window sweep', frame, 36, 3, (u, t) => side(u, 0.042 * t))
    const runner = new T.Group()
    runner.name = 'Glass_' + (s > 0 ? 'L' : 'R')
    door.add(runner)
    const pane = f.glass.clone()
    pane.name = 'Door window'
    pane.side = T.DoubleSide
    pane.opacity = 0.473
    const p = (u: number, t: number) => oriented(side(u, t), s)
    const mesh = patch(runner, 'Moveable glass', pane, 44, 23, p, s < 0)
    mesh.renderOrder = 2
    const pos = mesh.geometry.attributes.position as T.BufferAttribute
    pos.setUsage(T.DynamicDrawUsage)
    windows.push((amount: number) => {
      const y = 1 - clamp(amount)
      runner.visible = y > 0.02
      if (!runner.visible) return
      for (let i = 0; i <= 44; i++)
        for (let j = 0; j <= 23; j++) {
          const v = p(i / 44, (j * y) / 23)
          pos.setXYZ(j * 45 + i, v.x, v.y, v.z)
        }
      pos.needsUpdate = true
      mesh.geometry.computeVertexNormals()
      mesh.geometry.computeBoundingSphere()
    })
    merge(door)
    const pivot = new T.Group()
    pivot.name = s > 0 ? 'Door_L' : 'Door_R'
    pivot.position.set(-0.646, 0.624, 0.779 * s)
    door.position.copy(pivot.position).multiplyScalar(-1)
    pivot.add(door)
    car.add(pivot)
    pivots.push(pivot)
  }
  merge(tTop)
  const openDoors = (v: number) =>
    pivots.forEach((p, i) => (p.rotation.y = (i === 0 ? -1 : 1) * clamp(v) * 1.061))
  const setWindows = (t: number) => windows.forEach((run) => run(t))
  const setRoof = (present: boolean) => (tTop.visible = present)
  return { openDoors, setWindows, setRoof }
}
