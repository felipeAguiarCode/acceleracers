import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  add,
  bell,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  trace,
  V,
  type Finish,
  type XYZ,
} from './geometry'

// Distance along the upholstery, X, Y, half width and height of side bolster.
const SEAT = [
  [0, -0.282, 0.242, 0.185, 0.004],
  [0.043, -0.3, 0.286, 0.221, 0.008],
  [0.086, -0.279, 0.328, 0.228, 0.016],
  [0.15, -0.214, 0.333, 0.233, 0.035],
  [0.255, -0.109, 0.295, 0.234, 0.063],
  [0.381, 0.016, 0.27, 0.233, 0.09],
  [0.453, 0.088, 0.272, 0.229, 0.093],
  [0.5, 0.128, 0.294, 0.222, 0.085],
  [0.545, 0.147, 0.338, 0.211, 0.079],
  [0.64, 0.168, 0.43, 0.201, 0.095],
  [0.77, 0.207, 0.554, 0.191, 0.094],
  [0.91, 0.255, 0.686, 0.178, 0.082],
  [1.012, 0.284, 0.787, 0.161, 0.072],
  [1.05, 0.284, 0.826, 0.153, 0.046],
  [1.105, 0.286, 0.881, 0.146, 0.028],
  [1.163, 0.297, 0.937, 0.135, 0.014],
  [1.202, 0.316, 0.972, 0.115, 0.004],
  [1.212, 0.331, 0.976, 0.096, 0.001],
]

const PEAK = SEAT[SEAT.length - 1][0]
const PLEATS = [0.115, 0.245, 0.375, 0.502, 0.643, 0.777, 0.91, 1.035]

function createSeat(root: T.Group, center: number, leather: T.Material, seam: T.Material) {
  const surface = (t: number, r: number, offset = 0, back = false) => {
    const ax = spline(SEAT, t, 1),
      ay = spline(SEAT, t, 2)
    const dx = spline(SEAT, t + 0.004, 1) - spline(SEAT, t - 0.004, 1)
    const dy = spline(SEAT, t + 0.004, 2) - spline(SEAT, t - 0.004, 2)
    const length = Math.hypot(dx, dy)
    const w = spline(SEAT, t, 3),
      rise = spline(SEAT, t, 4)
    const a = Math.abs(r)
    const welt = smooth(0.57, 0.891, a) - 0.37 * smooth(0.88, 1, a)
    const pleat = PLEATS.reduce((sum, k) => sum + bell(t, k, 0.012), 0)
    const quilting = (1 - smooth(0.56, 0.66, a)) * (1 - smooth(1.032, 1.06, t)) * smooth(0.07, 0.11, t)
    const foam = rise * welt + quilting * (0.008 - 0.01 * pleat + 0.006 * Math.sin(r * 5.1) ** 2)
    const depth = (back ? -0.057 + 0.01 * a : foam) + offset
    return V(ax - (dy * depth) / length, ay + (dx * depth) / length, center + r * w)
  }
  patch(root, 'Pleated leather', leather, 28, 116, (u, v) => surface(PEAK * v, 2 * u - 1))
  patch(root, 'Seat back', leather, 8, 35, (u, v) => surface(PEAK * v, 2 * u - 1, 0, true), true)
  for (const sign of [-1, 1]) {
    const end = sign > 0 ? PEAK : 0
    patch(root, 'Seat edging', leather, 5, 46, (u, v) => {
      const face = surface(PEAK * v, sign)
      return face.lerp(surface(PEAK * v, sign, 0, true), u).add(V(0, 0, sign * 0.009 * Math.sin(PI * u)))
    })
    patch(root, 'Seat end', leather, 28, 3, (u, v) =>
      surface(end, 2 * u - 1).lerp(surface(end, 2 * u - 1, 0, true), v),
    )
    sweep(root, 'Leather piping', leather, 0.0035, (t) => surface(t * PEAK, sign * 0.991), 65)
    sweep(root, 'Bolster seam', seam, 0.0017, (t) => surface(0.081 + 0.956 * t, 0.584 * sign, 0.001), 86)
  }
  sweep(root, 'Centre seam', seam, 0.0018, (t) => surface(0.108 + 0.932 * t, 0, 0.0015), 82)
  for (const station of PLEATS) {
    sweep(root, 'Pleat seam', seam, 0.0019, (t) => surface(station, (t - 0.5) * 1.163, 0.0024), 24)
  }
  // Small cushion over the integrated head restraint.
  const pad = (u: number, v: number) => {
    const a = 2 * u - 1
    const t = 1.04 + 0.158 * v
    const r = a * (0.819 + 0.04 * Math.sin(PI * v))
    const foam = 0.003 + 0.021 * Math.sqrt(Math.max(0, 1 - a ** 6)) * Math.sin(PI * v) ** 0.43
    return surface(t, r, foam - 0.003)
  }
  patch(root, 'Head restraint', leather, 20, 13, pad)
  sweep(root, 'Headrest seam', seam, 0.0018, (t) => pad(t, 0.01), 20)
}

