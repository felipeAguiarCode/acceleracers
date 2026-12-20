import * as T from 'three'
import { sideGlass, roof } from './canopy'
import { V, patch, add, tex, oval, mat, trace, type Finish } from './geometry'

export function setupRallyKit(car: T.Group, f: Finish) {
  const group = new T.Group()
  car.add(group)
  group.name = 'Rally equipment'
  const parts: T.Object3D[] = [group]
  const rubber = mat(0x0d1021, 0.07, 0.64)
  rubber.name = 'Rally • mudflaps'
  const badges = tex(768, 320, (c) => {
    c.fillStyle = '#ffab05'
    c.font = 'italic 900 270px Arial'
    c.fillText('5', 6, 260)
    c.fillStyle = '#fff'
    c.font = 'italic 800 60px Arial'
    c.fillText('SUBARU', 216, 150)
    c.font = '700 44px Arial'
    c.fillText('WORLD RALLY TEAM', 216, 210)
    c.fillRect(214, 90, 480, 6)
  })
  const label = new T.MeshBasicMaterial({ map: badges, alphaTest: 0.47, side: T.DoubleSide })
  label.name = 'Rally • window number'
  for (const side of [-1, 1]) {
    const suffix = side > 0 ? 'L' : 'R'
    const slide = car.getObjectByName('RearGlass_' + suffix)!
    const number = patch(
      slide,
      'Competition number',
      label,
      24,
      14,
      (u, v) => {
        const p = sideGlass(0.243 + 0.414 * (side === 1 ? u : 1 - u), 0.239 + 0.349 * v, side, true)
        p.z += side * 0.0029
        return p
      },
      false,
    )
    parts.push(number)
    for (const x of [-1.27, 1.27]) {
      const xc = x + 0.355
      patch(group, 'Flexible splash guard', rubber, 18, 16, (u, v) => {
        const t = u * 2 - 1
        return V(
          xc + 0.031 * (1 - v) ** 2 - 0.006 * t * t,
          0.052 + 0.331 * v + 0.007 * t ** 6,
          side * (0.751 + 0.137 * t),
        )
      })
      add(
        group,
        'Flap bracket',
        new T.BoxGeometry(0.01, 0.023, 0.207),
        f.dark,
        xc + 0.011,
        0.163,
        0.752 * side,
      )
      for (const z of [0.665, 0.832]) {
        oval(group, 'Flap stud', f.chrome, V(xc + 0.019, 0.163, z * side), 0.004, 0.005, 0.005, 12)
      }
    }
  }
  for (const [x, z, h] of [
    [0.797, 0.092, 0.279],
    [0.805, -0.115, 0.17],
  ]) {
    const b = roof(x, z)
    oval(group, 'Antenna socket', rubber, b, 0.032, 0.02, 0.019, 20)
    trace(
      group,
      'Antenna',
      f.dark,
      0.0029,
      [b, b.clone().add(V(0.03, 0.49 * h, 0)), b.clone().add(V(0.084, h, 0))],
      5,
    )
  }
  return (visible: boolean) => parts.forEach((o) => (o.visible = visible))
}
