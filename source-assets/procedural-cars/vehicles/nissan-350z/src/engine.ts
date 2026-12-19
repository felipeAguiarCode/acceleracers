import { hood, hoodWidth } from './shape'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  bell,
  mat,
  mix,
  patch,
  PI,
  smooth,
  spline,
  tex,
  trace,
  V,
  type Finish,
  type XYZ,
} from './geometry'

type Axis = 'X' | 'Y' | 'Z'
type Metal = T.MeshStandardMaterial

function finish(name: string, tone: number, metal: number, rough: number) {
  const m = mat(tone, metal, rough)
  m.name = name
  return m
}

function kit(body: T.Group) {
  const box = (m: Metal, p: XYZ, size: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size), m, ...p)
  function cyl(m: Metal, p: XYZ, r: number, h: number, axis: Axis = 'Y', n = 18, top = r) {
    const o = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function hose(m: Metal, r: number, ...pts: XYZ[]) {
    const steps = r > 0.02 ? 12 : r > 0.006 ? 8 : 6
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      steps,
      false,
      pts.length === 2 ? 1 : pts.length * 4,
    )
  }
  function torus(m: Metal, p: XYZ, r: number, t: number, axis: Axis = 'Y') {
    const o = add(body, m.name, new T.TorusGeometry(r, t, 6, r > 0.039 ? 38 : 18), m, ...p)
    if (axis === 'Y') o.rotation.x = PI / 2
    if (axis === 'X') o.rotation.y = PI / 2
    return o
  }
  function sticker(m: Metal, p: XYZ, width: number, length: number) {
    return patch(body, m.name, m, 1, 1, (u, v) =>
      V(p[0] + (v - 0.5) * length, p[1], p[2] + (u - 0.5) * width),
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

function perforated(name: string, label: string) {
  const m = finish(name, 0xffffff, 0.11, 0.489)
  m.map = tex(512, 512, (c) => {
    c.fillStyle = '#303136'
    c.fillRect(0, 0, 512, 512)
    for (let j = 0; j <= 25; j++)
      for (let i = 0; i <= 25; i++) {
        const x = i * 20 + 7 + (j % 2) * 10,
          y = j * 20 + 7
        if (x > 46 && x < 466 && y > 205 && y < 307) continue
        c.fillStyle = '#444548'
        c.beginPath()
        c.arc(x, y + 2, 6, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#18181a'
        c.beginPath()
        c.arc(x, y, 6, 0, 2 * PI)
        c.fill()
      }
    c.font = 'bold 47px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#494a4d'
    c.fillText(label, 256, 260, 388)
    c.fillStyle = '#111216'
    c.fillText(label, 256, 257, 388)
  })
  return m
}

function v6Letters() {
  const logo = finish('V6 3.5 emblem', 0xf0f0ee, 0.48, 0.329)
  logo.map = tex(512, 282, (c) => {
    c.fillStyle = '#ffffff'
    c.fill(new Path2D('M2 6H67L144 102L221 6H283L172 141H115Z'))
    const six = new Path2D(
      'M491 42H359Q341 42 341 56V59H465Q499 59 499 95V105Q499 141 465 141H321Q289 141 289 108V44Q289 6 327 6H491ZM341 91V100Q341 109 350 109H442Q448 109 448 103V97Q448 91 442 91Z',
    )
    c.fill(six, 'evenodd')
    c.fill(
      new Path2D(
        'M116 164H219Q245 164 245 187V199Q245 211 232 215Q245 217 245 234V245Q245 267 219 267H116V241H204Q210 241 210 235V231Q210 226 204 226H141V204H204Q210 204 210 198V195Q210 190 204 190H116Z M257 241H286V267H257ZM297 164H419V190H331V202H395Q424 202 424 226V243Q424 267 396 267H297V241H384Q390 241 390 236V232Q390 227 384 227H297Z',
      ),
    )
  })
  logo.alphaTest = 0.5
  return logo
}
export function createEngine(body: T.Group, { dark, paint, seal, chrome }: Finish): void {
  const { box, hose, cyl, torus, sticker } = kit(body)
  const plastic = finish('VQ35DE cover', 0x262728, 0.13, 0.483),
    alloy = finish('VQ35DE aluminium', 0x8a8c8e, 0.63, 0.455),
    intake = finish('Intake plenum', 0xb6b6b2, 0.47, 0.454),
    brace = finish('Strut tower brace', 0xd3d2cb, 0.55, 0.325),
    iron = finish('Cast iron', 0x616363, 0.6, 0.456),
    cad = finish('Plated fasteners', 0xc7ad75, 0.65, 0.33),
    cable = finish('Wiring looms', 0x191b20, 0.06, 0.532),
    pipe = finish('Radiator hoses', 0x232527, 0.047, 0.52),
    belt = finish('Drive belt', 0x131518, 0.044, 0.6),
    duct = finish('Intake duct', 0x212227, 0.108, 0.45),
    filter = finish('Air cleaner housing', 0x303239, 0.15, 0.417),
    cool = finish('Coolant reservoir', 0xdfdcca, 0.1, 0.528),
    warning = finish('Dipstick', 0xfbb309, 0.06, 0.384),
    fluid = finish('Power steering reservoir', 0xa9a78c, 0.11, 0.525),
    trim = finish('Radiator support', 0x292a2f, 0.144, 0.483),
    rubber = finish('Cowl seal', 0x131417, 0.072, 0.498)
  function bolt(x: number, y: number, z: number, r = 0.006) {
    cyl(iron, [x, y, z], r * 1.51, 0.0025, 'Y', 12)
    cyl(cad, [x, y + 0.004, z], r, 0.007, 'Y', 6)
  }
  function cap(x: number, y: number, z: number, r: number, m = plastic) {
    cyl(seal, [x, y - 0.011, z], r * 0.93, 0.017)
    cyl(m, [x, y, z], r, 0.012, 'Y', 26)
    cyl(m, [x, y + 0.005, z], r * 0.87, 0.007, 'Y', 24)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      cyl(m, [x + r * Math.cos(a), y, z + r * Math.sin(a)], 0.002, 0.012, 'Y', 6)
    }
  }
  function sleeve(m: Metal, p: XYZ, r: number, w: number, axis: XYZ) {
    const o = cyl(m, p, r, w, 'Y', 24)
    o.quaternion.setFromUnitVectors(V(0, 1, 0), V(...axis).normalize())
  }

  // The alloy sump, timing case, banks and accessory drive lie under the two top castings.
  function block() {
    box(iron, [-1.257, 0.309, 0], [0.509, 0.126, 0.258], 0.018)
    box(alloy, [-1.268, 0.383, 0], [0.536, 0.051, 0.28], 0.007)
    box(alloy, [-1.275, 0.487, 0], [0.531, 0.189, 0.336], 0.024)
    box(iron, [-1.263, 0.591, 0], [0.482, 0.11, 0.232], 0.029)
    box(alloy, [-1.549, 0.467, 0], [0.037, 0.236, 0.302], 0.019)
    box(alloy, [-1.537, 0.55, 0], [0.043, 0.135, 0.402], 0.019)
    for (const sign of [1, -1]) {
      const bank = box(alloy, [-1.262, 0.5, 0.134 * sign], [0.447, 0.162, 0.171], 0.009)
      bank.rotation.x = (sign * PI) / 6
      const lid = box(iron, [-1.262, 0.588, 0.18 * sign], [0.458, 0.056, 0.176], 0.014)
      lid.rotation.x = (sign * PI) / 6
      hose(
        cad,
        0.009,
        [-1.486, 0.584, 0.232 * sign],
        [-1.387, 0.586, 0.239 * sign],
        [-1.078, 0.586, 0.239 * sign],
        [-1.051, 0.546, 0.254 * sign],
      )
      hose(
        cable,
        0.011,
        [-1.639, 0.475, 0.255 * sign],
        [-1.523, 0.576, 0.26 * sign],
        [-1.248, 0.57, 0.267 * sign],
        [-1.06, 0.574, 0.263 * sign],
        [-0.887, 0.518, 0.279 * sign],
      )
      for (const x of [-1.4, -1.264, -1.128]) {
        cyl(duct, [x, 0.608, 0.222 * sign], 0.024, 0.036)
        box(cable, [x, 0.6, 0.244 * sign], [0.041, 0.027, 0.052], 0.005)
        hose(
          cable,
          0.005,
          [x, 0.605, 0.245 * sign],
          [x + 0.014, 0.601, 0.278 * sign],
          [x + 0.034, 0.571, 0.269 * sign],
        )
        hose(
          alloy,
          0.023,
          [x, 0.47, 0.214 * sign],
          [x, 0.463, 0.278 * sign],
          [x + 0.042, 0.377, 0.298 * sign],
          [-1.04, 0.286, 0.256 * sign],
        )
        bolt(x + 0.053, 0.596, 0.222 * sign)
      }
      for (let i = 0; i < 7; i++)
        cyl(iron, [-1.51 + i * 0.076, 0.565, 0.235 * sign], 0.016, 0.038, 'Y', 12)
    }
    const pulley = (z: number, y: number, r: number) => {
      cyl(iron, [-1.58, y, z], r, 0.042, 'X', 28)
      cyl(belt, [-1.6, y, z], r + 0.003, 0.024, 'X', 28)
      cyl(alloy, [-1.617, y, z], r * 0.8, 0.013, 'X', 26)
      cyl(iron, [-1.628, y, z], r * 0.42, 0.019, 'X', 15)
      cyl(cad, [-1.637, y, z], 0.011, 0.01, 'X', 6)
      for (let j = 0; j < 6; j++) {
        const a = (2 * PI * j) / 6
        cyl(
          iron,
          [-1.624, y + r * 0.61 * Math.sin(a), z + r * 0.61 * Math.cos(a)],
          r * 0.095,
          0.002,
          'X',
          8,
        )
      }
    }
    pulley(0, 0.354, 0.071)
    pulley(-0.127, 0.506, 0.063)
    pulley(0.128, 0.492, 0.056)
    pulley(0.011, 0.53, 0.05)
    for (const s of [1, -1]) {
      const z = s * 0.128
      const o = box(belt, [-1.601, 0.391, z * 0.924], [0.025, 0.198, 0.005])
      o.rotation.x = s * 0.727
    }
    box(belt, [-1.6, 0.55, -0.01], [0.026, 0.004, 0.257]).rotation.x = 0.09
    cyl(alloy, [-1.519, 0.449, 0.223], 0.061, 0.146, 'X')
    for (let i = 0; i < 9; i++) torus(iron, [-1.566 + 0.009 * i, 0.449, 0.223], 0.061, 0.002, 'X')
  }
  // Two contiguous contoured shells reproduce the black timing cover and the bare rear plenum.
  // Returning the height lets the satin badges and recessed fasteners follow the tool surface.
  function shells() {
    const front = -1.567,
      gap = -1.273,
      back = -1.002
    const coverProfile = [
      [front, 0.156, 0.612],
      [front + 0.006, 0.191, 0.635],
      [front + 0.018, 0.202, 0.648],
      [-1.493, 0.216, 0.671],
      [-1.438, 0.216, 0.681],
      [-1.353, 0.212, 0.692],
      [-1.306, 0.212, 0.694],
      [gap - 0.011, 0.203, 0.695],
      [gap, 0.194, 0.685],
    ]
    function blackHeight(x: number, z: number) {
      const w = spline(coverProfile, x),
        a = Math.abs(z)
      const edge = a / w
      const creases = 0.008 * smooth(0.6, 0.69, edge) * smooth(0.75, 0.69, edge)
      const bolt1 = bell(x, -1.459, 0.018) * bell(a, 0.153, 0.018)
      const oil = bell(x, -1.344, 0.044) * bell(z, 0.175, 0.043)
      return (
        spline(coverProfile, x, 2) -
        0.033 * smooth(0.865, 1, edge) -
        0.004 * edge ** 2 +
        0.68 * creases -
        0.023 * bolt1 -
        0.044 * oil
      )
    }
    const plenumHoles = [
      [-1.218, -0.104],
      [-1.111, -0.092],
      [-1.148, 0],
      [-1.181, 0.093],
      [-1.248, 0.087],
      [-1.229, -0.002],
    ]
    const rearProfile = [
      [gap - 0.01, 0.15, 0.649],
      [gap - 0.003, 0.18, 0.677],
      [gap + 0.018, 0.19, 0.692],
      [-1.168, 0.191, 0.709],
      [-1.056, 0.188, 0.722],
      [-1.019, 0.168, 0.72],
      [back, 0.122, 0.682],
    ]
    function castHeight(x: number, z: number) {
      const edge = Math.abs(z / spline(rearProfile, x))
      let y = spline(rearProfile, x, 2) - 0.039 * smooth(0.823, 1, edge) - 0.005 * edge ** 2
      for (const [x0, z0] of plenumHoles) y -= 0.024 * bell(x, x0, 0.018) * bell(z, z0, 0.018)
      for (let i = 0; i < 6; i++)
        y +=
          0.006 * bell(z, -0.146 + i * 0.0584, 0.017) * smooth(back, -1.041, x) * smooth(gap, -1.227, x)
      return y
    }
    function form(m: Metal, profile: number[][], height: (x: number, z: number) => number) {
      const point = (u: number, v: number) => {
        const x = mix(profile[0][0], profile[profile.length - 1][0], v)
        const z = (u * 2 - 1) * spline(profile, x)
        return V(x, height(x, z), z)
      }
      patch(body, m.name, m, 82, 53, point)
      for (const s of [0, 1])
        for (const side of [true, false]) {
          patch(body, m.name, m, side ? 51 : 82, 3, (u, v) => {
            const p = side ? point(s, u) : point(u, s)
            p.y = mix(p.y, 0.55, v)
            p.z *= 1 - 0.043 * v
            return p
          })
        }
    }
    form(plastic, coverProfile, blackHeight)
    form(intake, rearProfile, castHeight)
    for (const [x, z] of plenumHoles) {
      const y = castHeight(x, z)
      cyl(iron, [x, y + 0.003, z], 0.01, 0.006, 'Y', 14)
      cyl(cad, [x, y + 0.006, z], 0.006, 0.005, 'Y', 6)
    }
    for (const s of [-1, 1]) {
      const y = blackHeight(-1.459, 0.153 * s)
      cyl(seal, [-1.459, y + 0.002, 0.153 * s], 0.015, 0.01)
      bolt(-1.459, y + 0.008, 0.153 * s, 0.005)
      box(alloy, [-1.13, 0.654, 0.19 * s], [0.208, 0.023, 0.04], 0.006)
      for (const x of [-1.056, -1.126, -1.217]) bolt(x, 0.664, s * 0.205)
    }
    const lettering = v6Letters()
    patch(body, lettering.name, lettering, 14, 16, (u, v) => {
      const x = mix(-1.403, -1.339, v),
        z = (u - 0.5) * 0.116
      return V(x, blackHeight(x, z) + 0.0014, z)
    })
    const mid = -1.456,
      badgeHeight = blackHeight(mid, 0)
    cyl(seal, [mid, badgeHeight + 0.0002, 0], 0.034, 0.002, 'Y', 42).rotation.z = 0.18
    torus(brace, [mid, badgeHeight + 0.003, 0], 0.029, 0.003).rotation.set(PI * 0.5, 0, 0.175, 'ZXY')
    box(brace, [mid, badgeHeight + 0.006, 0], [0.016, 0.005, 0.075], 0.002).rotation.z = 0.18
    const badge = tag('Nissan engine badge', '#cccecc', '#232323', 'N I S S A N')
    patch(body, badge.name, badge, 1, 1, (u, v) =>
      V(mid + 0.014 * (v - 0.5), badgeHeight + 0.009 + 0.0025 * (v - 0.5), 0.071 * (u - 0.5)),
    )
    cyl(seal, [-1.344, 0.659, 0.175], 0.036, 0.058)
    cap(-1.344, 0.69, 0.175, 0.031, duct)
    box(plastic, [-1.344, 0.703, 0.175], [0.011, 0.011, 0.056], 0.003).rotation.y = 0.515
    hose(duct, 0.006, [-1.349, 0.491, 0.258], [-1.39, 0.594, 0.289], [-1.452, 0.68, 0.29])
    torus(warning, [-1.455, 0.688, 0.29], 0.016, 0.005, 'X').rotation.y = 1.08
    cyl(warning, [-1.451, 0.67, 0.29], 0.007, 0.019)
  }

  function transverseBrace() {
    const support = finish('Strut mounts', 0x24272b, 0.474, 0.329)
    const center = -1.276
    const profile = [
      [0, 0.788],
      [0.216, 0.788],
      [0.325, 0.783],
      [0.397, 0.774],
      [0.425, 0.765],
      [0.532, 0.744],
    ]
    const bar = (z: number) => V(center - 0.002 * bell(z, 0, 0.119), spline(profile, Math.abs(z)), z)
    patch(body, brace.name, brace, 32, 73, (u, v) => {
      const t = 2 * PI * u,
        n = bar(mix(-0.411, 0.411, v))
      const cos = Math.cos(t),
        sin = Math.sin(t)
      n.x += 0.022 * Math.sign(cos) * Math.pow(Math.abs(cos), 0.77)
      n.y += 0.013 * Math.sign(sin) * Math.pow(Math.abs(sin), 0.87)
      return n
    })
    for (const sign of [1, -1]) {
      const z = 0.506 * sign
      const p = (x: number, y: number, delta: number): XYZ => [x, y, z + sign * delta]
      cyl(paint, p(center, 0.593, 0), 0.103, 0.255, 'Y', 32, 0.083)
      torus(paint, p(center, 0.72, 0), 0.072, 0.008)
      cyl(support, p(center, 0.729, 0), 0.082, 0.016, 'Y', 8)
      cyl(iron, p(center, 0.74, 0), 0.042, 0.01, 'Y', 26)
      torus(seal, p(center, 0.745, 0), 0.027, 0.006)
      bolt(center, 0.747, z, 0.012)
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3
        const x0 = center + 0.064 * Math.cos(a)
        const z0 = 0.064 * Math.sin(a)
        cyl(brace, p(x0, 0.739, z0), 0.014, 0.004)
        bolt(x0, 0.743, z + z0 * sign, 0.01)
      }
      box(support, p(center, 0.738, -0.075), [0.058, 0.025, 0.051], 0.006)
      sleeve(chrome, [center, 0.765, 0.419 * sign], 0.017, 0.027, [0, -0.224, sign])
      sleeve(support, [center, 0.758, 0.449 * sign], 0.016, 0.041, [0, -0.224, sign])
      sleeve(cad, [center, 0.766, 0.419 * sign], 0.018, 0.007, [0, -0.224, sign])
      box(iron, p(center, 0.74, -0.054), [0.039, 0.027, 0.066], 0.008).rotation.x = 0.312 * sign
      hose(
        cable,
        0.008,
        p(-1.637, 0.46, -0.059),
        p(-1.403, 0.616, 0.03),
        p(-1.331, 0.676, 0.067),
        p(-1.224, 0.681, 0.055),
        p(-1.1, 0.662, -0.083),
        p(-0.808, 0.585, -0.091),
      )
    }
  }
  function airSupply() {
    // Tangential inlet and cast throttle body. The rubber bellows isolate the air box from engine shake.
    hose(
      intake,
      0.051,
      [-1.059, 0.669, 0.047],
      [-0.99, 0.686, 0.041],
      [-0.953, 0.688, 0.072],
      [-0.95, 0.688, 0.128],
    )
    const flange = box(alloy, [-0.953, 0.688, 0.119], [0.107, 0.105, 0.019], 0.009)
    flange.rotation.y = -0.09
    for (const x of [-0.993, -0.915]) {
      box(iron, [x, 0.737, 0.121], [0.021, 0.016, 0.028], 0.004)
      bolt(x, 0.746, 0.121)
    }
    cyl(brace, [-0.959, 0.688, 0.149], 0.052, 0.057, 'Z', 24)
    torus(iron, [-0.959, 0.688, 0.168], 0.052, 0.003, 'Z')
    cyl(iron, [-1.005, 0.691, 0.148], 0.021, 0.032, 'X')
    cyl(alloy, [-1.024, 0.691, 0.148], 0.014, 0.008, 'X')
    hose(
      intake,
      0.042,
      [-0.956, 0.689, 0.169],
      [-0.969, 0.688, 0.227],
      [-1.029, 0.675, 0.285],
      [-1.112, 0.666, 0.32],
      [-1.23, 0.662, 0.33],
      [-1.293, 0.656, 0.331],
    )
    sleeve(iron, [-0.962, 0.689, 0.194], 0.046, 0.02, [-0.24, 0, 1])
    sleeve(chrome, [-0.963, 0.689, 0.197], 0.047, 0.009, [-0.24, 0, 1])
    const bend = new T.CatmullRomCurve3([
      V(-1.254, 0.653, 0.331),
      V(-1.369, 0.625, 0.33),
      V(-1.449, 0.592, 0.339),
      V(-1.547, 0.566, 0.37),
    ])
    add(body, duct.name, new T.TubeGeometry(bend, 32, 0.0475, 28), duct)
    for (const t of [0.089, 0.442, 0.716]) {
      const p = bend.getPointAt(t),
        d = bend.getTangentAt(t)
      sleeve(alloy, p.toArray(), 0.049, 0.01, d.toArray())
      box(iron, [p.x, p.y + 0.04, p.z + 0.027], [0.009, 0.012, 0.021], 0.003)
      cyl(alloy, [p.x, p.y + 0.044, p.z + 0.033], 0.005, 0.018, 'Z', 12)
    }
    for (let i = 0; i < 6; i++) {
      sleeve(duct, [-1.293 - i * 0.013, 0.645 - i * 0.00335, 0.331], 0.053, 0.008, [1, 0.255, 0])
    }
    box(duct, [-1.418, 0.632, 0.357], [0.047, 0.036, 0.044], 0.007)
    box(duct, [-1.419, 0.633, 0.381], [0.047, 0.035, 0.031], 0.004)
    hose(
      cable,
      0.007,
      [-1.412, 0.635, 0.38],
      [-1.439, 0.647, 0.405],
      [-1.42, 0.599, 0.434],
      [-1.389, 0.582, 0.435],
      [-1.341, 0.561, 0.464],
      [-1.295, 0.531, 0.485],
    )
    const root = new T.Group()
    root.position.set(-1.604, 0.532, 0.365)
    root.rotation.y = 0.295
    body.add(root)
    const a = kit(root)
    a.box(duct, [0, -0.077, 0], [0.201, 0.207, 0.199], 0.026)
    a.box(filter, [0, -0.012, 0], [0.161, 0.154, 0.228], 0.018)
    a.box(filter, [0.014, 0.036, 0], [0.155, 0.069, 0.239], 0.017)
    a.box(cable, [0, 0.071, 0], [0.018, 0.005, 0.234])
    a.box(filter, [-0.056, 0.017, 0], [0.102, 0.067, 0.214], 0.015)
    for (let j = -4; j <= 4; j++) {
      const z = 0.025 * j
      a.box(filter, [0.003, 0.065, z], [0.127, 0.024, 0.003], 0.001)
      a.box(filter, [-0.051, 0.05, z], [0.044, 0.017, 0.003]).rotation.z = 0.56
      a.box(filter, [-0.067, 0.022, z], [0.018, 0.049, 0.003]).rotation.z = 0.174
    }
    a.box(duct, [0.086, 0.014, -0.007], [0.103, 0.089, 0.099], 0.023)
    for (const s of [-1, 1]) {
      const z = s * 0.097
      a.box(iron, [0.001, 0.065, z], [0.047, 0.015, 0.013], 0.004)
      a.box(brace, [0.001, 0.074, z], [0.027, 0.006, 0.009], 0.001)
      a.cyl(brace, [-0.014, 0.075, z], 0.003, 0.016, 'Z', 10)
    }
    a.sticker(
      tag('Air filter label', '#fbe52d', '#161716', '▲ CAUTION', 'NISSAN  •  AIR CLEANER'),
      [-0.091, 0.051, 0],
      0.094,
      0.021,
    )
  }
  function plumbing() {
    const valve = finish('Breather fittings', 0x334a47, 0.36, 0.42)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        hose(
          i === 0 ? cad : cable,
          i === 0 ? 0.005 : 0.008,
          [-1.381, 0.515, s * 0.273],
          [-1.244, 0.562 - i * 0.015, s * (0.286 + i * 0.012)],
          [-1.036, 0.546 + i * 0.035, s * (0.3 + 0.031 * i)],
          [-0.956, 0.548 + i * 0.035, s * (0.249 + i * 0.06)],
          [-0.894, 0.603 + i * 0.014, s * (0.247 + 0.068 * i)],
          [-0.84, 0.601 + i * 0.014, s * (0.247 + 0.068 * i)],
        )
      }
      hose(
        pipe,
        0.014,
        [-1.58, 0.427, 0.201 * s],
        [-1.507, 0.536, 0.22 * s],
        [-1.35, 0.552, 0.3 * s],
        [-1.221, 0.571, 0.348 * s],
        [-1.136, 0.621, 0.377 * s],
        [-1.012, 0.655, 0.374 * s],
        [-0.827, 0.632, 0.368 * s],
      )
      for (let i = 0; i < 5; i++)
        torus(duct, [-1.1 + i * 0.009, 0.639 + 0.0026 * i, 0.377 * s], 0.014, 0.0017, 'X')
      hose(
        alloy,
        0.007,
        [-1.488, 0.427, 0.262 * s],
        [-1.429, 0.465, 0.328 * s],
        [-1.201, 0.492, 0.398 * s],
        [-1.103, 0.535, 0.44 * s],
        [-0.958, 0.609, 0.443 * s],
        [-0.823, 0.635, 0.443 * s],
      )
      box(valve, [-1.405, 0.568, 0.298 * s], [0.052, 0.031, 0.024], 0.004)
    }
    hose(
      cable,
      0.008,
      [-1.09, 0.614, -0.19],
      [-0.974, 0.662, -0.173],
      [-0.933, 0.692, -0.117],
      [-0.921, 0.711, 0.061],
      [-0.929, 0.717, 0.113],
    )
    hose(
      pipe,
      0.017,
      [-1.371, 0.578, -0.215],
      [-1.24, 0.611, -0.253],
      [-1.145, 0.62, -0.278],
      [-1.072, 0.613, -0.29],
      [-1.046, 0.581, -0.321],
      [-0.961, 0.571, -0.413],
      [-0.82, 0.56, -0.405],
    )
    hose(
      cable,
      0.008,
      [-1.051, 0.616, -0.316],
      [-1.043, 0.677, -0.261],
      [-1.018, 0.668, -0.222],
      [-1.024, 0.604, -0.219],
    )
    box(duct, [-1.06, 0.63, -0.292], [0.058, 0.045, 0.039], 0.006)
    bolt(-1.07, 0.654, -0.292)
    sleeve(alloy, [-1.179, 0.616, -0.271], 0.019, 0.012, [1, 0.13, -0.228])
    hose(
      duct,
      0.025,
      [-1.544, 0.457, -0.104],
      [-1.56, 0.505, -0.226],
      [-1.544, 0.537, -0.286],
      [-1.474, 0.521, -0.332],
      [-1.374, 0.523, -0.303],
      [-1.338, 0.527, -0.186],
    )
    sleeve(iron, [-1.55, 0.533, -0.263], 0.027, 0.015, [1, 0.67, -1])
    for (let i = 0; i < 3; i++) {
      hose(
        cable,
        0.005,
        [-1.542, 0.403, -0.203],
        [-1.391, 0.529 + i * 0.016, -0.367],
        [-1.282, 0.559 + i * 0.016, -0.386],
        [-1.158, 0.543 + i * 0.016, -0.43],
        [-0.967, 0.564 + i * 0.016, -0.419],
        [-0.821, 0.586 + i * 0.016, -0.419],
      )
    }
  }

  function engineBay() {
    const aft = -0.658,
      fore = -1.927,
      width = (x: number) => Math.min(hoodWidth(x), 0.6)
    box(seal, [-1.298, 0.178, 0], [1.285, 0.031, 1.152], 0.006)
    box(dark, [-0.704, 0.481, 0], [0.069, 0.582, 1.199], 0.018)
    box(paint, [-0.765, 0.68, 0], [0.061, 0.224, 1.207], 0.017)
    box(cable, [-0.779, 0.738, 0], [0.11, 0.169, 0.446], 0.014)
    box(iron, [-0.864, 0.722, -0.107], [0.047, 0.078, 0.129], 0.012)
    cyl(duct, [-0.886, 0.731, -0.107], 0.024, 0.022, 'X')
    bolt(-0.865, 0.763, -0.146)
    bolt(-0.865, 0.763, -0.073)
    hose(
      pipe,
      0.012,
      [-0.822, 0.682, 0.004],
      [-0.885, 0.728, -0.012],
      [-0.912, 0.742, -0.092],
      [-0.895, 0.734, -0.114],
    )
    hose(
      brace,
      0.006,
      [-0.823, 0.696, -0.181],
      [-0.874, 0.729, -0.192],
      [-0.977, 0.723, -0.194],
      [-1.027, 0.695, -0.161],
    )
    hose(
      duct,
      0.022,
      [-0.833, 0.761, -0.25],
      [-0.919, 0.73, -0.243],
      [-0.977, 0.68, -0.241],
      [-1.023, 0.62, -0.246],
    )
    for (let i = 0; i < 7; i++)
      sleeve(cable, [-0.923 - 0.006 * i, 0.726 - 0.0047 * i, -0.242], 0.024, 0.003, [1, 0.763, 0])
    for (const s of [-1, 1]) {
      const lip = (x: number) => {
        const p = hood(x, s * (hoodWidth(x) - 0.004))
        p.y -= 0.034
        return p
      }
      const bead = (x: number) => {
        const p = lip(x)
        p.z = s * Math.min(0.582, hoodWidth(x) - 0.049)
        p.y -= 0.026
        return p
      }
      patch(body, 'Inner fender', paint, 14, 57, (u, v) => {
        const x = mix(fore, aft, v)
        const p = bead(x).lerp(lip(x), u)
        p.y += 0.006 * Math.sin(PI * u)
        return p
      })
      patch(body, 'Wheelhouse liner', paint, 14, 57, (u, v) => {
        const x = mix(fore, aft, v)
        const p = bead(x)
        p.z = mix(p.z, s * (width(x) - 0.011), u)
        p.y = mix(p.y, 0.338, u)
        return p
      })
      patch(body, 'Chassis leg', dark, 2, 46, (u, v) => {
        const x = mix(fore, aft, v)
        return V(x, mix(0.17, 0.344, u), s * (width(x) - 0.012))
      })
      const strip = Array.from({ length: 31 }, (_, i) => lip(mix(fore, aft, i / 30)))
      trace(body, 'Fender seal', rubber, 0.005, strip, 7)
      for (const x of [-1.808, -1.693, -1.524, -1.166, -1.042, -0.921, -0.76]) {
        const p = bead(x).lerp(lip(x), 0.371)
        bolt(x, p.y + 0.006, p.z, 0.0065)
      }
      box(dark, [-1.282, 0.313, s * 0.414], [0.998, 0.109, 0.089], 0.017)
      hose(
        pipe,
        0.015,
        [-1.868, 0.418, s * 0.431],
        [-1.627, 0.453, s * 0.473],
        [-1.396, 0.507, s * 0.525],
        [-1.211, 0.552, s * 0.55],
        [-0.95, 0.537, s * 0.487],
        [-0.834, 0.524, s * 0.441],
      )
    }
    patch(body, 'Cowl', trim, 42, 7, (u, v) => {
      const x = mix(-0.841, -0.659, v)
      const z = hoodWidth(x) * (2 * u - 1)
      return V(x, hood(x, z).y - 0.075 + 0.017 * v, z)
    })
    patch(body, 'Cowl return', cable, 36, 2, (u, v) => {
      const x = -0.841,
        z = hoodWidth(x) * (2 * u - 1)
      return V(x, mix(0.378, hood(x, z).y - 0.075, v), z)
    })
    hose(
      rubber,
      0.012,
      [-0.7, 0.824, -0.658],
      [-0.704, 0.84, -0.377],
      [-0.705, 0.837, 0],
      [-0.704, 0.84, 0.377],
      [-0.7, 0.824, 0.658],
    )
    for (const s of [-1, 1]) {
      const name = s > 0 ? 'BRAKE FLUID' : 'BATTERY'
      // The triangular rain shields sit behind the towers and follow the contour of the inner fenders.
      const outer = [
        [0, 0.554, 0.576, 0.768],
        [0.048, 0.492, 0.601, 0.78],
        [0.25, 0.395, 0.639, 0.791],
        [0.41, 0.333, 0.644, 0.795],
        [0.74, 0.258, 0.656, 0.815],
        [0.922, 0.227, 0.663, 0.825],
        [0.998, 0.219, 0.673, 0.821],
      ]
      const louvre = perforated(name === 'BATTERY' ? 'Battery cover' : 'Brake fluid cover', name)
      const plate = (u: number, v: number) => {
        const x = mix(-1.173, -0.71, v),
          z = s * mix(spline(outer, v), spline(outer, v, 2), u)
        return V(x, spline(outer, v, 3) + 0.008 * Math.sin(PI * u), z)
      }
      patch(body, 'Rain shield', trim, 24, 28, plate, s < 0)
      patch(body, 'Drain baffle', dark, 3, 24, (u, v) =>
        plate(0, v).add(V(0.027 * u, -0.211 * u, 0.011 * s * u)),
      )
      patch(body, 'Drain return', dark, 19, 4, (u, v) => plate(u, 0).add(V(0.013 * v, -0.161 * v, 0)))
      trace(
        body,
        'Rubber rain seal',
        rubber,
        0.008,
        Array.from({ length: 34 }, (_, i) => plate(0, i / 33)),
        7,
      )
      const limits = [
        [0, 0.451, 0.471],
        [0.074, 0.417, 0.539],
        [0.184, 0.37, 0.56],
        [0.66, 0.298, 0.566],
        [0.9, 0.297, 0.548],
        [0.994, 0.346, 0.505],
        [1, 0.365, 0.47],
      ]
      const lid = (u: number, v: number, pad: number) => {
        const x = mix(-1.017 + pad, -0.749 - pad, v)
        const z = mix(spline(limits, v) + pad, spline(limits, v, 2) - pad, u)
        return V(x, 0.807 + 0.041 * v + 0.002 * Math.sin(PI * u), s * z)
      }

      patch(body, 'Cowl cover shell', duct, 12, 29, (u, v) => lid(u, v, 0), s < 0)
      for (const edge of [0, 1]) {
        patch(body, 'Cowl cover return', duct, 27, 3, (u, v) => lid(edge, u, 0).add(V(0, -0.038 * v, 0)))
        patch(body, 'Cowl cover lip', duct, 8, 3, (u, v) => lid(u, edge, 0).add(V(0, -0.031 * v, 0)))
      }
      const inset = (u: number, v: number) => lid(s === 1 ? u : 1 - u, v, 0.007).add(V(0, 0.0019, 0))
      patch(body, louvre.name, louvre, 16, 31, inset)
      for (const x of [-0.862, -0.708]) {
        box(iron, [x, 0.751, 0.57 * s], [0.043, 0.034, 0.032], 0.004)
        cyl(cad, [x, 0.76, 0.57 * s], 0.009, 0.028, 'Z', 12)
      }
      for (const v of [0.22, 0.682]) {
        const p = plate(0.889, v)
        cyl(duct, [p.x, p.y + 0.004, p.z], 0.009, 0.006)
        cyl(iron, [p.x, p.y + 0.008, p.z], 0.004, 0.004)
      }
      patch(body, 'Rain gutter', trim, 5, 31, (u, v) => {
        const p = plate(1, v)
        p.z = mix(p.z, s * (hoodWidth(p.x) - 0.008), u)
        p.y += 0.009 * u
        return p
      })
    }
  }
  function reservoirs() {
    box(cool, [-1.666, 0.549, -0.403], [0.131, 0.145, 0.114], 0.026)
    box(cool, [-1.667, 0.569, -0.403], [0.136, 0.009, 0.116], 0.003)
    box(cool, [-1.635, 0.617, -0.409], [0.044, 0.032, 0.083], 0.013)
    cap(-1.638, 0.643, -0.39, 0.021)
    hose(
      pipe,
      0.006,
      [-1.635, 0.619, -0.405],
      [-1.671, 0.627, -0.321],
      [-1.695, 0.631, -0.286],
      [-1.736, 0.619, -0.191],
      [-1.779, 0.599, -0.196],
    )
    box(iron, [-1.637, 0.526, -0.466], [0.055, 0.051, 0.046], 0.006)
    bolt(-1.639, 0.553, -0.468)
    cyl(iron, [-1.501, 0.493, -0.438], 0.059, 0.036)
    cyl(fluid, [-1.501, 0.564, -0.438], 0.056, 0.131, 'Y', 26, 0.05)
    cyl(cool, [-1.501, 0.631, -0.438], 0.05, 0.026, 'Y', 26, 0.037)
    cap(-1.501, 0.652, -0.438, 0.036, duct)
    hose(
      pipe,
      0.01,
      [-1.502, 0.501, -0.436],
      [-1.511, 0.438, -0.425],
      [-1.487, 0.409, -0.356],
      [-1.476, 0.456, -0.277],
    )
    hose(
      cool,
      0.024,
      [-1.646, 0.402, -0.473],
      [-1.647, 0.541, -0.474],
      [-1.588, 0.595, -0.477],
      [-1.581, 0.642, -0.477],
    )
    cap(-1.581, 0.646, -0.477, 0.026, cool)
    box(cool, [-1.584, 0.643, -0.503], [0.013, 0.008, 0.019], 0.003)
    torus(iron, [-1.581, 0.654, -0.477], 0.015, 0.001)
  }
  function radiator() {
    const top = -1.805
    box(iron, [top, 0.422, 0], [0.051, 0.357, 0.852], 0.012)
    box(filter, [top, 0.588, 0], [0.061, 0.061, 0.843], 0.008)
    box(cable, [-1.766, 0.53, 0], [0.051, 0.169, 0.67], 0.011)
    for (const s of [-1, 1]) {
      cyl(cable, [-1.745, 0.416, s * 0.171], 0.165, 0.066, 'X', 30)
      cyl(duct, [-1.705, 0.414, s * 0.171], 0.061, 0.034, 'X', 20)
      torus(duct, [-1.704, 0.415, s * 0.171], 0.147, 0.011, 'X')
      for (let j = 0; j < 5; j++) {
        const a = (2 * PI * j) / 5
        box(
          trim,
          [-1.701, 0.415 + 0.102 * Math.cos(a), 0.171 * s + 0.102 * Math.sin(a)],
          [0.014, 0.097, 0.012],
        ).rotation.x = a
      }
    }
    hose(
      pipe,
      0.025,
      [-1.795, 0.586, -0.295],
      [-1.725, 0.59, -0.292],
      [-1.605, 0.608, -0.263],
      [-1.592, 0.605, -0.187],
      [-1.531, 0.594, -0.134],
    )
    sleeve(alloy, [-1.739, 0.59, -0.293], 0.027, 0.015, [1, 0, 0])
    sleeve(alloy, [-1.551, 0.597, -0.149], 0.027, 0.012, [1, 0, 0.797])
    hose(
      rubber,
      0.006,
      [-1.783, 0.605, -0.176],
      [-1.765, 0.623, -0.157],
      [-1.767, 0.626, 0.02],
      [-1.789, 0.627, 0.216],
    )
    for (let i = 0; i < 4; i++) {
      const z = -0.173 + 0.111 * i
      box(duct, [-1.752, 0.597, z], [0.043, 0.038, 0.016], 0.004)
      cyl(iron, [-1.75, 0.618, z], 0.006, 0.005, 'Y', 6)
    }
    box(duct, [-1.783, 0.597, 0.222], [0.049, 0.052, 0.073], 0.012)
    cyl(brace, [-1.785, 0.627, 0.221], 0.027, 0.014)
    box(brace, [-1.785, 0.629, 0.221], [0.022, 0.009, 0.071], 0.004)
    cyl(warning, [-1.785, 0.635, 0.221], 0.019, 0.003)
    box(iron, [-1.877, 0.514, 0], [0.084, 0.176, 0.931], 0.012)
    box(trim, [-1.872, 0.581, 0], [0.083, 0.054, 0.876], 0.008)
    box(trim, [-1.873, 0.607, 0], [0.093, 0.02, 0.701], 0.007)
    patch(body, 'Radiator shroud', trim, 26, 6, (u, v) =>
      V(-1.926 + 0.048 * v, 0.604 + 0.013 * v, (u - 0.5) * 0.954),
    )
    patch(body, 'Nose return', paint, 42, 3, (u, v) =>
      hood(-1.927, 0.48 * (2 * u - 1)).add(V(0.001 * v, -v * 0.053, 0)),
    )
    for (const s of [-1, 1]) {
      box(trim, [-1.838, 0.614, 0.317 * s], [0.084, 0.031, 0.091], 0.01)
      cyl(seal, [-1.837, 0.633, 0.317 * s], 0.021, 0.012)
      cyl(cable, [-1.837, 0.642, 0.317 * s], 0.014, 0.008)
      box(iron, [-1.837, 0.647, 0.317 * s], [0.008, 0.004, 0.039], 0.001).rotation.y = 0.363
      box(iron, [-1.848, 0.588, 0.429 * s], [0.088, 0.05, 0.083], 0.009)
      bolt(-1.843, 0.615, 0.433 * s, 0.009)
      bolt(-1.879, 0.616, 0.391 * s, 0.009)
    }
    box(seal, [-1.866, 0.617, 0], [0.038, 0.011, 0.091], 0.004)
    for (const s of [-1, 1]) {
      box(iron, [-1.854, 0.615, 0.058 * s], [0.033, 0.02, 0.026], 0.002)
      bolt(-1.856, 0.627, 0.059 * s, 0.005)
    }
    hose(
      alloy,
      0.004,
      [-1.862, 0.619, -0.031],
      [-1.858, 0.631, -0.028],
      [-1.858, 0.634, 0.021],
      [-1.86, 0.619, 0.025],
    )
    const care = tag(
      'Cooling system label',
      '#fbe62e',
      '#202023',
      '▲  WARNING   ▲   AVIS',
      'HIGH PRESSURE   •   DO NOT OPEN WHEN HOT',
    )
    sticker(care, [-1.875, 0.6177, -0.172], 0.148, 0.026)
    sticker(care, [-1.808, 0.619, 0.094], 0.112, 0.026)
    sticker(
      tag(
        'Engine identification',
        '#c8c6b8',
        '#252527',
        'NISSAN   MOTOR  CO., LTD.',
        'Z33        VQ35DE        3498 cc',
      ),
      [-1.875, 0.6177, 0.162],
      0.116,
      0.039,
    )
  }
  engineBay()
  radiator()
  reservoirs()
  const startIndex = body.children.length
  block()
  shells()
  plumbing()
  airSupply()
  for (const part of body.children.slice(startIndex)) part.position.y += 0.061
  transverseBrace()
}
