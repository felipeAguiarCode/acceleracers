import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  add,
  mat,
  mix,
  spline,
  patch,
  PI,
  tex,
  sweep,
  oval,
  haloTexture,
  smooth,
  trace,
  type Finish,
} from './geometry'

const SIDE = [
  [0.113, 0.881],
  [0.165, 0.925],
  [0.214, 0.941],
  [0.313, 0.958],
  [0.415, 0.967],
  [0.48, 0.97],
  [0.547, 0.966],
  [0.672, 0.954],
  [0.73, 0.934],
  [0.758, 0.908],
  [0.776, 0.868],
]
const RETURN = [
  [0.113, 1.987],
  [0.15, 2.032],
  [0.165, 2.06],
  [0.183, 2.081],
  [0.24, 2.108],
  [0.315, 2.129],
  [0.368, 2.139],
  [0.398, 2.1428],
  [0.425, 2.14],
  [0.455, 2.128],
  [0.467, 2.12],
  [0.47, 2.115],
  [0.475, 2.114],
  [0.486, 2.115],
  [0.503, 2.115],
  [0.571, 2.103],
  [0.67, 2.092],
  [0.74, 2.089],
  [0.76, 2.088],
  [0.776, 2.086],
]
const radius = (y: number) => spline(SIDE, y) - 0.148
const tipAt = (y: number) =>
  spline(RETURN, y) - 0.00008 * smooth(0.35, 0.385, y) * smooth(0.438, 0.413, y)
function shell(t: number, y: number) {
  const w = radius(y),
    x = tipAt(y)
  if (t <= 0.6) return V(x - 0.029 * (t / 0.6) ** 2, y, (w * t) / 0.6)
  if (t < 0.78) {
    const a = ((t - 0.6) * PI) / 0.36
    return V(x - 0.159 + 0.13 * Math.cos(a), y, w + 0.145 * Math.sin(a))
  }
  const u = (t - 0.78) / 0.22
  return V(mix(x - 0.159, 1.738, u), y, w + 0.145 + 0.003 * u ** 1.5)
}
export const rim = (t: number) => shell(t, 0.776)
export function tailWidth(x: number, y: number) {
  const w = radius(y),
    tip = tipAt(y),
    d = tip - x
  if (d < 0.029) return w * Math.sqrt(Math.max(0, d / 0.029))
  if (d < 0.159) return w + 0.145 * Math.sqrt(Math.max(0, 1 - ((0.159 - d) / 0.13) ** 2))
  return w + 0.145 + 0.003 * Math.min(1, (d - 0.159) / (tip - 0.159 - 1.738)) ** 1.5
}

function shade(name: string, color: number, metal: number, roughness: number) {
  const m = mat(color, metal, roughness)
  m.name = name
  return m
}

function block(
  parent: T.Group,
  name: string,
  m: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  r = 0.002,
) {
  return add(parent, name, new RoundedBoxGeometry(d, h, w, 2, r), m, x, y, z)
}

const portShape = (z: number, y: number) =>
  Math.hypot(Math.max(0, Math.abs(z - 0.783) - 0.054), y - 0.222)
