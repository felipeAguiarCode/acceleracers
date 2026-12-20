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

function plenumPlate() {
  const m = finish('McLaren • plenum', 0xffffff, 0.46, 0.291)
  m.map = tex(1024, 164, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 164)
    g.addColorStop(0, '#b4b9c0')
    g.addColorStop(0.19, '#edeff0')
    g.addColorStop(0.79, '#d4d5d6')
    g.addColorStop(1, '#a4a5a6')
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 164)
    for (let j = 0; j < 164; j++) {
      c.fillStyle = 'rgba(35,36,40,' + (0.029 + 0.028 * Math.sin(j * 11.611)) + ')'
      c.fillRect(0, j, 1024, 1)
    }
    c.save()
    c.transform(1, 0, -0.23, 1, 0, 0)
    c.fillStyle = '#0b1015'
    c.font = '900 166px Arial'
    c.fillText('McLaren', 103, 143, 648)
    c.restore()
    c.fillStyle = '#ff6401'
    c.beginPath()
    c.moveTo(735, 63)
    c.bezierCurveTo(833, 1, 932, 4, 934, 27)
    c.bezierCurveTo(936, 43, 899, 84, 824, 140)
    c.bezierCurveTo(858, 74, 846, 48, 735, 63)
    c.fill()
  })
  return m
}

function plaque() {
  const m = finish('V8 identification', 0xffffff, 0.22, 0.312)
  m.map = tex(768, 192, (c) => {
    c.fillStyle = '#101217'
    c.fillRect(0, 0, 768, 192)
    c.strokeStyle = '#c6ccd4'
    c.lineWidth = 6
    c.strokeRect(5, 5, 758, 182)
    c.textAlign = 'center'
    c.fillStyle = '#e0e4e9'
    c.font = 'italic 900 95px Arial'
    c.fillText('V8  TWIN TURBO', 384, 105, 660)
    c.fillStyle = '#ffad21'
    c.font = 'bold 43px Arial'
    c.fillText('H Y B R I D    /    M c L A R E N', 384, 164, 585)
  })
  return m
}
function palette(f: Finish) {
  return {
    carbon: f.carbon,
    black: f.seal,
    case: finish('V8 block', 0x717883, 0.65, 0.349),
    drive: finish('Hybrid inverter', 0x979ca1, 0.658, 0.312),
    steel: finish('V8 steel', 0x8c939c, 0.718, 0.27),
    bright: finish('Billet aluminium', 0xd2dade, 0.783, 0.221),
    dark: finish('V8 gaskets', 0x363a40, 0.335, 0.387),
    lead: finish('V8 looms', 0x1a1c20, 0.148, 0.501),
    heat: finish('Exhaust primaries', 0xd1ad78, 0.691, 0.261),
    burn: finish('Heat discolouration', 0x645886, 0.517, 0.249),
    blue: finish('Oil return fittings', 0x2c4f8c, 0.506, 0.235),
    gold: finish('Bellows', 0xce9c50, 0.751, 0.287),
    plenum: finish('V8 airbox', 0x252830, 0.313, 0.296),
    turbo: finish('Turbo compressor', 0xb8c3cd, 0.693, 0.279),
    paint: finish('V8 cam covers', 0xc54d0c, 0.427, 0.281),
    orange: finish('High voltage cable', 0xf5530a, 0.157, 0.376),
    spring: finish('Inboard coilovers', 0xe69f1c, 0.44, 0.246),
    stripe: finish('Plenum stripes', 0xff990c, 0.194, 0.342),
    script: plenumPlate(),
    stamp: plaque(),
  }
}
const banks = [-1, 1]
function cell(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, hose, sticker, torus } = k
  box(m.carbon, [1.179, 0.166, 0], [1.277, 0.008, 0.734])
  box(m.carbon, [0.546, 0.424, 0], [0.02, 0.503, 0.738])
  for (const s of banks) {
    const z = s * 0.363
    patch(
      body,
      'Heat shield',
      m.carbon,
      10,
      2,
      (u, v) => V(0.549 + 1.277 * u, 0.164 + v * (0.36 - 0.027 * u), z),
      s < 0,
    )
    link(body, m.dark, [0.554, 0.524, z], [1.819, 0.496, z], 0.008)
    link(body, m.dark, [0.554, 0.185, z], [1.819, 0.185, z], 0.009)
    // Side impact members and dry-break reservoirs.
    for (const x of [0.71, 1.66]) {
      const h = 0.521 - 0.021 * (x - 0.662)
      box(m.dark, [x, h, s * 0.345], [0.057, 0.016, 0.038], 0.004)
      bolt(k, m, [x, h + 0.01, s * 0.345])
    }
    cyl(m.case, [0.63, 0.441, 0.291 * s], 0.059, 0.297, 'Y', 24)
    for (const y of [0.408, 0.568]) torus(m.gold, [0.63, y, 0.291 * s], 0.058, 0.0042)
    cyl(m.dark, [0.63, 0.599, 0.291 * s], 0.061, 0.021, 'Y', 24)
    cyl(m.bright, [0.63, 0.614, 0.291 * s], 0.049, 0.012, 'Y', 24)
    cyl(m.dark, [0.63, 0.626, 0.291 * s], 0.033, 0.011, 'Y', 10)
    torus(m.stripe, [0.63, 0.634, 0.291 * s], 0.025, 0.0036)
    box(m.bright, [0.63, 0.634, 0.291 * s], [0.009, 0.01, 0.032])
    hose(
      m.lead,
      0.012,
      [0.646, 0.466, 0.291 * s],
      [0.709, 0.473, 0.317 * s],
      [0.804, 0.364, 0.303 * s],
      [0.963, 0.271, 0.132 * s],
    )
  }
  // A finned inverter behind the driver's cradle with separate phase leads.
  box(m.drive, [0.64, 0.45, 0], [0.158, 0.411, 0.399], 0.02)
  box(m.dark, [0.64, 0.633, 0], [0.171, 0.064, 0.386], 0.01)
  for (let i = -7; i <= 7; i++) {
    box(m.case, [0.64, 0.658, 0.021 * i], [0.171, 0.026, 0.009])
  }
  box(m.bright, [0.64, 0.671, 0], [0.09, 0.011, 0.288], 0.004)
  sticker(m.stamp, [0.64, 0.677, 0], 0.28, 0.079)
  for (const s of banks) {
    for (const x of [0.589, 0.699]) bolt(k, m, [x, 0.666, 0.171 * s], 0.007)
    const end = s * 0.205
    for (const [i, x] of [0.697, 0.654, 0.611].entries()) {
      const y = 0.544 + i * 0.016
      cyl(m.dark, [x, y, end], 0.021, 0.034, 'Z', 8)
      cyl(m.steel, [x, y, s * 0.221], 0.018, 0.015, 'Z', 8)
      const r = 0.268 + i * 0.034
      const path: XYZ[] = [
        [x, y, s * 0.222],
        [x, y + 0.029, s * 0.237],
        [x + 0.015, 0.647 + i * 0.015, s * (0.246 + 0.011 * i)],
        [0.752 - 0.008 * i, 0.659 + 0.013 * i, s * r],
        [0.776, 0.616 + 0.012 * i, s * r],
        [0.799 + 0.029 * i, 0.578, s * r],
        [0.81 + 0.028 * i, 0.504, s * r],
        [0.785 - 0.019 * i, 0.366, s * 0.179],
      ]
      trace(
        body,
        m.orange.name,
        m.orange,
        0.012,
        path.map((p) => V(...p)),
        8,
        false,
        26,
      )
      cyl(m.dark, [0.808 + 0.029 * i, 0.532, s * r], 0.015, 0.024, 'Y', 8)
      cyl(m.drive, [0.808 + 0.029 * i, 0.548, s * r], 0.0155, 0.007, 'Y', 8)
    }
  }
}

