import * as T from 'three'
import type { Style } from './car'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, patch, PI, tex, trace, V, type Finish, type XYZ } from './geometry'

type Axis = 'X' | 'Y' | 'Z'
type Metal = T.MeshStandardMaterial

function finish(name: string, tone: number, metal: number, rough: number) {
  const m = mat(tone, metal, rough)
  m.name = name
  return m
}

function kit(body: T.Group) {
  const box = (m: Metal, p: XYZ, size: XYZ, r = 0) =>
    add(
      body,
      m.name,
      r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size),
      m,
      ...p,
    )
  function cyl(m: Metal, p: XYZ, r: number, h: number, axis: Axis = 'Y', n = 18, top = r) {
    const o = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function hose(m: Metal, r: number, ...pts: XYZ[]) {
    const steps = r > 0.02 ? 10 : r > 0.006 ? 7 : 6
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      steps,
      false,
      pts.length === 2 ? 1 : pts.length * 3,
    )
  }
  function torus(m: Metal, p: XYZ, r: number, t: number, axis: Axis = 'Y') {
    const o = add(body, m.name, new T.TorusGeometry(r, t, 6, r > 0.039 ? 24 : 14), m, ...p)
    if (axis === 'Y') o.rotation.x = PI / 2
    if (axis === 'X') o.rotation.y = PI / 2
    return o
  }
  function sticker(m: Metal, p: XYZ, width: number, length: number) {
    return patch(body, m.name, m, 1, 1, (u, v) =>
      V(p[0] + (0.5 - v) * length, p[1], p[2] + (0.5 - u) * width),
    )
  }
  return { box, cyl, hose, torus, sticker }
}

function tag(name: string, bg: string, ink: string, label: string, second?: string) {
  const m = finish(name, 0xffffff, 0.095, 0.38)
  m.map = tex(512, 176, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 176)
    c.strokeStyle = ink
    c.lineWidth = 5
    c.strokeRect(8, 8, 496, 160)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 103px Arial'
    c.fillText(label, 256, second ? 67 : 92, 461)
    if (second) {
      c.font = '600 38px Arial'
      c.fillText(second, 256, 136, 453)
    }
  })
  return m
}

type Tools = ReturnType<typeof kit>
type Materials = ReturnType<typeof palette>

function palette(f: Finish) {
  return {
    carbon: f.carbon,
    black: f.seal,
    rotor: finish('R26B housing', 0x737c81, 0.68, 0.343),
    steel: finish('Brushed stainless steel', 0x9a9eaa, 0.72, 0.31),
    bright: finish('Forged aluminium', 0xd7dee2, 0.69, 0.238),
    dark: finish('Magnesium castings', 0x383c40, 0.43, 0.395),
    casePaint: finish('Ceramic baffle', 0x34373a, 0.29, 0.39),
    heat: finish('Exhaust primaries', 0xb89573, 0.68, 0.296),
    burn: finish('Oxidised titanium', 0x5d4763, 0.57, 0.257),
    block: finish('Sump', 0x262a2e, 0.44, 0.414),
    green: finish('Peripheral intake', 0x5a8271, 0.619, 0.233),
    rail: finish('Fuel rail', 0xbabac3, 0.72, 0.218),
    yellow: finish('Anodised fittings', 0xc7a05a, 0.6, 0.314),
    lead: finish('Plug leads', 0x25262b, 0.119, 0.547),
    high: finish('Injector fittings', 0xa30f0b, 0.309, 0.306),
    low: finish('Return fittings', 0x004aa8, 0.485, 0.221),
    spring: finish('Inboard coilovers', 0xe6a903, 0.413, 0.242),
    strap: finish('Intake straps', 0xc82115, 0.49, 0.202),
    label: tag('Rotary identification', '#191c20', '#edf1f3', 'R26B', '4  •  R O T O R'),
    script: tag('Mazda • rotary', '#26282b', '#f4f5f8', 'mazda', 'M A Z D A S P E E D'),
    fuse: tag('Ignition controller label', '#d8d7d5', '#272729', 'CDI', 'IGNITION  /  12'),
  }
}

