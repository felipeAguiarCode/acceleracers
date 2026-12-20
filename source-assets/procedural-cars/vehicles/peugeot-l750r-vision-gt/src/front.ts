import * as T from 'three'
import {
  V,
  mat,
  spline,
  mix,
  smooth,
  sweep,
  patch,
  haloTexture,
  type Finish,
  type XYZ,
} from './geometry'
import { group, facets, label } from './surfaces'
import { noseEdge, side, NOSE } from './profile'
import type { Style } from './car'

function badges() {
  const lion = label('Peugeot • lion', 512, 512, (c) => {
    c.scale(5, 5)
    const silver = c.createLinearGradient(0, 0, 56, 86)
    silver.addColorStop(0, '#74859e')
    silver.addColorStop(0.28, '#fff')
    silver.addColorStop(0.54, '#b8c5d6')
    silver.addColorStop(0.85, '#f9fdff')
    silver.addColorStop(1, '#b2b7c2')
    const p = new Path2D(
      'M30 10 L51 5 Q68 4 78 18 L71 24 L75 37 L63 46 Q70 52 81 57 Q89 53 85 44 L78 29 Q75 19 83 13 Q93 8 96 23 L99 30 L93 27 Q89 25 89 19 Q80 15 82 28 L90 44 Q96 60 80 65 L94 88 L91 96 H66 L70 89 L77 87 L56 72 Q42 80 38 96 H10 L13 88 L22 86 L38 62 L31 54 L7 52 L2 49 L8 43 H33 L15 34 L6 32 L3 26 L10 22 L23 24 L45 34 L45 30 L33 28 L34 25 L42 24 L42 20 L32 21 Z M37 13 L46 12 L41 16 Z',
    )
    c.fillStyle = silver
    c.fill(p, 'evenodd')
    c.strokeStyle = '#eef5ff'
    c.lineWidth = 1.4
    c.stroke(p)
    c.strokeStyle = '#778294'
    c.lineWidth = 1.7
    c.stroke(
      new Path2D(
        'M9 26 L46 42 L73 66 L88 91 H72 M39 11 L51 9 L66 14 L70 34 L59 43 M17 91 L30 89 L47 63 L36 49 H11',
      ),
    )
  })
  const text = label('Peugeot • wordmark', 1024, 128, (c) => {
    c.font = '600 118px Arial'
    c.fillStyle = '#fff'
    c.textAlign = 'center'
    c.translate(512, 0)
    c.scale(1.35, 1)
    ;[...'PEUGEOT'].forEach((x, i) => c.fillText(x, (i - 3) * 105, 107))
  })
  const gt = label('Peugeot • Vision GT', 512, 256, (c) => {
    c.fillStyle = '#606879'
    c.fill(
      new Path2D(
        'M66 171 C-28 159 45 23 296 23 L245 75 C83 77 39 143 66 171 M91 166 L158 99 H228 L160 166 M173 166 L264 76 H319 L372 23 H467 L413 77 H343 L253 166 Z',
      ),
    )
    c.font = '900 42px Arial'
    c.fillText('GRAN TURISMO', 57, 219, 340)
  })
  const mesh = label('Peugeot • grille', 1024, 256, (c) => {
    c.fillStyle = '#040408'
    c.fillRect(0, 0, 1024, 256)
    for (let j = 0; j < 23; j++)
      for (let i = -1; i < 80; i++) {
        const x = 14 * i + 7 * (j % 2),
          y = 12 * j
        c.beginPath()
        for (let k = 0; k <= 6; k++)
          c.lineTo(x + 7 * Math.sin((k * Math.PI) / 3), y + 7 * Math.cos((k * Math.PI) / 3))
        c.strokeStyle = '#393d45'
        c.lineWidth = 1.5
        c.stroke()
      }
  })
  const lens = mat(0xeef6ff, 0.19, 0.14),
    strip = mat(0xeaf5ff, 0.14, 0.17)
  lens.name = 'Peugeot • LED'
  strip.name = 'Peugeot • DRL'
  lens.emissive.setHex(0xe0eeff)
  strip.emissive.setHex(0xedf7ff)
  const bloom = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    color: 0xeff7ff,
    blending: T.AdditiveBlending,
  })
  return { lion, text, gt, mesh, lens, strip, bloom }
}
type Trim = ReturnType<typeof badges>

