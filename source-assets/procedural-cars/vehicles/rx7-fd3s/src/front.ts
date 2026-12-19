import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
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
  tex,
} from './geometry'
import { windshield } from './canopy'
import { brow } from './bumper'
import { FRONT, crown } from './body'

// The central tongue, both lids and the two fixed wings share one continuous profile.
const SILL = 0.842,
  HALF = 0.7,
  INNER = 0.414 / HALF,
  CUT = 0.259
// Centre height and the more pronounced peaks of the front arches.
const HEIGHT = [
  [-1.92, 0.547, 0.533],
  [-1.822, 0.576, 0.561],
  [-1.669, 0.613, 0.614],
  [-1.524, 0.643, 0.67],
  [-1.37, 0.675, 0.719],
  [-1.2125, 0.701, 0.747],
  [-1, 0.729, 0.759],
  [-0.879, 0.745, 0.759],
  [-0.683, 0.764, 0.77],
  [-0.484, 0.774, 0.774],
]
function bonnet(u: number, t: number) {
  const r = Math.abs(u),
    s = Math.sign(u) || 1
  const a = brow((HALF * r) / 0.834, s),
    b = windshield(SILL * u, 0)
  const p = a.clone().lerp(b, t)
  const centre = spline(HEIGHT, p.x)
  const fender = spline(HEIGHT, p.x, 2)
  const crease = 0.64 + 0.04 * t
  const flute = 0.009 * smooth(crease - 0.154, crease + 0.122, r) - 0.009 * smooth(crease + 0.113, 1, r)
  const shoulder = smooth(0.475, 1.045, r)
  const surf = mix(centre, fender, shoulder) + (0.009 * (1 - r * r) - flute) * Math.sin(PI * t)
  p.y = mix(mix(surf, b.y, smooth(0.829, 1, t)), a.y, (1 - t) ** 16)
  return p
}
function fender(body: T.Group, f: Finish, s: number) {
  const start = bonnet(s, 0),
    end = bonnet(s, 1)
  const split = (FRONT - start.x) / (end.x - start.x)
  // The transverse arc meets the first front fender section tangentially.
  const outer = (u: number, v: number) => {
    const p = brow(mix(HALF / 0.834, 1, v), s)
    const h = bonnet(s, (p.x - start.x) / (end.x - start.x))
    const alpha = (u * PI) / 2
    const crownZ = h.z + s * 0.008793 * v
    const depth = (p.z - crownZ) * Math.sin(alpha)
    const z = crownZ + depth + (h.z - crownZ) * (1 - u) ** 5
    const y = mix(p.y, h.y, Math.cos(alpha)) + 0.000255 * v * (1 - u) ** 4 * (1 - (1 - u) ** 5)
    const q = 0.053 * v ** 4 * (1 - v) * Math.sin(PI * u)
    return V(p.x, y + q, z + q * s)
  }
  patch(body, 'Radiused nose', f.paint, 44, 58, outer, s < 0)
  sweep(body, 'Bumper return', f.dark, 0.0016, (t) => outer(1, t))
  patch(
    body,
    'Front haunch',
    f.paint,
    20,
    88,
    (u, v) => {
      const a = bonnet(s, mix(split, 1, v)),
        b = crown(mix(FRONT, -0.484, v), s)
      const c = windshield(s * mix(SILL, 1, u), 0).sub(windshield(SILL * s, 0).lerp(windshield(s, 0), u))
      const t = u * u * (3 - 2 * u)
      const y = mix(a.y, b.y, t)
      const point = a.lerp(b, u).addScaledVector(c, smooth(0.67, 1, v))
      point.y = mix(point.y, y, Math.sin(PI * v))
      return point
    },
    s < 0,
  )
}
// A glass pattern for each sealed-beam unit, including fluting and a reflector hot spot.
function lensMaterial() {
  const lens = mat(0xbebaa9, 0.26, 0.21)
  lens.name = 'FD • sealed beam'
  const reflector = tex(512, 320, (c) => {
    const g = c.createRadialGradient(251, 137, 2, 256, 147, 247)
    g.addColorStop(0, '#fffefa')
    g.addColorStop(0.27, '#fff6dd')
    g.addColorStop(0.65, '#dec499')
    g.addColorStop(1, '#827c70')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 320)
    for (let x = 1; x < 512; x += 9) {
      c.fillStyle = '#473d352a'
      c.fillRect(x, 0, 2, 320)
      c.fillStyle = '#ffffff51'
      c.fillRect(x + 3, 0, 2, 320)
    }
    for (let y = 4; y < 320; y += 18) {
      c.fillStyle = '#48372e33'
      c.fillRect(0, y, 512, 1.8)
      c.fillStyle = '#ffffff45'
      c.fillRect(0, y + 2, 512, 1.8)
    }
    c.lineWidth = 6
    c.strokeStyle = '#fff9e1a0'
    c.strokeRect(12, 11, 488, 298)
  })
  lens.map = reflector
  lens.emissiveMap = reflector
  lens.emissive.setHex(0xfff6e5)
  return lens
}
function createLights(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const angle = 0.618
  const glass = lensMaterial(),
    halo = haloTexture()
  const lamps: T.Group[] = [],
    glints: T.Sprite[] = []
  const lidMat = mat(0x14151a, 0.28, 0.35)

  const axis = V(0, 0, 1)
  for (const s of [-1, 1]) {
    const group = new T.Group()
    group.name = s > 0 ? 'PopUp_L' : 'PopUp_R'
    // Roll the outer corners of the moving panel back from the edges of the fixed wing.
    const lid = (u: number, t: number) => {
      const curve = 0.117 * (1 - t) ** 6 + 0.087 * t ** 6
      const d = mix(0.72 * curve, 1 - curve, u)
      return bonnet(s * mix(INNER, 1, d), CUT * t)
    }
    for (const i of [0, 1]) {
      const corner = (v: number) => bonnet(s * mix(INNER, 1, i), v * CUT)
      patch(body, 'Fixed lamp shoulder', f.paint, 10, 36, (u, v) => {
        const c = corner(v),
          l = lid(i, v)
        const p = c.lerp(l, u)
        p.y += Math.sin(PI * u) * 0.00067
        return p
      })
    }
    patch(body, 'Front cross member', f.seal, 40, 3, (u, v) => {
      const p = bonnet(s * u, 0)
      return p.add(V(0.032 * v, -0.081 * v, 0))
    })
    sweep(body, 'Upper bumper line', f.dark, 0.00185, (t) => bonnet(s * t, 0), 68)
    const pivot = lid(0.5, 1)
    group.position.copy(pivot)
    const parts = new T.Group()
    const closed = (p: T.Vector3) => p.sub(pivot).applyAxisAngle(axis, angle).add(pivot)
    const open = (p: T.Vector3) => p.sub(pivot).applyAxisAngle(axis, -angle).add(pivot)
    const mid = open(lid(0.5, 0)),
      cx = mid.x + 0.034,
      cy = mid.y - 0.117,
      cz = mid.z - 0.012 * s
    const top = (u: number) => open(lid(u, 0))
    const bottom = (u: number) => V(cx + 0.005, cy - 0.079, cz + s * 0.256 * (u - 0.5))
    patch(parts, 'Retractable cover', f.paint, 36, 22, lid, s < 0)
    patch(parts, 'Lamp underside', lidMat, 28, 12, (u, t) => lid(u, t).add(V(0, -0.008, 0)))
    for (const side of [0, 1]) {
      sweep(parts, 'Lid joint', f.seal, 0.0021, (t) => lid(side, t))
      sweep(parts, 'Lid end', f.seal, 0.002, (t) => lid(t, side))
      patch(parts, 'Pivot cheek', lidMat, 26, 14, (u, v) => {
        const a = open(lid(side, u)),
          b = bottom(side).lerp(open(lid(side, 1)), u)
        b.y -= 0.057 * Math.sin(PI * u)
        return closed(a.lerp(b, v))
      })
      patch(body, 'Lamp well', f.seal, 25, 6, (u, v) => {
        const p = lid(side, u)
        p.y = mix(p.y - 0.004, 0.365, v)
        return p
      })
    }
    patch(parts, 'Headlight bezel', f.seal, 32, 12, (u, v) => closed(top(u).lerp(bottom(u), v)))
    patch(parts, 'Bucket floor', lidMat, 24, 14, (u, t) => {
      const b = bottom(u).lerp(open(lid(u, 1)), t)
      b.y -= 0.057 * Math.sin(PI * t)
      return closed(b)
    })
    const unit = new T.Group()
    unit.position.copy(closed(V(cx, cy, cz)))
    unit.rotation.z = angle - 0.029
    parts.add(unit)
    const box = (name: string, m: T.Material, x: number, d: number, h: number, w: number, r: number) =>
      add(unit, name, new RoundedBoxGeometry(d, h, w, 4, r), m, x)
    box('Headlamp frame', lidMat, -0.004, 0.025, 0.166, 0.254, 0.012)
    box('Gasket', f.seal, -0.013, 0.025, 0.15, 0.224, 0.012)
    box('Retaining ring', f.chrome, -0.022, 0.023, 0.14, 0.211, 0.011)
    box('Reflector', glass, -0.028, 0.022, 0.132, 0.197, 0.01)
    for (const b of [-1, 1])
      for (const c of [-1, 1]) {
        const screw = add(
          unit,
          'Adjuster',
          new T.CylinderGeometry(0.0035, 0.0035, 0.004, 10),
          f.chrome,
          -0.022,
          0.068 * b,
          0.116 * c,
        )
        screw.rotation.z = PI / 2
      }
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color: 0xffeed2,
        opacity: 0.471,
        toneMapped: false,
      }),
    )
    glow.position.x = -0.065
    glow.scale.set(0.694, 0.541, 1)
    unit.add(glow)
    glints.push(glow)
    merge(parts)
    parts.position.copy(pivot).negate()
    group.add(parts)
    car.add(group)
    lamps.push(group)
    patch(body, 'Retractor tray', f.seal, 28, 14, (u, v) => {
      const p = lid(u, v)
      p.y = 0.365
      return p
    })
    patch(body, 'Rear of light bucket', f.seal, 18, 3, (u, v) => {
      const p = lid(u, 1)
      p.y = mix(0.365, p.y - 0.012, v)
      return p
    })
  }
  const raiseLamps = (t: number) => {
    lamps.forEach((group) => (group.rotation.z = -angle * t))
    glass.emissiveIntensity = 1.877 * smooth(0.68, 0.97, t)
    glints.forEach((sprite) => (sprite.visible = t > 0.88))
  }
  raiseLamps(1)
  return raiseLamps
}
function panel(g: T.Group, f: Finish) {
  const lining = mat(0x202226, 0.051, 0.895)
  lining.name = 'Bonnet insulation'

  const sections = [
    [-1, -INNER, CUT],
    [-INNER, INNER, 0],
    [INNER, 1, CUT],
  ]
  for (const [a, b, offset] of sections) {
    const strip = (u: number, t: number) => bonnet(mix(a, b, u), mix(offset, 1, t))
    patch(g, 'Stamped hood', f.paint, 56, 55, strip)
    patch(g, 'Reinforcement', f.paint, 42, 20, (u, t) => strip(u, t).add(V(0, -0.013, 0)), true)
    for (const side of [0, 1]) {
      const edge = (t: number) => strip(t, side)
      patch(g, 'Hem flange', f.paint, 60, 2, (u, v) => edge(u).add(V(0, -0.013 * v, 0)))
      sweep(g, 'Hood joint', f.seal, 0.00245, edge, 60)
    }
  }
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
    for (const fn of [
      (t: number) => bonnet(s, mix(CUT, 1, t)),
      (t: number) => bonnet(s * INNER, CUT * t),
    ]) {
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
    V(-1.87, 0.545, -0.024),
    V(-1.87, 0.506, -0.019),
    V(-1.87, 0.506, 0.019),
    V(-1.87, 0.545, 0.024),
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
  const raiseLamps = createLights(body, car, f, merge)
  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    fender(body, f, s)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) =>
      bonnet(s, mix(CUT, 1, u)).add(V(0, -0.082 * v, s * 0.013 * v)),
    )
    sweep(body, 'Rubber strip', f.seal, 0.006, (t) =>
      bonnet(s, mix(CUT, 1, t)).add(V(0, -0.028, -s * 0.005)),
    )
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
        const q = bonnet(s, mix(CUT, 1, u))
        return q.lerp(V(q.x, q.y - 0.061, s * 0.591), v).add(V(0, -0.016 * Math.sin(v * PI), 0))
      },
      s < 0,
    )
    patch(body, 'Upper lamp stop', f.lower, 34, 8, (u, v) => {
      const p = bonnet(s * mix(INNER, 1, u), CUT)
      return p.add(V(0.024 * v, -0.034 - 0.047 * v, 0))
    })
    const base = V(-1.206, 0.697, 0.652 * s)
    const anchor = bonnet(0.942 * s, 0.738).add(V(0, -0.027, 0))
    oval(hood, 'Hinge bracket', f.dark, anchor, 0.032, 0.012, 0.016)
    const lift = new T.Group()
    lift.name = s === 1 ? 'Stay_L' : 'Stay_R'
    lift.position.copy(base)
    car.add(lift)
    const rod = add(lift, 'Piston', new T.CylinderGeometry(0.004, 0.004, 1, 14), f.chrome)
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
  return { openHood: move, raiseLamps }
}
