import * as T from 'three'
import { V, mat, patch, sweep, smooth, mix, PI, trace, oval, type Finish } from './geometry'
import { span, hood, crown } from './profile'

const screen = (u: number, v: number) => {
  const x =
    mix(-1.148 + 0.199 * u * u, -0.224 + 0.072 * u * u, v) - 0.023 * Math.sin(PI * v) * (1 - u * u)
  const y =
    mix(crown(-1.148 + 0.199 * u * u, 0.781 * u) + 0.005, 1.105 - 0.031 * u * u, v) +
    0.037 * Math.sin(v * PI) * (1 - 0.61 * u * u)
  return V(x, y, u * mix(0.781, 0.605, v))
}
const roof = (u: number, v: number) => {
  const p = screen(u, 1)
  return V(
    mix(p.x, 0.584 - 0.009 * u * u, v),
    p.y + 0.025 * Math.sin(v * PI * 0.94) + 0.005 * v - 0.009 * v * u * u,
    u * (0.605 + 0.018 * v),
  )
}
const gate = (x: number, s: number) => V(x, crown(x, 0.775) + 0.012, s * 0.775)
const upright = (t: number, s: number) =>
  V(0.458 + 0.019 * t, mix(gate(0.458, s).y, 1.07, t), s * mix(0.775, 0.621, t))
