import * as T from 'three'
import {
  add,
  mat,
  smooth,
  PI,
  trace,
  oval,
  mix,
  patch,
  sweep,
  V,
  bell,
  haloTexture,
  type Finish,
} from './geometry'
import { crown, skin, FRONT, point } from './body'
import { redH } from './tail'
import { windshield } from './canopy'

// The lower edge coincides with the bumper. Follow the rolled corners of the wings.
function face(a: number, t: number, d = 0) {
  const s = Math.sin(a),
    c = Math.cos(a)
  const y = 0.51 + t * (0.109 + 0.022 * s * s)
  return V(
    FRONT - (0.366 - 0.044 * t + 0.003 * Math.sin(PI * t) - d) * c,
    y,
    s * (skin(FRONT, 0.51 + 0.131 * t) - d),
  )
}
const INNER = (v: number) => 0.296 + 0.096 * v + 0.021 * v ** 10 + 0.008 * (1 - v) ** 9
const OUTER = (v: number) => 1.409 - 0.065 * v ** 8 - 0.105 * (1 - v) ** 9
const W = skin(FRONT, 0.641)
const EDGE = 0.662
const JOINT = Math.asin(EDGE / W)
const GRILLE = 0.54
function hood(u: number, v: number) {
  const a = Math.asin((u * EDGE) / W)
  const front = face(a, 1)
  const end = V(-0.92 + 0.136 * u * u, 0.797 + 0.014 * u * u, u * 0.65)
  const p = front.lerp(end, v)
  // A shallow central crown with two crisp highlights tracing the edges of the bonnet.
  const b = Math.sin(PI * v)
  p.y +=
    b * (0.036 - 0.006 * u * u + 0.0035 * bell(Math.abs(u), 0.866, 0.042)) +
    0.0065 * Math.sin(2 * PI * v)
  p.z += 0.008 * u * b
  return p
}
function wingTop(s: number, u: number, v: number) {
  const inner = hood(s, v)
  const v0 = 0.046
  const outer =
    v < v0
      ? point(FRONT, mix(0.641, 0.694, v / v0), s)
      : crown(mix(FRONT, -0.71, (v - v0) / (1 - v0)), s)
  const pos = inner.clone().lerp(outer, u)
  const start = face(s * mix(JOINT, PI / 2, u), 1)
  const offset = start.sub(hood(s, 0).lerp(face((s * PI) / 2, 1), u))
  pos.addScaledVector(offset, (1 - v) ** 2)
  pos.y += Math.sin(PI * u) * (0.017 * Math.sin(v * PI) + 0.007 * smooth(0, 0.22, v) * (1 - v))
  return pos
}
function apron(body: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    patch(body, 'Front wing', f.paint, 36, 129, (u, v) => wingTop(s, u, v), s < 0)
    const edge = (v: number) => hood(s, v)
    sweep(body, 'Hood gap', f.seal, 0.0024, edge, 83)
    patch(body, 'Fender flange', f.paint, 65, 12, (u, v) => {
      const p = edge(u)
      p.z -= s * 0.056 * v
      p.y -= 0.016 * smooth(0, 0.34, v) + 0.026 * v * v
      return p
    })
    patch(body, 'Inner fender', f.dark, 51, 7, (u, v) =>
      edge(u).add(V(0, -0.042 - 0.24 * v, -0.056 * s)),
    )
    patch(body, 'Cowl side', f.paint, 29, 7, (u, v) =>
      wingTop(s, u, 1).lerp(windshield(s * mix(0.65 / 0.76, 1, u), 0), v),
    )
    for (let n = 1; n < 6; n++)
      oval(
        body,
        'Fender bolt',
        f.chrome,
        edge(n / 6).add(V(0, -0.02, -s * 0.02)),
        0.008,
        0.005,
        0.008,
        12,
      )
  }
  patch(body, 'Air plenum', f.dark, 66, 8, (u, v) =>
    hood(2 * u - 1, 1).lerp(windshield(((2 * u - 1) * 0.65) / 0.76, 0), v),
  )
  patch(body, 'Bulkhead', f.seal, 56, 5, (u, v) => hood(2 * u - 1, 1).add(V(0.004, -v * 0.342, 0)))
  for (let i = 0; i < 49; i++)
    sweep(
      body,
      'Vent slot',
      f.seal,
      0.0035,
      (t) =>
        hood((i - 24) * 0.032, 1).lerp(windshield(((i - 24) * 0.032 * 0.65) / 0.76, 0), 0.23 + t * 0.51),
      5,
    )
  add(body, 'Radiator closing panel', new T.BoxGeometry(0.087, 0.183, 1.01), f.seal, -1.974, 0.467)
}
function createLid(car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const pivot = new T.Group(),
    panel = new T.Group()
  pivot.name = 'Bonnet'
  panel.name = 'Hood panel'
  pivot.position.set(-0.811, 0.796, 0)
  panel.position.copy(pivot.position).negate()
  pivot.add(panel)
  car.add(pivot)
  patch(panel, 'Bonnet top', f.paint, 105, 74, (u, v) => hood(2 * u - 1, v))
  const liner = mat(0x22252b, 0.11, 0.72)
  liner.name = 'Underhood lining'
  patch(
    panel,
    'Pressed inner panel',
    f.paint,
    65,
    44,
    (u, v) => hood(2 * u - 1, v).add(V(0, -0.009, 0)),
    true,
  )
  for (const s of [-1, 1]) {
    patch(panel, 'Side hem', f.paint, 56, 3, (u, v) => hood(s, u).add(V(0, -0.009 * v, 0)))
    for (const v of [0, 1])
      patch(panel, 'Hood return', f.paint, 57, 3, (u, t) => hood(s * u, v).add(V(0, -0.009 * t, 0)))
    sweep(panel, 'Inner rib', f.paint, 0.013, (u) =>
      hood(0.927 * s, 0.067 + 0.894 * u).add(V(0, -0.018, 0)),
    )
    sweep(panel, 'Bracing', f.paint, 0.012, (u) =>
      hood(s * (0.84 - u * 0.755), 0.12 + u * 0.767).add(V(0, -0.022, 0)),
    )
    sweep(panel, 'Hinge arm', f.dark, 0.012, (u) =>
      hood(s * 0.812, 0.858 + u * 0.142).add(V(0, -0.026, 0)),
    )
    for (const v of [0.887, 0.938])
      oval(
        panel,
        'Hinge bolt',
        f.chrome,
        hood(s * 0.812, v).add(V(0, -0.039, 0)),
        0.009,
        0.006,
        0.009,
        12,
      )
    patch(panel, 'Side stiffener', liner, 20, 20, (u, v) =>
      hood(s * (0.85 - u * 0.26), 0.659 + 0.243 * v).add(V(0, -0.011, 0)),
    )
    oval(
      panel,
      'Washer nozzle',
      f.seal,
      hood(s * 0.596, 0.835).add(V(0, 0.002, 0)),
      0.011,
      0.0054,
      0.0074,
      16,
    )
  }
  for (const v of [0.066, 0.946])
    sweep(panel, 'Stiffening rib', f.paint, 0.014, (t) =>
      hood(0.927 * (2 * t - 1), v).add(V(0, -0.022, 0)),
    )
  trace(panel, 'Striker loop', f.chrome, 0.005, [
    V(-1.974, 0.609, -0.021),
    V(-1.974, 0.566, -0.021),
    V(-1.974, 0.566, 0.021),
    V(-1.974, 0.609, 0.021),
  ])
  // The centre of the hood extends down between the two headlamps.
  const beak = (u: number, v: number) => {
    const t = mix(GRILLE, 1, v)
    return face((2 * u - 1) * INNER(t), t)
  }
  patch(panel, 'Nose', f.paint, 62, 22, beak)
  sweep(panel, 'Hood leading edge', f.paint, 0.0035, (t) => beak(t, 0))
  const badge = redH()
  patch(panel, 'Red H', badge, 32, 20, (u, v) => face((u - 0.5) * 0.093, 0.554 + 0.438 * v, -0.003))
  const stay = add(car, 'Hood stay', new T.CylinderGeometry(0.004, 0.004, 1, 14), f.dark)
  const root = V(-1.896, 0.566, -0.551)
  const mount = hood(-0.794, 0.324).add(V(0, -0.014, 0))
  oval(panel, 'Prop socket', f.seal, mount, 0.016, 0.009, 0.016, 16)
  add(car, 'Prop bracket', new T.BoxGeometry(0.033, 0.053, 0.076), f.dark, -1.895, 0.542, -0.528)
  oval(car, 'Stay pin', f.chrome, root, 0.009, 0.009, 0.012, 16)
  merge(panel)
  const offset = mount
    .clone()
    .sub(pivot.position)
    .applyAxisAngle(V(0, 0, 1), -1.11)
    .add(pivot.position)
    .sub(root)
  // A rigid stay lies across the radiator until the hood clears the engine.
  stay.scale.y = offset.length()
  const direction = offset.normalize()
  const start = V(0, 0, 1)
  const axis = start.clone().cross(direction).normalize()
  const theta = start.angleTo(direction)
  return (t: number) => {
    const a = -1.11 * t
    pivot.rotation.z = a
    const unit = start.clone().applyAxisAngle(axis, smooth(0.72, 1, t) * theta)
    stay.position.copy(root).addScaledVector(unit, stay.scale.y / 2)
    stay.quaternion.setFromUnitVectors(V(0, 1, 0), unit)
  }
}
function grille(body: T.Group, f: Finish) {
  // Narrow slot directly below the red Honda emblem, with a recessed black insert.
  const slot = (t: number) => 0.23 + 0.069 * t - 0.036 * (1 - t) ** 4
  const inset = (u: number, v: number, d = 0) => face((2 * u - 1) * slot(v), mix(0.129, GRILLE, v), d)
  patch(body, 'Intake shadow', f.seal, 63, 6, (u, v) => inset(u, v, 0.044))
  patch(body, 'Lower grille lip', f.paint, 65, 15, (u, v) =>
    face((2 * u - 1) * INNER(0.129 * v), 0.129 * v),
  )
  patch(body, 'Intake ramp', f.paint, 65, 12, (u, v) => inset(u, 0, 0.044 * v).add(V(0, 0.002 * v, 0)))
  patch(body, 'Intake shelf', f.dark, 65, 8, (u, v) => inset(u, 1, 0.044 * v))
  for (const s of [-1, 1]) {
    patch(body, 'Grille side', f.paint, 26, 21, (u, v) =>
      face(s * mix(slot(v), INNER(mix(0.129, GRILLE, v)), u), mix(0.129, GRILLE, v)),
    )
    patch(body, 'Duct wall', f.paint, 12, 16, (u, v) => inset(s > 0 ? 1 : 0, v, 0.044 * u))
  }
  for (let j = 0; j < 3; j++)
    sweep(body, 'Grille bar', f.dark, 0.0018, (t) => inset(t, (j + 1) / 4, 0.025))
}

