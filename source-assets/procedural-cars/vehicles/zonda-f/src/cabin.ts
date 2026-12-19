import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Point = [number, number, number]
type Section = [x: number, y: number, z: number, xRadius: number, zRadius: number]
type Finish = THREE.MeshStandardMaterial
const TAU = Math.PI * 2

// Horizontal superellipse sections form continuous, upholstered surfaces.
function upholstery(sections: Section[], power = 0.73): THREE.BufferGeometry {
  const rings = 24
  const vertices: number[] = []
  const uv: number[] = []
  const faces: number[] = []
  const round = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), power)
  sections.forEach(([x, y, z, rx, rz], i) => {
    for (let j = 0; j < rings; j++) {
      const a = (TAU * j) / rings
      vertices.push(x + rx * round(Math.cos(a)), y, z + rz * round(Math.sin(a)))
      uv.push(j / rings, i / (sections.length - 1))
      if (i > 0) {
        const first = (i - 1) * rings
        const p = first + j
        const q = first + ((j + 1) % rings)
        faces.push(p, p + rings, q, q, p + rings, q + rings)
      }
    }
  })
  const last = (sections.length - 1) * rings
  for (let j = 1; j < rings - 1; j++) {
    faces.push(0, j, j + 1, last, last + j + 1, last + j)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

export function createCabin(body: THREE.Group, carbon: Finish, chrome: Finish, dark: Finish): void {
  const cabin = new THREE.Group()
  cabin.name = 'Cockpit'
  body.add(cabin)

  const hide = new THREE.MeshStandardMaterial({
    name: 'Rosso rubino',
    color: 0xad1927,
    roughness: 0.42,
    metalness: 0.03,
  })
  const suede = new THREE.MeshStandardMaterial({
    name: 'Alcantara',
    color: 0x191a1f,
    roughness: 0.72,
  })
  const seam = new THREE.MeshStandardMaterial({
    name: 'Cuoio',
    color: 0xffb28a,
    roughness: 0.67,
  })
  const backlight = new THREE.MeshStandardMaterial({
    name: 'Instruments',
    color: 0xffecce,
    emissive: 0xffc17a,
    emissiveIntensity: 1.8,
  })

  // Model in metres, then batch by finish so every trim piece shares a draw.
  const batches = new Map<Finish, THREE.BufferGeometry[]>()
  function add(finish: Finish, geometry: THREE.BufferGeometry, pos?: Point, tilt = 0) {
    if (tilt) geometry.rotateZ(tilt)
    if (pos) geometry.translate(...pos)
    if (!geometry.index) {
      geometry.setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i))
    }
    const batch = batches.get(finish) ?? []
    batch.push(geometry)
    batches.set(finish, batch)
  }
  function box(m: Finish, pos: Point, size: Point, radius = 0.008, tilt = 0) {
    const [l, h, w] = size
    const mesh = radius ? new RoundedBoxGeometry(l, h, w, 1, radius) : new THREE.BoxGeometry(l, h, w)
    add(m, mesh, pos, tilt)
  }
  function oval(m: Finish, pos: Point, radii: Point) {
    add(m, new THREE.SphereGeometry(1, 16, 8).scale(...radii), pos)
  }
  function line(m: Finish, r: number, points: Point[], sections = points.length * 2) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
    add(m, new THREE.TubeGeometry(path, sections, r, 6))
  }
  function disc(m: Finish, pos: Point, r: number, depth: number, tilt = 0) {
    add(m, new THREE.CylinderGeometry(r, r, depth, 20).rotateZ(-Math.PI / 2), pos, tilt)
  }
  function rim(m: Finish, pos: Point, r: number, tube: number, tilt = 0) {
    add(m, new THREE.TorusGeometry(r, tube, 6, 32).rotateY(Math.PI / 2), pos, tilt)
  }

  // A low central pad, lumbar bolster and twin shoulder wings per seat.
  function seat(z: number) {
    add(
      carbon,
      upholstery([
        [0.172, 0.265, z, 0.036, 0.179],
        [0.203, 0.34, z, 0.058, 0.212],
        [0.274, 0.63, z, 0.043, 0.176],
        [0.306, 0.744, z, 0.036, 0.201],
        [0.33, 0.805, z, 0.034, 0.194],
        [0.354, 0.856, z, 0.029, 0.124],
        [0.378, 0.914, z, 0.025, 0.081],
      ]),
    )
    add(
      hide,
      upholstery([
        [-0.071, 0.236, z, 0.201, 0.171],
        [-0.076, 0.301, z, 0.263, 0.218],
        [-0.092, 0.342, z, 0.254, 0.216],
        [-0.082, 0.363, z, 0.228, 0.191],
        [-0.071, 0.369, z, 0.188, 0.14],
      ]),
    )
    box(suede, [-0.081, 0.359, z], [0.428, 0.03, 0.24], 0.014, -0.028)
    add(
      hide,
      upholstery([
        [0.118, 0.312, z, 0.071, 0.186],
        [0.14, 0.423, z, 0.091, 0.215],
        [0.18, 0.552, z, 0.093, 0.18],
        [0.228, 0.67, z, 0.083, 0.177],
        [0.264, 0.736, z, 0.075, 0.205],
        [0.294, 0.789, z, 0.057, 0.204],
        [0.311, 0.826, z, 0.049, 0.171],
        [0.328, 0.846, z, 0.038, 0.063],
      ]),
    )
    add(
      suede,
      upholstery([
        [0.057, 0.361, z, 0.015, 0.109],
        [0.093, 0.56, z, 0.018, 0.111],
        [0.14, 0.669, z, 0.016, 0.101],
        [0.179, 0.731, z, 0.018, 0.11],
        [0.22, 0.778, z, 0.015, 0.078],
        [0.247, 0.794, z, 0.011, 0.039],
      ]),
    )
    for (const side of [-1, 1]) {
      const s = (d: number) => z + side * d
      add(
        hide,
        upholstery([
          [-0.07, 0.27, s(0.163), 0.19, 0.044],
          [-0.03, 0.37, s(0.152), 0.247, 0.065],
          [0.036, 0.422, s(0.166), 0.151, 0.057],
          [0.083, 0.487, s(0.16), 0.119, 0.05],
          [0.131, 0.576, s(0.148), 0.072, 0.042],
          [0.158, 0.622, s(0.151), 0.053, 0.025],
        ]),
      )
      line(seam, 0.0013, [
        [-0.219, 0.384, s(0.1)],
        [-0.106, 0.4, s(0.101)],
        [0.023, 0.419, s(0.11)],
        [0.065, 0.512, s(0.115)],
        [0.098, 0.602, s(0.116)],
        [0.15, 0.678, s(0.134)],
        [0.196, 0.735, s(0.169)],
        [0.25, 0.785, s(0.189)],
        [0.292, 0.83, s(0.152)],
      ])
      // Alcantara shoulder-belt eyelets and slim bright bezels.
      oval(chrome, [0.241, 0.785, s(0.096)], [0.014, 0.02, 0.039])
      oval(dark, [0.233, 0.784, s(0.096)], [0.017, 0.014, 0.033])
      line(
        chrome,
        0.009,
        [
          [0.314, 0.821, s(0.046)],
          [0.338, 0.911, s(0.046)],
        ],
        1,
      )
    }
    add(
      carbon,
      upholstery([
        [0.351, 0.851, z, 0.034, 0.056],
        [0.361, 0.899, z, 0.066, 0.119],
        [0.379, 0.993, z, 0.049, 0.099],
        [0.385, 1.014, z, 0.021, 0.066],
      ]),
    )
    add(
      hide,
      upholstery([
        [0.322, 0.851, z, 0.018, 0.049],
        [0.311, 0.866, z, 0.043, 0.1],
        [0.32, 0.904, z, 0.063, 0.12],
        [0.342, 0.978, z, 0.052, 0.103],
        [0.355, 1.003, z, 0.037, 0.081],
        [0.367, 1.011, z, 0.011, 0.039],
      ]),
    )
    line(seam, 0.00165, [
      [0.305, 0.879, z - 0.105],
      [0.261, 0.911, z - 0.057],
      [0.259, 0.924, z],
      [0.261, 0.911, z + 0.057],
      [0.305, 0.879, z + 0.105],
    ])
    oval(chrome, [0.268, 0.938, z], [0.003, 0.008, 0.026])
    for (let i = 0; i < 4; i++) {
      const x = 0.054 + i * 0.023
      line(
        dark,
        0.0026,
        [
          [x, 0.44 + i * 0.074, z - 0.096],
          [x - 0.008, 0.44 + i * 0.074, z],
          [x, 0.44 + i * 0.074, z + 0.096],
        ],
        4,
      )
    }
  }

  box(suede, [-0.173, 0.237, 0], [1.556, 0.032, 1.302])
  box(dark, [0.581, 0.49, 0], [0.056, 0.54, 1.258], 0.024)
  box(suede, [-0.936, 0.431, 0], [0.06, 0.42, 1.13])
  for (const side of [-1, 1]) {
    seat(side * 0.335)
    box(suede, [-0.082, 0.46, side * 0.639], [1.254, 0.437, 0.061], 0.026)
    box(hide, [-0.079, 0.542, side * 0.609], [1.145, 0.171, 0.039], 0.018)
    line(carbon, 0.026, [
      [0.455, 0.55, side * 0.59],
      [0.088, 0.485, side * 0.571],
      [-0.21, 0.481, side * 0.58],
      [-0.371, 0.537, side * 0.585],
    ])
    line(chrome, 0.009, [
      [-0.296, 0.604, side * 0.59],
      [-0.248, 0.58, side * 0.563],
      [-0.14, 0.593, side * 0.589],
    ])
  }
  // Curved dashboard brow follows the taper of the windscreen.
  add(
    suede,
    upholstery(
      [
        [-0.74, 0.43, 0, 0.083, 0.512],
        [-0.724, 0.56, 0, 0.151, 0.621],
        [-0.745, 0.641, 0, 0.193, 0.639],
        [-0.763, 0.682, 0, 0.184, 0.617],
        [-0.786, 0.716, 0, 0.134, 0.539],
        [-0.815, 0.724, 0, 0.079, 0.436],
      ],
      0.6,
    ),
  )
  box(hide, [-0.645, 0.573, -0.34], [0.168, 0.148, 0.433], 0.033)
  line(hide, 0.039, [
    [-0.625, 0.618, -0.592],
    [-0.57, 0.627, -0.442],
    [-0.565, 0.631, 0],
    [-0.58, 0.63, 0.491],
    [-0.63, 0.62, 0.6],
  ])
  line(seam, 0.0015, [
    [-0.625, 0.676, -0.562],
    [-0.603, 0.68, -0.41],
    [-0.589, 0.68, 0],
    [-0.603, 0.68, 0.41],
    [-0.625, 0.676, 0.562],
  ])

  // The titanium center stack leans rearward to meet the transmission tunnel.
  const tilt = 0.29
  box(carbon, [-0.541, 0.527, 0], [0.14, 0.377, 0.251], 0.043, tilt)
  box(chrome, [-0.477, 0.544, 0], [0.025, 0.291, 0.207], 0.012, tilt)
  box(dark, [-0.477, 0.615, 0], [0.018, 0.048, 0.156], 0.005, tilt)
  for (const side of [-1, 1]) {
    const z = side * 0.058
    disc(carbon, [-0.625, 0.695, z], 0.049, 0.117, 0.12)
    disc(chrome, [-0.553, 0.704, z], 0.045, 0.042, 0.12)
    disc(dark, [-0.532, 0.706, z], 0.039, 0.005, 0.12)
    rim(chrome, [-0.528, 0.706, z], 0.039, 0.004, 0.12)
    for (let j = -1; j <= 1; j++) box(suede, [-0.526, 0.706 + j * 0.014, z], [0.01, 0.003, 0.062], 0)
    disc(dark, [-0.42, 0.475, z], 0.022, 0.038, tilt)
    rim(chrome, [-0.407, 0.479, z], 0.021, 0.0025, tilt)
  }
  for (let i = -2; i <= 2; i++) {
    disc(dark, [-0.451, 0.56, i * 0.033], 0.009, 0.018, tilt)
    disc(i === 0 ? hide : chrome, [-0.437, 0.56, i * 0.033], 0.006, 0.017, tilt)
  }
  box(carbon, [-0.01, 0.305, 0], [1.075, 0.158, 0.181], 0.041)
  box(chrome, [-0.215, 0.379, 0], [0.222, 0.026, 0.132], 0.012)
  add(
    hide,
    upholstery([
      [-0.215, 0.389, 0, 0.065, 0.047],
      [-0.216, 0.409, 0, 0.058, 0.036],
      [-0.211, 0.439, 0, 0.036, 0.028],
      [-0.21, 0.471, 0, 0.021, 0.017],
    ]),
  )
  line(
    chrome,
    0.01,
    [
      [-0.21, 0.459, 0],
      [-0.206, 0.501, 0],
    ],
    1,
  )
  oval(chrome, [-0.205, 0.518, 0], [0.026, 0.031, 0.026])
  line(dark, 0.022, [
    [0.154, 0.378, 0.018],
    [0.041, 0.413, 0.018],
    [-0.018, 0.421, 0.018],
  ])

  // Four backlit dials and a three-spoke, slightly raked wheel.
  const driver = 0.335
  oval(carbon, [-0.583, 0.649, driver], [0.104, 0.094, 0.198])
  for (const side of [-1, 1]) {
    for (const outer of [true, false]) {
      const r = outer ? 0.032 : 0.049
      const z = driver + side * (outer ? 0.13 : 0.052)
      const x = outer ? -0.486 : -0.464
      disc(chrome, [x - 0.024, 0.651, z], r, 0.058)
      disc(dark, [x + 0.005, 0.651, z], r * 0.925, 0.004)
      rim(chrome, [x + 0.008, 0.651, z], r * 0.93, 0.0022)
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.57
        box(
          backlight,
          [x + 0.008, 0.651 + Math.cos(a) * r * 0.75, z + Math.sin(a) * r * 0.75],
          [0.001, 0.0035, 0.002],
          0,
        )
      }
      line(
        backlight,
        0.00145,
        [
          [x + 0.009, 0.651, z],
          [x + 0.009, 0.651 + r * 0.32, z + side * r * 0.53],
        ],
        1,
      )
    }
  }
  const center: Point = [-0.375, 0.657, driver]
  const rake = 0.25
  const wheel = (d: number, h: number, z: number): Point => [
    center[0] + d * Math.cos(rake) - h * Math.sin(rake),
    center[1] + d * Math.sin(rake) + h * Math.cos(rake),
    driver + z,
  ]
  disc(carbon, wheel(-0.063, 0, 0), 0.039, 0.139, rake)
  rim(suede, center, 0.153, 0.017, rake)
  for (const s of [-1, 1]) {
    const grip = Array.from({ length: 9 }, (_, j) =>
      wheel(0, 0.153 * Math.sin((j - 4) * 0.178), s * 0.153 * Math.cos((j - 4) * 0.178)),
    )
    line(hide, 0.0185, grip, 14)
    line(chrome, 0.012, [
      wheel(0.006, 0, s * 0.02),
      wheel(-0.008, 0.012, s * 0.078),
      wheel(0, 0.024, s * 0.148),
    ])
    box(suede, wheel(0.002, 0.012, s * 0.099), [0.02, 0.034, 0.025], 0.008, rake)
  }
  line(chrome, 0.014, [wheel(0, -0.025, 0), wheel(-0.01, -0.092, 0), wheel(0, -0.154, 0)])
  disc(chrome, center, 0.051, 0.036, rake)
  disc(carbon, wheel(0.021, 0, 0), 0.038, 0.012, rake)
  oval(chrome, wheel(0.028, 0, 0), [0.004, 0.008, 0.023])
  box(seam, wheel(0, 0.153, 0), [0.036, 0.035, 0.011], 0.005, rake)

  for (const [finish, pieces] of batches) {
    const geometry = mergeGeometries(pieces, false)
    const part = new THREE.Mesh(geometry, finish)
    part.name = 'Cockpit / ' + (finish.name || 'Trim')
    cabin.add(part)
    for (const piece of pieces) piece.dispose()
  }
}
