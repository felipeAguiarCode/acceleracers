import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

type Profile = [radius: number, z: number][]
type Section = [radius: number, offset: number, halfWidth: number, top: number, thickness: number]

const { cos, sin, PI } = Math
const TAU = 2 * PI

// Each batch is one indexed mesh, including repeated little details such as rim
// beads, raised sidewall marks and centre-lock machining. Dimensions are in metres.
class Batch {
  private readonly vertices: number[] = []
  private readonly triangles: number[] = []

  private point(x: number, y: number, z: number) {
    this.vertices.push(x, y, z)
    return this.vertices.length / 3 - 1
  }

  private stitch(start: number, size: number, closed = true) {
    for (let j = 0; j < size - (closed ? 0 : 1); j++) {
      const a = start + j,
        b = start + ((j + 1) % size)
      this.triangles.push(a, a + size, b, b, a + size, b + size)
    }
  }

  lathe(profile: Profile, count = 80, x = 0, y = 0, start = 0, span = TAU) {
    const closed = span === TAU
    const n = count + (closed ? 0 : 1)
    for (let i = 0; i < profile.length; i++) {
      const [r, z] = profile[i]
      for (let j = 0; j < n; j++) {
        const a = start + (span * j) / count
        this.point(x + r * cos(a), y + r * sin(a), z)
      }
      if (i > 0) this.stitch(this.vertices.length / 3 - n * 2, n, closed)
    }
  }

  disc(x: number, y: number, z: number, radius: number, count = 12) {
    const center = this.point(x, y, z)
    for (let i = 0; i < count; i++) {
      const angle = (TAU * i) / count
      this.point(x + radius * cos(angle), y + radius * sin(angle), z)
      this.triangles.push(center, center + 1 + i, center + 1 + ((i + 1) % count))
    }
  }

  // Sweep a chamfered section along a polar spoke. Two vertices on each edge
  // let the wide face pick up a different highlight than the recessed flank.
  blade(angle: number, sections: Section[], bevel = 0.0017) {
    const c = cos(angle),
      s = sin(angle)
    const first = this.vertices.length / 3
    sections.forEach(([r, offset, half, top, thickness], i) => {
      const b = Math.min(bevel, half * 0.42, thickness * 0.36)
      const floor = top - thickness
      const pair = (u: number, z: number) =>
        this.point(r * c - (offset + u) * s, r * s + (offset + u) * c, z)
      pair(-half + b, floor)
      pair(-half, floor + b)
      pair(-half, top - b)
      pair(-half + b * 0.25, top - b * 0.25)
      pair(-half + b, top)
      pair(half - b, top)
      pair(half - b * 0.25, top - b * 0.25)
      pair(half, top - b)
      pair(half, floor + b)
      pair(half - b, floor)
      if (i) this.stitch(first + (i - 1) * 10, 10)
    })
    const end = first + (sections.length - 1) * 10
    for (let k = 1; k < 9; k++) {
      this.triangles.push(first, first + k, first + k + 1, end, end + k + 1, end + k)
    }
  }

  // Project a vector contour onto the sidewall, keeping letter counters open.
  plate(outline: THREE.Vector2[], z: number, holes: THREE.Vector2[][] = []) {
    const triangles = THREE.ShapeUtils.triangulateShape(outline, holes)
    const offset = this.vertices.length / 3
    for (const v of [...outline, ...holes.flat()]) this.point(v.x, v.y, z)
    for (const [a, b, c] of triangles) this.triangles.push(offset + a, offset + b, offset + c)
  }
  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3))
    geometry.setIndex(this.triangles)
    geometry.computeVertexNormals()
    return geometry
  }
}

function material(name: string, color: number, metalness: number, roughness: number) {
  const m = new THREE.MeshStandardMaterial({ color, metalness, roughness })
  m.name = name
  return m
}

