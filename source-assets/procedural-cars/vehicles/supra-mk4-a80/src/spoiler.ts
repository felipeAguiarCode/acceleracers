import * as T from 'three'
import { V, add, clamp, mat, mix, patch, smooth, spline, sweep, type Finish } from './geometry'
import { shell } from './bumper'

// Section of the curved undertray in the stowed position. The linkage moves it
// forwards while extending it down from the lower edge of the front valance.
const SECTION = [
  [0, 0.006, 0.166],
  [0.25, -0.003, 0.123],
  [0.36, -0.006, 0.115],
  [0.46, -0.005, 0.111],
  [0.52, 0.002, 0.107],
  [0.62, 0.021, 0.106],
  [0.87, 0.115, 0.107],
  [0.92, 0.12, 0.114],
  [0.955, 0.113, 0.132],
  [1, 0.006, 0.166],
]
export function createChinSpoiler(car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const lip = new T.Group()
  const blade = mat(0x21262a, 0.198, 0.373)
  blade.name = 'Active spoiler trim'
  const rubber = mat(0x121418, 0.056, 0.62)
  rubber.name = 'Spoiler seal'
  const wrap = (s: number, u: number, t: number) => {
    const turn = smooth(0.76, 1, u)
    const p = shell(s, u * 0.819, 0.109)
    const delta = spline(SECTION, t)
    p.x += 0.022 + delta * (1 - turn * 0.37) + turn * 0.065
    p.z -= s * (0.015 + delta * 0.298) * smooth(0.55, 1, u)
    p.y = spline(SECTION, t, 2) + 0.007 * turn
    return p
  }
  for (const s of [-1, 1]) {
    patch(lip, 'Lower air dam', blade, 94, 46, (u, v) => wrap(s, u, v), s > 0)
    patch(lip, 'Endcap', rubber, 52, 4, (u, v) =>
      wrap(s, 1, u).lerp(wrap(s, 1, 0.8).add(V(-0.055, 0.017, 0)), v),
    )
    sweep(lip, 'Rolled leading edge', f.dark, 0.0034, (t) => wrap(s, t, 0.453), 90)
    for (const u of [0.21, 0.68]) {
      const point = wrap(s, u, 0.714)
      add(
        lip,
        'Fastener',
        new T.CylinderGeometry(0.006, 0.006, 0.004, 8),
        rubber,
        point.x,
        point.y,
        point.z,
      )
    }
  }
  merge(lip)
  lip.name = 'Active_front_spoiler'
  car.add(lip)
  const cylinders: T.Mesh[] = []
  for (const s of [-1, 1]) {
    const p = wrap(s, 0.371, 0.685)
    cylinders.push(
      add(
        car,
        'Spoiler link',
        new T.CylinderGeometry(0.009, 0.009, 1, 12),
        f.dark,
        p.x + 0.021,
        0.14,
        p.z,
      ),
    )
  }
  const setSpoiler = (progress: number) => {
    const t = clamp(progress)
    lip.position.set(-0.035 * t, 0.0018 - 0.055 * t, 0)
    for (const rod of cylinders) {
      const a = 0.035 * t,
        b = 0.014 + 0.055 * t
      rod.scale.y = Math.hypot(a, b)
      rod.rotation.z = -Math.atan2(a, b)
      rod.position.y = mix(0.161, 0.1335, t)
      rod.position.x = wrap(1, 0.371, 0.685).x + 0.021 - a / 2
    }
  }
  setSpoiler(0)
  return setSpoiler
}
