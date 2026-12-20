import * as T from 'three'

import {
  V,
  add,
  mix,
  patch,
  sweep,
  spline,
  smooth,
  trace,
  mat,
  PI,
  type Finish,
  oval,
  haloTexture,
} from './geometry'
import { windshield } from './canopy'
import { brow } from './bumper'
import { FRONT, crown } from './body'

// The black removable centre panel is flanked by a pair of fixed projector nacelles.
const WIDTH = 0.363
const SILL = 0.842
const stations = [
  [-2.054, 0.514, 0.513],
  [-2.036, 0.521, 0.499],
  [-1.921, 0.557, 0.55],
  [-1.762, 0.592, 0.602],
  [-1.669, 0.611, 0.629],
  [-1.508, 0.644, 0.67],
  [-1.34, 0.684, 0.703],
  [-1.143, 0.715, 0.732],
  [-0.93, 0.744, 0.75],
  [-0.683, 0.764, 0.77],
  [-0.484, 0.774, 0.774],
]
function bonnet(u: number, t: number) {
  const s = Math.sign(u) || 1,
    r = Math.abs(u)
  const edge = brow(WIDTH * r, s)
  const foot = windshield(SILL * u, 0)
  const q = edge.clone().lerp(foot, t)
  const ridge = 0.767 - 0.076 * t
  const theta = Math.sin(PI * t)
  q.z += s * 0.051 * r * theta
  q.y = mix(spline(stations, q.x), spline(stations, q.x, 2), smooth(0.61, 1, r))
  q.y +=
    theta *
    (0.013 * (1 - r * r) +
      0.012 * Math.exp(-(((r - ridge) / 0.074) ** 2)) -
      0.006 * smooth(0.784, 1, r))
  q.y = mix(q.y, edge.y, 1 - smooth(0, 0.122, t))
  q.y = mix(q.y, foot.y, smooth(0.794, 1, t))
  return q
}
const split = (FRONT + 2.036) / (windshield(SILL, 0).x + 2.036)
function fenderTop(u: number, v: number, s: number) {
  const a = bonnet(s, mix(split, 1, v))
  const b = crown(mix(FRONT, -0.484, v), s)
  const z = windshield(s * mix(SILL, 1, u), 0).sub(
    windshield(SILL * s, 0).lerp(windshield(s, 0), u),
  )
  const p = a
    .clone()
    .lerp(b, u)
    .addScaledVector(z, smooth(0.696, 1, v))
  p.y =
    mix(p.y, mix(a.y, b.y, smooth(0, 0.96, u)), smooth(1, 0.842, v)) +
    0.003 * Math.sin(PI * u) * Math.sin(PI * v)
  return p
}
// One continuous loft from the edge under the light to the quarter-ellipse at the wing.
function nacelle(u: number, t: number, s: number) {
  const angle = ((Math.max(0, u - 0.551) / 0.449) * PI) / 2
  const rail =
    u < 0.551
      ? fenderTop(u / 0.551, 0, s)
      : V(FRONT, 0.477 + 0.194 * Math.cos(angle), s * (0.762 + 0.182 * Math.sin(angle)))
  const start = brow(WIDTH + (0.944 - WIDTH) * (1 - (1 - u) ** 1.22), s)
  const p = start.clone().lerp(rail, t)
  const d = bonnet(s, split * t).sub(brow(WIDTH, s).lerp(fenderTop(0, 0, s), t))
  const q = Math.sin(PI * t)
  return p
    .addScaledVector(d, 1 - smooth(0, 0.356, u))
    .add(
      V(
        -0.011 * q * Math.sin(PI * u),
        0.01 * q * Math.sin(PI * u),
        s * 0.018 * q * Math.sin(PI * u),
      ),
    )
}
function fender(body: T.Group, f: Finish, s: number) {
  patch(body, 'Fortune fender', f.paint, 62, 80, (u, v) => fenderTop(u, v, s), s < 0)
  // Split the moulding around the optical glass so the projector sits in a deep well.
  patch(body, 'Fortune nacelle', f.paint, 20, 48, (u, v) => nacelle(0.077 * u, v, s), s < 0)
  patch(body, 'Fortune nacelle', f.paint, 32, 48, (u, v) => nacelle(0.824 + 0.176 * u, v, s), s < 0)
  for (const end of [0, 1])
    patch(
      body,
      'Fortune nacelle',
      f.paint,
      94,
      26,
      (u, v) => {
        const b = spline(pod, u, end + 1)
        return nacelle(0.077 + 0.747 * u, end ? mix(b, 1, v) : b * v, s)
      },
      s < 0,
    )
  sweep(body, 'Fender seam', f.seal, 0.00165, (t) => nacelle(t, 0, s), 135)
}
function vents(g: T.Group, f: Finish) {
  // Symmetric hot-air outlets with machined vane edges and a raised spine in between.
  const m = mat(0x13161c, 0.32, 0.46)
  m.name = 'Fortune • bonnet extractors'
  const blade = mat(0x212430, 0.49, 0.266)
  blade.name = 'Fortune • carbon blades'
  for (const s of [-1, 1]) {
    const pt = (u: number, v: number, h: number) => {
      const r = mix(0.128 + 0.071 * v, 0.632 - 0.036 * v, u)
      const t = mix(0.311 + 0.042 * (1 - u) ** 2 + 0.017 * u, 0.694 + 0.058 * u, v)
      return bonnet(r * s, t).add(V(0, h, 0))
    }
    patch(g, 'Extractor well', m, 30, 28, (u, v) => pt(u, v, 0.0014), s < 0)
    for (const e of [0, 1]) {
      sweep(g, 'Extractor wall', f.lower, 0.0044, (t) => pt(e, t, 0.003), 42)
      sweep(g, 'Extractor edge', f.lower, 0.003, (t) => pt(t, e, 0.003), 26)
    }
    for (let i = 0; i < 4; i++) {
      const fin = (u: number, v: number) => {
        const h = 0.003 + 0.019 * Math.sin(PI * u) ** 0.45 * (0.09 + 0.91 * v)
        return pt(u, (i + 0.76 * v) / 4, h)
      }
      patch(g, 'Louvre', blade, 38, 9, fin, s < 0)
      sweep(g, 'Carbon lip', f.lower, 0.0034, (t) => fin(t, 1), 44)
      for (const end of [0, 1])
        patch(g, 'Louvre edge', m, 6, 7, (u, v) =>
          fin(end, u).lerp(pt(end, (i + 0.76 * u) / 4, 0.0016), v),
        )
    }
  }
}
const pod = [
  [0, 0.09, 0.191],
  [0.037, 0.042, 0.39],
  [0.16, 0.041, 0.583],
  [0.32, 0.068, 0.667],
  [0.56, 0.138, 0.746],
  [0.746, 0.245, 0.759],
  [0.9, 0.41, 0.723],
  [0.975, 0.535, 0.677],
  [1, 0.604, 0.605],
]
function eye(u: number, v: number, s: number, depth: number) {
  const a = 0.077 + u * 0.747
  const b = mix(spline(pod, u), spline(pod, u, 2), v)
  const p = nacelle(a, b, s)
  return p.add(V(-depth * 0.53, depth * 0.799, s * depth * a * 0.53))
}
function createLights(g: T.Group, f: Finish) {
  const clear = new T.MeshPhysicalMaterial({
    color: 0x889ab6,
    metalness: 0.21,
    roughness: 0.144,
    clearcoat: 0.846,
    clearcoatRoughness: 0.101,
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    opacity: 0.142,
  })
  clear.name = 'Fortune • optical glass'
  clear.forceSinglePass = true
  const bucket = mat(0x050810, 0.25, 0.26)
  bucket.name = 'Fortune • headlight shroud'
  const metal = mat(0xacb8c8, 0.897, 0.213)
  metal.name = 'Fortune • light bezel'
  const projector = mat(0x2d5179, 0.581, 0.195)
  projector.name = 'Fortune • projector'
  const high = mat(0x516677, 0.496, 0.182)
  high.name = 'Fortune • high beam'
  const side = mat(0xffaa34, 0.35, 0.215)
  side.name = 'Fortune • amber pilot'
  side.emissive.setHex(0xff8511)
  projector.emissive.setHex(0xdcefff)
  high.emissive.setHex(0xe0eaff)
  const glow = () =>
    new T.SpriteMaterial({
      map: haloTexture(),
      color: 0xe2f5ff,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      toneMapped: false,
    })
  const flares = [glow(), glow()]
  for (const s of [-1, 1]) {
    patch(g, 'Fortune lamp well', bucket, 94, 26, (u, v) => eye(u, v, s, -0.051), s < 0)
    for (const end of [0, 1]) {
      patch(g, 'Lens edge', bucket, 94, 12, (u, v) => eye(u, end, s, 0.009 - 0.061 * v))
      patch(g, 'Lens return', bucket, 26, 9, (u, v) => eye(end, u, s, 0.009 - 0.061 * v))
    }
    const cover = (u: number, v: number) =>
      eye(u, v, s, 0.01 + 0.024 * Math.sin(PI * u) ** 0.46 * Math.sin(PI * v))
    patch(g, 'Fortune clear lens', clear, 94, 26, cover, s < 0)
    for (const end of [0, 1]) {
      sweep(g, 'Glass retainer', f.seal, 0.0043, (t) => cover(t, end), 92)
      sweep(g, 'Lens highlights', f.dark, 0.0022, (t) => cover(t, end).add(V(-0.002, 0.003, 0)), 92)
      sweep(g, 'Headlight endcap', f.seal, 0.0043, (t) => cover(end, t), 28)
    }
    const beams = [high, projector, side]
    for (const [i, cx, w] of [
      [0, 0.199, 0.042],
      [1, 0.442, 0.046],
      [2, 0.69, 0.034],
    ]) {
      const lamp = beams[i]
      const origin = eye(cx, 0.503, s, -0.01)
      const radian = 0.195 + 0.39 * cx
      const planeX = V(Math.sin(radian), 0, Math.cos(radian) * s)
      const planeY = V(0.4, 0.917, 0)
      const direction = V(-0.908, 0.33, 0.277 * s)
      const circle = (t: number, r: number, d: number) =>
        origin
          .clone()
          .addScaledVector(planeX, w * r * Math.cos(PI * 2 * t))
          .addScaledVector(planeY, w * r * Math.sin(PI * 2 * t))
          .addScaledVector(direction, d)
      patch(g, 'Projector barrel', f.dark, 50, 4, (u, v) => circle(u, 1.07, 0.007 - 0.059 * v))
      patch(g, 'Projector bucket', f.dark, 50, 13, (u, v) => circle(u, 1.07 * v, 0.007))
      patch(g, 'Chromed reflector rim', metal, 56, 11, (u, v) =>
        circle(u, 0.754 + 0.265 * v, 0.009 + 0.008 * Math.sin(PI * v)),
      )
      for (const [r, d] of [
        [1.014, 0.012],
        [0.782, 0.013],
        [0.584, 0.013],
      ])
        sweep(g, 'Projector clamp', metal, 0.0018, (t) => circle(t, r, d), 56)
      patch(g, 'Convex lens', lamp, 50, 11, (u, v) => circle(u, 0.577 * v, 0.021 - 0.011 * v * v))
      for (let j = 0; j < 18; j++)
        sweep(g, 'Fluted glass', metal, 0.00082, (t) => circle(j / 18, 0.6 + 0.14 * t, 0.013), 4)
      if (i < 2) {
        const sprite = new T.Sprite(flares[i])
        sprite.position.copy(circle(0, 0, 0.057))
        sprite.scale.set(0.435, 0.349, 1)
        g.add(sprite)
      }
    }
  }
  return (low: boolean, bright = false, fog = false) => {
    projector.emissiveIntensity = low ? 3.3 : 0.019
    high.emissiveIntensity = bright ? 4.1 : 0.014
    side.emissiveIntensity = fog ? 1.52 : low ? 0.252 : 0.047
    flares[1].opacity = low ? 0.812 : 0
    flares[0].opacity = bright ? 0.888 : 0
  }
}
function panel(g: T.Group, f: Finish) {
  const lining = mat(0x202226, 0.051, 0.895)
  lining.name = 'Bonnet insulation'

  patch(g, 'Fortune hood', f.paint, 136, 96, (u, v) => bonnet(2 * u - 1, v))
  patch(
    g,
    'Reinforcement',
    f.paint,
    76,
    56,
    (u, v) => bonnet(2 * u - 1, v).add(V(0, -0.013, 0)),
    true,
  )
  for (const end of [0, 1]) {
    const edge = (u: number) => bonnet(2 * u - 1, end)
    patch(g, 'Hem flange', f.paint, 80, 2, (u, v) => edge(u).add(V(0, -0.013 * v, 0)))
    sweep(g, 'Hood joint', f.seal, 0.00265, edge, 87)
  }
  vents(g, f)
  patch(
    g,
    'Acoustic pad',
    lining,
    82,
    28,
    (u, v) => {
      const x = 2 * u - 1,
        z = 0.887 * x * (1 - 0.029 * (2 * v - 1) ** 12)
      const t = mix(0.289 + 0.025 * x ** 6, 0.934 - 0.035 * x ** 6, v)
      const p = bonnet(z, t)
      p.y -= 0.0145 + 0.012 * (1 - x ** 32) * (1 - (2 * v - 1) ** 18)
      return p
    },
    true,
  )
  for (const s of [-1, 1]) {
    for (const fn of [(t: number) => bonnet(s, t)]) {
      patch(g, 'Hood edge', f.paint, 154, 2, (u, v) => fn(u).add(V(0, -0.014 * v, 0)))
      sweep(g, 'Hood seal', f.seal, 0.00208, fn, 168)
    }
    sweep(
      g,
      'Inner pressing',
      f.paint,
      0.011,
      (t) => bonnet(s * 0.932, mix(0.28, 0.964, t)).add(V(0, -0.014, 0)),
      68,
    )
    sweep(
      g,
      'Brace',
      f.paint,
      0.01,
      (t) => bonnet(mix(-0.926, 0.926, t), s > 0 ? 0.961 : 0.282).add(V(0, -0.014, 0)),
      88,
    )
    for (let i = 0; i < 5; i++)
      oval(
        g,
        'Liner clip',
        f.dark,
        bonnet(s * 0.82, 0.358 + 0.123 * i).add(V(0, -0.026, 0)),
        0.009,
        0.004,
        0.009,
        12,
      )
    oval(g, 'Washer jet', f.dark, bonnet(s * 0.436, 0.927), 0.014, 0.005, 0.011, 16)
  }
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++)
      sweep(
        g,
        'Hood stiffening rib',
        f.dark,
        0.006,
        (t) => {
          const u = side * mix(0.058, 0.796, t)
          const v = 0.37 + i * 0.189 + 0.048 * t
          return bonnet(u, v).add(V(0, -0.027, 0))
        },
        28,
      )
  }
  trace(g, 'Hood latch', f.chrome, 0.004, [
    V(-1.997, 0.517, -0.024),
    V(-1.997, 0.461, -0.019),
    V(-1.997, 0.461, 0.019),
    V(-1.997, 0.517, 0.024),
  ])
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.546, 0.765, 0)
  car.add(pivot)
  panel(hood, f)
  merge(hood)
  hood.name = 'RX-7 bonnet'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)
  const headlights = createLights(body, f)
  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    fender(body, f, s)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) =>
      bonnet(s, u).add(V(0, -0.082 * v, s * 0.013 * v)),
    )
    sweep(body, 'Rubber strip', f.seal, 0.006, (t) => bonnet(s, t).add(V(0, -0.028, -s * 0.005)))
    patch(body, 'Rear cowl', f.dark, 32, 4, (u, v) =>
      windshield(u * s, 0).add(V(0.007 - 0.043 * v, -0.134 * v, 0)),
    )
    patch(
      body,
      'Fender ledge',
      f.paint,
      58,
      8,
      (u, v) => {
        const q = bonnet(s, u)
        return q
          .lerp(V(q.x, q.y - 0.075, s * mix(0.397, 0.591, smooth(0.11, 0.39, u))), v)
          .add(V(0, -0.016 * Math.sin(v * PI), 0))
      },
      s < 0,
    )
    const base = V(-1.206, 0.697, 0.652 * s)
    const anchor = bonnet(0.942 * s, 0.738).add(V(0, -0.027, 0))
    oval(hood, 'Hinge bracket', f.dark, anchor, 0.032, 0.012, 0.016)
    const lift = new T.Group()
    lift.name = s === 1 ? 'FrontStay_L' : 'FrontStay_R'
    lift.position.copy(base)
    car.add(lift)
    const rod = add(
      lift,
      s === 1 ? 'FrontRam_L' : 'FrontRam_R',
      new T.CylinderGeometry(0.004, 0.004, 1, 14),
      f.chrome,
    )
    add(lift, 'Lift cylinder', new T.CylinderGeometry(0.008, 0.008, 0.176, 16), f.dark, 0, 0.088)
    stays.push((angle: number) => {
      const dir = anchor
        .clone()
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), angle)
        .add(pivot.position)
        .sub(base)
      rod.scale.y = dir.length()
      rod.position.y = rod.scale.y / 2
      lift.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
    })
  }
  const move = (t: number) => {
    const angle = -1.121 * t
    pivot.rotation.z = angle
    stays.forEach((fn) => fn(angle))
  }
  move(0)
  return { openHood: move, headlights }
}
