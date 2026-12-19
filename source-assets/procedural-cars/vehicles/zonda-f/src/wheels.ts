import * as THREE from 'three'
import { Batch, type Profile, type Section } from '../../../shared/batch'
import { createWheelFinish } from '../../../shared/finish'

const { cos, sin, PI } = Math
const TAU = 2 * PI

const createFinishes = () => createWheelFinish()

type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    tire: new Batch(),
    molded: new Batch(),
    dark: new Batch(),
    rotor: new Batch(),
    hub: new Batch(),
    silver: new Batch(),
    calipers: new Batch(),
    lettering: new Batch(),
  }
}

function addTire(b: Batches, radius: number, half: number, lip: number) {
  const outside: Profile = [
    [lip - 0.012, half - 0.027],
    [lip - 0.004, half - 0.013],
    [lip + 0.001, half - 0.009],
    [lip + 0.005, half - 0.008],
    [lip + 0.011, half - 0.005],
    [lip + 0.015, half - 0.004],
    [lip + 0.017, half - 0.005],
    [radius - 0.049, half - 0.001],
    [radius - 0.038, half],
    [radius - 0.026, half - 0.002],
    [radius - 0.015, half - 0.006],
    [radius - 0.007, half - 0.012],
    [radius - 0.002, half - 0.021],
    [radius, half - 0.03],
  ]
  const tread: Profile = []
  for (const fraction of [0.52, 0.15, -0.15, -0.52]) {
    const z = half * fraction
    tread.push(
      [radius, z + 0.005],
      [radius - 0.001, z + 0.004],
      [radius - 0.005, z + 0.0035],
      [radius - 0.005, z - 0.0035],
      [radius - 0.001, z - 0.004],
      [radius, z - 0.005],
    )
    b.dark.lathe(
      [
        [radius - 0.003, z + 0.0037],
        [radius - 0.003, z - 0.0037],
      ],
      88,
    )
  }
  const inside: Profile = [...outside].reverse().map(([r, z]) => [r, -z])
  b.tire.lathe([...outside, ...tread, ...inside], 108)

  for (let n = 0; n < 64; n++) {
    const a = (n * TAU) / 64 + sin(n * 2.3) * 0.006
    const cut: [number, number, number][] = [
      [radius + 0.00025, half * 0.555, 0.05],
      [radius + 0.00025, half - 0.03, 0.019],
      [radius - 0.00175, half - 0.021, 0.011],
      [radius - 0.00675, half - 0.012, 0.005],
      [radius - 0.01475, half - 0.006, 0.002],
      [radius - 0.02575, half - 0.002, 0],
    ]
    b.dark.sipe(a, cut.slice().reverse(), 0.005)
    b.dark.sipe(
      a + 0.027,
      cut.map(([r, z, t]) => [r, -z, t]),
      0.005,
    )
  }

  // Repeat a small moulded "P ZERO" on opposite arcs, using strokes in the
  // sidewall plane so exported wheels do not depend on a font or canvas.
  const pitch = 0.019
  const lettering: [number, number][][] = [
    [
      [0, 0],
      [0, 5],
      [3, 5],
      [3, 2.5],
      [0, 2.5],
    ],
    [
      [5, 5],
      [8, 5],
      [5, 0],
      [8, 0],
    ],
    [
      [12, 5],
      [9.5, 5],
      [9.5, 0],
      [12, 0],
    ],
    [
      [9.5, 2.5],
      [11.5, 2.5],
    ],
    [
      [13.5, 0],
      [13.5, 5],
      [16.5, 5],
      [16.5, 2.5],
      [13.5, 2.5],
    ],
    [
      [15, 2.5],
      [16.5, 0],
    ],
    [
      [18, 0],
      [18, 5],
      [21, 5],
      [21, 0],
      [18, 0],
    ],
  ]
  for (const center of [PI * 0.35, PI * 1.35]) {
    const point = ([x, y]: [number, number]) => {
      const a = center - (x - 10.5 + y * 0.24) * pitch
      const r = radius - 0.0427 + y * 0.00203
      return [cos(a) * r, sin(a) * r]
    }
    for (const line of lettering) {
      for (let i = 1; i < line.length; i++) {
        const [x, y] = point(line[i - 1]),
          [x2, y2] = point(line[i])
        const angle = Math.atan2(y2 - y, x2 - x)
        const u = x * cos(angle) + y * sin(angle),
          v = y * cos(angle) - x * sin(angle)
        const len = Math.hypot(x2 - x, y2 - y)
        b.molded.blade(
          angle,
          [
            [u - 0.0009, v, 0.0011, half + 0.0006, 0.002],
            [u + len + 0.0009, v, 0.0011, half + 0.0006, 0.002],
          ],
          0.00026,
        )
      }
    }
  }
  // Mould marks, narrow witness rings and a chevron index band.
  for (const [r, z] of [
    [radius - 0.046, half - 0.0006],
    [radius - 0.03, half - 0.0012],
    [lip + 0.011, half - 0.005],
  ]) {
    b.molded.lathe([
      [r - 0.0011, z - 0.0002],
      [r, z + 0.00095],
      [r + 0.0012, z - 0.0002],
    ])
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    for (let j = 0; j < 13; j++) {
      b.molded.lathe(
        [
          [radius - 0.044, half - 0.0003],
          [radius - 0.037, half + 0.00045],
          [radius - 0.032, half - 0.00062],
        ],
        2,
        0,
        0,
        a + j * 0.018,
        0.011,
      )
    }
  }
}

