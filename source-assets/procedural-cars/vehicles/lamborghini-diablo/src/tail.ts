import { base, skin } from './shape'
import * as T from 'three'
import {
  V,
  add,
  mat,
  patch,
  sweep,
  tex,
  oval,
  mix,
  smooth,
  clamp,
  PI,
  haloTexture,
  type Finish,
} from './geometry'

// Sweep the body sections around the rear axle. Past the rear lamps the
// cross-section turns onto the side panel, ending at the engine cover joint.
const JOIN = 1.944,
  OUT = 1.108
const curve = (a: number, b: number, c: number) => clamp((a - b) / (c - b))
const width = (h: number) =>
  h > 0.681
    ? mix(0.969, 0.967, curve(h, 0.681, 0.755))
    : h > 0.412
      ? mix(0.984, 0.969, curve(h, 0.412, 0.681))
      : h > 0.243
        ? mix(0.951, 0.984, curve(h, 0.243, 0.412))
        : mix(0.929, 0.951, curve(h, 0.18, 0.243))
const point = (s: number, a: number, y: number, x: number, d = 0) => {
  const p = curve(a, 0.777, OUT),
    q = curve(a, 0.818, OUT)
  // Preserve the broad, nearly flat transom. The last 20 cm turn around
  // the corner and share the actual section of the rear fender.
  const back = x - 0.027 * a * a - 0.026 * p
  const t = 1.48 * smooth(0.66, OUT, a)
  const z = a < 0.777 ? a : mix(0.777, width(y), p + 0.715 * p * p * (1 - p))
  return V(
    mix(back, JOIN, q * q * (1.64 - 0.64 * q)) + Math.cos(t) * d,
    y,
    s * (z + Math.sin(t) * d),
  )
}
const lipY = (a: number) =>
  0.861 -
  0.009 * curve(a, 0.3, 0.815) -
  0.023 * curve(a, 0.815, 0.963) -
  0.074 * curve(a, 0.963, OUT)
