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

type Tools = ReturnType<typeof kit>
type Materials = ReturnType<typeof palette>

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

// The lettering is drawn to a material so the exported meshes retain the badges.
function camPlate() {
  const m = finish('Peugeot • cam plate', 0xffffff, 0.36, 0.261)
  m.map = tex(1024, 220, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 220)
    for (const [h, color] of [
      [0, '#7c8189'],
      [0.055, '#d5dde4'],
      [0.23, '#feffff'],
      [0.9, '#aab0b8'],
      [1, '#70777e'],
    ] as const)
      g.addColorStop(h, color)
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 220)
    for (let i = 0; i < 220; i++) {
      c.fillStyle = 'rgba(31,40,54,' + (0.028 + 0.027 * Math.sin(i * 8.23)) + ')'
      c.fillRect(0, i, 1024, 1)
    }
    c.fillStyle = '#111822'
    c.textAlign = 'center'
    c.font = 'bold 139px Arial'
    c.fillText('P E U G E O T', 512, 119, 937)
    c.font = '900 italic 71px Arial'
    c.fillText('S P O R T', 787, 195, 381)
    for (const [i, color] of ['#113472', '#2facdb', '#dc0927'].entries()) {
      const x = 47 + 163 * i
      c.fillStyle = color
      c.beginPath()
      c.moveTo(x, 192)
      c.lineTo(x + 139, 192)
      c.lineTo(x + 172, 146)
      c.lineTo(x + 33, 146)
      c.closePath()
      c.fill()
    }
  })
  return m
}
function plaque() {
  const m = finish('L750R identification', 0xffffff, 0.23, 0.296)
  m.map = tex(768, 192, (c) => {
    c.fillStyle = '#0c1016'
    c.fillRect(0, 0, 768, 192)
    c.strokeStyle = '#e9eff5'
    c.lineWidth = 5
    c.strokeRect(6, 6, 756, 180)
    c.fillStyle = '#f6f7fc'
    c.font = 'italic 900 97px Arial'
    c.fillText('L750', 56, 105, 272)
    c.fillStyle = '#e61736'
    c.fillText('R', 287, 105, 82)
    c.fillStyle = '#d7e8fc'
    c.font = 'bold italic 82px Arial'
    c.fillText('HYbrid', 408, 105, 314)
    c.textAlign = 'center'
    c.font = 'bold 39px Arial'
    c.fillText('1.6 TURBO    /    PEUGEOT SPORT', 384, 160, 661)
  })
  return m
}
function palette(f: Finish) {
  return {
    carbon: f.carbon,
    black: f.seal,
    case: finish('Inline-four block', 0x778089, 0.67, 0.362),
    drive: finish('Hybrid inverter', 0x909399, 0.723, 0.361),
    steel: finish('Stainless steel', 0x898f96, 0.766, 0.291),
    bright: finish('Billet aluminium', 0xd6d9dd, 0.744, 0.236),
    dark: finish('Graphite', 0x303538, 0.374, 0.372),
    lead: finish('Wiring loom', 0x11141b, 0.105, 0.476),
    heat: finish('Exhaust primaries', 0xd1a572, 0.804, 0.259),
    burn: finish('Heat tint', 0x79628f, 0.637, 0.257),
    blue: finish('Anodised fittings', 0x144a94, 0.534, 0.247),
    gold: finish('Bellows', 0xc79850, 0.72, 0.286),
    plenum: finish('Airbox', 0x1e2836, 0.441, 0.278),
    turbo: finish('Turbo compressor', 0xb9c1cc, 0.69, 0.271),
    paint: finish('Rocker cover', 0x14345b, 0.344, 0.26),
    orange: finish('High voltage cable', 0xf45e05, 0.19, 0.374),
    spring: finish('Inboard coilovers', 0xe60221, 0.405, 0.253),
    stripe: finish('Timing belt trim', 0xe50930, 0.265, 0.271),
    script: camPlate(),
    stamp: plaque(),
  }
}
const sides = [-1, 1]
function cradle(g: T.Group, k: Tools, m: Materials) {
  const { box, cyl, hose, torus, sticker } = k
  box(m.carbon, [1.47, 0.14, 0], [1.214, 0.008, 0.751])
  box(m.carbon, [0.867, 0.394, 0], [0.012, 0.503, 0.752])
  for (const s of sides) {
    const z = s * 0.372
    patch(
      g,
      'Bay • heat shield',
      m.carbon,
      13,
      4,
      (u, v) => V(0.869 + u * 1.202, 0.143 + (0.409 - 0.107 * u) * v, z),
      s < 0,
    )
    link(g, m.lead, [0.87, 0.548, z], [2.07, 0.438, z], 0.007)
    link(g, m.dark, [0.871, 0.19, z], [2.074, 0.19, z], 0.01)
    for (const x of [1.123, 1.555, 1.88]) {
      const y = 0.549 - 0.091 * (x - 0.869)
      box(m.dark, [x, y, s * 0.356], [0.035, 0.021, 0.032], 0.005)
      bolt(k, m, [x, y + 0.012, s * 0.356], 0.006)
    }
    const p = 0.296 * s
    cyl(m.case, [0.939, 0.455, p], 0.061, 0.281, 'Y', 20)
    for (const y of [0.341, 0.422, 0.558]) torus(m.gold, [0.939, y, p], 0.06, 0.0034)
    cyl(m.dark, [0.939, 0.597, p], 0.061, 0.025, 'Y', 18)
    cyl(m.bright, [0.939, 0.61, p], 0.049, 0.012, 'Y', 20)
    cyl(m.lead, [0.939, 0.622, p], 0.038, 0.019, 'Y', 12)
    torus(m.stripe, [0.939, 0.631, p], 0.032, 0.0034)
    box(m.case, [0.939, 0.636, p], [0.011, 0.01, 0.043])
    hose(
      m.lead,
      0.011,
      [0.948, 0.461, p],
      [1.02, 0.468, p],
      [1.089, 0.391, s * 0.343],
      [1.265, 0.365, s * 0.341],
      [1.298, 0.309, s * 0.114],
    )
  }
  // Three-phase loom on the forward bulkhead with insulated connectors.
  box(m.drive, [0.946, 0.401, 0], [0.141, 0.389, 0.424], 0.014)
  box(m.dark, [0.946, 0.607, 0], [0.15, 0.049, 0.43], 0.009)
  for (let i = -9; i <= 9; i++) box(m.drive, [0.943, 0.636, i * 0.0215], [0.145, 0.022, 0.011])
  box(m.bright, [0.946, 0.649, 0], [0.106, 0.012, 0.331], 0.005)
  sticker(m.stamp, [0.946, 0.656, 0], 0.315, 0.084)
  for (const s of sides) {
    for (const x of [0.891, 0.999]) bolt(k, m, [x, 0.649, s * 0.192], 0.007)
    for (let i = 0; i < 3; i++) {
      const z = (0.124 + 0.035 * i) * s,
        turn = (0.255 + 0.034 * i) * s
      cyl(m.dark, [1.021, 0.559, z], 0.015, 0.034, 'X', 10)
      cyl(m.bright, [1.039, 0.559, z], 0.015, 0.013, 'X', 10)
      hose(
        m.orange,
        0.0105,
        [1.033, 0.559, z],
        [1.057, 0.567, z],
        [1.07, 0.594, z + 0.035 * s],
        [1.071, 0.593, turn - 0.04 * s],
        [1.075, 0.576, turn],
        [1.083, 0.52, turn],
        [1.056, 0.463, turn],
        [1.059, 0.308, 0.213 * s],
      )
      cyl(m.lead, [1.078, 0.544, turn], 0.0127, 0.023, 'Y', 10)
      cyl(m.steel, [1.078, 0.538, turn], 0.0131, 0.006, 'Y', 10)
    }
  }
}

