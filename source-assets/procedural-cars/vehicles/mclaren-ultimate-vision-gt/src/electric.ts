import * as T from 'three'
import { add, Finish, mat, V, PI, sweep, trace } from './geometry'
import { group, facets, label } from './surfaces'

export function createMotors(body: T.Group, f: Finish) {
  const g = group(body, 'Twin electric drive')
  const machined = mat(0xaab3bd, 0.87, 0.268),
    boot = mat(0x292c34, 0.6, 0.351),
    wire = mat(0xfe630d, 0.334, 0.32)
  machined.name = 'Dual front drive'
  wire.name = 'HV • bus'
  const serial = label('Inverter • lettering', 512, 128, (c) => {
    c.fillStyle = '#eeeeee'
    c.font = 'italic 800 88px Arial'
    c.textAlign = 'center'
    c.fillText('McLaren', 256, 99)
  })
  const cyl = (z: number, h: number, r: number, m: T.Material, x = -1.852, y = 0.297) => {
    const part = add(g, 'Electric drive', new T.CylinderGeometry(r, r, h, 40), m, x, y, z)
    part.rotation.x = PI / 2
  }
  const box = (x: number, y: number, z: number, w: number, h: number, l: number, m: T.Material) =>
    add(g, 'DC link', new T.BoxGeometry(w, h, l), m, x, y, z)
  box(-1.865, 0.181, 0, 0.481, 0.109, 0.849, f.seal)
  box(-2.053, 0.311, 0, 0.034, 0.235, 0.846, f.carbon)
  box(-1.846, 0.33, 0, 0.338, 0.183, 0.155, boot)
  const p = add(g, 'Energy management', new T.PlaneGeometry(0.135, 0.036), serial, -1.849, 0.424, 0)
  p.rotation.order = 'YXZ'
  p.rotation.x = -PI / 2
  p.rotation.y = PI / 2
  for (const s of [-1, 1]) {
    const { beam, point } = facets(g, s)
    cyl(0.251 * s, 0.343, 0.13, machined)
    for (const [z, r, w, m] of [
      [0.084, 0.14, 0.019, f.dark],
      [0.12, 0.138, 0.03, wire],
      [0.158, 0.136, 0.017, boot],
      [0.378, 0.137, 0.02, wire],
      [0.416, 0.146, 0.037, boot],
      [0.459, 0.083, 0.037, f.chrome],
    ] as const)
      cyl(z * s, w, r, m)
    for (let j = 0; j < 13; j++) cyl((0.182 + j * 0.014) * s, 0.0065, 0.136, machined)
    for (let i = 0; i < 8; i++) {
      const a = (2 * PI * i) / 8
      cyl(
        0.404 * s,
        0.077,
        0.008,
        f.chrome,
        -1.852 + 0.127 * Math.cos(a),
        0.297 + 0.127 * Math.sin(a),
      )
    }
    beam(boot, [-1.852, 0.297, 0.473], [-1.48, 0.358, 0.863], 0.036)
    for (let i = 0; i < 2; i++) {
      const z = 0.19 + 0.059 * i
      trace(
        g,
        'High-voltage feed',
        wire,
        0.0118,
        [
          point([-1.89, 0.397, z]),
          point([-1.906, 0.453, z]),
          point([-2.008, 0.446, 0.303 + i * 0.051]),
          point([-2.003, 0.39, 0.416 + i * 0.026]),
          point([-1.895, 0.269, 0.503 + i * 0.04]),
          point([-1.523, 0.216, 0.509 + i * 0.027]),
        ],
        8,
      )
      beam(f.dark, [-1.895, 0.389, z], [-1.895, 0.429, z], 0.018)
    }
    box(-1.673, 0.345, 0.273 * s, 0.041, 0.15, 0.363, boot)
    for (let i = 0; i < 11; i++)
      box(-1.674, 0.42, s * (0.133 + i * 0.028), 0.048, 0.019, 0.012, machined)
    sweep(
      g,
      'Braid',
      f.seal,
      0.008,
      (t) => V(-1.98 + 0.149 * t, 0.434, s * (0.086 + 0.053 * t)),
      10,
    )
  }
}
