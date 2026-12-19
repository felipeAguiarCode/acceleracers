import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, mix, spline, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal }: Finish) {
  const alloy = mat(0xb8b7ae, 0.65, 0.39),
    iron = mat(0x65686b, 0.61, 0.38)
  const cast = mat(0x36383a, 0.38, 0.43),
    zinc = mat(0xc2a06e, 0.69, 0.36),
    ignition = mat(0xd4462a, 0.09, 0.44),
    ochre = mat(0xf6a413, 0.19, 0.34)
  alloy.name = '930 • magnesium fan'
  iron.name = 'Flat six • steel'
  cast.name = 'Intercooler casting'
  zinc.name = 'Plated fittings'
  ignition.name = 'Ignition harness'
  ochre.name = 'Oil filler'
  type Surface = T.Material
  function box(m: Surface, p: XYZ, d: XYZ, r = 0, root = body) {
    return add(root, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  }
  function cyl(m: Surface, p: XYZ, r: number, h: number, axis: 'X' | 'Y' | 'Z' = 'X', segments = 20) {
    const o = add(body, m.name, new T.CylinderGeometry(r, r, h, segments), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function tube(m: Surface, r: number, ...points: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r > 0.015 ? 12 : 6,
      false,
      Math.max(5, points.length * 3),
    )
  }
  function ring(m: Surface, x: number, y: number, z: number, r: number, s: number) {
    return add(body, m.name, new T.TorusGeometry(r, s, 7, 44), m, x, y, z).rotateY(PI / 2)
  }
  function nut(x: number, y: number, z: number, r = 0.007) {
    cyl(zinc, [x, y, z], r, 0.009, 'X', 6)
  }
  function tag(p: XYZ, w: number, h: number, label: string, color: string) {
    const sticker = mat(0xffffff, 0.23, 0.48)
    sticker.name = label
    sticker.map = tex(256, 128, (c) => {
      c.fillStyle = color
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#201f20'
      c.strokeStyle = '#201f20'
      c.lineWidth = 3
      c.strokeRect(6, 6, 244, 116)
      c.font = 'bold 29px Arial, sans-serif'
      c.fillText(label, 16, 41, 224)
      for (let i = 0; i < 5; i++) {
        c.fillRect(17, 53 + i * 12, i === 4 ? 61 : 87, 5)
        c.fillRect(123, 53 + i * 12, i === 3 ? 86 : 112, 5)
      }
    })
    patch(body, label, sticker, 1, 1, (u, v) => V(p[0] + (0.5 - v) * h, p[1], p[2] + (0.5 - u) * w))
  }
  function compartment() {
    const sill = [
      [1.364, 0.893],
      [1.392, 0.896],
      [1.6, 0.815],
      [1.83, 0.712],
      [2, 0.645],
      [2.067, 0.575],
    ]
    box(seal, [1.73, 0.255, 0], [0.731, 0.02, 1.074])
    box(dark, [1.376, 0.574, 0], [0.024, 0.635, 1.078])
    box(paint, [1.379, 0.885, 0], [0.029, 0.022, 1.076], 0.004)
    for (const s of [-1, 1]) {
      patch(body, 'Side pan', seal, 28, 5, (u, v) => {
        const x = mix(1.365, 2.067, u)
        return V(x, mix(0.247, spline(sill, x), v), s * (0.467 + 0.072 * v))
      })
      patch(body, 'Deck return', paint, 28, 3, (u, v) => {
        const x = mix(1.365, 2.067, u)
        return V(x, spline(sill, x) - 0.011 * v, s * (0.539 - 0.026 * v))
      })
      box(dark, [1.713, 0.318, s * 0.438], [0.641, 0.089, 0.112], 0.014)
    }
    box(dark, [2.046, 0.417, 0], [0.042, 0.302, 1.066], 0.007)
    box(paint, [2.024, 0.554, 0], [0.089, 0.044, 1.073], 0.006)
    box(iron, [2.024, 0.577, 0], [0.073, 0.003, 0.114], 0.001)
    cyl(zinc, [2.024, 0.581, 0], 0.026, 0.009, 'Y')
    cyl(iron, [2.024, 0.587, 0], 0.018, 0.005, 'Y')
    cyl(seal, [2.024, 0.591, 0], 0.013, 0.004, 'Y')
    for (const s of [-1, 1]) cyl(zinc, [2.024, 0.581, s * 0.044], 0.006, 0.005, 'Y', 6)
    tag([2.024, 0.577, 0.313], 0.104, 0.057, 'ACHTUNG', '#eadc97')
    tag([2.024, 0.577, 0.164], 0.125, 0.056, 'MOTORÖL', '#eee4d5')
    tag([2.024, 0.577, -0.154], 0.118, 0.056, '930 / 66', '#b8a580')
    tag([2.024, 0.577, -0.292], 0.112, 0.051, 'ZÜNDFOLGE', '#e5dfbf')
    tag([2.024, 0.577, -0.414], 0.091, 0.045, 'VORSICHT', '#ead675')
  }
  function flatSix() {
    box(iron, [1.683, 0.406, 0], [0.508, 0.231, 0.228], 0.032)
    box(ignition, [1.612, 0.529, 0], [0.298, 0.123, 0.51], 0.049)
    for (const s of [-1, 1]) {
      box(iron, [1.675, 0.413, s * 0.331], [0.356, 0.13, 0.084], 0.013)
      box(cast, [1.675, 0.418, s * 0.377], [0.36, 0.105, 0.025], 0.012)
      for (let i = 0; i < 3; i++) {
        const x = 1.563 + 0.112 * i + s * 0.012
        cyl(iron, [x, 0.413, s * 0.203], 0.054, 0.187, 'Z')
        for (let j = 0; j < 8; j++)
          box(alloy, [x, 0.412, s * (0.136 + 0.018 * j)], [0.107, 0.133, 0.006])
        tube(
          alloy,
          0.024,
          [x, 0.46, s * 0.317],
          [x, 0.576, s * 0.297],
          [x, 0.621, s * 0.224],
          [1.547 + i * 0.046, 0.611, s * 0.117],
        )
        cyl(dark, [x, 0.511, s * 0.313], 0.017, 0.036, 'Y')
        tube(
          ignition,
          0.006,
          [x, 0.522, s * 0.313],
          [x + 0.081, 0.569, s * 0.294],
          [1.75 + i * 0.032, 0.584 + i * 0.014, s * 0.225],
          [1.805, 0.548 + i * 0.017, s * 0.156],
          [1.785, 0.531, s * 0.135],
        )
      }
      box(seal, [1.746, 0.576, s * 0.226], [0.012, 0.048, 0.059], 0.005)
    }
    box(dark, [1.557, 0.601, 0], [0.201, 0.149, 0.342], 0.017)
    cyl(cast, [1.819, 0.39, 0], 0.094, 0.202)
    for (const s of [-1, 1])
      tube(
        dark,
        0.015,
        [1.401, 0.734, s * 0.346],
        [1.534, 0.526, s * 0.414],
        [1.793, 0.373, s * 0.422],
        [2.045, 0.395, s * 0.362],
      )
  }
  function fan() {
    // Eleven twisted blades share a shroud and belt-driven alternator hub.
    const y = 0.569,
      z = 0
    cyl(ignition, [1.728, y, z], 0.132, 0.122, 'X', 40)
    cyl(zinc, [1.785, y, z], 0.132, 0.036, 'X', 40)
    cyl(iron, [1.812, y, z], 0.131, 0.031, 'X', 40)
    cyl(seal, [1.829, y, z], 0.125, 0.008, 'X', 40)
    ring(alloy, 1.837, y, z, 0.127, 0.007)
    for (let i = 0; i < 11; i++) {
      const a = (i * 2 * PI) / 11
      patch(body, 'Axial fan blade', alloy, 6, 6, (u, v) => {
        const r = 0.043 + 0.079 * v
        const phi = a + (0.59 - 0.305 * v) * (u - 0.5) + 0.155 * v * v
        return V(
          1.84 + 0.024 * u + 0.009 * Math.sin(PI * u) - 0.006 * v,
          y + r * Math.cos(phi),
          r * Math.sin(phi),
        )
      })
    }
    cyl(alloy, [1.858, y, z], 0.061, 0.051, 'X', 36)
    ring(iron, 1.883, y, z, 0.05, 0.0045)
    for (let j = 0; j < 6; j++)
      cyl(
        seal,
        [1.883, y + 0.049 * Math.cos((PI * j) / 3), 0.049 * Math.sin((PI * j) / 3)],
        0.005,
        0.005,
        'X',
        10,
      )
    cyl(zinc, [1.89, y, z], 0.043, 0.014, 'X', 32)
    cyl(iron, [1.899, y, z], 0.037, 0.012, 'X', 32)
    cyl(alloy, [1.908, y, z], 0.042, 0.006, 'X', 32)
    cyl(cast, [1.914, y, z], 0.029, 0.009)
    cyl(zinc, [1.919, y, z], 0.019, 0.009)
    nut(1.928, y, z, 0.013)
    cyl(dark, [1.905, 0.39, 0], 0.073, 0.046, 'X', 32)
    cyl(iron, [1.93, 0.39, 0], 0.068, 0.007, 'X', 32)
    nut(1.937, 0.39, 0, 0.014)
    for (const s of [-1, 1]) tube(seal, 0.006, [1.899, y + 0.006, 0.037 * s], [1.899, 0.386, 0.071 * s])
    ring(seal, 1.899, y, z, 0.037, 0.005)
  }
  function compressor() {
    const y = 0.581,
      z = -0.309
    box(iron, [1.799, 0.443, z], [0.191, 0.124, 0.151], 0.014)
    cyl(alloy, [1.791, y, z], 0.087, 0.176, 'X', 28)
    for (const x of [1.726, 1.808, 1.863]) {
      cyl(alloy, [x, y, z], 0.092, 0.013, 'X', 28)
      cyl(iron, [x + 0.008, y, z], 0.089, 0.003, 'X', 28)
    }
    for (let i = 0; i < 6; i++) {
      const a = (PI * i) / 3
      const b = y + 0.088 * Math.cos(a),
        c = z + 0.088 * Math.sin(a)
      cyl(alloy, [1.789, b, c], 0.011, 0.171, 'X', 10)
      nut(1.879, b, c, 0.009)
    }
    cyl(iron, [1.897, y, z], 0.064, 0.044, 'X', 36)
    cyl(dark, [1.92, y, z], 0.074, 0.02, 'X', 36)
    cyl(iron, [1.934, y, z], 0.06, 0.01, 'X', 36)
    ring(cast, 1.94, y, z, 0.05, 0.004)
    nut(1.945, y, z, 0.012)
    for (const s of [-1, 1]) {
      tube(seal, 0.006, [1.92, y + 0.062 * s, z + 0.038 * s], [1.92, 0.39 + 0.062 * s, 0.038 * s])
    }
    tube(alloy, 0.012, [1.746, 0.589, -0.36], [1.759, 0.599, -0.436], [1.866, 0.587, -0.45])
    cyl(zinc, [1.874, 0.587, -0.45], 0.018, 0.037, 'X', 6)
    tube(seal, 0.015, [1.89, 0.587, -0.45], [1.951, 0.548, -0.454], [1.925, 0.388, -0.402])
    tube(seal, 0.01, [1.771, 0.53, -0.358], [1.685, 0.599, -0.425], [1.626, 0.553, -0.49])
  }
  function airbox() {
    box(dark, [1.449, 0.761, -0.041], [0.117, 0.118, 0.77], 0.024)
    box(ochre, [1.459, 0.715, -0.041], [0.147, 0.015, 0.777], 0.004)
    box(dark, [1.459, 0.679, -0.041], [0.147, 0.066, 0.778], 0.02)
    const snorkel = box(dark, [1.545, 0.729, -0.294], [0.126, 0.132, 0.237], 0.017)
    snorkel.rotation.y = 0.295
    cyl(seal, [1.618, 0.729, -0.335], 0.054, 0.032).scale.x = 0.79
    ring(cast, 1.634, 0.729, -0.335, 0.053, 0.004).scale.y = 0.85
    tag([1.463, 0.821, -0.29], 0.166, 0.063, 'Shell TURBO', '#ede0bb')
    tag([1.463, 0.821, -0.112], 0.117, 0.063, '3.3 L', '#ada693')
    for (const z of [-0.373, -0.246])
      tube(zinc, 0.003, [1.542, 0.758, z], [1.568, 0.788, z], [1.59, 0.786, z], [1.601, 0.754, z])
    cyl(cast, [1.573, 0.673, -0.467], 0.027, 0.165, 'Y')
    cyl(ochre, [1.573, 0.757, -0.467], 0.034, 0.021, 'Y', 15)
    box(ochre, [1.573, 0.772, -0.467], [0.049, 0.012, 0.014], 0.004)
    cyl(ignition, [1.706, 0.504, -0.441], 0.047, 0.112, 'X')
  }
  function intercooler() {
    const frame = new T.Group()
    frame.position.set(1.642, 0.695, 0.218)
    frame.rotation.z = -0.342
    body.add(frame)
    const core = mat(0xffffff, 0.38, 0.42)
    core.name = '930 • intercooler fins'
    core.map = tex(1024, 1024, (c) => {
      c.fillStyle = '#111316'
      c.fillRect(0, 0, 1024, 1024)
      for (let j = 0; j < 27; j++) {
        const y = j * 38
        c.fillStyle = '#394048'
        c.fillRect(0, y, 1024, 6)
        c.fillStyle = '#74797b'
        c.fillRect(0, y, 1024, 2)
        c.strokeStyle = '#41474c'
        c.lineWidth = 2.3
        c.beginPath()
        c.moveTo(0, y + 6)
        for (let i = 0; i < 171; i++) c.lineTo(i * 6, y + (i % 2 ? 35 : 6))
        c.stroke()
      }
    })
    box(cast, [0, 0, 0], [0.302, 0.081, 0.454], 0.011, frame)
    box(dark, [0, 0.034, 0], [0.312, 0.029, 0.469], 0.008, frame)
    patch(frame, 'Heat exchanger', core, 1, 1, (u, v) => V((0.5 - v) * 0.283, 0.049, (0.5 - u) * 0.395))
    for (let i = 0; i <= 27; i++)
      box(iron, [-0.1415 + (0.283 * i) / 27, 0.049, 0], [0.002, 0.003, 0.397], 0, frame)
    for (const s of [-1, 1]) {
      box(cast, [0.155 * s, 0.058, 0], [0.018, 0.048, 0.475], 0.005, frame)
      box(iron, [0.155 * s, 0.082, 0], [0.021, 0.005, 0.482], 0.002, frame)
      box(cast, [0, 0.048, 0.221 * s], [0.316, 0.068, 0.035], 0.007, frame)
      box(dark, [0, 0.081, 0.222 * s], [0.335, 0.009, 0.032], 0.003, frame)
      box(dark, [0, -0.011, 0.207 * s], [0.313, 0.092, 0.061], 0.013, frame)
    }
    tube(
      cast,
      0.047,
      [1.726, 0.646, 0.412],
      [1.793, 0.614, 0.412],
      [1.823, 0.564, 0.37],
      [1.789, 0.465, 0.357],
    )
    cyl(alloy, [1.823, 0.539, 0.367], 0.051, 0.019, 'Y')
    tube(
      cast,
      0.042,
      [1.567, 0.727, 0.034],
      [1.578, 0.681, -0.041],
      [1.632, 0.633, -0.101],
      [1.624, 0.573, -0.113],
    )
    tube(
      dark,
      0.016,
      [1.72, 0.688, 0.019],
      [1.685, 0.706, -0.105],
      [1.659, 0.684, -0.148],
      [1.644, 0.604, -0.16],
    )
    cyl(zinc, [1.707, 0.692, -0.026], 0.019, 0.014, 'Z')
    tube(iron, 0.009, [1.787, 0.597, 0.372], [1.838, 0.598, 0.262], [1.819, 0.626, 0.202])
    nut(1.835, 0.624, 0.21, 0.009)
  }
  compartment()
  flatSix()
  fan()
  compressor()
  airbox()
  intercooler()
}