function addAlloy(b: Batches, half: number, lip: number, rear: boolean) {
  const z = half - 0.009,
    depth = rear ? 0.046 : 0.033
  const inner = lip - 0.026
  b.hub.lathe([
    [lip - 0.004, -half + 0.019],
    [lip - 0.02, -half + 0.019],
    [lip - 0.027, -half + 0.03],
    [lip - 0.027, z - depth - 0.012],
    [inner, z - depth - 0.003],
    [lip, z - depth],
    [lip, -half + 0.019],
  ])
  b.rims.lathe(
    [
      [inner - 0.001, z - depth - 0.01],
      [inner - 0.002, z - depth + 0.002],
      [inner, z - depth + 0.004],
      [lip - 0.021, z - depth + 0.004],
      [lip - 0.017, z - depth + 0.006],
      [lip - 0.014, z - depth + 0.013],
      [lip - 0.013, z - 0.009],
      [lip - 0.011, z - 0.0045],
      [lip - 0.006, z - 0.001],
      [lip - 0.001, z - 0.001],
      [lip + 0.001, z - 0.004],
      [lip, z - 0.018],
    ],
    120,
  )
  b.silver.lathe(
    [
      [lip - 0.01, z - 0.004],
      [lip - 0.006, z],
      [lip - 0.001, z],
      [lip + 0.001, z - 0.003],
    ],
    120,
  )

  const hub = z - (rear ? 0.035 : 0.025)
  b.rims.lathe([
    [0.0001, hub - 0.019],
    [0.053, hub - 0.019],
    [0.063, hub - 0.015],
    [0.071, hub - 0.009],
    [0.075, hub - 0.003],
    [0.078, hub],
    [0.083, hub],
    [0.085, hub - 0.002],
    [0.085, hub - 0.021],
    [0.077, hub - 0.037],
    [0.058, hub - 0.04],
    [0.0001, hub - 0.04],
  ])
  for (let n = 0; n < 9; n++) {
    const a = (n * TAU) / 9 + 0.065
    for (const d of [-1, 1]) {
      b.rims.blade(a, [
        [0.079, 0.01 * d, 0.011, hub - 0.002, 0.023],
        [0.089, 0.01 * d, 0.0093, hub, 0.024],
        [0.104, 0.0115 * d, 0.007, hub + 0.002, 0.026],
        [0.149, 0.0135 * d, 0.00665, z - 0.015, 0.027],
        [inner - 0.036, 0.015 * d, 0.0072, z - 0.0125, 0.029],
        [inner - 0.02, 0.015 * d, 0.0076, z - 0.014, 0.03],
        [inner - 0.009, 0.015 * d, 0.008, z - 0.019, 0.027],
        [inner + 0.004, 0.015 * d, 0.0095, z - depth + 0.003, 0.026],
      ])
    }
    for (let t = 1; t < 6; t++) {
      const index = a + 0.084 + ((TAU / 9 - 0.168) * t) / 6
      b.rims.blade(index, [
        [inner - 0.012, 0, 0.0038, z - depth, 0.009],
        [inner - 0.009, 0, 0.0058, z - depth + 0.002, 0.012],
        [inner + 0.002, 0, 0.0068, z - depth + 0.004, 0.018],
      ])
      const x = cos(index) * (inner - 0.006),
        y = sin(index) * (inner - 0.006)
      b.silver.lathe(
        [
          [0.0001, z - depth + 0.005],
          [0.0038, z - depth + 0.005],
          [0.004, z - depth + 0.001],
        ],
        8,
        x,
        y,
      )
      b.hub.disc(x, y, z - depth + 0.0053, 0.0017, 6)
    }
  }

  // Shallow centre cup and five sunken hex bolts.
  for (let j = 0; j < 5; j++) {
    const a = (TAU * j) / 5 + 0.21,
      x = 0.058 * cos(a),
      y = 0.058 * sin(a)
    b.dark.lathe(
      [
        [0.0001, hub - 0.009],
        [0.0135, hub - 0.009],
        [0.0149, hub - 0.0125],
        [0.015, hub - 0.02],
      ],
      20,
      x,
      y,
    )
    b.silver.lathe(
      [
        [0.0001, hub - 0.005],
        [0.0091, hub - 0.005],
        [0.0103, hub - 0.007],
        [0.0103, hub - 0.011],
      ],
      6,
      x,
      y,
    )
    b.hub.disc(x, y, hub - 0.0049, 0.0052, 6)
  }
  b.hub.lathe(
    [
      [0.0001, hub - 0.012],
      [0.041, hub - 0.012],
      [0.042, hub - 0.019],
    ],
    48,
  )
  b.silver.lathe(
    [
      [0.0001, hub - 0.007],
      [0.026, hub - 0.008],
      [0.038, hub - 0.01],
      [0.04, hub - 0.014],
    ],
    48,
  )
  b.hub.lathe(
    [
      [0.027, hub - 0.007],
      [0.0282, hub - 0.007],
    ],
    40,
  )
  b.hub.blade(PI / 2, [
    [-0.014, 0.006, 0.0022, hub - 0.006, 0.002],
    [0.014, 0.006, 0.0022, hub - 0.006, 0.002],
  ])
  b.hub.lathe(
    [
      [0.0065, hub - 0.006],
      [0.0105, hub - 0.006],
    ],
    20,
    0.001,
    0.005,
    -PI / 2,
    PI,
  )
  for (const y of [-0.003, 0.013])
    b.hub.blade(0, [
      [-0.007, y, 0.002, hub - 0.006, 0.002],
      [0.002, y, 0.002, hub - 0.006, 0.002],
    ])
}