const stations = [0.866, 0.994, 1.122, 1.25]
function powerBlock(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, hose, torus } = k
  box(m.dark, [1.057, 0.228, 0], [0.647, 0.096, 0.344], 0.023)
  box(m.steel, [1.057, 0.278, 0], [0.625, 0.019, 0.37], 0.009)
  cyl(m.case, [1.051, 0.347, 0], 0.137, 0.632, 'X', 24)
  cyl(m.drive, [0.759, 0.364, 0], 0.158, 0.054, 'X', 24)
  for (let j = 0; j < 4; j++) cyl(m.dark, [0.737 + 0.014 * j, 0.364, 0], 0.164, 0.004, 'X', 24)
  for (const s of banks) {
    const y = 0.518
    const z = 0.161 * s
    // Aluminium crankcase, slanted heads, two exposed cam lobes per cover.
    box(m.case, [1.05, 0.407, 0.113 * s], [0.535, 0.261, 0.18], 0.02).rotation.x = s * 0.724
    box(m.dark, [1.05, 0.483, z], [0.532, 0.116, 0.162], 0.018).rotation.x = s * 0.46
    box(m.paint, [1.05, y, z], [0.545, 0.078, 0.187], 0.019).rotation.x = s * 0.267
    for (const d of [-1, 1]) {
      cyl(m.dark, [1.05, y + 0.034 - 0.018 * d, (0.169 + 0.058 * d) * s], 0.034, 0.527, 'X', 16)
      for (const x of [0.787, 1.313]) {
        cyl(m.bright, [x, y + 0.034 - 0.018 * d, (0.169 + 0.058 * d) * s], 0.036, 0.012, 'X', 16)
      }
    }
    const rail = 0.221 * s
    cyl(m.steel, [1.05, 0.575, rail], 0.011, 0.543, 'X', 14)
    for (const [j, x] of stations.entries()) {
      // Ignition and charge pipes run separately from the fuel gallery.
      cyl(m.dark, [x, 0.568, rail], 0.015, 0.044, 'Y', 10)
      cyl(m.gold, [x, 0.588, rail], 0.013, 0.014, 'Y', 8)
      cyl(m.blue, [x, 0.598, rail], 0.009, 0.011, 'Y', 8)
      hose(
        m.lead,
        0.0052,
        [x, 0.598, rail],
        [x + 0.013, 0.616, 0.211 * s],
        [x + 0.02, 0.607, 0.186 * s],
        [x + 0.026, 0.564, 0.167 * s],
      )
      hose(
        m.steel,
        0.033,
        [x, 0.509, 0.155 * s],
        [x, 0.562, 0.112 * s],
        [x, 0.605, 0.073 * s],
        [x, 0.637, 0.071 * s],
      )
      const xx = x + (j % 2 === 0 ? 0.023 : -0.023)
      cyl(m.dark, [xx, 0.535, 0.241 * s], 0.01, 0.043, 'Y', 8)
      bolt(k, m, [xx, 0.557, 0.241 * s], 0.005)
    }
    // Plenums are separated by a narrow carbon spine, with longitudinal,
    // mirror-oriented identification plates that read from each side.
    const center = 0.119 * s
    box(m.plenum, [1.055, 0.625, center], [0.583, 0.122, 0.152], 0.047)
    box(m.carbon, [1.046, 0.66, center], [0.535, 0.042, 0.131], 0.017)
    box(m.stripe, [1.045, 0.681, center], [0.503, 0.011, 0.108], 0.004)
    box(m.bright, [1.044, 0.687, center], [0.48, 0.01, 0.096], 0.004)
    patch(body, m.script.name, m.script, 1, 1, (u, v) =>
      V(1.044 + s * (u - 0.5) * 0.438, 0.6927, center + s * (0.5 - v) * 0.079),
    )
    for (const x of [0.814, 1.274]) bolt(k, m, [x, 0.692, center], 0.005)
    for (const x of [0.827, 1.264]) {
      box(m.steel, [x, 0.601, 0.206 * s], [0.028, 0.008, 0.044])
      bolt(k, m, [x, 0.606, 0.192 * s], 0.005)
    }
  }
  box(m.carbon, [1.06, 0.598, 0], [0.592, 0.116, 0.103], 0.013)
  box(m.stripe, [1.07, 0.655, 0], [0.559, 0.006, 0.014], 0.002)
  for (let i = 0; i < 12; i++) {
    const x = 0.838 + 0.04 * i
    box(m.dark, [x, 0.66, 0], [0.016, 0.009, 0.085], 0.003)
  }
  // Central service strip and thermostatic valve.
  box(m.carbon, [1.369, 0.564, 0], [0.113, 0.108, 0.242], 0.012)
  box(m.bright, [1.373, 0.619, 0], [0.085, 0.011, 0.226], 0.006)
  cyl(m.dark, [1.381, 0.628, 0], 0.031, 0.009, 'Y', 16)
  torus(m.gold, [1.381, 0.634, 0], 0.025, 0.003)
  cyl(m.case, [1.381, 0.635, 0], 0.015, 0.009, 'Y', 6)
  for (const s of banks) bolt(k, m, [1.371, 0.625, 0.062 * s])
}

