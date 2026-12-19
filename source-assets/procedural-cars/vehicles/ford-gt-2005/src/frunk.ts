import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { top, FRONT } from './shape'
import { windshieldX } from './body'
import { V, add, mat, patch, sweep, trace, mix, smooth, tex, PI, type Finish } from './geometry'

function finish(name: string, color: number, metal = 0.052, rough = 0.63) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}

function coverBag(body: T.Group, f: Finish) {
  const fabric = finish('GT • car cover bag', 0x272932, 0.037, 0.84)
  const braid = finish('Seatbelt webbing', 0x13161d, 0.045, 0.67)
  const piping = finish('Woven piping', 0x45484f, 0.078, 0.68)
  const stone = finish('Bag • twin racing stripes', 0xeeeae0, 0.01, 0.75)
  const power = (x: number, p: number) => Math.sign(x) * Math.abs(x) ** p
  // Soft rectangular duffel section with puckered fabric beside the end seams.
  function surface(a: number, s: number, r = 0) {
    const wave = Math.sin(a * 11 + s * 19) * Math.cos(24 * s) + 0.37 * Math.sin(7 * a + 8 * s)
    const fold = smooth(0.52, 0.97, Math.abs(s))
    const shrink = 1 - 0.157 * Math.pow(Math.abs(s), 12) + wave * (0.005 + 0.017 * fold)
    return V(
      -1.346 + (0.181 * shrink + r) * power(Math.sin(a), 0.61),
      0.373 + (0.15 * shrink + r + 0.0017 * Math.cos(10 * s)) * power(Math.cos(a), 0.67),
      0.303 * s,
    )
  }
  patch(body, 'Nylon cover', fabric, 76, 56, (u, v) => surface(2 * PI * u, v * 2 - 1), true)
  const badge = finish('Ford GT • embroidered patch', 0xffffff, 0.04, 0.72)
  badge.map = tex(1024, 512, (c) => {
    c.fillStyle = '#1b1e24'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 6
    c.strokeStyle = '#86858a'
    c.setLineDash([15, 11])
    c.strokeRect(11, 11, 1002, 490)
    c.fillStyle = '#f6f3ea'
    c.font = '900 95px Arial'
    c.textAlign = 'center'
    c.fillText('F    O    R    D', 512, 145)
    c.fill(
      new Path2D(
        'M492 186H143L113 216V396L143 426H492V278H309V328H416V372H194V242H492Z M524 186H911V243H758V426H677V243H524Z',
      ),
    )
  })
  patch(body, 'Bag tag', badge, 40, 28, (u, v) =>
    surface((0.5 - v) * 0.578, (0.5 - u) * 0.92, 0.0049),
  )
  for (const s of [-1, 1]) {
    patch(body, 'End gusset', fabric, 56, 6, (u, v) =>
      surface(2 * PI * u, s).lerp(V(-1.346, 0.373, s * 0.318), v),
    )
    sweep(body, 'Gusset piping', piping, 0.0031, (u) => surface(2 * PI * u, s), 64)
    patch(body, 'Racing stripe', stone, 60, 3, (u, v) =>
      surface(mix(-1.48, 2.64, u), s * (0.023 + 0.121 * v), 0.00185),
    )
    patch(body, 'Carry strap', braid, 63, 5, (u, v) =>
      surface(u * PI * 2, s * (0.62 + 0.11 * v), 0.0029),
    )
    for (const w of [0.625, 0.725]) {
      sweep(body, 'Stitching', piping, 0.00074, (u) => surface(u * PI * 2, s * w, 0.0032), 61)
    }
    // The two handles lie on the gathered shoulder of the bag.
    const handle = [
      V(-1.457, 0.478, 0.206 * s),
      V(-1.446, 0.53, 0.177 * s),
      V(-1.436, 0.544, 0.11 * s),
      V(-1.433, 0.546, 0.098 * s),
    ]
    trace(body, 'Handle loops', braid, 0.0089, handle)
    sweep(body, 'Zipper cord', braid, 0.0029, (t) =>
      surface(0.683 + s * 0.025, mix(-0.965, 0.965, t), 0.0018),
    )
  }
  sweep(body, 'Grained grip', f.dark, 0.014, (t) =>
    V(-1.433, 0.546 + 0.003 * Math.sin(PI * t), 0.112 * (t * 2 - 1)),
  )
  sweep(body, 'Zipper', piping, 0.0018, (t) => surface(0.683, mix(-0.965, 0.965, t), 0.0027))
  for (const side of [-1, 1]) {
    const point = surface(0.683, 0.268 + 0.06 * side, 0.0049)
    add(
      body,
      'Zipper slide',
      new RoundedBoxGeometry(0.018, 0.007, 0.027, 1, 0.003),
      f.chrome,
      point.x,
      point.y,
      point.z,
    ).rotation.z = -0.562
    trace(body, 'Zipper pull', f.chrome, 0.0019, [
      point.clone().add(V(0, 0.003, 0)),
      point.clone().add(V(0.015, -0.005, 0.011 * side)),
      point.clone().add(V(0.035, -0.031, 0.019 * side)),
      point.clone().add(V(0.04, -0.034, 0.009 * side)),
      point.clone().add(V(0.017, -0.006, -0.003 * side)),
      point.clone().add(V(0, 0.003, 0)),
    ])
  }
}