const chambers = [1.137, 1.237, 1.337, 1.437]
function engine(g: T.Group, k: Tools, m: Materials) {
  const { cyl, box, hose, torus } = k
  // The dry sump and starter-generator are below the inline cylinder head.
  box(m.dark, [1.293, 0.198, 0], [0.463, 0.082, 0.252], 0.015)
  box(m.steel, [1.291, 0.246, 0], [0.475, 0.023, 0.25], 0.006)
  cyl(m.case, [1.286, 0.349, 0], 0.122, 0.458, 'X', 22)
  cyl(m.drive, [1.047, 0.336, 0], 0.159, 0.063, 'X', 24)
  for (let j = 0; j < 4; j++) cyl(m.steel, [1.023 + 0.014 * j, 0.336, 0], 0.162, 0.004, 'X', 24)
  box(m.case, [1.288, 0.435, 0], [0.446, 0.235, 0.181], 0.019)
  box(m.dark, [1.288, 0.514, 0], [0.462, 0.017, 0.224], 0.006)
  box(m.steel, [1.288, 0.542, 0], [0.467, 0.051, 0.233], 0.014)
  box(m.paint, [1.288, 0.571, 0], [0.468, 0.049, 0.232], 0.015)
  box(m.stripe, [1.288, 0.593, 0], [0.451, 0.009, 0.212], 0.004)
  box(m.carbon, [1.288, 0.6, 0], [0.446, 0.028, 0.204], 0.009)
  box(m.paint, [1.288, 0.616, 0], [0.434, 0.021, 0.112], 0.007)
  box(m.steel, [1.288, 0.629, 0], [0.385, 0.009, 0.089], 0.003)
  patch(g, m.script.name, m.script, 1, 1, (u, v) =>
    V(1.288 + 0.382 * (u - 0.5), 0.634, (0.5 - v) * 0.084),
  )
  for (const x of [1.085, 1.489]) bolt(k, m, [x, 0.627, 0], 0.0072)
  for (const s of sides) {
    const z = 0.075 * s
    cyl(m.plenum, [1.289, 0.6, z], 0.022, 0.428, 'X', 12)
    for (const x of [1.081, 1.493]) bolt(k, m, [x, 0.621, z], 0.005)
    cyl(m.steel, [1.29, 0.545, s * 0.116], 0.008, 0.487, 'X', 12)
  }
  for (const [i, x] of chambers.entries()) {
    const z = 0.077
    cyl(m.dark, [x, 0.605, z], 0.024, 0.028, 'Y', 14)
    torus(m.bright, [x, 0.617, z], 0.021, 0.003)
    cyl(m.lead, [x, 0.621, z], 0.017, 0.021, 'Y', 14)
    box(m.lead, [x, 0.625, 0.098], [0.028, 0.013, 0.036], 0.004)
    box(m.stripe, [x, 0.631, 0.106], [0.02, 0.004, 0.01])
    hose(
      m.lead,
      0.0048,
      [x, 0.626, 0.109],
      [x - 0.01, 0.625, 0.129],
      [x - 0.015, 0.595, 0.136],
      [x - 0.021, 0.559, 0.118],
    )
    // Intake runners wrap over a common fuel rail.
    hose(
      m.bright,
      0.026,
      [x, 0.492, -0.098],
      [x, 0.498, -0.133],
      [x, 0.538, -0.169],
      [x, 0.54, -0.211],
      [x, 0.52, -0.251],
    )
    cyl(m.dark, [x, 0.54, -0.196], 0.029, 0.026, 'Z')
    for (const a of [-0.207, -0.185]) cyl(m.steel, [x, 0.54, a], 0.03, 0.004, 'Z')
    cyl(m.blue, [x, 0.56, -0.128], 0.012, 0.033, 'Y', 10)
    cyl(m.gold, [x, 0.577, -0.128], 0.013, 0.009, 'Y', 8)
    hose(
      m.lead,
      0.0042,
      [x, 0.58, -0.128],
      [x - 0.013, 0.6, -0.124],
      [x - 0.026, 0.607, -0.079],
      [x - 0.03, 0.612, -0.071],
    )
    for (let j = 0; j < 2; j++) bolt(k, m, [x + 0.015 * (j * 2 - 1), 0.621, -0.074], 0.0047)
    const a = x - 0.041
    box(m.steel, [a, 0.409, 0], [0.012, 0.182, 0.219], 0.005)
    if (i === 0) continue
    bolt(k, m, [a - 0.01, 0.598, 0.105], 0.0044)
  }
  // Oil filler and vent line.
  cyl(m.steel, [1.549, 0.525, 0.014], 0.04, 0.092)
  cyl(m.dark, [1.549, 0.576, 0.014], 0.045, 0.026, 'Y', 16)
  torus(m.gold, [1.549, 0.59, 0.014], 0.032, 0.0036)
  box(m.bright, [1.549, 0.592, 0.014], [0.014, 0.009, 0.045], 0.003)
  hose(
    m.lead,
    0.012,
    [1.505, 0.567, -0.072],
    [1.548, 0.576, -0.084],
    [1.563, 0.461, -0.134],
    [1.48, 0.358, -0.156],
  )
  box(m.plenum, [1.323, 0.489, -0.283], [0.461, 0.141, 0.136], 0.041)
  box(m.carbon, [1.318, 0.538, -0.286], [0.413, 0.068, 0.114], 0.022)
  box(m.paint, [1.319, 0.572, -0.286], [0.373, 0.018, 0.079], 0.008)
  box(m.stripe, [1.318, 0.581, -0.302], [0.353, 0.005, 0.012], 0.002)
  for (let i = 0; i < 7; i++)
    box(m.dark, [1.194 + i * 0.04, 0.582, -0.273], [0.016, 0.005, 0.033], 0.001).rotation.y = 0.38
  for (const x of [1.15, 1.486]) bolt(k, m, [x, 0.581, -0.271])
}
function headers(k: Tools, m: Materials) {
  const { cyl, hose } = k
  // Four progressively tighter sweeps enter a single collector before the turbine.
  for (const [j, x] of chambers.entries()) {
    const z = 0.334 - 0.049 * j
    const h = 0.537 + 0.013 * j
    const y = 0.389 + (j % 2) * 0.049
    const end = 0.273 - 0.047 * Math.floor(j / 2)
    cyl(m.steel, [x, 0.464, 0.12], 0.029, 0.042, 'Z', 12)
    cyl(m.burn, [x, 0.464, 0.142], 0.027, 0.013, 'Z', 14)
    hose(
      m.heat,
      0.02,
      [x, 0.464, 0.14],
      [x, 0.478, 0.158],
      [x, 0.521, z * 0.38 + 0.096],
      [x + 0.032, h, z - 0.005],
      [x + 0.087, h, z],
      [1.537, h - 0.006, z],
      [1.583, y + 0.028, end],
      [1.617, y, end],
    )
    for (let a = 1.378; a < 1.524; a += 0.109) {
      if (a < x + 0.085) continue
      cyl(m.burn, [a, h - 0.003, z], 0.021, 0.017, 'X', 14)
      cyl(m.bright, [a + 0.002, h - 0.003, z], 0.0216, 0.003, 'X', 14)
    }
  }
  cyl(m.burn, [1.62, 0.415, 0.249], 0.059, 0.045, 'X', 22, 0.052)
  cyl(m.gold, [1.615, 0.415, 0.249], 0.061, 0.007, 'X', 22)
}
function compressor(body: T.Group, k: Tools, m: Materials) {
  const s = 1
  const { hose, cyl, torus, box } = k
  const x = 1.684,
    z = 0.249 * s
  cyl(m.burn, [x, 0.401, z], 0.066, 0.075, 'Y', 24)
  torus(m.heat, [x, 0.406, z], 0.058, 0.025)
  cyl(m.dark, [x, 0.453, z], 0.053, 0.033, 'Y', 20)
  cyl(m.gold, [x, 0.469, z], 0.056, 0.009, 'Y', 20)
  cyl(m.turbo, [x, 0.509, z], 0.077, 0.071, 'Y', 28)
  // Spiral volute. Its radius rises towards the curved boost pipe.
  const loc = (u: number, v: number) => {
    const a = -0.34 + u * PI * 2.16,
      b = PI * 2 * v
    const radius = 0.046 + 0.019 * u
    const wall = 0.016 + 0.012 * u
    const distance = radius + wall * Math.cos(b)
    return V(
      x + s * Math.sin(a) * distance,
      0.542 + wall * Math.sin(b),
      z + s * Math.cos(a) * distance,
    )
  }
  patch(body, 'Compressor volute', m.turbo, 38, 9, loc)
  cyl(m.turbo, [x, 0.562, z], 0.052, 0.041, 'Y', 28, 0.043)
  cyl(m.lead, [x, 0.583, z], 0.039, 0.002, 'Y', 28)
  torus(m.bright, [x, 0.586, z], 0.042, 0.004)
  torus(m.turbo, [x, 0.582, z], 0.045, 0.004)
  cyl(m.bright, [x, 0.587, z], 0.013, 0.016, 'Y', 16, 0.007)
  cyl(m.dark, [x, 0.593, z], 0.006, 0.006, 'Y', 6)
  for (let i = 0; i < 11; i++) {
    patch(
      body,
      'Impeller',
      m.steel,
      5,
      2,
      (u, v) => {
        const r = 0.009 + 0.029 * u
        const angle = ((i + v * 0.59) * 2 * PI) / 11 + 0.551 * u
        return V(
          x + r * Math.cos(angle),
          0.585 + 0.008 * (1 - u) + 0.005 * (v - 0.5),
          z + s * r * Math.sin(angle),
        )
      },
      s > 0,
    )
  }
  for (let i = 0; i < 6; i++) {
    const a = (PI * i) / 3
    const px = x + 0.068 * Math.cos(a),
      pz = z + 0.068 * Math.sin(a)
    cyl(m.turbo, [px, 0.551, pz], 0.009, 0.027, 'Y', 10)
    bolt(k, m, [px, 0.565, pz], 0.004)
  }
  // Single compressor, with charge pipe crossing to the opposite inlet manifold.
  hose(
    m.bright,
    0.029,
    [x - 0.058, 0.54, z],
    [1.625, 0.554, 0.205],
    [1.632, 0.571, 0.132],
    [1.636, 0.568, 0.078],
    [1.636, 0.568, -0.11],
    [1.634, 0.547, -0.209],
    [1.602, 0.517, -0.278],
    [1.517, 0.504, -0.282],
  )
  cyl(m.lead, [1.635, 0.568, 0.013], 0.034, 0.089, 'Z', 20)
  for (const offset of [-0.027, 0.05]) cyl(m.steel, [1.635, 0.568, offset], 0.035, 0.006, 'Z', 20)
  cyl(m.blue, [1.634, 0.559, -0.157], 0.033, 0.044, 'Z').rotation.x += -0.19
  hose(
    m.heat,
    0.037,
    [1.684, 0.405, 0.249],
    [1.773, 0.389, 0.263],
    [1.861, 0.384, 0.302],
    [1.964, 0.397, 0.313],
    [2.07, 0.413, 0.313],
  )
  for (const a of [1.782, 1.923, 2.043]) {
    const y = a < 1.9 ? 0.389 : a < 1.99 ? 0.39 : 0.409
    const zz = a < 1.9 ? 0.266 : 0.311
    cyl(m.burn, [a, y, zz], 0.039, 0.024, 'X', 20)
    cyl(m.bright, [a + 0.002, y, zz], 0.04, 0.003, 'X', 20)
  }
  // Water-to-air exchanger and ribbed coolant plumbing behind the plenum.
  box(m.drive, [1.788, 0.369, -0.26], [0.296, 0.163, 0.154], 0.017)
  for (let i = 0; i < 16; i++)
    box(m.steel, [1.656 + 0.017 * i, 0.446, -0.263], [0.007, 0.036, 0.138])
  for (const sign of sides) box(m.dark, [1.791, 0.449, -0.26 + 0.066 * sign], [0.299, 0.041, 0.011])
  for (const i of [0, 1]) {
    const zz = -0.224 - 0.081 * i
    hose(
      m.lead,
      0.013,
      [1.494, 0.477, zz],
      [1.553, 0.439, zz],
      [1.598, 0.408, zz],
      [1.658, 0.404, zz],
    )
    cyl(m.blue, [1.624, 0.405, zz], 0.018, 0.028, 'X')
    cyl(m.bright, [1.614, 0.405, zz], 0.0186, 0.006, 'X')
  }
  hose(
    m.lead,
    0.007,
    [1.678, 0.464, 0.247],
    [1.731, 0.469, 0.16],
    [1.739, 0.443, 0.14],
    [1.653, 0.387, 0.131],
    [1.531, 0.396, 0.106],
  )
  cyl(m.case, [1.806, 0.449, 0.223], 0.028, 0.063)
  cyl(m.dark, [1.806, 0.481, 0.223], 0.033, 0.015)
  torus(m.gold, [1.806, 0.491, 0.223], 0.024, 0.004)
  link(body, m.bright, [1.804, 0.45, 0.223], [1.714, 0.404, 0.208], 0.005)
}

