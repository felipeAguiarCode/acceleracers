import * as T from 'three'
import { V, mix, mat, tex, spline, patch, sweep, smooth, PI, add, type Finish } from './geometry'

/** Mating curve of the bumper and the upper clamshell, centre to left front wheel. */
export function rim(t: number): T.Vector3 {
  if (t <= 0.56) {
    const u = t / 0.56
    return V(-2.304 + 0.107 * u * u, 0.398, 0.7 * u)
  }
  if (t <= 0.86) {
    const u = (t - 0.56) / 0.3,
      v = 1 - u
    return V(
      -2.197 * v ** 3 -
        3 * 2.158785714285714 * v * v * u -
        3 * 2.0334285714285714 * v * u * u -
        1.907 * u ** 3,
      0.398,
      0.7 * v ** 3 + 3 * 0.825 * v * v * u + 3 * 0.9111428571428571 * v * u * u + 0.927 * u ** 3,
    )
  }
  const u = (t - 0.86) / 0.14
  return V(mix(-1.907, -1.73, u), 0.398, 0.927 + 0.0222 * u - 0.0042 * u * u)
}
// Section through the front wing and longitudinal section through the nose.
const WIDTH = [
  [0.081, 0.909],
  [0.109, 0.918],
  [0.126, 0.921],
  [0.218, 0.932],
  [0.317, 0.945],
  [0.383, 0.946],
  [0.398, 0.945],
]
const PROW = [
  [0.081, -2.322],
  [0.087, -2.33],
  [0.094, -2.335],
  [0.103, -2.337],
  [0.112, -2.334],
  [0.126, -2.319],
  [0.142, -2.31],
  [0.166, -2.302],
  [0.19, -2.297],
  [0.237, -2.304],
  [0.295, -2.316],
  [0.35, -2.317],
  [0.381, -2.31],
  [0.389, -2.306],
  [0.395, -2.304],
  [0.398, -2.304],
]
// The local height follows the curved section of the chin. The raised centre
// leaves daylight under the centre grille and a pair of small outboard lips.
function skin(t: number, y: number, inset = 0) {
  const a = Math.abs(t),
    s = t < 0 ? -1 : 1,
    p = rim(a)
  const rise = (0.051 - 0.009 * (a / 0.52) ** 2) * (1 - smooth(0.366, 0.516, a))
  const height = y + rise * (1 - smooth(0.089, 0.205, y))
  const end = smooth(0.725, 0.989, a)
  const flare = smooth(0.38, 0.54, a) * (1 - end)
  const strength = 1 - smooth(0.62, 0.917, a)
  const nose = spline(PROW, y) + 2.304
  const lip = smooth(0.155, 0.101, y)
  const roll = smooth(0.126, 0.187, y) * smooth(0.29, 0.224, y)
  return V(
    p.x + (nose + 0.026 * roll * flare - 0.031 * lip * flare + inset) * strength,
    height,
    s *
      (p.z +
        smooth(0.55, 0.857, a) * (spline(WIDTH, y) - 0.945 - inset) +
        0.028 * lip * flare * smooth(0.57, 0.736, a) -
        0.005 * roll * flare),
  )
}
function surface(name: string, color: number, metal = 0.25, rough = 0.38) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}
function makeMesh() {
  const m = surface('Woven radiator screen', 0xffffff, 0.45, 0.47)
  m.map = tex(3072, 384, (c) => {
    c.fillStyle = '#050609'
    c.fillRect(0, 0, 3072, 384)
    for (const sig of [-1, 1])
      for (let x = -450; x < 3560; x += 36) {
        c.lineCap = 'round'
        for (const [e, width, col] of [
          [0, 5, '#1c2026'],
          [1, 2, '#333841'],
        ] as const) {
          c.strokeStyle = col
          c.lineWidth = width
          c.beginPath()
          c.moveTo(x + e, 0)
          c.lineTo(x + 384 * sig + e, 384)
          c.stroke()
        }
      }
  })
  return m
}
export function createBumper(body: T.Group, f: Finish) {
  const carbon = surface('Carbon splitter', 0x12151a, 0.42, 0.36)
  const black = surface('Brake cooling inlet', 0x060709, 0.08, 0.77)
  const screen = makeMesh()
  const fins = surface('Radiator guard', 0x171a1e, 0.52, 0.34)
  const marker = surface('Amber side marker', 0xfca100, 0.18, 0.24)
  marker.emissive.setHex(0xff7200)
  marker.map = tex(512, 40, (c) => {
    c.fillStyle = '#ffe3a6'
    c.fillRect(0, 0, 512, 40)
    for (let i = 0; i < 512; i += 5) {
      c.fillStyle = 'rgba(125,51,8,.58)'
      c.fillRect(i, 0, 1, 40)
      c.fillStyle = 'rgba(255,255,255,.63)'
      c.fillRect(i + 2, 0, 1.5, 40)
    }
    c.fillStyle = 'rgba(100,47,8,.41)'
    c.fillRect(0, 1, 512, 4)
    c.fillRect(0, 36, 512, 4)
  })
  const tMain = 0.448,
    side0 = 0.515,
    side1 = 0.677
  function grille(t: number, main: boolean) {
    if (main) {
      const k = Math.min(1, t / tMain)
      const h = (0.089 - 0.007 * k * k) * Math.sqrt(Math.max(0.00001, 1 - k ** 12))
      const c = 0.299 + 0.006 * k * k
      return [c - h, c + h]
    }
    const k = (2 * (t - side0)) / (side1 - side0) - 1
    const h = 0.0405 * Math.sqrt(Math.max(0.00002, 1 - k ** 4))
    const c = 0.212 + 0.004 * k
    return [c - h, c + h]
  }
  // Surface normals are evaluated on the full compound curve so that joints
  // in the tessellation do not leave a visible break in the paint reflections.
  function facing(
    m: T.Mesh,
    at: (u: number) => number,
    lo: (t: number) => number,
    hi: (t: number) => number,
    s: number,
  ) {
    const { uv, normal } = m.geometry.attributes
    const step = 0.00012
    for (let i = 0; i < normal.count; i++) {
      const t = at(uv.getX(i)),
        y = mix(lo(t), hi(t), uv.getY(i))
      const a = skin(s * (t + step), y).sub(skin(s * (t - step), y))
      const b = skin(s * t, y + step).sub(skin(s * t, y - step))
      const N = a.cross(b).multiplyScalar(s).normalize()
      normal.setXYZ(i, N.x, N.y, N.z)
    }
  }
  const corners = [0, tMain, side0, side1, 1]
  const steps = [90, 15, 45, 64]
  const skirt = (t: number) => 0.089 + 0.023 * smooth(0.85, 0.998, t)
  const joint = (t: number) => 0.378 + 0.011 * smooth(0.69, 1, t)
  for (const s of [-1, 1]) {
    for (let i = 0; i < steps.length; i++) {
      const main = i === 0
      const n = steps[i]
      const at = (u: number) => {
        if (main) u = u * (2 - u)
        if (i === 2) u = 0.5 - 0.5 * Math.cos(u * PI)
        return mix(corners[i], corners[i + 1], u)
      }
      const p = (u: number, y: number, inset = 0) => skin(s * at(u), y, inset)
      const fill = (
        name: string,
        material: T.Material,
        ny: number,
        lo: (t: number) => number,
        hi: (t: number) => number,
      ) => {
        const m = patch(
          body,
          name,
          material,
          n,
          ny,
          (u, v) => {
            const t = at(u)
            return skin(s * t, mix(lo(t), hi(t), v))
          },
          s < 0,
        )
        facing(m, at, lo, hi, s)
      }
      fill('Lower blade', carbon, 5, () => 0.081, skirt)
      fill('Rolled front edge', f.paint, 12, skirt, () => 0.143)
      fill(
        'Upper flange',
        f.paint,
        6,
        () => 0.392,
        () => 0.398,
      )
      const fixed = (t: number) => {
        if (main || i === 2) return grille(t, main)
        const c = i === 1 ? mix(0.305, 0.208, (t - tMain) / (side0 - tMain)) : 0.216
        return [c, c]
      }
      fill(
        'Spoiler',
        f.paint,
        24,
        () => 0.143,
        (t) => fixed(t)[0],
      )
      fill(
        'Fascia',
        f.paint,
        28,
        (t) => fixed(t)[1],
        () => 0.392,
      )
      patch(body, 'Undertray', carbon, n, 1, (u, v) => {
        const point = p(u, 0.081)
        return point.lerp(V(-1.724, 0.081, s * 0.903 * at(u)), v)
      })
      if (main || i === 2) {
        const d = main ? 0.042 : 0.063
        for (const k of [0, 1]) {
          const boundary = (u: number) => grille(at(u), main)[k]
          const r = main ? 0.0068 : 0.005
          sweep(body, 'Intake roll', f.paint, r, (u) => p(u, boundary(u), r * 0.73), n)
          patch(
            body,
            'Rolled return',
            f.paint,
            n,
            6,
            (u, v) => p(u, boundary(u), 0.016 * v),
            k === 0 ? s > 0 : s < 0,
          )
          patch(
            body,
            'Inner shroud',
            black,
            n,
            3,
            (u, v) => p(u, boundary(u), mix(0.016, d, v)),
            k === 0 ? s > 0 : s < 0,
          )
        }
        const cover = patch(
          body,
          main ? 'Radiator mesh' : 'Brake duct',
          main ? screen : black,
          n,
          14,
          (u, v) => {
            const t = at(u)
            const [lo, hi] = grille(t, main)
            return skin(s * t, mix(lo, hi, v), d)
          },
          s < 0,
        )
        if (main) {
          // Keep wire spacing independent of the local contour at each corner.
          const uv = cover.geometry.attributes.uv
          for (let i = 0; i < uv.count; i++) {
            const t = at(uv.getX(i))
            uv.setX(i, t / tMain)
            uv.setY(i, (cover.geometry.attributes.position.getY(i) - 0.21) / 0.178)
          }
          for (let j = 0; j < 13; j++) {
            const t = (tMain * (j + 0.5)) / 13,
              [lo, hi] = grille(t, true)
            patch(body, 'Grille support', fins, 4, 10, (u, v) =>
              skin(s * (t + 0.0037 * (u - 0.5)), mix(lo, hi, v), d - 0.004 - 0.002 * Math.sin(u * PI)),
            )
          }
          for (const v of [0.25, 0.5, 0.75]) {
            sweep(
              body,
              'Grille rib',
              fins,
              0.0015,
              (u) => {
                const [lo, hi] = grille(at(u), true)
                return p(u, mix(lo, hi, v), d - 0.003)
              },
              n,
            )
          }
        }
      }
    }
    // Thin split line under the indicator pod, changing width near the wheel.
    const split = (u: number, v: number, stand = 0) => {
      const t = mix(0.485, 1, u)
      const taper = Math.sqrt(Math.max(0.00015, 1 - Math.max(0, 1 - u / 0.016) ** 2))
      const h = (0.398 - joint(t)) * 0.5
      return skin(s * t, 0.398 - h + h * taper * (2 * v - 1), -stand)
    }
    patch(
      body,
      'Black reveal',
      f.dark,
      256,
      6,
      (u, v) => split(u, v, 0.001 + 0.001 * Math.sin(v * PI)),
      s < 0,
    )
    for (const v of [0, 1]) sweep(body, 'Black bead', f.seal, 0.00153, (u) => split(u, v, 0.00039), 98)
    // A small screw-in tow-eye cap below the left corner of the radiator.
    if (s === 1) {
      const port = (u: number, v: number, z: number) => {
        const theta = 2 * PI * u
        v = 0.002 + 0.998 * v
        return skin(0.481 + 0.014 * Math.cos(theta) * v, 0.199 + 0.0175 * Math.sin(theta) * v, -z)
      }
      patch(body, 'Tow eye recess', f.seal, 32, 3, (u, v) => port(u, v, 0.00125))
      patch(body, 'Receiver cap', f.paint, 32, 4, (u, v) => port(u, 0.85 * v, 0.0021))
      sweep(body, 'Tow ring lip', f.paint, 0.0016, (u) => port(u, 1, 0.0019), 32)
    }
    const amber = (u: number, v: number) => {
      const t = mix(0.821, 0.989, u)
      const p = skin(s * t, mix(0.379, 0.397, v), -0.0028 - 0.0021 * Math.sin(PI * v))
      p.y = mix(0.379, 0.397, v) + 0.0028 * u
      return p
    }
    patch(body, 'Side reflector', marker, 40, 5, amber, s < 0)
    for (const v of [0, 1]) sweep(body, 'Reflector bezel', f.dark, 0.0017, (u) => amber(u, v), 28)
    for (const u of [0, 1]) sweep(body, 'Reflector end', f.dark, 0.0017, (v) => amber(u, v), 8)
  }
  badge(body)
  return (on: boolean) => {
    marker.emissiveIntensity = on ? 0.42 : 0.025
  }
}
function badge(root: T.Group) {
  const prancing = new T.Shape()
  prancing.moveTo(36, 19)
  prancing.lineTo(33, 7)
  prancing.lineTo(43, 14)
  prancing.lineTo(47, 5)
  prancing.lineTo(49, 15)
  prancing.quadraticCurveTo(64, 17, 71, 13)
  prancing.lineTo(64, 20)
  prancing.lineTo(80, 22)
  prancing.lineTo(70, 25)
  prancing.quadraticCurveTo(72, 30, 82, 34)
  prancing.lineTo(75, 35)
  prancing.lineTo(85, 46)
  prancing.lineTo(78, 44)
  prancing.quadraticCurveTo(79, 58, 88, 69)
  prancing.quadraticCurveTo(95, 79, 100, 97)
  prancing.quadraticCurveTo(116, 104, 120, 122)
  prancing.bezierCurveTo(137, 115, 111, 84, 125, 60)
  prancing.quadraticCurveTo(124, 75, 130, 79)
  prancing.quadraticCurveTo(133, 68, 138, 61)
  prancing.quadraticCurveTo(133, 75, 141, 92)
  prancing.lineTo(144, 85)
  prancing.quadraticCurveTo(152, 113, 122, 130)
  prancing.bezierCurveTo(130, 148, 108, 151, 112, 160)
  prancing.lineTo(124, 167)
  prancing.quadraticCurveTo(132, 170, 127, 178)
  prancing.lineTo(121, 184)
  prancing.lineTo(117, 194)
  prancing.lineTo(108, 192)
  prancing.lineTo(111, 185)
  prancing.lineTo(117, 182)
  prancing.lineTo(120, 174)
  prancing.lineTo(99, 166)
  prancing.quadraticCurveTo(98, 161, 101, 156)
  prancing.lineTo(91, 149)
  prancing.lineTo(82, 155)
  prancing.lineTo(89, 169)
  prancing.lineTo(78, 172)
  prancing.quadraticCurveTo(64, 169, 54, 174)
  prancing.lineTo(48, 183)
  prancing.lineTo(38, 182)
  prancing.lineTo(43, 173)
  prancing.lineTo(49, 173)
  prancing.lineTo(59, 165)
  prancing.lineTo(78, 163)
  prancing.lineTo(66, 151)
  prancing.lineTo(76, 138)
  prancing.quadraticCurveTo(74, 127, 79, 118)
  prancing.quadraticCurveTo(71, 106, 60, 100)
  prancing.lineTo(51, 94)
  prancing.lineTo(39, 114)
  prancing.quadraticCurveTo(36, 117, 31, 113)
  prancing.lineTo(19, 94)
  prancing.lineTo(12, 99)
  prancing.lineTo(5, 96)
  prancing.lineTo(11, 85)
  prancing.lineTo(24, 86)
  prancing.lineTo(36, 102)
  prancing.lineTo(43, 86)
  prancing.quadraticCurveTo(40, 82, 41, 78)
  prancing.lineTo(26, 81)
  prancing.lineTo(15, 66)
  prancing.lineTo(8, 70)
  prancing.lineTo(2, 67)
  prancing.lineTo(6, 58)
  prancing.lineTo(18, 57)
  prancing.lineTo(31, 70)
  prancing.lineTo(47, 64)
  prancing.quadraticCurveTo(53, 52, 49, 42)
  prancing.lineTo(36, 47)
  prancing.lineTo(29, 46)
  prancing.lineTo(19, 54)
  prancing.lineTo(11, 53)
  prancing.lineTo(7, 45)
  prancing.lineTo(16, 39)
  prancing.lineTo(22, 30)
  prancing.lineTo(31, 24)
  prancing.lineTo(27, 24)
  prancing.lineTo(31, 20)
  prancing.lineTo(25, 19)
  prancing.closePath()
  const relief = new T.ExtrudeGeometry(prancing, {
    depth: 4.5,
    steps: 1,
    bevelThickness: 0.85,
    bevelSize: 0.77,
    bevelSegments: 2,
    curveSegments: 4,
  })
  relief
    .translate(-74, -100, 0)
    .scale(0.000546, -0.000546, 0.000546)
    .rotateY(-PI * 0.5)
  const casting = relief.getAttribute('position')
  for (let i = 0; i < casting.count; i++) {
    const bow = 0.0012 * Math.sin(147 * casting.getY(i) + 87 * casting.getZ(i))
    casting.setX(i, casting.getX(i) + bow)
  }
  relief.computeVertexNormals()
  const metal = surface('Cavallino front', 0xebebea, 0.56, 0.21)
  metal.emissive.setHex(0x4b4b4b)
  add(root, 'Chrome prancing horse', relief, metal, -2.285, 0.299)
}
