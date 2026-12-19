import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  haloTexture,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  V,
  type Finish,
} from './geometry'
import { FRONT, skin } from './body'

// Parametric runs along the faceted nose. Each station defines the corners
// of a section from bumper top to hood, in metres. At the wing the contours
// switch to the same cross-section as the body shell.
const CORE = 0.382,
  JOINT = 0.656,
  SIDE = 0.89,
  LOW = 0.511
const RUN = [
  [0, -1.922, 0, 0.694, -1.952, 0],
  [CORE, -1.915, CORE, 0.691, -1.945, CORE],
  [JOINT, -1.891, JOINT, 0.687, -1.922, 0.663],
  [0.692, -1.887, 0.691, 0.686, -1.919, 0.704],
  [0.731, -1.873, 0.727, 0.684, -1.9, 0.746],
  [0.762, -1.857, 0.741, 0.682, -1.879, 0.761],
  [0.815, -1.826, 0.746, 0.68, -1.844, 0.774],
  [SIDE, -1.787, 0.747, 0.678, -1.798, 0.778],
  [0.976, -1.738, 0.747, 0.676, -1.741, 0.778],
  [1, FRONT, skin(FRONT, 0.676), 0.676, FRONT, skin(FRONT, LOW)],
]
export function brow(u: number, s: number) {
  return V(spline(RUN, u), spline(RUN, u, 3), s * spline(RUN, u, 2))
}
// Depth is measured from the outer skin along a local inward normal.
function face(u: number, v: number, s: number, d = 0) {
  const a = (PI / 2) * smooth(0.673, 0.815, u)
  const p = V(spline(RUN, u, 4), LOW, s * spline(RUN, u, 5)).lerp(brow(u, s), v)
  p.z = mix(p.z, s * skin(FRONT, p.y), smooth(0.923, 1, u))
  return p.add(V(d * Math.cos(a), 0, -s * d * Math.sin(a)))
}
const PLAN = [
  [0, 0, 0],
  [0.36, 0.021, 0.36],
  [0.593, 0.073, 0.593],
  [0.68, 0.096, 0.68],
  [0.726, 0.121, 0.726],
  [0.753, 0.163, 0.753],
  [0.778, 0.228, 0.772],
  [0.835, 0.391, 0.784],
  [0.927, 0.73, 0.789],
  [1, 1, 0.79],
]
const PROFILE = [
  [0.131, -1.915],
  [0.143, -1.94],
  [0.156, -1.944],
  [0.165, -1.939],
  [0.175, -1.925],
  [0.195, -1.922],
  [0.228, -1.925],
  [0.279, -1.94],
  [0.311, -1.958],
  [0.329, -1.976],
  [0.348, -1.994],
  [0.365, -2.002],
  [0.413, -2.0047],
  [0.465, -2.004],
  [0.469, -2.002],
  [0.473, -2.001],
  [0.478, -2.003],
  [0.487, -2.002],
  [0.493, -1.998],
  [0.498, -1.988],
  [0.503, -1.975],
  [0.506, -1.959],
  [LOW, -1.952],
]
function bumper(u: number, y: number, s: number, d = 0) {
  const a = (smooth(0.717, 0.84, u) * PI) / 2
  const p = V(
    mix(spline(PROFILE, y), FRONT, spline(PLAN, u)),
    y,
    (s * skin(FRONT, y) * spline(PLAN, u, 2)) / 0.79,
  )
  const stop = face(u, 0, s)
  p.x = mix(p.x, stop.x + (spline(PROFILE, y) + 1.952) * (1 - spline(PLAN, u)), smooth(0.482, LOW, y))
  p.z = mix(p.z, stop.z, smooth(0.436, LOW, y))
  return p.add(V(d * Math.cos(a), 0, -s * d * Math.sin(a)))
}

function solid(
  body: T.Group,
  material: T.Material,
  name: string,
  x: number,
  y: number,
  z: number,
  l: number,
  h: number,
  w: number,
  round = 0,
) {
  return add(
    body,
    name,
    round ? new RoundedBoxGeometry(l, h, w, 2, round) : new T.BoxGeometry(l, h, w),
    material,
    x,
    y,
    z,
  )
}

