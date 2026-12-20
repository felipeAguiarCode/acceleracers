import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  V,
  mix,
  sweep,
  oval,
  mat,
  tex,
  PI,
  trace,
  patch,
  smooth,
  type Finish,
} from './geometry'
import { flank, shoulder } from './profile'
import type { Style } from './car'

export function plateMaterial(style: Style) {
  const plate = mat(0xffffff, 0.072, 0.52)
  const name = style === 'plain' ? 'VW 1967' : style === 'rally' ? 'OFP 857' : 'VW BLACK'
  plate.vertexColors = true
  plate.map = tex(1024, 512, (c) => {
    c.fillStyle = style === 'plain' ? '#101414' : style === 'rally' ? '#191a1c' : '#080a0c'
    c.fillRect(0, 0, 1024, 512)
    const ink = style === 'black' ? '#f2e4bf' : '#e9bd52'
    c.strokeStyle = ink
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(15, 15, 994, 482, 33)
    c.stroke()
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 71px Arial'
    c.fillText('C A L I F O R N I A', 512, 78, 623)
    c.save()
    c.translate(512, 299)
    c.font = '700 336px Arial'
    c.scale(907 / c.measureText(name).width, 1)
    // Small bevel on the raised numerals, preserved in exported textures.
    c.fillStyle = style === 'black' ? '#575344' : '#82541c'
    c.fillText(name, 0, 5)
    c.fillStyle = style === 'black' ? '#faf9ee' : '#fbec98'
    c.fillText(name, 0, -3)
    c.fillStyle = ink
    c.fillText(name, 0, 0)
    c.restore()
    c.font = '900 46px Arial'
    c.fillText('63', 932, 78)
    for (const x of [175, 849])
      for (const y of [52, 460]) {
        c.fillStyle = '#000'
        c.beginPath()
        c.arc(x, y, 16, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#c0c4c6'
        c.beginPath()
        c.arc(x, y, 10, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#343136'
        c.fillRect(x - 8, y - 1.5, 16, 3)
      }
  })
  plate.name = 'California • ' + name
  return plate
}

const TIP = -1.936,
  HINGE = -0.829
const ENDS = [-1, 1]
const shell = (x: number) => flank(x, shoulder(x))
// A single elliptical meridian carries the reflections from the tip into
// the scuttle. Each transverse station has a rolled lip and pressed bead.
const a0 = 0.051,
  a1 = 1.771
const angle = (v: number) => mix(a0, a1, v)
const at = (v: number) =>
  mix(TIP, HINGE, (Math.cos(a0) - Math.cos(angle(v))) / (Math.cos(a0) - Math.cos(a1)))
const opening = (v: number) => 0.199 + 0.198 * Math.sin(angle(v)) + 0.043 * v
function bonnet(u: number, v: number) {
  const x = at(v),
    z = u * opening(v),
    r = Math.abs(u)
  const roll = Math.sin(angle(v))
  const centre = 0.328 + 0.67 * roll
  const edge = 0.367 + 0.568 * roll + 0.012 * v
  const fold = smooth(0, 0.14, v) * smooth(1, 0.89, v)
  const bead =
    0.0032 * Math.exp(-(z * z) / 0.00058) +
    0.0034 * Math.exp(-(((r - 0.8) / 0.046) ** 2)) -
    0.0028 * Math.exp(-(((r - 0.864) / 0.04) ** 2))
  const crown = 0.58 * r ** 2 + 0.27 * r ** 4 + 0.15 * r ** 10
  const y = mix(centre, edge, crown) + bead * fold * roll
  const forward = (1 - r ** 2) * (0.024 + 0.019 * Math.sin(PI * v)) * (1 - v) ** 1.3
  return V(x - forward - bead * fold * Math.cos(angle(v)), y, z)
}
function cowl(u: number, t: number) {
  const a = bonnet(u, 1)
  const b = V(-0.68 - 0.038 * (1 - u * u), 0.909 + 0.034 * (1 - u * u), 0.616 * u)
  return a.lerp(b, t).add(V(0, 0.003 * Math.sin(t * PI), 0))
}
function sidepoint(x: number, y: number, s: number) {
  const wheelRadius = Math.hypot(x + 1.237, Math.max(0, y - 0.315))
  const tub = 1 - smooth(0.341, 0.378, wheelRadius)
  const z = flank(x, y)
  return V(x, y, s * mix(z, Math.min(0.514, z), tub))
}
function bay(body: T.Group, f: Finish) {
  // Continuous overlap behind the removable lid, including the pressed gutter.
  patch(body, 'Bonnet skin', f.paint, 96, 16, (u, t) => cowl(2 * u - 1, t))
  patch(body, 'Cowl base', f.dark, 56, 4, (u, t) => cowl(2 * u - 1, t).add(V(0, -0.024, 0)))
  patch(body, 'Bulkhead', f.paint, 56, 3, (u, t) =>
    bonnet(2 * u - 1, 1).lerp(V(-0.829, 0.213, (2 * u - 1) * 0.512), t),
  )
  const lower = (x: number) => 0.213 + 0.028 * smooth(-1.45, TIP, x)
  for (const s of ENDS) {
    patch(
      body,
      'Wheel apron',
      f.paint,
      124,
      48,
      (u, t) => {
        const x = mix(TIP, -0.68, u)
        return sidepoint(x, mix(lower(x), shoulder(x), t), s)
      },
      s < 0,
    )
    const apron = (v: number, w: number) => {
      const x = at(v)
      const p = bonnet(s, v).lerp(V(x, shoulder(x), s * shell(x)), w)
      p.y += (0.004 + 0.008 * Math.sin(PI * v)) * Math.sin(w * PI)
      return p
    }
    const belt = (t: number, u: number) => {
      const x = mix(-0.997, -0.68, t),
        y = 0.784 + 0.006 * x + 0.007 * u
      return V(x, y, s * (flank(x, y) + 0.002 + 0.005 * Math.sin(u * PI)))
    }
    patch(body, 'Quarter moulding', f.chrome, 32, 8, belt, s < 0)
    sweep(body, 'Quarter trim shadow', f.seal, 0.001, (t) => belt(t, 0))
    patch(body, 'Bonnet lip', f.paint, 96, 8, apron, s > 0)
    patch(
      body,
      'Cowl end',
      f.paint,
      25,
      12,
      (t, w) => {
        const x = mix(HINGE, -0.68, t)
        return cowl(s, t).lerp(V(x, shoulder(x), s * shell(x)), w)
      },
      s > 0,
    )
    patch(body, 'Gutter return', f.paint, 116, 4, (v, w) =>
      bonnet(s, v).add(V(0.007 * w, -0.042 * w, -s * 0.009 * w)),
    )
    sweep(body, 'Trunk seal', f.seal, 0.0055, (t) => bonnet(s, t).add(V(0.002, -0.007, -s * 0.004)))
    sweep(body, 'Cowl seam', f.seal, 0.0029, (t) => bonnet(s, t))
    const wall = (v: number, t: number) => {
      const p = bonnet(s, v)
      return p.lerp(V(p.x, lower(p.x), s * (flank(p.x, lower(p.x)) - 0.068)), t)
    }
    patch(body, 'Luggage side', f.paint, 70, 6, wall, s < 0)
    for (const j of [0.18, 0.325, 0.63]) {
      const p = bonnet(s, j)
      oval(
        body,
        'Bonnet stop',
        f.seal,
        p.clone().add(V(0, -0.016, -s * 0.004)),
        0.009,
        0.006,
        0.009,
        16,
      )
    }
    patch(body, 'Nose corner', f.paint, 14, 24, (w, t) => {
      const y = mix(lower(TIP), shoulder(TIP), t)
      return V(TIP, y, s * flank(TIP, y)).lerp(
        V(TIP, mix(lower(TIP), bonnet(1, 0).y, t), s * opening(0)),
        w,
      )
    })
  }
  patch(body, 'Front apron', f.paint, 56, 17, (u, w) => {
    const t = u * 2 - 1
    const p = bonnet(t, 0)
    return p
      .lerp(V(TIP + 0.049 * (1 - t * t), lower(TIP) - 0.036 * (1 - t * t), opening(0) * t), w)
      .add(V(-0.007 * Math.sin(PI * w), 0, 0))
  })
  sweep(body, 'Front weatherstrip', f.seal, 0.004, (t) => bonnet(2 * t - 1, 0))
  sweep(body, 'Rear weatherstrip', f.seal, 0.004, (t) => bonnet(2 * t - 1, 1))
  patch(body, 'Spare wheel firewall', f.dark, 56, 6, (u, v) =>
    V(-1.872 + 0.021 * v, mix(0.215, 0.404, v), (2 * u - 1) * 0.352),
  )
  patch(body, 'Trunk undertray', f.seal, 42, 5, (u, v) => {
    const x = mix(TIP + 0.046, -0.69, u)
    return V(x, 0.222, (2 * v - 1) * Math.min(flank(x, 0.23), 0.492))
  })
}
function round(
  g: T.Group,
  name: string,
  m: T.Material,
  p: T.Vector3,
  x: number,
  y: number,
  z: number,
  r = 0.006,
) {
  return add(g, name, new RoundedBoxGeometry(x, y, z, 3, r), m, p.x, p.y, p.z)
}
function wipers(body: T.Group, f: Finish, bright: T.Material) {
  for (const s of ENDS) {
    const spindle = cowl(s > 0 ? 0.779 : -0.185, 0.767)
    oval(body, 'Wiper base', f.seal, spindle, 0.017, 0.009, 0.016, 18)
    const p = spindle.clone().add(V(0, 0.011, 0))
    oval(body, 'Wiper nut', bright, p, 0.011, 0.011, 0.011, 16)
    const point = (q: number) => {
      const t = 0.098 + 0.019 * q
      const u = ((s > 0 ? 0.234 : -0.315) + q * 0.178) / mix(0.616, 0.545, t)
      const base = V(-0.68 - 0.038 * (1 - u * u), 0.909 + 0.034 * (1 - u * u), 0.616 * u)
      const peak = V(-0.417, 1.417 - 0.055 * (0.42 * u * u + 0.58 * u ** 6), 0.545 * u)
      return base.lerp(peak, t).add(V(-0.005, 0.003, 0))
    }
    const blade = point(0).add(V(-0.018, 0.011, 0))
    trace(
      body,
      'Wiper arm',
      bright,
      0.0041,
      [
        p,
        p.clone().add(V(0.008, 0.015, -0.032)),
        blade.clone().add(V(-0.009, -0.008, 0.067)),
        blade,
      ],
      10,
    )
    sweep(body, 'Rubber blade', f.seal, 0.0043, (u) => point(2 * u - 1), 22)
    sweep(
      body,
      'Wiper frame',
      bright,
      0.0032,
      (u) => point(1.62 * u - 0.81).add(V(-0.018 * (1 - (2 * u - 1) ** 2), 0.011, 0)),
      24,
    )
    for (const e of ENDS)
      sweep(
        body,
        'Blade spring',
        bright,
        0.003,
        (t) =>
          point(e * 0.66 + 0.224 * (2 * t - 1)).add(
            V(-0.011 * Math.sin(PI * t), 0.009 * Math.sin(PI * t), 0),
          ),
        11,
      )
  }
}

function frontBumper(body: T.Group, f: Finish, shine: T.Material) {
  // The bumper is a rolled crescent plate, with a separate guard rail held
  // by the overriders. Keep the horizontal tube below the sealed beams.
  const edge = (z: number) => {
    const t = z / 0.764
    return -2.019 + 0.108 * t * t + 0.112 * t ** 12
  }
  const blade = (t: number, v: number) => {
    const a = (v - 0.5) * PI
    const end = (2 * v - 1) ** 6
    const z = (2 * t - 1) * (0.764 - 0.023 * end)
    return V(
      edge(z) + 0.022 * (1 - Math.cos(a)) + 0.012 * Math.sin(a) ** 8,
      0.333 + 0.049 * Math.sin(a) + 0.009 * (z / 0.764) ** 4,
      z,
    )
  }
  patch(body, 'Front bumper blade', shine, 171, 24, blade)
  for (const v of [0, 1]) {
    sweep(body, 'Rolled bumper lip', shine, 0.0034, (t) => blade(t, v), 117)
    patch(body, 'Folded bumper edge', shine, 113, 4, (t, k) =>
      blade(t, v).add(V(0.008 * k, (v === 0 ? 1 : -1) * 0.005 * k, 0)),
    )
    patch(body, 'Bumper end', shine, 18, 4, (t, k) =>
      blade(v, t).add(V(0.018 * k, 0, (1 - 2 * v) * 0.013 * k * k)),
    )
  }
  for (const s of ENDS) {
    const x = edge(0.393),
      z = s * 0.393
    const shoe = round(
      body,
      'Bumper mount',
      f.dark,
      V(-1.875, 0.338, s * 0.373),
      0.212,
      0.042,
      0.029,
      0.008,
    )
    shoe.rotation.y = -s * 0.18
    const slot = round(
      body,
      'Mount grommet',
      f.seal,
      V(-1.914, 0.341, s * 0.379),
      0.045,
      0.06,
      0.039,
      0.009,
    )
    slot.rotation.y = -s * 0.18
    // Pressed-steel overriders have a broad nose, rolled sides and
    // semicircular caps. Their outer shoulders wrap around the rail.
    const tusk = (t: number, v: number) => {
      const u = (2 * v - 1) * PI
      const y = 0.258 + 0.297 * t
      const q = Math.max(0, 1 - Math.min(t / 0.079, (1 - t) / 0.088))
      const a = Math.sqrt(Math.max(0, 1 - q * q))
      const ca = Math.cos(u),
        sa = Math.sin(u)
      const w = 0.024 + 0.0031 * Math.cos(2 * t * PI)
      return V(
        x - 0.016 + 0.013 * (2 * t - 1) ** 2 - 0.035 * ca * (1 + 0.21 * sa * sa) * a,
        y,
        z + w * sa * (1 + 0.25 * ca * ca) * a,
      )
    }
    patch(body, 'Bumper overrider', shine, 62, 36, tusk)
    for (const j of [0.366, 0.419]) {
      oval(body, 'Rail collar', shine, V(edge(j) - 0.004, 0.476, s * j), 0.018, 0.018, 0.007, 20)
    }
    for (const j of [0.233, 0.362, 0.558]) {
      oval(body, 'Coach bolt', shine, V(edge(j), 0.336, s * j), 0.005, 0.0095, 0.0095, 16)
    }
    const p = (z: number, y: number) => V(edge(z) - 0.004, y, z * s)
    trace(
      body,
      'Corner return',
      shine,
      0.016,
      [
        p(0.584, 0.476),
        p(0.618, 0.476),
        p(0.657, 0.472),
        p(0.688, 0.456),
        p(0.704, 0.431),
        p(0.714, 0.394),
        V(edge(0.717) + 0.023, 0.387, 0.717 * s),
      ],
      14,
      false,
      36,
    )
    oval(
      body,
      'Rail foot',
      shine,
      V(edge(0.717) + 0.018, 0.389, 0.717 * s),
      0.026,
      0.015,
      0.025,
      22,
    )
  }
  trace(
    body,
    'Bumper guard rail',
    shine,
    0.016,
    Array.from({ length: 45 }, (_, i) => {
      const z = mix(-0.585, 0.585, i / 44)
      return V(edge(z) - 0.004, 0.476, z)
    }),
    16,
    false,
    66,
  )
  round(body, 'Plate plinth', f.dark, V(-2.037, 0.383, 0), 0.008, 0.162, 0.317, 0.004)
  round(body, 'Plate edge', shine, V(-2.042, 0.383, 0), 0.006, 0.159, 0.312, 0.0025)
  const plates = {
    plain: plateMaterial('plain'),
    rally: plateMaterial('rally'),
    black: plateMaterial('black'),
  }
  const face = add(
    body,
    'Front registration',
    new T.PlaneGeometry(0.305, 0.1525),
    plates.plain,
    -2.046,
    0.383,
    0,
  )
  face.rotation.y = -PI / 2
  face.userData.dynamic = true
  for (const s of ENDS)
    trace(body, 'License clip', f.dark, 0.004, [
      V(-2.047, 0.444, 0.099 * s),
      V(-2.042, 0.482, 0.099 * s),
      V(-2.026, 0.496, 0.099 * s),
      V(-2.006, 0.484, 0.099 * s),
      V(-2.006, 0.466, 0.099 * s),
    ])
  return (style: Style) => (face.material = plates[style])
}

function bonnetHandle(g: T.Group, f: Finish, shine: T.Material) {
  const normal = (v: number) => {
    const d = bonnet(0, v + 0.0003).sub(bonnet(0, v - 0.0003))
    return V(-d.y, d.x, 0).normalize()
  }
  const head = (v: number, h: number) => bonnet(0, v).addScaledVector(normal(v), h)
  const lo = 0.109,
    hi = 0.262
  for (const t of [lo, hi]) {
    const a = Math.atan2(normal(t).y, -normal(t).x)
    oval(g, 'Handle gasket', f.seal, head(t, 0.002), 0.005, 0.023, 0.014, 24).rotation.z = -a
    oval(g, 'Handle escutcheon', shine, head(t, 0.007), 0.009, 0.022, 0.013, 24).rotation.z = -a
  }
  trace(
    g,
    'Luggage bonnet handle',
    shine,
    0.0097,
    [
      head(lo, 0.005),
      head(lo, 0.034),
      head(lo + 0.02, 0.043),
      head(0.198, 0.041),
      head(hi - 0.015, 0.026),
      head(hi, 0.011),
    ],
    16,
    false,
    44,
  )
  oval(g, 'Bonnet release', f.dark, head(lo, 0.038), 0.009, 0.014, 0.011, 24).rotation.z = -0.387
  oval(g, 'Catch button', shine, head(lo, 0.044), 0.009, 0.01, 0.009, 24).rotation.z = -0.387
  const strip = new T.Group()
  strip.name = 'Hood moulding'
  strip.userData.dynamic = true
  g.add(strip)
  patch(
    strip,
    'Centre trim',
    shine,
    96,
    12,
    (t, v) => {
      const a = (v - 0.5) * PI
      const u = mix(0.277, 0.902, t)
      const p = head(u, 0.0005 + 0.0042 * Math.cos(a))
      p.z = 0.0077 * Math.sin(a)
      return p
    },
    true,
  )
  const logo = new T.Group()
  strip.add(logo)
  logo.position.copy(head(0.94, 0.007))
  const n = normal(0.94)
  logo.rotation.z = Math.atan2(-n.x, n.y)
  const circle = (name: string, m: T.Material, r: number, h: number) => {
    add(logo, name, new T.CylinderGeometry(r, r, h, 46), m, 0, 0, 0)
  }
  circle('Badge rim', shine, 0.045, 0.006)
  circle('Badge ground', f.dark, 0.041, 0.007)
  add(
    logo,
    'Wolfsburg badge',
    new T.TorusGeometry(0.041, 0.003, 12, 68),
    shine,
    0,
    0.004,
    0,
  ).rotation.x = PI / 2
  const lines = [
    [
      [0.72, -0.69],
      [0.051, -0.087],
      [0.051, 0.087],
      [0.72, 0.69],
    ],
    [
      [0.312, -0.922],
      [-0.835, -0.485],
      [-0.108, -0.011],
      [-0.835, 0.485],
      [0.312, 0.922],
    ],
  ]
  for (const path of lines) {
    for (let i = 1; i < path.length; i++) {
      const a = V(path[i - 1][0] * 0.041, 0.005, path[i - 1][1] * 0.041),
        b = V(path[i][0] * 0.041, 0.005, path[i][1] * 0.041)
      sweep(logo, 'VW monogram', shine, 0.003, (u) => a.clone().lerp(b, u), 4)
    }
  }
  return strip
}
function hinges(body: T.Group, door: T.Group, f: Finish) {
  for (const s of ENDS) {
    const z = 0.343 * s
    oval(body, 'Hinge base', f.dark, V(-0.805, 0.924, z), 0.019, 0.023, 0.037, 24)
    add(
      body,
      'Luggage hinge',
      new T.CylinderGeometry(0.013, 0.013, 0.06, 24),
      f.chrome,
      -0.81,
      0.95,
      z,
    ).rotation.x = PI / 2
    trace(
      door,
      'Bonnet hinge arm',
      f.paint,
      0.011,
      [
        V(-0.805, 0.95, z),
        V(-0.811, 0.934, z),
        V(-0.874, 0.921, z),
        V(-0.969, 0.926, z),
        bonnet(s * 0.816, 0.893).add(V(0, -0.006, 0)),
      ],
      12,
      false,
      32,
    )
    const points = []
    for (let i = 0; i <= 145; i++) {
      const u = (PI * 2 * i) / 12
      points.push(
        V(
          -0.839 - 0.011 * Math.cos(u),
          0.937 + 0.011 * Math.sin(u),
          z + s * mix(0.009, 0.055, i / 145),
        ),
      )
    }
    trace(door, 'Torsion spring', f.dark, 0.0022, points, 5, false, 172)
    sweep(
      door,
      'Reinforcing rib',
      f.paint,
      0.009,
      (t) => bonnet(s * 0.823, t * 0.851 + 0.112).add(V(0.016 * (1 - t), -0.021 * t - 0.006, 0)),
      60,
    )
  }
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const bright = mat(0xecebea, 0.972, 0.109)
  bright.name = 'Nose • bright trim'
  const stem = mat(0xb7babd, 0.856, 0.255)
  stem.name = 'Wiper arms'
  bay(body, f)
  wipers(body, f, stem)
  const setPlate = frontBumper(body, f, bright)
  const hinge = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(-0.811, 0.969, 0)
  const door = new T.Group()
  door.name = 'Luggage bonnet'
  door.position.copy(hinge.position).negate()
  hinge.add(door)
  car.add(hinge)
  patch(door, 'Bonnet skin', f.paint, 104, 114, (u, v) => bonnet(2 * u - 1, v))
  patch(
    door,
    'Pressed inner bonnet',
    f.paint,
    48,
    58,
    (u, v) => bonnet(2 * u - 1, v).add(V(0.006 * (1 - v), -0.005 * v - 0.001, 0)),
    true,
  )
  for (const i of [0, 1]) {
    patch(door, 'Bonnet seam', f.paint, 78, 2, (t, v) =>
      bonnet(2 * i - 1, t).addScaledVector(V(0.006 * (1 - t), -0.005 * t - 0.001, 0), v),
    )
    patch(door, 'Bonnet bottom flange', f.paint, 46, 2, (t, v) =>
      bonnet(2 * t - 1, i).addScaledVector(V(0.006 * (1 - i), -0.005 * i - 0.001, 0), v),
    )
    sweep(
      door,
      'Lower pressing',
      f.paint,
      0.006,
      (t) =>
        bonnet((2 * t - 1) * 0.815, i === 0 ? 0.114 : 0.917).add(
          V(i ? 0.001 : 0.016, i ? -0.017 : -0.009, 0),
        ),
      44,
    )
  }
  hinges(body, door, f)
  const spine = bonnetHandle(door, f, bright)
  function setStyle(style: Style) {
    setPlate(style)
    bright.color.setHex(style === 'black' ? 0x616674 : 0xecebea)
    bright.roughness = style === 'black' ? 0.197 : 0.109
    stem.color.setHex(style === 'black' ? 0x343a44 : 0xb7babd)
    spine.visible = style !== 'rally'
  }
  function openTrunk(t: number) {
    hinge.rotation.z = -1.11 * t
  }
  setStyle('plain')
  return { openTrunk, setStyle }
}