function bolt(k: Tools, m: Materials, p: XYZ, r = 0.0058) {
  k.cyl(m.dark, p, r * 1.49, 0.003, 'Y', 12)
  k.cyl(m.bright, [p[0], p[1] + 0.003, p[2]], r, 0.005, 'Y', 6)
}
function link(body: T.Group, m: Metal, p: XYZ, q: XYZ, r: number, segments = 10) {
  const a = V(...p),
    b = V(...q),
    line = b.clone().sub(a),
    c = a.lerp(b, 0.5)
  const shaft = add(
    body,
    m.name,
    new T.CylinderGeometry(r, r, line.length(), segments),
    m,
    c.x,
    c.y,
    c.z,
  )
  shaft.quaternion.setFromUnitVectors(V(0, 1, 0), line.normalize())
  return shaft
}

function cell(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, sticker, torus, hose } = k
  box(m.carbon, [0.88, 0.185, 0], [1.239, 0.032, 0.873])
  box(m.carbon, [0.27, 0.491, 0], [0.023, 0.634, 0.872], 0.006)
  box(m.black, [1.505, 0.367, 0], [0.02, 0.383, 0.868])
  for (const sign of [-1, 1]) {
    const z = sign * 0.43
    patch(
      body,
      'Engine well',
      m.carbon,
      6,
      2,
      (u, v) => V(0.272 + 1.23 * u, 0.197 + v * (0.531 - 0.182 * u), z),
      sign < 0,
    )
    link(body, m.block, [0.27, 0.707, z], [1.504, 0.53, z], 0.012)
    link(body, m.bright, [0.369, 0.629, z], [0.66, 0.299, z], 0.012)
    link(body, m.dark, [0.295, 0.286, 0.42 * sign], [1.471, 0.285, 0.42 * sign], 0.021)
    for (let i = 0; i < 6; i++) {
      const x = 0.364 + i * 0.21
      const h = 0.697 - 0.149 * (x - 0.36)
      box(m.dark, [x, h, sign * 0.402], [0.062, 0.029, 0.056], 0.004)
      bolt(k, m, [x, h + 0.016, sign * 0.402], 0.008)
    }
    // Header tanks and external caps at the bulkhead.
    const t = 0.298 * sign
    cyl(m.steel, [0.351, 0.495, t], 0.066, 0.375, 'Y', 28)
    cyl(m.dark, [0.351, 0.694, t], 0.068, 0.024, 'Y', 28)
    cyl(m.bright, [0.351, 0.711, t], 0.045, 0.014, 'Y', 24)
    torus(m.yellow, [0.351, 0.719, t], 0.031, 0.0045)
    cyl(m.black, [0.351, 0.72, t], 0.022, 0.007, 'Y', 16)
    box(m.strap, [0.351, 0.726, t], [0.01, 0.004, 0.033])
    for (let i = 0; i < 2; i++) {
      const h = 0.44 + i * 0.161
      torus(m.yellow, [0.351, h, t], 0.065, 0.005)
      hose(
        m.lead,
        0.011,
        [0.35, h, t],
        [0.35, h, 0.388 * sign],
        [0.434, h - 0.02, 0.39 * sign],
        [0.612, 0.32, 0.202 * sign],
      )
    }
  }
  // ECU on a composite carrier, two bundles down to the rotors.
  box(m.dark, [0.333, 0.671, 0], [0.095, 0.134, 0.368], 0.009)
  box(m.steel, [0.333, 0.741, 0], [0.093, 0.011, 0.331], 0.005)
  sticker(m.label, [0.333, 0.747, 0], 0.241, 0.081)
  for (const side of [-1, 1]) {
    for (const x of [0.308, 0.36]) bolt(k, m, [x, 0.749, side * 0.145], 0.005)
    for (let i = 0; i < 3; i++) {
      const z = (0.088 + i * 0.023) * side
      box(m.block, [0.393, 0.687, z], [0.039, 0.035, 0.021])
      hose(
        m.lead,
        0.0055,
        [0.392, 0.691, z],
        [0.415, 0.672, z - 0.003],
        [0.435, 0.604, z],
        [0.488, 0.507, z],
      )
    }
  }
}

const centres = [0.505, 0.647, 0.789, 0.931]
const shaftY = 0.383