function headers(k: Tools, m: Materials, s: number) {
  const { cyl, hose } = k
  // Four primaries meet at one collector on each bank. The tubes nearest the
  // flywheel run inside the long primaries from the front cylinders.
  for (const [j, x] of stations.entries()) {
    const upper = j % 2 === 0
    const z = (0.338 - j * 0.026) * s
    const y = upper ? 0.499 : 0.433
    const mouth = (j < 2 ? 0.299 : 0.251) * s
    const height = upper ? 0.426 : 0.377
    cyl(m.steel, [x, 0.421, 0.218 * s], 0.032, 0.059, 'Z', 12)
    cyl(m.burn, [x, 0.421, 0.244 * s], 0.026, 0.008, 'Z', 12)
    const start: XYZ[] = [
      [x, 0.421, 0.245 * s],
      [x, 0.424, 0.26 * s],
    ]
    if (j < 3) start.push([x, y - 0.012, z - 0.022 * s])
    hose(
      m.heat,
      0.0204,
      ...start,
      [x + 0.043, y, z],
      [x + 0.092, y, z],
      [1.349, y - 0.009, z],
      [1.387, height + 0.009, mouth],
      [1.438, height, mouth],
    )
    for (const a of [0.969, 1.093, 1.227, 1.321]) {
      if (a < x + 0.081) continue
      const p = y - (0.009 * Math.max(0, a - x - 0.092)) / (1.349 - x - 0.092)
      cyl(m.burn, [a, p, z], 0.0216, 0.012, 'X', 12)
      cyl(m.steel, [a + 0.005, p, z], 0.0221, 0.003, 'X', 12)
    }
  }
  cyl(m.burn, [1.444, 0.404, 0.273 * s], 0.059, 0.057, 'X', 22, 0.04)
  cyl(m.gold, [1.421, 0.404, 0.273 * s], 0.06, 0.008, 'X', 22)
}
function compressor(body: T.Group, k: Tools, m: Materials, s: number) {
  const { hose, cyl, torus } = k
  const x = 1.483,
    z = 0.272 * s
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
  cyl(m.bright, [x, 0.59, z], 0.013, 0.016, 'Y', 16, 0.007)
  cyl(m.dark, [x, 0.599, z], 0.006, 0.006, 'Y', 6)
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
  // Charge-air pipe feeds the plenum from the compressor's tangent.
  hose(
    m.turbo,
    0.03,
    [x - 0.058, 0.543, z],
    [x - 0.064, 0.554, 0.219 * s],
    [x - 0.063, 0.576, 0.169 * s],
    [1.383, 0.612, 0.127 * s],
    [1.351, 0.619, 0.12 * s],
    [1.295, 0.621, 0.12 * s],
  )
  cyl(m.lead, [1.347, 0.62, 0.12 * s], 0.035, 0.048, 'X', 20)
  for (const t of [1.33, 1.362]) cyl(m.steel, [t, 0.62, 0.12 * s], 0.036, 0.008, 'X', 20)
  hose(
    m.heat,
    0.042,
    [1.486, 0.397, z],
    [1.563, 0.399, z],
    [1.617, 0.417, 0.303 * s],
    [1.67, 0.459, 0.312 * s],
    [1.751, 0.504, 0.295 * s],
    [1.863, 0.51, 0.295 * s],
    [1.965, 0.51, 0.295 * s],
  )
  for (const [xx, yy, zz, a] of [
    [1.553, 0.399, 0.272, 0.15],
    [1.617, 0.417, 0.303, 0.545],
    [1.688, 0.473, 0.308, 0.588],
    [1.763, 0.506, 0.295, 0.167],
    [1.887, 0.51, 0.295, 0],
    [1.941, 0.51, 0.295, 0],
  ]) {
    const joint = cyl(m.burn, [xx, yy, zz * s], 0.044, 0.025, 'X', 20)
    joint.rotation.z += a
    cyl(m.steel, [xx, yy, zz * s], 0.045, 0.004, 'X', 20).rotation.z += a
  }
  // Braided oil feed and actuator link.
  hose(
    m.lead,
    0.007,
    [1.478, 0.468, z],
    [1.519, 0.447, 0.2 * s],
    [1.529, 0.49, 0.16 * s],
    [1.526, 0.553, 0.115 * s],
    [1.472, 0.573, 0.106 * s],
    [1.39, 0.528, 0.092 * s],
  )
  cyl(m.blue, [1.532, 0.513, 0.159 * s], 0.014, 0.022, 'Y', 8)
  cyl(m.dark, [1.582, 0.467, 0.199 * s], 0.026, 0.11, 'Y', 16)
  cyl(m.turbo, [1.582, 0.522, 0.199 * s], 0.031, 0.023, 'Y', 16)
  torus(m.gold, [1.582, 0.533, 0.199 * s], 0.023, 0.004)
  link(body, m.bright, [1.582, 0.421, 0.2 * s], [1.546, 0.403, 0.252 * s], 0.007)
}

