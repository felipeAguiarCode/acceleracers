import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, V, PI, oval, patch, trace, mat, type Finish, type XYZ } from './geometry'

/** Cross sections describe the seat pan, bolsters, wings and integrated head restraint. */
type Profile = [x: number, y: number, halfWidth: number, depth: number]

const BUCKET: Profile[] = [
  [-0.324, 0.284, 0.175, 0.027],
  [-0.315, 0.313, 0.194, 0.036],
  [-0.278, 0.34, 0.211, 0.039],
  [-0.215, 0.338, 0.218, 0.054],
  [-0.137, 0.306, 0.215, 0.079],
  [-0.045, 0.278, 0.208, 0.094],
  [0.038, 0.271, 0.203, 0.102],
  [0.075, 0.283, 0.199, 0.103],
  [0.096, 0.321, 0.194, 0.101],
  [0.116, 0.407, 0.192, 0.107],
  [0.134, 0.493, 0.185, 0.097],
  [0.159, 0.555, 0.18, 0.084],
  [0.183, 0.61, 0.201, 0.078],
  [0.196, 0.664, 0.222, 0.087],
  [0.207, 0.703, 0.22, 0.082],
  [0.222, 0.744, 0.196, 0.053],
  [0.247, 0.783, 0.152, 0.027],
  [0.267, 0.814, 0.126, 0.015],
  [0.284, 0.886, 0.117, 0.012],
  [0.308, 0.954, 0.108, 0.009],
  [0.319, 0.983, 0.096, 0.007],
  [0.329, 0.997, 0.07, 0.003],
]

function makeBucket(group: T.Group, z: number, f: Finish, cloth: T.Material, edge: T.Material) {
  const last = BUCKET.length - 1
  function sample(index: number, u: number, layer: number) {
    const [x, y, width, depth] = BUCKET[index]
    const a = BUCKET[Math.max(0, index - 1)]
    const b = BUCKET[Math.min(last, index + 1)]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const offset = Math.abs(u) ** 3.3 * depth + layer
    return V(x - ((b[1] - a[1]) / length) * offset, y + ((b[0] - a[0]) / length) * offset, z + width * u)
  }
  const rows = BUCKET.map((_, i) => i)
  const id = (v: number) => Math.round(v * last)
  patch(group, 'Rosso / cloth', cloth, 20, last, (u, v) => sample(id(v), 2 * u - 1, 0))
  patch(
    group,
    'Composite seat shell',
    f.carbon,
    20,
    last,
    (u, v) => sample(id(v), 2 * u - 1, -0.041),
    true,
  )
  for (const s of [-1, 1]) {
    patch(group, 'Folded side', cloth, 4, last, (u, v) => sample(id(v), s, -0.041 * u))
    trace(
      group,
      'Side welt',
      cloth,
      0.011,
      rows.map((i) => sample(i, s, -0.005)),
      6,
      false,
      28,
    )
    trace(
      group,
      'Panel seam',
      edge,
      0.0025,
      rows.slice(1, 17).map((i) => sample(i, s * 0.645, 0.002)),
      5,
      false,
      20,
    )
    const i = s < 0 ? 0 : last
    patch(group, 'Capped rim', cloth, 18, 2, (u, v) => sample(i, 2 * u - 1, -0.041 * v))
    const eyeZ = z + 0.078 * s
    oval(group, 'Belt guide', f.seal, V(0.228, 0.765, eyeZ), 0.018, 0.019, 0.046, 14)
    oval(group, 'Harness opening', f.dark, V(0.218, 0.764, eyeZ), 0.014, 0.011, 0.038, 12)
    patch(group, 'Shoulder webbing', edge, 4, 8, (u, v) => {
      const t = (u - 0.5) * 0.05
      return V(
        0.207 - 0.115 * v - 0.025 * Math.sin(PI * v) + t * t * 8,
        0.765 - 0.349 * v,
        eyeZ + 0.05 * v * s + t,
      )
    })
  }
  oval(group, 'Head pad', cloth, V(0.31, 0.893, z), 0.055, 0.105, 0.118, 20).rotation.z = -0.23
  oval(group, 'Belt buckle', f.seal, V(0.036, 0.315, z), 0.037, 0.019, 0.038, 12)
  oval(group, 'Latch', f.chrome, V(0.036, 0.328, z), 0.021, 0.009, 0.022, 12)
}