function createFinishes() {
  return {
    rims: material('917 • magnesium', 0x29292e, 0.54, 0.29),
    edge: material('Satin rim edge', 0x45464a, 0.59, 0.225),
    tire: material('Race slick', 0x202024, 0.025, 0.694),
    molded: material('Moulded tyre ribs', 0x2a2b2c, 0.02, 0.559),
    enamel: material('Goodyear stencil', 0xeee9d8, 0.015, 0.641),
    dark: material('Cast recesses', 0x0b0c10, 0.105, 0.551),
    hub: material('Steel flange', 0x36373a, 0.625, 0.36),
    silver: material('Centre lock', 0xdcd5bf, 0.74, 0.261),
    calipers: material('Four piston calipers', 0x908979, 0.43, 0.455),
    rotor: material('Vented rotor', 0x545351, 0.51, 0.372),
  }
}
type Finishes = ReturnType<typeof createFinishes>
type Batches = Record<keyof Finishes, Batch>
function batches(): Batches {
  return {
    rims: new Batch(),
    edge: new Batch(),
    tire: new Batch(),
    molded: new Batch(),
    enamel: new Batch(),
    dark: new Batch(),
    hub: new Batch(),
    silver: new Batch(),
    calipers: new Batch(),
    rotor: new Batch(),
  }
}

// Painted shapes are outlined in tyre space so they remain sharp in the GLB.
// Every letter follows the curvature of the sidewall, including its counters.
function sidewallStencil(b: Batch, half: number, r: number, phase: number) {
  const alphabet: Record<string, number[][]> = {
    G: [
      [
        9.8, 7.2, 6.6, 7.2, 6.4, 7.85, 5.35, 8.02, 4.42, 7.69, 3.91, 6.88, 3.61, 5.8, 3.51, 4.23, 3.87,
        3.11, 4.77, 2.41, 6.43, 2.48, 6.57, 3.94, 5.12, 3.94, 5.12, 5.91, 9.88, 5.91, 9.88, 0.95, 7.58,
        0.12, 4.4, -0.11, 2.32, 0.34, 0.81, 1.44, 0.09, 3.3, 0.03, 5.87, 0.68, 7.96, 2.28, 9.45, 4.37,
        10.08, 6.81, 10.05, 8.85, 9.32, 9.69, 8.24,
      ],
    ],
    O: [
      [
        5, 10.17, 7.17, 9.9, 8.81, 8.86, 9.79, 7.24, 10, 5.02, 9.8, 2.99, 8.95, 1.31, 7.13, 0.16, 5,
        -0.1, 2.72, 0.16, 1.06, 1.23, 0.27, 2.95, 0, 5, 0.27, 7.27, 1.11, 8.85, 2.79, 9.89,
      ],
      [
        5, 7.86, 4.02, 7.49, 3.52, 6.57, 3.4, 4.95, 3.55, 3.53, 4, 2.69, 5, 2.31, 5.92, 2.65, 6.37, 3.57,
        6.57, 5, 6.42, 6.49, 6.01, 7.45,
      ],
    ],
    D: [
      [
        0, 10, 5.62, 10, 7.58, 9.7, 8.96, 8.73, 9.82, 7.05, 10, 5, 9.76, 2.67, 8.79, 1.22, 7.29, 0.25,
        5.5, 0, 0, 0,
      ],
      [
        3.4, 7.66, 3.4, 2.31, 4.72, 2.31, 6.01, 2.79, 6.54, 4.12, 6.53, 5.89, 6.21, 6.99, 5.4, 7.52,
        4.79, 7.66,
      ],
    ],
    Y: [
      [-0.31, 10, 3.63, 10, 5.05, 6.27, 6.82, 10, 10.48, 10, 6.74, 3.78, 6.74, 0, 3.22, 0, 3.22, 3.78],
    ],
    E: [
      [
        0.3, 10, 9.07, 10, 9.07, 7.58, 3.69, 7.58, 3.69, 6.21, 8.38, 6.21, 8.38, 3.94, 3.69, 3.94, 3.69,
        2.39, 9.07, 2.39, 9.07, 0, 0.3, 0,
      ],
    ],
    A: [
      [-0.35, 0, 2.89, 10, 7.62, 10, 10.94, 0, 7.38, 0, 6.87, 1.84, 3.53, 1.84, 3.11, 0],
      [4.23, 4.11, 6.23, 4.11, 5.15, 7.58],
    ],
    R: [
      [
        0.18, 10, 6.41, 10, 8.41, 9.69, 9.58, 8.87, 9.95, 7.31, 9.51, 5.87, 8.14, 4.96, 9.15, 4.38, 9.65,
        3.1, 9.96, 0, 6.47, 0, 6.22, 2.33, 5.86, 3.32, 5.03, 3.74, 3.6, 3.74, 3.6, 0, 0.18, 0,
      ],
      [3.6, 7.72, 3.6, 5.92, 5.58, 5.92, 6.23, 6.24, 6.38, 6.91, 6.07, 7.48, 5.46, 7.72],
    ],
    '*': [
      [0.2, 8.76, 1.67, 8.03, 5.23, 7.88, 7.52, 8.23, 10.04, 9.45, 8.68, 7.67, 4.08, 6.03, 3.25, 6.32],
      [3.34, 5.88, 7.85, 7.01, 7.02, 5.69, 4.83, 4.97],
      [
        5.8, 4.96, 6.44, 5.09, 6.07, 3.16, 4.99, 2.04, 5.88, 1.25, 5.79, 0.33, 1.41, 0.33, 1.73, 1.02,
        3.61, 1.72, 4.62, 2.96, 3.32, 3.62, 2.56, 5.79,
      ],
    ],
  }
  const text = 'GOOD*YEAR'
  for (let n = 0; n < text.length; n++) {
    const loops = alphabet[text[n]].map((points) => {
      const vertices: THREE.Vector2[] = []
      for (let i = 0; i < points.length; i += 2) {
        const u = points[i],
          v = points[i + 1] - 5
        const a = phase - (((n - 4) * 11.28 + u - 5 + v * 0.194) * 0.00353) / r
        const rad = r + v * 0.00325
        vertices.push(new THREE.Vector2(rad * cos(a), rad * sin(a)))
      }
      return vertices
    })
    if (text[n] === '*') for (const stroke of loops) b.plate(stroke, half + 0.00043)
    else b.plate(loops[0], half + 0.00043, loops.slice(1))
  }
}

