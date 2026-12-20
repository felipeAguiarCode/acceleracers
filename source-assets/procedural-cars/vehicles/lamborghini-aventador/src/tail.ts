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
  const back = x - 0.014 * curve(a, 0, 0.356) - 0.065 * curve(a, 0.356, 0.833) - 0.071 * p
  const t = 1.48 * smooth(0.66, OUT, a)
  const z = a < 0.777 ? a : mix(0.777, width(y), p + 0.715 * p * p * (1 - p))
  return V(
    mix(back, JOIN, q * q * (1.64 - 0.64 * q)) + Math.cos(t) * d,
    y,
    s * (z + Math.sin(t) * d),
  )
}
const lipY = (a: number) =>
  0.867 -
  0.016 * curve(a, 0, 0.375) +
  0.018 * curve(a, 0.375, 0.653) -
  0.038 * curve(a, 0.653, 0.939) -
  0.076 * curve(a, 0.939, OUT)
const browY = (a: number) => lipY(a) - 0.019
const lipX = (a: number) => 2.248 - 0.005 * curve(a, 0, 0.383) + 0.018 * curve(a, 0.383, 0.613)
const shroudX = (y: number) => 2.208 + 0.213 * (y - 0.717)
const roofY = (a: number) =>
  0.72 -
  0.05 * curve(a, 0.255, 0.385) +
  0.022 * curve(a, 0.385, 0.487) -
  0.018 * curve(a, 0.814, 0.942) -
  0.019 * curve(a, 0.942, OUT)
const roofX = (a: number) => 2.207 - 0.008 * curve(a, 0.317, 0.43) + 0.016 * curve(a, 0.43, 0.54)
const splitY = (a: number) =>
  0.535 - 0.006 * curve(a, 0.27, 0.43) - 0.016 * curve(a, 0.43, 0.59) - 0.014 * curve(a, 0.825, OUT)
const rim = (s: number, a: number) => point(s, a, roofY(a), roofX(a))
const sill = (s: number, a: number) => point(s, a, splitY(a), 2.253 + 0.004 * curve(a, 0.346, 0.61))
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
  p.y -= 0.013 * (1 - smooth(0.703, OUT, a)) * Math.sin(t * PI)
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
    patch(g, 'Aventador deck', f.paint, n, 12, (u, v) => sample(s, mix(a, b, u), v), s < 0)
  const outer = (a: number, t: number) =>
    point(s, a, mix(browY(a), lipY(a), t), lipX(a) + 0.003 * Math.sin(t * PI))
  patch(g, 'Wing lip', f.paint, 132, 4, (u, v) => outer(OUT * u, v), s > 0)
  const corner = (a: number) => point(s, a, browY(a), shroudX(browY(a)) - 0.017)
  patch(g, 'Rear overhang', f.dark, 132, 3, (u, v) => corner(OUT * u).lerp(outer(OUT * u, 0), v))
  const skin = (a: number, t: number) => {
    const y = mix(roofY(a), browY(a), t)
    const x = mix(roofX(a), shroudX(browY(a)), t)
    const cut = curve(a, 0.348, 0.38) * (1 - curve(a, 0.932, 0.96))
    return point(s, a, y, x - cut * 0.026)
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
  const roof = (a: number, t: number) => point(s, a, roofY(a), mix(2.126, roofX(a), t))
  const inside = (v: number) => mix(0.354, 0.407, v)
  const outside = (v: number) => mix(0.954, 0.897, v)
  const face = (u: number, v: number, d: number) => {
    const a = mix(inside(v), outside(v), u)
    return point(s, a, mix(splitY(a), roofY(a), v), mix(2.23, roofX(a), v), d)
  }
  patch(g, 'Rear honeycomb', mesh, 52, 21, (u, v) => face(u, v, -0.06), s > 0)
  for (const n of [0, 1]) {
    patch(g, 'Grille reveal', f.dark, 9, 22, (u, v) => face(n, v, mix(-0.064, 0.003, u)))
    patch(g, 'Grille return', f.dark, 52, 8, (u, v) => face(u, n, mix(-0.064, 0.003, v)))
    sweep(g, 'Grille surround', f.dark, 0.006, (t) => face(t, n, 0.002), 32)
    sweep(g, 'Grille surround', f.dark, 0.006, (t) => face(n, t, 0.002), 12)
  }
  patch(g, 'Upper grille', f.dark, 41, 3, (u, v) => roof(mix(0.407, 0.897, u), v))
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
        mix(2.23, roofX(a), v),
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
        mix(2.23, roofX(a), v) -
          0.05 * (1 - curve(a, 0.274, inside(v))) * curve(v, 0, 0.101) * (1 - curve(v, 0.913, 1)),
      )
    },
    s > 0,
  )
  patch(g, 'Sill', f.paint, 99, 4, (u, v) =>
    point(s, u * OUT, splitY(u * OUT), 2.229).lerp(sill(s, u * OUT), v),
  )
}
const valanceY = (a: number) =>
  0.411 -
  0.118 * curve(a, 0.34, 0.559) -
  0.007 * curve(a, 0.56, 0.802) +
  0.023 * curve(a, 0.802, 0.929) -
  0.045 * curve(a, 0.929, OUT)