function opticalMaps() {
  // The glass and silver backing are distinct surfaces. The flutes form
  // stepped bands of differing width, like the original moulded prisms.
  const clear = mat(0xfffefa, 0.118, 0.192)
  clear.name = 'Levin prismatic glass'
  clear.transparent = true
  clear.opacity = 0.54
  clear.depthWrite = false
  clear.map = tex(768, 416, (c) => {
    c.fillStyle = '#888a88'
    c.fillRect(0, 0, 768, 416)
    c.lineWidth = 3
    for (let n = 0; n < 5; n++) {
      c.strokeStyle = n % 2 ? '#525456' : '#ece9e6'
      c.strokeRect(5 + n * 3, 5 + n * 3, 758 - 6 * n, 406 - 6 * n)
    }
    const rows = [18, 64, 128, 277, 346, 397]
    for (let k = 1; k < rows.length; k++) {
      const y0 = rows[k - 1],
        y1 = rows[k]
      for (let x = 18; x < 749;) {
        const cell = Math.min(749 - x, x > 144 && x < 633 ? [0, 10, 16, 21, 15, 8][k] : 9)
        const g = c.createLinearGradient(x, 0, x + cell, 0)
        for (const [p, co] of [
          [0, '#656568'],
          [0.19, '#979695'],
          [0.38, '#f4f3f4'],
          [0.53, '#cccac7'],
          [0.75, '#979695'],
          [1, '#737884'],
        ] as const)
          g.addColorStop(p, co)
        c.fillStyle = g
        c.fillRect(x, y0, cell, y1 - y0)
        x += cell
      }
      c.fillStyle = '#51525b'
      c.fillRect(16, y0, 736, 2)
      c.fillStyle = '#fdfcfb'
      c.fillRect(16, y0 + 3, 736, 2)
    }
    c.fillStyle = '#232331'
    c.font = 'bold 18px sans-serif'
    c.fillText('KOITO    JAPAN    H4', 474, 379)
  })
  const mirror = mat(0xf1f5fd, 0.477, 0.251)
  mirror.name = 'H4 reflector'
  const g = tex(512, 288, (c) => {
    const shade = c.createLinearGradient(0, 0, 0, 288)
    for (const [p, co] of [
      [0, '#343d4c'],
      [0.19, '#9cabb4'],
      [0.28, '#fffbf6'],
      [0.405, '#f7f4ec'],
      [0.447, '#959ca6'],
      [0.6, '#5a606e'],
      [0.645, '#444453'],
      [0.86, '#fbf9fc'],
      [1, '#878d97'],
    ] as const)
      shade.addColorStop(p, co)
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 288)
    const spot = c.createRadialGradient(256, 144, 8, 256, 144, 242)
    spot.addColorStop(0, '#ffffff')
    spot.addColorStop(0.34, '#fbfafe10')
    spot.addColorStop(0.64, '#e4e1dd0f')
    spot.addColorStop(0.95, '#18192350')
    c.fillStyle = spot
    c.fillRect(0, 0, 512, 288)
    for (let i = 0; i < 512; i += 8) {
      c.fillStyle = '#00000b19'
      c.fillRect(i, 0, 2, 288)
      c.fillStyle = '#fffff544'
      c.fillRect(i + 2, 0, 2, 288)
    }
  })
  mirror.map = g
  mirror.emissiveMap = tex(512, 288, (c) => {
    const g = c.createRadialGradient(256, 145, 6, 256, 145, 252)
    g.addColorStop(0, '#fffefa')
    g.addColorStop(0.25, '#fff8e6')
    g.addColorStop(0.65, '#ecac55')
    g.addColorStop(1, '#926647')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 288)
    for (let x = 4; x < 512; x += 9) {
      c.fillStyle = '#653e1124'
      c.fillRect(x, 0, 1.8, 288)
    }
  })
  mirror.emissive.setHex(0xffedda)
  const small = mat(0xc2c7cc, 0.398, 0.271)
  small.name = 'Clear position light'
  small.map = g
  small.emissiveMap = mirror.emissiveMap
  small.emissive.setHex(0xffdab8)
  const bulb = mat(0xe1e3e0, 0.43, 0.15)
  bulb.emissive.setHex(0xffedcc)
  bulb.name = 'Halogen filament'
  const amber = mat(0xff7003, 0.27, 0.205)
  amber.name = 'Amber indicator'
  amber.emissive.setHex(0xff6702)
  amber.map = tex(256, 128, (c) => {
    c.fillStyle = '#ffe5bd'
    c.fillRect(0, 0, 256, 128)
    for (let i = 0; i < 256; i += 6)
      for (let j = 0; j < 128; j += 6) {
        c.fillStyle = '#aa7147'
        c.fillRect(i, j, 6, 1)
        c.fillStyle = '#fffcea'
        c.fillRect(i + 2, j + 1, 2, 4)
      }
    c.strokeStyle = '#89512c'
    c.lineWidth = 5
    c.strokeRect(0, 0, 256, 128)
  })
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffdfa8,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const slat = mat(0x292a2e, 0.105, 0.331)
  slat.name = 'Levin grille'
  const vinyl = mat(0x1d1e21, 0.047, 0.426)
  vinyl.name = 'Charcoal bumper'
  const pearl = mat(0x999ca0, 0.675, 0.228)
  pearl.name = 'Moulding brightwork'
  const shadow = mat(0x07090d, 0.999, 0.922)
  shadow.name = 'Intake shadow'
  const ivory = mat(0xd2d1c7, 0.06, 0.48)
  ivory.name = 'Headlamp housing'
  return { clear, mirror, small, bulb, amber, halo, slat, shadow, vinyl, ivory, pearl }
}
type Optics = ReturnType<typeof opticalMaps>

