import * as T from 'three'
import {
  V,
  add,
  clamp,
  haloTexture,
  mat,
  mix,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  type Finish,
} from './geometry'
import { outer, deck, edgeZ, stepY } from './profile'
import { logo, wordmark } from './brand'
import type { Style } from './car'

// The leading edge is a wing. Its upper surface blends tangentially
// into the deck. The blue central section curls under to the front tray.
const JOIN = -1.805,
  WIDTH = 0.922,
  LAMP = 0.454
const crest = (z: number) => {
  const q = z / WIDTH
  return 0.416 + 0.061 * q + 0.052 * q ** 5
}
const bow = (z: number) => {
  const q = z / WIDTH
  return -2.232 + 0.145 * q * q + 0.235 * q ** 4
}
const stripe = (u: number) => 0.028 + 0.103 * (1 - clamp(u / 0.29)) ** 2.55
function crown(u: number, z: number, s: number) {
  const end = edgeZ(JOIN),
    start = Math.min(z, WIDTH)
  const base = bow(start),
    dx = JOIN - base
  const k = smooth(0.484, WIDTH, z)
  const target = z + (end - WIDTH) * k
  const h = deck(JOIN, target)
  const tangent = clamp((deck(JOIN + 0.001, target) - h) * 1000, -0.3, 1.2)
  const dz = Math.abs(z - LAMP)
  const barrel = 0.078 * (1 - smooth(0, 0.099, dz)) ** 0.81
  const from = crest(start)
  const t = 1 - u
  const c0 = mix(0.74, 0.99, k)
  const jet = barrel * (1 - clamp((dx * u) / 0.233)) ** 2.5
  const y = from + (h - from) * u * u * (3 - 2 * u) + dx * u * t * (t * c0 - u * tangent) + jet
  return V(base + dx * u, y, s * mix(z, target, u))
}
// The section starts down at the outer corner of the lower splitter and
// travels up along the throat. Columns are fraction, x, y, z and flange.
const LIP = [
  [0, -2.224, 0.092, 0.526, 0.0],
  [0.071, -2.202, 0.099, 0.615, 0.011],
  [0.157, -2.165, 0.119, 0.701, 0.027],
  [0.216, -2.135, 0.144, 0.74, 0.041],
  [0.28, -2.11, 0.179, 0.755, 0.047],
  [0.55, -2.012, 0.391, 0.792, 0.049],
  [0.62, -1.994, 0.42, 0.807, 0.05],
  [0.68, -1.969, 0.437, 0.836, 0.052],
  [0.782, -1.934, 0.451, 0.882, 0.03],
  [0.891, -1.897, 0.477, 0.906, 0.013],
  [1, bow(WIDTH), crest(WIDTH), WIDTH, 0],
]
function opening(v: number, s: number, inner = 0) {
  const w = spline(LIP, v, 4) * inner
  return V(spline(LIP, v, 1) + w * 0.041, spline(LIP, v, 2) + w * 0.25, s * (spline(LIP, v, 3) - w))
}
function cheek(u: number, v: number, s: number) {
  const p = opening(v, s)
  const endH = deck(JOIN, edgeZ(JOIN))
  const h = mix(stepY(JOIN), endH, v + 0.29 * Math.sin(PI * v) * v * (1 - v))
  const e = V(JOIN, h, s * outer(JOIN, h))
  const end = crown(u, WIDTH, s)
  const direct = p.lerp(e, u)
  const sin = Math.sin(PI * u)
  const f = smooth(0.75, 1, v)
  direct.y += (end.y - mix(crest(WIDTH), endH, u)) * f + 0.016 * sin * Math.sin(PI * v)
  direct.x -= 0.028 * sin * (1 - f) * (1 - v)
  direct.z += s * (1 - f) * sin * (0.025 + 0.051 * (1 - smooth(0, 0.422, v)))
  // Continue the arch tangent backwards over the join. Near the upper
  // shoulder the crown already controls the slope.
  const w = smooth(0.53, 1, u) * (1 - smooth(0.6, 0.93, v))
  if (w > 0) {
    const taper = (outer(JOIN + 0.002, direct.y) - outer(JOIN, direct.y)) / 0.002
    const continuation = outer(JOIN, direct.y) + clamp(taper, 0.11, 0.54) * (direct.x - JOIN)
    direct.z = mix(direct.z, s * continuation, w)
  }
  return direct
}
function plenum(t: number, v: number, s: number) {
  const z = 0.569 * t
  const p = V(bow(z), crest(z), s * z)
  const back = 0.064 + 0.163 * v
  const x = back * v + 0.011 * Math.sin(PI * v)
  const y = 0.131
  const lift = Math.sin(PI * v)
  return V(
    p.x + x * (1 + 0.36 * t * t) + 0.012 * t * lift,
    mix(p.y, y, v + 0.166 * v * (1 - v)) + lift * (0.016 - 0.009 * t * t),
    s * t * (0.569 - 0.224 * v - 0.018 * lift),
  )
}
function shelf(u: number, t: number, s: number) {
  const edge = opening(0, s)
  const z = 0.526 * t,
    h = 0.116 - 0.024 * smooth(0.406, 0.52, z)
  const x = mix(-2.17, -2.132, t * t) - 0.092 * smooth(0.394, 0.526, z)
  const p = V(x, h, s * z)
  const f = smooth(0.38, 0.526, z)
  p.x = mix(p.x, edge.x, t ** 24)
  p.y = mix(p.y, edge.y, t ** 24)
  const floor = V(JOIN, 0.127, s * t * (0.524 + 0.039 * f))
  return p.lerp(floor, u).add(V(0, -0.006 * Math.sin(PI * u), 0))
}
function buildNose(root: T.Group, f: Finish, s: number) {
  const { paint, accent, carbon } = f
  patch(root, 'Front centre stripe', accent, 48, 7, (u, v) => crown(u, stripe(u) * v, s), s > 0)
  patch(root, 'Clamshell', paint, 53, 124, (u, v) => crown(u, mix(stripe(u), WIDTH, v), s), s > 0)
  patch(
    root,
    'Deck return',
    paint,
    96,
    2,
    (u, v) => {
      const p = crown(1, mix(stripe(1), WIDTH, u), s)
      return p.add(V(0.004 * (2 * v - 1), -0.0008 + 0.0004 * (2 * v - 1), 0))
    },
    s < 0,
  )
  sweep(root, 'Bonnet seal', f.dark, 0.00138, (u) => V(JOIN, deck(JOIN, 0.585 * u), s * 0.585 * u))
  patch(
    root,
    'Headlamp recess',
    accent,
    28,
    3,
    (u, v) => {
      const z = LAMP + 0.099 * (2 * u - 1)
      const p = crown(0, z, s)
      p.y = mix(p.y, crest(z), v)
      return p
    },
    s < 0,
  )
  patch(root, 'Arch apron', paint, 44, 75, (u, v) => cheek(u, v, s), s < 0)
  patch(root, 'Carbon intake lip', carbon, 7, 80, (u, v) => opening(v, s, u), s > 0)
  patch(root, 'Recessed nose', accent, 59, 27, (u, v) => plenum(u, v, s), s < 0)
  patch(root, 'Intake undercut', accent, 29, 8, (u, v) => {
    const p = plenum(1, u, s)
    const end = V(JOIN, 0.557 - 0.43 * u, s * (0.55 - 0.19 * u))
    return p.lerp(end, v)
  })
  patch(root, 'Upper tunnel shell', accent, 45, 12, (u, v) => {
    const z = mix(0.569, WIDTH, u)
    const p = crown(0, z, s)
    p.y = crest(z)
    return p
      .lerp(V(JOIN, 0.557 + 0.005 * u, s * mix(0.55, 0.861, u)), v)
      .add(V(0, -0.019 * Math.sin(v * PI), 0))
  })
  patch(root, 'Lower front wing', accent, 38, 56, (u, t) => shelf(u, t, s), s > 0)
  patch(root, 'Intake ramp', accent, 40, 19, (u, v) => {
    const p = plenum(u, 1, s)
    return p.lerp(V(JOIN, 0.126, s * 0.36 * u), v).add(V(0, 0.016 * Math.sin(PI * v), 0))
  })
  patch(root, 'Air dam', paint, 68, 7, (u, v) => {
    const p = shelf(0, u, s)
    return p.add(V(-0.003 * Math.sin(PI * v), -0.017 * v, 0))
  })
  patch(root, 'Belly plate', carbon, 16, 40, (u, v) => shelf(u, v, s).add(V(0, -0.017, 0)), s < 0)
  patch(
    root,
    'Lower brake inlet',
    accent,
    36,
    23,
    (u, v) => {
      const edge = opening(0.234 * v, s, 1)
      const end = V(JOIN, 0.127 + 0.028 * v, s * (0.563 + 0.197 * v))
      return edge.lerp(end, u)
    },
    s > 0,
  )
  patch(
    root,
    'Brake inlet',
    accent,
    18,
    52,
    (u, v) => {
      const p = opening(0.234 + 0.766 * v, s, 1)
      return p.lerp(V(JOIN, 0.155 + 0.407 * v, s * (0.76 + 0.101 * v)), u)
    },
    s > 0,
  )
  patch(root, 'Undertray return', carbon, 32, 8, (u, v) => {
    const a = cheek(u, 0, s),
      b = shelf(u, 1, s)
    return a.lerp(b.add(V(0, -0.017, 0)), v)
  })
  patch(root, 'Mouth bevel', paint, 26, 3, (u, v) => {
    const p = opening(0.222 * u, s)
    return p.add(V(-0.001, -0.017 * v, 0.004 * s * v))
  })
  // Close the inside of the airbox where the chassis narrows behind it.
  patch(root, 'Airbox lining', carbon, 18, 5, (u, v) =>
    V(JOIN - 0.001, 0.114 + 0.197 * v, s * (0.447 * u)),
  )
  patch(root, 'Nose box', carbon, 42, 8, (u, v) => {
    const z = 0.862 * u
    return V(
      JOIN - 0.001,
      mix(0.31 - 0.141 * smooth(0.36, 0.47, z), deck(JOIN, z) - 0.0001, v),
      s * z,
    )
  })
  for (const t of [0.34, 0.674]) {
    patch(root, 'Brake duct stator', carbon, 6, 5, (u, v) => {
      return V(
        -1.962 + 0.171 * u - 0.017 * Math.sin(PI * v),
        0.116 + v * (0.408 + 0.048 * u),
        s * (0.417 + 0.23 * t + 0.037 * v),
      )
    })
  }
  sweep(root, 'Inlet trim', accent, 0.0027, (t) => opening(t, s, 0.98), 88)
  sweep(root, 'Apron lip', paint, 0.0024, (t) => opening(t, s), 88)
  for (const v of [0.24, 0.414, 0.551]) {
    sweep(root, 'Splitter fence', f.dark, 0.002, (t) => opening(v, s, t).add(V(-0.002, 0, 0)), 10)
  }
}
function surfaceLabel(
  name: string,
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const m = mat(0xfffeff, 0.32, 0.29)
  m.map = tex(w, h, draw)
  m.alphaTest = 0.37
  m.name = name
  return m
}
function lettering(root: T.Group, f: Finish) {
  const badge = surfaceLabel('Alpine • alloy monogram', 384, 292, (c) =>
    logo(c, 192, 146, 360, 'white'),
  )
  const letters = surfaceLabel('Alpine • raised lettering', 1024, 128, (c) =>
    wordmark(c, 512, 64, 1005, 'white'),
  )
  const mount = (u: number, v: number, h: number) => {
    const z = (u - 0.5) * 0.108
    return crown(0.014 + v * 0.16, Math.abs(z), Math.sign(z)).add(V(-h, h, 0))
  }
  const face = (u: number, v: number, h: number) => {
    const z = (u - 0.5) * 0.426
    return plenum(Math.abs(z) / 0.569, 0.168 - 0.156 * v, Math.sign(z)).add(V(-h, -0.25 * h, 0))
  }
  patch(root, 'Winged A', badge, 24, 12, (u, v) => mount(u, v, 0.002), false)
  patch(root, 'Nose wordmark', letters, 48, 6, (u, v) => face(u, v, 0.003), false)
  const shadow = letters.clone()
  shadow.name = 'Letter shadow'
  shadow.metalness = 0.146
  shadow.color.setHex(0x0a1524)
  patch(root, 'Lettering depth', shadow, 48, 6, (u, v) => face(u, v - 0.045, 0.001))
  const direction = surfaceLabel('Tow marker', 256, 94, (c) => {
    c.fillStyle = 'white'
    c.font = 'bold 56px Arial'
    c.textAlign = 'center'
    c.fillText('◀ TOW', 128, 67)
  })
  direction.metalness = 0.21
  patch(root, 'Rescue marking', direction, 12, 4, (u, v) =>
    shelf(0.045 + 0.107 * v, 0.149 + 0.163 * u, 1).add(V(0, 0.001, 0)),
  )
  const aluminium = mat(0xf34817, 0.31, 0.261)
  const recess = mat(0x831e04, 0.27, 0.37)
  const rim = (a: number, h: number, r: number) => {
    const x = Math.cos(PI * 2 * a),
      z = Math.sin(PI * 2 * a)
    return V(
      -2.136 + Math.sign(x) * Math.abs(x) ** 0.36 * r * 0.044,
      0.119 + h,
      Math.sign(z) * Math.abs(z) ** 0.36 * r * 0.065,
    )
  }
  for (const [i, j, h0, h1, m] of [
    [0, 0.7, 0.005, 0.005, recess],
    [0.7, 0.78, 0.005, 0.014, aluminium],
    [0.78, 1, 0.014, 0.014, aluminium],
    [1, 1.01, 0.014, -0.004, aluminium],
  ] as const)
    patch(root, 'Recovery pocket', m, 48, 3, (u, v) => rim(u, mix(h0, h1, v), mix(i, j, v)), false)
  const strap = (u: number, v: number) =>
    V(-2.176 + 0.011 * v, 0.131 - 0.029 * v, (u - 0.5) * 0.126)
  patch(root, 'Rescue tab', aluminium, 18, 6, strap)
  sweep(root, 'Tow pin', f.orange, 0.004, (t) => rim((t - 0.5) * 0.246 + 0.5, 0.008, 0.56))
}

