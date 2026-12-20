import * as T from 'three'
import { V, add, bell, mat, mix, patch, PI, smooth, sweep, trace, type Finish } from './geometry'
import { topY, topZ } from './body'
import { createNose } from './front'
import { createEngine } from './engine'
import type { Style } from './car'

// A single continuous skin, from the brows above the two lamps to the scuttle.
// The vents are apertures in the mesh, with their own return flanges and vanes.
const START = 25 / 96
const END = 56 / 96
const INSIDE = 23 / 64
const OUTSIDE = 49 / 64

function surface(u: number, v: number, offset = 0) {
  const t = Math.abs(v),
    t2 = t * t
  // The four radiused corners of each aperture use the same displacement
  // on the panel, the return walls and the independent louvres.
  const corner = Math.max(0, 1 - Math.min(Math.abs(t - INSIDE), Math.abs(t - OUTSIDE)) / 0.066)
  u += 0.022 * corner ** 3 * (bell(u, START, 0.062) - bell(u, END, 0.062))
  const a = u * (1 - u)
  const roll = 0.0093 * smooth(0, 1 / 96, u) * smooth(0.041, 1 / 96, u) * smooth(0.506, 0.453, t)
  const x = mix(-2.168 + 0.278 * t2 * t, -0.796 + 0.075 * t2, u - roll)
  const z = v * (mix(0.764, 0.772, u) - 0.142 * a)
  const curve = mix(0.736, 0.892, u) + 0.184 * a
  const ridge = 0.34 + 0.126 * u
  const sweep =
    0.021 *
    smooth(0.025, 0.22, u) *
    smooth(0.974, 0.68, u) *
    (1 - smooth(ridge - 0.075, ridge + 0.035, t))
  const crease = 0.0032 * bell(t, ridge + 0.042, 0.024) - 0.003 * bell(t, ridge + 0.075, 0.033)
  const dome = 0.011 * bell(u, 0.49, 0.245) * (1 - smooth(0.22, 0.38, t))
  const edgeY = topY(mix(-1.89, -0.721, u))
  const edgePull = (edgeY - curve + 0.026) * t2 * t2 * t2
  const y = curve - 0.026 * t2 + edgePull + sweep + 4 * a * (crease + dome) + offset
  return V(x, y, z)
}
function outerPanel(hood: T.Group, f: Finish) {
  const panel = patch(hood, 'Hood skin', f.paint, 96, 128, (u, v) => surface(u, 2 * v - 1), true)
  const indices: number[] = []
  const index = panel.geometry.index!
  for (let row = 0; row < 128; row++)
    for (let col = 0; col < 96; col++) {
      const side = Math.abs(row + 0.5 - 64) / 64
      if (side > INSIDE && side < OUTSIDE && col >= START * 96 && col < END * 96) continue
      const i = 6 * (row * 96 + col)
      for (let k = 0; k < 6; k++) indices.push(index.getX(i + k))
    }
  panel.geometry.setIndex(indices)
  return panel
}