function headlights(body: T.Group, f: Finish, m: Optics, s: number) {
  // The three segments share a raked, radiused wrap onto the front wing.
  for (const [a, b, kind] of [
    [CORE, JOINT, 'head'],
    [JOINT, SIDE, 'corner'],
    [SIDE, 0.977, 'amber'],
  ] as const) {
    const main = kind === 'head',
      indicator = kind === 'amber'
    const profile = (u: number, v: number, d = 0) => face(mix(a, b, u), v, s, d)
    const depth = main ? 0.049 : indicator ? 0.016 : 0.028
    const frame = (u: number, v: number, d = 0) => {
      const trim = main ? 0.031 : indicator ? 0.081 : 0.044
      const corner = trim * (1 + 0.363 * (v * 2 - 1) ** 18)
      return profile(mix(corner, 1 - corner, u), mix(0.072, 0.913, v), d)
    }
    patch(body, 'Reflector shell', main ? m.ivory : f.dark, 42, 6, (u, v) => profile(u, v, depth), s > 0)
    for (const j of [0, 1]) {
      patch(body, 'Housing top', indicator ? f.dark : m.ivory, 39, 3, (u, v) => profile(u, j, depth * v))
      patch(body, 'Housing edge', f.dark, 6, 3, (u, v) => profile(j, u, depth * v))
      patch(body, 'Moulded gasket', f.dark, 42, 2, (u, v) => profile(u, j).lerp(frame(u, j), v))
      patch(body, 'Light trim', f.dark, 8, 2, (u, v) => profile(j, u).lerp(frame(j, u), v))
      sweep(body, 'Top gasket', f.seal, 0.0029, (t) => profile(t, j), 32)
      sweep(body, 'Lens gasket', f.seal, 0.0025, (t) => profile(j, t), 10)
      const bezel = indicator ? f.dark : m.pearl
      sweep(body, 'Lens ferrule', bezel, 0.0032, (t) => frame(t, j, -0.001), 38)
      sweep(body, 'Lens divider', bezel, 0.0032, (t) => frame(j, t, -0.001), 16)
    }
    if (indicator) {
      patch(
        body,
        'Amber repeater',
        m.amber,
        42,
        27,
        (u, v) =>
          frame(u, v, -0.002 + 0.00075 * Math.sin(32 * PI * u) + 0.00068 * Math.sin(12 * PI * v)),
        s < 0,
      )
      oval(body, 'Side marker fastener', f.dark, frame(0.5, 0.89, -0.003), 0.0045, 0.0045, 0.003, 10)
      oval(body, 'Side marker screw', f.chrome, frame(0.5, 0.89, -0.0045), 0.003, 0.003, 0.002, 10)
      continue
    }
    if (main) {
      // White nylon buckets taper towards two adjuster screws under the bonnet.
      const ledge = (u: number, v: number) =>
        profile(u, 1, 0.049).lerp(V(-1.835, 0.67, s * mix(0.414, 0.61, u)), v)
      patch(body, 'Headlight mount', m.ivory, 26, 8, ledge, s < 0)
      for (const j of [0, 1]) {
        patch(body, 'Moulded end', m.ivory, 8, 4, (u, v) => ledge(j, u).add(V(0, -0.063 * v, 0)))
        const origin = ledge(j ? 0.83 : 0.15, 0.84)
        solid(
          body,
          m.ivory,
          'Adjuster plate',
          origin.x,
          origin.y - 0.008,
          origin.z,
          0.033,
          0.022,
          0.024,
          0.002,
        )
        const bolt = add(
          body,
          'Beam adjuster',
          new T.CylinderGeometry(0.0054, 0.0054, 0.004, 6),
          m.pearl,
          origin.x,
          origin.y + 0.005,
          origin.z,
        )
        solid(
          body,
          f.dark,
          'Adjuster slot',
          bolt.position.x,
          origin.y + 0.007,
          origin.z,
          0.006,
          0.001,
          0.0012,
        )
      }
      for (const j of [0.24, 0.76]) sweep(body, 'Bucket rib', m.ivory, 0.0019, (t) => ledge(j, t), 12)
      sweep(body, 'Mould line', m.ivory, 0.0019, (t) => profile(t, 1, 0.009), 28)
    }
    const w = main ? 0.039 : 0.019
    patch(
      body,
      main ? 'H4 parabolic bowl' : 'Corner reflector',
      main ? m.mirror : m.small,
      50,
      22,
      (u, v) => {
        const concave = w * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2)
        return frame(u, v, 0.002 + concave)
      },
      s < 0,
    )
    for (const j of [0, 1]) {
      sweep(body, 'Inner rim', f.chrome, 0.0033, (t) => frame(t, mix(0.03, 0.97, j), 0.003), 28)
      sweep(body, 'Reflector lip', f.chrome, 0.0028, (t) => frame(mix(0.022, 0.978, j), t, 0.003), 9)
    }
    const mid = frame(0.5, 0.51, main ? 0.016 : 0.013)
    if (main) {
      oval(body, 'H4 aperture', m.pearl, frame(0.5, 0.5, 0.031), 0.007, 0.009, 0.012, 20)
      oval(body, 'Silvered cap', f.chrome, frame(0.5, 0.5, 0.026), 0.006, 0.007, 0.009, 20)
      const sprite = new T.Sprite(m.halo)
      sprite.name = 'Halogen glow'
      sprite.position.copy(frame(0.5, 0.51, -0.068))
      sprite.scale.set(0.79, 0.585, 1)
      body.add(sprite)
    }
    oval(body, 'Filament', m.bulb, mid, 0.004, 0.005, 0.006, 14)
    patch(
      body,
      'Fluted lens',
      m.clear,
      146,
      18,
      (u, v) => {
        const bulge = 0.0046 * (1 - (u * 2 - 1) ** 4) * (1 - (v * 2 - 1) ** 4)
        return frame(u, v, -0.0014 - bulge + 0.00055 * Math.cos(u * PI * 70))
      },
      s < 0,
    )
  }
  patch(body, 'Wing closure', f.paint, 3, 20, (u, v) => face(mix(0.977, 1, u), v, s), s < 0)
}

