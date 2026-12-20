import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { fiatBadge, plateMaterial } from './tail'
import { point } from './body'
import {
  add,
  V,
  sweep,
  patch,
  mat,
  trace,
  haloTexture,
  oval,
  PI,
  clamp,
  mix,
  smooth,
  type Finish,
} from './geometry'
import type { Style } from './car'

const HALF_WIDTH = 0.674
const HINGE = V(-0.717, 0.842, 0)
const OPEN_ANGLE = -0.798
const edgeY = (x: number) => 0.717 + ((x + 1.738) * 0.124) / 1.086
const section = (z: number, y: number, depth = 0) => {
  const w = z / 0.74
  const k = clamp((y - 0.46) / 0.237)
  const sweepback = 0.024 * w * w + (0.056 - 0.023 * k) * w ** 18
  return V(
    -1.818 + 0.023 * k + sweepback + depth * (1 - 0.88 * w ** 12),
    y,
    z - depth * 0.64 * w ** 7,
  )
}
const hood = (u: number, v: number) => {
  const z = HALF_WIDTH * u
  const leading = section(z, 0.697)
  const x = mix(leading.x, -0.731 + 0.012 * u * u, v)
  const d = smooth(0, 1, v)
  const crease = 1 - smooth(0.55 + 0.1 * d, 0.61 + 0.1 * d, Math.abs(u))
  const crown = (1 - u * u) * (0.015 + 0.017 * Math.sin(PI * v)) + 0.008 * crease
  const lift = smooth(0, 0.082, v)
  const limit = edgeY(x) + crown
  const y = limit - (edgeY(leading.x) + crown - 0.697) * (1 - lift) ** 2
  return V(x, y, z)
}
const wind = (u: number) => V(-0.652 + 0.04 * u * u, 0.868 - 0.017 * u * u, 0.703 * u)
function material(name: string, color: number, m = 0.08, r = 0.47) {
  const material = mat(color, m, r)
  material.name = name
  return material
}

