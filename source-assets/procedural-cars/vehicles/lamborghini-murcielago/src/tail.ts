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
  const back = x - 0.012 * (a / 0.39) ** 2 - 0.034 * p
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
const browY = (a: number) => lipY(a) - 0.022
const lipX = (a: number) => 2.179 - 0.016 * curve(a, 0.765, 0.98)
const shroudX = (y: number) => 2.143 + 0.147 * (y - 0.707)
const roofY = (a: number) =>
  0.668 -
  0.016 * curve(a, 0.238, 0.344) -
  0.022 * curve(a, 0.625, 0.963) -
  0.008 * curve(a, 0.963, OUT)
const roofX = (a: number) => 2.14 - 0.005 * curve(a, 0.554, 0.91)
const splitY = (a: number) =>
  0.464 +
  0.012 * curve(a, 0.266, 0.424) +
  0.012 * curve(a, 0.424, 0.841) -
  0.003 * curve(a, 0.846, OUT)
const rim = (s: number, a: number) => point(s, a, roofY(a), roofX(a))
const sill = (s: number, a: number) => point(s, a, splitY(a), 2.178 + 0.008 * curve(a, 0.354, 0.78))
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
    z = mix(0.946, 0.9757, curve(a, 0.959, OUT))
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
  const corner = (a: number) => point(s, a, browY(a), shroudX(browY(a)) - 0.017)
  patch(g, 'Rear overhang', f.dark, 132, 3, (u, v) => corner(OUT * u).lerp(outer(OUT * u, 0), v))
  const skin = (a: number, t: number) => {
    const y = mix(roofY(a), browY(a), t)
    const x = mix(roofX(a), shroudX(browY(a)), t)
    const cut = curve(a, 0.23, 0.275) * (1 - curve(a, 0.946, 0.975))
    return point(s, a, y, x - cut * 0.018)
  }
  patch(g, 'Upper transom', f.paint, 181, 5, (u, v) => skin(u * OUT, v), s > 0)
  patch(
    g,
    'Lamp bevel',
    f.paint,
    153,
    2,
    (u, v) => rim(s, u * OUT).lerp(skin(u * OUT, 0), v),
    s > 0,
  )
  sweep(g, 'Aerodynamic lip joint', f.seal, 0.0028, (t) => sample(s, mix(0.59, 0.61, t), t), 29)
  sweep(g, 'Wing seal', f.seal, 0.0029, (t) => sample(s, 0.59 * t, 0.003), 26)
  sweep(g, 'Upper lamp gasket', f.seal, 0.0026, (t) => outer(0.934 * t, 0), 41)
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
function grilles(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  const roof = (a: number, t: number) => point(s, a, roofY(a), mix(2.063, roofX(a), t))
  const inside = (v: number) => mix(0.417, 0.336, v)
  const outside = (v: number) => mix(0.868, 0.929, v)
  const face = (u: number, v: number, d: number) => {
    const a = mix(inside(v), outside(v), u)
    return point(s, a, mix(splitY(a), roofY(a), v), mix(2.151, roofX(a), v), d)
  }
  patch(g, 'Rear honeycomb', mesh, 52, 21, (u, v) => face(u, v, -0.06), s > 0)
  for (const n of [0, 1]) {
    patch(g, 'Grille reveal', f.dark, 9, 22, (u, v) => face(n, v, mix(-0.064, 0.003, u)))
    patch(g, 'Grille return', f.dark, 52, 8, (u, v) => face(u, n, mix(-0.064, 0.003, v)))
    sweep(g, 'Grille surround', f.dark, 0.006, (t) => face(t, n, 0.002), 32)
    sweep(g, 'Grille surround', f.dark, 0.006, (t) => face(n, t, 0.002), 12)
  }
  patch(g, 'Upper grille', f.dark, 41, 3, (u, v) => roof(mix(0.336, 0.929, u), v))
  patch(
    g,
    'Outer quarter',
    f.paint,
    32,
    7,
    (u, v) => {
      const a = mix(outside(v), OUT, u)
      return point(
        s,
        a,
        mix(splitY(a), roofY(a), v),
        mix(2.151, roofX(a), v),
        0.006 * Math.sin(u * PI) * Math.sin(v * PI),
      )
    },
    s > 0,
  )
  patch(
    g,
    'Registration well',
    f.paint,
    30,
    8,
    (u, v) => {
      const a = u * inside(v)
      return point(
        s,
        a,
        mix(splitY(a), roofY(a), v),
        mix(2.151, roofX(a), v) -
          0.05 * (1 - curve(a, 0.274, inside(v))) * curve(v, 0, 0.101) * (1 - curve(v, 0.913, 1)),
      )
    },
    s > 0,
  )
  patch(g, 'Sill', f.paint, 99, 4, (u, v) =>
    point(s, u * OUT, splitY(u * OUT), 2.151).lerp(sill(s, u * OUT), v),
  )
}
const valanceY = (a: number) =>
  0.37 -
  0.021 * curve(a, 0.125, 0.197) -
  0.095 * curve(a, 0.198, 0.476) +
  0.044 * curve(a, 0.52, 0.838) -
  0.04 * curve(a, 0.904, OUT)