// The 1500 SR uses an open horizontal grille. The centre badge is outlined
// in gold, with the five strokes drawn as paths for consistent exports.
function grille(body: T.Group, f: Finish, m: Optics) {
  const p = (u: number, v: number, d = 0) => face(CORE * Math.abs(u), v, Math.sign(u) || 1, d)
  const fascia = (u: number, v: number, d = 0) => p(2 * u - 1, v, d)
  patch(body, 'Radiator shadow', m.shadow, 42, 3, (u, v) => fascia(u, v, 0.06))
  for (const j of [0, 1]) {
    patch(body, 'Grille border', f.dark, 56, 3, (u, v) => fascia(u, j, 0.06 * v))
    patch(body, 'Grille end', m.shadow, 16, 3, (u, v) => fascia(j ? 0.997 : 0.003, u, 0.06 * v))
    sweep(body, 'Dark surround', f.seal, 0.004, (t) => fascia(t, j), 54)
    sweep(body, 'Dark surround', f.seal, 0.004, (t) => fascia(j, t), 16)
  }
  for (let i = 0; i < 14; i++)
    sweep(body, 'Radiator core', m.shadow, 0.0014, (t) => fascia(t, (i + 0.5) / 14, 0.057), 16)
  for (let i = 0; i < 10; i++) {
    const x = (i + 0.5) / 10
    patch(body, 'Grille post', m.shadow, 10, 2, (u, v) => fascia(x, u, mix(0.024, 0.047, v)))
    sweep(body, 'Grille post', m.shadow, 0.0021, (t) => fascia(x, t, 0.024), 12)
  }
  // Each vane has a distinct leading edge and a receding shelf behind it.
  for (const [a, b] of [
    [0.006, 0.089],
    [0.21, 0.271],
    [0.374, 0.436],
    [0.544, 0.607],
    [0.718, 0.778],
    [0.885, 0.992],
  ]) {
    const tip = (x: number, t: number) =>
      fascia(x, mix(a, b, t), (b > 0.9 ? -0.001 : 0.002) - 0.002 * Math.sin(PI * t))
    patch(body, 'Grille vane', m.slat, 47, 4, tip)
    for (const j of [0, 1])
      patch(body, 'Grille shelf', m.shadow, 36, 2, (u, v) =>
        tip(u, j).lerp(fascia(u, j ? Math.min(0.996, b + 0.03) : Math.max(0.004, a - 0.03), 0.044), v),
      )
    sweep(body, 'Bevel', m.slat, 0.0015, (t) => tip(t, 1), 42)
  }
  const label = mat(0xfffdf9, 0.29, 0.248)
  label.name = 'LEVIN grille badge'
  label.map = label.emissiveMap = tex(1024, 280, (c) => {
    c.fillStyle = '#0a0a0e'
    c.fillRect(0, 0, 1024, 280)
    const gold = c.createLinearGradient(0, 0, 0, 280)
    gold.addColorStop(0, '#f4c365')
    gold.addColorStop(0.36, '#ffdc94')
    gold.addColorStop(0.54, '#efab54')
    gold.addColorStop(0.86, '#e38a27')
    gold.addColorStop(1, '#ffbf58')
    c.translate(49, 39)
    for (const [width, glyph] of [
      [
        185,
        [
          [0, 0],
          [65, 0],
          [65, 148],
          [165, 148],
          [165, 199],
          [0, 199],
        ],
      ],
      [
        184,
        [
          [0, 0],
          [163, 0],
          [163, 48],
          [66, 48],
          [66, 75],
          [141, 75],
          [141, 122],
          [66, 122],
          [66, 151],
          [163, 151],
          [163, 199],
          [0, 199],
        ],
      ],
      [
        234,
        [
          [0, 0],
          [68, 0],
          [107, 135],
          [149, 0],
          [211, 0],
          [144, 199],
          [66, 199],
        ],
      ],
      [
        92,
        [
          [0, 0],
          [63, 0],
          [63, 199],
          [0, 199],
        ],
      ],
      [
        202,
        [
          [0, 0],
          [65, 0],
          [130, 107],
          [127, 0],
          [188, 0],
          [188, 199],
          [123, 199],
          [57, 91],
          [61, 199],
          [0, 199],
        ],
      ],
    ] as const) {
      c.beginPath()
      for (const [x, y] of glyph) c.lineTo(x, y)
      c.closePath()
      c.strokeStyle = '#fcefc4'
      c.lineWidth = 23
      c.stroke()
      c.strokeStyle = gold
      c.lineWidth = 17
      c.stroke()
      c.fillStyle = '#221512'
      c.fill()
      c.translate(width, 0)
    }
  })
  label.emissive.setHex(0xffe6b7)
  label.emissiveIntensity = 0.394
  const center = p(0, 0.491, -0.005)
  const mount = solid(body, f.seal, 'Badge base', center.x, center.y, 0, 0.02, 0.05, 0.177, 0.004)
  mount.rotation.z = -0.16
  patch(body, 'LEVIN', label, 29, 3, (u, v) => p((u - 0.5) * 0.448, 0.491 + 0.269 * (v - 0.5), -0.017))
}