const valance = (s: number, a: number) =>
  point(s, a, valanceY(a), 2.189 + 0.013 * curve(a, 0.54, 0.92))
const fold = (s: number, a: number) => point(s, a, splitY(a) - 0.038, 2.276)
function apron(g: T.Group, f: Finish, s: number) {
  const crease = (a: number, t: number) => sill(s, a).lerp(fold(s, a), t)
  patch(g, 'Rear bumper ridge', f.paint, 124, 5, (u, v) => crease(u * OUT, v), s > 0)
  const center = (a: number) =>
    point(
      s,
      a,
      mix(valanceY(a), splitY(a) - 0.038, 0.661),
      2.252 - 0.024 * curve(a, 0.423, 0.602) + 0.003 * curve(a, 0.762, OUT),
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
// Each lamp uses three separate light guides, each wrapping one amber prism.
function lights(g: T.Group, f: Finish) {
  const smoke = mat(0x1d111b, 0.38, 0.195),
    red = mat(0x78111a, 0.31, 0.16),
    reflector = mat(0x950008, 0.26, 0.21),
    amber = mat(0xf97e09, 0.49, 0.29)
  const led = mat(0xff0603, 0.11, 0.15),
    heart = mat(0xff3712, 0.21, 0.16),
    stop = mat(0x45030a, 0.24, 0.291)
  led.name = 'Triple Y tail light'
  stop.name = 'Central stop lamp'
  led.emissive.setHex(0xff0702)
  heart.emissive.setHex(0xff2606)
  stop.emissive.setHex(0xff0301)
  reflector.emissive.setHex(0xe50007)
  const glow = new T.SpriteMaterial({
    color: 0xff1404,
    map: haloTexture(),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  for (const s of [-1, 1]) {
    const lamp = (a: number, y: number, d = 0) => point(s, a, y, shroudX(y), d)
    const base = (a: number) =>
      0.715 + 0.071 * (1 - curve(a, 0.355, 0.522)) - 0.009 * curve(a, 0.582, 0.932)
    const row = (u: number, v: number, d = 0) => {
      const a = mix(0.356, 0.941, u)
      return lamp(a, mix(base(a), browY(a), v), d)
    }
    patch(g, 'Lamp housing', f.seal, 62, 8, (u, v) => row(u, v, 0.001), s > 0)
    patch(
      g,
      'Lamp undercut',
      f.paint,
      66,
      6,
      (u, v) => {
        const a = mix(0.356, 0.941, u)
        return rim(s, a).lerp(row(u, 0, -0.005), v)
      },
      s > 0,
    )
    for (const u of [0, 1]) {
      patch(g, 'Lamp shoulder', f.paint, 5, 6, (t, v) => row(u, v, mix(-0.038, 0.003, t)))
      sweep(g, 'Lamp seal', f.dark, 0.004, (t) => row(t, u, 0.003), 36)
    }
    patch(
      g,
      'Tail lamp lenses',
      smoke,
      51,
      8,
      (u, v) => row(mix(0.012, 0.988, u), mix(0.041, 0.912, v), 0.002),
      s > 0,
    )
    for (let i = 0; i < 3; i++) {
      const a = 0.493 + 0.141 * i,
        b = a + 0.135
      const line = (q: number) => 0.769 - 0.049 * (q - 0.663) ** 2 - 0.023 * curve(q, 0.698, 0.91)
      const stripe = (x: number, y: number, z: number, w: number, r: number) => {
        const at = (t: number, d: number) => lamp(mix(x, z, t), mix(y, w, t), d)
        sweep(g, 'Reflector', red, r + 0.002, (t) => at(t, 0.006), 10)
        sweep(g, 'Y tail lamp', led, r, (t) => at(t, 0.0094), 10)
        sweep(g, 'LED strip', heart, 0.0029, (t) => at(t, r + 0.0098), 10)
        for (const t of [0, 1]) oval(g, 'Lens', led, at(t, 0.0094), r, r, r, 8)
      }
      const aa = (u: number, v: number, top: boolean) => {
        const z = mix(a + 0.046, a + 0.134, u) - 0.017 * (top ? v : 1 - v)
        const y = top
          ? mix(line(z) + 0.019, browY(z) - 0.021, v)
          : mix(base(z) + 0.008, line(z) - 0.017, v)
        return lamp(z, y, 0.0035)
      }
      patch(g, 'Amber prism', amber, 11, 3, (u, v) => aa(u, v, true), s > 0)
      patch(g, 'Rear reflector', reflector, 11, 3, (u, v) => aa(u, v, false), s > 0)
      for (let j = 1; j < 6; j++) {
        const a0 = j / 6
        sweep(g, 'Lens flutes', red, 0.0016, (t) => aa(a0, t, true), 4)
      }
      stripe(a + 0.036, line(a), b + 0.008, line(b), 0.008)
      stripe(a + 0.036, line(a), a + 0.004, browY(a + 0.004) - 0.021, 0.008)
      stripe(a + 0.036, line(a), a + 0.004, base(a + 0.004) + 0.012, 0.007)
    }
    patch(
      g,
      'Reverse prism',
      f.chrome,
      11,
      7,
      (u, v) => {
        const a = 0.459 + 0.029 * u + 0.022 * Math.abs(2 * v - 1)
        return lamp(a, mix(base(a) + 0.011, browY(a) - 0.012, v), 0.0065)
      },
      s > 0,
    )
    patch(
      g,
      'Side lens',
      red,
      6,
      5,
      (u, v) => {
        const a = 0.379 + 0.073 * u
        return lamp(a, mix(base(a) + 0.011, browY(a) - 0.01, v), 0.004)
      },
      s > 0,
    )
    for (const [m, r, d] of [
      [f.seal, 0.008, 0.004],
      [stop, 0.005, 0.008],
    ] as const) {
      sweep(
        g,
        'Central stop lamp',
        m,
        r,
        (u) => point(s, 0.255 * u, browY(0.255 * u) + 0.007, lipX(0.255 * u), d),
        18,
      )
    }
    const bloom = new T.Sprite(glow)
    bloom.position.copy(lamp(0.692, 0.767, 0.036))
    bloom.scale.set(0.523, 0.172, 1)
    bloom.name = 'Rear lamp glow'
    g.add(bloom)
  }
  return (brake: boolean, low: boolean) => {
    led.emissiveIntensity = brake ? 4.142 : low ? 1.92 : 1.035
    heart.emissiveIntensity = brake ? 4.34 : low ? 2.14 : 1.19
    reflector.emissiveIntensity = brake ? 0.621 : low ? 0.31 : 0.108
    stop.emissiveIntensity = brake ? 3.917 : 0
    glow.opacity = brake ? 0.48 : low ? 0.27 : 0.12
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
      const y = 0.777 + 0.052 * v + (d - 0.011)
      return point(u < 0.5 ? 1 : -1, Math.abs(0.5 - u) * 0.269, y, shroudX(y), d)
    })
  }
}
function valanceMesh(g: T.Group, f: Finish, s: number, mesh: T.Material) {
  const blade = mat(0x14181d, 0.49, 0.31),
    stainless = mat(0x4e4f56, 0.63, 0.303)
  blade.name = 'Rear diffuser'
  const edgeY = (a: number) =>
    0.278 -
    0.014 * curve(a, 0.671, 0.856) +
    0.019 * curve(a, 0.856, 0.94) -
    0.028 * curve(a, 0.94, OUT)
  const lip = (a: number) =>
    point(s, a, edgeY(a), 2.166 + 0.048 * curve(a, 0.17, 0.274) - 0.016 * curve(a, 0.33, 0.61))
  const depth = (a: number) =>
    point(s, a, 0.158 + 0.039 * curve(a, 0.47, 0.867) - 0.017 * curve(a, 0.867, OUT), 2.054)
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
    point(s, 0.163 * u, mix(0.356, 0.377, v), 2.217 - 0.012 * v),
  )
  for (let j = 0; j < 9; j++) {
    const a = 0.011 + j * 0.017
    patch(g, 'Shield fins', f.chrome, 2, 2, (u, v) =>
      point(s, a + 0.002 * u, mix(0.356, 0.376, v), 2.219 - 0.012 * v),
    )
  }
  patch(
    g,
    'Exhaust extraction grille',
    mesh,
    26,
    6,
    (u, v) => {
      const a = mix(0.187, mix(0.499, 0.35, v), u)
      return point(s, a, mix(0.287, 0.383, v), mix(2.18, 2.193, v) + 0.036 * curve(a, 0.192, 0.242))
    },
    s > 0,
  )
  for (const a of [0.199, 0.36, 0.523, 0.709, 0.872]) {
    const tip = lip(a)
    const at = (u: number, v: number, w: number) => {
      const x = mix(JOIN, tip.x, u) - u * (1 - v) * (0.105 + 0.015 * curve(a, 0.373, 0.803))
      return V(
        x,
        mix(0.125 + 0.019 * curve(a, 0.463, 0.886) + 0.035 * u, mix(0.181, tip.y, u), v),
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
      return V(2.247 + d + 0.184 * y, y0 + y * r, z0 + z * r)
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
    [-0.165, 0.069],
    [0.165, 0.069],
    [0.176, 0.066],
    [0.216, 0.013],
    [0.22, 0.001],
    [0.22, -0.022],
    [0.196, -0.061],
    [0.183, -0.066],
    [-0.183, -0.066],
    [-0.196, -0.061],
    [-0.22, -0.022],
    [-0.22, 0.001],
    [-0.216, 0.013],
    [-0.176, 0.066],
  ]
  band(
    shell,
    [
      [-0.13, 1.25, metal],
      [-0.009, 1, metal],
      [-0.002, 0.993, rim],
      [0.002, 0.981, rim],
      [0.002, 0.916, metal],
      [-0.005, 0.899, soot],
      [-0.035, 0.894, black],
      [-0.037, 0, black],
    ],
    0,
    0.288,
  )
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const d = -Math.sign(i) * 0.016
    const shape: Contour = [
      [-0.033 + d, 0.047],
      [0.029 + d, 0.047],
      [0.044 + d, 0.042],
      [0.044 - d, -0.041],
      [0.032 - d, -0.048],
      [-0.033 - d, -0.048],
      [-0.044 - d, -0.039],
      [-0.044 + d, 0.038],
    ]
    band(
      shape,
      [
        [-0.035, 1, metal],
        [-0.011, 1, metal],
        [-0.009, 0.916, soot],
        [-0.031, 0.81, black],
        [-0.032, 0, black],
      ],
      i * 0.086,
      0.288,
    )
  }
}
function plate(g: T.Group, f: Finish) {
  const sheet = mat(0xffffff, 0.12, 0.29)
  sheet.name = 'Italian registration'
  const registration = (police: boolean) =>
    tex(1536, 336, (c) => {
      c.fillStyle = police ? '#1975bf' : '#ebedee'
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
      c.fillStyle = police ? '#ffffff' : '#11141a'
      c.font = 'bold 248px Arial,sans-serif'
      c.fillText(police ? 'POLIZIA  113' : 'LP  700 - 4', 768, 184, 1176)
    })
  const street = registration(false),
    police = registration(true)
  sheet.map = street
  const face = (u: number, v: number, d: number) =>
    V(2.209 - 0.027 * v + d, 0.554 + 0.119 * v, 0.531 * (0.5 - u))
  patch(g, 'Plate holder', f.dark, 10, 2, (u, v) =>
    face(mix(-0.014, 1.014, u), mix(-0.069, 1.066, v), -0.004),
  )
  patch(g, 'Rear plate', sheet, 10, 2, (u, v) => face(u, v, 0.004))
  for (const s of [-1, 1]) {
    const lamp = mat(0xe4e4df, 0.42, 0.23)
    const bracket = (u: number, v: number) =>
      point(s, mix(0.067, 0.171, u), 0.708 + v * 0.006, 2.208)
    patch(g, 'Plate illumination', lamp, 7, 2, bracket)
  }
  for (const end of [0, 1]) {
    patch(g, 'Plate spacer', f.dark, 3, 3, (u, v) => face(end, v, mix(-0.036, 0.001, u)))
    patch(g, 'Plate spacer', f.dark, 3, 2, (u, v) => face(u, end, mix(-0.036, 0.001, v)))
  }
  for (const u of [0.118, 0.882])
    for (const v of [0.1, 0.9])
      oval(g, 'Plate fastener', f.chrome, face(u, v, 0.0044), 0.003, 0.0041, 0.0041, 10)
  const p = V(2.217, 0.743, 0)
  oval(g, 'Rear camera', f.dark, p, 0.011, 0.017, 0.022, 13)
  oval(g, 'Optic', f.glass, p.clone().add(V(0.008, 0, 0)), 0.007, 0.008, 0.008, 11)
  return (enabled: boolean) => {
    sheet.map = enabled ? police : street
  }
}
// Return the lower splitter against the wheel well and carry the break in the
// bumper out to the hem. The rear marker follows the same arch as the fender.
function side(g: T.Group, s: number, f: Finish) {
  const edge = (u: number, v: number) => {
    const x = mix(1.743, JOIN + 0.002, u)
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
      point(s, OUT - 0.019 * u, mix(0.263, 0.721, v), 2.236, -0.004).add(V(-0.007 * (1 - u), 0, 0)),
    s > 0,
  )
  patch(
    g,
    'Lower return',
    f.dark,
    18,
    2,
    (u, v) => edge(u, 0).lerp(V(mix(1.743, JOIN, u), base(mix(1.743, JOIN, u)), 0.562 * s), v),
    s > 0,
  )
  const x0 = 1.35 + Math.sqrt(0.393 ** 2 - (0.432 - 0.355) ** 2)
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
      const a = OUT - 0.16 * t
      return point(
        s,
        a,
        mix(splitY(a), roofY(a), t),
        mix(2.23, roofX(a), t),
        0.001 + 0.006 * Math.sin(PI * curve(a, mix(0.954, 0.897, t), OUT)) * Math.sin(t * PI),
      )
    },
    29,
  )
  const marker = mat(0x9e1114, 0.24, 0.256)
  marker.emissive.setHex(0x330500)
  const repeater = (u: number, v: number, d: number) => {
    const y = 0.556 + u * 0.054 + v * 0.022
    const start = 1.35 + Math.sqrt(0.393 ** 2 - (y - 0.355) ** 2)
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
  const setPolice = plate(body, f)
  const tailLights = lights(body, f)
  tailLights(false, false)
  return { tailLights, setPolice }
}
