import * as T from 'three'
import { V, mix, patch, PI, type Finish } from './geometry'
import { topY } from './body'

// The original R32 blade curls into the broad outer piers. Loft around
// the trailing and leading edges so it remains seamless when the boot rises.
export function createWing(lid: T.Group, f: Finish) {
  const wing = new T.Group()
  wing.name = 'BNR32 • one-piece spoiler'
  lid.add(wing)
  const powder = (a: number, n: number) => Math.sign(a) * Math.abs(a) ** n
  // half-span, centre height, fore/aft limits, thickness radii, tilt in the end bend
  const stations = [
    [0, 1.119, 1.938, 2.189, 0.031, 0],
    [0.28, 1.117, 1.94, 2.187, 0.031, 0],
    [0.5, 1.112, 1.943, 2.179, 0.031, 0],
    [0.56, 1.11, 1.944, 2.176, 0.031, 0.044],
    [0.594, 1.108, 1.942, 2.174, 0.031, 0.136],
    [0.614, 1.104, 1.938, 2.171, 0.031, 0.32],
    [0.629, 1.096, 1.929, 2.168, 0.032, 0.62],
    [0.638, 1.084, 1.913, 2.164, 0.033, 0.94],
    [0.645, 1.07, 1.895, 2.16, 0.033, 1.13],
    [0.653, 1.05, 1.87, 2.155, 0.034, 1.204],
    [0.661, 1.025, 1.844, 2.147, 0.035, 1.29],
    [0.667, 1.002, 1.822, 2.138, 0.035, 1.342],
    [0.671, 0.986, 1.812, 2.127, 0.036, 1.405],
    [0.675, 0.974, 1.802, 2.119, 0.039, 1.451],
    [0.676, 0.963, 1.796, 2.114, 0.041, PI / 2],
  ]
  const cuts = 64
  const joinNormals = (o: T.Mesh) => {
    const a = o.geometry.getAttribute('normal')
    for (let i = 0; i < a.count; i += cuts + 1) {
      const v = V(0, 0, 0)
        .fromBufferAttribute(a, i)
        .add(V(0, 0, 0).fromBufferAttribute(a, i + cuts))
        .normalize()
      for (const k of [i, i + cuts]) a.setXYZ(k, v.x, v.y, v.z)
    }
  }
  for (const s of [-1, 1]) {
    const section = (u: number, i: number) => {
      const [z, y, a, b, h, theta] = stations[i]
      const t = u * 2 * PI
      const power = 0.9 - (0.44 * theta) / (PI / 2)
      const q = 0.5 + 0.5 * powder(Math.cos(t), power)
      const x = mix(a, b, q)
      const r = h * powder(Math.sin(t), 0.78 - (0.33 * theta) / (PI / 2)) * (1.18 - 0.36 * q)
      const lateral = z + r * Math.sin(theta)
      const deck = topY(x) + 0.009 * (1 - (lateral / 0.75) ** 2)
      const height = y + r * Math.cos(theta) + 0.009 * (q - 0.5) * Math.cos(theta)
      return V(
        x,
        i === stations.length - 1
          ? deck + 0.002
          : i === stations.length - 2
            ? deck + 0.012
            : height,
        s * lateral,
      )
    }
    joinNormals(
      patch(
        wing,
        'Rear wing',
        f.paint,
        cuts,
        stations.length - 1,
        (u, v) => section(u, Math.round(v * (stations.length - 1))),
        s < 0,
      ),
    )
    patch(wing, 'Wing seal', f.seal, cuts, 1, (u, v) =>
      section(u, stations.length - 1).add(V(0, -0.006 * v, 0)),
    )
    const foot = (u: number, v: number) => {
      const t = u * 2 * PI
      const x = 2.045 + 0.092 * powder(Math.cos(t), 0.65) + 0.015 * v
      const z = 0.586 - 0.006 * v + 0.016 * powder(Math.sin(t), 0.65)
      return V(x, mix(topY(x) + 0.009 * (1 - (z / 0.75) ** 2) - 0.003, 1.099, v), s * z)
    }
    joinNormals(patch(wing, 'Wing foot', f.paint, cuts, 4, foot, s > 0))
    patch(wing, 'Wing foot gasket', f.seal, cuts, 1, (u, v) =>
      foot(u, 0.032 + 0.041 * v).add(V(0, 0, 0.0009 * s)),
    )
  }
}
