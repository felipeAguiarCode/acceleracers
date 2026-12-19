import * as T from 'three'
import {
  V,
  PI,
  smooth,
  mix,
  spline,
  patch,
  sweep,
  mat,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { skin, FRONT, frontEdge, frontRidge, topY } from './body'

const R = PI / 2
const LOWER = 0.145
const SPLIT = 0.559
const NOSE = 'NA bumper'
const BOW = 'NA bow'
const LID = 'NA eyelid'
// Return the painted bumper skin, including the horizontal soft moulding.
// q is a normalized quadrant angle. d runs inwards from the visible skin.
const SECTION = [
  [LOWER, -1.855],
  [0.151, -1.88],
  [0.163, -1.895],
  [0.186, -1.914],
  [0.245, -1.937],
  [0.306, -1.953],
  [0.371, -1.968],
  [0.414, -1.973],
  [0.439, -1.972],
  [0.442, -1.968],
  [0.445, -1.965],
  [0.457, -1.969],
  [0.475, -1.966],
  [0.51, -1.954],
  [0.542, -1.93],
  [SPLIT, -1.911],
]
const radius = (y: number) => skin(FRONT, y, 1).z
const qAt = (z: number, y: number) => Math.asin(z / radius(y)) / R
const face = (q: number, y: number, s: number, d = 0) => {
  const ang = R * q
  const t = Math.cos(ang)
  const b = Math.sin(ang)
  const belt = smooth(0.434, 0.445, y) * smooth(0.456, 0.445, y)
  const front = spline(SECTION, y)
  const lower = smooth(0.307, 0.145, y) * smooth(1, 0.82, q) * (0.01 + 0.015 * Math.sin(ang) ** 3)
  return V(
    mix(front, FRONT, (1 - t) ** 1.66) + d * t,
    y + lower,
    s * b * (radius(y) - d - 0.0034 * belt * smooth(1, 0.806, q)),
  )
}
const strip = (s: number, z: number, y: number, d = 0) => face(qAt(z, y), y, s, d)
// At the wheel arch join the body's longitudinal derivative is not quite
// zero. Carry that normal into the bumper so a broad reflection stays intact.
function blendShoulder(panel: T.Mesh, nx: number, ny: number, s: number) {
  const p = panel.geometry.attributes.position
  const n = panel.geometry.attributes.normal
  const v = V(0, 0, 0)
  for (let row = 0; row <= ny; row++) {
    const end = row * (nx + 1) + nx
    const here = V(0, 0, 0).fromBufferAttribute(p, end)
    const a = V(0, 0, 0).fromBufferAttribute(p, row === 0 ? end : end - nx - 1)
    const b = V(0, 0, 0).fromBufferAttribute(p, row === ny ? end : end + nx + 1)
    const dx = 0.002
    const y = here.y + (topY(FRONT + dx) - topY(FRONT)) * smooth(0.475, 0.705, here.y)
    const next = skin(FRONT + dx, y, s)
    const tangent = b.sub(a).normalize()
    const ref = next.sub(here).cross(tangent).normalize()
    for (let k = 0; k <= 10; k++) {
      const i = end - k
      v.fromBufferAttribute(n, i)
      if (ref.dot(v) < 0) ref.negate()
      v.lerp(ref, 1 - smooth(0, 10, k)).normalize()
      n.setXYZ(i, v.x, v.y, v.z)
    }
  }
}
function intake(body: T.Group, f: Finish, s: number, shadow: T.Material) {
  const panel = (a: number, b: number, lo: number, hi: number, w: number, h: number) => {
    const part = patch(
      body,
      NOSE,
      f.paint,
      w,
      h,
      (u, v) => face(mix(a, b, u), mix(lo, hi, v), s),
      s < 0,
    )
    blendShoulder(part, w, h, s)
  }
  const left = 0.396
  panel(left, 1, LOWER, 0.402, 46, 25)
  panel(0, 1, 0.402, 0.483, 76, 26)
  panel(0, 1, 0.483, SPLIT, 76, 11)
  patch(body, 'Undertray', f.dark, 91, 3, (u, v) =>
    face(u, LOWER, s).lerp(V(FRONT, LOWER, radius(LOWER) * u * s), v),
  )
  // The continuously rounded smile is cut right through the valance. The
  // upper and lower rims have different curvature and taper into the duct.
  const atOpening = (a: number, b: number) => {
    const r = a * PI
    const z = 0.399 * Math.sin(r) ** 0.57 * (1 + 0.047 * Math.cos(r)) * (1 - 0.042 * b)
    const x = Math.cos(r)
    const h = 0.062 * Math.sign(x) * Math.abs(x) ** 0.674
    const y = 0.281 + h * (1 - 0.119 * b) + 0.025 * Math.sin(r) ** 3.1
    return [qAt(z, y), y]
  }
  const edge = (a: number, b: number) => {
    const [q, y] = atOpening(a, b)
    return face(q, y, s, 0.022 * b * b)
  }
  const outside = (v: number) => {
    if (v < 0.375) return [(left * v) / 0.375, 0.402]
    if (v < 0.625) return [left, mix(0.402, LOWER, (v - 0.375) / 0.25)]
    return [(left * (1 - v)) / 0.375, LOWER]
  }
  patch(
    body,
    NOSE,
    f.paint,
    96,
    14,
    (u, v) => {
      const [q, y] = atOpening(u, 0),
        [q1, y1] = outside(u)
      const lip = mix(0.019, 0.005, smooth(0.28, 0.515, u) * smooth(0.74, 0.515, u))
      return face(mix(q, q1, v), mix(y, y1, v), s, -lip * v * (1 - v) * (1 - v))
    },
    s < 0,
  )
  patch(body, NOSE, f.paint, 96, 8, (u, v) => edge(u, v), s > 0)
  const inside = (a: number, b: number) => {
    const p = edge(a, 1)
    return p.lerp(V(-1.775, p.y, 0.97 * p.z), b)
  }
  patch(body, 'Radiator shroud', shadow, 96, 3, inside)
  patch(body, 'Radiator back', shadow, 6, 3, (u, v) => V(-1.73, 0.188 + 0.199 * v, 0.43 * u * s))
  patch(body, 'Cooling core', shadow, 45, 3, (u, v) =>
    inside(u * 0.5, 1).lerp(inside(1 - u * 0.5, 1), v),
  )
  const fins = mat(0x34343c, 0.16, 0.54)
  fins.envMapIntensity = 0.32
  for (let i = 0; i < 41; i++) {
    const t = (i / 40) * 0.5
    const a = inside(t, 1)
    const b = inside(1 - t, 1)
    patch(body, 'Radiator fins', fins, 3, 1, (u, v) =>
      a
        .clone()
        .lerp(b, v)
        .add(V(-0.001 - 0.0028 * Math.sin(PI * u), 0, 0.0021 * s * u)),
    )
  }
  for (const z of [0.139, 0.297]) {
    patch(body, 'Intake support', f.dark, 10, 1, (u, v) =>
      V(
        -1.856 + 0.006 * Math.sin(u * 2 * PI),
        0.189 + 0.18 * v,
        s * (z + 0.004 * Math.cos(u * 2 * PI)),
      ),
    )
  }
  sweep(
    body,
    'Bumper return',
    mat(0x11090a, 0.19, 0.44),
    0.0012,
    (t) => face(t, 0.445, s, -0.0001),
    85,
  )
}

function createSignals(body: T.Group, f: Finish, s: number, clear: T.Material, amber: T.Material) {
  const bezel = mat(0x2f3138, 0.49, 0.24)
  const glass = mat(0xcdd3dd, 0.28, 0.096)
  glass.transparent = true
  glass.opacity = 0.19
  glass.depthWrite = false
  // Both sidelight shapes follow the bumper profile instead of flat lenses.
  const window = (side: boolean, u: number, v: number, scale: number, offset: number) => {
    const x = 2 * u - 1
    const h = (2 * v - 1) * Math.pow(Math.max(0, 1 - Math.abs(x) ** 5.4), 0.455)
    const d = (1 - h * h) * Math.sqrt(Math.max(0, 1 - x * x)) * 0.0062
    if (side) {
      return face(0.833 + 0.068 * x * scale, 0.406 + 0.019 * h * scale, s, -offset - d * 0.66)
    }
    const z = 0.516 + 0.146 * (x - 0.033 * h - 0.041 * x * h) * (1 + 0.456 * (scale - 1))
    const y = 0.519 - 0.001 * x + 0.032 * h * scale
    return strip(s, z, y, -d - offset)
  }
  for (const side of [true, false]) {
    const lens = (name: string, m: T.Material, k: number, d: number, a = 0, b = 1) => {
      patch(
        body,
        name,
        m,
        side ? 18 : 40,
        9,
        (u, v) => window(side, mix(a, b, (1 - Math.cos(u * PI)) * 0.5), v, k, d),
        s < 0,
      )
    }
    lens('Signal seal', f.seal, 1.113, 0.0008)
    lens('Luminous surround', bezel, 1.061, 0.0016)
    if (side) {
      lens('Side marker', amber, 1, 0.0031)
    } else {
      lens('Parking lamp', clear, 1, 0.0029)
      lens('Turn signal', amber, 0.886, 0.0046, 0.191, 0.741)
      for (const u of [0.198, 0.738])
        lens('Signal dividers', bezel, 0.913, 0.0052, u - 0.007, u + 0.007)
      for (const t of [0.087, 0.902])
        oval(
          body,
          'Lens mounting screw',
          bezel,
          window(false, t, 0.5, 1, 0.0041),
          0.0033,
          0.0041,
          0.004,
          12,
        )
      lens('Perspex', glass, 1, 0.0067)
    }
  }
}
function fluted(kind: 'head' | 'amber' | 'fog') {
  const round = kind === 'head',
    amber = kind === 'amber'
  const map = tex(768, round ? 768 : 384, (g) => {
    const h = round ? 768 : 384
    const stops = amber
      ? ['#4e1009', '#b5270b', '#dd4306', '#ff760c', '#fd7c11', '#c33009', '#9a1804', '#450e06']
      : ['#384154', '#a7adb4', '#858d99', '#d0d6d9', '#434a53', '#a7abb1', '#e3eaec', '#57616d']
    const background = g.createLinearGradient(0, 0, 0, h)
    stops.forEach((color, i) => background.addColorStop(i / (stops.length - 1), color))
    g.fillStyle = background
    g.fillRect(0, 0, 768, h)
    g.save()
    g.translate(384, h * 0.5)
    g.scale(round ? 1 : 1.85, 1)
    const lens = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.513)
    ;(amber
      ? ['#e77a24', '#fb7c13ab', '#ee6d1450', '#ff830915', '#56110728', '#dc541a21', '#3b08014c']
      : ['#666c72', '#e5edf28b', '#8e919b60', '#e5f3f214', '#222e3b85', '#f3f3f633', '#010e21ad']
    ).forEach((color, i) => lens.addColorStop(i / 6, color))
    g.globalAlpha = kind === 'fog' ? 0.29 : 1
    g.fillStyle = lens
    g.fillRect(-384, -h / 2, 768, h)
    g.restore()
    if (round) {
      const socket = g.createLinearGradient(0, 321, 0, 453)
      for (const [t, color] of [
        [0, '#3b4551'],
        [0.29, '#f1f2f2'],
        [0.55, '#a1a8ae'],
        [1, '#596274'],
      ] as const)
        socket.addColorStop(t, color)
      g.fillStyle = socket
      g.beginPath()
      g.ellipse(384, 384, 62, 64, 0, 0, 2 * PI)
      g.fill()
      g.fillStyle = '#fefffec7'
      g.fillRect(330, 352, 108, 12)
      g.fillStyle = '#222b3958'
      g.fillRect(347, 395, 74, 8)
    }
    for (let j = 0; j < h;) {
      const dh = amber ? 32 : round ? (j < 194 ? 74 : j < 420 ? 135 : j < 565 ? 53 : 103) : 120
      let x = 0
      while (x < 768) {
        const w = round ? (Math.abs(x - 384) < 184 ? 16 : 24) : amber ? 19 : 37
        const stripe = g.createLinearGradient(x, 0, x + w, 0)
        stripe.addColorStop(0, 'rgba(0,0,10,.49)')
        stripe.addColorStop(0.17, 'rgba(255,252,241,.33)')
        stripe.addColorStop(0.44, 'rgba(255,255,255,.08)')
        stripe.addColorStop(0.73, 'rgba(254,254,247,0)')
        stripe.addColorStop(0.95, 'rgba(8,11,13,.16)')
        g.fillStyle = stripe
        g.fillRect(x, j, w, dh)
        x += w
      }
      g.fillStyle = '#1719235e'
      g.fillRect(0, j, 768, 3)
      g.fillStyle = '#fdfdfd88'
      g.fillRect(0, j + 3, 768, 3)
      j += dh
    }
    if (round) {
      g.strokeStyle = '#f5f9fe99'
      g.lineWidth = 4
      for (const r of [351, 360, 374]) {
        g.beginPath()
        g.arc(384, 384, r, 0, 2 * PI)
        g.stroke()
      }
      g.fillStyle = '#e8eef6bc'
      g.font = 'bold 27px sans-serif'
      g.textAlign = 'center'
      g.fillText('STANLEY', 384, 126)
      g.font = 'bold 19px sans-serif'
      g.fillText('SEALED BEAM', 384, 685)
    }
  })
  const m = mat(amber ? 0xffeea0 : 0xd7dfe5, amber ? 0.11 : 0.34, amber ? 0.19 : 0.157)
  m.name = 'MX-5 • ' + kind + ' lens'
  m.map = map
  m.emissiveMap = map
  m.emissive.set(amber ? 0xff5a08 : 0xffe4ad)
  m.emissiveIntensity = amber ? 0.15 : 0.07
  return m
}
const INNER = 0.378,
  OUTER = 0.632