export function createCabin(body: T.Group, f: Finish): void {
  const sections = new T.Group()
  const panel = mat(0x303237, 0.01, 0.85)
  const cloth = mat(0xcf1017, 0.015, 0.76)
  const straps = mat(0x750811, 0.03, 0.57)
  const amber = mat(0xffbd00, 0.11, 0.4)
  const pane = mat(0x28343e, 0.16, 0.15)
  panel.name = 'Anthracite felt'
  cloth.name = 'Rosso racing cloth'
  straps.name = 'Bordeaux webbing'
  amber.name = 'Giallo'
  amber.emissive.setHex(0x6d3600)
  pane.name = 'Bulkhead glass'
  pane.transparent = true
  pane.opacity = 0.28
  pane.depthWrite = false

  function block(m: T.Material, pos: XYZ, size: XYZ, radius = 0, tilt = 0) {
    const [x, y, z] = size
    const geo = radius > 0 ? new RoundedBoxGeometry(x, y, z, 1, radius) : new T.BoxGeometry(x, y, z)
    add(sections, 'Trim', geo, m, ...pos).rotation.z = tilt
  }
  function disc(m: T.Material, pos: XYZ, radius: number, length: number, tilt = 0) {
    const geo = new T.CylinderGeometry(radius, radius, length, 20).rotateZ(-PI / 2)
    add(sections, 'Roundel', geo, m, ...pos).rotation.z = tilt
  }
  function hoop(m: T.Material, pos: XYZ, radius: number, tube: number, tilt = 0) {
    const geo = new T.TorusGeometry(radius, tube, 8, 36).rotateY(PI / 2)
    add(sections, 'Ring', geo, m, ...pos).rotation.z = tilt
  }

  block(f.carbon, [-0.115, 0.197, 0], [1.292, 0.025, 1.382])
  block(panel, [-0.738, 0.426, 0], [0.041, 0.47, 1.312])
  block(f.seal, [0.49, 0.493, 0], [0.043, 0.61, 1.32])
  block(panel, [0.487, 0.791, 0], [0.053, 0.051, 1.213], 0.014)
  // Vertical firewall glass behind the seats, separate from the slotted engine cover.
  patch(sections, 'Rear window', pane, 1, 1, (u, v) =>
    V(0.49, 0.8 + 0.237 * v, (2 * u - 1) * (0.59 - 0.087 * v)),
  )
  block(f.seal, [0.49, 1.035, 0], [0.025, 0.022, 1.008], 0.007)
  for (const sign of [-1, 1]) {
    trace(
      sections,
      'Rear window gasket',
      f.seal,
      0.013,
      [V(0.49, 0.801, sign * 0.59), V(0.49, 1.035, sign * 0.503)],
      6,
      false,
      1,
    )
    makeBucket(sections, sign * 0.341, f, cloth, straps)
    const z = sign * 0.655
    block(f.carbon, [-0.1, 0.446, z], [1.162, 0.475, 0.052], 0.019)
    block(f.dark, [-0.106, 0.671, z], [1.17, 0.058, 0.066], 0.011)
    block(f.seal, [-0.059, 0.414, sign * 0.624], [0.84, 0.041, 0.023], 0.009)
    trace(
      sections,
      'Door release',
      f.seal,
      0.007,
      [V(-0.365, 0.574, sign * 0.625), V(-0.238, 0.492, sign * 0.603), V(-0.067, 0.574, sign * 0.625)],
      6,
      false,
      8,
    )
    for (let j = 0; j < 4; j++) {
      block(f.seal, [-0.49, 0.6 - 0.044 * j, sign * 0.626], [0.16 - j * 0.017, 0.019, 0.009])
    }
  }

  // Felt-covered dash, raised instrument hood and bank of auxiliary gauges.
  block(panel, [-0.595, 0.588, 0], [0.309, 0.176, 1.235], 0.034)
  block(panel, [-0.59, 0.651, 0], [0.312, 0.055, 1.276], 0.022)
  block(f.dark, [-0.439, 0.593, -0.341], [0.016, 0.126, 0.405], 0.008)
  block(panel, [-0.432, 0.593, -0.341], [0.012, 0.118, 0.39], 0.006)
  const driver = 0.341
  block(panel, [-0.544, 0.704, driver], [0.246, 0.127, 0.362], 0.048)
  block(f.seal, [-0.422, 0.694, driver], [0.013, 0.115, 0.335], 0.043)
  for (const [z, y, r, x] of [
    [0.211, 0.681, 0.024, -0.413],
    [0.286, 0.701, 0.046, -0.413],
    [0.396, 0.701, 0.046, -0.413],
    [0.471, 0.681, 0.024, -0.413],
    [-0.074, 0.619, 0.026, -0.44],
    [0, 0.619, 0.026, -0.44],
    [0.074, 0.619, 0.026, -0.44],
  ]) {
    disc(f.dark, [x, y, z], r, 0.02)
    disc(f.seal, [x + 0.011, y, z], r * 0.911, 0.004)
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.485
      block(
        amber,
        [x + 0.014, y + r * 0.711 * Math.cos(a), z + r * 0.711 * Math.sin(a)],
        [0.001, 0.0028, 0.0019],
      )
    }
    trace(
      sections,
      'Needle',
      amber,
      0.0014,
      [V(x + 0.016, y, z), V(x + 0.016, y + r * 0.424, z - r * 0.45)],
      4,
      false,
      1,
    )
  }
  for (let i = -1; i <= 1; i++) {
    disc(f.dark, [-0.438, 0.544, 0.06 * i], 0.023, 0.021)
    disc(i ? cloth : amber, [-0.426, 0.544, 0.06 * i], 0.012, 0.012)
    disc(f.seal, [-0.439, 0.473, 0.086 * i], 0.039, 0.043)
  }
  for (let i = 0; i < 4; i++) block(f.dark, [-0.431, 0.555, 0.403 + 0.043 * i], [0.026, 0.052, 0.035])

  // The three-spoke steering wheel pivots about a column canted upward.
  const rake = 0.22
  const wheel: XYZ = [-0.25, 0.638, driver]
  disc(f.dark, [-0.366, 0.612, driver], 0.042, 0.194, rake)
  hoop(f.dark, wheel, 0.148, 0.0155, rake)
  block(f.dark, wheel, [0.017, 0.031, 0.292], 0.006, rake)
  block(f.dark, [-0.235, 0.569, driver], [0.019, 0.14, 0.028], 0.006, rake)
  disc(f.dark, wheel, 0.046, 0.036, rake)
  disc(f.seal, [-0.23, 0.643, driver], 0.03, 0.011, rake)
  disc(amber, [-0.222, 0.645, driver], 0.022, 0.006, rake)
  for (let j = 0; j < 3; j++) {
    block(f.chrome, [-0.645, 0.29, 0.259 + j * 0.08], [0.024, 0.079, 0.049], 0.007, 0.26)
  }

  // Bare gated shift pattern, long metal shaft and a black spherical knob.
  block(panel, [-0.081, 0.272, 0], [1.072, 0.137, 0.153], 0.016)
  block(f.chrome, [-0.169, 0.341, 0], [0.096, 0.007, 0.106], 0.003)
  for (const i of [-1, 0, 1]) block(f.seal, [-0.169, 0.346, i * 0.031], [0.082, 0.004, 0.009])
  block(f.seal, [-0.169, 0.346, 0], [0.01, 0.004, 0.064])
  trace(sections, 'Gear lever', f.chrome, 0.005, [V(-0.17, 0.344, 0), V(-0.188, 0.536, 0)], 10, false, 1)
  oval(sections, 'Gear knob', f.dark, V(-0.188, 0.533, 0), 0.024, 0.024, 0.024, 16)
  block(f.seal, [0.088, 0.342, 0], [0.265, 0.008, 0.09], 0.003)
  block(f.dark, [0.09, 0.374, 0], [0.235, 0.031, 0.036], 0.014, -0.22)

  // Bake the local transforms once. Retain a single draw per finish.
  const cabin = new T.Group()
  cabin.name = 'F40 cockpit'
  const byFinish = new Map<T.Material, T.BufferGeometry[]>()
  for (const mesh of sections.children) {
    if (!(mesh instanceof T.Mesh)) continue
    mesh.updateMatrix()
    const geo: T.BufferGeometry = mesh.geometry
    geo.applyMatrix4(mesh.matrix)
    if (!geo.index) geo.setIndex(Array.from({ length: geo.getAttribute('position').count }, (_, i) => i))
    const batch = byFinish.get(mesh.material) ?? []
    batch.push(geo)
    byFinish.set(mesh.material, batch)
  }
  for (const [finish, pieces] of byFinish) {
    add(cabin, 'F40 / ' + finish.name, mergeGeometries(pieces, false), finish)
    for (const piece of pieces) piece.dispose()
  }
  body.add(cabin)
}