function rearSurface(t: number, y: number, s: number) {
  const p = shell(t, y)
  const z = p.z
  if (y < 0.48) {
    const recess = smooth(0.228, 0.271, y) * smooth(0.446, 0.407, y) * smooth(0.331, 0.258, z)
    p.x -= 0.072 * recess
    p.x -= 0.115 * smooth(0.077, 0.048, portShape(z, y))
    const blend = smooth(0.022, -0.013, y - 0.213 + Math.max(0.195 - z, z - 0.619, 0) * 1.22)
    p.x -= 0.111 * blend
  }
  p.z *= s
  return p
}
function bodywork(body: T.Group, hood: T.Group, { paint, seal, dark }: Finish) {
  const runs: [number, number, number][] = [
    [0, 0.6, 126],
    [0.6, 0.78, 31],
    [0.78, 1, 20],
  ]
  const bands: [number, number, number, T.Material][] = [
    [0.113, 0.165, 14, dark],
    [0.165, 0.327, 46, paint],
    [0.327, 0.427, 15, paint],
    [0.427, 0.471, 9, paint],
    [0.471, 0.48, 3, paint],
    [0.48, 0.532, 14, paint],
    [0.532, 0.618, 8, paint],
    [0.618, 0.635, 3, seal],
    [0.635, 0.696, 8, paint],
    [0.696, 0.744, 14, paint],
    [0.744, 0.776, 9, paint],
  ]
  // Estimate normals at the joins from the continuous outer surface.
  const normal = (u: number, y: number, s: number) => {
    const left = rearSurface(Math.max(0, u - 0.0005), y, s),
      right = rearSurface(Math.min(1, u + 0.0005), y, s)
    const up = rearSurface(u, Math.min(0.776, y + 0.0005), s),
      down = rearSurface(u, Math.max(0.113, y - 0.0005), s)
    if (u === 0) left.x = right.x
    if (u === 1) left.z = right.z
    return up.sub(down).cross(right.sub(left)).multiplyScalar(s).normalize()
  }
  for (const s of [-1, 1]) {
    for (const [u0, u1, nx] of runs)
      for (const [low, high, ny, m] of bands) {
        const panel = patch(
          high <= 0.48 ? body : hood,
          'Rear return',
          m,
          nx,
          ny,
          (u, v) => rearSurface(mix(u0, u1, u), mix(low, high, v), s),
          s > 0,
        )
        const n = panel.geometry.getAttribute('normal')
        for (let i = 0; i <= nx; i++)
          for (let j = 0; j <= ny; j++) {
            if (j && j !== ny && i && i !== nx) continue
            const p = normal(mix(u0, u1, i / nx), mix(low, high, j / ny), s)
            n.setXYZ(j * (nx + 1) + i, p.x, p.y, p.z)
          }
      }
    const floor = new T.Shape()
    floor.moveTo(1.738, 0)
    for (let i = 0; i <= 156; i++) {
      const p = rearSurface(i / 156, 0.113, s)
      floor.lineTo(p.x, p.z)
    }
    floor.closePath()
    add(body, 'Rear floor', new T.ShapeGeometry(floor).rotateX(PI / 2), seal, 0, 0.113)
    for (const [root, y] of [
      [body, 0.48],
      [hood, 0.4805],
    ] as const) {
      patch(root, 'Rear frame flange', dark, 128, 1, (u, v) => {
        const p = rearSurface(u, y, s)
        return p.add(
          V(-0.095 * v * (1 - smooth(0.57, 0.77, u)), 0, -0.06 * v * s * smooth(0.57, 0.77, u)),
        )
      })
    }
  }
}
function plate(root: T.Group, f: Finish) {
  const plaque = shade('F50 Italian plaque', 0xffffff, 0.14, 0.39)
  plaque.map = tex(1024, 268, (c) => {
    c.fillStyle = '#0a0b10'
    c.fillRect(0, 0, 1024, 268)
    c.strokeStyle = '#55585d'
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(9, 9, 1006, 250, 12)
    c.stroke()
    c.save()
    c.translate(303, 38)
    c.transform(1, 0, -0.284, 1, 35, 0)
    const silver = c.createLinearGradient(0, 0, 0, 167)
    silver.addColorStop(0, '#fff')
    silver.addColorStop(0.5, '#d9e6f2')
    silver.addColorStop(1, '#a5acb3')
    c.fillStyle = silver
    const letter = new Path2D(
      'M0 0H279V32H38V67H131V97H38V158H0ZM152 42H192V64H245Q279 64 279 91V128Q279 158 245 158H141V126H241V96H152Z',
    )
    c.fill(letter)
    c.beginPath()
    c.roundRect(293, 0, 130, 158, 28)
    c.fill()
    c.fillStyle = '#090a0e'
    c.beginPath()
    c.roundRect(331, 33, 54, 92, 9)
    c.fill()
    c.restore()
    for (let k = 0; k < 3; k++) {
      c.fillStyle = ['#129554', '#f7f6f1', '#e52c2e'][k]
      c.fillRect(324 + k * 126, 215, 126, 9)
    }
    for (const x of [37, 987])
      for (const y of [34, 234]) {
        c.fillStyle = '#a0a1a4'
        c.beginPath()
        c.arc(x, y, 6, 0, PI * 2)
        c.fill()
      }
  })
  block(root, 'Registration plate bracket', f.seal, 0.428, 0.135, 0.032, 2.071, 0.337, 0, 0.007)
  block(root, 'Rolled plate edge', f.chrome, 0.413, 0.124, 0.009, 2.09, 0.337, 0, 0.004)
  add(root, 'F50 nameplate', new T.PlaneGeometry(0.407, 0.119).rotateY(PI * 0.5), plaque, 2.095, 0.337)
  for (const s of [-1, 1]) {
    block(root, 'Plate lamp bezel', f.seal, 0.027, 0.073, 0.029, 2.079, 0.34, s * 0.24, 0.004)
    block(root, 'Plate lamp', f.chrome, 0.008, 0.046, 0.017, 2.087, 0.34, s * 0.236)
  }
}
// The Cavallino is a small, bevelled casting stood off the radiator grille.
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
    .scale(0.00072, -0.00072, 0.00072)
    .rotateY(PI * 0.5)
  const casting = relief.getAttribute('position')
  for (let i = 0; i < casting.count; i++) {
    const bow = 0.0012 * Math.sin(147 * casting.getY(i) + 87 * casting.getZ(i))
    casting.setX(i, casting.getX(i) + bow)
  }
  relief.computeVertexNormals()
  const metal = shade('Cavallino rampante', 0xebebea, 0.56, 0.21)
  metal.emissive.setHex(0x4b4b4b)
  add(root, 'Chrome prancing horse', relief, metal, 2.114, 0.6)
  const detail = shade('Cavallino engraving', 0x3c4044, 0.68, 0.28)
  oval(root, 'Cavallino eye', detail, V(2.118, 0.65, 0.029), 0.001, 0.00064, 0.0015, 8)
  trace(
    root,
    'Engraved mane',
    detail,
    0.00055,
    [V(2.1175, 0.651, 0.014), V(2.1176, 0.647, 0.01), V(2.118, 0.63, 0.006)],
    5,
    false,
    10,
  )
}