function addBrakes(b: Batches, fixed: Batches, half: number, rear: boolean) {
  const r = rear ? 0.183 : 0.19,
    z = half - (rear ? 0.123 : 0.108)
  b.rotor.lathe([
    [0.088, z - 0.027],
    [0.09, z - 0.002],
    [0.091, z],
    [r - 0.002, z],
    [r, z - 0.002],
    [r, z - 0.031],
    [r - 0.002, z - 0.033],
    [0.089, z - 0.033],
  ])
  b.hub.lathe([
    [0.001, z + 0.013],
    [0.073, z + 0.013],
    [0.079, z + 0.011],
    [0.085, z + 0.004],
    [0.096, z + 0.003],
    [0.098, z],
    [0.098, z - 0.018],
  ])
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15
    b.silver.disc(cos(a) * 0.088, sin(a) * 0.088, z + 0.0045, 0.0047, 8)
    b.hub.disc(cos(a) * 0.088, sin(a) * 0.088, z + 0.0047, 0.0028, 6)
    for (let j = 0; j < 8; j++) {
      const distance = r - 0.01 - 0.009 * j
      const angle = a + j * 0.031
      b.dark.disc(cos(angle) * distance, sin(angle) * distance, z + 0.00026, 0.0038, 9)
    }
    b.hub.sipe(
      a,
      [
        [0.111, z + 0.00022, 0.21],
        [r - 0.014, z + 0.00022, 0.405],
      ],
      0.007,
    )
  }
  for (let k = 0; k < 6; k++) {
    const radius = 0.111 + k * 0.013
    b.hub.lathe(
      [
        [radius, z + 0.00016],
        [radius + 0.0004, z + 0.00016],
      ],
      80,
    )
  }
  // The caliper clamps the rotor and remains fixed to the steering knuckle.
  const c = fixed.calipers
  const size = rear ? 0.87 : 1
  const face = z + 0.035
  const path: Section[] = []
  for (const [s, width, depth] of [
    [-1, 0.01, 0.014],
    [-0.89, 0.024, 0.007],
    [-0.72, 0.032, 0.002],
    [-0.35, 0.034, 0],
    [0, 0.031, 0],
    [0.35, 0.034, 0],
    [0.72, 0.032, 0.002],
    [0.89, 0.024, 0.007],
    [1, 0.01, 0.014],
  ]) {
    const y = size * s * 0.105
    path.push([y, -Math.sqrt((r - 0.01) ** 2 - y * y), width, face - depth, 0.083])
  }
  c.blade(PI / 2, path, 0.006)
  for (let i = -1; i <= 1; i++) {
    c.lathe(
      [
        [0.0001, face + 0.002],
        [0.02, face + 0.002],
        [0.024, face - 0.003],
        [0.025, face - 0.011],
      ],
      24,
      r - 0.016 - i * i * 0.012,
      i * 0.056 * size,
    )
  }
  for (const d of [-1, 1]) {
    fixed.hub.disc(r - 0.028, 0.074 * size * d, face, 0.005, 12)
    fixed.silver.disc(r - 0.028, 0.074 * size * d, face + 0.0005, 0.003, 6)
    const stripe = r - 0.017 + d * 0.005
    fixed.lettering.blade(PI / 2, [
      [-0.046, -stripe, 0.0003, face + 0.003, 0.001],
      [-0.025, -stripe, 0.002, face + 0.003, 0.001],
      [0.028, -stripe, 0.002, face + 0.003, 0.001],
      [0.05, -stripe, 0.0003, face + 0.003, 0.001],
    ])
  }
}