const valance = (s: number, a: number) =>
  point(s, a, valanceY(a), 2.121 + 0.013 * curve(a, 0.54, 0.92))
const fold = (s: number, a: number) => point(s, a, splitY(a) - 0.038, 2.213)
function apron(g: T.Group, f: Finish, s: number) {
  const crease = (a: number, t: number) => sill(s, a).lerp(fold(s, a), t)
  patch(g, 'Rear bumper ridge', f.paint, 124, 5, (u, v) => crease(u * OUT, v), s > 0)
  const center = (a: number) =>
    point(
      s,
      a,
      mix(valanceY(a), splitY(a) - 0.038, 0.661),
      2.178 - 0.014 * curve(a, 0.423, 0.602) + 0.003 * curve(a, 0.762, OUT),
    )
  for (const [a, b] of [
    [0, 0.34],
    [0.34, 0.559],
    [0.559, 0.802],
    [0.802, 0.929],
    [0.929, OUT],
  ]) {
    patch(
      g,
      'Bumper crease',
      f.paint,
      26,
      4,
      (u, v) => center(mix(a, b, u)).lerp(fold(s, mix(a, b, u)), v),
      s > 0,
    )
    patch(
      g,
      'Lower apron',
      f.paint,
      26,
      4,
      (u, v) => valance(s, mix(a, b, u)).lerp(center(mix(a, b, u)), v),
      s > 0,
    )
  }
  const sensor = mat(0x0b0d10, 0.21, 0.43)
  for (const a of [0.296, 0.753]) {
    const at = crease(a, 0.51)
    const axis = crease(a, 0.505)
      .sub(crease(a, 0.525))
      .cross(crease(a + 0.001, 0.51).sub(crease(a - 0.001, 0.51)))
      .normalize()
      .multiplyScalar(s)
    for (const [m, r, d] of [
      [sensor, 0.0118, 0.0006],
      [f.paint, 0.0102, 0.0014],
    ] as const) {
      const p = at.clone().addScaledVector(axis, d)
      const disc = add(g, 'Parking sensor', new T.CircleGeometry(r, 18), m, p.x, p.y, p.z)
      disc.quaternion.setFromUnitVectors(V(0, 0, 1), axis)
    }
  }
}
// Each pod has a separate beveled reflector, segmented light guide and
// a ribbed clear lower section for the turn indicator and reversing lamp.
function lights(g: T.Group, f: Finish) {
  const red = mat(0xa3090b, 0.27, 0.218),
    ruby = mat(0x51000b, 0.42, 0.16)
  const dark = mat(0x26020b, 0.24, 0.18)
  const led = mat(0xff170b, 0.15, 0.17),
    core = mat(0xff4336, 0.15, 0.18)
  const amber = mat(0xde6507, 0.41, 0.27),
    reverse = mat(0xf0fbff, 0.43, 0.213)
  const silver = mat(0x707c89, 0.61, 0.264),
    stop = mat(0x7d0211, 0.22, 0.18)
  led.name = 'LP 640 • Tail pods'
  core.name = 'LP 640 • LED emitters'
  red.name = 'Ruby reflector'
  stop.name = 'High stop lamp'
  led.emissive.setHex(0xff0301)
  core.emissive.setHex(0xff1d03)
  stop.emissive.setHex(0xff0202)
  red.emissive.setHex(0xd50302)
  const lens = mat(0x6e1826, 0.24, 0.113)
  lens.name = 'Murciélago • Rear lens'
  lens.transparent = true
  lens.opacity = 0.136
  lens.depthWrite = false
  const glow = new T.SpriteMaterial({
    color: 0xff0c02,
    map: haloTexture(),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  for (const s of [-1, 1]) {
    const row = (a: number, v: number, d: number) => {
      const lo = roofY(a) + 0.009,
        hi = browY(a) - 0.012
      const y = mix(lo, hi, v)
      return point(s, a, y, shroudX(y), d)
    }
    const at = (u: number, v: number, d: number) =>
      row(mix(0.27 + 0.072 * (1 - v), 0.947 - 0.005 * (1 - v), u), v, d)
    for (const [edge, m, d] of [
      [0, f.seal, 0.002],
      [0.009, dark, 0.003],
      [0.017, ruby, 0.004],
    ] as const) {
      patch(
        g,
        'Tail light housing',
        m,
        80,
        14,
        (u, v) => at(mix(edge, 1 - edge, u), mix(2 * edge, 1 - 2 * edge, v), d),
        s > 0,
      )
    }
    for (const i of [0, 1]) {
      patch(g, 'Tail edge', f.paint, 6, 16, (u, v) => at(i, v, mix(-0.021, 0.001, u)), s < 0)
      patch(g, 'Tail return', f.dark, 48, 4, (u, v) => at(u, i, mix(-0.024, 0.001, v)), s < 0)
      sweep(g, 'Seal', f.seal, 0.004, (t) => at(t, i, 0.002), 56)
      sweep(g, 'Lens rim', red, 0.0035, (t) => at(t, 0.053 + i * 0.898, 0.0065), 51)
      sweep(g, 'Seal', f.seal, 0.005, (t) => at(i, t, 0.003), 16)
    }
    patch(
      g,
      'Fascia return',
      f.paint,
      64,
      4,
      (u, v) => {
        const a = mix(0.342, 0.942, u)
        return rim(s, a).lerp(at(u, 0, -0.003), v)
      },
      s > 0,
    )
    // A thin convex cover catches the studio strips across the full lamp.
    const cover = (u: number, v: number) =>
      at(u, v, 0.022 + 0.008 * Math.sin(v * PI) * Math.sin(u * PI))
    patch(g, 'Lens face', lens, 52, 12, cover, s > 0)
    for (const k of [0, 1]) {
      patch(g, 'Lens side return', lens, 1, 12, (u, v) => at(k, v, 0.002).lerp(cover(k, v), u))
      patch(g, 'Lens horizontal return', lens, 52, 1, (u, v) =>
        at(u, k, 0.002).lerp(cover(u, k), v),
      )
    }
    // Cut glass lower prisms lie underneath the red pods.
    for (const [a, b, m] of [
      [0.027, 0.292, reverse],
      [0.306, 0.625, silver],
      [0.639, 0.966, amber],
    ] as const) {
      const lower = (u: number, v: number, d: number) => at(mix(a, b, u), mix(0.092, 0.304, v), d)
      patch(g, 'Turn prism', m, 24, 6, (u, v) => lower(u, v, 0.006), s > 0)
      for (let k = 1; k < 24; k++) {
        const x = k / 24
        sweep(g, 'Fresnel grooves', k % 3 ? silver : f.chrome, 0.0016, (t) => lower(x, t, 0.007), 5)
      }
      sweep(g, 'Light pipe', reverse, 0.00165, (t) => lower(t, 0.899, 0.009), 22)
    }
    // Curved hexagonal cups with the inner Y shaped LED carrier.
    for (let i = 0; i < 3; i++) {
      const x = 0.183 + 0.317 * i
      const cup = (u: number, v: number, d: number) => at(x + u * 0.154, 0.63 + 0.277 * v, d)
      const section = [
        [-1, -0.62],
        [-0.76, -1],
        [0.77, -1],
        [1, -0.53],
        [1, 0.53],
        [0.77, 1],
        [-0.76, 1],
        [-1, 0.62],
      ]
      for (let n = 0; n < 8; n++) {
        const a = section[n],
          b = section[(n + 1) % 8]
        const arc = (u: number, v: number, d: number) =>
          cup(mix(a[0], b[0], u) * v, mix(a[1], b[1], u) * v, d)
        patch(g, 'Reflector bowl', n === 1 ? red : dark, 6, 4, (u, v) =>
          arc(u, v * 0.71, 0.005 + 0.002 * v),
        )
        patch(g, 'Reflector bezel', red, 9, 3, (u, v) =>
          arc(u, 0.708 + 0.292 * v, 0.007 + 0.003 * v),
        )
        sweep(g, 'Pod lens', red, 0.0035, (t) => arc(t, 0.987, 0.011), 9)
      }
      const branch = (x1: number, y1: number, x2: number, y2: number, n: number) => {
        const p = (u: number, d: number) => cup(mix(x1, x2, u), mix(y1, y2, u), d)
        sweep(g, 'Ruby strip', red, 0.011, (t) => p(t, 0.01), 12)
        sweep(g, 'Guide rail', led, 0.0062, (t) => p(t, 0.016), 12)
        for (let k = 1; k <= n; k++) {
          const t = k / (n + 1)
          oval(g, 'LED point', core, p(t, 0.022), 0.0026, 0.0032, 0.0034, 8)
        }
      }
      branch(-0.18, 0, 0.89, 0, 11)
      branch(-0.18, 0, -0.63, 0.76, 6)
      branch(-0.18, 0, -0.63, -0.76, 6)
    }
    for (const [m, r, d] of [
      [f.seal, 0.008, 0.002],
      [stop, 0.0049, 0.007],
    ] as const) {
      sweep(
        g,
        'High stop lamp',
        m,
        r,
        (t) => point(s, 0.255 * t, lipY(0.255 * t) - 0.011, lipX(0.255 * t), d),
        24,
      )
    }
    const bloom = new T.Sprite(glow)
    bloom.position.copy(at(0.54, 0.63, 0.043))
    bloom.name = 'Lamp glow'
    bloom.scale.set(0.582, 0.216, 1)
    g.add(bloom)
  }
  return (brake: boolean, low: boolean) => {
    red.emissiveIntensity = brake ? 0.78 : low ? 0.43 : 0.21
    led.emissiveIntensity = brake ? 4.2 : low ? 1.87 : 0.66
    core.emissiveIntensity = brake ? 5.89 : low ? 2.17 : 0.89
    stop.emissiveIntensity = brake ? 4.116 : 0
    glow.opacity = brake ? 0.52 : low ? 0.279 : 0.088
  }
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
    [0.005, shadow],
    [0.009, sign],
  ] as const) {
    patch(g, 'Rear script', m, 40, 3, (u, v) => {
      const y = 0.722 + 0.055 * v + (d - 0.011)
      return point(u < 0.5 ? 1 : -1, Math.abs(0.5 - u) * 0.307, y, shroudX(y), d)
    })
  }
}
function valanceMesh(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  const blade = mat(0x17191e, 0.46, 0.347),
    stainless = mat(0x4e4f56, 0.63, 0.303)
  blade.name = 'Rear diffuser'
  const edgeY = (a: number) =>
    0.205 -
    0.014 * curve(a, 0.671, 0.856) +
    0.019 * curve(a, 0.856, 0.94) -
    0.028 * curve(a, 0.94, OUT)
  const lip = (a: number) =>
    point(s, a, edgeY(a), 2.091 + 0.048 * curve(a, 0.17, 0.274) - 0.016 * curve(a, 0.33, 0.61))
  const depth = (a: number) =>
    point(s, a, 0.146 + 0.051 * curve(a, 0.47, 0.867) - 0.017 * curve(a, 0.867, OUT), 2.009)
  for (const [a, b] of [
    [0, 0.34],
    [0.34, 0.562],
    [0.562, 0.852],
    [0.852, 0.94],
    [0.94, OUT],
  ]) {
    const z = (u: number) => mix(a, b, u)
    const wall = (u: number, t: number) => valance(s, z(u)).lerp(lip(z(u)), t)
    patch(g, 'Diffuser roll', blade, 22, 2, (u, v) => wall(u, v), s < 0)
    patch(g, 'Lower tray', blade, 22, 2, (u, v) => lip(z(u)).lerp(depth(z(u)), v), s < 0)
    const hem = (u: number, v: number) => lip(z(u)).add(V(0.004 * v, -0.008 * v, 0))
    patch(g, 'Carbon lip', stainless, 22, 1, hem, s < 0)
    sweep(g, 'Upper diffuser bevel', stainless, 0.0045, (t) => valance(s, z(t)), 20)
  }
  patch(
    g,
    'Belly pan',
    f.seal,
    45,
    2,
    (u, v) => depth(OUT * u).lerp(V(JOIN, 0.18, s * 0.929 * u), v),
    s < 0,
  )
  const filter = mat(0x22252d, 0.44, 0.3)
  patch(g, 'Exhaust heat shield', filter, 18, 4, (u, v) =>
    point(s, 0.154 * u, mix(0.33, 0.347, v), 2.154 - 0.012 * v),
  )
  for (let j = 0; j < 9; j++) {
    const a = 0.011 + j * 0.017
    patch(g, 'Shield fins', f.chrome, 2, 2, (u, v) =>
      point(s, a + 0.002 * u, mix(0.33, 0.347, v), 2.156 - 0.012 * v),
    )
  }
  patch(
    g,
    'Exhaust extraction grille',
    mesh,
    26,
    6,
    (u, v) => {
      const a = mix(0.175, mix(0.344, 0.25, v), u)
      return point(s, a, mix(0.229, 0.301, v), mix(2.12, 2.134, v) + 0.013 * curve(a, 0.192, 0.242))
    },
    s > 0,
  )
  for (const a of [0.199, 0.36, 0.523, 0.709, 0.872]) {
    const tip = lip(a)
    const at = (u: number, v: number, w: number) => {
      const x = mix(JOIN, tip.x, u) - u * (1 - v) * (0.061 + 0.008 * curve(a, 0.373, 0.803))
      return V(
        x,
        mix(0.116 + 0.017 * curve(a, 0.463, 0.886) + 0.013 * u, mix(0.181, tip.y, u), v),
        tip.z + s * w * 0.009,
      )
    }
    for (const w of [0, 1]) patch(g, 'Venturi fins', blade, 5, 2, (u, v) => at(u, v, w))
    for (const v of [0, 1]) patch(g, 'Fin edges', blade, 3, 2, (u, w) => at(u, v, w))
    patch(g, 'Fin return', blade, 3, 2, (w, v) => at(1, v, w))
  }
}
type Contour = [number, number][]
function exhaust(g: T.Group) {
  const metal = mat(0x4b474a, 0.83, 0.266),
    rim = mat(0xdcdacc, 0.754, 0.267),
    soot = mat(0x08070a, 0.078, 0.57),
    black = mat(0x010102, 0.027, 0.79)
  rim.name = 'Hexagonal exhaust bezel'
  const band = (ring: Contour, profile: [number, number, T.Material][], z0: number, y0: number) => {
    const at = (j: number, k: number) => {
      const [d, r] = profile[j]
      const [z, y] = ring[k % ring.length]
      return V(2.191 + d + 0.152 * y, y0 + y * r, z0 + z * r)
    }
    for (let j = 1; j < profile.length; j++)
      for (let k = 0; k < ring.length; k++) {
        const row = (u: number, i: number) => at(i, k).lerp(at(i, k + 1), u)
        patch(g, profile[j - 1][2].name || 'Exhaust pipe', profile[j - 1][2], 1, 1, (u, v) =>
          row(u, j - 1).lerp(row(u, j), v),
        )
      }
  }
  const shell: Contour = [
    [-0.104, 0.069],
    [0.104, 0.069],
    [0.113, 0.065],
    [0.161, 0.02],
    [0.162, 0.012],
    [0.139, -0.055],
    [0.124, -0.067],
    [-0.124, -0.067],
    [-0.139, -0.055],
    [-0.162, 0.012],
    [-0.161, 0.02],
    [-0.113, 0.065],
  ]
  const center = 0.26
  band(
    shell,
    [
      [-0.108, 1.136, metal],
      [-0.009, 1.017, metal],
      [-0.003, 1.005, rim],
      [0.001, 0.993, rim],
      [0.001, 0.897, metal],
      [-0.006, 0.886, soot],
      [-0.054, 0.878, black],
      [-0.067, 0, black],
    ],
    0,
    center,
  )
  // Independent steel liners recessed behind the outer six-sided shield.
  const tubes = mat(0x92908b, 0.801, 0.344)
  tubes.name = 'Twin tailpipes'
  for (const s of [-1, 1]) {
    const ring: Contour = Array.from({ length: 40 }, (_, i) => [
      0.056 * Math.cos((PI * i) / 20),
      0.047 * Math.sin((PI * i) / 20),
    ])
    band(
      ring,
      [
        [-0.051, 1, metal],
        [-0.018, 1, tubes],
        [-0.014, 0.983, tubes],
        [-0.014, 0.908, soot],
        [-0.045, 0.887, black],
        [-0.047, 0, black],
      ],
      s * 0.063,
      center,
    )
  }
}
function plate(g: T.Group, f: Finish) {
  const sheet = mat(0xffffff, 0.12, 0.29)
  sheet.name = 'Italian registration'
  sheet.map = tex(1536, 336, (c) => {
    c.fillStyle = '#ebedee'
    c.fillRect(0, 0, 1536, 336)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const x of [0, 1398]) {
      c.fillStyle = '#143985'
      c.fillRect(x, 0, 138, 336)
      c.fillStyle = '#ffcf36'
      for (let i = 0; i < 12; i++) {
        const t = (i * PI) / 6
        c.beginPath()
        c.arc(x + 68 + Math.cos(t) * 43, 78 + Math.sin(t) * 43, 6, 0, 7)
        c.fill()
      }
    }
    c.fillStyle = '#eee'
    c.font = 'bold 117px Arial,sans-serif'
    c.fillText('I', 69, 235)
    c.font = 'bold 60px Arial,sans-serif'
    c.fillText('MO', 1467, 242)
    c.fillStyle = '#11141a'
    c.font = 'bold 248px Arial,sans-serif'
    c.fillText('LP  640 • 4', 768, 184, 1176)
  })
  const face = (u: number, v: number, d: number) =>
    V(2.124 - 0.011 * v + d, 0.504 + 0.119 * v, 0.531 * (0.5 - u))
  patch(g, 'Plate holder', f.dark, 10, 2, (u, v) =>
    face(mix(-0.014, 1.014, u), mix(-0.069, 1.066, v), -0.004),
  )
  patch(g, 'Rear plate', sheet, 10, 2, (u, v) => face(u, v, 0.004))
  for (const s of [-1, 1]) {
    const lamp = mat(0xe4e4df, 0.42, 0.23)
    const bracket = (u: number, v: number) =>
      point(s, mix(0.067, 0.171, u), 0.666 + v * 0.006, 2.149)
    patch(g, 'Plate illumination', lamp, 7, 2, bracket)
  }
  for (const end of [0, 1]) {
    patch(g, 'Plate spacer', f.dark, 3, 3, (u, v) => face(end, v, mix(-0.036, 0.001, u)))
    patch(g, 'Plate spacer', f.dark, 3, 2, (u, v) => face(u, end, mix(-0.036, 0.001, v)))
  }
  for (const u of [0.118, 0.882])
    for (const v of [0.1, 0.9])
      oval(g, 'Plate fastener', f.chrome, face(u, v, 0.0044), 0.003, 0.0041, 0.0041, 10)
}
// Return the lower splitter against the wheel well and carry the break in the
// bumper out to the hem. The rear marker follows the same arch as the fender.
function side(g: T.Group, s: number, f: Finish) {
  const edge = (u: number, v: number) => {
    const x = mix(1.7015, JOIN + 0.002, u)
    return skin(x, mix(base(x), mix(0.18, valanceY(OUT), u), v), s, 0.0024)
  }
  patch(g, 'Rear diffuser console', f.dark, 21, 16, edge, s < 0)
  // A slim underlap closes the molding when the separate fender and bumper
  // profiles are viewed nearly edge-on.
  patch(
    g,
    'Bumper hem',
    f.paint,
    3,
    36,
    (u, v) =>
      point(s, OUT - 0.019 * u, mix(0.263, 0.721, v), 2.18, -0.004).add(V(-0.007 * (1 - u), 0, 0)),
    s > 0,
  )
  patch(
    g,
    'Lower return',
    f.dark,
    18,
    2,
    (u, v) => edge(u, 0).lerp(V(mix(1.7015, JOIN, u), base(mix(1.7015, JOIN, u)), 0.562 * s), v),
    s > 0,
  )
  const x0 = 1.3325 + Math.sqrt(0.369 ** 2 - (0.432 - 0.332) ** 2)
  sweep(
    g,
    'Bumper joint',
    f.seal,
    0.002,
    (t) => skin(mix(x0, JOIN, t), mix(0.432, splitY(OUT), t), s, 0.001),
    27,
  )
  sweep(
    g,
    'Quarter panel seam',
    f.seal,
    0.0018,
    (t) => {
      const a = OUT - 0.18 * t
      return point(
        s,
        a,
        mix(splitY(a), roofY(a), t),
        mix(2.151, roofX(a), t),
        0.001 + 0.006 * Math.sin(PI * curve(a, mix(0.868, 0.929, t), OUT)) * Math.sin(t * PI),
      )
    },
    29,
  )
  const marker = mat(0x9e1114, 0.24, 0.256)
  marker.emissive.setHex(0x330500)
  const repeater = (u: number, v: number, d: number) => {
    const y = 0.556 + u * 0.054 + v * 0.022
    const start = 1.3325 + Math.sqrt(0.369 ** 2 - (y - 0.332) ** 2)
    return skin(start + 0.012 + 0.179 * u, y, s, d)
  }
  patch(g, 'Marker bezel', f.dark, 26, 3, (u, v) => repeater(u, v, 0.0021), s < 0)
  patch(
    g,
    'Side marker',
    marker,
    25,
    4,
    (u, v) => repeater(0.014 + 0.972 * u, 0.08 + 0.84 * v, 0.0034),
    s < 0,
  )
}
export function createTail(body: T.Group, f: Finish) {
  const mesh = meshFinish()
  for (const s of [1, -1]) {
    side(body, s, f)
    deck(body, f, s)
    grilles(body, f, s, mesh)
    apron(body, f, s)
    valanceMesh(body, f, s, mesh)
  }
  badge(body)
  exhaust(body)
  plate(body, f)
  const tailLights = lights(body, f)
  tailLights(false, false)
  return { tailLights }
}
