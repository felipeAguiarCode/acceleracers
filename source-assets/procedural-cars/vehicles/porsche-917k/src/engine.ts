import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, PI, trace, V, type Finish, type XYZ } from './geometry'

const SHAFT_X = 0.566
const FAN_TOP = 0.677
const CENTERS = [0.284, 0.389, 0.494, 0.638, 0.743, 0.848]

function getMetals() {
  const finish = (name: string, colour: number, metalness: number, roughness: number) => {
    const surface = mat(colour, metalness, roughness)
    surface.name = name
    return surface
  }
  return {
    magnesium: finish('Type 912 • magnesium casting', 0x776e5c, 0.54, 0.41),
    iron: finish('Type 912 • crankcase', 0x4b4947, 0.64, 0.43),
    alloy: finish('Type 912 • turned aluminium', 0xd1cdbe, 0.75, 0.29),
    manifold: finish('Heat-stained headers', 0x988467, 0.61, 0.435),
    horn: finish('Intake trumpets', 0xb3a485, 0.77, 0.31),
    brass: finish('Cadmium fittings', 0xcc9e49, 0.75, 0.295),
    resin: finish('Fuel injection trays', 0xa87944, 0.218, 0.462),
    cream: finish('Cooling fan • GRP', 0xffe6a4, 0.097, 0.345),
    insulator: finish('Bakelite distributors', 0x9e351d, 0.135, 0.427),
    lead: finish('Ignition leads', 0xca3019, 0.04, 0.49),
    nylon: finish('Injector lines', 0xd7cdaf, 0.106, 0.37),
  }
}