const HINGE_Y = 0.69,
  FULL = 0.92
const hinge = V(FRONT, HINGE_Y, 0)
const axis = V(0, 0, 1)
const lidSpan = (u: number) => mix(INNER, OUTER, u)
function leadingEdge(z: number, s: number) {
  const q = z / OUTER
  return V(-1.794 + 0.06 * q ** 3, 0.606 + 0.007 * q ** 4, s * z)
}
function surface(z: number, t: number, s: number) {
  const p = leadingEdge(z, s)
  const back = z <= 0.477 ? frontEdge((s * z) / 0.477) : frontRidge(s, (z - 0.477) / 0.155)
  const gap = back.y - p.y
  const rise = gap - (back.x - p.x) * mix(0.18, 0.218, z / OUTER)
  return p.lerp(back, t).add(V(0, rise * t * (1 - t), 0))
}
function frontSlice(z: number, t: number, s: number) {
  const p = strip(s, z, SPLIT)
  const target = leadingEdge(z, s)
  const dx = target.x - p.x,
    dy = target.y - p.y
  const start = ((p.x - strip(s, z, SPLIT - 0.0005).x) * dy) / 0.0005
  const end = dy * mix(3.061, 2.031, (z / OUTER) ** 1.43)
  p.lerp(target, t)
  p.x += t * (1 - t) * mix(start - dx, dx - end, t)
  return p
}
function wing(body: T.Group, f: Finish, s: number) {
  patch(body, BOW, f.paint, 66, 12, (u, v) => frontSlice(u * OUTER, v, s), s < 0)
  patch(body, BOW, f.paint, 32, 25, (u, v) => surface(u * INNER, v, s), s < 0)
  const outer = (u: number, v: number) => {
    const p = v < 0.335 ? frontSlice(OUTER, v / 0.335, s) : surface(OUTER, (v - 0.335) / 0.665, s)
    const q0 = qAt(OUTER, p.y)
    if (!Number.isFinite(q0) || q0 > 0.9998) return p
    const t0 = (1 - Math.cos(q0 * R)) ** 1.66
    const q = mix(q0, 1, u)
    const t = ((1 - Math.cos(q * R)) ** 1.66 - t0) / (1 - t0)
    const z = radius(p.y) * Math.sin(q * R)
    return V(mix(p.x, FRONT, t), p.y, z * s)
  }
  blendShoulder(patch(body, BOW, f.paint, 42, 47, outer, s < 0), 42, 47, s)
  sweep(body, 'Bonnet gap', f.seal, 0.0018, (t) => leadingEdge(t * OUTER, s))
  sweep(body, 'Bumper joint', f.seal, 0.0016, (t) => {
    const qc = qAt(OUTER, SPLIT)
    if (t < 0.4) {
      const q = t / 0.4
      return outer(((1 - (1 - q) ** 1.48) * (0.732 - qc)) / (1 - qc), 0.335 * (1 - q))
    }
    const r = (t - 0.4) / 0.6
    return face(mix(0.732, 0.813, r ** 1.13), mix(SPLIT, 0.445, r), s, -0.0005)
  })
  for (const j of [0, 1]) {
    sweep(body, 'Headlight aperture', f.seal, 0.0026, (t) => surface(lidSpan(j), t, s), 35)
    sweep(body, 'Headlight aperture', f.seal, 0.0024, (t) => surface(lidSpan(t), j, s), 35)
    patch(body, 'Headlight jamb', f.dark, 32, 2, (u, v) =>
      surface(lidSpan(j), u, s).add(V(0, -0.285 * v, 0)),
    )
    patch(body, 'Headlight jamb', f.dark, 32, 2, (u, v) =>
      surface(lidSpan(u), j, s).add(V(0, -0.27 * v, 0)),
    )
  }
  patch(body, 'Headlight bucket', f.seal, 2, 2, (u, v) =>
    V(mix(-1.797, FRONT, v), 0.419, s * lidSpan(u)),
  )
}
function popup(
  car: T.Group,
  f: Finish,
  s: number,
  head: T.Material,
  clear: T.Material,
  halo: T.Texture,
) {
  const group = new T.Group()
  group.name = s > 0 ? 'Popup_L' : 'Popup_R'
  group.userData.dynamic = true
  group.position.copy(hinge)
  car.add(group)
  const p = (u: number, v: number) => surface(lidSpan(0.007 + 0.986 * u), v, s).sub(hinge)
  const open = (u: number, v: number) => p(u, v).applyAxisAngle(axis, -FULL).add(hinge)
  const point = (a: T.Vector3) => a.clone().sub(hinge).applyAxisAngle(axis, FULL)
  patch(group, LID, f.paint, 32, 23, (u, v) => p(u, v), s < 0)
  patch(group, 'Cover lining', f.seal, 22, 6, (u, v) => p(u, v).add(V(0, -0.004, 0)))
  for (const e of [0, 1]) {
    patch(group, LID, f.paint, 38, 3, (u, v) => p(u, e).add(V(0, -0.004 * v, 0)))
    patch(group, LID, f.paint, 27, 3, (u, v) => p(e, u).add(V(0, -0.004 * v, 0)))
  }
  const trim = mat(0x202128, 0.085, 0.49)
  trim.name = 'Miata • headlamp bucket'
  const U = (t: number) => 0.022 + 0.956 * t
  const mask = (u: number, v: number) => {
    const edge = open(U(u), 0)
    const crown = open(U(u), 0.073)
    const base = V(-1.679 + 0.019 * (2 * u - 1) ** 4, 0.552, edge.z)
    const front = V(-1.701 + 0.011 * (2 * u - 1) ** 4, 0.774, edge.z)
    const t = smooth(0.7, 1, v)
    return base.lerp(front, v).lerp(crown, t)
  }
  patch(group, 'Light bezel', trim, 30, 22, (u, v) => point(mask(u, v)), s < 0)
  for (const e of [0, 1]) {
    const side = (u: number, v: number) => {
      const a = mask(e, v)
      const b = open(U(e), 0.899)
      const q = a.lerp(b, u)
      const roof = open(U(e), mix(0.073, 0.899, u))
      q.lerp(roof, u * smooth(0.7, 1, v))
      q.z += s * (e - 0.5) * 0.003 * Math.sin(PI * v)
      return q
    }
    patch(group, 'Retractor cheek', trim, 22, 12, (u, v) => point(side(u, v)))
    for (const u of [0.25, 0.602]) {
      const at = side(u, 0.731)
      at.z += s * (2 * e - 1) * 0.0007
      oval(group, 'Bezel screw flange', f.seal, point(at), 0.006, 0.006, 0.0016, 14)
      at.z += s * (2 * e - 1) * 0.0018
      oval(group, 'Bezel screw', f.dark, point(at), 0.0038, 0.0038, 0.0011, 12)
    }
  }
  const lens = (r: number, a: number, d: number) =>
    point(V(-1.714 - d, 0.735 + r * Math.sin(a), s * 0.505 + r * Math.cos(a)))
  const rim = (r: number, y: number, d: number, m: T.Material) => {
    sweep(group, 'Retaining ring', m, y, (u) => lens(r, 2 * PI * u, d), 61)
  }
  patch(group, 'Sealed beam casing', f.seal, 64, 4, (u, v) =>
    lens(0.101 - 0.003 * v, 2 * PI * u, -0.036 + 0.036 * v),
  )
  rim(0.099, 0.005, -0.002, trim)
  rim(0.0945, 0.0021, 0.0027, f.chrome)
  rim(0.09, 0.0033, 0.0026, f.dark)
  for (const [m, d] of [
    [head, 0.0031],
    [clear, 0.0046],
  ] as const) {
    const shell = patch(group, 'Sealed beam glass', m, 64, 10, (u, v) =>
      lens(0.089 * v, PI * 2 * u, d + 0.019 * (1 - v * v)),
    )
    const uv = shell.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const a = uv.getX(i) * 2 * PI
      const t = uv.getY(i)
      uv.setXY(i, 0.5 + 0.5 * t * Math.cos(a), 0.5 + 0.5 * t * Math.sin(a))
    }
  }
  const sp = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xffefc7,
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
    }),
  )
  sp.position.copy(lens(0, 0, 0.072))
  sp.scale.setScalar(0.628)
  sp.visible = false
  group.add(sp)
  return { group, sp }
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const head = fluted('head'),
    amber = fluted('amber'),
    clear = fluted('fog')
  const glass = mat(0xc4c9d2, 0.17, 0.099)
  glass.name = 'Sealed beam protective glass'
  glass.transparent = true
  glass.opacity = 0.094
  glass.depthWrite = false
  const shadow = new T.MeshBasicMaterial({ color: 0x0b0e14, side: T.DoubleSide })
  const halo = haloTexture()
  const lamps = [1, -1].map((s) => {
    intake(body, f, s, shadow)
    createSignals(body, f, s, clear, amber)
    wing(body, f, s)
    return popup(car, f, s, head, glass, halo)
  })
  let raised = 0,
    low = false,
    high = false
  function update() {
    for (const lamp of lamps) {
      lamp.group.rotation.z = -FULL * raised
      lamp.sp.visible = (high || low) && raised > 0.765
      lamp.sp.material.opacity = (high ? 0.79 : 0.43) * smooth(0.765, 1, raised)
    }
    head.emissiveIntensity = (high ? 5.3 : low ? 2.56 : 0) * smooth(0.61, 0.95, raised) + 0.12
  }
  function setPop(progress: number) {
    raised = progress
    update()
  }
  function setRace(on: boolean) {
    head.color.set(on ? 0xffcf54 : 0xeee9e8)
    head.emissive.set(on ? 0xffbf33 : 0xffe3ad)
    for (const { sp } of lamps) sp.material.color.set(on ? 0xffcb47 : 0xfff0d4)
  }
  function frontLights(dipped: boolean, main: boolean, parking: boolean) {
    low = dipped
    high = main
    clear.emissiveIntensity = parking ? 1.84 : low || high ? 0.61 : 0.1
    amber.emissiveIntensity = parking ? 0.83 : low || high ? 0.38 : 0.11
    update()
  }
  setRace(false)
  frontLights(false, false, false)
  return { setPop, frontLights, setRace }
}
