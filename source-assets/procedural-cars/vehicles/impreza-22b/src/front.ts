import * as T from 'three'
import { V, add, mix, mat, oval, patch, PI, smooth, sweep, trace, type Finish } from './geometry'
import { noseEdge } from './nose-line'
import { windshield } from './canopy'
import { FRONT, crown } from './body'
const SIDES = [-1, 1]
const CUT = 0.8
const HINGE_WIDTH = 0.872
function bonnet(u: number, v: number) {
  const w = Math.abs(u)
  const p = noseEdge(w * CUT, u > 0 ? 1 : -1).lerp(windshield(u * HINGE_WIDTH, 0), v)
  const arc = Math.sin(PI * v)
  const fold = mix(0.51, 0.844, v)
  const rise = smooth(fold - 0.046, fold + 0.051, w)
  p.y += 0.0185 * arc + (0.005 * rise - 0.0085 * smooth(0.03, fold - 0.038, w)) * arc
  p.z += 0.007 * arc * u
  return p
}

function fender(g: T.Group, f: Finish, s: number) {
  const section = (u: number, t: number) => {
    const nose = noseEdge(mix(CUT, 1, u), s)
    const cowl = windshield(s * mix(HINGE_WIDTH, 1, u), 0)
    const p = nose.clone().lerp(cowl, t)
    const left = bonnet(s, t).sub(noseEdge(CUT, s).lerp(windshield(s * HINGE_WIDTH, 0), t))
    const right = crown(mix(FRONT, -0.575, t), s).sub(noseEdge(1, s).lerp(windshield(s, 0), t))
    p.addScaledVector(left, 1 - u).addScaledVector(right, u)
    p.y += 0.0033 * Math.sin(u * PI) * Math.sin(t * PI)
    return p
  }
  patch(g, 'Front shoulder', f.paint, 66, 68, section, s < 0)
  sweep(g, 'Brow gap', f.dark, 0.00185, (t) => section(t, 0), 60)
  sweep(g, 'Fender bead', f.paint, 0.0027, (t) => section(1, t), 70)
}

// The duct has a rolled front rim and a tapered ramp back into the hood.
function scoop(g: T.Group, f: Finish) {
  const sill = (u: number) => 0.604 + 0.016 * u * u
  const arch = (u: number) => Math.pow(Math.max(0, 1 - u ** 8), 0.358)
  const top = (u: number, v: number) => {
    const width = 0.486 - 0.016 * v - 0.013 * v ** 4
    const p = bonnet(u * width, mix(sill(u), 0.871 - 0.018 * u * u, v))
    const h = 0.076 * (0.941 + 0.059 * Math.cos(PI * u)) * (1 - v * v) ** 2
    p.y += h * arch(u) + 0.0024 * (1 - v)
    return p
  }
  patch(g, 'Intercooler scoop', f.paint, 102, 42, (u, v) => top(2 * u - 1, v))
  const lip = (t: number, r: number) => {
    const a = 2 * PI * t,
      c = Math.cos(a),
      d = Math.sin(a)
    const u = (c / Math.max(Math.abs(c), Math.abs(d))) * r
    const h = 0.5 + ((0.5 * d) / Math.max(Math.abs(c), Math.abs(d))) * r
    const p = top(u, 0)
    const floor = bonnet(0.486 * u, sill(u))
    p.lerp(floor, 1 - h)
    p.x += 0.003 * (1 - h) ** 3
    return p
  }
  const aperture = (t: number, r: number) => {
    const a = 2 * PI * t,
      c = Math.cos(a),
      d = Math.sin(a)
    const u = 0.902 * Math.sign(c) * Math.abs(c) ** 0.304 * r,
      v = Math.sign(d) * Math.abs(d) ** 0.566 * r
    const p = bonnet(0.486 * u, sill(u))
    p.y += 0.036 + 0.023 * v - 0.005 * u ** 4
    p.x += 0.006 - 0.005 * v
    return p
  }
  patch(g, 'Scoop lip', f.paint, 112, 10, (u, v) => {
    const p = lip(u, 1).lerp(aperture(u, 1), v)
    p.x -= 0.006 * Math.sin(v * PI)
    return p
  })
  const inner = (u: number, r: number) => aperture(u, r).add(V(0.044, 0, 0))
  patch(g, 'Intake tunnel', f.lower, 106, 6, (u, v) => aperture(u, 1).lerp(inner(u, 1), v))
  patch(g, 'Ram air cavity', f.seal, 106, 11, inner)
  for (const k of [-1, 0, 1]) {
    const p = aperture(k > 0 ? 0 : 0.5, 0.49 * Math.abs(k))
    add(g, 'Scoop divider', new T.BoxGeometry(0.037, 0.049, 0.005), f.lower, p.x + 0.022, p.y, p.z)
  }
  for (const s of SIDES) {
    const line = (t: number) => top(s, t)
    patch(g, 'Duct side', f.paint, 47, 7, (u, v) =>
      line(u).lerp(bonnet(s * (0.51 - 0.028 * u ** 3), mix(0.619, 0.855, u)), v),
    )
    sweep(
      g,
      'Scoop seam',
      f.lower,
      0.0016,
      (t) => bonnet(s * (0.51 - 0.028 * t ** 3), mix(0.619, 0.855, t)),
      52,
    )
  }
  for (const v of [0.006, 0.991])
    sweep(g, 'Lip highlight', f.paint, 0.002, (t) => top((2 * t - 1) * 0.996, v), 67)
}

