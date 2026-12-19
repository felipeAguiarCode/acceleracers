import * as T from 'three'
import { FRONT, point } from './body'
import {
  V,
  mat,
  mix,
  patch,
  sweep,
  PI,
  smooth,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

const HALF = PI / 2
const TAU = 2 * PI
const BELT = 0.421
type Top = (a: number, s: number) => T.Vector3

// Azimuth increases from the badge to the edge of the wheel opening.
// The moulding meets the vertical section of the wing exactly at pi/2.
function face(a: number, y: number, s: number) {
  const x =
    0.481 +
    0.023 * smooth(0.27, 0.417, y) -
    0.021 * smooth(0.211, 0.12, y) +
    0.022 * smooth(0.187, 0.148, y)
  const p = point(FRONT, y, s)
  p.x -= x * Math.pow(Math.max(0, Math.cos(a)), 0.91)
  p.z *= Math.sin(a)
  return p
}
function weave() {
  const m = mat(0xffffff, 0.16, 0.53)
  m.name = 'ST205 • diamond grille'
  m.map = tex(256, 256, (c) => {
    c.fillStyle = '#04060a'
    c.fillRect(0, 0, 256, 256)
    for (let i = -8; i < 16; i++)
      for (const side of [1, -1]) {
        c.beginPath()
        c.moveTo(32 * i, 0)
        c.lineTo(32 * i + side * 256, 256)
        c.strokeStyle = '#27282b'
        c.lineWidth = 5
        c.stroke()
        c.strokeStyle = side > 0 ? '#44464b' : '#3c3d3e'
        c.lineWidth = 2
        c.stroke()
      }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  return m
}
type Surface = (u: number, v: number) => T.Vector3
function grille(g: T.Group, m: T.Material, fn: Surface, width: number, height: number) {
  const screen = patch(g, 'Expanded metal duct lining', m, 24, 12, fn)
  const uv = screen.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (uv.getX(i) * width) / 0.184, (uv.getY(i) * height) / 0.123)
}
function mouth(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  type Cut = (t: number) => number
  const zero = () => 0
  const last = () => HALF
  function band(y0: number, y1: number, from: Cut, to: Cut, n: number) {
    patch(
      g,
      'Moulded front apron',
      f.paint,
      n,
      16,
      (u, v) => face(mix(from(v), to(v), u), mix(y0, y1, v), s),
      s < 0,
    )
  }
  band(0.124, 0.18, zero, last, 96)
  const outer = (v: number) => 0.772 + 0.037 * v - 0.069 * (1 - v) ** 7 - 0.042 * v ** 8
  const inside = (u: number, v: number) => V(-1.934, 0.195 + 0.185 * v, s * 0.557 * u)
  const opening = (u: number, v: number, d: number) =>
    face(outer(v) * u, 0.18 + 0.189 * v, s).lerp(inside(u, v), d)
  for (const [a, b, m] of [
    [0, 0.115, f.paint],
    [0.115, 1, f.seal],
  ] as const) {
    for (const j of [0, 1]) patch(g, 'Intake sill', m, 65, 4, (u, v) => opening(u, j, mix(a, b, v)))
    patch(g, 'Recessed cheek', m, 5, 36, (u, v) => opening(1, v, mix(a, b, u)))
  }
  grille(g, mesh, (u, v) => opening(u, v, 0.385), 0.56, 0.185)
  for (let i = 1; i < 8; i++)
    sweep(g, 'Radiator fins', f.dark, 0.0024, (u) => opening(u, i / 8, 0.407), 16)
  for (const i of [0.194, 0.504, 0.71])
    sweep(g, 'Grille brace', f.dark, 0.006, (v) => opening(i, v, 0.35), 12)
  // Open slits lead into the wheel-well cooling passage.
  const a0 = (v: number) => 0.908 + 0.078 * v + 0.052 * (1 - v) ** 5 + 0.01 * v ** 8
  const a1 = (v: number) => 1.196 - 0.011 * v - 0.029 * (1 - v) ** 5 - 0.042 * v ** 7
  band(0.18, 0.218, (v) => outer((0.038 * v) / 0.189), last, 58)
  band(0.218, 0.314, (v) => outer((0.038 + 0.096 * v) / 0.189), a0, 21)
  band(0.218, 0.314, a1, last, 22)
  function duct(a: Cut, b: Cut, y: number, h: number, tint: T.Material) {
    const p = (u: number, v: number, d: number) => {
      const angle = mix(a(v), b(v), u)
      return face(angle, y + h * v, s).add(V(0.66 * d, 0, -s * 0.751 * d))
    }
    for (const i of [0, 1]) {
      patch(g, 'Bumper notch', f.paint, 24, 4, (u, v) => p(u, i, v * 0.025))
      patch(g, 'Recessed return', f.dark, 4, 20, (u, v) => p(i, v, u * 0.025))
    }
    patch(g, 'Duct liner', tint, 28, 12, (u, v) => p(u, v, 0.025), s < 0)
    return p
  }
  const brake = duct(a0, a1, 0.218, 0.096, f.seal)
  for (const k of [0.31, 0.63]) sweep(g, 'Brake guide', f.dark, 0.005, (u) => brake(u, k, 0.016), 16)
  const side = (v: number) => 0.84 + 0.039 * v + 0.05 * (1 - v) ** 6 + 0.027 * v ** 7
  const rear = (v: number) => 1.242 - 0.04 * v - 0.079 * (1 - v) ** 7 - 0.039 * v ** 7
  band(0.314, 0.347, (v) => outer((0.134 + 0.033 * v) / 0.189), last, 56)
  band(
    0.347,
    0.369,
    (v) => outer((0.167 + 0.022 * v) / 0.189),
    (v) => side(v * 0.4),
    14,
  )
  band(0.369, 0.402, zero, (v) => side(0.4 + v * 0.6), 66)
  band(0.347, 0.402, rear, last, 22)
  band(0.402, BELT, zero, last, 96)
  const indicator = mat(0xff8311, 0.24, 0.26)
  indicator.emissive.setHex(0x772406)
  indicator.name = 'Amber wraparound indicator'
  const rib = mat(0xffb02d, 0.27, 0.2)
  rib.name = 'Indicator prisms'
  const light = duct(side, rear, 0.347, 0.055, f.seal)
  const lens = (u: number, v: number) =>
    light(0.015 + 0.97 * u, 0.055 + 0.89 * v, 0.002 - 0.006 * Math.sin(v * PI))
  patch(g, 'Signal lens', indicator, 52, 10, lens, s < 0)
  for (let i = 1; i < 26; i++) sweep(g, 'Refractor rib', rib, 0.00092, (v) => lens(i / 26, v), 7)
  for (let i = 1; i < 5; i++) sweep(g, 'Lens rib', rib, 0.00092, (u) => lens(u, i / 5), 19)
  for (const i of [0, 1]) sweep(g, 'Signal gasket', f.seal, 0.0018, (u) => light(u, i, 0), 35)
  for (const x of [0.105, 0.903])
    oval(g, 'Lens screw', f.chrome, lens(x, 0.5), 0.0039, 0.0039, 0.0039, 10)
  sweep(g, 'Lower valance', f.dark, 0.005, (t) => face(HALF * t, 0.126, s), 96)
  sweep(
    g,
    'Split line',
    f.dark,
    0.0018,
    (t) => face(HALF * t, 0.154 + 0.064 * smooth(0.8, 1, t), s),
    96,
  )
  patch(g, 'Bumper floor', f.dark, 96, 3, (u, v) =>
    face(HALF * u, 0.124, s).lerp(V(FRONT, 0.136, s * u * 0.787), v),
  )
}
function trim(g: T.Group) {
  const word = mat(0xffffff, 0.28, 0.285)
  word.name = 'GT-FOUR badge'
  word.map = tex(768, 128, (c) => {
    c.fillStyle = '#171a1b'
    c.fillRect(0, 0, 768, 128)
    c.font = 'italic bold 111px Arial'
    c.fillStyle = '#eaf0f8'
    c.fillText('GT', 28, 105)
    c.fillStyle = '#ff3b2c'
    c.fillText('–', 206, 100)
    c.fillStyle = '#eaf0f8'
    c.fillText('FOUR', 284, 105)
    c.strokeStyle = '#71757a'
    c.lineWidth = 6
    c.strokeRect(2, 2, 764, 124)
  })
  patch(g, 'GT-FOUR', word, 18, 2, (u, v) =>
    V(-2.21 + 0.029 * u, 0.451 + v * 0.022, 0.094 + 0.149 * u),
  )
}
function lampMaterials() {
  const halo = haloTexture()
  const chrome = mat(0xe1e6e7, 0.82, 0.185)
  chrome.name = 'Segmented reflector'
  const rim = mat(0x22252a, 0.49, 0.285)
  rim.name = 'Lamp bezel'
  const glass = new T.MeshPhysicalMaterial({
    color: 0xd2eaff,
    metalness: 0.27,
    roughness: 0.17,
    clearcoat: 0.86,
    opacity: 0.278,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  glass.name = 'Koito glass'
  glass.forceSinglePass = true
  function lamp(name: string, col: number, shade: number) {
    const cup = mat(col, 0.715, 0.256)
    cup.emissive.setHex(shade)
    cup.name = name + ' • reflector'
    const bulb = mat(0xe8e3de, 0.38, 0.139)
    bulb.name = name + ' • filament'
    bulb.emissive.setHex(shade)
    const glow = new T.SpriteMaterial({
      map: halo,
      color: shade,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
    function set(on: boolean) {
      cup.emissiveIntensity = on ? 1.41 : 0
      bulb.emissiveIntensity = on ? 3.25 : 0.04
      glow.opacity = on ? 0.65 : 0
    }
    set(false)
    return { cup, bulb, glow, set }
  }
  return {
    chrome,
    rim,
    glass,
    low: lamp('Low beam', 0xb0babc, 0xffebc5),
    high: lamp('High beam', 0xc6c7ca, 0xfff6e5),
    fog: lamp('Fog lamp', 0xe6b454, 0xffb132),
  }
}
type Lenses = ReturnType<typeof lampMaterials>
type Optic = (t: number, r: number, d: number) => T.Vector3
function reflector(g: T.Group, f: Finish, bank: Lenses, key: 'low' | 'high' | 'fog', p: Optic) {
  const kind = bank[key]
  const r = key === 'low' ? 1 : key === 'high' ? 0.788 : 0.66
  const depth = 0.057 * r
  const ring = (m: T.Material, ra: number, rb: number, a: number, b: number) =>
    patch(g, 'Optic seat', m, 64, 4, (t, v) => p(t, mix(ra, rb, v), mix(a, b, v)))
  ring(f.paint, 1, 0.969, 0, 0.006)
  ring(f.seal, 0.969, 0.917, 0.006, 0.009)
  ring(bank.rim, 0.917, 0.855, 0.009, 0.006)
  ring(bank.chrome, 0.855, 0.83, 0.006, 0.017)
  ring(bank.rim, 0.83, 0.767, 0.017, 0.021)
  ring(bank.chrome, 0.789, 0.753, 0.019, 0.023)
  sweep(g, 'Light aperture', f.paint, 0.0028, (t) => p(t, 1, 0), 72)
  sweep(g, 'Seal', f.seal, 0.0026, (t) => p(t, 0.922, 0.007), 72)
  sweep(g, 'Retaining ring', bank.chrome, 0.0017, (t) => p(t, 0.833, 0.008), 72)
  patch(g, 'Reflector', kind.cup, 96, 14, (t, v) =>
    p(t, mix(0.04, 0.771, v), 0.02 + depth * (1 - v * v) + 0.003 * Math.cos(24 * TAU * t) * v),
  )
  const center = p(0, 0, 0.021 + depth * 0.44)
  oval(g, 'Lamp bulb', kind.bulb, center, 0.018 * r, 0.02 * r, 0.02 * r, 22)
  sweep(g, 'Glare shield', bank.rim, 0.0018, (t) => p(t, 0.231, 0.038 * r), 44)
  const optic = (t: number, v: number) => p(t, 0.835 * v, 0.009 - 0.016 * r * (1 - v * v))
  patch(g, 'Domed prismatic lens', bank.glass, 68, 16, optic)
  for (let i = -10; i <= 10; i++) {
    const u = i / 11
    const bound = Math.sqrt(1 - u * u)
    sweep(
      g,
      'Glass flute',
      bank.chrome,
      0.00096 * r,
      (t) => {
        const v = (2 * t - 1) * bound
        return optic(Math.atan2(v, u) / TAU, Math.hypot(v, u) * 0.978)
      },
      15,
    )
  }
  for (const row of [-0.58, -0.215, 0.215, 0.58]) {
    sweep(
      g,
      'Optic step',
      bank.chrome,
      0.0011 * r,
      (t) => {
        const u = (2 * t - 1) * Math.sqrt(1 - row * row)
        return optic(Math.atan2(row, u) / TAU, Math.hypot(row, u) * 0.987)
      },
      20,
    )
  }
  const glow = new T.Sprite(kind.glow)
  glow.position.copy(p(0, 0, -0.019))
  glow.scale.set(0.525 * r, 0.485 * r, 1)
  g.add(glow)
}
function mask(g: T.Group, f: Finish, top: Top, s: number, mesh: T.Material, bank: Lenses) {
  // Loft between the bumper and the bonnet. The radial cut-outs are
  // sampled on this surface rather than pasted in front of it.
  const panel = (a: number, v: number) => {
    const p = face(a, BELT, s).lerp(top(a, s), v)
    const edge = point(FRONT, mix(BELT, top(HALF, s).y, v), s)
    const atEnd = face(HALF, BELT, s).lerp(top(HALF, s), v)
    const d = Math.sin(PI * v)
    p.z += s * 0.027 * d * Math.sin(a) * Math.cos(a)
    p.x -= 0.029 * d * Math.cos(a)
    p.z += (edge.z - atEnd.z) * smooth(0.944, HALF, a)
    return p
  }
  const limit = 0.406
  const width = (v: number) => 0.343 + 0.042 * v - 0.053 * (1 - v) ** 5 - 0.03 * v ** 7
  const cavity = (u: number, v: number, d: number) =>
    panel(width(v) * u, 0.03 + 0.717 * v).add(V(d, 0, -s * 0.004 * d * u))
  patch(g, 'Upper intake lower lip', f.paint, 38, 4, (u, v) => panel(u * limit, v * 0.03))
  patch(g, 'Upper intake moulding', f.paint, 38, 17, (u, v) => panel(limit * u, 0.747 + 0.253 * v))
  patch(g, 'Inboard cheek', f.paint, 12, 26, (u, v) =>
    panel(mix(width(v), limit, u), 0.03 + 0.717 * v),
  )
  for (const i of [0, 1])
    patch(g, 'Grille rolled edge', f.paint, 40, 6, (t, d) => cavity(t, i, d * 0.038))
  patch(g, 'Grille return', f.paint, 10, 19, (u, v) => cavity(1, v, 0.038 * u))
  grille(g, mesh, (u, v) => cavity(u, v, 0.037), 0.28, 0.12)
  for (const pos of [0.06, 0.359, 0.679])
    sweep(g, 'Mesh stay', f.dark, 0.004, (t) => cavity(pos, t, 0.034))
  // An annular sheet around each hole. Four equal sectors map exactly
  // onto the left, upper, right and lower boundaries of its rectangular tile.
  const lines = [
    [limit, 0.677, 0.542, 0.514, 0.118, 0.422],
    [0.677, 1.172, 0.897, 0.532, 0.194, 0.422],
  ]
  lines.forEach(([a, b, h, k, r, w], index) => {
    const border = (q: number) => {
      const i = Math.floor(q * 4),
        t = q * 4 - i
      return i === 0
        ? [b, t]
        : i === 1
          ? [mix(b, a, t), 1]
          : i === 2
            ? [a, 1 - t]
            : i === 3
              ? [mix(a, b, t), 0]
              : [b, 0]
    }
    const outline = (q: number) => [
      h + Math.cos(TAU * (q - 0.125)) * r,
      k + Math.sin(TAU * (q - 0.125)) * w,
    ]
    const core = panel(h, k)
    const radius = index ? 0.101 : 0.077
    // The glass and the bright reflector sit in an angled recess, but
    // their front projection stays circular instead of following the fender twist.
    const optic = (t: number, v: number, d: number) => {
      const dy = Math.sin(TAU * t) * radius * v
      const dz = Math.cos(TAU * t) * radius * v
      const plane = core
        .clone()
        .add(V(dy * (index ? 0.574 : 0.412) + dz * (index ? 0.544 : 0.319), dy, s * dz))
      const skin = panel(h + Math.cos(TAU * t) * r * v, k + Math.sin(TAU * t) * w * v)
      plane.x = mix(plane.x, skin.x, 0.173)
      return plane.add(V(0.866 * d, -0.396 * d, -s * d * (index ? 0.301 : 0.147)))
    }
    patch(
      g,
      'Rolled wing fairing',
      f.paint,
      112,
      15,
      (u, v) => {
        const inner = outline(u),
          outside = border(u)
        const p = panel(mix(inner[0], outside[0], v), mix(inner[1], outside[1], v))
        const delta = optic(u - 0.125, 1, 0).sub(panel(inner[0], inner[1]))
        return p.addScaledVector(delta, 1 - smooth(0, 1, v))
      },
      s > 0,
    )
    reflector(g, f, bank, index ? 'low' : 'high', optic)
  })
  patch(g, 'Wing tip', f.paint, 32, 32, (u, v) => panel(mix(1.172, HALF, u), v))
  sweep(
    g,
    'Bumper seam',
    f.dark,
    0.0017,
    (u) => {
      const a = mix(0.407, HALF, u)
      return panel(a, 0.326 * smooth(1.043, HALF, a))
    },
    73,
  )
  const fog = (t: number, v: number, d: number) => {
    const c = Math.cos(TAU * t) * v,
      h = Math.sin(TAU * t) * v
    return V(-2.163 + 0.015 * c + d, 0.274 + h * 0.072, s * (0.418 + 0.07 * c))
  }
  patch(g, 'Fog lamp pod', f.dark, 64, 8, (u, v) => fog(u, 1.055 - 0.054 * v, v * 0.066))
  reflector(g, f, bank, 'fog', fog)
}
export function createBumper(g: T.Group, f: Finish, top: Top) {
  const mesh = weave()
  const bank = lampMaterials()
  for (const s of [-1, 1]) {
    mouth(g, f, s, mesh)
    mask(g, f, top, s, mesh, bank)
  }
  trim(g)
  return (low: boolean, high: boolean, fog: boolean) => {
    bank.low.set(low)
    bank.high.set(high)
    bank.fog.set(fog)
  }
}
