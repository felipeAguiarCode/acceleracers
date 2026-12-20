import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { REAR, skin } from './body'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  patch,
  mat,
  tex,
  spline,
  smooth,
  mix,
  clamp,
  oval,
  haloTexture,
  type Finish,
} from './geometry'

// Horizontal sections of the rear pressing and folded steel bumper.
// X is measured aft from the centre of the wheelbase, in metres.
const PROFILE = [
  [0.401, 2.694],
  [0.409, 2.717],
  [0.422, 2.735],
  [0.436, 2.744],
  [0.477, 2.752],
  [0.504, 2.756],
  [0.513, 2.753],
  [0.526, 2.752],
  [0.574, 2.747],
  [0.6, 2.742],
  [0.609, 2.738],
  [0.615, 2.714],
  [0.617, 2.706],
  [0.624, 2.706],
  [0.633, 2.726],
  [0.642, 2.729],
  [0.649, 2.721],
  [0.665, 2.696],
  [0.677, 2.692],
  [0.809, 2.687],
  [0.824, 2.693],
  [0.842, 2.723],
  [0.855, 2.731],
  [0.896, 2.726],
  [0.907, 2.72],
  [0.912, 2.711],
  [0.913, 2.706],
]
const CROWN = (z: number) => 0.018 * (1 - (z / 0.82) ** 2)
function finish(name: string, rgb: number, metallic: number, roughness: number) {
  const m = mat(rgb, metallic, roughness)
  m.name = name
  return m
}
function roundBox(
  g: T.Group,
  m: T.Material,
  name: string,
  p: T.Vector3,
  w: number,
  h: number,
  d: number,
  r: number,
) {
  return add(g, name, new RoundedBoxGeometry(w, h, d, 3, r), m, p.x, p.y, p.z)
}
function shell(u: number, h: number, s: number) {
  const bumper = smooth(0.62, 0.61, h) * smooth(0.401, 0.453, h)
  const half = skin(REAR, h)
  // The deep grille folds back into the rear quarters. Fade its recess
  // before rounding the corner, keeping a narrow body-colour jamb visible.
  const q = smooth(0.824, 0.871, u) * smooth(0.643, 0.68, h) * smooth(0.847, 0.809, h)
  const flat = spline(PROFILE, h) - 0.011 * Math.min(u, 0.824) ** 2 + 0.034 * q
  const turn = Math.min(0.824, half - 0.032)
  const t = clamp((u - turn) / (1 - turn))
  const w = half + 0.015 * bumper
  const z =
    u < turn
      ? u
      : (1 - t) ** 3 * turn +
        3 * t * (1 - t) ** 2 * (turn + (half - turn) * 0.48) +
        3 * t * t * (1 - t) * w +
        t ** 3 * half
  const x = mix(flat, REAR, t ** 3)
  return V(x, h + smooth(0.858, 0.913, h) * CROWN(z), s * z)
}
function sheetMetal(g: T.Group, f: Finish, chrome: T.MeshStandardMaterial) {
  for (const s of [-1, 1]) {
    for (const [a, b, m, n] of [
      [0.401, 0.617, chrome, 'Deep chrome bumper'],
      [0.617, 0.624, f.seal, 'Rear welt'],
      [0.624, 0.913, f.paint, 'Tail panel'],
    ] as const) {
      const cuts = PROFILE.map(([h]) => h).filter((h) => h >= a && h <= b)
      const rings = cuts.flatMap((h, i) => {
        const end = cuts[i + 1]
        if (!end) return [h]
        const count = Math.max(3, Math.ceil((end - h) / 0.006))
        return Array.from({ length: count }, (_, j) => mix(h, end, j / count))
      })
      patch(
        g,
        n,
        m,
        121,
        rings.length - 1,
        (u, v) => shell(u, rings[Math.round(v * (rings.length - 1))], s),
        s > 0,
      )
    }
    patch(
      g,
      'Rear deck folded edge',
      f.paint,
      120,
      8,
      (u, v) => {
        const top = shell(u, 0.913, s)
        const z = mix(u * 0.82 * s, top.z, v)
        return V(mix(REAR, top.x, v), 0.913 + CROWN(z), z)
      },
      s < 0,
    )
    sweep(
      g,
      'Trunk seal',
      f.seal,
      0.0021,
      (t) => V(REAR - 0.022 + 0.052 * t, 0.913 + CROWN(0.665), 0.665 * s),
      14,
    )
    sweep(
      g,
      'Trunk end',
      f.seal,
      0.0021,
      (t) => shell(0.665, 0.913 - 0.055 * t, s).add(V(0.001, 0, 0)),
      32,
    )
    sweep(
      g,
      'Corner reveal',
      f.seal,
      0.00175,
      (t) => shell(0.815, 0.642 - 0.019 * t, s).add(V(0.001, 0, 0)),
      12,
    )
    patch(g, 'Quarter flange', f.paint, 3, 94, (u, v) => {
      const h = mix(0.401, 0.9128, 1 - (1 - v) ** 1.9)
      return V(REAR + 0.01 * (u - 0.5), h, (skin(REAR, h) - 0.002) * s)
    })
    // Small return under the bumper, profiled around each exhaust tip.
    const roll = (u: number, v: number) => {
      const z = u * 0.825
      const tip = smooth(0.108, 0.074, Math.abs(z - 0.676))
      const base = 0.27 + 0.009 * u ** 2 + 0.062 * tip + 0.026 * u ** 18
      const p = shell(u * 0.822, 0.401, s)
      const end = V(2.644 - 0.063 * u ** 12, base, s * z)
      const q = p.lerp(end, v)
      q.x += 0.018 * Math.sin(PI * v) - 0.012 * smooth(0.176, 0.15, z)
      return q
    }
    patch(g, 'Valance', f.paint, 134, 14, roll, s < 0)
    patch(g, 'Lower valance return', f.dark, 94, 5, (u, v) =>
      roll(u, 1).lerp(V(2.09, 0.295, 0.711 * s * u), v),
    )
    patch(g, 'Side return', f.paint, 17, 7, (u, v) =>
      roll(1, u).lerp(V(2.343, 0.365, 0.784 * s), v),
    )
    patch(g, 'Side hem', f.paint, 16, 11, (u, v) =>
      shell(0.822 + 0.178 * u, 0.401, s).lerp(roll(1, v), v),
    )
    sweep(g, 'Rolled valance edge', f.paint, 0.003, (t) => roll(t, 1), 109)
    for (const [z, y] of [
      [0.277, 0.563],
      [0.762, 0.559],
      [0.731, 0.459],
    ]) {
      const p = shell(z, y, s)
      oval(g, 'Carriage bolt', chrome, p, 0.005, 0.011, 0.011, 18)
    }
    // Two overriders, rolled along the bumper profile.
    const shoe = (u: number, v: number) => {
      const t = 2 * u - 1
      const y = 0.386 + 0.243 * v
      const h = clamp(y, 0.401, 0.612)
      const z = 0.413 + 0.034 * t
      const p = shell(z, h, s)
      const over = 0.014 + 0.015 * Math.sqrt(Math.max(0, 1 - t ** 4))
      const fade = 1 - 0.75 * (v ** 15 + (1 - v) ** 9)
      return V(p.x - 0.011 + over * fade, y - 0.006 * t * t * (2 * v - 1), s * z)
    }
    patch(g, 'Overrider', chrome, 29, 56, shoe, s > 0)
    for (const i of [0, 1]) {
      for (const fn of [(u: number) => shoe(i, u), (u: number) => shoe(u, i)])
        patch(g, 'Overrider return', chrome, 42, 3, (u, v) => fn(u).add(V(-0.048 * v, 0, 0)))
    }
    sweep(g, 'Steel bumper ridge', chrome, 0.0016, (t) => shell(0.901 * t, 0.503, s), 68)
  }
}
function panel(z: number, y: number, dx = 0) {
  return V(2.715 - 0.011 * z * z - 0.072 * (y - 0.74) + dx, y, z)
}
function insert(g: T.Group, metal: T.Material) {
  const charcoal = finish('Charger • satin tail panel', 0x101117, 0.274, 0.473)
  const gap = finish('Tail panel recess', 0x06070a, 0.12, 0.46)
  const slot = (u: number, v: number, dx: number) => {
    const t = v * 2 - 1
    const z = (2 * u - 1) * (0.846 - 0.021 * t ** 8 - 0.002 * t)
    return panel(z, 0.743 + 0.107 * t, dx)
  }
  patch(g, 'Recessed grille', charcoal, 80, 41, (u, v) => slot(u, v, 0))
  for (const i of [0, 1]) {
    for (const fn of [
      (u: number, d: number) => slot(u, i, d),
      (u: number, d: number) => slot(i, u, d),
    ]) {
      patch(g, 'Tail surround inner lip', gap, 68, 3, (u, v) => fn(u, 0.031 * v - 0.002))
      sweep(g, 'Tail panel outline', metal, 0.005, (t) => fn(t, 0.029), 104)
      sweep(g, 'Tail panel inner edge', metal, 0.0025, (t) => fn(t, 0.003), 104)
    }
  }
  // Brightwork over the top and bottom edge curves slightly away at the ends.
  for (const h of [0.651, 0.835])
    sweep(g, 'Pressed strip', gap, 0.002, (t) => panel((t - 0.5) * 1.626, h, 0.0002), 84)
}
function ribbedOptics() {
  const lens = finish('Charger • six-cell ruby lenses', 0xffffff, 0.162, 0.236)
  function draw(c: CanvasRenderingContext2D, light: boolean) {
    const width = 1536,
      height = 222
    const segment = width / 6
    const base = c.createLinearGradient(0, 0, 0, height)
    base.addColorStop(0, '#1c0101')
    base.addColorStop(0.27, '#84040b')
    base.addColorStop(0.62, '#bb0810')
    base.addColorStop(1, '#2a0103')
    c.fillStyle = light ? '#610400' : base
    c.fillRect(0, 0, width, height)
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) * segment
      const r = segment * 0.61
      const glow = c.createRadialGradient(x, 111, 0, x, 111, r)
      glow.addColorStop(0, light ? '#ffe2aa' : '#fa3927')
      glow.addColorStop(0.27, light ? '#ff6325' : '#d50c0a')
      glow.addColorStop(0.82, light ? '#f7080088' : '#e8080654')
      glow.addColorStop(1, '#88030600')
      c.fillStyle = glow
      c.fillRect(x - r, 0, r * 2, height)
      for (let radius = 6; radius <= 106; radius += 6) {
        c.lineWidth = 2
        c.strokeStyle = '#ffc4b82e'
        c.beginPath()
        c.arc(x, 111, radius, 0, 2 * PI)
        c.stroke()
      }
      c.fillStyle = '#460208aa'
      c.fillRect(i * segment - 5, 0, 10, height)
      c.fillStyle = '#da8a8144'
      c.fillRect(i * segment + 6, 0, 3, height)
    }
    for (let x = 0; x < width; x += 8) {
      c.fillStyle = '#22000042'
      c.fillRect(x, 0, 2, height)
      c.fillStyle = '#ffcebc47'
      c.fillRect(x + 2, 0, 1.5, height)
    }
    for (let y = 0; y < height; y += 9) {
      c.fillStyle = '#07000248'
      c.fillRect(0, y, width, 2.4)
      c.fillStyle = '#ffcea14d'
      c.fillRect(0, y + 3, width, 1.5)
    }
    for (const y of [22, 182]) {
      c.fillStyle = '#4b060556'
      c.fillRect(0, y, width, 9)
      c.fillStyle = '#ffa8a736'
      c.fillRect(0, y + 9, width, 2)
    }
  }
  lens.map = tex(1536, 222, (c) => draw(c, false))
  lens.emissiveMap = tex(1536, 222, (c) => draw(c, true))
  lens.emissive.setHex(0xff472e)
  return lens
}
function tailLamps(g: T.Group, metal: T.Material) {
  const red = ribbedOptics()
  const ruby = finish('Optic ridges', 0x85050a, 0.21, 0.205)
  ruby.emissive.setHex(0xff0b08)
  const dark = finish('Black bakelite trim', 0x0d0d11, 0.22, 0.33)
  const flares = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1b09,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const s of [1, -1]) {
    const outline = (u: number, v: number, r = 0, dx = 0) => {
      const t = 2 * v - 1
      const radius = 0.008 + r * 0.64
      const x = 0.321 + r
      const y = 0.047 + r
      const inset =
        radius -
        Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, Math.abs(t * y) - (y - radius)) ** 2))
      const z = 0.467 + (2 * u - 1) * (x - inset) - 0.0014 * t
      return panel(z * s, 0.744 + y * t, dx + 0.008)
    }
    patch(g, 'Rear lamp assembly', dark, 73, 32, (u, v) => outline(u, v, 0.017, -0.003), s > 0)
    patch(
      g,
      'Taillight lens',
      red,
      84,
      22,
      (u, v) => outline(u, v, 0, 0.003 * (1 - (2 * v - 1) ** 2)),
      s > 0,
    )
    for (const i of [0, 1]) {
      for (const fn of [
        (u: number, r: number, d: number) => outline(u, i, r, d),
        (u: number, r: number, d: number) => outline(i, u, r, d),
      ]) {
        patch(g, 'Taillight bezel', metal, 84, 7, (u, v) =>
          fn(u, 0.004 + 0.009 * v, 0.005 + Math.sin(v * PI) * 0.002),
        )
        sweep(g, 'Trim roll', metal, 0.0029, (u) => fn(u, 0.007, 0.006), 68)
        sweep(g, 'Outer frame roll', metal, 0.0026, (u) => fn(u, 0.013, 0.004), 68)
        sweep(g, 'Frame recess', dark, 0.003, (u) => fn(u, 0.017, -0.002), 61)
        sweep(g, 'Gasket', ruby, 0.0027, (u) => fn(u, 0.0015, 0.002), 64)
        patch(g, 'Reflector recess', dark, 56, 4, (u, v) => fn(u, 0.017, 0.002 - 0.011 * v))
      }
    }
    for (let i = 1; i < 6; i++)
      sweep(g, 'Lens joint', ruby, 0.0016, (v) => outline(i / 6, v, 0, 0.003), 18)
    for (const u of [0.009, 0.333, 0.667, 0.991]) {
      for (const v of [0.07, 0.93]) {
        oval(g, 'Lens screw', metal, outline(u, v, 0, 0.003), 0.0017, 0.0027, 0.0027, 9)
      }
    }
    for (const u of [0.17, 0.5, 0.83]) {
      const lamp = new T.Sprite(flares)
      lamp.position.copy(outline(u, 0.5, 0, 0.046))
      lamp.scale.set(0.364, 0.219, 1)
      lamp.name = 'Brake glow'
      g.add(lamp)
    }
  }
  return (brake: boolean, lit: boolean) => {
    red.emissiveIntensity = brake ? 4.3 : lit ? 1.37 : 0.042
    ruby.emissiveIntensity = brake ? 1.15 : lit ? 0.36 : 0.015
    flares.opacity = brake ? 0.59 : lit ? 0.153 : 0
  }
}
// The plate decals live in their own groups, so the inactive one is omitted
// from the exported GLB. The bezel and its four carriage screws are shared.
function tag(movie: boolean) {
  const m = finish(movie ? 'California • 2JRI424' : 'Michigan • R/T 426', 0xffffff, 0.14, 0.332)
  m.map = tex(1024, 512, (c) => {
    c.fillStyle = movie ? '#fcfcf2' : '#f5a51d'
    c.fillRect(0, 0, 1024, 512)
    c.strokeStyle = movie ? '#adacaa' : '#eda714'
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(12, 12, 1000, 488, 28)
    c.stroke()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    if (movie) {
      // Hand-drawn script above the stamped characters.
      c.save()
      c.translate(333, 26)
      c.scale(1.2, 1.06)
      c.strokeStyle = '#c72a32'
      c.lineCap = 'round'
      c.lineWidth = 6
      c.stroke(
        new Path2D(
          'M39 24 C85 -16 27 -6 7 39 S31 86 71 37 M81 32 C63 18 31 78 72 49 L85 30 Q63 79 100 46 C124 20 138 -20 113 7 C93 30 81 91 128 36 L126 36 Q102 79 148 43 C169 22 189 -24 161 6 Q147 22 134 82 L124 92 Q133 56 170 36 M137 30 L178 25 M188 31 C184 17 153 38 161 58 Q179 74 190 31 C189 43 206 30 213 23 L195 57 Q219 26 229 31 Q226 35 221 46 Q211 69 240 40 C262 13 258 36 248 49 Q241 66 269 43 M290 33 C284 21 255 47 264 57 Q269 64 294 30 Q271 69 306 50 M132 13 L136 9 M261 14 L265 9',
        ),
      )
      c.restore()
      c.font = 'bold 52px sans-serif'
      c.fillStyle = '#192a52'
      c.fillText('JUN', 105, 63)
      c.fillStyle = '#dc6555'
      c.fillRect(862, 34, 123, 66)
      c.fillStyle = '#252532'
      c.fillText('01', 923, 69)
    } else {
      c.font = 'bold 69px sans-serif'
      c.fillStyle = '#fffbdd'
      c.fillText('19    MICHIGAN    70', 512, 68, 898)
      c.font = 'bold 45px sans-serif'
      c.fillText('GREAT LAKE STATE', 512, 456, 673)
    }
    const characters = movie ? '2JRI424' : 'RT·426'
    const stride = movie ? 130 : 147
    c.font = 'bold 346px Arial,sans-serif'
    for (let i = 0; i < characters.length; i++) {
      const x = 512 + (i - (characters.length - 1) / 2) * stride
      const y = movie ? 292 : 272
      c.shadowColor = movie ? '#bdbcba' : '#b95900'
      c.shadowOffsetY = 5
      c.fillStyle = movie ? '#132d60' : '#fff9dd'
      c.fillText(characters[i], x, y, stride * 0.89)
      c.shadowOffsetY = 0
    }
    c.fillStyle = '#232325'
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        c.beginPath()
        c.roundRect(512 + 294 * i - 31, 256 + 207 * j - 12, 62, 24, 11)
        c.fill()
      }
  })
  return m
}
function license(g: T.Group, f: Finish, metal: T.Material) {
  const root = new T.Group()
  root.userData.dynamic = true
  root.name = 'Rear license plate'
  g.add(root)
  const tags = [false, true].map((movie) => {
    const m = tag(movie)
    return patch(root, m.name, m, 2, 2, (u, v) =>
      V(2.728, 0.328 + 0.1524 * (v - 0.5), 0.3048 * (0.5 - u)),
    )
  })
  roundBox(g, metal, 'Registration frame', V(2.721, 0.328, 0), 0.012, 0.161, 0.316, 0.004)
  roundBox(g, f.seal, 'License mount', V(2.688, 0.329, 0), 0.058, 0.138, 0.29, 0.008)
  for (const s of [-1, 1])
    for (const j of [-1, 1]) {
      const p = V(2.728, 0.328 + 0.0615 * j, 0.087 * s)
      oval(g, 'Plate bolt', f.chrome, p, 0.004, 0.005, 0.005, 16)
      roundBox(g, f.dark, 'Bolt slot', p.clone().add(V(0.004, 0, 0)), 0.001, 0.001, 0.006, 0.0004)
    }
  return (movie: boolean) => {
    tags[0].visible = !movie
    tags[1].visible = movie
  }
}
function reversing(g: T.Group, f: Finish, chrome: T.Material) {
  const glass = finish('Reversing lamp prisms', 0xdcd8ce, 0.23, 0.26)
  glass.emissive.setHex(0x24231f)
  const clear = finish('Reverse lens ridges', 0xb6b3ad, 0.16, 0.23)
  for (const s of [-1, 1]) {
    const z = 0.322 * s
    const y = 0.354
    oval(g, 'Reverse light socket', f.seal, V(2.694, y, z), 0.013, 0.05, 0.05, 28)
    oval(g, 'Reverse light', glass, V(2.705, y, z), 0.011, 0.042, 0.042, 36)
    for (const [r, depth, dx, material] of [
      [0.048, 0.0047, 2.707, chrome],
      [0.0425, 0.0021, 2.71, chrome],
      [0.037, 0.0014, 2.711, clear],
      [0.028, 0.0014, 2.714, clear],
      [0.02, 0.0012, 2.715, clear],
      [0.012, 0.001, 2.716, clear],
      [0.006, 0.001, 2.716, clear],
    ] as const) {
      add(g, 'Lens rib', new T.TorusGeometry(r, depth, 7, 38), material, dx, y, z).rotation.y =
        PI / 2
    }
    for (const sign of [-1, 1])
      oval(g, 'Lamp screw', f.dark, V(2.711, y + 0.048 * sign, z), 0.0017, 0.002, 0.002, 10)
  }
}
function crest(g: T.Group, f: Finish, chrome: T.Material) {
  const m = finish('Charger • red R/T', 0xffffff, 0.19, 0.264)
  m.alphaTest = 0.45
  m.map = tex(768, 256, (c) => {
    const drawing = new Path2D(
      'M18 205 L98 51 H328 Q372 51 355 94 Q343 118 306 126 Q345 135 316 179 L307 205 H220 L237 168 Q242 149 216 149 H135 L106 205 Z M154 114 H236 Q261 114 269 98 Q278 85 254 85 H169 Z M343 239 L423 18 H478 L398 239 Z M474 51 H755 L732 97 H639 L583 205 H493 L549 97 H452 Z',
    )
    c.lineJoin = 'round'
    c.strokeStyle = '#090909'
    c.lineWidth = 25
    c.stroke(drawing)
    const steel = c.createLinearGradient(0, 40, 0, 224)
    for (const [v, col] of [
      [0, '#f2f1e7'],
      [0.42, '#b6b8bc'],
      [0.53, '#fefde9'],
      [0.55, '#72757b'],
      [1, '#f3f4f9'],
    ] as const)
      steel.addColorStop(v, col)
    c.strokeStyle = steel
    c.lineWidth = 15
    c.stroke(drawing)
    c.fillStyle = '#e71716'
    c.fill(drawing, 'evenodd')
  })
  patch(g, 'Charger R/T emblem', m, 22, 5, (u, v) =>
    panel(0.218 * (0.5 - u), 0.767 + 0.076 * (v - 0.5), 0.012),
  )
  const lock = panel(0, 0.685, 0.003)
  oval(g, 'Lock ring', f.seal, lock, 0.007, 0.021, 0.021, 32)
  oval(g, 'Trunk lock', chrome, lock.clone().add(V(0.005, 0, 0)), 0.01, 0.017, 0.017, 32)
  roundBox(g, f.dark, 'Keyway', lock.clone().add(V(0.015, 0, 0)), 0.002, 0.016, 0.0028, 0.0008)
}
function dualExhaust(g: T.Group, f: Finish) {
  const steel = finish('Charger • exhaust tubing', 0x474546, 0.72, 0.36)
  const chrome = finish('Charger • rectangular exhaust tips', 0xc7c7c0, 0.889, 0.164)
  const bore = finish('Charger • exhaust bore', 0x050303, 0.003, 1)
  const tank = finish('Fuel tank', 0x282c2e, 0.61, 0.361)
  roundBox(g, tank, 'Fuel tank shell', V(2.199, 0.317, 0), 0.719, 0.143, 0.792, 0.046)
  for (const s of [-1, 1]) {
    roundBox(g, steel, 'Tank strap', V(2.198, 0.315, 0.273 * s), 0.723, 0.152, 0.022, 0.009)
    roundBox(g, f.dark, 'Frame rail', V(2.093, 0.345, 0.49 * s), 0.841, 0.084, 0.078, 0.013)
    const z = 0.676 * s
    trace(
      g,
      'Over axle exhaust',
      steel,
      0.034,
      [
        V(1.143, 0.194, 0.326 * s),
        V(1.364, 0.351, 0.386 * s),
        V(1.483, 0.361, 0.424 * s),
        V(1.737, 0.287, 0.478 * s),
        V(1.939, 0.254, 0.557 * s),
        V(2.074, 0.263, z),
      ],
      16,
      false,
      54,
    )
    roundBox(g, steel, 'Resonator', V(2.202, 0.271, z), 0.381, 0.113, 0.17, 0.052)
    for (const x of [2.043, 2.364])
      roundBox(g, chrome, 'Exhaust strap', V(x, 0.271, z), 0.012, 0.1135, 0.171, 0.005)
    trace(
      g,
      'Outlet pipe',
      steel,
      0.037,
      [V(2.371, 0.271, z), V(2.449, 0.278, z), V(2.539, 0.279, z)],
      18,
    )
    // Morph circular tubing into a chamfered rectangular, slash-cut opening.
    const end = (t: number, u: number, wall: number) => {
      const smoothCorner = (a: number) => Math.sign(a) * Math.pow(Math.abs(a), 0.37)
      const c = Math.sin(t * 2 * PI),
        d = Math.cos(t * 2 * PI)
      const blend = smooth(0, 0.658, u)
      const y = mix(0.036 * c, (0.043 - wall) * smoothCorner(c), blend)
      const offset = mix(0.036 * d, (0.073 - wall) * smoothCorner(d), blend)
      return V(2.449 + 0.299 * u + 0.325 * y * blend, 0.278 + y, z + offset)
    }
    patch(g, 'Square tailpipe', chrome, 80, 26, (t, u) => end(t, u, 0))
    patch(g, 'Exhaust throat', bore, 80, 14, (t, u) => end(t, 0.528 + 0.472 * u, 0.0038), true)
    patch(g, 'Deep exhaust cavity', bore, 80, 2, (t, u) =>
      end(t, 0.53, 0.0038).lerp(V(2.592, 0.278, z), u),
    )
    patch(g, 'Rolled outlet rim', chrome, 80, 4, (t, u) => end(t, 1, 0.0038 * u))
    sweep(g, 'Folded chrome lip', chrome, 0.0022, (t) => end(t, 1, 0.00185), 100)
  }
}
export function createTail(body: T.Group, f: Finish) {
  const chrome = finish('Charger • chrome bumper', 0xd1d1cc, 0.879, 0.178)
  chrome.emissive.setHex(0x242424)
  const trim = finish('Charger • lens bezels', 0xcbcdd0, 0.807, 0.197)
  sheetMetal(body, f, chrome)
  insert(body, trim)
  const lights = tailLamps(body, trim)
  const selectTag = license(body, f, chrome)
  reversing(body, f, chrome)
  crest(body, f, chrome)
  dualExhaust(body, f)
  function setMovie(movie: boolean) {
    selectTag(movie)
    trim.color.setHex(movie ? 0x222429 : 0xcbcdd0)
    trim.roughness = movie ? 0.265 : 0.197
    trim.metalness = movie ? 0.6 : 0.807
    trim.emissive.setHex(movie ? 0x030303 : 0x252525)
  }
  setMovie(false)
  lights(false, false)
  return { lights, setMovie }
}