// A four-housing stack with thin iron side plates and a continuous dry sump.
function rotaryCore(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, torus, hose, sticker } = k
  box(m.block, [0.718, 0.218, 0], [0.692, 0.081, 0.302], 0.02)
  box(m.steel, [0.718, 0.26, 0], [0.664, 0.018, 0.344], 0.004)
  cyl(m.dark, [0.717, shaftY, 0], 0.147, 0.681, 'X', 32)
  for (let i = 0; i <= 4; i++) {
    const x = 0.434 + i * 0.142
    cyl(m.dark, [x, shaftY, 0], 0.174, 0.032, 'X', 36)
    box(m.dark, [x, 0.424, 0], [0.032, 0.277, 0.292], 0.011)
    for (const z of [-0.146, 0.146]) {
      box(m.rotor, [x, 0.427, z], [0.025, 0.212, 0.043], 0.006)
      bolt(k, m, [x, 0.534, z], 0.007)
    }
  }
  for (const [i, x] of centres.entries()) {
    cyl(m.rotor, [x, shaftY, 0], 0.17, 0.111, 'X', 32)
    box(m.rotor, [x, 0.406, 0], [0.112, 0.296, 0.281], 0.019)
    for (let j = -2; j <= 2; j++) {
      const offset = x + j * 0.019
      torus(m.steel, [offset, shaftY, 0], 0.169, 0.0037, 'X')
      box(m.steel, [offset, 0.526, -0.043], [0.006, 0.079, 0.172], 0.002)
    }
    // Alternating top port covers and the blue ignition boots.
    box(m.dark, [x, 0.562, -0.05], [0.113, 0.018, 0.127], 0.006)
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) bolt(k, m, [x + 0.043 * a, 0.574, -0.048 + 0.046 * b], 0.005)
    }
    for (let port = -1; port <= 1; port++) {
      const y = 0.401 + port * 0.061
      const h = y + (port + 1) * 0.015
      const endpoint = 0.386 + 0.054 * i + 0.018 * port
      cyl(m.bright, [x, y, -0.171], 0.018, 0.053, 'Z', 10)
      cyl(m.low, [x, y, -0.204], 0.016, 0.053, 'Z', 16)
      cyl(m.lead, [x, y, -0.234], 0.011, 0.02, 'Z', 12)
      hose(
        m.lead,
        0.0067,
        [x, y, -0.235],
        [x + 0.012 * port, h + 0.019, -0.256],
        [x - 0.039, h + 0.076, -0.291],
        [x - 0.086, h + 0.102, -0.312],
        [endpoint + 0.038, 0.602 - 0.008 * i, -0.318 - 0.013 * port],
        [endpoint, 0.619, -0.364],
      )
      cyl(m.low, [endpoint, 0.62, -0.367], 0.009, 0.022, 'Y', 10)
    }
    for (const side of [-1, 1]) {
      const z = 0.129 * side
      cyl(m.rotor, [x, 0.304, z], 0.035, 0.107, 'X', 16)
    }
  }
  for (const z of [-0.104, 0.09]) {
    link(body, m.yellow, [0.433, 0.545, z], [1.011, 0.545, z], 0.005)
    cyl(m.dark, [0.421, 0.545, z], 0.011, 0.019, 'X', 6)
    cyl(m.dark, [1.015, 0.545, z], 0.011, 0.019, 'X', 6)
  }
  // A pair of geared oil scavenge units, each with a domed service cap.
  for (const x of [0.505, 0.79]) {
    cyl(m.steel, [x, 0.58, -0.051], 0.046, 0.031, 'Y', 24)
    cyl(m.bright, [x, 0.598, -0.051], 0.04, 0.01, 'Y', 24)
    torus(m.yellow, [x, 0.606, -0.051], 0.034, 0.003)
    cyl(m.dark, [x, 0.607, -0.051], 0.019, 0.011, 'Y', 8)
    for (let i = 0; i < 4; i++) {
      const a = (PI * (i + 0.5)) / 2
      bolt(k, m, [x + 0.029 * Math.cos(a), 0.604, -0.051 + 0.029 * Math.sin(a)], 0.004)
    }
    hose(
      m.lead,
      0.008,
      [x, 0.589, -0.06],
      [x - 0.019, 0.601, -0.126],
      [x - 0.098, 0.575, -0.149],
      [x - 0.113, 0.51, -0.16],
    )
  }
  box(m.dark, [0.489, 0.582, -0.373], [0.242, 0.057, 0.093], 0.006)
  box(m.dark, [0.49, 0.628, -0.39], [0.234, 0.016, 0.049])
  sticker(m.fuse, [0.49, 0.637, -0.39], 0.046, 0.156)
  // Segmented loom strapped to the casting, with exposed red and blue fittings.
  for (let j = 0; j < 2; j++) {
    const z = -0.142 - 0.023 * j
    hose(
      m.lead,
      0.007,
      [0.383, 0.471, z],
      [0.45, 0.588, z],
      [0.528, 0.597, z],
      [0.752, 0.588, z],
      [0.926, 0.572, z],
      [1.009, 0.526, z],
      [1.05, 0.334, z],
    )
    for (let i = 0; i < 5; i++) {
      const x = 0.52 + 0.085 * i
      cyl(i === 0 ? m.high : m.steel, [x, 0.597 - (0.018 * i) / 4, z], 0.009, 0.011, 'X', 12)
    }
  }
}