function parts(b: Batches, finishes: Finishes) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const mesh = new THREE.Mesh(geometry, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group) {
  const finishes = createFinishes()
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const radius = rear ? 0.354 : 0.335,
      half = rear ? 0.1675 : 0.1325
    const lip = rear ? 0.264 : 0.251
    const x = rear ? 1.36 : -1.37
    const z = (rear ? 1.016 : 0.982) - half
    const moving = batches(),
      fixed = batches()
    addTire(moving, radius - 0.00025, half - 0.0006, lip)
    addAlloy(moving, half, lip, rear)
    addBrakes(moving, fixed, half, rear)
    const rotatingParts = parts(moving, finishes)
    const stationaryParts = parts(fixed, finishes)
    for (const side of [1, -1]) {
      const pivot = new THREE.Group(),
        rotating = new THREE.Group()
      const name = (rear ? 'R' : 'F') + (side > 0 ? 'L' : 'R')
      pivot.name = 'Hub_' + name
      rotating.name = 'Wheel_' + name
      pivot.position.set(x, radius, side * z)
      parent.add(pivot)
      pivot.add(rotating)
      for (const template of rotatingParts) {
        const mesh = template.clone()
        if (side < 0) mesh.rotateY(PI)
        rotating.add(mesh)
      }
      for (const template of stationaryParts) {
        const mesh = template.clone()
        if (rear) mesh.rotateZ(PI)
        if (side < 0) mesh.rotateX(PI)
        pivot.add(mesh)
      }
      if (!rear) front.push(pivot)
      spin.push(rotating)
    }
  }
  return { front, spin, rims: finishes.rims, calipers: finishes.calipers }
}
