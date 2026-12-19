import * as T from 'three'
import { V, mix, mat, patch, oval, sweep, trace, smooth, PI, type Finish } from './geometry'
import { span, skin, doorFront, doorRear } from './profile'
const screen = (u: number, v: number) => {
  const a = u * u
  const x = mix(-1.09 + 0.353 * a, -0.244 + 0.158 * a, v) - 0.026 * Math.sin(v * PI)
  const y = mix(0.687 + 0.046 * a, 1.088 - 0.066 * a, v) + 0.027 * Math.sin(PI * v)
  return V(x, y, u * mix(0.752, 0.604, v))
}
function roof(u: number, v: number) {
  const p = screen(u, 1)
  return V(
    mix(p.x, 0.452 - 0.01 * u * u, v),
    p.y + 0.032 * Math.sin(v * PI * 0.9) + 0.011 * u * u * v,
    u * (0.604 + 0.022 * v + 0.008 * Math.sin(PI * v)),
  )
}
const bar = (s: number, v: number) => V(0.407 - 0.04 * v, mix(0.759, 1.04, v), s * mix(0.725, 0.63, v))
const pillar = (s: number, v: number) => screen(s, v).add(V(0.045 - 0.008 * v, -0.006, 0.008 * s))
const sidePane = (u: number, v: number, s: number) => {
  const p = pillar(s, v).lerp(bar(s, v), u)
  const q = u * 2 - 1
  p.y += Math.sin(PI * u) * (0.027 * v - 0.011 * (1 - v))
  p.z += s * (0.016 * (1 - q * q) * (0.66 + 0.34 * v) + 0.011 * Math.sin(PI * v))
  return p
}
function mirror(d: T.Group, s: number, f: Finish) {
  const base = V(-0.659, 0.709, 0.828 * s)
  const c = V(-0.572, 0.827, 1.021 * s)
  const stem = (u: number) => {
    const p = base.clone().lerp(c, u)
    p.y += 0.034 * Math.sin(PI * u)
    return p
  }
  oval(d, 'Mirror base', f.dark, base, 0.064, 0.018, 0.035)
  oval(d, 'Mirror plinth', f.paint, base.clone().add(V(0, 0.009, 0)), 0.062, 0.016, 0.033)
  patch(d, 'Mirror stalk', f.paint, 20, 32, (u, v) => {
    const angle = PI * 2 * v,
      a = 0.012 + 0.019 * (u - 0.5) ** 2 + 0.015 * smooth(0.4, 1, u)
    return stem(u).add(
      V(1.9 * a * Math.cos(angle), a * Math.sin(angle), -s * a * Math.sin(angle) * 0.51),
    )
  })
  const pod = (u: number, v: number) => {
    const a = 2 * PI * v,
      b = 1.86 * u
    const h = Math.sin(b),
      w = Math.cos(a) * h
    return c
      .clone()
      .add(V(-0.124 * Math.cos(b) - 0.034 * w, h * 0.052 * Math.sin(a) - 0.009 * w, 0.111 * s * w))
  }
  patch(d, 'Mirror cap', f.paint, 30, 52, pod)
  const rim = (v: number) => pod(1, v)
  sweep(d, 'Mirror bead', f.dark, 0.005, rim)
  patch(d, 'Mirror glass', f.chrome, 12, 52, (u, v) =>
    c
      .clone()
      .add(V(0.043, 0, 0))
      .lerp(rim(v), u),
  )
}
export function createDoorWindow(d: T.Group, pivot: T.Group, f: Finish, s: number) {
  const left = s > 0,
    pane = new T.Group()
  const glass = f.glass.clone()
  glass.name = 'Door glass'
  glass.opacity = 0.594
  glass.roughness = 0.156
  glass.side = T.DoubleSide
  pane.name = left ? 'Glass_L' : 'Glass_R'
  pivot.add(pane)
  pane.position.copy(pivot.position).negate()
  const window = patch(pane, 'Side window', glass, 36, 22, (u, v) => sidePane(u, v, s), s < 0)
  window.renderOrder = 3
  const surface = (u: number, v: number) => {
    const x = mix(doorFront(0.728), doorRear(0.762), u)
    return skin(x, s * mix(0.713, span(x), v))
  }
  patch(d, 'Door cap', f.paint, 68, 20, surface, left)
  patch(d, 'Door top', f.dark, 48, 4, (u, v) => surface(u, 0).add(V(0, -0.055 * v, 0)))
  patch(d, 'Window sill', f.dark, 48, 3, (u, v) => surface(u, 0).lerp(sidePane(u, 0, s), v))
  sweep(d, 'Weatherstrip', f.seal, 0.012, (u) => sidePane(u, 0, s))
  sweep(d, 'Belt cap', f.paint, 0.009, (u) => sidePane(u, 0, s).add(V(0, -0.007, 0.014 * s)))
  mirror(d, s, f)
  const geometry = window.geometry
  const pos = geometry.getAttribute('position')
  return (t: number) => {
    pane.visible = t < 0.98
    if (!pane.visible) return
    for (let row = 0; row <= 22; row++)
      for (let col = 0; col <= 36; col++) {
        const p = sidePane(col / 36, ((1 - t) * row) / 22, s)
        pos.setXYZ(row * 37 + col, p.x, p.y, p.z)
      }
    pos.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
}
export function createCanopy(body: T.Group, car: T.Group, f: Finish, reduce: (g: T.Group) => void) {
  const hard = new T.Group(),
    open = new T.Group()
  hard.name = 'Hardtop'
  open.name = 'Barchetta'
  const hoop = mat(0x1a1b21, 0.55, 0.28)
  hoop.name = 'Roll hoops'
  const trim = mat(0x141417, 0.22, 0.47)
  trim.name = 'Window trim'
  const glass = f.glass.clone()
  glass.name = 'Windscreen'
  glass.side = T.DoubleSide
  glass.opacity = 0.732
  glass.roughness = 0.178
  glass.clearcoat = 0.316
  patch(body, 'Windscreen bed', f.dark, 88, 7, (u, v) => {
    const a = 2 * u - 1
    const p = screen(a, 0)
    return p.lerp(skin(p.x - 0.017, p.z), v)
  })
  const windshield = patch(body, 'Windshield', glass, 72, 36, (u, v) => screen(u * 2 - 1, v))
  windshield.renderOrder = 4
  sweep(body, 'Windscreen bead', f.seal, 0.017, (t) => screen(t * 2 - 1, 0))
  const lintel = (u: number) => screen(2 * u - 1, 1)
  patch(body, 'Screen header', trim, 64, 8, (u, v) =>
    screen(u * 2 - 1, 0.881 + 0.119 * v).add(V(-0.001, 0.001, 0)),
  )
  sweep(body, 'Screen frame', trim, 0.025, lintel)
  sweep(body, 'Forward rail', f.dark, 0.021, (u) => lintel(u).add(V(0.02, 0.002, 0)))
  patch(hard, 'Removable roof', f.paint, 68, 34, (u, v) => roof(2 * u - 1, v))
  patch(hard, 'Headliner', trim, 54, 30, (u, v) => roof(2 * u - 1, v).add(V(0, -0.026, 0)))
  sweep(hard, 'Rubber joint', f.seal, 0.013, (u) => roof(2 * u - 1, 0.021))
  sweep(hard, 'Targa lip', f.paint, 0.019, (u) => roof(2 * u - 1, 0.045))
  const rearWindow = (u: number, v: number) =>
    V(0.555 - 0.064 * v, mix(0.858, 1.039 - 0.046 * u * u, v), u * 0.525)
  const rearGlass = glass.clone()
  rearGlass.name = 'Back light'
  rearGlass.opacity = 0.689
  patch(hard, 'Rear window', rearGlass, 44, 16, (u, v) => rearWindow(2 * u - 1, v))
  for (const v of [0, 1]) sweep(hard, 'Window trim', trim, 0.013, (t) => rearWindow(2 * t - 1, v))
  patch(hard, 'Upper rear frame', f.paint, 46, 9, (u, v) => {
    const p = roof(u * 2 - 1, 1),
      q = rearWindow(u * 2 - 1, 1)
    return p.lerp(q, v).add(V(0.019 * Math.sin(PI * v), 0.009 * Math.sin(PI * v), 0))
  })
  patch(body, 'Firewall cover', f.paint, 42, 16, (u, v) => {
    const x = mix(0.433, 0.754, v)
    return skin(x, (2 * u - 1) * 0.64)
  })
  patch(body, 'Bulkhead', trim, 42, 4, (u, v) => {
    const z = (2 * u - 1) * 0.718
    return skin(0.457, z).add(V(0, -0.522 * v, 0))
  })
  patch(hard, 'Back light frame', trim, 36, 3, (u, v) =>
    rearWindow(2 * u - 1, 0).lerp(skin(0.585, (2 * u - 1) * 0.525), v),
  )
  for (const s of [-1, 1]) {
    const at = (v: number) => screen(s, v)
    const front = (v: number) => pillar(s, v)
    patch(body, 'A pillar', trim, 32, 8, (u, v) => at(u).lerp(front(u), v))
    sweep(body, 'A pillar seal', f.seal, 0.016, at)
    sweep(body, 'Pillar trim', trim, 0.017, front)
    sweep(body, 'Glass side band', trim, 0.018, (t) => at(t).add(V(-0.008, 0, -0.014 * s)))
    patch(body, 'Scuttle', f.paint, 12, 8, (u, v) =>
      skin(mix(-0.81, -0.741, u), mix(0.698, 0.781, v) * s),
    )
    patch(hard, 'B pillar seam', trim, 12, 6, (u, v) => {
      const a = bar(s, u)
      const b = V(0.428 + 0.014 * u, mix(0.764, 1.043, u), mix(0.729, 0.626, u) * s)
      return a.lerp(b, v)
    })
    const rearEdge = (t: number) => bar(s, t)
    sweep(hard, 'B pillar seal', f.dark, 0.016, rearEdge)
    sweep(hard, 'Door frame', trim, 0.013, (t) => sidePane(t, 1, s))
    sweep(hard, 'Roof rail', f.paint, 0.019, (t) => roof(s, t))
    patch(hard, 'Upper door edge', f.paint, 40, 4, (u, v) => roof(s, u).lerp(sidePane(u, 1, s), v))
    const spine = (u: number) =>
      V(0.442 + 0.35 * u, 1.043 - 0.177 * u + 0.011 * Math.sin(PI * u), s * (0.626 - 0.053 * u))
    const sill = (u: number) => skin(0.42 + 0.368 * u, s * mix(0.727, 0.583, u))
    patch(
      hard,
      'Roof return',
      f.paint,
      32,
      22,
      (u, v) => {
        const p = sill(u).lerp(spine(u), v)
        p.z += s * 0.031 * Math.sin(v * PI)
        p.x -= 0.048 * v * (1 - u)
        return p
      },
      s < 0,
    )
    patch(hard, 'B pillar', f.paint, 8, 24, (u, v) =>
      rearEdge(v).lerp(
        sill(0)
          .lerp(spine(0), v)
          .add(V(-0.052 * v, 0, 0)),
        u,
      ),
    )
    patch(hard, 'Buttress top', f.paint, 36, 12, (u, v) => {
      const p = spine(u)
      const q = rearWindow(s, 1 - u).lerp(skin(0.812, 0.55 * s), u)
      return p.lerp(q, v)
    })
    patch(hard, 'Buttress inner face', f.paint, 32, 14, (u, v) => {
      const q = rearWindow(s, 1 - u).lerp(skin(0.812, 0.55 * s), u)
      return q.lerp(skin(mix(0.536, 0.812, u), 0.521 * s), v)
    })
    patch(hard, 'Rear header', f.paint, 16, 8, (u, v) =>
      roof(s, 1).lerp(spine(0), u).lerp(rearWindow(s, 1), v),
    )
    patch(hard, 'Header filler', f.paint, 32, 5, (u, v) => {
      const a = spine(u)
      return a.clone().add(V(-v * 0.048 * (1 - u), -0.003 * v, 0))
    })
    sweep(hard, 'Rain edge', f.paint, 0.012, spine)
    sweep(hard, 'Upper joint', f.paint, 0.012, (t) => spine(0).add(V(-0.052 * t, 0, 0)))
    // Roadster conversion replaces the pillars with two low body-coloured fairings.
    const pod = (u: number, v: number) => {
      const x = mix(0.416, 0.79, u),
        z = s * (0.36 + 0.266 * Math.cos(v * PI))
      return skin(x, z).add(
        V(0, (0.178 + 0.011 * Math.cos(PI * u)) * Math.sin(v * PI) ** 0.48 * (1 - u) ** 0.59, 0),
      )
    }
    patch(open, 'Seat fairing', f.paint, 42, 40, pod)
    patch(open, 'Fairing bulkhead', f.paint, 34, 12, (u, v) =>
      pod(0, u).lerp(skin(0.422, pod(0, u).z), v),
    )
    trace(
      open,
      'Safety hoop',
      hoop,
      0.024,
      [
        V(0.47, 0.812, s * 0.193),
        V(0.47, 0.997, s * 0.233),
        V(0.47, 1.053, s * 0.284),
        V(0.47, 1.066, s * 0.359),
        V(0.47, 1.053, s * 0.431),
        V(0.47, 0.994, s * 0.489),
        V(0.47, 0.826, s * 0.53),
      ],
      16,
      false,
      48,
    )
    const blade = (t: number) =>
      screen(s * mix(0.061, 0.877, t), 0.085 - 0.051 * t).add(V(-0.002, 0.008, 0))
    sweep(body, 'Wiper blade', f.seal, 0.0058, blade)
    trace(body, 'Wiper arm', f.dark, 0.0054, [
      screen(0.932 * s, 0.032),
      screen(s * 0.784, 0.078).add(V(0, 0.009, 0)),
      blade(0.511).add(V(0, 0.01, 0)),
    ])
    sweep(body, 'Wiper bracket', trim, 0.0044, (t) =>
      blade(0.15 + 0.69 * t).add(V(0, 0.008 * Math.sin(PI * t), 0)),
    )
  }
  const center = V(-0.353, 0.996, 0)
  trace(body, 'Mirror stem', trim, 0.008, [screen(0, 0.904), center])
  oval(body, 'Interior mirror', f.dark, center, 0.027, 0.037, 0.117)
  oval(body, 'Glass', f.chrome, center.clone().add(V(0.017, 0, 0)), 0.012, 0.03, 0.108)
  reduce(hard)
  reduce(open)
  car.add(hard, open)
  const setRoof = (on: boolean) => {
    hard.visible = on
    open.visible = !on
  }
  setRoof(true)
  return setRoof
}