const lipX = (a: number) => 2.121 - 0.008 * curve(a, 0.765, 0.98)
const browY = (a: number) => lipY(a) - 0.027
const shroudX = (y: number) => 2.066 + 0.11 * (y - 0.732)
const sample = (s: number, a: number, t: number) => {
  const end = point(s, a, lipY(a), lipX(a))
  let z, y
  if (a < 0.59) {
    z = a
    y = 0.837
  } else if (a < 0.813) {
    z = mix(0.59, 0.834, curve(a, 0.59, 0.813))
    y = mix(0.837, 0.858, curve(a, 0.59, 0.813))
  } else if (a < 0.959) {
    z = mix(0.834, 0.932, curve(a, 0.813, 0.959))
    y = mix(0.858, 0.813, curve(a, 0.813, 0.959))
  } else {
    z = mix(0.932, 0.967, curve(a, 0.959, OUT))
    y = mix(0.813, 0.755, curve(a, 0.959, OUT))
  }
  const p = V(JOIN, y, s * z).lerp(end, t)
  p.y -= 0.0038 * (1 - smooth(0.703, OUT, a)) * Math.sin(t * PI)
  return p
}
function deck(g: T.Group, f: Finish, s: number) {
  for (const [a, b, n] of [
    [0, 0.375, 32],
    [0.375, 0.59, 22],
    [0.59, 0.653, 10],
    [0.653, 0.813, 16],
    [0.813, 0.959, 16],
    [0.959, OUT, 21],
  ])
    patch(g, 'Rear deck', f.paint, n, 12, (u, v) => sample(s, mix(a, b, u), v), s < 0)
  const outer = (a: number, t: number) =>
    point(s, a, mix(browY(a), lipY(a), t), lipX(a) + 0.003 * Math.sin(t * PI))
  patch(g, 'Wing lip', f.paint, 132, 4, (u, v) => outer(OUT * u, v), s > 0)
  sweep(g, 'Deck joint', f.seal, 0.0026, (t) => sample(s, 0.59 * t, 0.003), 42)
  sweep(g, 'Buttress joint', f.seal, 0.002, (t) => sample(s, 0.59, t), 23)
}
function meshFinish() {
  const mesh = mat(0xc3c6d4, 0.13, 0.62)
  mesh.name = 'Rear honeycomb'
  mesh.map = tex(1024, 384, (c) => {
    c.fillStyle = '#010205'
    c.fillRect(0, 0, 1024, 384)
    const r = 16
    for (let i = -1; i < 48; i++)
      for (let j = -1; j < 17; j++) {
        const x = i * 1.584 * r,
          y = (j + 0.5 * (i % 2)) * 1.79 * r
        const grad = c.createLinearGradient(0, y - r, 0, y + r)
        grad.addColorStop(0, '#565962')
        grad.addColorStop(0.25, '#242931')
        grad.addColorStop(0.64, '#13161a')
        grad.addColorStop(1, '#25272c')
        c.strokeStyle = grad
        c.lineWidth = 4.1
        c.lineJoin = 'round'
        c.beginPath()
        for (let k = 0; k <= 6; k++)
          c.lineTo(x + Math.cos((k * PI) / 3) * r, y + Math.sin((k * PI) / 3) * r)
        c.closePath()
        c.stroke()
      }
  })
  return mesh
}
function badge(g: T.Group) {
  const sign = mat(0xffffff, 0.24, 0.25)
  sign.name = 'Lamborghini rear script'
  sign.alphaTest = 0.3
  sign.map = tex(1152, 192, (c) => {
    c.clearRect(0, 0, 1152, 192)
    c.fillStyle = '#eeeeea'
    c.strokeStyle = '#fafafe'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    // Hand traced connected script at a fixed aspect ratio, independent of host fonts.
    c.setTransform(5, 0, -2.12, 4.98, 55, 23)
    c.lineWidth = 2.88
    c.beginPath()
    const glyphs: { [key: string]: [number, string] } = {
      L: [28, 'M8 18 C-8 23 1 30 9 23 C14 17 16 3 25 2 C34 1 27 15 16 16 M2 25 C10 20 15 34 27 17'],
      a: [14, 'M12 15 C13 9 1 12 1 20 C1 26 6 24 12 14 Q5 32 16 18'],
      m: [24, 'M-1 20 L5 12 L2 23 Q10 8 12 13 L10 23 C16 11 21 9 19 16 C15 26 20 25 26 17'],
      b: [14, 'M-1 21 C4 14 14 2 10 2 C7 1 -2 23 4 23 C12 24 16 11 11 12 C8 12 10 21 16 16'],
      o: [14, 'M10 12 C5 10 -3 23 4 23 C10 24 16 11 10 12 C7 13 9 20 16 17'],
      r: [14, 'M-1 20 L5 13 C9 8 3 8 3 12 Q3 15 10 13 C3 26 11 24 15 17'],
      g: [15, 'M12 15 C13 9 1 12 1 20 C1 27 8 22 12 13 C9 22 8 34 1 32 C-4 28 10 24 17 17'],
      h: [17, 'M-1 21 C4 14 14 2 10 2 C7 1 3 15 1 23 Q14 4 12 17 Q8 30 18 17'],
      i: [9, 'M-1 20 L5 12 C0 23 3 27 10 17 M7 8 L7.5 7.5'],
      n: [17, 'M-1 20 L5 12 L1 23 Q14 4 12 17 Q8 30 18 17'],
    }
    for (const letter of 'Lamborghini') {
      const [advance, d] = glyphs[letter]
      c.stroke(new Path2D(d))
      c.translate(advance, 0)
    }
  })
  sign.emissive.setHex(0x323338)
  sign.emissiveMap = sign.map
  const shadow = sign.clone()
  shadow.emissiveIntensity = 0
  shadow.color.setHex(0x151719)
  for (const [d, m] of [
    [0.007, shadow],
    [0.011, sign],
  ] as const) {
    patch(g, 'Rear script', m, 40, 3, (u, v) => {
      const y = 0.701 + 0.067 * v + (d - 0.011)
      return point(u < 0.5 ? 1 : -1, Math.abs(0.5 - u) * 0.39, y, shroudX(y), d)
    })
  }
}
// Datum lines for the tail panel. The full-width black reveal folds under
// the lip and ends at the painted return on each rear quarter.
const panelBase = (a: number) => 0.555 - 0.015 * curve(a, 0.806, OUT)
const panelTop = (a: number) => browY(a) - 0.007
const panel = (s: number, a: number, y: number, d = 0) => point(s, a, y, shroudX(y), d)
const stepX = (a: number) => 2.091 - 0.01 * curve(a, 0.78, OUT)
const bumperStep = (s: number, a: number) => point(s, a, panelBase(a), stepX(a))
const aft = (s: number, a: number) => point(s, a, browY(a), lipX(a))