const front = (t: number, s: number) => screen(s, t).add(V(mix(0.114, 0.031, t), -0.004, 0.001 * s))
const doorLine = (u: number, v: number, s: number) => {
  const q = front(v, s).lerp(upright(v, s), u)
  q.y += Math.sin(u * PI) * (0.008 * v + 0.001) + 0.009 * (1 - v) * (1 - u)
  q.z += s * 0.008 * Math.sin(v * PI) * Math.sin(u * PI)
  return q
}
export function createDoorWindow(door: T.Group, hinge: T.Group, f: Finish, s: number) {
  const left = s > 0
  const trimmer = mat(0x090b10, 0.24, 0.38)
  trimmer.name = 'Belt moulding'
  const glass = f.glass.clone()
  glass.name = 'Door glass'
  glass.opacity = 0.694
  glass.side = T.DoubleSide
  const pane = new T.Group()
  pane.name = left ? 'Glass_L' : 'Glass_R'
  hinge.add(pane)
  const moving = patch(pane, 'Side window', glass, 28, 24, (u, v) => doorLine(u, v, s), s < 0)
  moving.renderOrder = 2
  const seal = (u: number) => doorLine(u, 0, s)
  sweep(door, 'Belt weatherstrip', trimmer, 0.014, seal)

  const cap = (u: number, v: number) => {
    const x = mix(-0.805, 0.51, u)
    const p = hood(x, s * mix(0.731, span(x), v))
    return p
  }
  patch(door, 'Door capping', f.paint, 76, 12, cap, left)
  sweep(door, 'Window sill', trimmer, 0.014, (u) => cap(u, 0.27))
  patch(door, 'Window seal', trimmer, 46, 3, (u, v) => seal(u).lerp(cap(u, 0.145), v))
  patch(door, 'Top door card', f.dark, 36, 2, (u, v) => cap(u, 0).add(V(0, -0.036 * v, 0)))
  // Only the part of the glass above the belt is exposed. Truncate the
  // surface as it enters the door to keep its edge inside the weatherstrip.
  pane.position.copy(hinge.position).negate()
  const { geometry } = moving
  const position = geometry.getAttribute('position')
  return (travel: number) => {
    pane.visible = travel < 0.981
    if (!pane.visible) return
    for (let row = 0; row <= 24; row++)
      for (let col = 0; col <= 28; col++) {
        const p = doorLine(col / 28, ((1 - travel) * row) / 24, s)
        position.setXYZ(row * 29 + col, p.x, p.y, p.z)
      }
    position.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
}
export function createCanopy(body: T.Group, f: Finish) {
  const glass = f.glass.clone()
  glass.name = 'Windscreen'
  glass.opacity = 0.795
  glass.roughness = 0.204
  glass.clearcoat = 0.235
  glass.side = T.DoubleSide
  const wind = patch(body, 'Windscreen', glass, 60, 32, (u, v) => screen(2 * u - 1, v))
  wind.renderOrder = 3
  const rear = f.glass.clone()
  rear.name = 'Rear glass'
  rear.side = T.DoubleSide
  patch(body, 'Roof', f.paint, 64, 28, (u, v) => roof(2 * u - 1, v))
  const lining = mat(0x362517, 0.05, 0.94)
  lining.name = 'Headliner'
  patch(body, 'Roof liner', lining, 44, 19, (u, v) => roof(2 * u - 1, v).add(V(0, -0.019, 0)))
  const cowl = (u: number) => screen(2 * u - 1, 0)
  sweep(body, 'Windscreen surround', f.seal, 0.015, cowl, 80)
  sweep(body, 'Cantrail', f.dark, 0.013, (t) => screen(2 * t - 1, 1))
  sweep(body, 'Roof leading edge', f.paint, 0.014, (t) => screen(t * 2 - 1, 1).add(V(0.019, -0.001, 0)))
  const rearPane = (u: number, v: number) => V(0.6 - 0.032 * v, mix(0.803, 1.077, v), u * 0.608)
  patch(body, 'Back light', rear, 30, 10, (u, v) => rearPane(2 * u - 1, v))
  patch(body, 'Upper rear frame', f.paint, 48, 8, (u, v) =>
    rearPane(2 * u - 1, 1).lerp(roof(2 * u - 1, 1), v),
  )
  for (const i of [0, 1]) sweep(body, 'Back light seal', f.seal, 0.018, (t) => rearPane(2 * t - 1, i))
  const p = V(-0.356, 1.015, 0)
  trace(body, 'Rear view stem', f.dark, 0.009, [V(-0.323, 1.069, 0), p])
  oval(body, 'Rear view mirror', f.dark, p, 0.024, 0.035, 0.121)
  oval(body, 'Mirror', f.chrome, p.clone().add(V(0.013, 0, 0)), 0.013, 0.028, 0.114)
  for (const s of [-1, 1]) {
    const arc = (t: number) => screen(s, t)
    patch(body, 'A pillar', f.paint, 46, 8, (u, v) => {
      const a = arc(u),
        b = front(u, s)
      return a.lerp(b, v).add(V(0, 0.01 * Math.sin(PI * v), 0.011 * s * Math.sin(PI * v)))
    })
    sweep(body, 'A pillar seal', f.dark, 0.014, arc)
    sweep(body, 'A post trim', f.paint, 0.016, (t) => arc(t).lerp(front(t, s), 0.54))
    sweep(body, 'Door surround', f.dark, 0.013, (t) => front(t, s))
    // The aperture is framed on the body. The panes are carried by the doors.
    sweep(body, 'Roof rail', f.paint, 0.019, (t) => roof(s, t).add(V(0, 0, s * 0.003)))
    sweep(body, 'Window frame', f.dark, 0.012, (t) => doorLine(t, 1, s).add(V(0, -0.008, s * 0.004)))
    sweep(body, 'B pillar', f.dark, 0.019, (t) => upright(t, s))
    sweep(body, 'Door seal', f.seal, 0.011, (t) => upright(t, s).add(V(0.019, 0, 0)))
    patch(body, 'Scuttle end', f.paint, 18, 3, (u, v) => {
      const x = mix(-0.947, -0.805, u)
      return hood(x, mix(0.738, span(x), v) * s)
    })
    // Flying buttresses flank the recessed, almost vertical rear window.
    const rail = (t: number) =>
      V(mix(0.575, 1.732, t), 1.071 - 0.234 * t - 0.039 * Math.sin(t * PI), s * (0.623 + 0.106 * t))
    const base = (t: number) => {
      const x = mix(0.51, 1.732, t)
      return hood(x, s * mix(0.78, 0.756, t))
    }
    const sail = (u: number, v: number) =>
      base(u)
        .lerp(rail(u), v)
        .add(V(0, 0.008 * Math.sin(v * PI), s * 0.015 * Math.sin(v * PI) * (1 - u)))
    patch(body, 'Rear buttress', f.paint, 68, 22, sail, s < 0)
    patch(body, 'Quarter light frame', f.dark, 14, 12, (u, v) => upright(v, s).lerp(sail(0, v), u))
    const quarter = rear.clone()
    quarter.opacity = 0.974
    quarter.name = 'Fixed quarter glass'
    const triangle = (u: number, v: number) => {
      const t = mix(0.004, mix(0.466, 0.052, v), u)
      return sail(t, mix(0.046, 0.931, v)).add(V(0, 0.001, s * 0.003))
    }
    patch(body, 'Fixed quarter glass', quarter, 30, 20, triangle, s < 0)
    for (const t of [0, 1]) {
      sweep(body, 'Quarter glass gasket', f.dark, 0.011, (u) => triangle(t, u))
      sweep(body, 'Quarter glass sill', f.dark, 0.011, (u) => triangle(u, t))
    }
    const inner = (u: number) => hood(mix(0.6, 1.732, u), s * (0.601 + 0.055 * u))
    patch(body, 'Inner buttress', f.paint, 64, 14, (u, v) => inner(u).lerp(rail(u), v), s > 0)
    patch(body, 'Cabin rear post', f.dark, 9, 6, (u, v) => rearPane(s, v).lerp(sail(0, v), u))
    sweep(body, 'Buttress cap', f.paint, 0.011, rail)
    const tip = (u: number) => sail(1, u)
    patch(body, 'Pillar foot', f.paint, 10, 4, (u, v) => tip(u).lerp(inner(1), v))
    const wiper = (u: number) =>
      screen(s * (0.08 + 0.798 * u), 0.089 - 0.05 * u).add(V(-0.002, 0.011, 0))
    sweep(body, 'Rubber blade', f.seal, 0.005, wiper)
    sweep(body, 'Wiper', f.dark, 0.0055, (t) =>
      wiper(0.17 + 0.67 * t).add(V(0, 0.008 * Math.sin(PI * t), 0)),
    )
    trace(body, 'Wiper arm', f.dark, 0.006, [
      screen(s * 0.17, 0.018),
      screen(s * 0.29, 0.044).add(V(0, 0.017, 0)),
      wiper(0.53).add(V(0, 0.011, 0)),
    ])
  }
  // High single mirror on the left pillar of the first series.
  const base = screen(1, 0.627).add(V(0.031, 0, 0.004))
  oval(body, 'Mirror plinth', f.dark, base, 0.055, 0.033, 0.017)
  const pod = base.clone().add(V(-0.031, 0.074, 0.311))
  const stalk = (t: number) =>
    base
      .clone()
      .lerp(pod, t)
      .add(V(-0.019 * Math.sin(PI * t), 0.008 * Math.sin(PI * t), 0))
  patch(body, 'Flying mirror stem', f.paint, 18, 22, (u, v) => {
    const t = 2 * PI * v,
      r = 0.019 + 0.011 * Math.exp(-u * 10) + 0.008 * smooth(0.4, 0.88, u)
    return stalk(u).add(V(1.52 * r * Math.cos(t), r * 0.72 * Math.sin(t), 0))
  })
  const ovalShape = (v: number) => {
    const a = 2 * PI * v
    return [
      Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.61,
      Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62,
    ]
  }
  const housing = (u: number, v: number) => {
    const [y, z] = ovalShape(v),
      r = Math.sin(PI * 0.54 * u)
    return pod
      .clone()
      .add(V(-0.099 + 0.159 * u - 0.027 * z * r, 0.062 * y * r + 0.004 * u, 0.121 * z * r))
  }
  patch(body, 'Monospecchio', f.paint, 25, 48, housing)
  sweep(body, 'Mirror rim', f.seal, 0.005, (t) => housing(1, t))
  patch(body, 'Mirror glass', f.chrome, 6, 48, (u, v) =>
    pod
      .clone()
      .add(V(0.064, 0.004, 0))
      .lerp(housing(1, v), u),
  )
}