function transaxle(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, torus } = k
  cyl(m.case, [1.548, 0.312, 0], 0.171, 0.146, 'X', 28, 0.11)
  for (let i = 0; i < 4; i++)
    cyl(m.steel, [1.49 + i * 0.034, 0.312, 0], 0.17 - 0.013 * i, 0.009, 'X', 26)
  cyl(m.dark, [1.789, 0.314, 0], 0.124, 0.322, 'X', 24, 0.102)
  box(m.case, [1.607, 0.409, 0], [0.198, 0.154, 0.245], 0.036)
  for (let i = 0; i < 9; i++) {
    const x = 1.628 + 0.042 * i
    cyl(m.case, [x, 0.314, 0], 0.133 - i * 0.003, 0.011, 'X', 20)
    box(m.steel, [x, 0.418, 0], [0.015, 0.087, 0.154], 0.006)
  }
  cyl(m.dark, [1.47, 0.321, 0], 0.088, 0.302, 'Z', 18)
  cyl(m.steel, [1.47, 0.321, 0], 0.024, 0.717, 'Z', 16)
  for (const s of sides) {
    for (let j = 0; j < 4; j++)
      cyl(m.dark, [1.47, 0.321, s * (0.17 + 0.013 * j)], 0.049 - 0.004 * j, 0.009, 'Z', 14)
    cyl(m.gold, [1.47, 0.321, s * 0.223], 0.032, 0.015, 'Z', 14)
  }
  box(m.dark, [1.654, 0.484, 0], [0.115, 0.046, 0.178], 0.012)
  cyl(m.steel, [1.653, 0.51, 0], 0.044, 0.016, 'Y', 18)
  torus(m.stripe, [1.653, 0.521, 0], 0.037, 0.004)
  cyl(m.dark, [1.653, 0.524, 0], 0.026, 0.014, 'Y', 8)
  for (const s of sides) {
    // Pushrod dampers and spring retainers flank the transaxle.
    const a = V(1.741, 0.531, 0.053 * s),
      b = V(2.002, 0.457, 0.195 * s)
    const n = b.clone().sub(a).normalize(),
      perp = V(0, -n.z, n.y).normalize(),
      rad = perp.clone().cross(n)
    const point = (t: number) => a.clone().lerp(b, t)
    const section = (metal: Metal, u: number, v: number, r: number) =>
      link(body, metal, point(u).toArray() as XYZ, point(v).toArray() as XYZ, r, 12)
    section(m.bright, 0, 1, 0.012)
    section(m.gold, 0.12, 0.693, 0.019)
    for (const [u, v] of [
      [0.04, 0.12],
      [0.189, 0.216],
      [0.681, 0.761],
      [0.841, 0.911],
    ])
      section(m.dark, u, v, 0.033)
    section(m.bright, 0.661, 0.683, 0.034)
    section(m.bright, 0.203, 0.228, 0.034)
    const coil = Array.from({ length: 98 }, (_, i) => {
      const t = i / 97,
        a = t * 2 * PI * 8.5
      return point(0.225 + 0.444 * t)
        .addScaledVector(perp, 0.029 * Math.sin(a))
        .addScaledVector(rad, 0.029 * Math.cos(a))
    })
    trace(body, m.spring.name, m.spring, 0.005, coil, 6, false, 98)
    box(m.dark, [1.74, 0.501, 0.053 * s], [0.071, 0.083, 0.066], 0.009)
    bolt(k, m, [1.74, 0.543, 0.053 * s], 0.011)
    link(body, m.steel, [1.74, 0.475, 0.053 * s], [1.655, 0.423, 0.112 * s], 0.012)
    box(m.dark, [2.001, 0.441, 0.195 * s], [0.053, 0.061, 0.071], 0.007)
    bolt(k, m, [1.999, 0.473, 0.195 * s], 0.009)
    link(body, m.case, [2.004, 0.43, 0.197 * s], [1.878, 0.324, 0.332 * s], 0.014)
    link(body, m.dark, [2.004, 0.43, 0.197 * s], [1.945, 0.348, 0.061 * s], 0.015)
  }
}

export function createPower(body: T.Group, f: Finish) {
  const k = kit(body),
    m = palette(f)
  cradle(body, k, m)
  engine(body, k, m)
  headers(k, m)
  compressor(body, k, m)
  transaxle(body, k, m)
  function setStyle(style: Style) {
    const heritage = style === 'heritage',
      krypto = style === 'krypto'
    m.paint.color.setHex(heritage ? 0xf4f4f2 : krypto ? 0x171b23 : 0x153d84)
    m.stripe.color.setHex(heritage ? 0x2453b4 : krypto ? 0xdaff07 : 0xe0102b)
    m.spring.color.setHex(heritage ? 0xe1b413 : krypto ? 0xcdff00 : 0xd1111d)
    m.plenum.color.setHex(heritage ? 0x1f409c : krypto ? 0x292c34 : 0x262a34)
  }
  setStyle('plain')
  return { setStyle }
}