function indicators(body: T.Group, f: Finish, m: Optics, s: number) {
  const at = (u: number, v: number, d: number) =>
    bumper(mix(0.444, 0.644, u), mix(0.375, 0.463, v), s, d)
  patch(body, 'Signal recess', m.shadow, 33, 4, (u, v) => at(u, v, 0.032), s < 0)
  for (const j of [0, 1]) {
    patch(body, 'Housing return', f.dark, 18, 2, (u, v) => at(u, j, 0.032 * v))
    patch(body, 'Housing end', f.dark, 8, 2, (u, v) => at(j, u, 0.032 * v))
    sweep(body, 'Signal lip', f.dark, 0.0026, (t) => at(t, j, 0), 20)
    sweep(body, 'Signal lip', f.dark, 0.0026, (t) => at(j, t, 0), 12)
  }
  const lens = (u: number, v: number, d: number) => {
    const k = 0.043 + 0.012 * (v * 2 - 1) ** 12
    return at(mix(k, 1 - k, u), mix(0.088, 0.912, v), d)
  }
  patch(
    body,
    'Turn indicator',
    m.amber,
    122,
    23,
    (u, v) => {
      const rib = 0.00067 * Math.sin(PI * 54 * u) + 0.00041 * Math.sin(PI * 10 * v)
      return lens(u, v, 0.005 + rib)
    },
    s < 0,
  )
  for (const j of [0, 1]) {
    patch(body, 'Amber end', m.amber, 10, 2, (u, v) => lens(j, u, mix(0.005, 0.026, v)))
    patch(body, 'Amber surround', m.amber, 16, 2, (u, v) => lens(u, j, mix(0.005, 0.026, v)))
    sweep(body, 'Amber lip', m.amber, 0.0019, (t) => lens(t, mix(0.065, 0.935, j), 0.004), 24)
    const h = mix(0.059, 0.941, j)
    oval(body, 'Indicator screw', f.seal, lens(h, 0.502, 0.004), 0.0023, 0.0049, 0.0049, 10)
    oval(body, 'Indicator adjuster', m.pearl, lens(h, 0.502, 0.002), 0.0025, 0.0035, 0.0035, 10)
  }
}

