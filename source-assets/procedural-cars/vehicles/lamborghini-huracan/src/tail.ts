import { skin, base } from './shape'
import * as T from 'three'
import {
  add,
  mat,
  mix,
  smooth,
  clamp,
  patch,
  sweep,
  tex,
  V,
  oval,
  PI,
  haloTexture,
  type Finish,
} from './geometry'

// The same transverse parameter runs through the deck, rear grille, lights and diffuser.
// In the last quarter of each section, it wraps around onto the side of the car.
const JOIN = 1.805,
  OUT = 1.085
const curve = (a: number, x0: number, x1: number) => clamp((a - x0) / (x1 - x0))
function width(y: number) {
  if (y >= 0.681) return mix(0.953, 0.949, curve(y, 0.681, 0.759))
  if (y >= 0.412) return mix(0.949, 0.953, curve(y, 0.412, 0.681))
  if (y >= 0.243) return mix(0.933, 0.949, curve(y, 0.243, 0.412))
  return mix(0.898, 0.933, curve(y, 0.174, 0.243))
}
function point(s: number, a: number, y: number, x: number, d = 0) {
  const p = curve(a, 0.678, OUT)
  const q = curve(a, 0.798, OUT)
  const z = a < 0.678 ? a : mix(0.678, width(y), p + p * (1 - p) * (0.497 + 0.502 * p))
  const back = x - 0.031 * Math.min(1, a / 0.68) ** 2 - 0.079 * p
  const taper = q * q * (1.76 - 0.76 * q)
  const ang = 1.45 * smooth(0.655, OUT, a)
  return V(mix(back, JOIN, taper) + d * Math.cos(ang), y, s * (z + d * Math.sin(ang)))
}
const sillY = (a: number) => 0.649 - 0.023 * curve(a, 0.31, 0.397) - 0.039 * curve(a, 0.856, OUT)
const sillX = (a: number) => 2.087 + 0.014 * curve(a, 0.31, 0.397)
const splitY = (a: number) =>
  0.431 - 0.012 * curve(a, 0.31, 0.397) - 0.069 * curve(a, 0.476, OUT) ** 2
const upperY = (a: number) =>
  0.864 - 0.004 * a - 0.021 * curve(a, 0.47, 0.785) ** 2 - 0.07966 * curve(a, 0.785, OUT) ** 1.29
const browY = (a: number) =>
  0.814 -
  0.014 * curve(a, 0.35, 0.668) -
  0.18 * curve(a, 0.666, 0.913) ** 1.32 -
  0.03 * curve(a, 0.913, OUT)