function headlights(g: T.Group, f: Finish) {
  const reflector = mat(0xbac3c9, 0.81, 0.204)
  reflector.name = 'Faceted reflector'
  const shell = mat(0x131920, 0.59, 0.319)
  shell.name = 'Gunmetal lamp surround'
  const amber = mat(0xe77e17, 0.44, 0.232)
  amber.name = 'Turn signal bulb'
  const lens = new T.MeshPhysicalMaterial({
    color: 0xc7d7e0,
    metalness: 0.25,
    roughness: 0.12,
    clearcoat: 0.67,
    transparent: true,
    opacity: 0.226,
    side: T.DoubleSide,
    depthWrite: false,
  })
  lens.name = 'JDM headlamp lens'
  lens.forceSinglePass = true
  const xenon = mat(0x324463, 0.395, 0.149)
  xenon.name = 'HID projector'
  const inboard = mat(0x9c9885, 0.59, 0.227)
  inboard.name = 'Halogen reflector'
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xcce7ff,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.63,
  })
  const halos: T.Sprite[] = []
  for (const s of [-1, 1]) {
    const edge = (u: number, v: number, d = 0) => face(s * mix(INNER(v), OUTER(v), u), v, d)
    sweep(g, 'Bumper joint', f.dark, 0.00192, (u) => face(s * mix(OUTER(0), PI / 2, u), 0, -0.0005))
    patch(g, 'Outer nose corner', f.paint, 23, 33, (u, v) => face(s * mix(OUTER(v), PI / 2, u), v))
    patch(g, 'Lamp bowl', shell, 77, 21, (u, v) => edge(u, v, 0.078))
    patch(g, 'Clear headlight', lens, 82, 31, (u, v) => edge(u, v, -0.0025 * Math.sin(v * PI)))
    for (const i of [0, 1]) {
      for (const bound of [
        (t: number, d: number) => edge(t, i, d),
        (t: number, d: number) => edge(i, t, d),
      ]) {
        sweep(g, 'Lamp gasket', f.seal, 0.005, (t) => bound(t, 0.0004), 86)
        patch(g, 'Headlight barrel', shell, 72, 7, (u, v) => bound(u, 0.078 * v))
        sweep(g, 'Lamp flange', reflector, 0.0021, (t) => bound(t, 0.011))
      }
    }
    for (const [angle, width, depth, kind] of [
      [0.462, 0.069, 0.03, 0],
      [0.666, 0.077, 0.027, 1],
      [0.868, 0.066, 0.02, 2],
    ]) {
      const seat = (t: number, r: number, d: number) => {
        const a = PI * 2 * t
        const h = kind === 2 ? 0.397 : 0.408
        const curve = (a: number) => Math.sign(a) * Math.abs(a) ** (kind === 2 ? 1 : 0.56)
        return face(
          s * (angle + width * 1.484 * curve(Math.cos(a)) * r),
          0.508 + h * r * curve(Math.sin(a)),
          d,
        )
      }
      patch(g, 'Reflector cup', kind === 0 ? inboard : reflector, 64, 15, (u, v) =>
        seat(u, v, depth + 0.04 * (1 - v * v) + 0.002 * Math.sin(PI * 32 * u) * v),
      )
      sweep(g, 'Reflector ring', f.chrome, 0.0034, (t) => seat(t, 1, depth), 74)
      if (kind !== 2) {
        const bulb = seat(0, 0, 0.037)
        oval(g, 'H4', kind === 0 ? inboard : reflector, bulb, 0.015, 0.013, 0.013, 18)
        for (let i = -8; i <= 8; i++) {
          const r = i / 9
          sweep(
            g,
            'Prismatic lens',
            reflector,
            0.001,
            (t) =>
              face(
                s * (angle + r * width * 1.42),
                0.514 + (t - 0.5) * 0.76 * (1 - r ** 4) ** 0.25,
                0.015 - 0.003 * (1 - r * r),
              ),
            12,
          )
        }
      } else {
        const loc = (t: number, r: number, d: number) => {
          const a = 2 * PI * t
          return face(s * (angle + 0.077 * r * Math.cos(a)), 0.505 + 0.327 * r * Math.sin(a), d)
        }
        patch(g, 'Projector lens', xenon, 53, 25, (u, v) => loc(u, v, 0.008 + 0.025 * v * v))
        for (const [r, d] of [
          [1, 0.021],
          [0.88, 0.017],
          [1.137, 0.018],
        ])
          sweep(g, 'Projector bezel', r === 0.88 ? shell : reflector, 0.0027, (t) => loc(t, r, d), 78)
        const halo = new T.Sprite(glow)
        halo.position.copy(face(s * angle, 0.515, -0.015))
        halo.scale.set(0.275, 0.252, 1)
        g.add(halo)
        halos.push(halo)
      }
    }
    const side = (u: number, v: number, d: number) =>
      face(s * mix(1.019, OUTER(v) - 0.022, u), 0.062 + 0.875 * v, d)
    patch(g, 'Corner flasher', reflector, 32, 15, (u, v) =>
      side(u, v, 0.046 + 0.005 * Math.cos(39 * PI * u)),
    )
    oval(g, 'Indicator bulb', amber, side(0.535, 0.506, 0.029), 0.026, 0.027, 0.018, 22)
    for (let i = 0; i <= 20; i++)
      sweep(g, 'Diffuser flutes', reflector, 0.0017, (t) => side(i / 20, t, 0.012), 14)
    for (let i = 0; i <= 5; i++)
      sweep(g, 'Optic band', reflector, 0.0016, (t) => side(t, i / 5, 0.008), 19)
    sweep(g, 'Lamp partition', shell, 0.005, (t) => side(0.004, t, 0.004))
  }
  return (on: boolean) => {
    xenon.emissive.setHex(on ? 0xcce7ff : 0x000000)
    xenon.emissiveIntensity = on ? 2.35 : 1
    inboard.emissive.setHex(on ? 0x332608 : 0)
    halos.forEach((o) => (o.visible = on))
  }
}
export function createNose(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  apron(body, f)
  grille(body, f)
  const openHood = createLid(car, f, merge)
  openHood(0)
  return { openHood, frontLights: headlights(body, f) }
}