export function createCabin(body: T.Group, f: Finish) {
  const parts = new T.Group()
  const leather = mat(0xcf9157, 0.035, 0.49)
  leather.name = 'Cuoio • tan leather'
  const seam = mat(0x86522e, 0.01, 0.71)
  seam.name = 'Leather seams'
  const charcoal = mat(0x1e1c1e, 0.013, 0.89)
  charcoal.name = 'Brushed suede'
  const shadow = mat(0x4c392d, 0.01, 0.94)
  shadow.name = 'Carpet'
  const alloy = mat(0xa69e90, 0.62, 0.33)
  alloy.name = 'Brushed aluminium'
  const gold = mat(0xe7b02e, 0.53, 0.35)
  gold.name = 'Horn button emblem'
  const red = mat(0x9c2312, 0.16, 0.4)
  red.name = 'Red switches'
  const dial = mat(0xe4dbc3, 0.03, 0.52)
  dial.name = 'Gauge markings'
  const rear = mat(0x172331, 0.14, 0.125)
  rear.name = 'Bulkhead glass'
  rear.transparent = true
  rear.depthWrite = false
  rear.opacity = 0.3
  const { chrome, dark, seal } = f
  function block(material: T.Material, center: XYZ, size: XYZ, r = 0, tilt = 0) {
    const shape = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    const part = add(parts, 'Cabin trim', shape, material, ...center)
    part.rotation.z = tilt
    return part
  }
  function spindle(m: T.Material, c: XYZ, r: number, length: number, tilt = 0, steps = 24) {
    const g = new T.CylinderGeometry(r, r, length, steps).rotateZ(-PI / 2)
    const item = add(parts, 'Knob', g, m, ...c)
    item.rotation.z = tilt
    return item
  }
  function hoop(m: T.Material, c: XYZ, r: number, section: number, tilt = 0, n = 32) {
    const item = add(parts, 'Rim', new T.TorusGeometry(r, section, 7, n).rotateY(PI / 2), m, ...c)
    item.rotation.z = tilt
  }
  function line(m: T.Material, r: number, points: XYZ[], segments = 9) {
    trace(
      parts,
      'Piping',
      m,
      r,
      points.map((p) => V(...p)),
      6,
      false,
      segments,
    )
  }

  // Carpeted tub. Keep the aperture free for the scissor doors.
  block(shadow, [-0.104, 0.2, 0], [1.36, 0.015, 1.348])
  block(shadow, [-0.778, 0.435, 0], [0.038, 0.474, 1.287], 0.008, -0.067)
  block(leather, [0.558, 0.504, 0], [0.039, 0.616, 1.342], 0.009)
  block(dark, [0.571, 0.815, 0], [0.032, 0.02, 1.21], 0.006)
  patch(parts, 'Rear glass', rear, 1, 1, (u, v) => V(0.576, 0.815 + 0.213 * v, 0.98 * (u - 0.5)))
  block(seal, [0.576, 1.031, 0], [0.026, 0.018, 1.066], 0.004)
  for (const sign of [-1, 1]) {
    const z = (a: number) => sign * a
    block(shadow, [-0.545, 0.211, z(0.383)], [0.406, 0.011, 0.465], 0.005)
    block(seal, [-0.582, 0.221, z(0.397)], [0.257, 0.012, 0.251], 0.004)
    block(leather, [-0.09, 0.266, z(0.655)], [1.302, 0.148, 0.039], 0.012)
    block(leather, [0.442, 0.532, z(0.654)], [0.217, 0.546, 0.037], 0.013)
    patch(parts, 'Quarter trim', leather, 4, 7, (u, v) =>
      V(mix(0.013 + 0.293 * v, 0.497, u), 0.33 + 0.468 * v, z(0.652)),
    )
    patch(parts, 'Upper rear pillar', charcoal, 3, 4, (u, v) =>
      V(0.576, 0.81 + 0.231 * v, z(mix(0.485, 0.65 - 0.099 * v, u))),
    )
    block(seal, [0.576, 0.919, z(0.49)], [0.022, 0.217, 0.02], 0.004)
    block(seal, [-0.019, 0.228, z(0.385)], [0.479, 0.04, 0.357], 0.01)
    createSeat(parts, z(0.386), leather, seam)
    // The shoulder belt hangs alongside the bucket and anchors to the rear pillar.
    const belt = (u: number, v: number) =>
      V(
        0.296 - 0.338 * v ** 1.82,
        0.771 - 0.479 * v,
        z(0.611 + 0.044 * (u - 0.5) - 0.031 * (1 - v) + 0.017 * Math.sin(PI * v)),
      )
    patch(parts, 'Seat belt', seal, 4, 16, belt)
    block(seal, [-0.036, 0.286, z(0.616)], [0.048, 0.047, 0.057], 0.005)
    block(dark, [0.296, 0.777, z(0.603)], [0.061, 0.032, 0.125], 0.007)
    block(chrome, [0.268, 0.777, z(0.592)], [0.01, 0.013, 0.06], 0.004)
    block(seal, [0.027, 0.371, z(0.159)], [0.041, 0.133, 0.034], 0.005, -0.31)
    block(red, [0.044, 0.434, z(0.159)], [0.032, 0.012, 0.027], 0.003, -0.31)
  }

  // Long rising leather transmission tunnel.
  const tunnel = [
    [0, 0.54, 0.134],
    [0.11, 0.444, 0.123],
    [0.315, 0.424, 0.116],
    [0.619, 0.433, 0.114],
    [0.882, 0.483, 0.117],
    [1.064, 0.59, 0.118],
    [1.172, 0.682, 0.137],
  ]
  const consolePoint = (u: number, v: number) => {
    const x = 1.172 * u
    return V(x - 0.619, spline(tunnel, x) - 0.019 * Math.abs(v) ** 8, spline(tunnel, x, 2) * v)
  }
  patch(parts, 'Console', leather, 36, 18, (u, v) => consolePoint(u, 2 * v - 1), true)
  for (const sign of [-1, 1]) {
    patch(parts, 'Tunnel', leather, 36, 2, (u, v) => {
      const p = consolePoint(u, sign)
      p.y = mix(0.2, p.y, v)
      return p
    })
    sweep(parts, 'Tunnel welt', seam, 0.00155, (t) => consolePoint(t, sign).add(V(0, -0.012, 0)), 36)
  }
  patch(parts, 'Console foot', leather, 10, 1, (u, v) => {
    const p = consolePoint(0, 2 * u - 1)
    p.y = mix(0.203, p.y, v)
    return p
  })
  // Circular open gate, chrome stick, black gear knob and ashtray.
  const gx = -0.256
  spindle(seal, [gx, 0.427, 0], 0.075, 0.013, PI / 2, 36)
  spindle(alloy, [gx, 0.434, 0], 0.066, 0.005, PI / 2, 36)
  for (const k of [-1, 0, 1]) block(seal, [gx, 0.436, k * 0.031], [0.078, 0.006, 0.011], 0.003)
  block(seal, [gx, 0.436, 0], [0.011, 0.006, 0.068], 0.003)
  for (const k of [-1, 1]) spindle(chrome, [gx, 0.439, k * 0.056], 0.005, 0.006, PI / 2, 8)
  line(
    chrome,
    0.0055,
    [
      [gx, 0.434, 0],
      [-0.242, 0.573, 0],
    ],
    1,
  )
  oval(parts, 'Gear knob', dark, V(-0.241, 0.583, 0), 0.023, 0.03, 0.023, 18)
  spindle(chrome, [-0.241, 0.61, 0], 0.011, 0.003, PI / 2)
  block(chrome, [-0.119, 0.43, 0], [0.073, 0.01, 0.134], 0.004, 0.038)
  block(dark, [-0.119, 0.435, 0], [0.062, 0.006, 0.119], 0.002, 0.038)
  block(leather, [-0.531, 0.357, 0], [0.164, 0.228, 0.246], 0.014)
  block(leather, [-0.458, 0.449, 0], [0.207, 0.06, 0.213], 0.009, -0.55)
  block(dark, [-0.452, 0.484, 0], [0.204, 0.024, 0.204], 0.007, -0.55)
  for (const sign of [-1, 1]) {
    spindle(chrome, [-0.46, 0.507, sign * 0.052], 0.023, 0.011, 1.02)
    spindle(seal, [-0.454, 0.517, sign * 0.052], 0.018, 0.018, 1.02)
    spindle(chrome, [-0.523, 0.398, sign * 0.125], 0.039, 0.009).rotation.y = PI / 2
    spindle(dark, [-0.523, 0.398, sign * 0.13], 0.035, 0.009).rotation.y = PI / 2
  }
  for (let k = -1; k <= 1; k++)
    block(charcoal, [-0.392, 0.468, 0.045 * k], [0.036, 0.017, 0.03], 0.004, -0.46)

  // LP400 suede dash and the seven round instruments on an aluminium panel.
  block(charcoal, [-0.765, 0.648, 0], [0.291, 0.123, 1.316], 0.019)
  block(charcoal, [-0.922, 0.685, 0], [0.281, 0.038, 1.256], 0.01)
  block(seal, [-0.617, 0.633, -0.345], [0.013, 0.095, 0.394], 0.005)
  block(charcoal, [-0.61, 0.633, -0.345], [0.019, 0.088, 0.385], 0.006)
  spindle(dark, [-0.596, 0.643, -0.344], 0.016, 0.014)
  spindle(chrome, [-0.588, 0.643, -0.344], 0.007, 0.006)
  for (const z of [-0.446, 0, 0.446]) {
    spindle(seal, [-0.862, 0.709, z], 0.05, 0.007, PI / 2)
    for (let k = -3; k <= 3; k++) {
      const len = 2 * Math.sqrt(0.048 ** 2 - (0.011 * k) ** 2)
      block(dark, [-0.862, 0.713, z + 0.011 * k], [len, 0.003, 0.005])
    }
  }
  block(charcoal, [-0.691, 0.699, 0.294], [0.242, 0.164, 0.696], 0.014)
  block(seal, [-0.567, 0.698, 0.294], [0.011, 0.137, 0.656], 0.006)
  block(alloy, [-0.559, 0.705, 0.294], [0.008, 0.115, 0.626], 0.004)
  block(charcoal, [-0.568, 0.77, 0.288], [0.084, 0.019, 0.67], 0.006)
  for (const [z, r] of [
    [0.025, 0.034],
    [0.1, 0.034],
    [0.198, 0.054],
    [0.295, 0.032],
    [0.394, 0.054],
    [0.493, 0.034],
    [0.569, 0.034],
  ]) {
    const y = 0.704
    spindle(dark, [-0.55, y, z], r, 0.014)
    spindle(seal, [-0.542, y, z], r * 0.907, 0.004)
    hoop(dark, [-0.539, y, z], r * 0.91, 0.002)
    for (let j = -5; j <= 5; j++) {
      const a = j * 0.458
      block(
        dial,
        [-0.539, y + r * 0.72 * Math.cos(a), z + r * 0.72 * Math.sin(a)],
        [0.002, 0.005, 0.0017],
      ).rotation.x = a
    }
    const needle = r > 0.05 ? 2.14 : 0.4 + Math.cos(z * 32) * 1.09
    spindle(alloy, [-0.537, y, z], 0.0035, 0.003, 0, 10)
    line(
      dial,
      0.0012,
      [
        [-0.537, y, z],
        [-0.537, y + 0.75 * r * Math.cos(needle), z + 0.75 * r * Math.sin(needle)],
      ],
      1,
    )
  }
  for (let k = 0; k < 7; k++) {
    const z = 0.605 - 0.029 * k
    block(seal, [-0.571, 0.584, z], [0.012, 0.026, 0.029], 0.002)
    block(k === 2 || k === 5 ? red : dark, [-0.563, 0.584, z], [0.008, 0.02, 0.024], 0.002)
  }
  block(dark, [-0.596, 0.589, 0.516], [0.049, 0.041, 0.245], 0.005)

  // A slightly raked three-spoke steering wheel on its accordion column.
  const axis = 0.188
  const wheel: XYZ = [-0.423, 0.641, 0.385]
  const onAxis = (d: number, h = 0, z = 0): XYZ => [
    wheel[0] + d * Math.cos(axis) - h * Math.sin(axis),
    wheel[1] + d * Math.sin(axis) + h * Math.cos(axis),
    wheel[2] + z,
  ]
  spindle(seal, onAxis(-0.101), 0.041, 0.214, axis)
  for (let i = 0; i < 7; i++) spindle(dark, onAxis(-0.073 - i * 0.012), 0.047, 0.006, axis)
  hoop(dark, wheel, 0.168, 0.0135, axis, 56)
  block(dark, wheel, [0.015, 0.035, 0.327], 0.006, axis)
  block(dark, onAxis(0, -0.083), [0.015, 0.162, 0.036], 0.006, axis)
  spindle(dark, onAxis(0.007), 0.054, 0.034, axis)
  spindle(seal, onAxis(0.029), 0.038, 0.016, axis)
  hoop(gold, onAxis(0.037), 0.027, 0.0016, axis)
  // Gold inlay on the centre button.
  oval(parts, 'Bull body', gold, V(...onAxis(0.038, 0.002, 0)), 0.002, 0.007, 0.012, 12)
  oval(parts, 'Bull head', gold, V(...onAxis(0.038, -0.001, 0.012)), 0.002, 0.006, 0.006, 12)
  line(
    gold,
    0.0014,
    [onAxis(0.038, -0.001, 0.012), onAxis(0.038, 0.004, 0.019), onAxis(0.038, 0.009, 0.021)],
    5,
  )
  line(
    gold,
    0.0012,
    [onAxis(0.038, 0.003, -0.008), onAxis(0.038, 0.009, -0.016), onAxis(0.038, 0.013, -0.01)],
    5,
  )
  for (const side of [-1, 1])
    line(
      gold,
      0.0017,
      [
        onAxis(0.038, 0.002, 0.006 * side),
        onAxis(0.038, -0.011, 0.008 * side),
        onAxis(0.038, -0.014, 0.004 * side),
      ],
      4,
    )
  line(dark, 0.004, [onAxis(-0.062, 0, 0.01), onAxis(-0.061, 0.029, 0.142)], 2)
  line(seal, 0.009, [onAxis(-0.061, 0.025, 0.119), onAxis(-0.061, 0.032, 0.155)], 2)
  for (let k = -1; k <= 1; k++) {
    const z = 0.388 + 0.087 * k
    block(seal, [-0.716, 0.293, z], [0.022, 0.074, 0.048], 0.005, 0.221)
    line(
      dark,
      0.008,
      [
        [-0.729, 0.281, z],
        [-0.761, 0.413, z],
      ],
      1,
    )
  }

  // Keep each upholstery finish in one mesh to limit draw calls and GLB nodes.
  const groups = new Map<T.Material, T.BufferGeometry[]>()
  for (const mesh of parts.children) {
    if (!(mesh instanceof T.Mesh)) continue
    mesh.updateMatrix()
    const geom: T.BufferGeometry = mesh.geometry
    geom.applyMatrix4(mesh.matrix)
    const n = geom.getAttribute('position').count
    if (!geom.index) geom.setIndex(Array.from({ length: n }, (_, i) => i))
    const batch = groups.get(mesh.material) ?? []
    batch.push(geom)
    groups.set(mesh.material, batch)
  }
  const cabin = new T.Group()
  cabin.name = 'Countach interior'
  for (const [material, pieces] of groups) {
    add(cabin, 'LP400 ' + material.name, mergeGeometries(pieces), material)
    pieces.forEach((g) => g.dispose())
  }
  body.add(cabin)
}