function valance(body: T.Group, f: Finish, m: Optics, s: number) {
  const panel = (a: number, b: number, lo: number, hi: number, material: T.Material = m.vinyl) => {
    const rows = [lo, ...PROFILE.map(([y]) => y).filter((y) => y > lo && y < hi), hi]
    const n = rows.length - 1
    patch(
      body,
      'Moulded bumper',
      material,
      Math.max(3, Math.round((b - a) * 141)),
      n,
      (u, v) => bumper(mix(a, b, u), rows[Math.round(n * v)], s),
      s < 0,
    )
  }
  panel(0, 1, 0.131, 0.201)
  panel(0.391, 0.463, 0.201, 0.278)
  panel(0.539, 1, 0.201, 0.278)
  panel(0.391, 1, 0.278, 0.304)
  panel(0, 1, 0.304, 0.375)
  panel(0, 0.444, 0.375, 0.422)
  panel(0.376, 0.444, 0.422, 0.463)
  panel(0.644, 1, 0.375, 0.463)
  panel(0, 1, 0.463, 0.506)
  panel(0, 1, 0.506, LOW, f.seal)
  for (const [y, r, material] of [
    [0.158, 0.0026, m.vinyl],
    [0.347, 0.002, f.dark],
    [0.472, 0.00185, m.pearl],
    [0.506, 0.0025, f.seal],
  ] as const)
    sweep(body, 'Bumper detail', material, r, (t) => bumper(t, y, s, -0.00025), 125)
  patch(body, 'Valance return', f.dark, 85, 3, (u, v) =>
    bumper(u, 0.131, s).lerp(V(FRONT, 0.131, 0.696 * s * u), v),
  )
  sweep(body, 'Bumper joint', f.seal, 0.0019, (t) => bumper(1, mix(0.131, LOW, t), s), 48)
  const cavity = (a: number, b: number, lo: number, hi: number, depth: number) => {
    const slot = (u: number, v: number, d = 0) => bumper(mix(a, b, u), mix(lo, hi, v), s, d)
    patch(body, 'Intake grille', m.shadow, 26, 6, (u, v) => slot(u, v, depth), s < 0)
    for (const j of [0, 1]) {
      patch(body, 'Opening shelf', m.shadow, 21, 2, (u, v) => slot(u, j, depth * v))
      sweep(body, 'Shelf lip', m.vinyl, 0.002, (t) => slot(t, j), 23)
      if (j === 0 && a === 0) continue
      patch(body, 'Opening sidewall', m.shadow, 8, 2, (u, v) => slot(j, u, depth * v))
      sweep(body, 'Side lip', m.vinyl, 0.002, (t) => slot(j, t), 9)
    }
    return slot
  }
  const air = cavity(0, 0.391, 0.201, 0.304, 0.079)
  const top = cavity(0, 0.376, 0.422, 0.463, 0.081)
  const recess = cavity(0.463, 0.539, 0.201, 0.278, 0.024)
  for (const slot of [air, top]) {
    const n = slot === air ? 3 : 6
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n
      patch(body, 'Inlet divider', m.shadow, 7, 2, (u, v) => slot(x, u, 0.018 + 0.033 * v))
      sweep(body, 'Divider bevel', m.slat, 0.0023, (t) => slot(x, t, 0.018), 7)
    }
  }
  patch(body, 'Vent vane', m.slat, 32, 3, (u, v) => air(u, 0.46 + 0.033 * v, 0.019 + 0.029 * v))
  sweep(body, 'Cooling slit', m.slat, 0.0028, (t) => air(t, 0.46, 0.018), 24)
  for (let i = 0; i < 9; i++)
    sweep(body, 'Cooling fins', m.shadow, 0.0015, (t) => air(t, (i + 0.5) / 9, 0.076), 12)
  const bolt = recess(0.5, 0.5, 0.021)
  const head = add(
    body,
    'Bumper bolt',
    new T.CylinderGeometry(0.012, 0.012, 0.009, 6),
    m.pearl,
    bolt.x,
    bolt.y,
    bolt.z,
  )
  head.rotation.z = PI / 2
  indicators(body, f, m, s)
}

