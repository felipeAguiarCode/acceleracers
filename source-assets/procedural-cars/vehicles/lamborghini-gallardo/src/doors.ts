import * as T from 'three'
import { V, mix, sweep, mat, add, trace, patch, PI, type Finish } from './geometry'
import { shoulder, crease, doorSide, shoulderX, skin } from './shape'
function mirror(door: T.Group, f: Finish, s: number) {
  const arm = [V(-0.788, 0.716, 0.851 * s), V(-0.698, 0.766, 0.96 * s), V(-0.673, 0.826, 1.026 * s)]
  trace(door, 'Stalk', f.dark, 0.029, arm, 7)
  trace(
    door,
    'Mirror bridge',
    f.paint,
    0.025,
    arm.map((p) => p.clone().add(V(0.012, -0.006, 0.008 * s))),
    7,
  )
  const glass = mat(0xaac0d3, 0.83, 0.124)
  const contour = [
    [-0.096, 0.036],
    [-0.049, 0.066],
    [0.086, 0.064],
    [0.108, 0.041],
    [0.101, -0.047],
    [-0.077, -0.047],
    [-0.096, 0.036],
  ]
  const c = V(-0.595, 0.85, 1.036 * s)
  const frame = (u: number, v: number) => {
    const i = Math.min(5, Math.floor(6 * u)),
      frac = u * 6 - i
    const a = contour[i],
      b = contour[i + 1]
    const dy = mix(a[1], b[1], frac),
      dz = mix(a[0], b[0], frac)
    return c
      .clone()
      .add(
        V(
          -0.127 * (1 - v) - 0.24 * dz * v,
          dy * (1 - (1 - v) ** 3) + 0.013 * (1 - v),
          s * dz * (1 - (1 - v) ** 4),
        ),
      )
  }
  patch(door, 'Dihedral mirror', f.paint, 42, 16, frame)
  sweep(door, 'Mirror rim', f.seal, 0.006, (t) => frame(t, 1), 60)
  patch(door, 'Mirror glass', glass, 42, 4, (u, v) => frame(u, 1).lerp(c, v))
  patch(door, 'Integrated indicator', f.chrome, 8, 3, (u, v) =>
    frame((2 + 0.6 + 0.21 * v) / 6, 0.363 + u * 0.59).add(V(-0.003, 0, 0.003 * s)),
  )
}
export function buildDoor(door: T.Group, f: Finish, s: number) {
  const bottom = (u: number, v: number) => doorSide(mix(crease(0, v), crease(1, v), u), v, s)
  const top = (u: number, v: number) => shoulder(mix(shoulderX(0, v), shoulderX(1, v), u), s, v)
  patch(door, 'Door', f.paint, 64, 52, bottom, s < 0)
  patch(door, 'Shoulder line', f.paint, 53, 14, top, s > 0)
  const inner = (u: number, v: number) =>
    V(
      mix(-0.827, mix(0.162, 0.351, v), u),
      mix(bottom(u, 0).y + 0.016, top(u, 0).y - 0.021, v),
      s * (0.749 + 0.008 * Math.cos(PI * v)),
    )
  patch(door, 'Door card', f.dark, 35, 16, inner)
  for (const k of [0, 1]) {
    const side = (t: number) => (t < 0.8 ? bottom(k, t / 0.8) : top(k, (1 - t) / 0.2))
    const edge = (t: number) => (k ? top(t, 0) : bottom(t, 0))
    sweep(door, 'Shut line', f.seal, 0.0027, side, 65)
    sweep(door, 'Shut line', f.seal, 0.0028, edge, 57)
    patch(door, 'Return', f.paint, 60, 6, (u, v) => side(u).lerp(inner(k, u), v))
    patch(door, 'Sash', k ? f.dark : f.paint, 43, 6, (u, v) => edge(u).lerp(inner(u, k), v))
  }
  const inset = mat(0x22252b, 0.06, 0.83)
  patch(door, 'Alcantara', inset, 24, 8, (u, v) =>
    inner(mix(0.06, 0.928, u), mix(0.205 + 0.087 * u, 0.765 + 0.134 * u, v)).add(
      V(0, 0, -0.008 * s),
    ),
  )
  const line = [
    V(-0.735, 0.449, 0.71 * s),
    V(-0.452, 0.412, 0.699 * s),
    V(-0.19, 0.447, 0.703 * s),
    V(0.197, 0.531, 0.727 * s),
  ]
  trace(door, 'Elbow support', f.dark, 0.038, line)
  trace(
    door,
    'Piping',
    f.paint,
    0.004,
    line.map((p) => p.clone().add(V(0, 0.021, -0.028 * s))),
  )
  const recess = add(
    door,
    'Handle pocket',
    new T.BoxGeometry(0.224, 0.072, 0.022),
    inset,
    -0.465,
    0.596,
    0.737 * s,
  )
  recess.rotation.z = 0.13
  trace(door, 'Latch', f.chrome, 0.009, [
    V(-0.553, 0.581, 0.729 * s),
    V(-0.463, 0.584, 0.715 * s),
    V(-0.381, 0.612, 0.728 * s),
  ])
  const speaker = add(
    door,
    'Door speaker',
    new T.CylinderGeometry(0.084, 0.084, 0.018, 36),
    f.seal,
    -0.659,
    0.331,
    0.737 * s,
  )
  speaker.rotation.x = PI / 2
  add(door, 'Grille', new T.TorusGeometry(0.078, 0.003, 6, 32), f.chrome, -0.659, 0.331, 0.726 * s)
  const grip = (u: number, v: number, mm: number) =>
    skin(0.096 + 0.216 * u + 0.002 * v, 0.674 + 0.017 * u + 0.033 * v, s, mm)
  patch(door, 'Handle recess', f.seal, 18, 6, (u, v) => grip(u, v, 0.0025))
  patch(door, 'Flush handle', f.paint, 20, 8, (u, v) =>
    grip(mix(0.034, 0.98, u), mix(0.093, 0.928, v), 0.005 + 0.003 * Math.sin(PI * v)),
  )
  mirror(door, f, s)
}