export function createFrunk(body: T.Group, f: Finish): void {
  const moulding = finish('Front luggage tub', 0x272b33, 0.153, 0.526)
  const carpet = finish('Trunk felt', 0x14171c, 0.008, 0.87)
  const alloy = finish('Hood hardware', 0xb2b4b7, 0.842, 0.331)
  const blue = finish('Washer reservoir', 0x1987d8, 0.12, 0.388)
  const amber = finish('Brake fluid cap', 0xfabe15, 0.094, 0.402)
  const tank = finish('Reservoir casing', 0xd3d0b7, 0.048, 0.414)
  const block = (
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    b = 0.007,
  ) => add(body, 'Luggage well', new RoundedBoxGeometry(w, h, d, 1, b), m, x, y, z)
  const disk = (m: T.Material, x: number, y: number, z: number, r: number, h: number, n = 16) =>
    add(body, 'Service hardware', new T.CylinderGeometry(r, r, h, n), m, x, y, z)
  const lip = (x: number, z: number, d = 0.075) => top(x, z).add(V(0, -d, 0))
  block(carpet, -1.344, 0.203, 0, 0.558, 0.014, 0.792)
  block(carpet, -1.344, 0.214, 0, 0.515, 0.016, 0.699)
  // The four aprons terminate at the front clip, fenders and curved cowl.
  const panels = [
    (u: number, v: number) =>
      lip(
        mix(-1.607, FRONT - 0.006, v),
        mix(-0.352, 0.352, u) * mix(1, 0.526 / 0.352, v),
        mix(0.089, 0.051, v),
      ),
    (u: number, v: number) => {
      const z = mix(-0.352, 0.352, u) * mix(1, 0.526 / 0.352, v)
      return lip(mix(-1.084, windshieldX(z) + 0.007, v), z, mix(0.089, 0.051, v))
    },
    ...[-1, 1].map((s) => (u: number, v: number) => {
      const z = s * mix(0.352, 0.526, v)
      return lip(
        mix(mix(-1.607, -1.084, u), mix(FRONT - 0.006, windshieldX(z) + 0.007, u), v),
        z,
        mix(0.089, 0.051, v),
      )
    }),
  ]
  for (const edge of panels) {
    patch(body, 'Moulded apron', moulding, 48, 9, edge)
    patch(body, 'Luggage box', carpet, 42, 6, (u, v) => {
      const p = edge(u, 0)
      return p.lerp(V(p.x, 0.207, p.z), v)
    })
    patch(body, 'Inner fender seal', f.dark, 42, 3, (u, v) => edge(u, 1).add(V(0, v * 0.016, 0)))
    sweep(body, 'Weather seal', f.seal, 0.009, (t) => edge(t, 0.027).add(V(0, 0.002, 0)), 42)
    sweep(body, 'Apron rib', f.dark, 0.0045, (t) => edge(t, 0.93), 42)
  }
  // Cowl clip and release spring.
  block(f.dark, -1.049, 0.602, 0, 0.062, 0.033, 0.171)
  block(alloy, -1.049, 0.621, 0, 0.042, 0.008, 0.091)
  block(f.seal, -1.05, 0.627, 0, 0.023, 0.008, 0.059)
  trace(body, 'Bonnet striker', alloy, 0.004, [
    V(-1.05, 0.623, -0.021),
    V(-1.056, 0.635, -0.015),
    V(-1.056, 0.635, 0.015),
    V(-1.05, 0.623, 0.021),
  ])
  const service = finish('Cooling system placard', 0xffffff, 0.074, 0.52)
  service.map = tex(512, 192, (c) => {
    c.fillStyle = '#191a1b'
    c.fillRect(0, 0, 512, 192)
    c.fillStyle = '#ffb60e'
    c.fillRect(4, 4, 504, 60)
    c.fillStyle = '#111214'
    c.font = 'bold 48px Arial'
    c.textAlign = 'center'
    c.fillText('!   CAUTION', 256, 52)
    c.fillStyle = '#fff'
    c.font = 'bold 31px Arial'
    c.fillText('AUTOMATIC FAN', 256, 108)
    c.font = 'bold 25px Arial'
    c.fillText('KEEP HANDS CLEAR', 256, 153)
  })
  // The heat-exchanger matrix is visible ahead of the removable storage tray.
  const grille = (u: number, v: number, h: number) =>
    lip(mix(-1.782, -1.636, u), mix(-0.335, 0.335, v), 0.05 - h)
  patch(body, 'Radiator outlet', f.seal, 16, 16, (u, v) => grille(u, v, 0))
  for (let k = 1; k < 64; k++)
    sweep(body, 'Cooling fin', moulding, 0.00155, (t) => grille(t, k / 64, 0.0015), 4)
  for (let k = 0; k <= 4; k++)
    sweep(body, 'Duct rib', f.dark, 0.0046, (t) => grille(k / 4, t, 0.005), 18)
  patch(body, 'Fan warning', service, 8, 8, (u, v) =>
    grille(0.68 - 0.355 * v, 0.384 - 0.204 * u, 0.011),
  )
  for (const s of [-1, 1]) {
    for (const x of [-1.791, -1.622, -1.39, -1.241, -1.108, -1.025]) {
      const z = s * 0.476,
        y = lip(x, z, 0.054).y
      disk(f.seal, x, y, z, 0.0145, 0.008)
      disk(alloy, x, y + 0.005, z, 0.009, 0.005, 6)
      disk(f.dark, x, y + 0.008, z, 0.0035, 0.0016, 6)
    }
    for (let i = 0; i < 6; i++) {
      const x = -1.57 + i * 0.026
      sweep(
        body,
        'Stiffening bead',
        f.dark,
        0.004,
        (t) => lip(x, s * mix(0.398, 0.47, t), mix(0.077, 0.061, t)),
        5,
      )
    }
    const x = s < 0 ? -1.698 : -1.179,
      z = s * 0.417,
      y = lip(x, z, 0.069).y
    const c = s < 0 ? blue : amber
    disk(tank, x, y - 0.016, z, 0.049, 0.044, 26)
    disk(f.seal, x, y + 0.005, z, 0.044, 0.009, 26)
    disk(c, x, y + 0.013, z, 0.039, 0.009, 26)
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8
      disk(c, x + 0.038 * Math.cos(a), y + 0.013, z + 0.038 * Math.sin(a), 0.0032, 0.01, 6)
    }
    block(c, x, y + 0.019, z, 0.055, 0.004, 0.01, 0.001)
  }
  coverBag(body, f)
}