// The splitter rises into a centre bridge, with two shallow side ramps.
const bridge = [
  [0, -2.251, 0.158],
  [0.332, -2.244, 0.155],
  [0.535, -2.273, 0.136],
  [0.606, -2.25, 0.134],
  [0.802, -2.038, 0.19],
  [0.931, -2.099, 0.252],
  [1.11, -2.331, 0.093],
]
function lip(z: number, s: number, t: number) {
  const p = V(-2.406 + 0.073 * (z / 1.11) ** 3, 0.085, s * z).lerp(
    V(spline(bridge, z), spline(bridge, z, 2), s * z),
    t,
  )
  p.y += 0.006 * Math.sin(t * Math.PI)
  return p
}
function deck(root: T.Group, f: Finish, m: Trim, s: number) {
  patch(root, 'Carbone • lame', f.carbon, 64, 8, (u, v) => lip(u * 1.11, s, v), s < 0)
  patch(
    root,
    'Carbone • bord',
    f.carbon,
    64,
    1,
    (u, v) => lip(u * 1.11, s, 0).add(V(0.002 * (1 - v), -0.019 * (1 - v), 0)),
    s < 0,
  )
  patch(
    root,
    'Carbone • carénage',
    f.carbon,
    32,
    1,
    (u, v) =>
      lip(u * 1.11, s, 0)
        .lerp(V(-1.86, 0.087, s * u * 1.11), v)
        .add(V(0.002, -0.019, 0)),
    s > 0,
  )
  const base = (t: number) => lip(0.802 * t, s, 1)
  patch(
    root,
    'Bouche • rampe',
    f.orange,
    44,
    10,
    (u, v) => base(u).lerp(V(-1.865, 0.156 + 0.05 * (1 - smooth(0.35, 0.68, u)), 0.802 * s * u), v),
    s < 0,
  )
  const ledge = [0, 0.331, 0.523, 0.802, 0.931, 1.11]
  for (let i = 1; i < ledge.length; i++)
    patch(
      root,
      'Lame • return',
      f.carbon,
      12,
      1,
      (u, v) => {
        const z = mix(ledge[i - 1], ledge[i], u)
        return lip(z, s, 1).lerp(V(-1.86, 0.086, s * z), v)
      },
      s < 0,
    )
  if (s < 0)
    patch(root, 'GT • splitter', m.gt, 32, 8, (u, v) =>
      lip(0.968 - 0.29 * u, s, 0.13 + 0.56 * v).add(V(-0.001, 0.002, 0)),
    )
}
function grille(u: number, v: number) {
  const a = u * 2 - 1
  return V(-2.106 - 0.016 * (1 - a * a), 0.196, 0.251 * a).lerp(
    noseEdge(Math.abs(a) * 0.345, Math.sign(a)),
    v,
  )
}
function fascia(root: T.Group, f: Finish, m: Trim) {
  patch(root, 'Peugeot • grille', m.mesh, 42, 4, grille)
  patch(root, 'Lion chromé', m.lion, 12, 5, (u, v) =>
    grille(0.396 + 0.208 * u, 0.114 + 0.734 * v).add(V(-0.006, 0, 0)),
  )
  patch(root, 'Peugeot • lettering', m.text, 36, 7, (u, v) =>
    lip(Math.abs(u - 0.5) * 0.301, Math.sign(u - 0.5), 0.236 + 0.355 * v).add(V(-0.001, 0.002, 0)),
  )
  patch(
    root,
    'Grille • traverse',
    f.carbon,
    24,
    3,
    (u, v) => grille(u, 0.88).lerp(V(-1.859, 0.256, (u - 0.5) * 0.964), v),
    true,
  )
  patch(root, 'Grille • assise', f.orange, 44, 3, (u, v) =>
    lip(Math.abs(u - 0.5) * 0.69, Math.sign(u - 0.5), 1).lerp(grille(u, 0), v),
  )
}
function lamps(root: T.Group, f: Finish, m: Trim, s: number) {
  // V-shaped continuous light guide from nose to outboard shoulder.
  const lower = (t: number) => grille(s < 0 ? 0 : 1, t)
  const upper = (t: number) => noseEdge(0.345 + 0.58 * t, s)
  const foot = (u: number) => lower(0).lerp(V(-2.012, 0.455, s * 0.795), u)
  const brow = (u: number) => upper((0.425 / 0.58) * u)
  const glass = (u: number, v: number) =>
    foot(u)
      .lerp(brow(u), v)
      .add(V(-0.004 * Math.sin(Math.PI * v) * Math.sin(Math.PI * u), 0, 0))
  patch(root, 'Optique • réflecteur', f.carbon, 30, 9, glass, s < 0)
  patch(
    root,
    'Optique • paupière',
    f.seal,
    32,
    4,
    (u, v) => glass(u, 0.737 + 0.263 * v).add(V(-0.001, 0, 0)),
    s < 0,
  )
  const beam = (t: number) => upper(t).add(V(-0.004, -0.004, 0))
  sweep(root, 'Rail • chrome', f.chrome, 0.006, beam, 38)
  patch(
    root,
    'Signature • arc',
    m.strip,
    36,
    2,
    (u, v) => {
      const q = beam(u).add(V(-0.006, 0, 0))
      q.y += (v - 0.5) * 0.0095 * (1 - 0.96 * u * u)
      return q
    },
    s < 0,
  )
  patch(
    root,
    'Signature • croc',
    m.lens,
    12,
    2,
    (u, v) => {
      const q = lower(0.152 + 0.848 * u).add(V(-0.008, -0.004, 0))
      q.z += s * v * u * 0.024
      return q
    },
    s < 0,
  )
  for (let i = 0; i < 3; i++) {
    patch(
      root,
      'Diode',
      m.strip,
      8,
      1,
      (u, v) =>
        lower(0.28 + i * 0.194 + u * 0.146 + 0.024 * v).add(
          V(-0.01, 0, s * (u * 0.041 + i * 0.009)),
        ),
      s < 0,
    )
  }
  for (const t of [0.09, 0.31, 0.51]) {
    const glint = new T.Sprite(m.bloom)
    glint.position.copy(beam(t)).x -= 0.015
    glint.scale.setScalar(t === 0.09 ? 0.224 : 0.102)
    root.add(glint)
  }
  patch(
    root,
    'Bouche • tunnel',
    f.orange,
    30,
    6,
    (u, v) => foot(u).lerp(V(-1.868, 0.218 + 0.17 * u, s * (0.48 + 0.32 * u)), v),
    s > 0,
  )
  patch(
    root,
    'Bouche • fond',
    f.seal,
    10,
    1,
    (u, v) => V(-1.868, mix(0.092, 0.223 + 0.17 * u, v), s * (0.477 + 0.328 * u)),
    s < 0,
  )
  patch(
    root,
    'Bouche • radiateur',
    m.mesh,
    12,
    2,
    (u, v) => V(-1.869, mix(0.137, 0.218 + 0.17 * u, v), s * (0.48 + 0.32 * u)),
    s < 0,
  )
  patch(
    root,
    'Support • radiateur',
    f.carbon,
    12,
    1,
    (u, v) => V(-1.867, mix(0.08, 0.255, v), s * 0.482 * u),
    s < 0,
  )
  patch(root, 'Bouche • flanc', f.orange, 10, 2, (u, v) =>
    grille(s < 0 ? 0 : 1, 0)
      .lerp(V(-1.868, 0.218, 0.48 * s), u)
      .add(V(0, -0.076 * v, 0)),
  )
}
function fence(root: T.Group, f: Finish, m: Trim, s: number) {
  const { panel, quad, beam } = facets(root, s)
  const a: XYZ = [-2.012, 0.455, 0.795],
    b: XYZ = lip(0.802, 1, 1).toArray(),
    c: XYZ = lip(0.931, 1, 1).toArray(),
    d: XYZ = lip(1.11, 1, 1).toArray()
  const e: XYZ = [-1.916, 0.323, 1.073],
    h: XYZ = [-1.865, 0.081, 1.092],
    tip: XYZ = [-2.166, 0.298, 1.09]
  const q: XYZ = noseEdge(1, 1).toArray()
  patch(
    root,
    'Bouche • joue',
    f.carbon,
    22,
    3,
    (u, v) =>
      noseEdge(0.77 + 0.23 * u, s).lerp(
        V(...a)
          .lerp(V(c[0], c[1], c[2]), u)
          .multiply(V(1, 1, s)),
        v,
      ),
    s > 0,
  )
  patch(
    root,
    'Bouche • chanfrein',
    f.carbon,
    12,
    2,
    (u, v) =>
      lip(mix(0.802, 0.931, u), s, 1).lerp(
        V(...a)
          .lerp(V(...c), u)
          .multiply(V(1, 1, s)),
        v,
      ),
    s < 0,
  )
  panel(f.carbon, [q, e, tip, c])
  patch(root, 'Dérive • dessus', f.carbon, 9, 1, (u, v) =>
    side(NOSE, u, s).lerp(
      V(...q)
        .lerp(V(...e), u)
        .multiply(V(1, 1, s)),
      v,
    ),
  )
  panel(f.carbon, [side(NOSE, 1, 1).toArray(), e, h, [-1.878, 0.078, 0.92]])
  panel(f.seal, [h, [-1.865, 0.068, 1.11], [-2.33, 0.066, 1.11], d])
  patch(
    root,
    'Bouche • bout',
    f.carbon,
    12,
    2,
    (u, v) =>
      lip(mix(0.931, 1.11, u), s, 1).lerp(
        V(...c)
          .lerp(V(...tip), u)
          .multiply(V(1, 1, s)),
        v,
      ),
    s < 0,
  )
  quad(f.seal, a, b, [-1.862, 0.12, 0.802], [-1.862, 0.454, 0.802])
  const vane = (u: number, v: number) =>
    V(...d)
      .lerp(V(...h), u)
      .lerp(V(...tip).lerp(V(...e), u), v)
      .multiply(V(1, 1, s))
  patch(root, 'Dérive • GT', f.paint, 8, 6, vane, s < 0)
  beam(f.paint, e, tip, 0.003)
  beam(f.paint, tip, d, 0.0025)
  beam(f.carbon, h, d, 0.008)
  patch(
    root,
    'Insigne • GT',
    m.gt,
    6,
    4,
    (u, v) => {
      const t = s > 0 ? u : 1 - u
      const frac = 0.091 + 0.682 * v
      const start = mix(d[0], tip[0], frac),
        end = mix(h[0], e[0], frac)
      return vane((mix(-2.179, -1.94, t) - start) / (end - start), frac).add(V(0, 0, s * 0.002))
    },
    s < 0,
  )
}
function options(plain: T.Group, heritage: T.Group, krypto: T.Group, f: Finish, s: number) {
  const ledge = (u: number) => lip(0.545 + u * 0.042, s, 1).add(V(-0.001, 0.002, 0))
  sweep(plain, 'Fixation de lame', f.chrome, 0.004, ledge, 4)
  for (const i of [0, 1]) {
    const y = 0.155 + i * 0.079
    const { quad, beam } = facets(heritage, s)
    const a: XYZ = [-2.345 + 0.061 * i, y, 0.867],
      b: XYZ = [-2.315 + 0.068 * i, y + 0.009, 1.072]
    quad(f.accent, a, b, [-2.131, y + 0.032, 1.058], [-2.116, y + 0.036, 0.861], -0.004)
    beam(f.orange, a, b, 0.004)
    beam(
      f.chrome,
      [-2.246 + 0.052 * i, 0.14 + i * 0.042, 0.968],
      [-2.246 + 0.052 * i, y + 0.019, 0.968],
      0.003,
    )
    const wing = facets(krypto, s)
    const inner: XYZ = [-2.25 + 0.09 * i, 0.166 + 0.089 * i, 1.072],
      outer: XYZ = [-2.225 + 0.125 * i, 0.152 + 0.082 * i, 1.133],
      up: XYZ = [-1.918, 0.223 + 0.1 * i, 1.129]
    wing.quad(f.carbon, inner, outer, up, [-1.939, 0.23 + 0.1 * i, 1.061], -0.008)
    wing.beam(f.orange, outer, up, 0.004)
  }
}
export function createFront(body: T.Group, f: Finish) {
  const root = group(body, 'Peugeot • nose')
  const plain = group(root, 'Performance • splitter', true)
  const heritage = group(root, 'Heritage • blade', true)
  const krypto = group(root, 'Krypto • canards', true)
  const m = badges()
  for (const s of [-1, 1]) {
    deck(root, f, m, s)
    lamps(root, f, m, s)
    fence(root, f, m, s)
    options(plain, heritage, krypto, f, s)
  }
  fascia(root, f, m)
  function setStyle(style: Style) {
    plain.visible = style === 'plain'
    heritage.visible = style === 'heritage'
    krypto.visible = style === 'krypto'
  }
  function lights(low: boolean, _brake = false, high = false, park = false) {
    m.lens.emissiveIntensity = high ? 10 : low ? 5 : park ? 1.3 : 0.51
    m.strip.emissiveIntensity = high ? 7 : low ? 3.5 : park ? 1.6 : 0.54
    m.bloom.opacity = high ? 1 : low ? 0.8 : park ? 0.23 : 0.07
  }
  setStyle('plain')
  lights(false)
  return { setStyle, lights }
}