function fascia(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  const satin = mat(0x101013, 0.34, 0.27)
  satin.name = 'Diablo • Black lamp mask'
  const field = (a: number, t: number, d = 0) => panel(s, a, mix(panelBase(a), panelTop(a), t), d)
  patch(g, 'Upper tail recess', f.seal, 126, 4, (u, v) =>
    field(OUT * u, 1).lerp(aft(s, OUT * u), v),
  )
  patch(g, 'Lower sill', f.paint, 126, 4, (u, v) =>
    field(OUT * u, 0).lerp(bumperStep(s, OUT * u), v),
  )
  const mask = (v: number) => 0.888 + 0.044 * v
  patch(g, 'Light surround', satin, 104, 15, (u, v) => field(mask(v) * u, v), s > 0)
  const corner = (u: number, v: number) => {
    const a = mix(mask(v), OUT, u)
    return field(a, v, 0.047 * (1 - curve(a, 0.956, OUT)) * smooth(0, 0.2, u))
  }
  patch(g, 'Rear quarter return', f.paint, 38, 24, corner, s > 0)
  for (const i of [0, 1]) {
    patch(g, 'Quarter fold', f.paint, 38, 3, (u, v) =>
      corner(u, i).lerp(field(mix(mask(i), OUT, u), i), v),
    )
    sweep(g, 'Panel gasket', f.seal, 0.0031, (u) => field(u * mask(i), i, 0.002))
  }
  sweep(g, 'Tail corner piping', f.seal, 0.0032, (t) => field(mask(t), t, 0.002))
  const vent = (u: number, v: number, d = 0) =>
    field((0.386 + 0.018 * v) * u, 0.029 + 0.941 * v, 0.002 + d)
  patch(g, 'Cooling grille', mesh, 28, 8, (u, v) => vent(u, v), s > 0)
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.47) / 12
    patch(g, 'Vent louver', satin, 20, 2, (u, v) => vent(u, t + 0.02 * v, 0.003 * (1 - v)), s > 0)
  }
  sweep(g, 'Grille edge', f.seal, 0.005, (t) => vent(1, t, 0.004))
  for (const a of [0.04, 0.365, 0.442, 0.636, 0.838])
    for (const v of [0.07, 0.93])
      oval(g, 'Torx', satin, field(a, v, 0.006), 0.0025, 0.0039, 0.0039, 8)
}