function projector(
  root: T.Group,
  f: Finish,
  s: number,
  ring: T.Material,
  bar: T.Material,
  bright: T.Material,
) {
  const pivot = new T.Group()
  const center = V(bow(LAMP) - 0.008, crest(LAMP) - 0.003, s * LAMP)
  pivot.position.copy(center)
  const n = V(-1, 0.23, s * 0.315).normalize()
  const up = V(0.22, 1, 0).normalize()
  const x = up.cross(n).normalize()
  const y = n.clone().cross(x)
  pivot.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, n))
  root.add(pivot)
  const barrel = (r: number, z: number, m: T.Material, name: string, width = 0.006) => {
    const part = add(pivot, name, new T.CylinderGeometry(r, r, width, 58), m, 0, 0, z)
    part.rotateX(PI / 2)
  }
  barrel(0.084, -0.03, f.accent, 'Projector carrier', 0.071)
  barrel(0.082, 0.006, f.seal, 'Dipped beam housing')
  barrel(0.078, 0.009, f.chrome, 'Inner ring')
  barrel(0.074, 0.012, f.carbon, 'Woven optic')
  barrel(0.06, 0.014, f.seal, 'Parabolic recess')
  const jewel = mat(0x355573, 0.805, 0.122)
  jewel.name = 'Lens reflector'
  barrel(0.032, 0.016, jewel, 'Lens')
  for (const [r, t, h, m] of [
    [0.081, 0.002, 0.008, f.dark],
    [0.076, 0.003, 0.013, f.chrome],
    [0.069, 0.0085, 0.017, ring],
    [0.06, 0.0013, 0.017, f.chrome],
  ] as const)
    add(pivot, 'Circular headlamp bezel', new T.TorusGeometry(r, t, 10, 60), m, 0, 0, h)
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      const b = i * 0.014,
        a = j * 0.014 + 0.006 * (i % 2)
      if (Math.hypot(a, b) < 0.052)
        add(pivot, 'LED prism', new T.CircleGeometry(0.0053, 6), jewel, a, b, 0.018)
    }
  const visor = (u: number, v: number) => {
    const d = u * 2 - 1
    return V(0.081 * d, (v - 0.5) * 0.02 * Math.sqrt(1 - 0.15 * d * d), 0.031 - 0.003 * d * d)
  }
  patch(pivot, 'White guide bar', bar, 24, 3, visor)
  for (const v of [0, 1]) sweep(pivot, 'Guide rim', f.chrome, 0.001, (t) => visor(t, v), 22)
  const diagonal = new T.Group()
  diagonal.name = 'Endurance optics'
  diagonal.userData.dynamic = true
  pivot.add(diagonal)
  for (const a of [-PI / 4, PI / 4])
    add(
      diagonal,
      'Cross-light',
      new T.BoxGeometry(0.128, 0.013, 0.003),
      bright,
      0,
      0,
      0.029,
    ).rotation.z = a
  const road = new T.Group()
  road.userData.dynamic = true
  road.name = 'Running lights'
  // Retain this independent guide when the main beams are disabled.
  pivot.add(road)
  for (const m of [...pivot.children])
    if (m.name === 'White guide bar' || m.name === 'Guide rim') road.add(m)
  return { diagonal, road }
}
function ledBlade(root: T.Group, f: Finish, s: number, bar: T.Material) {
  const edge = (u: number, v: number) => {
    const z = mix(0.527, 0.921, u)
    const fin = 0.029 * smooth(0.31, 0.59, u) * (1 - smooth(0.773, 1, u))
    const width = 0.017 * (1 - 0.87 * smooth(0.86, 1, u)) + fin
    return V(bow(z) - 0.007 + 0.005 * v * v, crest(z) - 0.002 - width * v, s * z)
  }
  patch(root, 'Lateral LED', bar, 61, 8, edge, s > 0)
  sweep(root, 'Upper optical trim', f.dark, 0.0028, (t) => edge(t, 0))
  sweep(root, 'Blade undercarrier', f.seal, 0.003, (t) => edge(t, 1))
  patch(root, 'Wing tip lamp return', f.chrome, 46, 7, (u, v) => {
    const p = edge(u, 1)
    return p.lerp(V(p.x + 0.034, p.y - 0.004, p.z), v)
  })
}
function raceFences(group: T.Group, f: Finish, s: number, extra: boolean) {
  for (const j of extra ? [0, 1] : [0]) {
    const point = (u: number, v: number) => {
      const y = 0.239 + j * 0.207 + 0.14 * u * u
      const p = cheek(0.104 + u * 0.84, y, s)
      const shape = Math.sin(PI * u) ** 0.72 * v
      return p.add(V(-0.046 * shape, 0.024 * shape, s * 0.046 * shape))
    }
    patch(group, 'Forward dive plane', f.carbon, 40, 7, point, s < 0)
    sweep(group, 'Edge brightwork', extra ? f.accent : f.dark, 0.0028, (t) => point(t, 1))
  }
  const tip = (u: number, v: number) => {
    const p = shelf(0, u, s)
    p.y -= 0.017
    return p.add(V(-0.041 * v - 0.011 * smooth(0.42, 0.87, u) * v, -0.003 * v, 0))
  }
  patch(group, 'Split nose extension', f.carbon, 48, 10, tip)
  sweep(group, 'Splitter edge', f.accent, 0.0036, (t) => tip(t, 1))
}

