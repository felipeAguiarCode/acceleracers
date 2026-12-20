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
  const back = x - 0.021 * Math.min(1, a / 0.68) ** 2 - 0.063 * p
  const taper = q * q * (1.76 - 0.76 * q)
  const ang = 1.45 * smooth(0.655, OUT, a)
  return V(mix(back, JOIN, taper) + d * Math.cos(ang), y, s * (z + d * Math.sin(ang)))
}

// Straight, low horizontal cut-lines and a flat fold above the number plate.
const sillY = (a: number) => 0.546 - 0.017 * curve(a, 0.57, 0.866) + 0.053 * curve(a, 0.866, OUT)
const sillX = (a: number) => 2.091 - 0.025 * (1 - smooth(0.304, 0.362, a))
const splitY = (a: number) => 0.363 + 0.009 * curve(a, 0.375, 0.604) - 0.075 * curve(a, 0.817, OUT)
const upperY = (a: number) => 0.865 - 0.013 * a * a - 0.09 * curve(a, 0.839, OUT) ** 1.46
const browY = (a: number) =>
  0.822 - 0.009 * curve(a, 0.425, 0.771) - 0.088 * curve(a, 0.844, OUT) ** 1.5
const baseY = (a: number) => 0.696 + 0.005 * curve(a, 0.38, 0.858) - 0.027 * curve(a, 0.868, OUT)
const shroudX = (y: number) => 2.046 + (y - 0.69) * 0.178
const bumper = (s: number, a: number, t: number, d = 0) => {
  const y = mix(splitY(a), sillY(a) - 0.013, t)
  const x = mix(sillX(a) - 0.048, sillX(a), t) + 0.047 * t * (1 - t)
  return point(s, a, y, x, d)
}
const top = (s: number, a: number, t: number) => {
  const h = upperY(a)
  const p = point(s, a, h, 2.081)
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
  v.y -= 0.0075 * t * (1 - t) * 4 * (1 - smooth(0.601, 0.92, a))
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
      mix(shroudX(browY(a)) + 0.014 + 0.037 * curve(a, 0.9, OUT), 2.087, t),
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
  for (const a of [0.375]) {
    sweep(
      g,
      'Hatch seal',
      f.seal,
      0.0018,
      (t) => top(s, mix(0.589, a, t), t).add(V(0, 0.0004, 0)),
      26,
    )
    sweep(g, 'Hatch seal', f.seal, 0.0018, (t) => c(mix(0.352, a, t), t), 8)
  }
  sweep(g, 'Deck seal', f.seal, 0.0018, (t) => c(0.352 * t, 0.002), 22)
  // Reflected light along the two hard folds on the bumper.
  patch(g, 'Bumper', f.paint, 158, 9, (u, v) => bumper(s, OUT * u, v), s > 0)
  const ridge = (a: number) => point(s, a, sillY(a) - 0.005, sillX(a) + 0.001)
  const ledge = (a: number) => point(s, a, sillY(a), sillX(a) - 0.007)
  const recess = (a: number) => point(s, a, sillY(a) + 0.002, 2.023)
  for (const [a, b] of [
    [(a: number) => bumper(s, a, 1), ridge],
    [ridge, ledge],
    [ledge, recess],
  ]) {
    patch(g, 'Grille return', f.paint, 158, 2, (u, v) => a(u * OUT).lerp(b(u * OUT), v), s > 0)
  }

  const edge = (v: number) => mix(0.779, 0.918, v)
  for (const topPanel of [true, false]) {
    patch(
      g,
      'Corner',
      f.paint,
      22,
      10,
      (u, v) => {
        const a = mix(topPanel ? mix(0.918, 0.956, v) : edge(v), OUT, u)
        const underLamp = point(s, a, baseY(a), shroudX(baseY(a)) + 0.004)
        return topPanel ? underLamp.lerp(c(a, 0), v) : ledge(a).lerp(underLamp, v)
      },
      s > 0,
    )
  }
  sweep(g, 'Bumper parting line', f.seal, 0.0019, (t) => ledge(mix(0.779, OUT, t)), 24)
  sweep(g, 'Upper quarter seam', f.seal, 0.0018, (t) => c(mix(0.956, OUT, t), 0), 15)
  const sensor = mat(0x0c1015, 0.45, 0.43)
  for (const a of [0.408, 0.748]) {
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
    const r = 22,
      pitch = 1.58 * r
    for (let i = -1; i < 64; i++)
      for (let j = -1; j < 10; j++) {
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

  mesh.name = 'Gallardo • hex mesh'
  const vent = (u: number, v: number) => {
    const a = u * mix(0.779, 0.918, v)
    return point(s, a, mix(sillY(a) + 0.001, baseY(a), v), mix(2.024, 2.017, v))
  }
  const wall = mat(0x0e1012, 0.24, 0.34)
  patch(g, 'Hexagonal grille', mesh, 111, 9, vent, s > 0)
  patch(g, 'Upper grille lip', wall, 94, 2, (u, v) => {
    const a = u * 0.918
    return vent(u, 1).lerp(point(s, a, baseY(a), shroudX(baseY(a)) + 0.009), v)
  })
  patch(g, 'Angular grille jamb', wall, 12, 2, (u, v) => {
    const a = mix(0.779, 0.918, u)
    return vent(1, u).lerp(
      point(s, a, sillY(a), sillX(a) - 0.007).lerp(
        point(s, a, baseY(a), shroudX(baseY(a)) + 0.004),
        u,
      ),
      v,
    )
  })
  sweep(g, 'Grille bead', wall, 0.0045, (t) => vent(1, t).add(V(0.008, 0, 0)), 18)
}
function lamps(g: T.Group, f: Finish) {
  const housing = mat(0x12090f, 0.22, 0.24),
    lens = mat(0x700818, 0.25, 0.14),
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

    const lug = (v: number) => mix(0.352, 0.375, v)
    const end = (v: number) => mix(0.918, 0.956, v)
    const panel = (u: number, v: number, d: number) => {
      const a = lug(v) * u
      return lamp(a, mix(baseY(a), browY(a), v), d)
    }
    patch(g, 'Emblem panel', f.paint, 40, 4, (u, v) => panel(u, v, 0.008), s > 0)
    patch(g, 'Panel jamb', f.seal, 8, 2, (u, v) => panel(1, u, mix(-0.007, 0.009, v)))
    patch(g, 'Upper lip seal', f.seal, 40, 2, (u, v) => panel(u, 0, mix(-0.009, 0.011, v)))
    sweep(g, 'Boot seal', f.seal, 0.002, (t) => panel(t, 0.013, 0.009), 30)
    // The outer lamp wraps around the flank. Three guides sit inside a common red optic.
    const light = (u: number, v: number, d = 0) => {
      const a = mix(lug(v), end(v), u)
      return lamp(a, mix(baseY(a), browY(a), v), d)
    }
    patch(g, 'Lens carrier', housing, 52, 6, (u, v) => light(u, v), s > 0)
    patch(g, 'Rear light gasket', f.dark, 12, 2, (u, v) => light(1, u, mix(-0.022, 0.019, v)))
    patch(
      g,
      'Taillight',
      lens,
      52,
      6,
      (u, v) => light(0.019 + 0.964 * u, 0.045 + 0.902 * v, 0.0014),
      s > 0,
    )
    for (const i of [0, 1]) {
      sweep(g, 'Tail lamp seal', f.seal, 0.003, (t) => light(t, i, 0.001))
      sweep(g, 'Red prismatic rim', reflective, 0.0028, (t) =>
        light(0.026 + 0.946 * t, i ? 0.927 : 0.067, 0.004),
      )
    }
    const neutral = mat(0xa2acb1, 0.72, 0.25)
    neutral.name = 'Reverse lens'
    patch(
      g,
      'Reverse lamp reflector',
      neutral,
      40,
      3,
      (u, v) => light(0.047 + 0.787 * u, 0.742 + 0.134 * v, 0.003),
      s > 0,
    )
    for (let i = 0; i <= 32; i++) {
      const u = 0.049 + 0.02435 * i
      patch(
        g,
        'Prismatic ribs',
        f.chrome,
        2,
        2,
        (q, v) => light(u + 0.004 * q, 0.743 + 0.128 * v, 0.0036 + 0.0013 * Math.sin(PI * q)),
        s > 0,
      )
    }
    const guide = (a: number, b: number, y1: number, y2: number) => {
      const at = (t: number, d: number) => light(mix(a, b, t), mix(y1, y2, t), d)
      sweep(g, 'Lens reflector', reflective, 0.011, (t) => at(t, 0.003), 9)
      sweep(g, 'LED tube', led, 0.0079, (t) => at(t, 0.008), 9)
      sweep(g, 'LED filament', heart, 0.0026, (t) => at(t, 0.0146), 9)
      for (const j of [0, 1])
        oval(g, 'Light pipe lens', led, at(j, 0.008), 0.0079, 0.0079, 0.0079, 8)
      for (let i = 0; i < 5; i++)
        oval(g, 'Diode', heart, at((i + 0.46) / 5, 0.015), 0.002, 0.0037, 0.0037, 6)
    }
    for (let i = 0; i < 3; i++) {
      const a = [0.061, 0.315, 0.58][i],
        b = [0.292, 0.548, 0.873][i]
      const mid = mix(a, b, 0.626)
      guide(a, mid, 0.409, 0.409)
      guide(mid, b, 0.409, 0.62)
      guide(mid, b, 0.409, 0.183)
    }
    patch(
      g,
      'Outer prism',
      reflective,
      7,
      5,
      (u, v) => light(0.9 + 0.067 * u, 0.11 + 0.78 * v, 0.005),
      s > 0,
    )
    for (let i = 0; i < 7; i++) {
      sweep(
        g,
        'Side prism ridge',
        lens,
        0.002,
        (t) => light(0.91 + 0.05 * t, 0.17 + 0.107 * i, 0.007),
        5,
      )
    }
    const sprite = new T.Sprite(halo)
    sprite.position.copy(light(0.445, 0.41, 0.034))
    sprite.scale.set(0.59, 0.143, 1)
    sprite.name = 'Tail lamp bloom'
    g.add(sprite)
    const marker = (u: number, v: number, d = 0) =>
      bumper(s, mix(0.923, OUT, u), 0.418 + 0.141 * v + 0.04 * u, d)
    patch(g, 'Reflector holder', housing, 14, 2, (u, v) => marker(u, v, 0.0014), s > 0)
    patch(
      g,
      'Reflector',
      reflective,
      14,
      2,
      (u, v) => marker(0.017 + 0.978 * u, 0.063 + 0.864 * v, 0.0027),
      s > 0,
    )
    for (const [m, r, d] of [
      [housing, 0.0067, -0.002],
      [stop, 0.0047, 0.002],
    ] as const) {
      sweep(g, 'Central stop lamp', m, r, (t) => point(s, 0.196 * t, 0.8415, 2.086, d), 22)
    }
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
      const y = 0.728 + 0.056 * v + (d - 0.011)
      return point(u < 0.5 ? 1 : -1, Math.abs(0.5 - u) * 0.327, y, shroudX(y), d)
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
    const z = 0.612 + 0.129 * i,
      y = 0.255 - i * 0.001
    const mouth = (u: number, rad: number, t: number) => {
      const a = u * PI * 2,
        dy = rad * Math.cos(a),
        dz = rad * Math.sin(a)
      return V(2.061 - 0.018 * i + dy * 0.286 - dz * (0.115 + 0.148 * i) + t, y + dy, s * (z + dz))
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
  const graphite = mat(0x171a20, 0.35, 0.32)
  const edge = mat(0x2a2d33, 0.46, 0.27)
  graphite.name = 'Rear diffuser'
  const bridge = (a: number) =>
    point(s, a, splitY(a) - 0.013, 2.089 - 0.019 * curve(a, 0.406, 0.521))
  const shelf = (a: number) =>
    point(s, a, splitY(a) - 0.023, 2.076 - 0.036 * curve(a, 0.406, 0.521))
  const mouth = (a: number, v: number) => {
    const mid = smooth(0.487, 0.508, a) * smooth(0.864, 0.837, a)
    return point(
      s,
      a,
      mix(0.171 + 0.015 * curve(a, 0.515, 0.856), splitY(a) - 0.022, v),
      mix(1.99, 2.033, v) - 0.115 * mid,
    )
  }
  const hem = (a: number) => point(s, a, 0.155 + 0.019 * curve(a, 0.743, OUT), 2.034)
  const lip = (a: number) => point(s, a, 0.174 + 0.01 * curve(a, 0.819, OUT), 2.062)
  const lower = (a: number) => point(s, a, 0.136 + 0.038 * curve(a, 0.612, OUT), 1.877)
  for (const [a, b, m] of [
    [(a: number) => bumper(s, a, 0), bridge, f.paint],
    [bridge, shelf, edge],
    [shelf, (a: number) => mouth(a, 1), graphite],
    [(a: number) => mouth(a, 0), lip, graphite],
    [lip, hem, edge],
    [hem, lower, graphite],
  ] as const)
    patch(g, 'Valance', m, 126, 2, (u, v) => a(u * OUT).lerp(b(u * OUT), v), s < 0)
  patch(g, 'Exhaust pockets', f.seal, 162, 9, (u, v) => mouth(u * OUT, v), s > 0)
  patch(
    g,
    'Rear floor',
    graphite,
    63,
    3,
    (u, v) => lower(u * OUT).lerp(V(JOIN, mix(0.135, 0.174, curve(u, 0.802, 1)), s * u * 0.898), v),
    s < 0,
  )
  // The central wind tunnel and diverging vertical fences are closed solids.
  for (const a of [0.118, 0.272, 0.418, 0.503, 0.843]) {
    const out = a > 0.45
    const wall = (u: number, v: number, w: number) => {
      const x = mix(1.822, 2.035 + 0.038 * v, u)
      const y = mix(0.113 + 0.028 * u + 0.024 * Number(out), mix(0.171, out ? 0.347 : 0.335, u), v)
      return V(x, y, s * (a + 0.012 * w - 0.043 * (1 - u) + (out ? 0.014 : 0.002) * v))
    }
    for (const w of [0, 1]) patch(g, 'Diffuser blade', graphite, 5, 3, (u, v) => wall(u, v, w))
    for (const v of [0, 1]) patch(g, 'Blade foot', graphite, 5, 2, (u, w) => wall(u, v, w))
    patch(g, 'Blade leading edge', edge, 2, 4, (w, v) => wall(1, v, w))
    patch(g, 'Blade return', graphite, 2, 2, (w, v) => wall(0, v, w))
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.206 + 0.044 * i
    patch(g, 'Diffuser grille', graphite, 13, 3, (u, v) =>
      point(s, 0.454 * u, y + 0.009 * v, 2.012 + 0.016 * v),
    )
    patch(g, 'Grille relief', edge, 13, 2, (u, v) =>
      point(s, 0.454 * u, y + 0.008 + 0.004 * v, 2.029 + 0.002 * v),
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
    c.fillText('BO', 1467, 242)
    c.fillStyle = '#11141a'
    c.font = '500 275px Arial,sans-serif'
    c.fillText('LP', 334, 184, 335)
    c.fillText('560', 801, 184, 447)
    c.fillText('4', 1226, 184, 194)
    c.fillStyle = '#426d98'
    c.beginPath()
    c.arc(526, 82, 28, 0, 7)
    c.fill()
    c.strokeStyle = '#d9e4f4'
    c.lineWidth = 3
    c.stroke()
  })

  for (const s of [1, -1]) {
    patch(
      g,
      'Registration recess',
      recess,
      18,
      4,
      (u, v) => point(s, u * mix(0.279, 0.298, v), 0.374 + 0.143 * v, 2.046 + 0.031 * v),
      s > 0,
    )
    patch(g, 'Plate recess return', recess, 2, 2, (u, v) =>
      point(s, mix(0.279, 0.298, v), 0.374 + 0.143 * v, 2.046 + 0.031 * v - u * 0.035),
    )
  }
  const face = (u: number, v: number, d: number) =>
    V(2.057 + 0.027 * v + d, 0.389 + 0.115 * v, 0.523 * (0.5 - u))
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

  for (const s of [1, -1]) {
    add(g, 'Plate light', new T.BoxGeometry(0.013, 0.008, 0.052), f.dark, 2.073, 0.516, s * 0.116)
    add(
      g,
      'Plate lamp diffuser',
      new T.BoxGeometry(0.011, 0.004, 0.048),
      f.chrome,
      2.075,
      0.511,
      s * 0.116,
    )
  }
}
function returns(g: T.Group, s: number, f: Finish) {
  const arc = 1.28 + Math.sqrt(0.365 ** 2 - (0.501 - 0.33) ** 2)
  sweep(
    g,
    'Rear bumper seam',
    f.seal,
    0.00198,
    (t) => skin(mix(arc, JOIN, t), mix(0.501, sillY(OUT), t), s, 0.0014),
    34,
  )
  const edge = (t: number, v: number) => {
    const x = mix(1.645, JOIN + 0.004, t)
    return skin(x, mix(base(x), mix(0.247, splitY(OUT), t), v), s, 0.0019)
  }
  patch(g, 'Diffuser return', f.dark, 20, 20, edge, s < 0)
  patch(g, 'Rear arch hem', f.dark, 2, 12, (u, v) => edge(0, v).add(V(0, 0, -s * 0.021 * u)))
  patch(g, 'Arch floor', f.seal, 20, 3, (u, v) =>
    edge(u, 0).lerp(V(mix(1.645, JOIN, u), 0.145, s * 0.552), v),
  )
  const marker = mat(0x9c1214, 0.18, 0.31)
  marker.emissive.setHex(0x460307)
  const lens = (u: number, v: number, d: number) =>
    skin(mix(1.687, JOIN + 0.012, u), 0.377 + 0.036 * u + v * (0.021 + 0.016 * u), s, d)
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