function exhausts(root: T.Group, f: Finish) {
  const metal = shade('Heat-treated exhaust', 0x938a7e, 0.82, 0.31)
  const carbon = shade('Venturi diffuser', 0x0d0f12, 0.22, 0.43)
  const shadow = shade('Exhaust lining', 0x020203, 0.7, 0.74)
  shadow.envMapIntensity = 0.037
  const edge = shade('Exhaust heat shield', 0x373734, 0.69, 0.31)
  const weave = tex(48, 48, (c) => {
    c.fillStyle = '#a3a3a3'
    c.fillRect(0, 0, 48, 48)
    c.fillStyle = '#fafafa'
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) if ((j + i) % 3 === 0) c.fillRect(i * 8, j * 8, 8, 8)
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(9, 4)
  carbon.map = weave
  for (const side of [1, -1]) {
    const vent = (u: number, v: number) => {
      const z = mix(0.129 + 0.076 * v, 0.679 - 0.071 * v, u)
      return V(1.996 + 0.03 * v - 0.021 * u, 0.119 + 0.071 * v, z * side)
    }
    patch(root, 'Diffuser opening', shadow, 22, 6, vent)
    for (let i = 0; i < 4; i++) {
      patch(root, 'Diffuser vane', carbon, 24, 4, (u, v) =>
        vent(u, (i + 0.5) * 0.225).add(V(0.015 * v, 0.007 * v, 0)),
      )
    }
    for (const u of [0.034, 0.255, 0.504, 0.743, 0.966]) {
      patch(root, 'Venturi fence', carbon, 6, 6, (t, v) => {
        const p = vent(u, v)
        p.x -= 0.09 * t - 0.012
        p.y += 0.01 * t
        return p
      })
    }
    sweep(root, 'Diffuser lip', carbon, 0.007, (u) => vent(u, 1))
    for (const i of [0, 1]) sweep(root, 'Diffuser return', carbon, 0.004, (v) => vent(i, v))
    // Heat shields are deep stadium sections recessed into the lower bumper.
    const outline = (t: number, r: number, x: number) => {
      const angle = t * PI * 2
      const z =
        0.783 +
        Math.sign(Math.cos(angle)) * (Math.min(1, Math.abs(Math.cos(angle)) * 10) * 0.054) +
        r * Math.cos(angle)
      return V(x - 0.185 * (z - 0.783) + 0.012 * Math.sin(angle), 0.222 + r * Math.sin(angle), side * z)
    }
    patch(root, 'Exhaust ports', shadow, 68, 2, (u, v) =>
      outline(u, 0.064, 2.014).lerp(V(2.013, 0.222, side * 0.783), v),
    )
    patch(root, 'Exhaust cut-out lining', shadow, 68, 4, (u, v) =>
      outline(u, 0.064 + 0.003 * v, 1.963 + 0.077 * v),
    )
    sweep(root, 'Rolled heat shield', edge, 0.002, (t) => outline(t, 0.066, 2.039), 96)
    patch(root, 'Oval gasket', shadow, 68, 5, (u, v) =>
      outline(u, mix(0.061, 0.068, v), mix(2.029, 2.041, v)),
    )
    const collector = add(
      root,
      'Silencer',
      new T.CylinderGeometry(0.097, 0.097, 0.619, 26).rotateX(PI * 0.5),
      metal,
      1.842,
      0.263,
      side * 0.369,
    )
    collector.scale.y = 0.84
    for (const i of [-1, 1]) {
      const z = side * (0.783 + i * 0.046)
      trace(
        root,
        'Header return',
        metal,
        0.03,
        [
          V(1.85, 0.269, side * 0.511),
          V(1.875, 0.254, side * 0.661),
          V(1.907, 0.228, z),
          V(2.017, 0.222, z),
        ],
        16,
        false,
        19,
      )
      const section = [
        [1.93, 0.031],
        [1.961, 0.041],
        [2.003, 0.042],
        [2.008, 0.043],
        [2.085, 0.043],
        [2.094, 0.042],
        [2.096, 0.0398],
        [2.094, 0.0374],
        [2.085, 0.037],
        [2.066, 0.036],
        [1.999, 0.036],
      ]
      for (const [a, b, m] of [
        [0, 2, metal],
        [2, 8, f.chrome],
        [8, 10, shadow],
      ] as const) {
        const tube = new T.LatheGeometry(
          section.slice(a, b + 1).map(([x, r]) => new T.Vector2(r, x)),
          44,
        ).rotateZ(-PI * 0.5)
        const pos = tube.getAttribute('position')
        for (let j = 0; j < pos.count; j++) {
          const x = pos.getX(j)
          pos.setX(
            j,
            x + (0.159 * pos.getY(j) - 0.008 * i - 0.166 * side * pos.getZ(j)) * smooth(2.023, 2.086, x),
          )
        }
        tube.computeVertexNormals()
        add(root, 'Stainless tip', tube, m, 0, 0.222, z)
      }
      add(
        root,
        'Recessed bore',
        new T.CircleGeometry(0.037, 42).rotateY(PI * 0.5),
        shadow,
        2.006,
        0.222,
        z,
      )
    }
  }
}

function radiator(root: T.Group, f: Finish) {
  const screen = shade('Perforated tail screen', 0xffffff, 0.15, 0.61)
  screen.envMapIntensity = 0.27
  const texture = tex(512, 256, (c) => {
    c.fillStyle = '#13161b'
    c.fillRect(0, 0, 512, 256)
    for (let j = -1; j < 18; j++) {
      for (let i = -1; i < 27; i++) {
        const x = i * 20 + (j % 2) * 10,
          y = j * 16
        const path = new Path2D()
        for (let k = 0; k <= 6; k++) {
          const theta = PI * (k / 3 + 0.5)
          path.lineTo(x + 9.1 * Math.cos(theta), y + 9.1 * Math.sin(theta))
        }
        c.fillStyle = '#595b5f'
        c.fill(path)
        c.save()
        c.translate(0, 1)
        c.fillStyle = '#050608'
        c.fill(path)
        c.restore()
      }
    }
  })
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(3.17, 1.39)
  screen.map = texture
  for (const s of [-1, 1]) {
    const grille = (u: number, v: number) => {
      const h = Math.max(0, Math.abs(v - 0.5) - 0.148) / 0.352
      const extent = 0.725 - 0.098 * (1 - Math.sqrt(Math.max(0, 1 - h * h)))
      const t = u * extent
      const y = mix(0.499, 0.736, v) - 0.046 * (1 - smooth(0.316, 0.405, t)) * smooth(0.34, 1, v)
      const p = shell(t, y)
      p.x += 0.005
      p.z = s * (p.z + 0.003 * smooth(0.6, 0.724, t))
      return p
    }
    patch(root, 'Tail screen', screen, 124, 38, grille, s > 0)
    const ribbon = shade('Grille lip', 0x18191b, 0.52, 0.43)
    for (const v of [0, 1]) {
      sweep(root, 'Grille rebate', f.seal, 0.007, (u) => grille(u, v), 104)
      sweep(root, 'Grille trim', ribbon, 0.0028, (u) => grille(u, v).add(V(0.005, 0, 0)), 104)
    }
    sweep(root, 'Curved rebate', f.seal, 0.0069, (v) => grille(1, v), 74)
    sweep(root, 'Grille rim', ribbon, 0.0028, (v) => grille(1, v).add(V(0.0048, 0, 0.002 * s)), 74)
    for (const h of [0.066, 0.929])
      for (const u of [0.09, 0.337, 0.514, 0.751]) {
        const p = grille(u, h)
        oval(root, 'Screen fastener', ribbon, p.add(V(0.002, 0, 0)), 0.004, 0.004, 0.004, 10)
      }
  }
  badge(root)
}

function tailLights(root: T.Group, f: Finish) {
  const housing = shade('Light gasket', 0x0c0c0e, 0.33, 0.35)
  const outer = shade('Outer light guides', 0x8b0208, 0.2, 0.21)
  const inner = shade('Stop lamps', 0xad0108, 0.22, 0.19)
  const running = shade('Tail lamps', 0xd4050d, 0.16, 0.25)
  const reverse = shade('Reverse lamps', 0xc3bfb6, 0.4, 0.28)
  const signal = shade('Direction indicators', 0xbba596, 0.4, 0.26)
  const centre = shade('Centre brake light', 0x900605, 0.25, 0.22)
  const darkRed = shade('Rubin lens rib', 0x500204, 0.15, 0.21)
  for (const m of [outer, running, inner, centre, darkRed]) m.emissive.setHex(0xff0703)
  const grid = tex(256, 256, (c) => {
    c.fillStyle = '#e1e2e7'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 256; i += 16)
      for (let j = 0; j < 256; j += 16) {
        c.fillStyle = '#fff'
        c.fillRect(i, j, 3, 16)
        c.fillRect(i, j, 16, 3)
        c.fillStyle = '#7d7f82'
        c.fillRect(i + 13, j, 3, 16)
        c.fillRect(i, j + 12, 14, 3)
        c.fillStyle = '#eeefef'
        c.fillRect(i + 5, j + 4, 5, 3)
      }
  })
  grid.wrapS = grid.wrapT = T.RepeatWrapping
  grid.repeat.set(5, 1)
  for (const m of [reverse, signal, inner, running, outer]) m.map = grid
  const halos: T.Sprite[] = []
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1409,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const led = shade('Stop strip optics', 0xa90405, 0.14, 0.31)
  led.emissive.setHex(0xff1506)
  block(root, 'High stop mount', housing, 0.359, 0.033, 0.022, 2.085, 0.754, 0, 0.012)
  block(root, 'Brake lens', centre, 0.338, 0.024, 0.011, 2.097, 0.754, 0, 0.005)
  for (let i = -12; i <= 12; i++)
    block(root, 'Brake lamp segment', led, 0.009, 0.011, 0.003, 2.103, 0.754, i * 0.012, 0.001)
  for (const s of [-1, 1]) {
    for (const outboard of [false, true]) {
      const lamp = new T.Group()
      lamp.name = (s > 0 ? 'Left' : 'Right') + (outboard ? ' outer lamp' : ' inner lamp')
      lamp.position.set(outboard ? 2.0595 : 2.08, 0.609, s * (outboard ? 0.822 : 0.653))
      lamp.rotation.y = s * (outboard ? 0.143 : 0.065)
      lamp.rotation.z = 0.066
      root.add(lamp)
      const lens = (name: string, m: T.Material, profile: number[][]) => {
        const path = profile.map(([x, r]) => new T.Vector2(r, x))
        return add(lamp, name, new T.LatheGeometry(path, 62).rotateZ(-PI * 0.5), m)
      }
      lens('Black lamp housing', f.seal, [
        [-0.055, 0.066],
        [-0.033, 0.081],
        [0.008, 0.084],
        [0.014, 0.082],
        [0.018, 0.075],
        [0.012, 0.066],
        [0.002, 0],
      ])
      lens('Outer seal', housing, [
        [0.013, 0.08],
        [0.019, 0.079],
        [0.021, 0.078],
        [0.022, 0.073],
        [0.02, 0.071],
      ])
      lens('Sealed lens edge', outer, [
        [0.013, 0.073],
        [0.023, 0.074],
        [0.026, 0.072],
        [0.027, 0.068],
      ])
      lens('Braking ring', inner, [
        [0.027, 0.068],
        [0.029, 0.066],
        [0.031, 0.058],
        [0.032, 0.055],
      ])
      lens('Running light ring', running, [
        [0.032, 0.055],
        [0.033, 0.051],
        [0.034, 0.039],
        [0.034, 0.036],
      ])
      lens('Centre reflector', outboard ? signal : reverse, [
        [0.032, 0.034],
        [0.035, 0.033],
        [0.037, 0.027],
        [0.038, 0.018],
        [0.039, 0.003],
        [0.039, 0],
      ])
      for (const [r, x] of [
        [0.036, 0.034],
        [0.054, 0.032],
        [0.067, 0.028],
        [0.072, 0.026],
      ]) {
        add(lamp, 'Fresnel ring', new T.TorusGeometry(r, 0.00085, 6, 48).rotateY(PI * 0.5), darkRed, x)
      }
      for (const r of [0.013, 0.022, 0.031]) {
        add(
          lamp,
          'Crystal ring',
          new T.TorusGeometry(r, 0.00067, 5, 38).rotateY(PI * 0.5),
          f.chrome,
          0.039 - 0.005 * (r / 0.033) ** 2,
        )
      }
      add(lamp, 'Lens bezel', new T.TorusGeometry(0.034, 0.0014, 7, 48).rotateY(PI * 0.5), f.seal, 0.034)
      for (const a of [-1, 1]) {
        oval(lamp, 'Reflector screw', f.chrome, V(0.035, 0.0001, 0.049 * a), 0.0008, 0.0016, 0.0016, 10)
      }
      const flare = new T.Sprite(glow)
      flare.name = 'Stop lamp glow'
      flare.position.set(0.042, 0, 0)
      // Bring the halo toward the eye in screen space. Its centre stays on
      // the lens and it can still be occluded by the wing or the body.
      const source = V(0, 0, 0),
        toEye = V(0, 0, 0),
        normal = V(0, 0, 0)
      flare.onBeforeRender = (_renderer, _scene, camera) => {
        source.copy(flare.position).applyMatrix4(lamp.matrixWorld)
        toEye.setFromMatrixPosition(camera.matrixWorld).sub(source).normalize()
        normal.set(1, 0, 0).transformDirection(lamp.matrixWorld)
        const front = smooth(0.045, 0.36, normal.dot(toEye))
        const size = front * flare.scale.x
        flare.matrixWorld.makeScale(size, size, 1).setPosition(source.addScaledVector(toEye, 0.075))
      }
      lamp.add(flare)
      halos.push(flare)
    }
  }
  return (brake: boolean, on: boolean) => {
    outer.emissiveIntensity = brake ? 0.84 : on ? 0.26 : 0.018
    inner.emissiveIntensity = brake ? 2.12 : on ? 0.18 : 0.018
    running.emissiveIntensity = brake ? 1.45 : on ? 0.64 : 0.023
    darkRed.emissiveIntensity = brake ? 0.51 : on ? 0.154 : 0.012
    centre.emissiveIntensity = brake ? 1.5 : 0.025
    led.emissiveIntensity = brake ? 4 : 0.078
    glow.opacity = brake ? 0.59 : on ? 0.155 : 0
    for (const light of halos) {
      light.visible = brake || on
      light.scale.setScalar(brake ? 0.39 : 0.305)
    }
  }
}
export function createTail(body: T.Group, hood: T.Group, f: Finish) {
  const lower = new T.Group(),
    upper = new T.Group()
  lower.name = 'F50 • bumper and exhausts'
  upper.name = 'F50 • tail grille'
  body.add(lower)
  hood.add(upper)
  bodywork(lower, upper, f)
  exhausts(lower, f)
  plate(lower, f)
  radiator(upper, f)
  const lights = tailLights(upper, f)
  lights(false, true)
  return lights
}