// Four independent bellmouths. The curved flares are hollow all the way
// down to dark butterfly plates and have separate machined rolled rims.
function induction(body: T.Group, k: Tools, m: Materials) {
  const { cyl, torus, box, hose } = k
  const axis = V(0, 0.84, 0.544).normalize()
  const axis2 = V(0, -axis.z, axis.y)
  const tilt = Math.atan2(axis.z, axis.y)
  for (const [i, x] of centres.entries()) {
    const origin = V(x, 0.45, 0.118)
    const len = 0.331 - i * 0.016
    const pos = (l: number) => origin.clone().addScaledVector(axis, l).toArray() as XYZ
    const rotate = (a: T.Mesh) => {
      a.rotation.x = tilt
      return a
    }
    function ring(metal: Metal, l: number, r: number, h: number) {
      return rotate(cyl(metal, pos(l), r, h, 'Y', 26))
    }
    ring(m.dark, 0.061, 0.046, 0.126)
    ring(m.rail, 0.114, 0.057, 0.028)
    ring(m.green, (len + 0.06) / 2, 0.042, len - 0.181)
    for (const a of [0.127, 0.194, len - 0.063]) {
      ring(m.dark, a, 0.045, 0.01)
      ring(m.bright, a + 0.004, 0.046, 0.004)
    }
    ring(m.yellow, 0.204, 0.044, 0.013)
    const profile = (u: number, v: number, inner: boolean) => {
      const angle = 2 * PI * u
      const r = 0.042 + 0.0185 * v ** 2.23 - (inner ? 0.003 : 0)
      const p = origin.clone().addScaledVector(axis, len - 0.056 + v * 0.056)
      p.x += Math.cos(angle) * r
      return p.addScaledVector(axis2, Math.sin(angle) * r)
    }
    patch(body, 'Intake flare', m.bright, 38, 6, (u, v) => profile(u, v, false), true)
    patch(body, 'Intake bore', m.rotor, 38, 6, (u, v) => profile(u, v, true))
    const lip = torus(m.bright, pos(len), 0.0585, 0.0037)
    lip.rotation.x += tilt
    ring(m.black, len - 0.056, 0.0396, 0.001)
    const butterfly = box(m.yellow, pos(len - 0.055), [0.07, 0.003, 0.005])
    butterfly.rotation.x = tilt
    const feed = pos(0.164)
    link(body, m.dark, feed, [x, 0.614, 0.103], 0.014)
    cyl(m.high, [x, 0.596, 0.127], 0.016, 0.027, 'Y', 12)
    hose(
      m.lead,
      0.005,
      [x, 0.607, 0.128],
      [x + 0.011, 0.608, 0.111],
      [x + 0.027, 0.584, 0.088],
      [x + 0.045, 0.581, 0.048],
      [x + 0.063, 0.55, -0.082],
    )
    for (const d of [-1, 1]) {
      link(
        body,
        m.rail,
        [x + d * 0.048, 0.525, 0.174],
        [x + d * 0.048, 0.638 - 0.012 * i, 0.227 - 0.007 * i],
        0.004,
      )
      cyl(m.dark, [x + d * 0.048, 0.59, 0.2], 0.007, 0.011, 'Y', 6)
    }
  }
  // A shared regulator controls all four injector feeds.
  cyl(m.rail, [0.725, 0.615, 0.099], 0.012, 0.622, 'X', 18)
  for (let i = 0; i < 2; i++) {
    const x = i === 0 ? 0.423 : 1.036
    cyl(m.low, [x, 0.615, 0.099], 0.017, 0.029, 'X', 10)
    cyl(m.high, [x, 0.615, 0.099], 0.014, 0.012, 'X', 6)
    hose(
      m.lead,
      0.009,
      [x, 0.615, 0.099],
      [x, 0.588, 0.116],
      [x, 0.53, 0.266],
      [x, 0.451, 0.338],
      [x + 0.048, 0.333, 0.383],
    )
  }
  for (let j = 0; j < 2; j++) {
    const x = 0.58 + 0.283 * j
    box(m.rail, [x, 0.591, 0.175], [0.021, 0.028, 0.097], 0.004)
    bolt(k, m, [x, 0.608, 0.178])
  }
}
// The four primaries leave below the intake rail. Blue heat rings mark
// the TIG-welded elbows as the tubes turn towards the collector.
function exhaust(k: Tools, m: Materials) {
  const { hose, cyl } = k
  for (const [i, x] of centres.entries()) {
    const z = 0.391 - i * 0.051
    const y = 0.349 - 0.02 * i
    const endY = i % 2 === 0 ? 0.329 : 0.267
    const endZ = i < 2 ? 0.299 : 0.235
    const points: XYZ[] = [
      [x, 0.367, 0.14],
      [x, 0.364, 0.219],
      [x, y, z - 0.021],
      [x + 0.058, y, z],
      [0.935 + i * 0.026, y + 0.007, z],
      [1.095, y, z - 0.012],
      [1.214, endY, endZ],
      [1.282, endY, endZ],
    ]
    hose(m.heat, 0.0225, ...points)
    cyl(m.steel, [x, 0.365, 0.176], 0.031, 0.019, 'Z')
    cyl(m.burn, [x, 0.364, 0.194], 0.025, 0.013, 'Z')
    for (const t of [0.797, 0.903, 1.042]) {
      if (t < x + 0.069) continue
      cyl(m.burn, [t, y + 0.004, z], 0.0237, 0.009, 'X', 14)
    }
  }
  cyl(m.heat, [1.364, 0.302, 0.267], 0.073, 0.186, 'X', 24, 0.046)
  cyl(m.burn, [1.433, 0.302, 0.267], 0.055, 0.027, 'X', 22)
  hose(
    m.dark,
    0.044,
    [1.433, 0.302, 0.267],
    [1.467, 0.304, 0.267],
    [1.47, 0.261, 0.253],
    [1.468, 0.238, 0.198],
    [1.467, 0.248, 0.125],
  )
}

