import * as T from 'three'
import {
  V,
  add,
  oval,
  mix,
  mat,
  patch,
  sweep,
  smooth,
  spline,
  trace,
  tex,
  PI,
  type Finish,
} from './geometry'
import { deck, top, aperture, edgeZ } from './profile'
import { createGraphics, stencil } from './graphics'
import { wordmark, logo } from './brand'
import type { Style } from './car'
const FROM = -1.805,
  TO = -1.401,
  JOIN = 0.27,
  REAR = 1.638,
  CZ = -0.348
const pivot = (parent: T.Group, name: string, origin: T.Vector3) => {
  const joint = new T.Group(),
    g = new T.Group()
  joint.name = name
  joint.position.copy(origin)
  g.name = name + ' • panel'
  g.position.copy(origin).negate()
  joint.add(g)
  parent.add(joint)
  return { joint, g }
}
type Fn = (u: number, v: number) => T.Vector3
function laminate(
  g: T.Group,
  f: Finish,
  name: string,
  fn: Fn,
  nx: number,
  nz: number,
  flip = true,
  closed = true,
) {
  patch(g, name, f.paint, nx, nz, fn, flip)
  if (!closed) return
  patch(
    g,
    'Composite liner',
    f.carbon,
    Math.max(6, Math.ceil(nx / 2)),
    Math.max(6, Math.ceil(nz / 2)),
    (u, v) => fn(u, v).add(V(0, -0.011, 0)),
    !flip,
  )
}
function hem(g: T.Group, f: Finish, fn: (u: number) => T.Vector3, r = 0.0018) {
  patch(g, 'Panel return', f.carbon, 60, 3, (u, v) => fn(u).add(V(0, -0.012 * v, 0)))
  sweep(g, 'Shut line', f.dark, r, fn, 70)
}
function nosePanel(body: T.Group, hood: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const cap = (u: number, v: number) => {
      const x = mix(FROM, TO, u)
      return top(x, mix(0.585, edgeZ(x), v) * s)
    }
    laminate(body, f, 'Front wheel nacelle', cap, 42, 35, s > 0, false)
    for (const [a, b] of [
      [FROM, -1.785],
      [-1.545, TO],
    ]) {
      laminate(hood, f, 'Upper nose', (u, v) => top(mix(a, b, u), v * 0.585 * s), 24, 36, s > 0)
    }
    const slot = (u: number, k: number) => {
      const t = PI * u,
        x = -1.665 - 0.12 * Math.cos(t)
      const w = 0.035 * Math.sin(t) ** 0.51
      return V(x, 0, (0.235 + w * k) * s)
    }
    for (const k of [-1, 1]) {
      const edge = (u: number) => {
        const { x, z } = slot(u, k)
        return top(x, z)
      }
      const panel = (u: number, v: number) => {
        const { x, z } = edge(u)
        return top(x, mix(z, k === 1 ? 0.585 * s : 0, v))
      }
      laminate(hood, f, 'Damper reveal', panel, 56, k === 1 ? 29 : 17, k * s > 0)
      hem(hood, f, edge, 0.0013)
    }
    hem(hood, f, (t) => cap(t, 0), 0.0011)
    hem(hood, f, (t) => top(FROM, s * 0.585 * t), 0.00094)
    hem(hood, f, (t) => top(TO, s * 0.585 * t))
    for (const z of [0.524, 0.332]) {
      trace(body, 'Front clip link', f.dark, 0.014, [
        V(-1.772, 0.382, z * s),
        V(-1.759, 0.565, z * s),
        V(-1.79, 0.613, z * s),
      ])
    }
  }
}
function surround(body: T.Group, door: T.Group, trim: T.Group, f: Finish) {
  const a = -1.225,
    b = 0.013
  const rim = (x: number, sign: number) => top(x, CZ + sign * aperture(x))
  const panel = (u: number, v: number) => {
    const x = mix(TO, JOIN, u)
    return top(x, v * edgeZ(x))
  }
  laminate(trim, f, 'Refuelling deck', panel, 88, 60)
  for (const [start, end] of [
    [TO, a],
    [b, JOIN],
  ]) {
    laminate(
      body,
      f,
      'Scuttle',
      (u, v) => {
        const x = mix(start, end, u)
        return top(x, -v * edgeZ(x))
      },
      34,
      48,
      false,
    )
  }
  for (const j of [-1, 1]) {
    const g = j > 0 ? body : door
    const fn = (u: number, v: number) => {
      const x = mix(a, b, u)
      const { z } = rim(x, j)
      return top(x, mix(z, j > 0 ? 0 : -edgeZ(x), v))
    }
    laminate(g, f, j > 0 ? 'Central spine' : 'Driver hatch', fn, 116, 28, j > 0)
    hem(g, f, (t) => fn(t, 0), 0.005)
    if (j === -1) {
      for (const h of [0, 1]) hem(g, f, (t) => fn(h, t))
      hem(g, f, (t) => fn(t, 1))
      patch(body, 'Door sill inner', f.carbon, 80, 8, (u, v) => {
        const p = fn(u, 1)
        return p.lerp(V(p.x, 0.571, -0.634), v)
      })
      patch(body, 'Access sill', f.dark, 77, 5, (u, v) => {
        const p = fn(u, 1)
        return V(p.x, 0.571 - 0.008 * v, mix(-0.87, -0.63, v))
      })
      for (const z of [-0.416, -0.711]) {
        trace(door, 'Hatch bracket', f.dark, 0.008, [
          V(-1.217, 0.706, z),
          V(-1.163, 0.677, z),
          V(-1.124, deck(-1.124, z) - 0.008, z),
        ])
      }
    }
  }
  for (const s of [-1, 1]) {
    hem(body, f, (t) => top(0.269, s * edgeZ(0.27) * t), 0.00146)
    sweep(
      body,
      'Crown seal',
      f.paint,
      0.00195,
      (t) => {
        const x = mix(FROM, 0.27, t)
        return top(x, s * edgeZ(x))
      },
      93,
    )
  }
}
function glasswork(body: T.Group, g: T.Group, f: Finish) {
  // A compact curved aeroscreen follows the front edge of the aperture.
  const screen = (u: number, v: number) => {
    const q = u * 2 - 1
    const x = mix(-1.224 + 0.345 * q * q, -0.91 + 0.072 * q * q, v)
    const z = CZ + q * (0.221 - 0.017 * v)
    const base = deck(x, z)
    return V(x, base + 0.004 + 0.078 * v * (1 - q * q) ** 0.73, z)
  }
  f.glass.opacity = 0.65
  f.glass.color.setHex(0x16263c)
  f.glass.roughness = 0.093
  f.glass.name = 'Aeroscreen'
  patch(g, 'Aeroscreen', f.glass, 60, 26, screen)
  sweep(g, 'Rolled lip', f.dark, 0.0023, (t) => screen(t, 1))
  sweep(g, 'Screen lower trim', f.carbon, 0.0038, (t) => screen(t, 0))
  for (const s of [0, 1]) sweep(g, 'Side seal', f.dark, 0.004, (t) => screen(s, t))
  const steel = mat(0x858c96, 0.897, 0.246)
  const opt = mat(0x173c54, 0.748, 0.088)
  // Central compact, front-facing camera pod
  const camera = (u: number, v: number) => {
    const x = -1.018 + 0.157 * u
    const h = 0.074 * smooth(0, 0.82, u)
    const t = PI * v
    return V(x, deck(x, 0) + 0.001 + h * Math.sin(t) ** 0.58, (0.007 + 0.022 * u) * Math.cos(t))
  }
  patch(body, 'Central camera', f.accent, 23, 18, camera)
  patch(body, 'Optical recess', f.dark, 17, 5, (u, v) => {
    const p = camera(1, u)
    p.y = mix(p.y, deck(p.x, p.z), v)
    return p
  })
  oval(body, 'Camera objective', opt, V(-0.855, 0.781, 0), 0.008, 0.017, 0.018, 20)
  add(
    body,
    'Camera bezel',
    new T.TorusGeometry(0.0175, 0.002, 6, 24),
    steel,
    -0.859,
    0.781,
    0,
  ).rotation.y = PI / 2
}
function cowling(body: T.Group, hood: T.Group, wing: T.Group, f: Finish) {
  const dark = mat(0x14171e, 0.397, 0.215)
  const dec = stencil(
    'Marque',
    tex(768, 96, (c) => wordmark(c, 384, 48, 752, '#121621')),
  )
  const outline = [
    [-0.131, 0.119, 0.117],
    [-0.068, 0.165, 0.141],
    [0.017, 0.172, 0.105],
    [0.134, 0.175, 0.052],
    [0.27, 0.17, 0.025],
    [0.452, 0.15, 0.015],
    [0.75, 0.105, 0.012],
    [0.979, 0.039, 0.008],
    [1.066, 0.001, 0.002],
  ]
  const spine = (x: number, v: number) => {
    const z = CZ + spline(outline, x) * Math.cos(PI * v)
    return V(x, deck(x, z) + 0.002 + spline(outline, x, 2) * Math.sin(v * PI) ** 0.83, z)
  }
  for (const [g, a, b] of [
    [body, -0.131, 0.27],
    [hood, 0.27, 1.066],
  ] as const) {
    patch(g, 'Head fairing', dark, 52, 30, (u, v) => spine(mix(a, b, u), v))
    for (const s of [0, 1]) sweep(g, 'Cockpit bead', f.dark, 0.003, (t) => spine(mix(a, b, t), s))
  }
  patch(body, 'Head support', f.carbon, 32, 9, (u, v) => {
    const p = spine(-0.131, u)
    p.y = mix(0.676, p.y, v)
    return p
  })
  oval(body, 'Helmet pad', f.seal, V(-0.147, 0.759, CZ), 0.024, 0.093, 0.119)
  // The white top vane floats above the head support.
  const sail = (u: number, v: number) => {
    const x = -0.209 + 0.445 * u
    const k = 2 * v - 1
    const w = 0.181 * Math.max(0.002, Math.sin(u * PI)) ** 0.49 * (1.21 - 0.49 * u)
    return V(
      x,
      0.953 - 0.056 * u - 0.024 * k * k * Math.sin(u * PI) - 0.012 * (1 - u) ** 5,
      CZ + w * k,
    )
  }
  patch(wing, 'Floating head vane', f.paint, 51, 33, sail, true)
  patch(wing, 'Vane underside', f.carbon, 51, 33, (u, v) => sail(u, v).add(V(0, -0.011, 0)))
  for (const j of [0, 1]) {
    patch(wing, 'Vane edge', f.paint, 58, 3, (u, v) => sail(u, j).add(V(0, -0.011 * v, 0)))
    patch(wing, 'Vane wordmark', dec, 36, 6, (u, v) => {
      const p = sail(mix(0.262, 0.695, j ? u : 1 - u), j ? 0.917 - 0.077 * v : 0.083 + 0.077 * v)
      return p.add(V(0, 0.0013, 0))
    })
  }
  for (const s of [-1, 1]) {
    const p = V(-0.018, 0.932, CZ + 0.062 * s)
    trace(wing, 'Telemetry', f.dark, 0.0015, [p, p.clone().add(V(-0.003, 0.051, 0))], 6, false, 8)
    oval(wing, 'Aerial mount', f.chrome, p, 0.006, 0.004, 0.006, 14)
  }
  const fin = stencil(
    'Alpine monogram',
    tex(320, 256, (c) => logo(c, 160, 128, 299, '#f8fbfc')),
  )
  // Offset black intake over the left engine bank.
  const dorsal = (u: number, v: number) => {
    const x = 0.335 + 0.526 * u
    const w = (0.048 + 0.015 * Math.sin(PI * u)) * Math.sqrt(1 - u * u)
    const z = 0.352 + w * Math.cos(v * PI)
    const y = deck(x, z) + 0.003 + 0.148 * (1 - u) ** 0.91 * Math.sin(PI * v) ** 0.51
    return V(x - 0.112 * Math.sin(PI * v) ** 0.51 * (1 - u) ** 2, y, z)
  }
  patch(hood, 'Offset intake', f.carbon, 48, 38, dorsal)
  patch(hood, 'Ram air', f.seal, 35, 8, (u, v) => {
    const p = dorsal(0, u)
    p.y = mix(deck(0.337, p.z), p.y, v)
    p.x = mix(0.337, p.x, v)
    return p
  })
  sweep(hood, 'Air intake seal', f.dark, 0.003, (t) => dorsal(0, t))
  patch(hood, 'Intake mark', fin, 20, 10, (u, v) =>
    dorsal(0.166 + 0.173 * u, 0.036 + 0.134 * v).add(V(0, 0.001, 0.002)),
  )
}
export function createDeck(body: T.Group, car: T.Group, f: Finish) {
  const a = pivot(car, 'FrontClip', V(FROM, 0.598, 0))
  const b = pivot(car, 'Cockpit', V(-1.225, 0.734, -0.384))
  const c = pivot(car, 'EngineCover', V(0.27, 0.723, 0))
  const left = new T.Group()
  left.name = 'Left deck'
  body.add(left)
  const wing = new T.Group(),
    shield = new T.Group()
  wing.userData.dynamic = shield.userData.dynamic = true
  wing.name = 'Head vane'
  shield.name = 'Aeroscreen group'
  body.add(wing, shield)
  nosePanel(body, a.g, f)
  surround(body, b.g, left, f)
  glasswork(body, shield, f)
  cowling(body, c.g, wing, f)
  const plane = (u: number, v: number) => top(mix(JOIN, REAR, u), 0.529 * (2 * v - 1))
  laminate(c.g, f, 'Powertrain bay', plane, 91, 71)
  for (const j of [0, 1]) {
    hem(c.g, f, (t) => plane(t, j), 0.00135)
    hem(c.g, f, (t) => plane(j, t), 0.0014)
  }
  const setGraphic = createGraphics(left, c.g, a.g, b.g, f)
  return {
    setStyle(style: Style, color: number) {
      setGraphic(style, color)
    },
    openCockpit(t: number) {
      b.joint.rotation.set(0.23 * t, 0.304 * t, 1.096 * t, 'YXZ')
    },
    openEngine(t: number) {
      c.joint.rotation.z = 1.006 * t
    },
    openFront(t: number) {
      a.joint.rotation.z = 1.696 * t
    },
    setVane(on: boolean) {
      wing.visible = on
    },
    setScreen(on: boolean) {
      shield.visible = on
    },
  }
}