function cowl(body: T.Group, f: Finish) {
  const top = (u: number, t: number) => hood(u, 1).lerp(wind(u), t)
  patch(body, 'Vent plenum', f.dark, 80, 6, (u, t) => top(2 * u - 1, t))
  patch(body, 'Firewall', f.seal, 60, 5, (u, t) => hood(u * 2 - 1, 1).add(V(0.003, -0.49 * t, 0)))
  sweep(body, 'Hood rear seal', f.seal, 0.003, (u) => hood(u * 2 - 1, 1), 57)
  for (const side of [-1, 1]) {
    for (let n = 1; n <= 24; n++)
      sweep(
        body,
        'Air intake grating',
        f.seal,
        0.004,
        (v) => top(side * (0.14 + n * 0.019), 0.161 + 0.53 * v).add(V(0, 0.0008, 0)),
        4,
      )
    patch(body, 'Bonnet rebate', f.paint, 64, 4, (u, v) =>
      hood(side, u).add(V(0, -0.019 * smooth(0, 0.21, v) - 0.014 * v * v, -side * 0.057 * v)),
    )
    patch(body, 'Outer engine bay', f.dark, 57, 5, (u, v) =>
      hood(side, u).add(V(0, -0.031 - 0.247 * v, -side * 0.057)),
    )
    for (let i = 1; i <= 5; ++i)
      oval(
        body,
        'Wing bolt',
        f.chrome,
        hood(side, i / 6).add(V(0, -0.018, -side * 0.025)),
        0.007,
        0.004,
        0.007,
        12,
      )
    const corner = V(-0.652, 0.841, side * HALF_WIDTH)
    patch(body, 'Scuttle shoulder', f.paint, 16, 4, (u, v) => top(side, u).lerp(corner, v))
    const onSide = (u: number) => section(side * mix(HALF_WIDTH, 0.74, u), 0.697)
    patch(body, 'Turn signal brow', f.paint, 26, 16, (u, v) => {
      const base = onSide(u)
      const x = mix(base.x, -1.738, v)
      const final = 0.717 - 0.02 * u ** 2
      return V(x, mix(base.y, final, v * (2 - v)), base.z)
    })
    // Follow the stamped fender at the side of the indicator assembly.
    patch(body, 'Corner recess', f.dark, 43, 4, (u, v) => {
      const y = mix(0.476, 0.697, u)
      return section(0.74 * side, y).lerp(point(-1.737, y, side), v)
    })
    patch(body, 'Fender cap', f.paint, 22, 4, (u, v) => {
      const edge = point(-1.738, mix(0.717, 0.697, u), side)
      const p = V(-1.738, 0.717 - 0.02 * u * u, side * mix(0.674, 0.74, u))
      return p.lerp(edge, v)
    })
    sweep(body, 'Bonnet side seam', f.seal, 0.0024, (t) => hood(side, t), 75)
  }
  // One central arm, two pressure yokes and a single curved blade.
  const post = top(0.058, 0.63).add(V(0, 0.014, 0))
  add(
    body,
    'Wiper drive',
    new T.CylinderGeometry(0.018, 0.022, 0.026, 22),
    f.dark,
    ...post.toArray(),
  )
  add(
    body,
    'Spindle',
    new T.CylinderGeometry(0.009, 0.009, 0.009, 6),
    f.chrome,
    post.x,
    post.y + 0.015,
    post.z,
  )
  const blade = (u: number, h = 0) => wind(-0.925 + 0.974 * u).add(V(0.035 - h, 0.052 + h, 0))
  const joint = blade(0.5, 0.026)
  trace(body, 'Wiper arm', f.dark, 0.0084, [
    post,
    post.clone().add(V(-0.016, 0.013, -0.075)),
    joint.clone().add(V(-0.014, 0, 0.054)),
    joint,
  ])
  sweep(body, 'Windscreen wiper', f.seal, 0.0077, (t) => blade(t), 47)
  for (const sign of [-1, 1]) {
    trace(body, 'Pressure bridge', f.dark, 0.0057, [
      joint,
      blade(0.5 + sign * 0.113, 0.025),
      blade(0.5 + sign * 0.24, 0.013),
    ])
    trace(body, 'Pressure yoke', f.dark, 0.004, [
      blade(0.5 + sign * 0.086),
      blade(0.5 + sign * 0.245, 0.013),
      blade(0.5 + sign * 0.44),
    ])
  }
}