function addSlick(b: Batches, radius: number, half: number, face: number, phase: number) {
  const crest = (radius + 0.199) * 0.5
  const shoulder: Profile = [
    [0.1845, face - 0.025],
    [0.192, face - 0.008],
    [0.201, face - 0.004],
    [0.204, face - 0.001],
    [0.211, face + 0.001],
    [0.214, face + 0.0014],
    [0.219, face + 0.006],
    [crest - 0.022, half - 0.003],
    [crest - 0.017, half - 0.0018],
    [crest - 0.008, half - 0.00043],
    [crest, half],
    [crest + 0.012, half - 0.00056],
    [crest + 0.021, half - 0.0022],
    [radius - 0.026, half - 0.0066],
    [radius - 0.018, half - 0.011],
    [radius - 0.011, half - 0.017],
    [radius - 0.005, half - 0.026],
    [radius - 0.002, half - 0.034],
    [radius - 0.00055, half - 0.051],
    [radius, half * 0.54],
  ]
  const inner: Profile = shoulder
    .slice()
    .reverse()
    .map(([r, z]) => [r, -z])
  b.tire.lathe([...shoulder, ...inner], 96)
  for (const [r, z] of [
    [0.212, face + 0.0015],
    [crest - 0.023, half - 0.0033],
    [crest + 0.023, half - 0.0028],
    [crest + 0.025, half - 0.0036],
  ])
    b.molded.lathe(
      [
        [r - 0.001, z - 0.0004],
        [r, z + 0.00091],
        [r + 0.0012, z - 0.0004],
      ],
      96,
    )
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28
    b.molded.lathe(
      [
        [crest - 0.021, half - 0.0026],
        [crest - 0.018, half - 0.0015],
      ],
      1,
      0,
      0,
      a,
      0.004,
    )
    b.molded.lathe(
      [
        [crest + 0.022, half - 0.0024],
        [crest + 0.025, half - 0.0036],
      ],
      1,
      0,
      0,
      a,
      0.004,
    )
  }
  // Tyre wear indicators on the tread, spaced by a third of a turn.
  for (let j = 0; j < 3; j++)
    for (const sign of [-1, 1]) {
      const a = (j * TAU) / 3 + sign * 0.045
      const z = half * sign * 0.311
      b.dark.lathe(
        [
          [radius + 0.00018, z + 0.003],
          [radius + 0.00018, z - 0.003],
        ],
        2,
        0,
        0,
        a,
        0.023,
      )
    }
  // Painted shoulder pinstripe with a narrow gap in the stencil.
  const pin = crest + 0.024
  b.enamel.lathe(
    [
      [pin - 0.00124, half - 0.00177],
      [pin + 0.00124, half - 0.00248],
    ],
    96,
    0,
    0,
    phase + 0.073,
    TAU - 0.018,
  )
  sidewallStencil(b.enamel, half, crest, phase)
}
// The rear casting sits further inboard inside the exceptionally deep barrel.
// Both faces pick up the same thin polished ring along the rolled edge.
function addMagnesium(b: Batches, face: number, dish: number, phase: number) {
  b.rims.lathe(
    [
      [0.199, -face + 0.008],
      [0.201, -face + 0.002],
      [0.199, -face - 0.001],
      [0.194, -face - 0.001],
      [0.192, -face],
      [0.186, -face + 0.004],
      [0.181, -face + 0.012],
      [0.178, -face + 0.026],
      [0.177, dish - 0.026],
      [0.173, dish - 0.017],
      [0.169, dish - 0.011],
      [0.169, dish - 0.005],
      [0.169, dish - 0.001],
      [0.171, dish + 0.001],
      [0.173, dish + 0.002],
      [0.175, dish + 0.004],
      [0.178, dish + 0.008],
      [0.179, dish + 0.019],
      [0.18, face - 0.028],
      [0.181, face - 0.025],
      [0.185, face - 0.022],
      [0.186, face - 0.018],
      [0.188, face - 0.006],
      [0.191, face - 0.003],
      [0.196, face],
      [0.2, face],
      [0.201, face - 0.003],
      [0.201, face - 0.013],
      [0.199, -face + 0.008],
    ],
    96,
  )
  b.edge.lathe(
    [
      [0.19, face - 0.0039],
      [0.1915, face - 0.001],
      [0.193, face - 0.00125],
      [0.194, face - 0.0015],
    ],
    96,
  )
  b.rims.lathe(
    [
      [0.031, dish - 0.015],
      [0.031, dish + 0.035],
      [0.034, dish + 0.042],
      [0.04, dish + 0.045],
      [0.045, dish + 0.045],
      [0.049, dish + 0.044],
      [0.053, dish + 0.041],
      [0.055, dish + 0.039],
      [0.058, dish + 0.033],
      [0.06, dish + 0.025],
      [0.059, dish - 0.018],
      [0.054, dish - 0.024],
      [0.031, dish - 0.015],
    ],
    60,
  )
  for (let j = 0; j < 5; j++) {
    const a = phase + (TAU * j) / 5
    b.rims.blade(
      a,
      [
        [0.036, 0, 0.027, dish + 0.038, 0.04],
        [0.052, 0, 0.03, dish + 0.037, 0.05],
        [0.067, 0, 0.028, dish + 0.032, 0.051],
        [0.091, 0, 0.026, dish + 0.026, 0.045],
        [0.132, 0, 0.0215, dish + 0.013, 0.037],
        [0.153, 0, 0.02, dish + 0.007, 0.032],
        [0.164, 0, 0.024, dish + 0.003, 0.026],
        [0.174, 0, 0.027, dish + 0.0006, 0.023],
      ],
      0.005,
    )
    // A shallow spine runs down the middle of each taper.
    b.edge.blade(
      a,
      [
        [0.049, 0, 0.004, dish + 0.04, 0.008],
        [0.063, 0, 0.0048, dish + 0.037, 0.009],
        [0.094, 0, 0.004, dish + 0.028, 0.007],
        [0.137, 0, 0.003, dish + 0.014, 0.007],
        [0.16, 0, 0.002, dish + 0.007, 0.008],
        [0.169, 0, 0.002, dish + 0.001, 0.006],
      ],
      0.0019,
    )
  }
  const valve = phase + PI / 5
  const x = 0.181 * cos(valve),
    y = 0.181 * sin(valve)
  b.dark.lathe(
    [
      [0.0026, face - 0.004],
      [0.004, face - 0.006],
      [0.004, face - 0.026],
      [0.007, face - 0.03],
      [0.007, face - 0.034],
    ],
    16,
    x,
    y,
  )
  b.silver.disc(x, y, face - 0.0039, 0.0036, 14)
  b.silver.lathe(
    [
      [0.0035, face - 0.004],
      [0.004, face - 0.005],
      [0.004, face - 0.011],
    ],
    16,
    x,
    y,
  )
  // A pair of rectangular balancing weights clipped to the inside lip.
  for (const offset of [0, 0.104]) {
    b.hub.lathe(
      [
        [0.178, face - 0.012],
        [0.181, face - 0.012],
        [0.185, face - 0.022],
      ],
      4,
      0,
      0,
      valve - 1.644 + offset,
      0.091,
    )
  }
}

