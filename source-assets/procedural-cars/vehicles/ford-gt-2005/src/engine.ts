import * as T from 'three'
import { edgeY, edgeZ } from './shape'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, mix, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

// The transaxle, dry sump and airbox stay with the chassis when the rear clip rises.
export function createEngine(body: T.Group, { dark, seal }: Finish): void {
  type M = T.Material
  const group = new T.Group()
  group.name = 'Ford GT • 5.4L V8'
  body.add(group)
  let g = group
  function coat(name: string, rgb: number, metal: number, rough: number) {
    const m = mat(rgb, metal, rough)
    m.name = name
    return m
  }
  const block = coat('Modular V8 • alloy crankcase', 0x585c60, 0.54, 0.42)
  const casing = coat('Ricardo • six-speed transaxle', 0x8e8981, 0.56, 0.39)
  const fin = coat('Machined fins', 0xd1d4d6, 0.68, 0.28)
  const head = coat('Ford GT • blue cam covers', 0x0943b8, 0.51, 0.242)
  const plate = coat('Coil covers', 0x081d3a, 0.38, 0.35)
  const blower = coat('Lysholm • twin-screw supercharger', 0xb2b4b3, 0.58, 0.356)
  const polished = coat('Dry sump • stainless steel', 0xc8c5bf, 0.83, 0.214)
  const tanks = coat('Charge cooler • expansion tanks', 0xbcb9b3, 0.59, 0.29)
  const piping = coat('Hard lines', 0x90949b, 0.74, 0.28)
  const hot = coat('Stainless headers', 0x998570, 0.79, 0.38)
  const shield = coat('Thermal barrier', 0xc1b49e, 0.72, 0.406)
  const rubber = coat('EPDM • induction', 0x18191b, 0.02, 0.53)
  const polymer = coat('Ford GT • airbox', 0x24262a, 0.1, 0.47)
  const brace = coat('Ford GT • chassis braces', 0xc9cbcb, 0.65, 0.28)
  const frame = coat('Rear subframe', 0x77797d, 0.6, 0.366)
  const zinc = coat('Zinc fasteners', 0xb09d77, 0.75, 0.35)
  const yellow = coat('Service • yellow', 0xffcc00, 0.21, 0.38)
  const red = coat('Anodised couplings', 0xa92722, 0.65, 0.292)
  const spring = coat('Dampers', 0xe08918, 0.43, 0.285)
  function box(m: M, p: XYZ, d: XYZ, r = 0) {
    return add(g, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  }
  function cyl(m: M, p: XYZ, r: number, h: number, axis = 'y', n = 16, end = r) {
    const mesh = add(g, m.name, new T.CylinderGeometry(end, r, h, n), m, ...p)
    if (axis === 'x') mesh.rotation.z = -PI * 0.5
    if (axis === 'z') mesh.rotation.x = PI * 0.5
    return mesh
  }
  const yUp = V(0, 1, 0)
  function rod(m: M, a: XYZ, b: XYZ, r: number, sides = 10, end = r) {
    const dir = V(...b).sub(V(...a))
    const o = add(g, m.name, new T.CylinderGeometry(end, r, dir.length(), sides), m)
    o.position.copy(V(...a).lerp(V(...b), 0.5))
    o.quaternion.setFromUnitVectors(yUp, dir.normalize())
    return o
  }
  function beam(m: M, a: XYZ, b: XYZ, w: number, d: number, r = 0) {
    const dir = V(...b).sub(V(...a))
    const o = box(m, a, [w, d, dir.length()], r)
    o.position.lerp(V(...b), 0.5)
    o.quaternion.setFromUnitVectors(V(0, 0, 1), dir.normalize().multiplyScalar(dir.z < 0 ? -1 : 1))
    return o
  }
  function hose(m: M, r: number, ...points: XYZ[]) {
    return trace(
      g,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r > 0.024 ? 12 : 7,
      false,
      points.length * 3,
    )
  }
  function stud(x: number, y: number, z: number, r = 0.006) {
    cyl(block, [x, y, z], r * 1.27, 0.002, 'y', 10)
    cyl(fin, [x, y + 0.004, z], r, 0.006, 'y', 6)
  }
  function clamp(p: XYZ, r: number, axis = 'x') {
    cyl(fin, p, r + 0.0019, 0.013, axis, 24)
    const [x, y, z] = p
    cyl(zinc, [x, y + r + 0.002, z], 0.004, 0.017, axis === 'z' ? 'x' : 'z', 8)
  }
  const text = (
    name: string,
    value: string,
    w: number,
    h: number,
    bg: string,
    fg: string,
    font: string,
  ) => {
    const m = coat(name, 0xffffff, 0.23, 0.36)
    m.map = tex(w, h, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
      c.textBaseline = 'middle'
      c.font = font
      c.fillStyle = fg
      c.textAlign = 'center'
      c.fillText(value, w * 0.5, h * 0.538, w * 0.938)
    })
    return m
  }
  function badge(m: M, x: number, y: number, z: number, w: number, h: number, s = 1) {
    return patch(g, m.name, m, 1, 1, (u, v) => V(x + w * (u - 0.5) * s, y, z - h * (v - 0.5) * s))
  }
  function rearBadge(m: M, x: number, y: number, z: number, w: number, h: number) {
    return patch(g, m.name, m, 1, 1, (u, v) => V(x - h * (v - 0.5), y, z - w * (u - 0.5)))
  }
  const gt = text(
    'FORD GT • coil cover lettering',
    'F O R D   GT',
    640,
    96,
    '#081d3a',
    '#ecedef',
    '900 92px Arial',
  )
  const oil = text('Oil cap legend', 'OIL', 128, 64, '#1a1919', '#f9db03', '900 51px Arial')
  const warning = text('Pressure warning', 'CAUTION', 256, 64, '#1a1919', '#ffde12', '900 51px Arial')
  const tag = text(
    'Engine plate',
    '5.4L   DOHC   •   SUPERCHARGED',
    832,
    96,
    '#afb1b1',
    '#1f2226',
    '900 52px Arial',
  )
  const airbox = text(
    'Intake script',
    'F O R D   GT',
    768,
    128,
    '#222428',
    '#96989d',
    '900 112px Arial',
  )
  const label = text(
    'Assembly code',
    '5.4L    |  l llll II IIlll  Il llIll lI  |    V8',
    512,
    96,
    '#d1d3cf',
    '#25282c',
    'bold 36px Arial',
  )
  function chassis() {
    box(seal, [1.306, 0.162, 0], [1.494, 0.035, 1.105])
    box(rubber, [0.577, 0.466, 0], [0.045, 0.578, 1.228], 0.013)
    box(frame, [0.605, 0.709, 0], [0.057, 0.067, 1.19], 0.008)
    box(dark, [1.954, 0.393, 0], [0.093, 0.428, 1.061], 0.019)
    box(frame, [1.88, 0.468, 0], [0.047, 0.071, 1.082], 0.007)
    for (const s of [-1, 1]) {
      box(rubber, [1.27, 0.389, s * 0.554], [1.362, 0.43, 0.028], 0.011)
      box(dark, [0.781, 0.375, s * 0.517], [0.365, 0.37, 0.084], 0.022)
      box(frame, [1.278, 0.24, s * 0.451], [1.32, 0.084, 0.079], 0.007)
      box(frame, [1.196, 0.499, s * 0.484], [1.175, 0.062, 0.067], 0.007)
      beam(frame, [1.044, 0.523, s * 0.49], [1.35, 0.647, s * 0.433], 0.069, 0.06)
      beam(frame, [1.36, 0.648, s * 0.44], [1.8, 0.506, s * 0.487], 0.068, 0.059)
      // Double wishbones and CV boots.
      for (const d of [-1, 1]) {
        rod(frame, [1.355 + d * 0.18, 0.489, s * 0.465], [1.347, 0.479, s * 0.617], 0.022)
        rod(frame, [1.355 + d * 0.207, 0.249, s * 0.42], [1.364, 0.26, s * 0.617], 0.024)
      }
      cyl(dark, [1.355, 0.347, s * 0.403], 0.026, 0.49, 'z')
      for (let i = 0; i < 6; i++)
        cyl(rubber, [1.355, 0.347, s * (0.227 + i * 0.013)], 0.071 - 0.005 * i, 0.011, 'z')
      const a: XYZ = [1.35, 0.285, s * 0.577],
        b: XYZ = [1.35, 0.65, s * 0.408]
      rod(spring, a, b, 0.027)
      rod(fin, [1.35, 0.42, s * 0.515], b, 0.013)
      const coils = Array.from({ length: 103 }, (_, i) => {
        const t = i / 102,
          ang = t * PI * 13
        return V(
          1.35 + 0.042 * Math.cos(ang),
          0.35 + 0.238 * t + 0.018 * Math.sin(ang),
          s * (0.547 - 0.11 * t + 0.038 * Math.sin(ang)),
        )
      })
      trace(g, 'Coil spring', dark, 0.0066, coils, 5, false, 102)
      box(frame, [1.35, 0.654, s * 0.436], [0.123, 0.056, 0.124], 0.016)
      for (const d of [-1, 1]) stud(1.35 + d * 0.041, 0.683, s * 0.434, 0.009)
      box(frame, [1.766, 0.575, s * 0.433], [0.14, 0.15, 0.166], 0.02)
      box(polymer, [1.86, 0.507, s * 0.352], [0.17, 0.183, 0.197], 0.025)
    }
  }
  function drivetrain() {
    box(block, [0.938, 0.379, 0], [0.498, 0.325, 0.39], 0.028)
    box(casing, [0.934, 0.247, 0], [0.46, 0.083, 0.272], 0.023)
    box(blower, [0.956, 0.545, 0], [0.464, 0.183, 0.285], 0.03)
    cyl(casing, [1.262, 0.366, 0], 0.197, 0.236, 'x', 32, 0.145)
    cyl(frame, [1.173, 0.366, 0], 0.204, 0.018, 'x', 32, 0.195)
    box(casing, [1.523, 0.344, 0], [0.412, 0.28, 0.317], 0.054)
    cyl(casing, [1.355, 0.349, 0], 0.134, 0.421, 'z', 20)
    for (let i = 0; i < 7; i++) {
      const x = 1.398 + 0.048 * i
      box(casing, [x, 0.348, 0], [0.009, 0.289, 0.323], 0.004)
    }
    for (const s of [-1, 1]) {
      cyl(block, [1.355, 0.349, s * 0.21], 0.111, 0.034, 'z', 16)
      cyl(fin, [1.355, 0.349, s * 0.226], 0.096, 0.01, 'z', 20)
      box(casing, [1.535, 0.407, s * 0.154], [0.42, 0.031, 0.031])
      for (let i = 0; i < 5; i++) stud(1.405 + i * 0.064, 0.427, s * 0.151)
      cyl(casing, [1.736, 0.346, s * 0.071], 0.077, 0.104, 'x', 16, 0.052)
      // Tubular primaries merge under the heat shields at each bank.
      for (let i = 0; i < 4; i++) {
        const x = 0.777 + 0.098 * i
        hose(
          hot,
          0.023,
          [x, 0.483, s * 0.25],
          [x + 0.025, 0.438, s * 0.337],
          [x + 0.062, 0.397 - i * 0.029, s * 0.386],
          [1.15, 0.391 - i * 0.034, s * (0.338 + i * 0.016)],
          [1.307, 0.383, s * 0.307],
        )
      }
      hose(
        hot,
        0.047,
        [1.264, 0.371, s * 0.314],
        [1.4, 0.398, s * 0.317],
        [1.645, 0.419, s * 0.323],
        [1.764, 0.476, s * 0.273],
        [1.902, 0.475, s * 0.094],
      )
      cyl(shield, [1.528, 0.418, s * 0.322], 0.083, 0.245, 'x')
      for (let i = 0; i < 6; i++) cyl(hot, [1.444 + i * 0.03, 0.418, s * 0.322], 0.085, 0.007, 'x')
      box(shield, [1.157, 0.501, s * 0.352], [0.382, 0.032, 0.148], 0.013).rotation.x = -s * 0.23
    }
    box(shield, [1.891, 0.415, 0], [0.17, 0.168, 0.51], 0.045)
    for (const d of [-1, 1]) box(hot, [1.891, 0.415, d * 0.193], [0.177, 0.175, 0.022], 0.01)
  }
  function cylinderHead(s: number) {
    const bank = new T.Group()
    group.add(bank)
    bank.position.set(0.944, 0.616, s * 0.221)
    bank.rotation.x = s * 0.642
    g = bank
    box(block, [0, -0.123, 0], [0.455, 0.189, 0.214], 0.019)
    box(casing, [0, -0.053, 0], [0.473, 0.096, 0.232], 0.022)
    box(seal, [0, -0.005, 0], [0.48, 0.013, 0.228], 0.006)
    box(head, [0, 0.008, 0], [0.482, 0.019, 0.235], 0.008)
    box(head, [0, 0.039, 0], [0.467, 0.065, 0.22], 0.027)
    box(head, [-0.189, 0.038, 0], [0.102, 0.089, 0.224], 0.021)
    for (const d of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = -0.21 + i * 0.084
        cyl(head, [x, 0.028, d * 0.108], 0.014, 0.028, 'y', 10)
        stud(x, 0.043, d * 0.108, 0.005)
      }
      for (let i = 0; i < 3; i++) {
        box(head, [0.015, 0.071, d * (0.058 + 0.012 * i)], [0.374, 0.008, 0.005])
      }
      box(fin, [0.024, 0.075, d * 0.04], [0.354, 0.005, 0.006])
      for (let i = 0; i < 4; i++) {
        const x = -0.122 + i * 0.096
        cyl(head, [x, 0.067, d * 0.081], 0.016, 0.012, 'y', 12)
        stud(x, 0.073, d * 0.081, 0.0055)
      }
    }
    box(plate, [0.024, 0.074, 0], [0.352, 0.012, 0.073], 0.004)
    badge(gt, 0.023, 0.0803, 0, 0.28, 0.047, s)
    for (const d of [-1, 1]) stud(0.024 + 0.162 * d, 0.081, 0, 0.006)
    if (s === -1) {
      cyl(rubber, [-0.192, 0.097, -0.029], 0.039, 0.034, 'y', 20)
      cyl(polymer, [-0.192, 0.116, -0.029], 0.042, 0.019, 'y', 24)
      box(dark, [-0.192, 0.128, -0.029], [0.076, 0.01, 0.031], 0.004)
      badge(oil, -0.192, 0.1334, -0.029, 0.039, 0.019, s)
    }
    g = group
  }
  function compressor() {
    // Water-to-air intercooler, flange and the two lobes of the screw housing.
    box(block, [0.951, 0.625, 0], [0.422, 0.074, 0.327], 0.02)
    box(blower, [0.947, 0.659, 0], [0.433, 0.029, 0.34], 0.008)
    box(plate, [0.947, 0.675, 0], [0.424, 0.006, 0.301])
    box(fin, [0.95, 0.683, 0], [0.43, 0.012, 0.304], 0.005)
    for (const s of [-1, 1]) {
      cyl(blower, [0.94, 0.727, s * 0.056], 0.079, 0.335, 'x', 36)
      box(blower, [0.943, 0.697, s * 0.11], [0.35, 0.038, 0.068], 0.013)
      for (let i = 0; i < 6; i++) {
        stud(0.777 + i * 0.066, 0.715, s * 0.135, 0.006)
      }
      // The ribs trace the casing section rather than a flat lid.
      for (let j = 0; j < 8; j++) {
        const x = 0.799 + j * 0.04
        patch(g, 'Cast rib', fin, 22, 6, (t, v) => {
          const a = mix(-0.32, 1.782, t),
            b = v * PI
          const radius = 0.078 + 0.008 * Math.sin(b)
          return V(
            x + 0.005 * Math.cos(b),
            0.727 + radius * Math.cos(a),
            s * (0.056 + radius * Math.sin(a)),
          )
        })
      }
      box(blower, [0.934, 0.8, s * 0.035], [0.325, 0.015, 0.012], 0.003)
      for (let i = 0; i < 3; i++) {
        const z = 0.082 + 0.011 * i
        const y = 0.727 + Math.sqrt(0.079 ** 2 - (z - 0.056) ** 2)
        box(fin, [0.946, y, s * z], [0.315, 0.008, 0.006])
      }
    }
    box(blower, [0.94, 0.752, 0], [0.334, 0.092, 0.113], 0.015)
    box(blower, [0.953, 0.803, 0], [0.331, 0.012, 0.056], 0.004)
    box(fin, [0.94, 0.81, 0], [0.23, 0.006, 0.044], 0.003)
    badge(tag, 0.94, 0.81335, 0, 0.194, 0.027)
    // Front drive snout and multi-rib belt.
    box(blower, [0.767, 0.734, 0], [0.044, 0.138, 0.264], 0.021)
    box(fin, [0.784, 0.739, 0], [0.011, 0.144, 0.273], 0.005)
    for (const s of [-1, 1]) {
      cyl(blower, [0.718, 0.734, s * 0.062], 0.039, 0.071, 'x', 24, 0.066)
      cyl(block, [0.68, 0.734, s * 0.062], 0.03, 0.018, 'x')
      for (let j = 0; j < 4; j++) {
        const a = (j + 0.5) * PI * 0.5
        cyl(
          fin,
          [0.738, 0.734 + 0.061 * Math.sin(a), s * 0.062 + 0.061 * Math.cos(a)],
          0.006,
          0.022,
          'x',
          6,
        )
      }
    }
    for (const [y, z, r] of [
      [0.734, -0.062, 0.055],
      [0.426, 0.052, 0.095],
      [0.555, -0.131, 0.052],
    ]) {
      cyl(polymer, [0.654, y, z], r, 0.042, 'x', 24)
      for (const d of [-1, 1]) cyl(frame, [0.654 + d * 0.019, y, z], r + 0.004, 0.005, 'x', 24)
      cyl(fin, [0.63, y, z], r * 0.74, 0.007, 'x', 24)
      cyl(block, [0.625, y, z], r * 0.61, 0.008, 'x', 24)
      cyl(zinc, [0.622, y, z], 0.014, 0.013, 'x', 6)
    }
    beam(rubber, [0.654, 0.75, -0.114], [0.654, 0.574, -0.176], 0.034, 0.007)
    beam(rubber, [0.654, 0.755, -0.012], [0.654, 0.454, 0.139], 0.034, 0.007)
    // Tapered plenum on the gearbox side, throttle casting, cable quadrant and return spring.
    box(blower, [1.118, 0.729, 0], [0.069, 0.125, 0.239], 0.02)
    box(blower, [1.174, 0.731, 0], [0.133, 0.117, 0.166], 0.033)
    box(fin, [1.219, 0.724, 0], [0.017, 0.135, 0.186], 0.008)
    box(casing, [1.25, 0.726, 0], [0.053, 0.113, 0.163], 0.022)
    for (const d of [-1, 1]) {
      box(fin, [1.167, 0.786, d * 0.044], [0.086, 0.009, 0.009], 0.003)
      box(fin, [1.17, 0.786, d * 0.017], [0.089, 0.01, 0.009], 0.003)
      stud(1.112, 0.795, d * 0.042, 0.004)
      stud(0.94 + d * 0.108, 0.813, 0, 0.004)
    }
    cyl(polymer, [1.248, 0.725, -0.101], 0.042, 0.034, 'z')
    cyl(block, [1.247, 0.725, 0.114], 0.037, 0.056, 'z')
    cyl(zinc, [1.247, 0.725, 0.147], 0.033, 0.008, 'z', 20)
    cyl(fin, [1.247, 0.725, 0.154], 0.016, 0.012, 'z', 8)
    for (let i = 0; i < 9; i++) cyl(zinc, [1.184 + i * 0.009, 0.754, 0.137], 0.012, 0.005, 'x', 10)
    hose(
      rubber,
      0.006,
      [1.251, 0.754, 0.138],
      [1.19, 0.746, 0.19],
      [1.16, 0.71, 0.265],
      [0.997, 0.698, 0.377],
      [0.635, 0.684, 0.425],
    )
    for (const s of [-1, 1]) {
      stud(1.113, 0.794, s * 0.087)
      stud(1.219, 0.791, s * 0.068)
      hose(
        rubber,
        0.011,
        [1.257, 0.721, s * 0.102],
        [1.299, 0.688, s * 0.194],
        [1.354, 0.657, s * 0.217],
        [1.384, 0.618, s * 0.31],
      )
    }
  }
  function intake() {
    // Smoothly transition from round throttle boot to the flat panel filter housing.
    patch(g, 'Intake bellows', rubber, 60, 36, (u, v) => {
      const flare = u * u * u
      const r = 0.059 + 0.014 * u + 0.003 * Math.cos(u * 20 * PI)
      const a = v * 2 * PI
      return V(
        1.268 + 0.211 * u,
        0.723 - 0.025 * u + Math.sin(a) * r,
        Math.cos(a) * (r + 0.029 + 0.088 * flare),
      )
    })
    for (const [x, y, w, h] of [
      [1.292, 0.72, 0.095, 0.066],
      [1.425, 0.704, 0.143, 0.077],
    ]) {
      const strap = add(
        g,
        polished.name,
        new T.CylinderGeometry(1, 1, 0.017, 40, 1, true),
        polished,
        x,
        y,
        0,
      )
      strap.scale.set(h, 0.999, w)
      strap.rotation.z = -PI * 0.5
      cyl(fin, [x, y + h, 0], 0.007, 0.032, 'z', 12)
      box(block, [x, y + h, -0.02], [0.024, 0.014, 0.009])
    }
    box(rubber, [1.592, 0.618, 0], [0.316, 0.144, 0.663], 0.027)
    box(polymer, [1.605, 0.697, 0], [0.32, 0.127, 0.703], 0.038)
    box(polymer, [1.641, 0.75, 0], [0.221, 0.057, 0.655], 0.023)
    box(dark, [1.606, 0.675, 0], [0.338, 0.012, 0.717], 0.005)
    box(polymer, [1.468, 0.697, 0], [0.082, 0.153, 0.362], 0.032)
    box(polymer, [1.641, 0.779, 0], [0.087, 0.008, 0.306], 0.004)
    rearBadge(airbox, 1.641, 0.7833, 0, 0.245, 0.042)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        box(rubber, [1.636, 0.78, s * (0.17 + i * 0.024)], [0.147, 0.011, 0.008], 0.004)
        box(polymer, [1.504, 0.754, s * (0.186 + i * 0.022)], [0.081, 0.012, 0.009])
      }
      for (const x of [1.49, 1.715]) {
        box(frame, [x, 0.671, s * 0.352], [0.039, 0.064, 0.023], 0.004)
        box(fin, [x, 0.68, s * 0.365], [0.028, 0.043, 0.007])
        box(dark, [x, 0.68, s * 0.37], [0.015, 0.026, 0.007])
      }
      hose(
        polymer,
        0.054,
        [1.616, 0.626, s * 0.245],
        [1.643, 0.621, s * 0.379],
        [1.562, 0.535, s * 0.455],
        [1.443, 0.481, s * 0.458],
      )
      box(rubber, [1.799, 0.62, s * 0.208], [0.092, 0.084, 0.153], 0.017)
    }
    rearBadge(label, 1.706, 0.7791, 0.068, 0.088, 0.019)
    box(frame, [1.806, 0.643, 0], [0.062, 0.041, 0.823], 0.006)
    for (let i = 0; i < 5; i++) stud(1.805, 0.665, -0.36 + i * 0.18, 0.007)
  }
  function ancillaries() {
    for (const s of [-1, 1]) {
      // Fuel rail hardware, injectors, hard lines and paired wiring looms.
      cyl(fin, [0.938, 0.71, s * 0.17], 0.014, 0.396, 'x', 12)
      for (const x of [0.751, 1.125]) {
        cyl(zinc, [x, 0.71, s * 0.17], 0.018, 0.024, 'x', 6)
        cyl(head, [x - 0.012, 0.71, s * 0.17], 0.018, 0.009, 'x', 12)
      }
      for (let i = 0; i < 4; i++) {
        const x = 0.792 + i * 0.097
        rod(rubber, [x, 0.674, s * 0.187], [x, 0.719, s * 0.183], 0.015, 8)
        box(polymer, [x, 0.722, s * 0.183], [0.029, 0.029, 0.021], 0.005)
        box(block, [x, 0.737, s * 0.184], [0.024, 0.003, 0.011])
        hose(
          rubber,
          0.004,
          [x, 0.723, s * 0.19],
          [x - 0.012, 0.747, s * 0.203],
          [x - 0.057, 0.734, s * 0.188],
        )
      }
      hose(
        rubber,
        0.011,
        [0.612, 0.644, s * 0.228],
        [0.706, 0.694, s * 0.193],
        [0.789, 0.731, s * 0.196],
        [1, 0.732, s * 0.193],
        [1.104, 0.726, s * 0.193],
        [1.223, 0.637, s * 0.26],
        [1.365, 0.546, s * 0.314],
      )
      hose(
        piping,
        0.006,
        [0.678, 0.624, s * 0.348],
        [0.692, 0.685, s * 0.189],
        [0.732, 0.71, s * 0.17],
        [0.753, 0.71, s * 0.17],
      )
      for (let i = 0; i < 3; i++) {
        const r = i * 0.019
        hose(
          piping,
          0.005,
          [0.589, 0.612 + r, s * 0.233],
          [0.665, 0.644 + r, s * 0.381],
          [0.878, 0.653 + r, s * 0.412],
          [1.121, 0.537 + r, s * 0.389],
          [1.36, 0.526 + r, s * 0.378],
          [1.642, 0.521 + r, s * 0.481],
          [1.789, 0.587 + r, s * 0.434],
        )
      }
      hose(
        rubber,
        0.018,
        [0.601, 0.704, s * 0.29],
        [0.675, 0.741, s * 0.286],
        [0.711, 0.711, s * 0.332],
        [0.737, 0.66, s * 0.338],
      )
      clamp([0.658, 0.737, s * 0.282], 0.019)
      hose(
        rubber,
        0.022,
        [1.117, 0.623, s * 0.278],
        [1.196, 0.635, s * 0.287],
        [1.289, 0.514, s * 0.353],
        [1.295, 0.475, s * 0.453],
      )
    }
    // PCV lines and electrical connectors on the throttle linkage.
    for (const s of [-1, 1]) {
      hose(
        rubber,
        0.007,
        [1.065, 0.674, s * 0.19],
        [1.156, 0.678, s * 0.208],
        [1.202, 0.713, s * 0.208],
        [1.271, 0.675, s * 0.238],
        [1.356, 0.604, s * 0.236],
        [1.503, 0.517, s * 0.281],
      )
      hose(
        piping,
        0.005,
        [1.21, 0.639, s * 0.154],
        [1.319, 0.617, s * 0.186],
        [1.38, 0.548, s * 0.185],
        [1.562, 0.518, s * 0.207],
      )
      box(polymer, [1.145, 0.687, s * 0.187], [0.045, 0.037, 0.047], 0.006)
      box(frame, [1.136, 0.706, s * 0.187], [0.009, 0.003, 0.031])
      box(block, [1.153, 0.708, s * 0.187], [0.012, 0.006, 0.036])
      cyl(rubber, [1.309, 0.644, s * 0.131], 0.027, 0.103, 'y', 18)
      cyl(frame, [1.309, 0.692, s * 0.131], 0.029, 0.012, 'y', 18)
      cyl(zinc, [1.309, 0.703, s * 0.131], 0.016, 0.013, 'y', 12)
      hose(
        rubber,
        0.007,
        [1.309, 0.708, s * 0.131],
        [1.342, 0.724, s * 0.169],
        [1.414, 0.724, s * 0.184],
        [1.519, 0.706, s * 0.222],
      )
      for (let j = 0; j < 4; j++) {
        box(dark, [1.264 + j * 0.029, 0.553, s * 0.095], [0.015, 0.038, 0.064])
      }
    }
    // Dry-sump reservoir on the driver's side.
    const x = 1.143,
      z = 0.446
    cyl(polished, [x, 0.61, z], 0.084, 0.246, 'y', 32)
    for (const y of [0.537, 0.647, 0.73]) cyl(frame, [x, y, z], 0.088, 0.013, 'y', 32)
    cyl(polished, [x, 0.745, z], 0.084, 0.027, 'y', 32, 0.063)
    cyl(rubber, [x, 0.763, z], 0.04, 0.016, 'y', 22)
    cyl(polymer, [x, 0.777, z], 0.047, 0.018, 'y', 28)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      cyl(polymer, [x + 0.045 * Math.cos(a), 0.777, z + 0.045 * Math.sin(a)], 0.005, 0.017, 'y', 6)
    }
    box(rubber, [x, 0.786, z], [0.082, 0.008, 0.027], 0.004)
    badge(oil, x, 0.791, z, 0.042, 0.018)
    for (const a of [-1, 1]) {
      cyl(head, [x + a * 0.09, 0.696, z], 0.026, 0.035, 'x', 6)
      cyl(red, [x + a * 0.11, 0.696, z], 0.022, 0.017, 'x', 12)
      hose(
        rubber,
        0.017,
        [x + a * 0.113, 0.696, z],
        [x + a * 0.154, 0.696, z],
        [x + a * 0.204, 0.667, 0.384],
        [x + a * 0.214, 0.563, 0.338],
      )
    }
    cyl(zinc, [0.807, 0.622, 0.374], 0.009, 0.119)
    cyl(yellow, [0.807, 0.688, 0.374], 0.012, 0.03)
    add(
      g,
      yellow.name,
      new T.TorusGeometry(0.019, 0.005, 7, 20),
      yellow,
      0.807,
      0.714,
      0.374,
    ).rotation.x = 0.39
    // Separate coolant circuits.
    for (const x of [0.892, 1.106]) {
      const z = -0.455
      box(tanks, [x, 0.664, z], [0.191, 0.145, 0.154], 0.029)
      box(frame, [x, 0.684, z], [0.194, 0.007, 0.158], 0.003)
      box(tanks, [x, 0.733, z], [0.165, 0.025, 0.125], 0.012)
      cyl(tanks, [x, 0.753, z], 0.045, 0.031)
      cyl(polymer, [x, 0.773, z], 0.044, 0.024, 'y', 24)
      cyl(rubber, [x, 0.782, z], 0.037, 0.012, 'y', 24)
      badge(warning, x, 0.7882, z, 0.062, 0.016, -1)
      for (let j = 0; j < 14; j++) {
        const a = (PI * j) / 7
        cyl(polymer, [x + 0.042 * Math.sin(a), 0.771, z + 0.042 * Math.cos(a)], 0.004, 0.021, 'y', 7)
      }
      for (const d of [-1, 1]) stud(x + 0.059 * d, 0.746, z - 0.034, 0.004)
      cyl(yellow, [x + 0.058, 0.746, z + 0.029], 0.009, 0.015)
      hose(
        rubber,
        0.011,
        [x + 0.051, 0.698, -0.38],
        [x + 0.064, 0.717, -0.34],
        [x + 0.1, 0.698, -0.323],
        [x + 0.105, 0.61, -0.352],
      )
      clamp([x + 0.054, 0.699, -0.372], 0.011, 'z')
    }
    hose(
      rubber,
      0.012,
      [0.794, 0.704, -0.426],
      [0.737, 0.706, -0.426],
      [0.686, 0.714, -0.364],
      [0.697, 0.727, -0.171],
      [0.766, 0.72, -0.121],
    )
    hose(
      rubber,
      0.015,
      [1.197, 0.694, -0.418],
      [1.257, 0.692, -0.415],
      [1.297, 0.63, -0.374],
      [1.307, 0.559, -0.36],
    )
  }
  function quarterLiners() {
    const pan = coat('Rear quarter • inner liner', 0x1d2024, 0.17, 0.52)
    for (const s of [-1, 1]) {
      const railHeight = (x: number) => edgeY(x) - 0.032
      const panPoint = (x: number, w: number) => {
        const y = railHeight(x) - 0.009 * Math.sin(w * PI)
        return V(x, y, s * mix(0.561, edgeZ(x) - 0.001, w))
      }
      patch(g, 'Inner wing', pan, 94, 16, (u, v) => panPoint(mix(0.572, 1.84, u), v))
      patch(g, 'Inner return', pan, 94, 4, (u, v) => {
        const x = mix(0.572, 1.84, u)
        return V(x, mix(0.52, railHeight(x), v), s * 0.561)
      })
      patch(g, 'Outer return', rubber, 96, 4, (u, v) => {
        const x = mix(0.572, 1.84, u)
        return V(x, mix(railHeight(x), edgeY(x) - 0.018, v), s * (edgeZ(x) - 0.002))
      })
      for (const x of [0.572, 1.84])
        patch(g, 'Liner closure', pan, 20, 4, (u, v) => panPoint(x, u).add(V(0, -0.112 * v, 0)))
      // Pressed stiffening beads across the wheel tubs.
      for (const w of [0.21, 0.34, 0.47, 0.6, 0.73]) {
        patch(g, 'Pressed bead', polymer, 38, 10, (u, v) => {
          const x = mix(0.978, 1.684, u)
          const rise = 0.011 * Math.min(1, 12 * u, 12 * (1 - u)) * Math.sin(v * PI)
          return panPoint(x, w + 0.052 * (2 * v - 1)).add(V(0, rise - 0.001, 0))
        })
      }
      for (const x of [0.625, 0.926, 1.13, 1.341, 1.61, 1.775]) {
        const p = panPoint(x, 0.905)
        cyl(dark, [p.x, p.y + 0.001, p.z], 0.013, 0.005, 'y', 12)
        stud(p.x, p.y + 0.004, p.z, 0.005)
      }
      for (const w of [0.034, 0.964]) {
        const pts = Array.from({ length: 16 }, (_, i) => panPoint(mix(0.58, 1.83, i / 15), w))
        trace(g, 'Panel edge seal', rubber, 0.007, pts, 6, false, 48)
      }
      const y = railHeight(0.75)
      box(polymer, [0.755, y - 0.011, s * 0.74], [0.255, 0.021, 0.232], 0.011).rotation.z = 0.128
      for (let j = 0; j < 6; j++) {
        const x = 0.679 + 0.03 * j
        box(dark, [x, railHeight(x) - 0.001, s * 0.739], [0.012, 0.018, 0.18], 0.005).rotation.z =
          0.225
      }
      box(
        frame,
        [1.762, railHeight(1.762) - 0.003, s * 0.688],
        [0.063, 0.015, 0.157],
        0.004,
      ).rotation.z = -0.146
      for (const d of [-1, 1]) stud(1.76, railHeight(1.76) + 0.004, s * (0.688 + 0.049 * d), 0.006)
    }
  }
  function braces() {
    for (const s of [-1, 1]) {
      const start: XYZ = [0.604, 0.767, s * 0.414]
      const end: XYZ = [1.446, 0.706, s * 0.281]
      const side: XYZ = [1.395, 0.685, s * 0.528]
      // Triangulated aluminium struts flank the blower and bridge the spring towers.
      beam(brace, start, end, 0.035, 0.041, 0.005)
      beam(brace, [0.603, 0.748, s * 0.55], side, 0.049, 0.053, 0.006)
      beam(brace, [1.246, 0.716, s * 0.314], side, 0.034, 0.042, 0.004)
      beam(frame, [1.436, 0.695, s * 0.281], [1.334, 0.543, s * 0.413], 0.038, 0.045)
      beam(brace, [1.378, 0.674, s * 0.524], [1.788, 0.62, s * 0.456], 0.052, 0.05, 0.006)
      box(brace, [0.604, 0.746, s * 0.451], [0.053, 0.072, 0.223], 0.006)
      box(brace, [1.407, 0.697, s * 0.469], [0.083, 0.042, 0.14], 0.008)
      for (const [x, y, z] of [start, end, side]) {
        box(brace, [x, y + 0.021, z], [0.052, 0.009, 0.054], 0.004)
        stud(x, y + 0.026, z, 0.009)
      }
      for (const z of [0.467, 0.526]) stud(0.604, 0.782, z * s, 0.008)
      stud(1.409, 0.719, s * 0.435, 0.008)
      const eye = add(
        g,
        frame.name,
        new T.TorusGeometry(0.024, 0.007, 6, 18),
        frame,
        1.401,
        0.725,
        0.454 * s,
      )
      eye.rotation.y = 0.5
      box(polymer, [0.7, 0.627, s * 0.479], [0.131, 0.125, 0.126], 0.014)
      for (let i = 0; i < 5; i++)
        box(dark, [0.7, 0.687, s * (0.443 + 0.017 * i)], [0.099, 0.009, 0.007])
      for (const x of [0.68, 0.985, 1.301, 1.645]) {
        const t = (x - 0.603) / 0.792
        if (x < 1.39) {
          const y = mix(0.748, 0.685, t),
            z = mix(0.55, 0.528, t) * s
          box(frame, [x, y, z], [0.014, 0.059, 0.056], 0.004)
          stud(x, y + 0.03, z, 0.005)
        }
      }
      box(plate, [1.567, 0.554, s * 0.48], [0.094, 0.074, 0.097], 0.008)
    }
  }
  chassis()
  drivetrain()
  cylinderHead(-1)
  cylinderHead(1)
  compressor()
  intake()
  ancillaries()
  braces()
  quarterLiners()
}
