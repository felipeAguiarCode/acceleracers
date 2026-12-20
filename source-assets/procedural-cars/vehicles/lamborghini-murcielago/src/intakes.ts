import * as T from 'three'
import { V, add, patch, mix, mat, sweep, type Finish } from './geometry'
import { shoulder, hatch, belt, TOP, END } from './shape'

// Each radiator scoop swings up around the rear transverse hinge.
// The dark side walls tuck into the body when the painted panel is flat.
export function createIntakes(car: T.Group, f: Finish) {
  const mesh = mat(0x11141a, 0.3, 0.48)
  mesh.name = 'VACS • Inner ducts'
  const sides = [1, -1].map((s) => {
    const hinge = new T.Group()
    hinge.name = s > 0 ? 'AirIntake_L' : 'AirIntake_R'
    hinge.position.set(1.547, 0.9, s * 0.758)
    car.add(hinge)
    const panel = new T.Group()
    panel.position.copy(hinge.position).negate()
    panel.name = 'VACS collection shroud'
    hinge.add(panel)
    const surface = (u: number, v: number) => {
      const x = mix(0.819 + 0.105 * v, 1.547 - 0.044 * v, u)
      const h = hatch(s, (x - TOP) / (END - TOP))
      const p =
        v < 0.59
          ? h.lerp(belt(x, s), 0.128 + (0.872 * v) / 0.59)
          : shoulder(x, s, ((v - 0.59) / 0.41) * 0.732)
      p.y += 0.009 + 0.013 * (1 - u) + 0.008 * Math.sin(v * Math.PI)
      return p
    }
    patch(panel, 'VACS lid', f.paint, 39, 36, surface, s > 0)
    patch(panel, 'VACS liner', mesh, 31, 25, (u, v) => surface(u, v).add(V(0, -0.014, 0)))
    for (const k of [0, 1]) {
      patch(panel, 'Duct side return', mesh, 38, 4, (u, v) =>
        surface(u, k).add(V(0, -0.014 - v * (0.193 * (1 - u) + 0.009), 0)),
      )
      patch(panel, 'VACS fold', f.paint, 38, 3, (u, v) => surface(u, k).add(V(0, -0.014 * v, 0)))
      patch(panel, 'VACS lip', f.paint, 31, 3, (u, v) => surface(k, u).add(V(0, -0.014 * v, 0)))
      sweep(panel, 'Edge moulding', f.dark, 0.0025, (t) => surface(t, k).add(V(0, -0.013, 0)))
    }
    patch(panel, 'VACS grille', f.seal, 32, 6, (u, v) =>
      surface(0.104, u).add(V(0.046 * v, -0.01 - 0.186 * v, 0)),
    )
    for (let j = 0; j < 25; j++)
      sweep(
        panel,
        'Louvre',
        mesh,
        0.0033,
        (v) => surface(0.084, (j + 0.5) / 25).add(V(v * 0.046, -0.013 - 0.183 * v, 0)),
        5,
      )
    for (let j = 1; j < 4; j++)
      sweep(
        panel,
        'Vane',
        mesh,
        0.0033,
        (u) => surface(0.075, u).add(V(0.011 * j, -0.045 * j, 0)),
        25,
      )
    add(
      panel,
      'Servo pivot',
      new T.BoxGeometry(0.05, 0.024, 0.074),
      f.dark,
      1.496,
      0.876,
      0.697 * s,
    )
    return hinge
  })
  return (progress: number) => {
    for (const hinge of sides) hinge.rotation.z = -0.255 * progress
  }
}