export function createFront(body: T.Group, _car: T.Group, f: Finish) {
  const aero = new T.Group(),
    aero2 = new T.Group()
  body.add(aero, aero2)
  aero.name = 'Endurance aero'
  aero2.name = 'Twin winglets'
  aero.userData.dynamic = aero2.userData.dynamic = true
  const ring = mat(0xf5fcff, 0.264, 0.184),
    bar = mat(0xe3f5ff, 0.245, 0.224),
    main = mat(0xd9f3ff, 0.22, 0.22)
  ring.name = 'Projector signature'
  bar.name = 'Lateral light guides'
  main.name = 'Full beam'
  const shine = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const navy = mat(0x102338, 0.332, 0.331)
  const brass = mat(0xd49761, 0.332, 0.331)
  const lamps = [1, -1].map((s) => {
    for (const [part, ink] of [
      [aero, navy],
      [aero2, brass],
    ] as const) {
      patch(
        part,
        'Nose coachline',
        ink,
        64,
        3,
        (u, v) => {
          const z = stripe(u) + 0.007 + 0.0045 * v
          return crown(u, z, s).add(V(-0.001 * (1 - u), 0.002, 0))
        },
        s > 0,
      )
    }
    buildNose(body, f, s)
    raceFences(aero, f, s, false)
    raceFences(aero2, f, s, true)
    const lens = projector(body, f, s, ring, bar, main)
    ledBlade(body, f, s, bar)
    const halo = new T.Sprite(shine)
    halo.name = 'Projector bloom'
    halo.position.set(bow(LAMP) - 0.101, crest(LAMP) + 0.009, s * LAMP)
    halo.scale.setScalar(0.626)
    body.add(halo)
    return { ...lens, halo }
  })
  lettering(body, f)
  let mode: Style = 'plain'
  let activeLights = [false, false, false] as [boolean, boolean, boolean]
  function setStyle(style: Style) {
    mode = style
    aero.visible = style === 'gulf'
    aero2.visible = style === 'noir'
    ring.color.setHex(style === 'gulf' ? 0xff8121 : style === 'noir' ? 0xe9ba74 : 0xf4f9ff)
    lights(activeLights[0], false, activeLights[1], activeLights[2])
  }
  function lights(low: boolean, _brake = false, high = false, park = false) {
    activeLights = [low, high, park]
    const lit = low || high
    const tone = mode === 'gulf' ? 0xffba42 : mode === 'noir' ? 0xffdfb1 : 0xc2eaff
    ring.emissive.setHex(tone)
    ring.emissiveIntensity = lit ? 3.8 : park ? 1.6 : 0.41
    bar.emissive.setHex(tone)
    bar.emissiveIntensity = lit ? 3 : park ? 1.4 : 0.408
    main.emissive.setHex(tone)
    main.emissiveIntensity = lit ? 6 : 0.57
    shine.color.setHex(tone)
    shine.opacity = high ? 0.87 : low ? 0.58 : park ? 0.198 : 0
    for (const { diagonal, road, halo } of lamps) {
      diagonal.visible = mode === 'gulf' || high
      road.visible = !diagonal.visible
      halo.visible = lit || park
    }
  }
  setStyle('plain')
  return { setStyle, lights }
}