function bonnet(body: T.Group, car: T.Group, f: Finish) {
  const pivot = new T.Group(),
    panel = new T.Group()
  pivot.name = 'Hood'
  pivot.position.copy(HINGE)
  car.add(pivot)
  panel.position.copy(HINGE).negate()
  panel.name = 'Hood skin'
  pivot.add(panel)
  patch(panel, 'Hood skin', f.paint, 112, 96, (u, v) => hood(u * 2 - 1, v))
  patch(
    panel,
    'Bonnet undertray',
    f.paint,
    68,
    51,
    (u, v) => hood(2 * u - 1, v).add(V(0, -0.008, 0)),
    true,
  )
  for (const s of [-1, 1]) {
    patch(panel, 'Folded hem', f.paint, 42, 1, (u, v) => hood(s, u).add(V(0, -0.008 * v, 0)))
    for (const rear of [0, 1])
      patch(panel, 'Bonnet return', f.paint, 30, 1, (u, v) =>
        hood(s * u, rear).add(V(0, -0.008 * v, 0)),
      )
    sweep(panel, 'Inner side rib', f.paint, 0.014, (u) =>
      hood(0.89 * s, 0.08 + 0.84 * u).add(V(0, -0.018, 0)),
    )
    sweep(panel, 'Inner diagonal rib', f.paint, 0.012, (u) =>
      hood((0.83 - 0.72 * u) * s, 0.13 + 0.75 * u).add(V(0, -0.014, 0)),
    )
    for (const v of [0.24, 0.37, 0.52, 0.66, 0.81])
      oval(
        panel,
        'Stamped perforation',
        f.seal,
        hood(0.89 * s, v).add(V(0, -0.031, 0)),
        0.007,
        0.001,
        0.007,
        10,
      )
    sweep(panel, 'Hinge arm', f.dark, 0.009, (t) =>
      hood(0.773 * s, 0.83 + 0.17 * t).add(V(0, -0.024, 0)),
    )
    for (const t of [0.87, 0.95])
      oval(
        panel,
        'Hinge pin',
        f.chrome,
        hood(0.773 * s, t).add(V(0, -0.032, 0)),
        0.008,
        0.005,
        0.008,
        10,
      )
  }
  for (const v of [0.085, 0.9])
    sweep(panel, 'Bonnet crossmember', f.paint, 0.014, (t) =>
      hood(1.79 * t - 0.895, v).add(V(0, -0.019, 0)),
    )
  oval(panel, 'Washer jet', f.seal, hood(0, 0.898).add(V(0, 0.002, 0)), 0.012, 0.007, 0.015, 16)
  trace(panel, 'Latch', f.chrome, 0.005, [
    V(-1.707, 0.711, -0.02),
    V(-1.707, 0.672, -0.02),
    V(-1.707, 0.672, 0.02),
    V(-1.707, 0.711, 0.02),
  ])
  sweep(panel, 'Grille shutline', f.seal, 0.0026, (t) => hood(2 * t - 1, 0), 75)
  const stay = add(car, 'FrontStay', new T.CylinderGeometry(0.0041, 0.0041, 1, 12), f.dark)
  const root = V(-1.672, 0.694, -0.56)
  const slot = hood(-0.818, 0.417).add(V(0, -0.012, 0))
  oval(panel, 'Prop seat', f.seal, slot, 0.018, 0.008, 0.015, 14)
  add(
    body,
    'Support bracket',
    new T.BoxGeometry(0.047, 0.06, 0.064),
    f.dark,
    root.x,
    root.y - 0.031,
    root.z,
  )
  oval(body, 'Retaining pin', f.chrome, root, 0.01, 0.009, 0.012, 14)
  const target = slot
    .clone()
    .sub(HINGE)
    .applyAxisAngle(V(0, 0, 1), OPEN_ANGLE)
    .add(HINGE)
    .sub(root)
  stay.scale.y = target.length()
  const rest = V(0, 0, 1),
    axis = rest.clone().cross(target).normalize(),
    theta = rest.angleTo(target)
  return (t: number) => {
    pivot.rotation.z = OPEN_ANGLE * t
    const dir = rest.clone().applyAxisAngle(axis, theta * smooth(0.76, 1, t))
    stay.position.copy(root).addScaledVector(dir, stay.scale.y / 2)
    stay.quaternion.setFromUnitVectors(V(0, 1, 0), dir)
  }
}