function addCentreLock(b: Batches, dish: number, phase: number, rear: boolean) {
  const z = dish + 0.044
  b.hub.lathe(
    [
      [0.012, z - 0.002],
      [0.019, z + 0.009],
      [0.038, z + 0.009],
      [0.045, z + 0.006],
      [0.046, z + 0.002],
      [0.046, z],
    ],
    48,
  )
  // Chamfered hex nut and the separate spindle end.
  b.silver.lathe(
    [
      [0.023, z + 0.011],
      [0.024, z + 0.023],
      [0.026, z + 0.024],
      [0.038, z + 0.024],
      [0.041, z + 0.021],
      [0.041, z + 0.009],
      [0.039, z + 0.007],
      [0.031, z + 0.006],
    ],
    6,
    0,
    0,
    phase + 0.31,
  )
  b.silver.lathe(
    [
      [0.024, z + 0.018],
      [0.024, z + 0.024],
      [0.0255, z + 0.025],
      [0.031, z + 0.025],
      [0.033, z + 0.024],
      [0.033, z + 0.023],
    ],
    48,
  )
  b.dark.lathe(
    [
      [0.001, z + 0.012],
      [0.022, z + 0.012],
      [0.022, z + 0.023],
      [0.024, z + 0.023],
      [0.024, z + 0.01],
    ],
    36,
  )
  if (rear) {
    b.hub.lathe(
      [
        [0.01, z + 0.019],
        [0.014, z + 0.022],
        [0.016, z + 0.021],
        [0.017, z + 0.012],
      ],
      24,
    )
    b.dark.disc(0, 0, z + 0.017, 0.012, 18)
    b.silver.lathe(
      [
        [0.009, z + 0.018],
        [0.011, z + 0.018],
        [0.011, z + 0.015],
      ],
      6,
      0,
      0,
      phase,
    )
  } else {
    b.silver.lathe(
      [
        [0.0004, z + 0.023],
        [0.015, z + 0.022],
        [0.018, z + 0.021],
        [0.02, z + 0.018],
        [0.02, z + 0.013],
      ],
      32,
    )
    b.hub.disc(0.012 * cos(phase), 0.012 * sin(phase), z + 0.0224, 0.0025, 10)
  }
}
function addBrakes(b: Batches, fixed: Batches, dish: number, rear: boolean) {
  const z = dish - 0.069
  const r = 0.1525
  const depth = rear ? 0.02 : 0.03
  b.rotor.lathe(
    [
      [0.074, z - depth],
      [0.076, z - 0.002],
      [0.078, z],
      [r - 0.001, z],
      [r, z - 0.0015],
      [r, z - 0.3 * depth],
      [r - 0.012, z - 0.33 * depth],
      [r - 0.012, z - 0.66 * depth],
      [r, z - 0.69 * depth],
      [r, z - 0.89 * depth],
      [r - 0.002, z - depth],
      [0.075, z - depth],
    ],
    72,
  )
  b.hub.lathe(
    [
      [0.0001, z + 0.049],
      [0.052, z + 0.049],
      [0.077, z + 0.014],
      [0.078, z + 0.007],
      [0.084, z + 0.003],
      [0.091, z + 0.001],
      [0.092, z - 0.012],
    ],
    64,
  )
  // Clean rear faces for views with the tail raised.
  b.hub.lathe(
    [
      [0.079, z - 0.003],
      [0.079, z - depth],
      [0.077, z - depth - 0.002],
      [0.058, z - depth - 0.003],
      [0.047, z - depth - 0.023],
      [0.034, z - depth - 0.066],
      [0.001, z - depth - 0.066],
    ],
    48,
  )
  for (let i = 0; i < 4; i++) {
    const rad = 0.101 + i * 0.0148
    b.hub.lathe(
      [
        [rad, z + 0.00016],
        [rad + 0.0006, z + 0.00016],
      ],
      72,
    )
  }
  // The cooling vanes are visible along the edge of the rotor.
  for (let i = 0; i < 32; i++) {
    b.hub.lathe(
      [
        [r - 0.013, z - 0.3 * depth],
        [r - 0.002, z - 0.3 * depth],
        [r - 0.002, z - 0.7 * depth],
        [r - 0.013, z - 0.7 * depth],
      ],
      1,
      0,
      0,
      (i * TAU) / 32,
      0.032,
    )
  }
  // Opposed-piston caliper, attached to the knuckle rather than the wheel.
  const c = fixed.calipers
  const face = z + 0.032
  const path: Section[] = []
  for (const [k, w, d] of [
    [-1, 0.007, 0.016],
    [-0.86, 0.016, 0.006],
    [-0.7, 0.022, 0.002],
    [-0.49, 0.024, 0],
    [0, 0.024, 0],
    [0.49, 0.024, 0],
    [0.7, 0.022, 0.002],
    [0.86, 0.016, 0.006],
    [1, 0.007, 0.016],
  ]) {
    const y = (rear ? 0.074 : 0.089) * k
    path.push([y, -Math.sqrt((r - 0.014) ** 2 - y * y), w, face - d, 0.075])
  }
  c.blade(PI / 2, path, 0.006)
  const mark = r - 0.018
  c.blade(
    PI / 2,
    [
      [-0.051, -mark, 0.006, face, 0.008],
      [-0.043, -mark, 0.013, face + 0.006, 0.012],
      [0.043, -mark, 0.013, face + 0.006, 0.012],
      [0.051, -mark, 0.006, face, 0.008],
    ],
    0.002,
  )

  for (const side of [-1, 1]) {
    c.lathe(
      [
        [0.0001, face + 0.004],
        [0.018, face + 0.004],
        [0.02, face + 0.002],
        [0.021, face - 0.005],
      ],
      24,
      r - 0.018,
      side * 0.027,
    )
    fixed.silver.disc(r - 0.022, 0.055 * side, face, 0.0035, 6)
  }
}
function parts(b: Batches, finishes: Finishes) {
  return (Object.keys(b) as (keyof Finishes)[]).flatMap((key) => {
    const geometry = b[key].geometry()
    if (!geometry.attributes.position.count) return []
    const g = key === 'rims' ? mergeVertices(geometry.deleteAttribute('normal'), 1e-6) : geometry
    if (g !== geometry) {
      g.computeVertexNormals()
      geometry.dispose()
    }
    const mesh = new THREE.Mesh(g, finishes[key])
    mesh.name = key
    return [mesh]
  })
}

export function createWheels(parent: THREE.Group) {
  const finishes = createFinishes()
  const front: THREE.Group[] = [],
    spin: THREE.Group[] = []
  for (const rear of [false, true]) {
    const x = rear ? 1.15 : -1.15,
      z = 0.768
    const radius = rear ? 0.33 : 0.304,
      half = rear ? 0.2115 : 0.1505
    const edge = rear ? 0.195 : 0.137
    const dish = rear ? 0.005 : 0.051
    const phase = rear ? 0.046 : -0.28
    const moving = batches(),
      fixed = batches()
    addSlick(moving, radius, half, edge, rear ? 1.09 : 1.987)
    addMagnesium(moving, edge, dish, phase)
    addCentreLock(moving, dish, phase, rear)
    addBrakes(moving, fixed, dish, rear)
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