function louvers(g: T.Group, f: Finish, s: number) {
  const onHood = (x: number, z: number, h: number) =>
    bonnet((0.723 + 0.149 * z - 0.021 * x) * s, 0.394 + 0.077 * x).add(V(0, h, 0))
  const frame = (t: number, r: number, h: number) => {
    const pow = (n: number) => Math.sign(n) * Math.abs(n) ** 0.424
    return onHood(pow(Math.cos(PI * 2 * t)) * r, pow(Math.sin(PI * 2 * t)) * r, h)
  }
  patch(g, 'Twin air outlet', f.seal, 68, 21, (u, v) => frame(u, v, 0.004))
  sweep(g, 'Louver seam', f.dark, 0.0025, (t) => frame(t, 1, 0.003), 83)
  patch(g, 'Air vent surround', f.paint, 72, 9, (u, v) =>
    frame(u, 1 - 0.123 * v, 0.003 + 0.01 * Math.sin(PI * v * 0.831)),
  )
  for (const d of [-0.386, 0.299]) {
    const blade = (u: number, v: number) => {
      const w = 2 * u - 1
      return onHood(d + 0.466 * (v - 0.51), 0.91 * w, 0.006 + 0.025 * (0.976 - v * v) * (1 - w ** 12))
    }
    patch(g, 'Extractor slat', f.paint, 48, 14, blade)
    sweep(g, 'Rolled blade edge', f.paint, 0.003, (t) => blade(t, 0))
    patch(g, 'Outlet shadow', f.lower, 48, 4, (u, v) =>
      blade(u, 0)
        .lerp(blade(u, 0).setY(blade(u, 0.995).y - 0.005), v)
        .add(V(0.016 * v, 0, 0)),
    )
  }
}

function panel(g: T.Group, f: Finish) {
  const lining = mat(0x202226, 0.051, 0.895)
  lining.name = 'Bonnet insulation'

  scoop(g, f)
  SIDES.forEach((s) => louvers(g, f, s))
  const strip = (u: number, t: number) => bonnet(2 * u - 1, t)
  patch(g, 'Aluminium hood', f.paint, 156, 72, strip)
  patch(g, 'Inner panel', f.paint, 74, 47, (u, t) => strip(u, t).add(V(0, -0.012, 0)), true)
  for (const t of [0, 1]) {
    patch(g, 'Hood hem', f.paint, 128, 2, (u, v) => strip(u, t).add(V(0, -0.012 * v, 0)))
    sweep(g, 'Hood joint', f.seal, 0.0024, (u) => strip(u, t), 121)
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
    for (const fn of [(t: number) => bonnet(s, t)]) {
      patch(g, 'Hood edge', f.paint, 154, 2, (u, v) => fn(u).add(V(0, -0.014 * v, 0)))
      sweep(g, 'Hood seal', f.seal, 0.00208, fn, 168)
    }
    sweep(
      g,
      'Inner pressing',
      f.paint,
      0.011,
      (t) => bonnet(s * 0.932, mix(0.064, 0.964, t)).add(V(0, -0.014, 0)),
      68,
    )
    sweep(
      g,
      'Brace',
      f.paint,
      0.01,
      (t) => bonnet(mix(-0.926, 0.926, t), s > 0 ? 0.961 : 0.092).add(V(0, -0.014, 0)),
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
    V(-1.977, 0.712, -0.024),
    V(-1.977, 0.679, -0.019),
    V(-1.977, 0.679, 0.019),
    V(-1.977, 0.712, 0.024),
  ])
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.649, 0.854, 0)
  car.add(pivot)
  panel(hood, f)
  merge(hood)
  hood.name = '22B bonnet'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)

  const stays: ((angle: number) => void)[] = []
  for (const s of [-1, 1]) {
    fender(body, f, s)
    patch(body, 'Apron', f.paint, 80, 5, (u, v) => bonnet(s, u).add(V(0, -0.082 * v, s * 0.013 * v)))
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
        return q.lerp(V(q.x, q.y - 0.061, s * 0.591), v).add(V(0, -0.016 * Math.sin(v * PI), 0))
      },
      s < 0,
    )
    const base = V(-1.311, 0.718, 0.665 * s)
    const anchor = bonnet(0.946 * s, 0.689).add(V(0, -0.027, 0))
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
  return { openHood: move }
}