function grille(body: T.Group, f: Finish) {
  const plastic = material('Mille • graphite radiator mask', 0x212328, 0.18, 0.53)
  const alloy = material('Mille • satin louvres', 0x818790, 0.54, 0.31)
  const border = (t: number) => 0.325 + 0.041 * t - 0.041 * (1 - t) ** 7 - 0.019 * t ** 11
  const aperture = (z: number, v: number, d = 0) => section(z * border(v), 0.471 + 0.22 * v, d)
  patch(body, 'Radiator core', f.seal, 54, 8, (u, v) => aperture(2 * u - 1, v, 0.042))
  for (let n = -17; n <= 17; n++)
    sweep(
      body,
      'Radiator matrix',
      plastic,
      0.002,
      (t) => aperture(n / 18, 0.036 + 0.912 * t, 0.037),
      9,
    )
  for (const side of [-1, 1]) {
    patch(body, 'Lamp surround', plastic, 8, 29, (u, v) => aperture(side, v, 0.042 * u))
    patch(body, 'Radiator frame', plastic, 9, 32, (u, v) =>
      section(side * mix(border(v), 0.398 + 0.036 * v, u), 0.471 + 0.22 * v),
    )
    patch(body, 'Moulding under light', plastic, 34, 4, (u, v) =>
      section(side * mix(0.297, 0.74, u), 0.45 + 0.04 * v),
    )
    sweep(body, 'Grille perimeter', plastic, 0.009, (u) => aperture(side, u, -0.002))
  }
  for (const end of [0, 1]) {
    patch(body, 'Grille surround', plastic, 65, 4, (u, v) => aperture(u * 2 - 1, end, v * 0.043))
    sweep(body, 'Grille moulding', plastic, 0.009, (u) => aperture(2 * u - 1, end, -0.002))
  }
  for (const t of [0.205, 0.483, 0.692, 0.889]) {
    const metallic = t === 0.483 || t === 0.692
    const m = metallic ? alloy : plastic
    patch(body, 'Horizontal vent slat', m, 55, 9, (u, v) => {
      const p = aperture(
        2 * u - 1,
        t - 0.054 + 0.108 * v,
        (metallic ? -0.008 : 0.003) + 0.006 * (1 - v) ** 2,
      )
      p.y += 0.006 * (1 - (2 * u - 1) ** 2)
      return p
    })
    for (const sign of [1, -1]) {
      patch(body, 'Vent blade', plastic, 53, 3, (u, v) => {
        const p = aperture(
          2 * u - 1,
          t + 0.054 * sign,
          mix((metallic ? -0.008 : 0.003) + (sign < 0 ? 0.006 : 0), 0.043, v),
        )
        p.y += 0.006 * (1 - (2 * u - 1) ** 2)
        return p
      })
    }
  }
  const emblem = section(0, 0.608, -0.011)
  const housing = add(
    body,
    'Grille roundel',
    new T.CylinderGeometry(0.075, 0.082, 0.024, 48),
    plastic,
    emblem.x,
    emblem.y,
    0,
  )
  housing.rotation.z = PI / 2 - 0.092
  const edge = add(
    body,
    'Emblem surround',
    new T.CylinderGeometry(0.062, 0.062, 0.009, 48),
    f.chrome,
    emblem.x - 0.015,
    emblem.y,
    0,
  )
  edge.rotation.z = PI / 2 - 0.092
  const badge = add(
    body,
    'FIAT',
    new T.PlaneGeometry(0.123, 0.123),
    fiatBadge(),
    emblem.x - 0.0205,
    emblem.y,
    0,
  )
  badge.rotation.set(0, -PI / 2, -0.092, 'ZXY')
}