function registration(body: T.Group, f: Finish) {
  const label = mat(0xffffff, 0.087, 0.472)
  label.name = 'Gunma 55 front plate'
  label.map = tex(900, 450, (c) => {
    c.fillStyle = '#ebece8'
    c.fillRect(0, 0, 900, 450)
    c.strokeStyle = '#b5bcbb'
    c.lineWidth = 5
    c.strokeRect(8, 8, 884, 434)
    c.fillStyle = '#17362c'
    c.textAlign = 'center'
    c.font = 'bold 105px "Noto Sans CJK JP",sans-serif'
    c.fillText('群馬 55', 450, 130)
    c.font = 'bold 100px "Noto Sans CJK JP",sans-serif'
    c.fillText('さ', 93, 316)
    c.save()
    c.translate(652, 393)
    c.scale(0.76, 1)
    c.font = 'bold 308px Arial,sans-serif'
    c.fillText('85', 0, 0)
    c.restore()
    for (const x of [254, 398]) {
      c.beginPath()
      c.arc(x, 252, 21, 0, PI * 2)
      c.fill()
    }
  })
  solid(body, f.seal, 'Front plate holder', -1.964, 0.266, 0, 0.041, 0.174, 0.343, 0.01)
  solid(body, f.chrome, 'Registration lip', -1.988, 0.266, 0, 0.009, 0.168, 0.334, 0.004)
  patch(body, 'Gunma 55', label, 3, 2, (u, v) => V(-1.993, 0.266 + 0.163 * (v - 0.5), (u - 0.5) * 0.329))
  for (const z of [-0.105, 0.105]) {
    const bolt = add(
      body,
      'Plate bolt',
      new T.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
      f.chrome,
      -1.995,
      0.321,
      z,
    )
    bolt.rotation.z = PI / 2
    solid(body, f.dark, 'Bolt slot', -1.997, 0.321, z, 0.001, 0.0018, 0.007).rotation.x = 0.29
  }
}

export function createBumper(body: T.Group, f: Finish) {
  const m = opticalMaps()
  for (const s of [-1, 1]) {
    valance(body, f, m, s)
    headlights(body, f, m, s)
  }
  grille(body, f, m)
  registration(body, f)
  const lights = (on: boolean) => {
    m.mirror.emissiveIntensity = on ? 6.58 : 0.093
    m.small.emissiveIntensity = on ? 0.659 : 0.012
    m.bulb.emissiveIntensity = on ? 4.48 : 0.028
    m.amber.emissiveIntensity = on ? 0.112 : 0.031
    m.halo.opacity = on ? 0.69 : 0
  }
  lights(false)
  return lights
}