const shroudX = (y: number) => 2.056 + (y - 0.74) * 0.167
const bumper = (s: number, a: number, t: number, d = 0) => {
  const y = mix(splitY(a), sillY(a) - 0.013, t)
  const x = mix(2.031 + 0.009 * curve(a, 0.31, 0.397), sillX(a), t) + 0.009 * t * (1 - t)
  return point(s, a, y, x, d)
}
const top = (s: number, a: number, t: number) => {
  const h = upperY(a)
  const p = point(s, a, h, 2.087)
  const mids = 0.806
  const shoulder =
    a < 0.59
      ? 0.844
      : a < mids
        ? mix(0.844, 0.861, curve(a, 0.59, mids))
        : a < 0.945
          ? mix(0.861, 0.816, curve(a, mids, 0.945))
          : mix(0.816, 0.759, curve(a, 0.945, OUT))
  const z =
    a < 0.59
      ? a
      : a < mids
        ? mix(0.59, 0.817, curve(a, 0.59, mids))
        : a < 0.945
          ? mix(0.817, 0.923, curve(a, mids, 0.945))
          : mix(0.923, 0.949, curve(a, 0.945, OUT))
  const v = V(JOIN, shoulder, s * z).lerp(p, t)
  v.y -= 0.0135 * t * (1 - t) * 4 * (1 - smooth(0.601, 0.92, a))
  return v
}
function deck(g: T.Group, f: Finish, s: number) {
  for (const [l, h, n] of [
    [0, 0.59, 38],
    [0.59, 0.806, 15],
    [0.806, 0.945, 10],
    [0.945, OUT, 10],
  ]) {
    patch(g, 'Rear deck', f.paint, n, 11, (u, v) => top(s, mix(l, h, u), v), s < 0)
  }
  const c = (a: number, t: number) =>
    point(
      s,
      a,
      mix(browY(a), upperY(a) - 0.008, t),
      mix(shroudX(browY(a)) + 0.014 + 0.037 * curve(a, 0.9, OUT), 2.094, t),
    )
  patch(
    g,
    'Upper radius',
    f.paint,
    132,
    4,
    (u, v) => {
      const a = u * OUT
      return c(a, 1)
        .lerp(top(s, a, 1), v)
        .add(V(0.003 * (1 - smooth(0.8, OUT, a)) * Math.sin(v * PI), 0, 0))
    },
    s > 0,
  )
  patch(g, 'Raised trailing edge', f.paint, 132, 3, (u, v) => c(u * OUT, v), s > 0)
  const under = (a: number) => point(s, a, browY(a), shroudX(browY(a)) - 0.024)
  patch(g, 'Lower return', f.paint, 132, 2, (u, v) => under(u * OUT).lerp(c(u * OUT, 0), v), s > 0)
  for (const a of [0.463]) {
    sweep(
      g,
      'Hatch seal',
      f.seal,
      0.0018,
      (t) => top(s, mix(0.589, a, t), t).add(V(0, 0.0004, 0)),
      26,
    )
    sweep(g, 'Hatch seal', f.seal, 0.0018, (t) => c(mix(0.441, a, t), t), 8)
  }
  sweep(g, 'Deck seal', f.seal, 0.0018, (t) => c(0.441 * t, 0.002), 22)
  // Reflected light along the two hard folds on the bumper.
  patch(g, 'Bumper', f.paint, 158, 9, (u, v) => bumper(s, OUT * u, v), s > 0)
  const ridge = (a: number) => point(s, a, sillY(a) - 0.005, sillX(a) + 0.001)
  const ledge = (a: number) => point(s, a, sillY(a), sillX(a) - 0.007)
  const recess = (a: number) => point(s, a, sillY(a) + 0.002, 2.012)
  for (const [a, b] of [
    [(a: number) => bumper(s, a, 1), ridge],
    [ridge, ledge],
    [ledge, recess],
  ]) {
    patch(g, 'Grille return', f.paint, 158, 2, (u, v) => a(u * OUT).lerp(b(u * OUT), v), s > 0)
  }
  patch(
    g,
    'Corner',
    f.paint,
    32,
    8,
    (u, v) => recess(mix(0.906, OUT, u)).lerp(under(mix(0.906, OUT, u)), v),
    s > 0,
  )
  patch(g, 'Corner seam', f.paint, 28, 3, (u, v) =>
    ridge(mix(0.911, OUT, u)).lerp(c(mix(0.911, OUT, u), 0), v),
  )
  sweep(g, 'Bumper parting line', f.seal, 0.0019, (t) => c(mix(0.911, OUT, t), 0), 34)
  const sensor = mat(0x0c1015, 0.45, 0.43)
  for (const a of [0.252, 0.72]) {
    const p = bumper(s, a, 0.412, 0.00072)
    const tangent = bumper(s, a + 0.0001, 0.412).sub(bumper(s, a - 0.0001, 0.412))
    const vertical = bumper(s, a, 0.413).sub(bumper(s, a, 0.411))
    const normal = vertical.cross(tangent).normalize().multiplyScalar(s)
    for (const [m, r, d] of [
      [sensor, 0.012, 0],
      [f.paint, 0.0107, 0.0006],
    ] as const) {
      const face = add(g, 'Parking transducer', new T.CircleGeometry(r, 24), m, p.x + d, p.y, p.z)
      face.quaternion.setFromUnitVectors(V(0, 0, 1), normal)
    }
  }
}
function grilles(g: T.Group, s: number) {
  const mesh = mat(0xffffff, 0.26, 0.4)
  mesh.map = tex(2048, 256, (c) => {
    c.fillStyle = '#010206'
    c.fillRect(0, 0, 2048, 256)
    const r = 26,
      pitch = 1.58 * r
    for (let i = -1; i < 56; i++)
      for (let j = -1; j < 8; j++) {
        const x = i * pitch,
          y = (j + 0.5 * (i % 2)) * 1.808 * r
        const grad = c.createLinearGradient(0, y - r, 0, y + r)
        grad.addColorStop(0, '#3b4148')
        grad.addColorStop(0.25, '#1e242a')
        grad.addColorStop(0.64, '#0d1015')
        grad.addColorStop(1, '#171b21')
        c.strokeStyle = grad
        c.lineWidth = 4.5
        c.lineJoin = 'round'
        c.beginPath()
        for (let k = 0; k <= 6; k++)
          c.lineTo(x + Math.cos((k * PI) / 3) * r, y + Math.sin((k * PI) / 3) * r)
        c.closePath()
        c.stroke()
      }
  })
  patch(
    g,
    'Hexagonal grille',
    mesh,
    62,
    6,
    (u, v) => {
      const a = u * mix(0.735, 0.598, v)
      return point(s, a, mix(sillY(a) + 0.001, 0.751, v), mix(2.014, 2.032, v))
    },
    s > 0,
  )
  patch(g, 'Grille head', mat(0x030509, 0.15, 0.53), 62, 2, (u, v) =>
    point(s, 0.654 * u, 0.749 + v * 0.003, mix(2.029, 2.06, v)),
  )
  patch(
    g,
    'Lower grille',
    mesh,
    15,
    3,
    (u, v) => point(s, mix(0.342 + 0.095 * v, 0.547, u), 0.219 + v * 0.109, 2.041),
    s > 0,
  )
  patch(
    g,
    'Grille jamb',
    mesh,
    12,
    3,
    (u, v) =>
      point(
        s,
        mix(0.601 - 0.015 * v, 0.702 - 0.097 * v, u),
        mix(sillY(0.59), 0.74 - 0.069 * u, v),
        mix(2.021, 2.029, v),
      ),
    s > 0,
  )
}
// The grille and lamp carriers share a crease. The light guide branches into a small
// upper spur and a long swept-back strip above the side reflector.
function lamps(g: T.Group, f: Finish) {
  const housing = mat(0x12090f, 0.22, 0.24),
    lens = mat(0x480413, 0.25, 0.14),
    reflective = mat(0x97030d, 0.35, 0.22)
  const led = mat(0xec0d04, 0.16, 0.25),
    heart = mat(0xff2710, 0.12, 0.23),
    stop = mat(0x420309, 0.18, 0.17)
  heart.emissive.set(0xff2e05)
  led.emissive.set(0xff0802)
  reflective.emissive.set(0xe00703)
  stop.emissive.set(0xff0a06)
  led.name = 'Y tail light'
  stop.name = 'Central stop lamp'
  const halo = new T.SpriteMaterial({
    color: 0xff1307,
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (const s of [-1, 1]) {
    const lamp = (a: number, y: number, d = 0) => point(s, a, y, shroudX(y), d)
    const base = (a: number) => mix(0.742, 0.631, curve(a, 0.603, 0.706))
    const center = (u: number, v: number, d: number) => {
      const a = u * mix(0.38, 0.41, v)
      return lamp(a, mix(0.743, browY(a) + 0.001, v), d)
    }
    patch(g, 'Emblem panel', f.paint, 42, 2, (u, v) => center(u, v, 0.009), s > 0)
    patch(g, 'Lamp partition', f.dark, 4, 2, (u, v) => center(1, v, mix(-0.015, 0.009, u)))
    patch(g, 'Panel return', f.dark, 32, 3, (u, v) => center(u, 0, mix(-0.033, 0.01, v)))
    const row = (a: number, t: number) => lamp(a, mix(base(a), browY(a), t), -0.004)
    patch(g, 'Outer lamp bowl', housing, 65, 5, (u, v) => row(mix(0.373, 0.912, u), v), s > 0)
    patch(g, 'Lamp recess', housing, 36, 2, (u, v) => {
      const a = mix(0.598, 0.912, u)
      return row(a, 0).lerp(point(s, a, sillY(a), 2.012), v)
    })
    patch(g, 'Lens rim', f.dark, 56, 2, (u, v) => {
      const a = mix(0.373, 0.735, u)
      return lamp(a, base(a), mix(-0.018, 0.002, v))
    })
    sweep(g, 'Lens gasket', f.dark, 0.004, (t) => {
      const a = mix(0.375, 0.714, t)
      return lamp(a, base(a), 0.001)
    })
    patch(
      g,
      'Taillight',
      lens,
      58,
      3,
      (u, v) => {
        const a = mix(0.418, 0.879, u)
        return lamp(a, mix(base(a) + 0.009, browY(a) - 0.009, v), 0.0005)
      },
      s > 0,
    )
    patch(
      g,
      'Prism',
      reflective,
      19,
      2,
      (u, v) => {
        const a = mix(mix(0.726, 0.642, v), mix(0.779, 0.642, v), u)
        return lamp(a, mix(0.643, 0.735, v), 0.002)
      },
      s > 0,
    )
    const p = (u: number) => 0.762 - 0.015 * curve(u, 0.418, 0.667)
    const guide = (a: number, b: number, y1: number, y2: number, r: number) => {
      const len = Math.hypot(b - a, y2 - y1),
        n = Math.max(5, Math.floor(len * 103))
      const at = (t: number, d: number) => lamp(mix(a, b, t), mix(y1, y2, t), d)
      sweep(g, 'Segmented reflector', reflective, r + 0.004, (t) => at(t, 0.002), n)
      sweep(g, 'Y tail light', led, r, (t) => at(t, 0.008), n)
      for (const endpoint of [0, 1]) oval(g, 'Guide end', led, at(endpoint, 0.008), r, r, r, 12)
      for (const delta of [-0.004, 0.004]) {
        sweep(
          g,
          'LED filament',
          heart,
          0.0022,
          (t) =>
            at(t, r + 0.006).add(V(0, ((b - a) * delta) / len, (-s * (y2 - y1) * delta) / len)),
          n,
        )
      }
    }
    guide(0.418, 0.667, p(0.418), p(0.667), 0.0109)
    guide(0.667, 0.797, p(0.667), 0.661, 0.0118)
    guide(0.667, 0.684, p(0.667), 0.781, 0.0113)
    for (let i = 0; i < 13; i++) {
      const a = 0.429 + i * 0.016
      oval(g, 'LED lenslets', lens, lamp(a, p(a) + 0.023, 0.0025), 0.003, 0.004, 0.005, 8)
    }
    const sprite = new T.Sprite(halo)
    sprite.position.copy(lamp(0.585, 0.762, 0.032))
    sprite.scale.set(0.43, 0.113, 1)
    sprite.name = 'Tail lamp bloom'
    g.add(sprite)

    const side = (u: number, v: number, d = 0) =>
      bumper(s, mix(mix(0.943, 0.926, v), 1.082, u), mix(0.235, 0.335, v) + 0.057 * u, d)
    patch(g, 'Side reflector', housing, 16, 3, (u, v) => side(u, v, 0.001), s > 0)
    patch(
      g,
      'Side repeater',
      reflective,
      16,
      2,
      (u, v) => side(mix(0.017, 0.996, u), mix(0.089, 0.917, v), 0.0022),
      s > 0,
    )
    for (const [m, r, d] of [
      [f.dark, 0.007, 0.003],
      [stop, 0.0048, 0.008],
    ] as const)
      sweep(g, 'Central stop lamp', m, r, (t) => point(s, 0.19 * t, 0.837, 2.087, d), 16)
  }
  return (brake: boolean, low: boolean) => {
    led.emissiveIntensity = brake ? 3.92 : low ? 1.84 : 0.94
    heart.emissiveIntensity = brake ? 4.16 : low ? 2.1 : 1.19
    stop.emissiveIntensity = brake ? 3.82 : 0
    reflective.emissiveIntensity = brake ? 0.64 : low ? 0.33 : 0.089
    halo.opacity = brake ? 0.42 : low ? 0.26 : 0.126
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
    [0.011, shadow],
    [0.015, sign],
  ] as const) {
    patch(g, 'Rear script', m, 40, 3, (u, v) => {
      const y = 0.753 + 0.056 * v + (d - 0.011)
      return point(u < 0.5 ? 1 : -1, Math.abs(0.5 - u) * 0.293, y, shroudX(y), d)
    })
  }
}
// Four slash-cut exhaust outlets. Inner and outer sleeves are separated at the lip.
function exhaust(g: T.Group, s: number) {
  const metal = mat(0x474a52, 0.81, 0.256),
    rim = mat(0xe7dece, 0.83, 0.204)
  const soot = mat(0x070707, 0.1, 0.595),
    voids = mat(0x020203, 0.01, 0.85)
  rim.name = 'Rolled stainless exhaust tips'
  for (let i = 0; i < 2; i++) {
    const z = 0.636 + 0.138 * i,
      y = 0.295 - i * 0.014
    const mouth = (u: number, rad: number, t: number) => {
      const a = u * PI * 2,
        dy = rad * Math.cos(a),
        dz = rad * Math.sin(a)
      return V(2.043 - 0.026 * i + dy * 0.421 - dz * (0.115 + 0.148 * i) + t, y + dy, s * (z + dz))
    }
    const profile: [number, number, T.Material][] = [
      [0.06, -0.164, metal],
      [0.06, -0.007, metal],
      [0.059, -0.001, rim],
      [0.0585, 0.0002, rim],
      [0.055, 0.0002, rim],
      [0.054, -0.002, metal],
      [0.054, -0.011, soot],
      [0.053, -0.068, voids],
      [0, -0.069, voids],
    ]
    for (let j = 1; j < profile.length; j++) {
      const [a, b, m] = profile[j - 1],
        [c, d] = profile[j]
      patch(g, m.name || 'Exhaust', m, 40, 1, (u, v) => mouth(u, mix(a, c, v), mix(b, d, v)))
    }
  }
}
function diffuser(g: T.Group, f: Finish, s: number) {
  const skirt = mat(0x16191f, 0.44, 0.318)
  skirt.name = 'Rear diffuser'
  const lip = mat(0x1b1d23, 0.37, 0.34)
  const bar = (a: number) => point(s, a, splitY(a) - 0.009, 2.049)
  const edge = (a: number) => point(s, a, splitY(a) - 0.021, 2.087)
  const peaky = (a: number) => point(s, a, splitY(a) - 0.033, 2.121)
  const foot = (a: number) => point(s, a, 0.199 - 0.025 * curve(a, 0.831, OUT), 2.018)
  const belt = (a: number) => point(s, a, 0.215 - 0.018 * curve(a, 0.858, OUT), 1.993)
  const cross = (a: number) => point(s, a, splitY(a) - 0.049, 2.077)
  const lower = (a: number) => point(s, a, 0.153 + 0.021 * curve(a, 0.746, OUT), 1.877)
  const recess = (a: number, t: number) => {
    const upper = mix(0.33, 0.345, t),
      out = mix(0.895, 0.86, t)
    return point(
      s,
      a,
      mix(0.218 - 0.02 * curve(a, 0.858, OUT), splitY(a) - 0.05, t),
      mix(
        1.918,
        2.014,
        1 - smooth(upper - 0.015, upper + 0.035, a) + smooth(out - 0.045, out + 0.019, a),
      ),
    )
  }
  for (const [a, b, m] of [
    [(a: number) => bumper(s, a, 0), bar, f.dark],
    [bar, edge, skirt],
    [edge, peaky, lip],
    [peaky, cross, skirt],
    [cross, (a: number) => recess(a, 1), f.dark],
    [(a: number) => recess(a, 0), belt, f.dark],
    [belt, foot, lip],
    [foot, lower, skirt],
  ] as const) {
    patch(g, 'Carbon diffuser', m, 91, 3, (u, v) => a(u * OUT).lerp(b(u * OUT), v), s < 0)
  }
  patch(g, 'Vent pockets', f.seal, 93, 9, (u, v) => recess(u * OUT, v), s > 0)
  patch(
    g,
    'Rear floor',
    f.dark,
    67,
    3,
    (u, v) =>
      lower(u * OUT).lerp(V(JOIN, 0.153 + 0.021 * curve(u * OUT, 0.746, OUT), 0.898 * s * u), v),
    s < 0,
  )
  for (const a of [0.247, 0.449, 0.582]) {
    const fin = (u: number, v: number, w: number) => {
      const x = mix(1.805, 2.011, u) - 0.044 * (1 - v) * u
      return V(x, mix(0.112 + 0.018 * u, 0.171 + 0.065 * u, v), s * (a + 0.008 * w))
    }
    for (const w of [0, 1]) patch(g, 'Diffuser blades', skirt, 3, 1, (u, v) => fin(u, v, w))
    for (const v of [0, 1]) patch(g, 'Blade edge', lip, 3, 1, (u, w) => fin(u, v, w))
    patch(g, 'Blade edge', lip, 1, 2, (w, v) => fin(1, v, w))
  }
  for (const [a, b, d, e] of [
    [0.35, 0.423, 0.217, 0.372],
    [0.545, 0.557, 0.217, 0.369],
    [0.838, 0.907, 0.2, 0.333],
  ]) {
    const at = (u: number, v: number) =>
      point(
        s,
        mix(mix(a, b, v), mix(a + 0.014, b + 0.013, v), u),
        mix(d, e, v),
        mix(2.006, 2.071, v) + 0.005 * Math.sin(u * PI),
      )
    patch(g, 'Fin', skirt, 3, 1, at)
    for (const k of [0, 1]) {
      patch(g, 'Vent wall', f.dark, 2, 2, (u, v) => at(k, v).add(V(-u * 0.137, 0, 0)))
    }
  }
  for (let j = 0; j < 5; j++) {
    const a = 0.49 + j * 0.069
    patch(g, 'Rear strakes', skirt, 2, 2, (u, v) =>
      point(s, a + 0.008 * u, mix(splitY(a) - 0.023, splitY(a) - 0.004, v), mix(2.095, 2.051, v)),
    )
  }
}
function plate(g: T.Group, f: Finish) {
  const recess = mat(0x232730, 0.27, 0.41)
  const sheet = mat(0xffffff, 0.12, 0.276)
  sheet.name = 'Italian registration'
  sheet.map = tex(1536, 336, (c) => {
    c.fillStyle = '#e6e9ec'
    c.fillRect(0, 0, 1536, 336)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const x of [0, 1398]) {
      c.fillStyle = '#123d87'
      c.fillRect(x, 0, 138, 336)
      c.fillStyle = '#ffcf36'
      for (let i = 0; i < 12; i++) {
        const theta = (i * PI) / 6
        c.beginPath()
        c.arc(x + 68 + Math.cos(theta) * 43, 78 + Math.sin(theta) * 43, 6, 0, 7)
        c.fill()
      }
    }
    c.fillStyle = '#eee'
    c.font = 'bold 117px Arial,sans-serif'
    c.fillText('I', 69, 235)
    c.font = 'bold 60px Arial,sans-serif'
    c.fillText('MO', 1467, 242)
    c.fillStyle = '#11141a'
    c.font = '500 275px Arial,sans-serif'
    c.fillText('LP', 334, 184, 335)
    c.fillText('610', 801, 184, 447)
    c.fillText('4', 1226, 184, 194)
    c.fillStyle = '#426d98'
    c.beginPath()
    c.arc(526, 82, 28, 0, 7)
    c.fill()
    c.strokeStyle = '#d9e4f4'
    c.lineWidth = 3
    c.stroke()
  })
  for (const s of [-1, 1]) {
    patch(
      g,
      'Registration recess',
      recess,
      11,
      3,
      (u, v) => point(s, mix(0.346, 0.416, v) * u, 0.211 + v * 0.166, mix(2.035, 2.078, v)),
      s > 0,
    )
  }
  const face = (u: number, v: number, d: number) =>
    V(2.069 + 0.027 * v + d, 0.226 + 0.12 * v, 0.531 * (0.5 - u))
  patch(g, 'Plate holder', f.dark, 9, 2, (u, v) =>
    face(mix(-0.012, 1.012, u), mix(-0.066, 1.065, v), -0.004),
  )
  patch(g, 'Plate', sheet, 12, 2, (u, v) => face(u, v, 0))
  for (const side of [-0.012, 1.012]) {
    patch(g, 'Plate wall', f.dark, 2, 2, (u, v) => face(side, mix(-0.066, 1.065, v), -0.052 * u))
  }
  for (const side of [-0.066, 1.065]) {
    patch(g, 'Plate wall', f.dark, 2, 2, (u, v) => face(mix(-0.012, 1.012, u), side, -0.052 * v))
  }
  for (const u of [0.108, 0.892])
    for (const v of [0.108, 0.892]) {
      oval(g, 'Plate fastener', f.chrome, face(u, v, 0.0008), 0.0026, 0.0041, 0.0041, 9)
    }
  oval(g, 'Rear camera', f.dark, V(2.115, 0.386, 0), 0.01, 0.014, 0.023, 16)
  oval(g, 'Lens', recess, V(2.121, 0.386, 0), 0.004, 0.007, 0.007, 12)
}
function returns(g: T.Group, s: number, f: Finish) {
  const arc = 1.31 + Math.sqrt(0.382 ** 2 - (0.522 - 0.346) ** 2)
  sweep(
    g,
    'Rear bumper seam',
    f.seal,
    0.00198,
    (t) => skin(mix(arc, JOIN, t), mix(0.522, 0.59, t), s, 0.0014),
    34,
  )
  const edge = (t: number, v: number) => {
    const x = mix(1.692, JOIN + 0.004, t)
    return skin(x, mix(base(x), mix(0.311, splitY(OUT), t), v), s, 0.0019)
  }
  patch(g, 'Diffuser return', f.dark, 20, 20, edge, s < 0)
  patch(g, 'Rear arch hem', f.dark, 2, 12, (u, v) => edge(0, v).add(V(0, 0, -s * 0.021 * u)))
  patch(g, 'Arch floor', f.seal, 20, 3, (u, v) =>
    edge(u, 0).lerp(V(mix(1.692, JOIN, u), 0.145, s * 0.552), v),
  )
  const marker = mat(0x9c1214, 0.18, 0.31)
  marker.emissive.setHex(0x460307)
  const lens = (u: number, v: number, d: number) =>
    skin(mix(1.699, JOIN + 0.012, u), 0.394 + 0.025 * u + v * (0.012 + 0.013 * u), s, d)
  patch(g, 'Reflector return', f.seal, 16, 4, (u, v) => lens(u, v, 0.0015), s < 0)
  patch(
    g,
    'Reflector return',
    marker,
    16,
    4,
    (u, v) => lens(0.01 + 0.99 * u, 0.08 + 0.84 * v, 0.0028),
    s < 0,
  )
}
export function createTail(body: T.Group, f: Finish) {
  for (const s of [1, -1]) {
    returns(body, s, f)
    deck(body, f, s)
    grilles(body, s)
    diffuser(body, f, s)
    exhaust(body, s)
  }
  badge(body)
  plate(body, f)
  const tailLights = lamps(body, f)
  tailLights(false, false)
  return { tailLights }
}