export function createHood(body: T.Group, car: T.Group, f: Finish) {
  const pivot = new T.Group(),
    hood = new T.Group()
  pivot.name = 'Hood'
  pivot.position.set(-0.762, 0.853, 0)
  hood.name = 'Bonnet assembly'
  hood.position.copy(pivot.position).negate()
  pivot.add(hood)
  car.add(pivot)
  const carbon = mat(0x1b1f24, 0.37, 0.344),
    vane = mat(0x23272d, 0.09, 0.61),
    latch = mat(0x9d9d9d, 0.67, 0.26)
  carbon.name = 'Carbon hood liner'
  vane.envMapIntensity = 0.38
  vane.name = 'Heat extractor blades'
  latch.name = 'Brushed fasteners'
  const setEngineStyle = createEngine(body, f)
  outerPanel(hood, f)
  createNose(hood, f)
  // Back the stamped carbon shell without closing the openings.
  const liner = outerPanel(hood, f)
  liner.name = 'Bonnet inner shell'
  liner.material = carbon
  liner.position.y = -0.0105
  for (const rim of [0, 1]) {
    patch(
      hood,
      'Hood edge',
      f.paint,
      104,
      2,
      (t, h) => surface(rim, 2 * t - 1, -0.011 * h),
      rim === 1,
    )
    sweep(
      hood,
      'Bonnet return',
      carbon,
      0.008,
      (t) => surface(rim ? 0.977 : 0.041, 1.94 * t - 0.97, -0.0125),
      52,
    )
  }

  sweep(body, 'Scuttle seal', f.seal, 0.006, (t) => surface(1, 2 * t - 1, -0.004), 82)
  const locks = new T.Group()
  locks.name = 'Quarter-turn bonnet locks'
  locks.userData.dynamic = true
  hood.add(locks)
  for (const s of [-1, 1]) {
    // Centre and kidneys share one surface. Only the headlight brows carry a seal.
    sweep(hood, 'Panel gap', f.seal, 0.00235, (t) => surface(0, s * mix(0.504, 1, t), -0.0007), 40)
    const toWing = (t: number, h: number) => {
      const a = surface(t, s)
      const z = s * topZ(a.x)
      return V(a.x, a.y + 0.004 * h * (1 - h) * Math.sin(t * PI), mix(a.z, z, h))
    }
    patch(body, 'Front fender crown', f.paint, 85, 9, toWing, s === 1)
    patch(hood, 'Hood edge', f.paint, 70, 2, (t, h) => surface(t, s, -0.011 * h), s < 0)
    sweep(body, 'Bonnet shutline', f.seal, 0.00266, (t) => surface(t, s, -0.001), 90)
    sweep(hood, 'Side reinforcement', carbon, 0.011, (t) => surface(t, 0.946 * s, -0.014), 60)
    sweep(
      hood,
      'Compression rib',
      carbon,
      0.012,
      (t) => surface(0.06 + 0.895 * t, s * (0.277 + 0.02 * Math.sin(t * PI)), -0.013),
      44,
    )
    sweep(
      hood,
      'Diagonal rib',
      carbon,
      0.012,
      (t) => surface(0.636 + 0.315 * t, s * (0.903 - 0.604 * t), -0.013),
      28,
    )
    sweep(
      hood,
      'Front rib',
      carbon,
      0.012,
      (t) => surface(0.069 + 0.146 * t, s * (0.28 + 0.65 * t), -0.013),
      28,
    )
    patch(body, 'Apron return', carbon, 48, 4, (u, h) => {
      const p = surface(u, s, -0.002 - 0.067 * h)
      p.z -= s * 0.104 * h
      return p
    })
    const vent = (a: number, b: number, offset = 0) =>
      surface(mix(START, END, a), s * mix(INSIDE, OUTSIDE, b), offset)
    for (const edge of [0, 1]) {
      patch(hood, 'Vent wall', carbon, 24, 2, (t, w) => vent(t, edge, -0.039 * w))
      patch(hood, 'Vent wall', carbon, 20, 2, (t, w) => vent(edge, t, -0.039 * w))
      sweep(hood, 'Vent lip', carbon, 0.0026, (t) => vent(t, edge, -0.001), 25)
      sweep(hood, 'Vent lip', carbon, 0.0026, (t) => vent(edge, t, -0.001), 20)
    }
    for (let i = 0; i < 7; i++) {
      const blade = (u: number, v: number, h: number) =>
        vent((i + 0.94 * u) / 7, v, -0.035 * (1 - u) ** 1.72 + 0.005 * u + h)
      patch(hood, 'Heat extractor', vane, 6, 15, (u, v) => blade(u, v, 0), s > 0)
      sweep(hood, 'Louvre hem', f.seal, 0.0019, (t) => blade(1, t, 0), 19)
      patch(hood, 'Heat extractor return', carbon, 1, 15, (u, v) => blade(1, v, -0.0035 * u))
    }
    patch(hood, 'Louvre spine', vane, 24, 2, (u, v) => vent(u, 0.534 + 0.022 * v, 0.0066), s > 0)
    patch(hood, 'Louvre stiffener', carbon, 24, 2, (u, v) => vent(u, 0.541, 0.006 - 0.043 * v))
    // Captive race fastener and wire ring.
    const p = surface(0.096, 0.485 * s, 0.003)
    const fixing = new T.Group()
    fixing.position.copy(p)
    fixing.rotation.z = 0.205
    fixing.rotation.x = 0.056 * s
    locks.add(fixing)
    add(fixing, 'Washer', new T.CylinderGeometry(0.017, 0.019, 0.003, 24), latch)
    add(fixing, 'Latch', new T.CylinderGeometry(0.006, 0.006, 0.009, 12), f.dark, 0, 0.004)
    add(
      fixing,
      'Ring',
      new T.TorusGeometry(0.01, 0.00145, 5, 20),
      f.chrome,
      0.009,
      0.008,
    ).rotation.x = PI / 2
    trace(
      hood,
      'Latch loop',
      latch,
      0.004,
      [
        surface(0.058, s * 0.352, -0.012),
        surface(0.058, s * 0.352, -0.042),
        surface(0.058, s * 0.402, -0.042),
        surface(0.058, s * 0.402, -0.012),
      ],
      7,
      false,
      13,
    )
    // The upper and lower tabs sit on opposite sides of the hinge axis.
    trace(
      hood,
      'Hinge bracket',
      latch,
      0.009,
      [
        surface(0.879, s * 0.858, -0.014),
        surface(0.956, s * 0.858, -0.035),
        V(-0.762, 0.853, 0.641 * s),
      ],
      8,
      false,
      10,
    )
    trace(
      body,
      'Hinge base',
      latch,
      0.009,
      [V(-0.762, 0.853, 0.641 * s), V(-0.813, 0.808, 0.641 * s), V(-0.927, 0.77, 0.641 * s)],
      8,
      false,
      10,
    )
  }
  // Road car's shallow fresh-air grille above the plenum.
  const duct = new T.Group()
  duct.name = 'Cabin ventilation'
  duct.userData.dynamic = true
  hood.add(duct)
  const slot = (u: number, v: number, h = 0) =>
    surface(0.886 + u * 0.064, (2 * v - 1) * (0.315 + 0.014 * Math.sin(u * PI)), 0.0022 + h)
  patch(duct, 'Fresh-air recess', f.seal, 8, 42, slot, true)
  for (let i = 1; i < 38; i++)
    sweep(duct, 'Intake fin', carbon, 0.0021, (t) => slot(t, i / 38, 0.0009), 5)
  return {
    openHood(t: number) {
      pivot.rotation.z = -1.108 * t
    },
    setStyle(style: Style) {
      locks.visible = style !== 'plain'
      duct.visible = style === 'plain'
      vane.color.setHex(style === 'plain' ? 0x363a40 : 0x12151a)
      setEngineStyle(style)
    },
  }
}