function lettering(g: T.Group) {
  const sign = mat(0xf6f1de, 0.43, 0.23)
  sign.name = 'Diablo • Polished badge'
  sign.alphaTest = 0.39
  sign.map = tex(784, 192, (c) => {
    c.clearRect(0, 0, 784, 192)
    c.strokeStyle = '#ffffff'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.lineWidth = 12
    c.setTransform(1.08, 0, -0.49, 1.1, 104, 5)
    const pen = new Path2D(
      'M15 32 Q60 8 117 19 C185 28 163 108 93 119 L12 119 M26 115 L65 47 M174 116 L194 63 M203 38 l5 -7 M218 116 L302 49 L306 115 M249 93 L294 93 M346 116 L381 59 C431 42 469 69 402 84 C470 88 421 120 357 116 M366 86 L406 84 M502 23 L452 115 L510 115 M554 115 C505 110 574 38 622 60 C664 85 593 120 554 115 Z M3 139 L615 133',
    )
    c.stroke(pen)
  })
  patch(g, 'Diablo script', sign, 32, 2, (u, v) => {
    const y = 0.614 + 0.071 * v
    return panel(u < 0.5 ? 1 : -1, Math.abs(u - 0.5) * 0.281, y, 0.011)
  })
}

// Cast Carello units with Fresnel ribs, central bull's eye and thin rubber seals.
function lights(g: T.Group, f: Finish) {
  const red = mat(0xbf0307, 0.12, 0.23),
    amber = mat(0xff6406, 0.18, 0.23),
    garnet = mat(0x8c0206, 0.22, 0.22),
    honey = mat(0xb92c00, 0.23, 0.22),
    chrome = mat(0x747479, 0.82, 0.25)
  red.name = 'Diablo • Brake lenses'
  amber.name = 'Diablo • Amber indicators'
  garnet.name = 'Red lens edge'
  honey.name = 'Amber lens edge'
  red.emissive.setHex(0xff0601)
  garnet.emissive.setHex(0xff0901)
  amber.emissive.setHex(0xff5900)
  amber.emissiveIntensity = 0.163
  const glow = new T.SpriteMaterial({
    color: 0xff0a01,
    map: haloTexture(),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  for (const s of [1, -1])
    for (const outer of [false, true]) {
      const a = outer ? 0.744 : 0.526
      const center = panel(s, a, 0.68)
      const lens = outer ? amber : red
      const edge = outer ? honey : garnet
      const ring = (u: number, r: number, d: number) => {
        const y = Math.cos(u * 2 * PI) * r,
          z = Math.sin(u * 2 * PI) * r
        return center.clone().add(V(d + 0.105 * y - 0.054 * a * z * s, y, z))
      }
      const contours: [number, number, T.Material][] = [
        [0.104, -0.004, f.seal],
        [0.104, 0.007, f.seal],
        [0.101, 0.014, f.dark],
        [0.098, 0.017, chrome],
        [0.096, 0.017, f.seal],
        [0.093, 0.015, edge],
        [0.09, 0.019, lens],
        [0.087, 0.024, edge],
        [0.084, 0.026, lens],
        [0.075, 0.028, lens],
        [0.073, 0.026, edge],
        [0.071, 0.028, lens],
        [0.034, 0.033, edge],
        [0.031, 0.031, lens],
        [0.028, 0.034, lens],
        [0, 0.037, lens],
      ]
      for (let k = 0; k < contours.length - 1; k++) {
        const [r, d, m] = contours[k],
          [r2, d2] = contours[k + 1]
        patch(g, 'Tail lamp', m, 64, 2, (u, v) => ring(u, mix(r, r2, v), mix(d, d2, v)))
      }
      for (let k = 0; k < 7; k++) {
        const radius = 0.035 + 0.005 * k
        sweep(
          g,
          'Prismatic rings',
          k % 3 === 0 ? edge : lens,
          0.00135,
          (t) => ring(t, radius, 0.0335 - 0.00068 * k),
          48,
        )
      }
      for (let k = 0; k < 52; k++) {
        patch(g, 'Lens radial facets', edge, 1, 1, (u, v) =>
          ring((k + 0.18 * u) / 52, 0.075 + 0.009 * v, 0.0284 - 0.002 * v),
        )
      }
      for (const u of [0.25, 0.75]) {
        oval(g, 'Captive screw cup', edge, ring(u, 0.067, 0.03), 0.002, 0.005, 0.005, 10)
        oval(g, 'Captive screw', chrome, ring(u, 0.067, 0.031), 0.002, 0.003, 0.003, 10)
      }
      if (!outer) {
        const bloom = new T.Sprite(glow)
        bloom.name = 'Lamp glow'
        bloom.scale.set(0.436, 0.436, 1)
        bloom.position.copy(ring(0, 0, 0.051))
        g.add(bloom)
      }
    }
  return (brake: boolean, low: boolean) => {
    red.emissiveIntensity = brake ? 3.3 : low ? 0.93 : 0.31
    garnet.emissiveIntensity = brake ? 1.82 : low ? 0.49 : 0.11
    glow.opacity = brake ? 0.55 : low ? 0.27 : 0.08
  }
}

// A separate impact bar follows the hand-formed bumper. Its outer ends
// carry the clear reversing lights and the rear fog lamps.
const deckY = (a: number) => 0.52 - 0.011 * curve(a, 0.61, OUT)
const bottomY = (a: number) => 0.321 + 0.028 * curve(a, 0.551, 0.75) - 0.011 * curve(a, 0.833, OUT)
const contour = (s: number, a: number, h: number, d = 0) => {
  const y = mix(bottomY(a), deckY(a), h)
  const recess = 0.061 * (1 - smooth(0.263, 0.308, a))
  return point(s, a, y, 2.11 + 0.02 * h - recess + 0.004 * Math.sin(h * PI), d)
}
const cutout = (a: number) =>
  0.165 +
  0.117 * curve(a, 0.26, 0.34) -
  0.107 * curve(a, 0.597, 0.683) +
  0.005 * curve(a, 0.817, OUT)
const hem = (s: number, a: number) => point(s, a, cutout(a), 2.027 - 0.023 * curve(a, 0.719, OUT))
const mid = (s: number, a: number) =>
  point(s, a, bottomY(a) - 0.024, 2.074 - 0.011 * curve(a, 0.812, OUT))
function bumper(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  const wall = (u: number, v: number) => contour(s, OUT * u, v)
  patch(g, 'Impact bar', f.paint, 206, 12, wall, s > 0)
  patch(
    g,
    'Upper shoulder',
    f.paint,
    206,
    3,
    (u, v) => wall(u, 1).lerp(bumperStep(s, u * OUT), v),
    s > 0,
  )
  patch(g, 'Bumper fold', f.paint, 206, 3, (u, v) => mid(s, OUT * u).lerp(wall(u, 0), v), s > 0)
  sweep(g, 'Bumper seal', f.seal, 0.0035, (t) => bumperStep(s, t * OUT))
  const lower = (a: number, v: number) => hem(s, a).lerp(mid(s, a), v)
  for (const [a, b] of [
    [0, 0.26],
    [0.26, 0.34],
    [0.34, 0.597],
    [0.597, 0.683],
    [0.683, 0.888],
    [0.888, OUT],
  ]) {
    const skirt = (u: number, v: number) => lower(mix(a, b, u), v)
    patch(g, 'Rear apron', f.paint, 30, 5, skirt, s > 0)
    const inner = (u: number) => V(JOIN, 0.18, ((a + (b - a) * u) / OUT) * 0.929 * s)
    patch(g, 'Rear floor', f.seal, 30, 4, (u, v) => inner(u).lerp(skirt(u, 0), v), s > 0)
    sweep(g, 'Apron return', f.dark, 0.004, (u) => skirt(u, 0), 26)
  }
  const vent = (u: number, v: number, d = 0) => {
    const p = lower(mix(0.685 + 0.025 * (1 - v), 0.9 + 0.014 * v, u), 0.109 + 0.758 * v)
    return p.add(V(d, 0, 0.1 * s * d))
  }
  patch(g, 'Rear cooling mesh', mesh, 26, 5, (u, v) => vent(u, v, 0.002), s > 0)
  for (const i of [0, 1]) {
    sweep(g, 'Rear duct edge', f.dark, 0.004, (u) => vent(u, i, 0.003))
    sweep(g, 'Rear duct edge', f.dark, 0.004, (v) => vent(i, v, 0.003))
  }
  for (let j = 1; j < 4; j++) {
    patch(
      g,
      'Horizontal vane',
      f.dark,
      16,
      3,
      (u, v) => vent(u, j * 0.25 + 0.056 * v, 0.017 - 0.012 * v),
      s > 0,
    )
  }
  const back = (u: number, v: number) => lower(0.22 * u, 0.183 + 0.668 * v).add(V(0.003, 0, 0))
  patch(g, 'Central mesh', mesh, 15, 4, back, s > 0)
  for (const i of [0, 1]) sweep(g, 'Center duct rail', f.dark, 0.004, (t) => back(t, i))
  sweep(g, 'Center duct edge', f.dark, 0.004, (t) => back(1, t))
  const y = panelBase(OUT)
  const x0 = 1.3325 + Math.sqrt(0.369 ** 2 - (y - 0.3295) ** 2)
  sweep(g, 'Bumper seam', f.seal, 0.002, (t) => skin(mix(x0, JOIN, t), y, s, 0.001), 36)
  // The regular side patch starts at the exact lateral section used by point().
  patch(g, 'Quarter hem', f.seal, 24, 4, (u, v) => {
    const p = skin(mix(1.7015, JOIN, u), base(mix(1.7015, JOIN, u)), s)
    return p.lerp(V(p.x, p.y, s * 0.562), v)
  })
  const light = mat(0xb00c09, 0.14, 0.25)
  light.emissive.setHex(0x530505)
  const backing = (u: number, v: number) => skin(1.735 + 0.14 * u, 0.443 + 0.042 * v, s, 0.0019)
  patch(g, 'Marker frame', f.seal, 16, 2, backing, s < 0)
  patch(
    g,
    'Side reflector',
    light,
    16,
    3,
    (u, v) => backing(0.028 + 0.944 * u, 0.085 + 0.83 * v).add(V(0, 0, 0.003 * s)),
    s < 0,
  )
}

function auxiliary(g: T.Group, f: Finish, s: number) {
  const clear = mat(0xdee1df, 0.39, 0.24),
    red = mat(0xc40806, 0.19, 0.18),
    silver = mat(0x7b808a, 0.72, 0.19)
  red.emissive.setHex(0x830706)
  const amber = mat(0x800708, 0.47, 0.26)
  const outline = (u: number, v: number, d = 0) =>
    contour(s, mix(0.56, 0.786, u), 0.308 + 0.448 * v, d)
  patch(g, 'Secondary lights', f.seal, 25, 5, (u, v) => outline(u, v, 0.002), s > 0)
  for (const i of [0, 1]) {
    sweep(g, 'Auxiliary gasket', f.dark, 0.005, (u) => outline(u, i, 0.004))
    sweep(g, 'Auxiliary gasket', f.dark, 0.005, (v) => outline(i, v, 0.004))
  }
  for (const [lo, hi, lens, rib] of [
    [0.012, 0.486, clear, silver],
    [0.509, 0.988, red, amber],
  ] as const) {
    const at = (u: number, v: number, d: number) => outline(mix(lo, hi, u), 0.045 + 0.91 * v, d)
    patch(g, 'Prismatic glass', lens, 17, 5, (u, v) => at(u, v, 0.007), s > 0)
    for (let j = 1; j < 17; j++) {
      patch(g, 'Lens flutes', rib, 1, 3, (u, v) => at((j - 0.17 * u) / 17, v, 0.0076), s > 0)
    }
    sweep(g, 'Glass bevel', rib, 0.0026, (t) => at(t, 0, 0.007))
    sweep(g, 'Glass bevel', lens, 0.0026, (t) => at(t, 1, 0.007))
    for (const x of [0.072, 0.928])
      oval(g, 'Lamp fastener', silver, at(x, 0.5, 0.009), 0.002, 0.003, 0.003, 8)
  }
}
function exhaust(g: T.Group, s: number) {
  const steel = mat(0x939292, 0.88, 0.229),
    polished = mat(0xd2d2d3, 0.84, 0.19),
    soot = mat(0x141316, 0.21, 0.424),
    black = mat(0x030407, 0.14, 0.63)
  polished.name = 'Polished exhaust lips'
  steel.name = 'Twin exhausts'
  const profile: [number, number, T.Material][] = [
    [1.855, 0.043, steel],
    [1.998, 0.043, steel],
    [2.008, 0.051, steel],
    [2.113, 0.051, polished],
    [2.119, 0.049, polished],
    [2.119, 0.045, steel],
    [2.115, 0.043, soot],
    [2.055, 0.042, black],
    [2.053, 0, black],
  ]
  for (const center of [0.413, 0.533]) {
    const ring = (u: number, k: number) => {
      const [x, r] = profile[k],
        y = r * Math.cos(u * 2 * PI)
      return V(
        x + 0.194 * y - (center - 0.413) * 0.063,
        0.218 + y,
        s * (center + r * Math.sin(u * 2 * PI)),
      )
    }
    for (let k = 0; k < profile.length - 1; k++)
      patch(
        g,
        'Exhaust tip',
        profile[k][2],
        44,
        1,
        (u, v) => ring(u, k).lerp(ring(u, k + 1), v),
        s < 0,
      )
    sweep(g, 'Rolled exhaust lip', polished, 0.0023, (t) => ring(t, 4), 52)
  }
}

function plate(g: T.Group, f: Finish) {
  const sheet = mat(0xffffff, 0.13, 0.27)
  sheet.name = 'Diablo • Show plate'
  sheet.map = tex(1280, 310, (c) => {
    c.fillStyle = '#0a0b0d'
    c.fillRect(0, 0, 1280, 310)
    c.strokeStyle = '#8c8f8e'
    c.lineWidth = 9
    c.strokeRect(12, 12, 1256, 286)
    c.fillStyle = '#f3f3ee'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 900 207px Arial, sans-serif'
    c.fillText('D I A B L O', 640, 151, 1030)
    for (const [i, color] of ['#00804f', '#fafafa', '#c31813'].entries()) {
      c.fillStyle = color
      c.fillRect(385 + 170 * i, 254, 170, 11)
    }
  })
  add(g, 'Registration frame', new T.BoxGeometry(0.024, 0.14, 0.528), f.dark, 2.065, 0.422, 0)
  const face = (u: number, v: number) => V(2.078, 0.359 + 0.126 * v, 0.512 * (0.5 - u))
  patch(g, 'Diablo registration', sheet, 3, 2, face)
  for (const v of [0.149, 0.85])
    for (const u of [0.039, 0.961])
      oval(g, 'Plate rivet', f.chrome, face(u, v), 0.0028, 0.0035, 0.0035, 9)
  for (const s of [-1, 1])
    add(g, 'Plate lamp', new T.BoxGeometry(0.028, 0.007, 0.078), f.chrome, 2.079, 0.522, 0.167 * s)
}

export function createTail(body: T.Group, f: Finish) {
  const mesh = meshFinish()
  for (const s of [1, -1]) {
    deck(body, f, s)
    fascia(body, f, s, mesh)
    bumper(body, f, s, mesh)
    auxiliary(body, f, s)
    exhaust(body, s)
  }
  badge(body)
  lettering(body)
  plate(body, f)
  const tailLights = lights(body, f)
  tailLights(false, false)
  return { tailLights }
}