function lamps(g: T.Group, f: Finish) {
  const bowl = material('Mille • headlight reflectors', 0xdde2e7, 0.74, 0.145)
  const bright = material('Mille • optical prisms', 0xb3baca, 0.54, 0.17)
  const bulb = material('Mille • H4', 0xf6f3e9, 0.55, 0.24)
  const shield = material('Mille • headlight frame', 0x32353b, 0.38, 0.31)
  const amber = material('Mille • PY21W', 0xf07e13, 0.31, 0.16)
  const glass = new T.MeshPhysicalMaterial({
    color: 0xc6d6e6,
    clearcoat: 0.82,
    roughness: 0.11,
    metalness: 0.07,
    transparent: true,
    opacity: 0.188,
    side: T.DoubleSide,
    depthWrite: false,
  })
  glass.name = 'Mille • rectangular lamp glass'
  glass.forceSinglePass = true
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffebc3,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const shines: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const lamp = (u: number, v: number, d = 0) => {
      const inner = 0.396 + 0.034 * v + 0.019 * (1 - v) ** 12 + 0.016 * v ** 12
      const outer = 0.738 - 0.012 * (1 - v) ** 11 - 0.009 * v ** 11
      return section(s * mix(inner, outer, u), 0.488 + 0.205 * v, d)
    }
    const split = (v: number) => 0.654 + 0.017 * v
    const reflector = (u: number, v: number, d: number) =>
      lamp(0.023 + (split(v) - 0.037) * u, 0.042 + 0.918 * v, d)
    const indicator = (u: number, v: number, d: number) =>
      lamp(mix(split(v) + 0.009, 0.981, u), 0.042 + 0.918 * v, d)
    patch(g, 'Headlamp bucket', shield, 37, 13, (u, v) => lamp(u, v, 0.061))
    for (const end of [0, 1]) {
      patch(g, 'Corner gasket', f.seal, 5, 28, (u, v) => {
        const lip = lamp(end, v, 0.003)
        const frame = section(s * (end ? 0.74 : 0.39 + 0.034 * v), lip.y, 0.004)
        return lip.lerp(frame, u)
      })
    }
    sweep(
      g,
      'Upper grille gasket',
      f.seal,
      0.0043,
      (t) => section(s * mix(0.336, 0.46, t), 0.694, 0.001),
      10,
    )
    patch(
      g,
      'Prismatic glass',
      glass,
      66,
      33,
      (u, v) => lamp(u, v, -0.004 * Math.sin(u * PI) * Math.sin(v * PI)),
      s < 0,
    )
    for (const end of [0, 1]) {
      for (const edge of [
        (t: number, d: number) => lamp(end, t, d),
        (t: number, d: number) => lamp(t, end, d),
      ]) {
        sweep(g, 'Rubber headlight seal', f.seal, 0.005, (t) => edge(t, 0), 51)
        sweep(g, 'Inner chrome lip', bright, 0.0026, (t) => edge(t, 0.007), 46)
        patch(g, 'Lamp shroud', shield, 48, 4, (u, v) => edge(u, 0.061 * v))
      }
    }
    const optics = (u: number, v: number, depth = 0) => {
      const k = (2 * u - 1) ** 2,
        h = (2 * v - 1) ** 2
      const bevel = Math.min(1, k + h * 0.95)
      const d =
        0.012 + 0.047 * (1 - bevel) + 0.002 * Math.sin(u * PI * 24) + 0.0013 * Math.cos(v * PI * 12)
      return reflector(u, v, d + depth)
    }
    patch(g, 'Parabolic headlamp reflector', bowl, 72, 39, (u, v) => optics(u, v))
    for (let k = 1; k < 24; k++) {
      const u = k / 24
      sweep(
        g,
        'Cut glass vertical prism',
        bright,
        0.00082,
        (v) => reflector(u, v, 0.005 + 0.0015 * Math.sin(v * PI)),
        13,
      )
    }
    for (const v of [0.042, 0.13, 0.204, 0.692, 0.866, 0.95])
      sweep(g, 'Cut glass horizontal prism', bright, 0.00081, (u) => reflector(u, v, 0.004), 19)
    const spot = reflector(0.49, 0.49, 0.022)
    oval(g, 'H4 halogen lamp', bulb, spot, 0.02, 0.021, 0.023, 24)
    trace(g, 'Retainer', bright, 0.0029, [
      spot,
      spot.clone().add(V(0, -0.031, 0.007 * s)),
      reflector(0.54, 0.046, 0.012),
    ])
    sweep(g, 'Corner partition', shield, 0.0048, (v) => lamp(split(v), v, 0.003))
    sweep(g, 'Chrome partition', bright, 0.0021, (v) => lamp(split(v) - 0.013, v, 0.002))
    patch(g, 'Turn signal bowl', bright, 56, 16, (u, v) =>
      indicator(
        u,
        v,
        0.017 + 0.017 * Math.sin(PI * u) * Math.sin(PI * v) + 0.003 * Math.cos(PI * 18 * u),
      ),
    )
    oval(g, 'Amber turn indicator', amber, indicator(0.57, 0.505, 0.019), 0.017, 0.026, 0.02, 18)
    for (let k = 1; k < 12; k++) {
      sweep(g, 'Indicator prism', bright, 0.001, (u) => indicator(k / 12, u, 0.004), 15)
      sweep(g, 'Indicator fresnel', bright, 0.001, (u) => indicator(u, k / 12, 0.004), 16)
    }
    for (const v of [0.383, 0.425, 0.465, 0.507, 0.549, 0.591, 0.633])
      sweep(g, 'Amber refraction', amber, 0.00126, (u) => indicator(0.405 + u * 0.313, v, 0.01), 12)
    const glint = new T.Sprite(glow)
    glint.position.copy(reflector(0.49, 0.49, -0.038))
    glint.scale.set(0.48, 0.367, 1)
    g.add(glint)
    shines.push(glint)
  }
  return (low: boolean, high: boolean, park: boolean) => {
    const on = low || high
    bowl.emissive.setHex(on ? 0xffebc2 : 0)
    bowl.emissiveIntensity = on ? (high ? 2.5 : 1.1) : 1
    bulb.emissive.setHex(on || park ? 0xffedce : 0)
    bulb.emissiveIntensity = on ? (high ? 4.2 : 2) : 1
    amber.emissive.setHex(on || park ? 0x963401 : 0x340f00)
    glow.opacity = high ? 0.83 : 0.52
    for (const sprite of shines) sprite.visible = on
  }
}

