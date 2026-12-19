import * as T from 'three'
import { add, mat, oval, sweep, mix, trace, patch, V, type Finish } from './geometry'
import { hood as surface, hoodWidth, fender } from './shape'
const bon = (u: number, t: number) => {
  const x = mix(-1.927, -0.66, t)
  return surface(x, u * hoodWidth(x))
}
function apron(body: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    patch(body, 'Fender shoulder', f.paint, 38, 112, (u, v) => fender(mix(-1.63, -0.66, v), u, s), s < 0)
    sweep(body, 'Hood gap', f.seal, 0.0023, (t) => bon(s, t), 110)
    patch(body, 'Inner return', f.paint, 104, 6, (u, v) =>
      bon(s, u).add(V(0, -v * 0.039, -s * 0.004 * v)),
    )
  }
  for (const t of [0, 1]) sweep(body, 'Hood seal', f.seal, 0.0024, (u) => bon(u * 2 - 1, t), 105)
}
export function createHood(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  apron(body, f)
  const pivot = new T.Group(),
    lid = new T.Group()
  pivot.name = 'Bonnet'
  lid.name = 'Hood panel'
  pivot.position.set(-0.66, 0.9, 0)
  lid.position.copy(pivot.position).negate()
  car.add(pivot)
  pivot.add(lid)
  patch(lid, 'Hood', f.paint, 136, 63, (u, v) => bon(2 * u - 1, v))
  patch(lid, 'Pressed liner', f.paint, 114, 48, (u, v) => bon(2 * u - 1, v).add(V(0, -0.012, 0)), true)
  const felt = mat(0x16171a, 0.035, 0.95)
  felt.name = 'Hood insulation'
  patch(
    lid,
    'Hood pad',
    felt,
    62,
    39,
    (u, t) => bon((u * 2 - 1) * 0.883, 0.1 + 0.799 * t).add(V(0, -0.016, 0)),
    true,
  )
  const arms: T.Mesh[] = []
  const armsMaterial = mat(0x363439, 0.58, 0.452)
  armsMaterial.name = 'Hinge steel'
  for (const s of [-1, 1]) {
    patch(lid, 'Folded flange', f.paint, 49, 3, (u, v) => bon(s, u).add(V(0, -0.012 * v, 0)))

    sweep(lid, 'Underhood braces', f.paint, 0.017, (t) =>
      bon(s * (0.832 - 0.745 * t), 0.079 + 0.772 * t).add(V(0, -0.025, 0)),
    )
    sweep(lid, 'Peripheral frame', f.paint, 0.021, (t) =>
      bon(s * 0.936, 0.061 + 0.895 * t).add(V(0, -0.027, 0)),
    )
    const p = bon(s * 0.867, 0.879).add(V(0, -0.032, 0))
    add(lid, 'Hinge base', new T.BoxGeometry(0.201, 0.036, 0.031), armsMaterial, p.x, p.y, p.z)
    for (const t of [0.831, 0.926])
      oval(lid, 'Hinge pin', f.chrome, bon(s * 0.867, t).add(V(0, -0.052, 0)), 0.009, 0.005, 0.009, 16)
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
    patch(lid, 'Hood hem', f.paint, 99, 3, (u, v) => bon(2 * u - 1, j).add(V(0, -0.012 * v, 0)))
    sweep(lid, 'Inner perimeter', f.paint, 0.018, (t) =>
      bon(0.935 * (t * 2 - 1), j ? 0.95 : 0.053).add(V(0, -0.022, 0)),
    )
  }
  trace(lid, 'Latch', f.chrome, 0.006, [
    V(-1.868, 0.67, -0.024),
    V(-1.868, 0.626, -0.024),
    V(-1.868, 0.626, 0.024),
    V(-1.868, 0.67, 0.024),
  ])
  merge(lid)
  const openHood = (t: number) => {
    pivot.rotation.z = -1.205 * t
    arms.forEach((arm, i) => {
      const s = i < 2 ? -1 : 1
      const foot = V(i % 2 === 0 ? -0.862 : -0.708, 0.76, 0.57 * s)
      const tip = bon(s * 0.867, i % 2 === 0 ? 0.835 : 0.919)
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