// A pair of six-cylinder banks surrounds the central fan drive. The rotating
// impeller is a separate local-space assembly so its axis survives export.
export function createEngine(body: T.Group, f: Finish) {
  const { paint, dark, seal, chrome } = f
  const { magnesium, iron, alloy, manifold, horn, brass, resin, cream, insulator, lead, nylon } =
    getMetals()
  const fan = new T.Group()
  fan.name = 'Cooling_fan'
  fan.position.set(SHAFT_X, FAN_TOP, 0)
  body.add(fan)
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0, parent = body) =>
    add(parent, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  const cyl = (
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'x' | 'y' | 'z' = 'y',
    n = 16,
    top = r,
    parent = body,
  ) => {
    const mesh = add(parent, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'x') mesh.rotation.z = -PI / 2
    if (axis === 'z') mesh.rotation.x = PI / 2
    return mesh
  }
  function hose(m: Surface, r: number, ...controls: XYZ[]) {
    const path = controls.map((p) => V(...p))
    return trace(body, m.name, m, r, path, r > 0.01 ? 9 : 6, false, Math.max(7, path.length * 3 - 4))
  }
  function turned(parent: T.Group, m: Surface, origin: XYZ, profile: number[][], steps = 28) {
    const points = profile.map(([r, y]) => new T.Vector2(r, y))
    return add(parent, m.name, new T.LatheGeometry(points, steps), m, ...origin)
  }
  function nut(p: XYZ, size = 0.005, parent = body) {
    cyl(alloy, p, size * 1.24, 0.0018, 'y', 10, size * 1.24, parent)
    cyl(brass, [p[0], p[1] + 0.0028, p[2]], size, 0.0045, 'y', 6, size, parent)
  }
  function castings() {
    box(iron, [0.578, 0.26, 0], [0.672, 0.251, 0.205], 0.027)
    box(magnesium, [0.578, 0.35, 0], [0.657, 0.125, 0.241], 0.031)
    box(iron, [0.581, 0.141, 0], [0.57, 0.048, 0.196], 0.012)
    for (let i = 0; i < 10; i++) box(iron, [0.583, 0.119, 0.018 * (i - 4.5)], [0.505, 0.006, 0.007])
    for (let j = 0; j < 4; j++) {
      cyl(j === 1 ? dark : magnesium, [0.913 + j * 0.029, 0.275, 0], 0.131 - j * 0.003, 0.03, 'x', 28)
    }
    for (let j = 0; j < 10; j++) {
      const a = (j * 2 * PI) / 10
      cyl(alloy, [0.94, 0.275 + 0.13 * Math.sin(a), 0.13 * Math.cos(a)], 0.006, 0.054, 'x', 6)
    }
    for (let i = 0; i < 4; i++)
      cyl(i % 2 === 0 ? iron : magnesium, [0.24 + i * 0.148, 0.282, 0], 0.127, 0.042, 'x', 20)
    cyl(alloy, [0.24, 0.275, 0], 0.062, 0.021, 'x', 24)
    for (const side of [-1, 1]) {
      for (const x of CENTERS) {
        const barrelX = x + side * 0.006
        cyl(iron, [barrelX, 0.273, 0.178 * side], 0.048, 0.192, 'z', 18)
        for (let i = 0; i < 7; i++)
          cyl(magnesium, [barrelX, 0.273, (0.135 + i * 0.016) * side], 0.055, 0.006, 'z', 14)
        cyl(iron, [barrelX, 0.359, 0.265 * side], 0.039, 0.121, 'y', 12, 0.044)
        for (const y of [0.374, 0.398, 0.407])
          cyl(magnesium, [barrelX, y, 0.265 * side], 0.046, 0.004, 'y', 12)
      }
      box(iron, [0.566, 0.279, 0.306 * side], [0.657, 0.154, 0.124], 0.014)
      box(magnesium, [0.566, 0.279, 0.369 * side], [0.662, 0.202, 0.068], 0.013)
      for (const h of [0.225, 0.344]) {
        box(dark, [0.566, h, 0.406 * side], [0.657, 0.083, 0.028], 0.011)
        box(iron, [0.566, h, 0.424 * side], [0.655, 0.081, 0.037], 0.012)
        for (let i = 0; i < 4; i++)
          box(magnesium, [0.566, h + (0.016 * i - 0.024), 0.443 * side], [0.619, 0.007, 0.009])
        for (const x of CENTERS) {
          cyl(alloy, [x, h, 0.451 * side], 0.006, 0.009, 'z', 6)
        }
      }
      box(iron, [0.566, 0.31, 0.46 * side], [0.696, 0.018, 0.018], 0.004)
      for (const y of [0.276, 0.301]) cyl(alloy, [0.569, y, 0.461 * side], 0.007, 0.698, 'x', 10)
      for (const end of [-1, 1]) {
        const x = SHAFT_X + end * 0.323
        cyl(magnesium, [x, 0.309, 0.368 * side], 0.084, 0.023, 'x', 22)
        cyl(iron, [x + 0.012 * end, 0.309, 0.368 * side], 0.063, 0.011, 'x', 14)
        cyl(brass, [x + 0.019 * end, 0.309, 0.368 * side], 0.022, 0.009, 'x', 6)
      }
    }
    // Ribs at the case split and pump drives at the two ends of the crankcase.
    for (const end of [-1, 1]) {
      const x = SHAFT_X + 0.235 * end
      for (let i = 0; i < 3; i++) {
        box(iron, [x + end * 0.029 * i, 0.411, 0], [0.01, 0.009, 0.195])
        nut([x + end * 0.029 * i, 0.416, end * 0.066], 0.005)
      }
      cyl(magnesium, [x, 0.459, 0.059 * end], 0.051, 0.145, 'x', 20)
      cyl(iron, [x + end * 0.072, 0.459, 0.059 * end], 0.046, 0.033, 'x', 18)
      cyl(alloy, [x + end * 0.087, 0.459, 0.059 * end], 0.023, 0.019, 'x', 12)
      for (let i = 0; i < 8; i++) {
        const a = (PI * i) / 8
        box(
          iron,
          [x, 0.459 + 0.05 * Math.sin(a), end * 0.059 + 0.05 * Math.cos(a)],
          [0.111, 0.005, 0.007],
        ).rotation.x = -a
      }
      box(magnesium, [x, 0.432, 0.055 * end], [0.159, 0.053, 0.093], 0.008)
      const y = 0.506
      cyl(brass, [x, y, end * 0.059], 0.021, 0.021, 'y', 6)
      hose(
        dark,
        0.008,
        [x, y, 0.059 * end],
        [x + 0.026 * end, 0.536, 0.057 * end],
        [x + 0.075 * end, 0.536, 0.033 * end],
        [x + 0.089 * end, 0.494, -0.068 * end],
        [x + 0.056 * end, 0.439, -0.105 * end],
      )
      hose(
        alloy,
        0.004,
        [x, 0.509, 0.059 * end],
        [x, 0.525, 0.078 * end],
        [x, 0.511, 0.135 * end],
        [x + 0.051 * end, 0.477, 0.197 * end],
        [x + 0.049 * end, 0.452, 0.226 * end],
      )
      box(iron, [x + end * 0.079, 0.434, -0.026 * end], [0.017, 0.037, 0.033], 0.004)
      nut([x + end * 0.079, 0.453, -0.026 * end])
      for (const z of [-0.153, 0.153]) {
        hose(
          magnesium,
          0.009,
          [x - 0.082 * end, 0.44, 0],
          [x - 0.051 * end, 0.413, z],
          [x + 0.016 * end, 0.344, z * 1.5],
        )
      }
    }
    cyl(iron, [0.566, 0.445, 0], 0.097, 0.091, 'y', 26)
    cyl(magnesium, [0.566, 0.479, 0], 0.112, 0.04, 'y', 24)
    cyl(alloy, [0.566, 0.52, 0], 0.039, 0.12, 'y', 20)
  }

  function cooling() {
    const origin: XYZ = [SHAFT_X, FAN_TOP, 0]
    // The non-rotating moulding flares around the intake lip.
    turned(
      body,
      paint,
      origin,
      [
        [0.106, -0.184],
        [0.149, -0.149],
        [0.171, -0.121],
        [0.18, -0.093],
        [0.182, -0.012],
        [0.191, -0.009],
        [0.191, -0.005],
        [0.181, -0.002],
        [0.175, -0.012],
        [0.174, -0.023],
        [0.174, -0.11],
      ],
      80,
    )
    turned(
      body,
      cream,
      origin,
      [
        [0.179, -0.072],
        [0.179, -0.015],
        [0.183, -0.003],
        [0.18, 0.001],
        [0.176, 0.001],
        [0.174, -0.003],
        [0.172, -0.009],
        [0.172, -0.074],
      ],
      80,
    )
    for (const y of [0.581, 0.605, 0.631])
      turned(
        body,
        paint,
        [SHAFT_X, y, 0],
        [
          [0.176, -0.003],
          [0.185, -0.002],
          [0.185, 0.002],
          [0.174, 0.003],
        ],
        56,
      )
    cyl(dark, [SHAFT_X, 0.565, 0], 0.173, 0.008, 'y', 48)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      cyl(alloy, [SHAFT_X + 0.178 * Math.cos(a), 0.678, 0.178 * Math.sin(a)], 0.0029, 0.002, 'y', 8)
    }
    turned(
      fan,
      cream,
      [0, 0, 0],
      [
        [0.016, -0.093],
        [0.084, -0.093],
        [0.091, -0.061],
        [0.092, -0.019],
        [0.089, -0.009],
        [0.081, -0.003],
        [0.075, -0.002],
        [0.071, -0.002],
        [0.064, -0.006],
        [0.054, -0.021],
        [0.048, -0.031],
        [0.037, -0.036],
        [0.011, -0.037],
      ],
      64,
    )
    for (let i = 0; i < 6; i++) {
      const angle = (i * PI) / 3
      // Closed, twisted airfoil sections from the hub to the blade tips.
      patch(fan, 'Axial blade', cream, 28, 9, (u, v) => {
        const a = 2 * PI * u
        const w = Math.cos(a)
        const r = 0.088 + 0.082 * v
        const t = angle + 0.078 * v * v + (0.29 - 0.092 * v) * w + 0.021 * Math.sin(a)
        return V(r * Math.cos(t), -0.049 + 0.029 * w + 0.012 * v + 0.0025 * Math.sin(a), r * Math.sin(t))
      })
    }
    cyl(iron, [0, -0.027, 0], 0.048, 0.02, 'y', 36, 0.044, fan)
    cyl(alloy, [0, -0.015, 0], 0.042, 0.013, 'y', 42, 0.038, fan)
    cyl(dark, [0, -0.007, 0], 0.03, 0.005, 'y', 28, 0.03, fan)
    cyl(brass, [0, -0.005, 0], 0.019, 0.008, 'y', 6, 0.019, fan)
    cyl(chrome, [0, -0.001, 0], 0.009, 0.005, 'y', 14, 0.009, fan)
    box(alloy, [0, -0.0026, 0], [0.054, 0.004, 0.009], 0, fan).rotation.y = -0.65
    for (let i = 0; i < 6; i++) {
      const a = (PI * i) / 3
      nut([0.035 * Math.cos(a), -0.009, 0.035 * Math.sin(a)], 0.0035, fan)
    }
  }

  function induction(side: number) {
    const z = 0.265 * side
    const xOffset = side * 0.002
    // The runners mount on a thin, one-piece tray with actual circular openings.
    const tray = new T.Shape()
    const w = 0.335,
      h = 0.061,
      r = 0.037
    tray.moveTo(-w + r, -h)
    tray.lineTo(w - r, -h)
    tray.quadraticCurveTo(w, -h, w, -h + r)
    tray.lineTo(w, h - r)
    tray.quadraticCurveTo(w, h, w - r, h)
    tray.lineTo(-w + r, h)
    tray.quadraticCurveTo(-w, h, -w, h - r)
    tray.lineTo(-w, -h + r)
    tray.quadraticCurveTo(-w, -h, -w + r, -h)
    tray.closePath()
    for (const x of CENTERS) {
      const bore = new T.Path()
      bore.absarc(x - SHAFT_X, 0, 0.025, 0, 2 * PI, true)
      tray.holes.push(bore)
    }
    const flange = new T.ExtrudeGeometry(tray, {
      depth: 0.009,
      bevelSize: 0.002,
      bevelThickness: 0.002,
      bevelSegments: 1,
      curveSegments: 10,
    })
    flange.rotateX(-PI / 2)
    add(body, 'Intake plate', flange, resin, SHAFT_X + xOffset, 0.542, z)
    for (const [i, station] of CENTERS.entries()) {
      const x = station + xOffset
      cyl(iron, [x, 0.446, z], 0.032, 0.141, 'y', 14, 0.031)
      cyl(magnesium, [x, 0.507, z], 0.036, 0.022, 'y', 16)
      cyl(brass, [x, 0.525, z], 0.033, 0.011, 'y', 16)
      cyl(seal, [x, 0.535, z], 0.042, 0.008, 'y', 20)
      turned(
        body,
        horn,
        [x, 0, z],
        [
          [0.027, 0.536],
          [0.034, 0.554],
          [0.029, 0.561],
          [0.03, 0.572],
          [0.034, 0.578],
          [0.037, 0.581],
          [0.037, 0.583],
          [0.035, 0.585],
          [0.033, 0.584],
          [0.029, 0.58],
          [0.026, 0.574],
          [0.023, 0.558],
          [0.022, 0.543],
        ],
        28,
      )
      turned(
        body,
        iron,
        [x, 0, z],
        [
          [0.024, 0.551],
          [0.02, 0.527],
          [0.019, 0.513],
        ],
        22,
      )
      cyl(seal, [x, 0.518, z], 0.021, 0.005, 'y', 24)
      for (const sx of [-1, 1]) nut([x + sx * 0.031, 0.554, z + side * 0.027], 0.0038)
      const j = i < 3 ? 1 : -1
      const wireZ = z + 0.038 * side * j
      const wireX = x - 0.036
      cyl(seal, [wireX, 0.555, wireZ], 0.0095, 0.005)
      cyl(iron, [x + 0.036, 0.562, z], 0.009, 0.014, 'y', 10)
      cyl(brass, [x + 0.036, 0.574, z], 0.0075, 0.012, 'y', 6)
      cyl(alloy, [x + 0.036, 0.584, z], 0.005, 0.014, 'y', 8)
      hose(
        nylon,
        0.0029,
        [x + 0.036, 0.582, z],
        [x + 0.036, 0.6, z],
        [wireX + 0.059, 0.606, wireZ - 0.018 * side * j],
        [wireX + 0.033, 0.605, wireZ],
        [wireX + 0.003, 0.584, wireZ],
        [wireX, 0.555, wireZ],
      )
      hose(
        nylon,
        0.0024,
        [wireX, 0.542, wireZ],
        [wireX, 0.487, wireZ],
        [wireX, 0.45, 0.348 * side],
        [0.602 + 0.016 * i, 0.426, 0.389 * side],
        [0.602 + 0.016 * i, 0.405, 0.432 * side],
      )
    }
    for (const n of [-1, 1]) {
      box(brass, [SHAFT_X + xOffset, 0.546, z + n * 0.062], [0.598, 0.005, 0.004])
      box(resin, [SHAFT_X + xOffset, 0.55, z + n * 0.039], [0.012, 0.012, 0.041])
    }
    cyl(alloy, [SHAFT_X, 0.451, 0.334 * side], 0.006, 0.655, 'x', 12)
    cyl(magnesium, [SHAFT_X, 0.435, 0.337 * side], 0.004, 0.638, 'x', 10)
    for (let i = 0; i < 6; i++) {
      const x = CENTERS[i]
      box(iron, [x, 0.44, 0.315 * side], [0.011, 0.045, 0.05])
      cyl(brass, [x, 0.451, 0.34 * side], 0.009, 0.011, 'z', 8)
      cyl(alloy, [x, 0.451, 0.348 * side], 0.004, 0.007, 'z', 6)
    }
    box(iron, [0.641, 0.396, 0.42 * side], [0.175, 0.038, 0.078], 0.008)
    box(magnesium, [0.641, 0.416, 0.415 * side], [0.184, 0.014, 0.081], 0.005)
    cyl(brass, [0.686, 0.43, 0.418 * side], 0.033, 0.019, 'y', 24)
    cyl(iron, [0.686, 0.441, 0.418 * side], 0.025, 0.005, 'y', 20)
    nut([0.686, 0.445, 0.418 * side], 0.009)
    for (let j = 0; j < 4; j++) {
      const z0 = (0.382 + j * 0.017) * side
      hose(
        j === 0 ? alloy : nylon,
        0.0034,
        [0.634, 0.413, z0],
        [0.615, 0.46, z0],
        [0.53, 0.466, z0],
        [0.37, 0.463, z0],
        [0.307, 0.452, z0],
        [0.286, 0.406, z0],
      )
    }
  }

  function ignition(side: number) {
    const x = SHAFT_X + 0.224 * side,
      z = -0.105 * side
    cyl(magnesium, [x, 0.427, z], 0.044, 0.116, 'y', 18)
    cyl(brass, [x, 0.476, z], 0.056, 0.015, 'y', 22)
    cyl(insulator, [x, 0.512, z], 0.051, 0.066, 'y', 24, 0.048)
    cyl(brass, [x, 0.526, z], 0.005, 0.112, 'z', 8)
    for (let j = 0; j < 12; j++) {
      const ring = Math.floor(j / 6)
      const a = ((j + ring * 0.5) * PI) / 3
      const r = ring ? 0.024 : 0.04
      const dx = x + r * Math.cos(a),
        dz = z + r * Math.sin(a)
      cyl(insulator, [dx, 0.546, dz], 0.009, 0.023, 'y', 10)
      cyl(seal, [dx, 0.561, dz], 0.0074, 0.019, 'y', 10)
      const k = side < 0 ? j % 6 : 5 - (j % 6)
      const tx = CENTERS[k] + (ring ? 0.019 : -0.019)
      const y = 0.466 + 0.009 * (j % 3)
      const sx = -side
      const edge = x + 0.091 * side + (j % 6) * 0.004 * side
      const outlet = [tx, 0.384, sx * 0.401] as XYZ
      hose(
        ring ? dark : lead,
        0.0039,
        [dx, 0.566, dz],
        [dx + 0.012 * side, 0.58 + 0.002 * (j % 4), dz],
        [edge - 0.028 * side, 0.574 + 0.006 * ring, 0.14 * sx],
        [edge, 0.504, 0.179 * sx],
        [x, 0.488 + 0.004 * ring, sx * (0.178 + 0.013 * ring)],
        [tx - 0.032 * side, y + 0.009, sx * 0.225],
        [tx, y - 0.005, sx * 0.341],
        outlet,
      )
      cyl(seal, outlet, 0.007, 0.035, 'y', 8)
    }
    nut([x, 0.544, z], 0.009)
    for (let j = 0; j < 2; j++) {
      const bootX = x + side * 0.045
      box(iron, [bootX, 0.522, z + (0.015 - 0.03 * j)], [0.013, 0.047, 0.01])
    }
  }

  function exhaust(side: number) {
    // Two groups of three primaries feed one collector on each bank.
    for (let j = 0; j < 6; j++) {
      const x = CENTERS[j]
      const second = j >= 3
      const row = j % 3
      const dest = second ? 0.961 : 0.687
      const lateral = second ? 0.327 : 0.22
      const zTarget = lateral + 0.026 * (row - 1)
      cyl(iron, [x, 0.193, side * 0.316], 0.033, 0.025, 'y', 12)
      cyl(alloy, [x, 0.183, side * 0.316], 0.027, 0.011, 'y', 12)
      hose(
        manifold,
        0.018,
        [x, 0.193, 0.316 * side],
        [x, 0.168, 0.316 * side],
        [x + 0.019, 0.142, zTarget * side],
        [mix(x, dest, 0.61), 0.141 + 0.006 * row, zTarget * side],
        [dest - 0.047, 0.154 + 0.017 * (row === 1 ? 1 : 0), side * zTarget],
        [dest, 0.159, lateral * side],
      )
      if (row === 0) {
        hose(
          manifold,
          0.03,
          [dest - 0.036, 0.161, side * lateral],
          [dest + 0.014, 0.161, side * lateral],
          [1.017, 0.162, side * (second ? 0.296 : 0.22)],
          [1.067, 0.166, side * 0.252],
        )
        cyl(iron, [dest, 0.161, lateral * side], 0.033, 0.014, 'x', 16)
      }
    }
    cyl(manifold, [1.056, 0.166, 0.252 * side], 0.036, 0.1, 'x', 24, 0.039)
    cyl(alloy, [1.085, 0.166, 0.252 * side], 0.04, 0.014, 'x', 20)
  }
  castings()
  cooling()
  for (const side of [-1, 1]) {
    induction(side)
    ignition(side)
    exhaust(side)
  }
  return { fan }
}