function transmission(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, torus, hose, sticker } = k
  // Bellhousing, rearward gearbox and the two half shafts.
  cyl(m.dark, [1.093, 0.374, 0], 0.164, 0.154, 'X', 28, 0.127)
  for (let i = 0; i < 4; i++) {
    const r = 0.171 - i * 0.012
    cyl(m.rotor, [1.026 + 0.041 * i, 0.374, 0], r, 0.009, 'X', 26)
  }
  box(m.block, [1.314, 0.369, 0], [0.326, 0.23, 0.229], 0.031)
  for (let i = 0; i < 6; i++) {
    const x = 1.185 + i * 0.043
    box(m.rotor, [x, 0.369, 0], [0.009, 0.244, 0.25], 0.004)
    box(m.steel, [x, 0.479, 0], [0.009, 0.039, 0.116], 0.004)
  }
  cyl(m.steel, [1.418, 0.374, 0], 0.081, 0.252, 'Z', 20)
  for (const s of [-1, 1]) {
    cyl(m.steel, [1.423, 0.365, 0.274 * s], 0.02, 0.304, 'Z')
    for (let i = 0; i < 5; i++) {
      cyl(m.dark, [1.423, 0.365, (0.151 + i * 0.011) * s], 0.052 - 0.005 * i, 0.008, 'Z', 14)
    }
    cyl(m.yellow, [1.423, 0.365, 0.21 * s], 0.034, 0.012, 'Z', 14)
  }
  // Carbon bridge over the clutch, with an identity plate.
  box(m.casePaint, [1.113, 0.52, 0], [0.136, 0.114, 0.423], 0.009)
  box(m.carbon, [1.113, 0.585, 0], [0.139, 0.018, 0.425], 0.008)
  box(m.rotor, [1.113, 0.598, 0], [0.122, 0.012, 0.337], 0.004)
  sticker(m.script, [1.113, 0.605, 0], 0.317, 0.105)
  for (const s of [-1, 1]) for (const x of [1.073, 1.151]) bolt(k, m, [x, 0.596, 0.191 * s], 0.007)
  // Oil cooler and dry-sump return.
  box(m.block, [0.865, 0.395, -0.337], [0.39, 0.261, 0.152], 0.008)
  box(m.steel, [0.865, 0.525, -0.334], [0.388, 0.009, 0.145])
  for (let i = 0; i < 19; i++) {
    box(m.dark, [0.695 + 0.019 * i, 0.541, -0.334], [0.011, 0.03, 0.134])
  }
  for (const x of [0.683, 0.864, 1.055])
    box(m.strap, [x, 0.559, -0.334], [0.01, 0.007, 0.157], 0.003)
  for (const j of [0, 1]) {
    const z = -0.268 - 0.088 * j
    box(m.rotor, [1.145, 0.47, z], [0.125, 0.164, 0.073], 0.007)
    cyl(m.low, [1.145, 0.56, z], 0.023, 0.019, 'Y', 10)
    cyl(m.high, [1.145, 0.577, z], 0.017, 0.017, 'Y', 6)
    torus(m.steel, [1.145, 0.584, z], 0.015, 0.003)
    hose(
      m.lead,
      0.012,
      [1.145, 0.581, z],
      [1.13, 0.599, z],
      [1.032, 0.602, z],
      [0.945, 0.581, z],
      [0.862, 0.585, z],
      [0.835, 0.588, z - 0.019],
      [0.799, 0.44, -0.21],
    )
  }
  // Paired lateral pushrod dampers with coil springs and sliding pistons.
  for (const s of [-1, 1]) {
    const a = V(1.24, 0.56, 0.057 * s)
    const b = V(1.347, 0.476, 0.389 * s)
    const n = b.clone().sub(a).normalize()
    const perp = V(0, -n.z, n.y).normalize()
    const rad = perp.clone().cross(n)
    const point = (t: number) => a.clone().lerp(b, t)
    const section = (metal: Metal, u: number, v: number, r: number) =>
      link(body, metal, point(u).toArray() as XYZ, point(v).toArray() as XYZ, r, 14)
    section(m.bright, 0, 1, 0.014)
    section(m.yellow, 0.12, 0.725, 0.025)
    for (const [u, v] of [
      [0.06, 0.123],
      [0.204, 0.237],
      [0.735, 0.812],
      [0.89, 0.96],
    ])
      section(m.dark, u, v, 0.041)
    section(m.steel, 0.735, 0.758, 0.043)
    section(m.steel, 0.207, 0.219, 0.043)
    const coil = Array.from({ length: 127 }, (_, i) => {
      const t = i / 126,
        a = t * 2 * PI * 9.5
      return point(0.234 + 0.493 * t)
        .addScaledVector(perp, 0.036 * Math.sin(a))
        .addScaledVector(rad, 0.036 * Math.cos(a))
    })
    trace(body, m.spring.name, m.spring, 0.006, coil, 7, false, 128)
    box(m.dark, [1.35, 0.459, 0.396 * s], [0.095, 0.06, 0.07], 0.006)
    bolt(k, m, [1.352, 0.49, 0.397 * s], 0.012)
    link(body, m.dark, [1.358, 0.449, 0.371 * s], [1.467, 0.318, 0.419 * s], 0.019)
    link(body, m.steel, [1.358, 0.428, 0.371 * s], [1.48, 0.482, 0.082 * s], 0.013)
    link(body, m.dark, [1.238, 0.521, 0.048 * s], [1.173, 0.461, 0.136 * s], 0.012)
    box(m.dark, [1.236, 0.538, 0.05 * s], [0.08, 0.08, 0.068], 0.009)
    bolt(k, m, [1.236, 0.58, 0.051 * s], 0.011)
  }
}

export function createPower(body: T.Group, f: Finish) {
  const k = kit(body)
  const m = palette(f)
  cell(body, k, m)
  rotaryCore(body, k, m)
  induction(body, k, m)
  exhaust(k, m)
  transmission(body, k, m)
  function setStyle(style: Style) {
    const renown = style === 'renown',
      soul = style === 'soul'
    m.spring.color.setHex(renown ? 0xfe6613 : soul ? 0xc7000d : 0xf6c224)
    m.strap.color.setHex(renown ? 0xff5806 : soul ? 0xba915e : 0xc51921)
    m.green.color.setHex(renown ? 0x448169 : soul ? 0xac8251 : 0x839ca3)
    m.casePaint.color.setHex(renown ? 0xe75812 : soul ? 0x9c0612 : 0x34383c)
  }
  setStyle('plain')
  return { setStyle }
}