// Moulded wraparound bumper. Arc-length coordinate p transitions from Z to the
// quarter-round corner and then follows the wheel arch in the X direction.
function fascia(p: number, y: number, d: number) {
  const side = Math.sign(p)
  const a = Math.abs(p)
  const yOffset = smooth(0.7, 1.095, a) * (0.002 + 0.05 * smooth(0.38, 0.2, y))
  const arc = (clamp((a - 0.638) / 0.174) * PI) / 2
  const q = Math.min(0.638, a) / 0.638
  const x =
    -1.856 +
    d +
    0.024 * q * q +
    (0.115 - d) * (1 - Math.cos(arc)) +
    (0.272 + 0.027 * smooth(0.342, 0.48, y)) * clamp((a - 0.812) / 0.272)
  const recess = d - Math.min(d, 0.047) * smooth(0.526, 0.355, y) * 0.834
  const z =
    Math.min(0.638, a) + (0.134 - recess) * Math.sin(arc) + 0.022 * clamp((a - 0.812) / 0.272)
  return V(x, y + yOffset, z * side)
}
function bumper(body: T.Group, f: Finish) {
  const skin = material('Mille • textured black bumper', 0x26282b, 0.08, 0.63)
  const deep = material('Mille • lower intake', 0x070a10, 0.16, 0.61)
  const rescue = new T.Group()
  rescue.name = 'Assistência • faróis de milha'
  rescue.userData.dynamic = true
  body.add(rescue)
  const driving = material('Assistência • reflector', 0xffdc6a, 0.46, 0.193)
  const bar = (
    m: T.Material,
    name: string,
    y0: number,
    d0: number,
    y1: number,
    d1: number,
    lo = 0,
    hi = 1.084,
  ) => {
    for (const s of [1, -1])
      patch(
        body,
        name,
        m,
        70,
        2,
        (u, v) => fascia(s * mix(lo, hi, u), mix(y0, y1, v), mix(d0, d1, v)),
        s < 0,
      )
  }
  const moulding = (
    m: T.Material,
    name: string,
    rings: [number, number][],
    lo?: number,
    hi?: number,
  ) => {
    for (let i = 1; i < rings.length; i++) {
      const [y, d] = rings[i - 1],
        [yy, dd] = rings[i]
      bar(m, name, y, d, yy, dd, lo, hi)
    }
  }
  const upper: [number, number][] = [
    [0.334, 0.019],
    [0.34, 0.009],
    [0.348, 0.006],
    [0.44, 0.002],
    [0.451, 0.004],
    [0.46, 0.009],
    [0.477, 0.034],
    [0.48, 0.041],
    [0.48, 0.065],
  ]
  const chin: [number, number][] = [
    [0.205, 0.047],
    [0.214, 0.04],
    [0.248, 0.034],
    [0.314, 0.02],
    [0.329, 0.013],
    [0.334, 0.019],
  ]
  const base: [number, number][] = [
    [0.158, 0.204],
    [0.158, 0.037],
    [0.166, 0.034],
    [0.198, 0.045],
    [0.205, 0.047],
  ]
  moulding(skin, 'Bumper rub strip', upper)
  moulding(f.paint, 'Apron shoulders', chin, 0.403)
  moulding(f.paint, 'Front spoiler', base)
  for (const [points, material] of [
    [upper, skin],
    [chin, f.paint],
    [base, f.paint],
  ] as const) {
    for (const side of [-1, 1]) {
      for (let i = 1; i < points.length; i++) {
        const [y, d] = points[i - 1],
          [yy, dd] = points[i]
        patch(body, 'Wheel arch bumper cap', material, 3, 2, (u, v) =>
          fascia(side * 1.084, mix(y, yy, v), mix(d, dd, v) + u * 0.095),
        )
      }
    }
  }
  for (const side of [-1, 1]) {
    sweep(
      body,
      'Lower grille trim',
      f.paint,
      0.006,
      (v) => fascia(side * 0.402, 0.207 + 0.125 * v, 0.048 - 0.029 * v),
      12,
    )
    patch(body, 'Cooling duct wall', f.paint, 6, 4, (u, v) =>
      fascia(side * 0.401, 0.205 + 0.129 * v, 0.047 - 0.028 * v + 0.086 * u),
    )
  }
  bar(deep, 'Cooling matrix', 0.205, 0.086, 0.335, 0.088, 0, 0.403)
  bar(f.paint, 'Duct bottom edge', 0.205, 0.047, 0.193, 0.098, 0, 0.403)
  bar(skin, 'Duct top edge', 0.334, 0.019, 0.334, 0.098, 0, 0.403)
  for (const y of [0.245, 0.29]) {
    const d = 0.04 - (y - 0.205) * 0.205
    moulding(
      f.paint,
      'Apron slat',
      [
        [y - 0.006, d + 0.021],
        [y - 0.005, d],
        [y + 0.005, d],
        [y + 0.008, d + 0.014],
      ],
      0,
      0.403,
    )
  }
  for (let n = -4; n <= 4; n++)
    add(
      body,
      'Cooling duct baffle',
      new T.BoxGeometry(0.062, 0.138, 0.009),
      f.dark,
      -1.79 + n * n * 0.0006,
      0.269,
      n * 0.091,
    ).rotation.z = 0.18
  const frame = add(
    body,
    'Plate frame',
    new RoundedBoxGeometry(0.026, 0.151, 0.427, 3, 0.012),
    skin,
    -1.86,
    0.365,
  )
  frame.rotation.z = -0.055
  const plate = add(
    body,
    'Front plate',
    new T.PlaneGeometry(0.4, 0.13),
    plateMaterial(),
    -1.874,
    0.365,
  )
  plate.rotation.set(0, -PI / 2, -0.055, 'ZXY')
  for (const s of [-1, 1]) {
    oval(body, 'Plate fastener', f.chrome, V(-1.872, 0.411, 0.158 * s), 0.004, 0.004, 0.004, 12)
    const corner = fascia(0.55 * s, 0.27, 0.009)
    const pod = new T.Group()
    pod.position.copy(corner)
    pod.rotation.y = 0.094 * s
    rescue.add(pod)
    for (const [dx, r, h, m] of [
      [0.01, 0.064, 0.054, f.dark],
      [-0.018, 0.058, 0.01, f.chrome],
      [-0.026, 0.052, 0.011, driving],
    ] as const) {
      add(pod, 'Auxiliary lamp', new T.CylinderGeometry(r, r, h, 34), m, dx).rotation.z = PI / 2
    }
    for (let k = -4; k <= 4; k++) {
      add(
        pod,
        'Lamp flute',
        new T.BoxGeometry(0.002, 2 * Math.sqrt(0.052 ** 2 - (k * 0.011) ** 2), 0.002),
        f.chrome,
        -0.032,
        0,
        k * 0.011,
      )
    }
  }
  return {
    setStyle: (s: Style) => {
      rescue.visible = s === 'rescue'
    },
    aux: (low: boolean, high: boolean) => {
      driving.emissive.setHex(high ? 0xffed84 : low ? 0xd98615 : 0)
    },
  }
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  cowl(body, f)
  const openHood = bonnet(body, car, f)
  grille(body, f)
  const headlights = lamps(body, f)
  const { setStyle, aux } = bumper(body, f)
  const frontLights = (low: boolean, high = false, park = false) => {
    headlights(low, high, park)
    aux(low, high)
  }
  openHood(0)
  setStyle('plain')
  frontLights(false)
  return { openHood, frontLights, setStyle }
}