function transaxle(body: T.Group, k: Tools, m: Materials) {
  const { box, cyl, torus } = k
  cyl(m.case, [1.397, 0.352, 0], 0.171, 0.146, 'X', 28, 0.11)
  for (let i = 0; i < 4; i++)
    cyl(m.steel, [1.339 + i * 0.034, 0.352, 0], 0.17 - 0.013 * i, 0.009, 'X', 26)
  cyl(m.dark, [1.638, 0.363, 0], 0.124, 0.371, 'X', 24, 0.102)
  box(m.case, [1.456, 0.458, 0], [0.198, 0.154, 0.245], 0.036)
  for (let i = 0; i < 9; i++) {
    const x = 1.477 + 0.042 * i
    cyl(m.case, [x, 0.363, 0], 0.133 - i * 0.003, 0.011, 'X', 20)
    box(m.steel, [x, 0.467, 0], [0.015, 0.087, 0.154], 0.006)
  }
  cyl(m.dark, [1.48, 0.36, 0], 0.088, 0.351, 'Z', 18)
  cyl(m.steel, [1.48, 0.36, 0], 0.024, 0.704, 'Z', 16)
  for (const s of banks) {
    for (let j = 0; j < 4; j++)
      cyl(m.dark, [1.48, 0.36, s * (0.17 + 0.013 * j)], 0.049 - 0.004 * j, 0.009, 'Z', 14)
    cyl(m.gold, [1.48, 0.36, s * 0.223], 0.032, 0.015, 'Z', 14)
  }
  box(m.dark, [1.503, 0.533, 0], [0.115, 0.046, 0.178], 0.012)
  cyl(m.steel, [1.502, 0.559, 0], 0.044, 0.016, 'Y', 18)
  torus(m.stripe, [1.502, 0.57, 0], 0.037, 0.004)
  cyl(m.dark, [1.502, 0.573, 0], 0.026, 0.014, 'Y', 8)
  for (const s of banks) {
    // Pushrod dampers and spring retainers flank the transaxle.
    const a = V(1.59, 0.58, 0.053 * s),
      b = V(1.851, 0.506, 0.195 * s)
    const n = b.clone().sub(a).normalize(),
      perp = V(0, -n.z, n.y).normalize(),
      rad = perp.clone().cross(n)
    const point = (t: number) => a.clone().lerp(b, t)
    const section = (metal: Metal, u: number, v: number, r: number) =>
      link(body, metal, point(u).toArray() as XYZ, point(v).toArray() as XYZ, r, 12)
    section(m.bright, 0, 1, 0.012)
    section(m.gold, 0.12, 0.742, 0.019)
    for (const [u, v] of [
      [0.04, 0.12],
      [0.189, 0.216],
      [0.73, 0.81],
      [0.89, 0.96],
    ])
      section(m.dark, u, v, 0.033)
    section(m.bright, 0.71, 0.732, 0.034)
    section(m.bright, 0.203, 0.228, 0.034)
    const coil = Array.from({ length: 98 }, (_, i) => {
      const t = i / 97,
        a = t * 2 * PI * 8.5
      return point(0.225 + 0.493 * t)
        .addScaledVector(perp, 0.029 * Math.sin(a))
        .addScaledVector(rad, 0.029 * Math.cos(a))
    })
    trace(body, m.spring.name, m.spring, 0.005, coil, 6, false, 98)
    box(m.dark, [1.589, 0.55, 0.053 * s], [0.071, 0.083, 0.066], 0.009)
    bolt(k, m, [1.589, 0.592, 0.053 * s], 0.011)
    link(body, m.steel, [1.589, 0.524, 0.053 * s], [1.504, 0.472, 0.112 * s], 0.012)
    box(m.dark, [1.85, 0.49, 0.195 * s], [0.053, 0.061, 0.071], 0.007)
    bolt(k, m, [1.848, 0.522, 0.195 * s], 0.009)
    link(body, m.case, [1.853, 0.479, 0.197 * s], [1.727, 0.324, 0.332 * s], 0.014)
    link(body, m.dark, [1.853, 0.479, 0.197 * s], [1.794, 0.397, 0.061 * s], 0.015)
  }
}

export function createPower(body: T.Group, f: Finish) {
  const k = kit(body),
    m = palette(f)
  cell(body, k, m)
  powerBlock(body, k, m)
  transaxle(body, k, m)
  for (const s of banks) {
    headers(k, m, s)
    compressor(body, k, m, s)
  }
  function setStyle(style: Style) {
    const gulf = style === 'gulf',
      noir = style === 'noir'
    m.paint.color.setHex(gulf ? 0x307eb0 : noir ? 0x35363a : 0xe96704)
    m.stripe.color.setHex(gulf ? 0xff6501 : noir ? 0xe8281d : 0xffa300)
    m.spring.color.setHex(gulf ? 0xff6514 : noir ? 0x0c62d9 : 0xf4ab12)
    m.plenum.color.setHex(gulf ? 0x172740 : noir ? 0x171a23 : 0x2a2d31)
  }
  setStyle('plain')
  return { setStyle }
}
