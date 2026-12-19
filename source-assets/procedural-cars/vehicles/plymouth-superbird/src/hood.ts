import * as T from 'three'
import { V, PI, add, mat, oval, sweep, mix, trace, bell, patch, smooth, type Finish } from './geometry'
import { FRONT, topY, topZ } from './body'
import { windshield } from './canopy'

const COWL = -0.912
const BEAD = 0.038
const width = (x: number) => 0.676 - 0.022 * smooth(FRONT, COWL, x)
// A single centre ridge across the nose, bonnet and rear scuttle.
function surface(x: number, z: number) {
  const q = Math.abs(z) / topZ(x)
  const u = (x - FRONT) / (COWL - FRONT)
  const arch = Math.sin(u * PI)
  const rise = 0.023 + 0.019 * arch + 0.004 * smooth(FRONT, COWL, x)
  const y =
    topY(x) +
    rise * (1 - q * q) +
    0.01 * bell(z, 0, BEAD) +
    (0.008 * bell(q, 0.732, 0.083) - 0.002 * bell(q, 0.825, 0.05)) * arch
  return V(x, y, z)
}
const hood = (u: number, t: number) => {
  const x = mix(FRONT, COWL, t)
  return surface(x, u * width(x))
}
function apron(body: T.Group, f: Finish) {
  const cowl = (u: number, t: number) => {
    const p = surface(COWL, u * topZ(COWL))
    return p.lerp(windshield(u, 0), t).add(V(0, 0.002 * Math.sin(PI * t), 0))
  }
  patch(body, 'Cowl', f.paint, 106, 25, (u, v) => cowl(2 * u - 1, v))
  patch(body, 'Firewall', f.seal, 48, 9, (u, v) => V(-0.795, mix(0.298, 0.91, v), (u - 0.5) * 1.335))
  patch(body, 'Cowl undertray', f.dark, 42, 7, (u, v) =>
    hood(2 * u - 1, 1).add(V(0, -0.17 * v, 0.151 * v)),
  )
  sweep(body, 'Leading seal', f.seal, 0.0039, (u) => surface(FRONT, (2 * u - 1) * 0.816), 115)
  sweep(body, 'Bonnet gap', f.seal, 0.0026, (u) => hood(2 * u - 1, 1))
  for (const s of [-1, 1]) {
    const wing = (u: number, t: number) => {
      const x = mix(FRONT, COWL, t)
      return surface(x, s * mix(width(x), topZ(x), u))
    }
    patch(body, 'Fender crown', f.paint, 42, 101, wing, s < 0)
    sweep(body, 'Fender seam', f.dark, 0.0024, (t) => wing(0, t), 95)
    patch(body, 'Fender return', f.paint, 85, 10, (u, v) =>
      wing(0, u).add(V(0, -0.023 * smooth(0, 0.44, v) - 0.009 * v, -s * v * 0.046)),
    )
    patch(body, 'Inner fender', f.paint, 85, 6, (u, v) =>
      wing(0, u).add(V(0, -0.031 - 0.28 * v, -s * 0.046)),
    )
    for (let i = 0; i < 7; i++) {
      const p = wing(0, (i + 0.5) / 7)
      oval(body, 'Rail bolt', f.chrome, p.add(V(0, -0.026, -s * 0.029)), 0.007, 0.004, 0.007, 14)
    }
    for (let j = 0; j < 37; j++) {
      const q = s * (0.028 + 0.016 * j)
      sweep(body, 'Cowl vent', f.dark, 0.00305, (u) => cowl(q, 0.179 + u * 0.545), 8)
      sweep(body, 'Vent crease', f.paint, 0.0022, (u) => cowl(q + 0.005, 0.168 + u * 0.567), 8)
    }
    const scoop = (u: number, t: number) => {
      const x = mix(-1.776, -1.343, t) + 0.072 * u * u * (1 - t) ** 3
      const z = (0.763 + 0.083 * u + 0.006 * t) * s
      const p = surface(x, z)
      p.y += 0.002 + (0.046 - 0.003 * t) * Math.sin(1.57 * t) ** 1.44 * Math.sqrt(Math.max(0, 1 - u * u))
      return p
    }
    patch(body, 'Wing scoop', f.paint, 50, 47, (u, t) => scoop(2 * u - 1, t), s < 0)
    sweep(body, 'Scoop reveal', f.dark, 0.0014, (u) => scoop(2 * u - 1, 0))
    for (const q of [-1, 1]) sweep(body, 'Scoop lip', f.paint, 0.0025, (t) => scoop(q, t))
    patch(body, 'Scoop screen', f.seal, 49, 7, (u, v) => {
      const p = scoop(u * 2 - 1, 1)
      return p.lerp(surface(p.x, p.z), v)
    })
    sweep(body, 'Air scoop rim', f.paint, 0.0036, (t) => scoop(2 * t - 1, 1))
  }
  const p = surface(-0.966, -0.777)
  oval(body, 'Whip mounting', f.seal, p, 0.037, 0.007, 0.027, 36)
  oval(body, 'Chrome base', f.chrome, p.clone().add(V(0, 0.007, 0)), 0.03, 0.009, 0.022)
  const mast = add(
    body,
    'Radio antenna',
    new T.CylinderGeometry(0.0016, 0.0037, 0.575, 10),
    f.chrome,
    p.x + 0.014,
    p.y + 0.295,
    p.z,
  )
  mast.rotation.z = -0.046
  oval(body, 'Antenna tip', f.chrome, p.clone().add(V(0.027, 0.585, 0)), 0.004, 0.006, 0.004, 12)
  add(body, 'Radiator shelf', new T.BoxGeometry(0.224, 0.052, 1.254), f.dark, -2.246, 0.688)
  patch(body, 'Nose return', f.paint, 49, 4, (u, v) =>
    hood(2 * u - 1, 0).add(V(0.024 * v, -0.142 * v, 0)),
  )
  for (const s of [-1, 1]) {
    add(body, 'Wheel shield', new T.BoxGeometry(0.201, 0.32, 0.076), f.seal, -2.237, 0.514, 0.577 * s)
  }
}
function pin(panel: T.Group, f: Finish, s: number) {
  const p = surface(-2.107, s * 0.574)
  const normal = V(-0.157, 0.988, 0.034 * s).normalize()
  const mount = new T.Group()
  panel.add(mount)
  mount.position.copy(p)
  mount.quaternion.setFromUnitVectors(V(0, 1, 0), normal)
  const disk = (m: T.Material, r: number, depth: number, y: number) =>
    add(mount, 'Hood pin', new T.CylinderGeometry(r, r, depth, 41), m, 0, y)
  disk(f.seal, 0.041, 0.003, 0.0015)
  disk(f.chrome, 0.039, 0.004, 0.004)
  disk(f.dark, 0.012, 0.003, 0.0075)
  disk(f.chrome, 0.0068, 0.019, 0.013)
  for (let j = 0; j < 4; j++)
    oval(
      mount,
      'Pin fastener',
      f.dark,
      V(0.031 * Math.cos((j * PI) / 2), 0.006, 0.031 * Math.sin((j * PI) / 2)),
      0.003,
      0.0019,
      0.003,
      10,
    )
  trace(mount, 'Hairpin', f.chrome, 0.0019, [
    V(0.041, 0.012, 0.002),
    V(-0.022, 0.012, 0.001),
    V(-0.036, 0.013, 0.009),
    V(-0.026, 0.013, 0.016),
    V(0.001, 0.012, 0.009),
    V(0.03, 0.012, 0.012),
  ])
  sweep(panel, 'Pin cable', f.chrome, 0.0016, (t) => {
    const x = mix(-2.139, FRONT, t),
      z = s * (0.58 - 0.143 * Math.sin(1.06 * PI * t))
    return surface(x, z).add(V(0, 0.004 + 0.004 * (1 - t), 0))
  })
}
export function createHood(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  apron(body, f)
  const pivot = new T.Group(),
    lid = new T.Group()
  pivot.name = 'Bonnet'
  lid.name = 'Hood panel'
  pivot.position.set(-0.919, 0.936, 0)
  lid.position.copy(pivot.position).negate()
  car.add(pivot)
  pivot.add(lid)
  patch(lid, 'Hood', f.paint, 136, 63, (u, v) => hood(2 * u - 1, v))
  patch(lid, 'Pressed liner', f.paint, 114, 48, (u, v) => hood(2 * u - 1, v).add(V(0, -0.012, 0)), true)
  const arms: T.Mesh[] = []
  const armsMaterial = mat(0x363439, 0.58, 0.452)
  armsMaterial.name = 'Hinge steel'
  for (const s of [-1, 1]) {
    patch(lid, 'Folded flange', f.paint, 49, 3, (u, v) => hood(s, u).add(V(0, -0.012 * v, 0)))
    pin(lid, f, s)
    sweep(lid, 'Underhood braces', f.paint, 0.017, (t) =>
      hood(s * (0.832 - 0.745 * t), 0.079 + 0.772 * t).add(V(0, -0.025, 0)),
    )
    sweep(lid, 'Peripheral frame', f.paint, 0.021, (t) =>
      hood(s * 0.936, 0.061 + 0.895 * t).add(V(0, -0.027, 0)),
    )
    const p = hood(s * 0.867, 0.879).add(V(0, -0.032, 0))
    add(lid, 'Hinge base', new T.BoxGeometry(0.201, 0.036, 0.031), armsMaterial, p.x, p.y, p.z)
    for (const t of [0.831, 0.926])
      oval(lid, 'Hinge pin', f.chrome, hood(s * 0.867, t).add(V(0, -0.052, 0)), 0.009, 0.005, 0.009, 16)
    for (const v of [0.835, 0.919]) {
      const arm = add(
        car,
        (s > 0 ? 'Hinge_L' : 'Hinge_R') + (v < 0.9 ? '_front' : '_rear'),
        new T.BoxGeometry(0.024, 1, 0.01),
        armsMaterial,
      )
      arms.push(arm)
    }
  }
  for (const j of [0, 1]) {
    patch(lid, 'Hood hem', f.paint, 99, 3, (u, v) => hood(2 * u - 1, j).add(V(0, -0.012 * v, 0)))
    sweep(lid, 'Inner perimeter', f.paint, 0.018, (t) =>
      hood(0.935 * (t * 2 - 1), j ? 0.95 : 0.053).add(V(0, -0.022, 0)),
    )
  }
  trace(lid, 'Latch', f.chrome, 0.006, [
    V(-2.289, 0.828, -0.024),
    V(-2.289, 0.78, -0.024),
    V(-2.289, 0.78, 0.024),
    V(-2.289, 0.828, 0.024),
  ])
  merge(lid)
  const openHood = (t: number) => {
    pivot.rotation.z = -1.107 * t
    arms.forEach((arm, i) => {
      const s = i < 2 ? -1 : 1
      const foot = V(i % 2 === 0 ? -1.087 : -0.955, 0.746, 0.57 * s)
      const tip = hood(s * 0.867, i % 2 === 0 ? 0.835 : 0.919)
        .add(V(0, -0.036, 0))
        .sub(pivot.position)
        .applyAxisAngle(V(0, 0, 1), pivot.rotation.z)
        .add(pivot.position)
      arm.position.copy(foot).lerp(tip, 0.5)
      const d = tip.sub(foot)
      arm.scale.y = d.length()
      arm.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize())
    })
  }
  openHood(0)
  return openHood
}
