import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  add,
  mat,
  mix,
  patch,
  sweep,
  smooth,
  spline,
  tex,
  trace,
  type Finish,
} from './geometry'
import { topY, topZ, flank } from './body'
import type { Style } from './car'

const SIDES = [1, -1]
const PROFILE = [
  [0.106, 2.145],
  [0.13, 2.196],
  [0.15, 2.225],
  [0.159, 2.243],
  [0.166, 2.245],
  [0.173, 2.21],
  [0.188, 2.198],
  [0.226, 2.211],
  [0.278, 2.222],
  [0.304, 2.227],
  [0.314, 2.225],
  [0.326, 2.215],
  [0.345, 2.214],
  [0.401, 2.227],
  [0.414, 2.229],
  [0.42, 2.242],
  [0.432, 2.25],
  [0.464, 2.254],
  [0.478, 2.252],
  [0.488, 2.246],
  [0.493, 2.232],
  [0.499, 2.228],
  [0.51, 2.219],
  [0.517, 2.206],
  [0.523, 2.173],
  [0.526, 2.14],
  [0.531, 2.135],
  [0.538, 2.135],
  [0.548, 2.142],
  [0.604, 2.149],
  [0.705, 2.163],
  [0.803, 2.172],
  [0.847, 2.177],
  [0.873, 2.182],
  [0.884, 2.178],
  [0.887, 2.166],
]
const CUT = 0.58
const EDGE = 0.99
const TOP = 0.887
const SEAM = 0.532

const lidCut = (y: number) =>
  CUT - 0.084 * smooth(0.858, 0.532, y) - 0.032 * (1 - smooth(0.532, 0.574, y))
function surface(s: number, u: number, y: number, offset = 0) {
  const crown = 0.017 * (1 - Math.min(1, u / 0.883) ** 2) * smooth(0.736, TOP, y)
  const stretch = 0.636 - 0.055 * smooth(0.763, TOP, y)
  const groove =
    0.042 *
    smooth(0.549, 0.574, y) *
    (1 - smooth(0.736, 0.769, y)) *
    (1 - smooth(0.285, 0.327, u - 0.1 * (y - 0.63)))
  const base = spline(PROFILE, y)
  const bend = 0.03
  if (u <= stretch) return V(base - bend * (u / stretch) ** 2 + offset - groove, y + crown, s * u)
  const t = (u - stretch) / (EDGE - stretch)
  const a = 0.5 * PI * t
  const x = mix(1.98, base - bend, Math.cos(a)) - 0.013 * Math.sin(a * 2)
  const z = mix(stretch, flank(1.98, y), Math.sin(a))
  return V(x + offset * Math.cos(a), y + crown, s * (z + offset * Math.sin(a)))
}

function deck(s: number, u: number, v: number) {
  const r = u <= CUT ? (0.72 * u) / CUT : 0.72 + (0.28 * (u - CUT)) / (EDGE - CUT)
  const start = 1.527 + 0.058 * (1 - r * r)
  const end = surface(s, u, TOP)
  const x = mix(start, end.x, v)
  const p = Math.min(x - 0.058 * (1 - r * r) * (1 - v) ** 3, 1.98)
  const endH = topY(p) + (0.018 - 0.001 * v) * (1 - r * r)
  const point = V(x, endH, s * topZ(p) * r)
  return point.addScaledVector(
    V(0, end.y - TOP - 0.017 * (1 - r * r), end.z - s * topZ(1.98) * r),
    smooth(0, 1, v),
  )
}

function dynamic(parent: T.Group, name: string) {
  const group = new T.Group()
  group.name = name
  group.userData.dynamic = true
  parent.add(group)
  return group
}

function sheet(
  parent: T.Group,
  name: string,
  m: T.Material,
  points: number[][],
  z: number,
  width: number,
  bevel = 0.002,
) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  shape.closePath()
  return add(
    parent,
    name,
    new T.ExtrudeGeometry(shape, {
      depth: width,
      bevelSegments: 2,
      bevelSize: bevel,
      bevelThickness: bevel,
    }),
    m,
    0,
    0,
    z - width / 2,
  )
}

function tailLampMaterial(red: boolean, reverse: boolean) {
  const lens = mat(0xffffff, 0.34, 0.202)
  lens.name = red
    ? reverse
      ? 'Tail position lenses'
      : 'Brake light lenses'
    : reverse
      ? 'Reversing lenses'
      : 'Rear indicators'
  lens.map = tex(512, 192, (ctx) => {
    const base = ctx.createLinearGradient(0, 0, 0, 192)
    const colors = red
      ? ['#64000b', '#d20014', '#ab0015', '#5c0011', '#f21821', '#960014', '#bf0315', '#780111']
      : ['#454750', '#e4e3de', '#9c9997', '#535762', '#d5e0ec', '#9598a0', '#e7eaec', '#626574']
    colors.forEach((c, i) => base.addColorStop(i / 7, c))
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 512, 192)
    const lamps = reverse ? [233] : red ? [83, 245, 397] : [289]
    ctx.globalAlpha = red ? 0.53 : 0.44
    for (const x of lamps) {
      const r = reverse ? 171 : 82
      const g = ctx.createRadialGradient(x - 10, 99, 0, x, 104, r)
      g.addColorStop(0, red ? '#ff8661' : '#ffffff')
      g.addColorStop(0.23, red ? '#ed0e15' : reverse ? '#b2b5b6' : '#fbc49e')
      g.addColorStop(0.68, red ? '#98000e' : '#424e58')
      g.addColorStop(0.8, red ? '#f50c19' : '#e6ebef')
      g.addColorStop(1, '#16151800')
      ctx.fillStyle = g
      ctx.fillRect(x - r, 0, r * 2, 192)
    }
    ctx.globalAlpha = 1
    for (let j = 0; j < 192; j += 8) {
      ctx.fillStyle = '#1a000640'
      ctx.fillRect(0, j, 512, 2)
      ctx.fillStyle = red ? '#ffc59e46' : '#ffffff8a'
      ctx.fillRect(0, j + 2, 512, 1)
      for (let k = 0; k < 512; k += reverse ? 22 : 11) {
        ctx.fillStyle = (k * j + j) % 17 < 8 ? '#fdf6de27' : '#19142925'
        ctx.fillRect(k, j + 1, 3, 6)
      }
    }
    if (red && !reverse) {
      ctx.fillStyle = '#46030968'
      ctx.fillRect(18, 134, 458, 35)
      for (let x = 23; x < 470; x += 6)
        for (let y = 135; y < 165; y += 6) {
          ctx.fillStyle = '#ff454c97'
          ctx.fillRect(x + (y % 4), y, 3, 3)
        }
    }
  })
  if (red) {
    lens.emissiveMap = lens.map
    lens.emissive.setHex(0xff8479)
    lens.emissiveIntensity = 0
  }
  return lens
}
function createLamps(body: T.Group, lid: T.Group, f: Finish) {
  const red = tailLampMaterial(true, false),
    white = tailLampMaterial(false, false)
  const insideRed = tailLampMaterial(true, true),
    reverse = tailLampMaterial(false, true)
  for (const s of SIDES) {
    for (const outside of [false, true]) {
      const part = outside ? body : lid
      const lamp = (u: number, v: number, d: number) => {
        const h = outside ? 0.208 : 0.135
        const y = 0.58 + h * v + 0.004 * u
        const seam = lidCut(y)
        const outer =
          0.935 -
          0.06 * v -
          0.023 * v * v -
          0.03 * (1 - smooth(0, 0.16, v)) -
          0.039 * smooth(0.8, 1, v)
        const inner =
          0.353 + 0.028 * v + 0.017 * (1 - smooth(0, 0.205, v)) + 0.032 * smooth(0.76, 1, v)
        const z = outside ? mix(seam + 0.003, outer, u) : mix(inner, seam - 0.003, u)
        return surface(s, z, y, d + 0.004 * Math.sin(PI * u) * Math.sin(PI * v))
      }
      const line = outside ? 0.63 : 0.581
      patch(part, 'Rear lamp recess', f.seal, 28, 12, (u, v) => lamp(u, v, 0.0034), s > 0)
      patch(
        part,
        'Tail reflector',
        outside ? red : insideRed,
        32,
        13,
        (u, v) => lamp(mix(0.015, 0.981, u), mix(0.021, line, v), 0.006),
        s > 0,
      )
      patch(
        part,
        'Clear lens',
        outside ? white : reverse,
        32,
        8,
        (u, v) => lamp(mix(0.015, 0.981, u), mix(line, 0.964, v), 0.006),
        s > 0,
      )
      for (const v of [0, 1])
        sweep(part, 'Tail lamp gasket', f.dark, 0.0027, (t) => lamp(t, v, 0.004), 30)
      for (const u of [0, 1])
        sweep(part, 'Lens border', f.dark, 0.0027, (t) => lamp(u, t, 0.004), 20)
      sweep(part, 'Lamp divider', f.chrome, 0.0014, (t) => lamp(t, line, 0.006), 30)
      for (const v of [0.107, 0.163, 0.239, line + 0.086, line + 0.17]) {
        sweep(
          part,
          'Fluted PMMA',
          v < line ? insideRed : white,
          0.00075,
          (t) => lamp(mix(0.018, 0.978, t), v, 0.006),
          28,
        )
      }
    }
  }
  return (low: boolean, brake: boolean, high: boolean, park: boolean) => {
    red.emissiveIntensity = brake ? 3.98 : low || high || park ? 0.83 : 0
    insideRed.emissiveIntensity = low || high || park ? 1.04 : 0
  }
}
function createEmblem(lid: T.Group, f: Finish) {
  const roundel = mat(0xf6f8ff, 0.205, 0.21)
  roundel.name = 'BMW • enamel'
  roundel.map = tex(256, 256, (c) => {
    c.translate(128, 128)
    c.fillStyle = '#07080c'
    c.fillRect(-128, -128, 256, 256)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#fdfdfb' : '#0d85d6'
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, 73, (i * PI) / 2, ((i + 1) * PI) / 2)
      c.fill()
    }
    c.strokeStyle = '#d1d4d9'
    c.lineWidth = 4
    for (const r of [74, 122]) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * PI)
      c.stroke()
    }
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'bold 36px Arial,sans-serif'
    for (const [i, l] of Array.from('BMW').entries()) {
      c.save()
      c.rotate((i - 1) * 0.923)
      c.fillText(l, 0, -84)
      c.restore()
    }
  })
  const base = surface(1, 0, 0.809, 0.004)
  const medallion = add(
    lid,
    'BMW badge',
    new T.CircleGeometry(0.038, 48),
    roundel,
    ...base.toArray(),
  )
  medallion.rotation.y = PI * 0.5
  medallion.rotation.z = 0
  medallion.rotateX(0.08)
  const surround = add(
    lid,
    'Badge bezel',
    new T.TorusGeometry(0.039, 0.0026, 8, 48),
    f.chrome,
    ...base.toArray(),
  )
  surround.quaternion.copy(medallion.quaternion)
  add(
    lid,
    'Release handle',
    new RoundedBoxGeometry(0.034, 0.036, 0.62, 3, 0.015),
    f.paint,
    2.165,
    0.736,
    0,
  )
  add(
    lid,
    'Number plate lighting',
    new RoundedBoxGeometry(0.025, 0.008, 0.584, 1, 0.003),
    f.seal,
    2.158,
    0.719,
    0,
  )
  for (const s of SIDES) {
    add(
      lid,
      'License light',
      new T.BoxGeometry(0.017, 0.005, 0.078),
      f.chrome,
      2.158,
      0.714,
      s * 0.126,
    )
    add(
      lid,
      'Plate stud',
      new T.CylinderGeometry(0.008, 0.008, 0.008, 14),
      f.dark,
      2.112,
      0.635,
      s * 0.126,
    ).rotation.z = PI / 2
  }
  const p = surface(1, 0.335, 0.668, 0.004)
  add(
    lid,
    'Boot lock',
    new T.CylinderGeometry(0.016, 0.016, 0.008, 20),
    f.chrome,
    ...p.toArray(),
  ).rotation.z = PI / 2
  add(
    lid,
    'Keyhole',
    new T.CylinderGeometry(0.011, 0.011, 0.008, 18),
    f.seal,
    p.x + 0.002,
    p.y,
    p.z,
  ).rotation.z = PI / 2
}

function createBumper(body: T.Group, street: T.Group, race: T.Group, f: Finish) {
  const mesh = mat(0x727578, 0.73, 0.31)
  mesh.name = 'Tail vent • stainless weave'
  mesh.map = tex(384, 48, (c) => {
    c.fillStyle = '#111723'
    c.fillRect(0, 0, 384, 48)
    c.strokeStyle = '#c5cad1'
    c.lineWidth = 1.16
    for (let i = -48; i < 436; i += 9) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i + 48, 48)
      c.moveTo(i, 0)
      c.lineTo(i - 48, 48)
      c.stroke()
    }
  })
  const charcoal = mat(0x25262c, 0.67, 0.47)
  const pipeWall = mat(0x555353, 0.89, 0.24)
  for (const s of SIDES) {
    const lower = (u: number, v: number, road = false) => {
      const z = u * EDGE
      const notch = smooth(0.203, 0.24, z) * (1 - smooth(0.424, 0.459, z))
      const y = mix(0.106 + (road ? 0.118 * notch : 0), 0.282, v)
      return surface(s, z, y)
    }
    patch(street, 'Rear bumper', f.paint, 86, 35, (u, v) => lower(u, v, true), s > 0)
    patch(race, 'Rear bumper', f.paint, 72, 35, lower, s > 0)
    for (const [i, j] of [
      [0.282, 0.4],
      [0.4, 0.503],
      [0.503, SEAM],
    ]) {
      patch(
        body,
        'Rear bumper',
        f.paint,
        72,
        23,
        (u, v) => surface(s, u * EDGE, mix(i, j, v)),
        s > 0,
      )
    }
    patch(
      body,
      'Rear bumper',
      f.paint,
      30,
      10,
      (u, v) => {
        const t = 0.786 + 0.204 * u
        const y = mix(0.421 + 0.059 * v, 0.453 + 0.049 * v, u)
        return surface(s, t, y, 0.013 * Math.sin(PI * v) ** 0.44 * smooth(0, 0.77, u))
      },
      s > 0,
    )
    for (const y of [0.416, 0.493, 0.532]) {
      sweep(
        body,
        'Bumper swage',
        y === 0.493 ? charcoal : f.seal,
        y === 0.532 ? 0.003 : 0.0017,
        (t) => surface(s, t * EDGE, y),
        65,
      )
    }
    patch(body, 'Undertray', f.dark, 42, 3, (u, v) => {
      const p = lower(u, 0)
      return p.lerp(V(1.945, 0.118, p.z), v)
    })
    for (const y of [0.222, 0.25]) {
      const vent = (u: number, v: number) =>
        surface(
          s,
          0.47 + u * 0.304 - 0.14 * (v - 0.5) * 0.026,
          y + (v - 0.5) * 0.019 * (1 - 0.18 * u),
          0.002,
        )
      patch(body, 'Lower bumper vent', mesh, 24, 4, vent, s > 0)
      for (const edge of [0, 1])
        sweep(body, 'Brake duct lip', charcoal, 0.0019, (t) => vent(t, edge), 20)
    }
    // Four angled and rolled stainless tips, set into paired valance cutouts.
    add(
      street,
      'Silencer',
      new RoundedBoxGeometry(0.264, 0.116, 0.39, 2, 0.036),
      charcoal,
      1.957,
      0.177,
      0.336 * s,
    )
    add(
      street,
      'Bumper recess',
      new RoundedBoxGeometry(0.072, 0.116, 0.222, 3, 0.036),
      f.seal,
      2.105,
      0.17,
      0.33 * s,
    )
    for (const z of [0.282, 0.376]) {
      const tube = (u: number, v: number, r: number) => {
        const a = 2 * PI * u
        return V(
          mix(2.114, 2.242, v) + 0.011 * Math.cos(a) * v,
          0.158 + r * Math.cos(a),
          s * z + r * Math.sin(a),
        )
      }
      patch(street, 'Tailpipe', pipeWall, 32, 4, (u, v) => tube(u, v, 0.041))
      patch(street, 'Smoked bore', f.seal, 32, 4, (u, v) => tube(u, v, 0.037))
      sweep(street, 'Polished rim', f.chrome, 0.0027, (t) => tube(t, 1, 0.039), 32)
    }
  }
  const hook = mat(0xbf1018, 0.49, 0.39)
  trace(
    race,
    'Tow loop',
    hook,
    0.006,
    [
      V(2.152, 0.523, 0.009),
      V(2.251, 0.542, 0.051),
      V(2.29, 0.541, 0),
      V(2.25, 0.541, -0.051),
      V(2.152, 0.523, -0.009),
    ],
    8,
    true,
    28,
  )
  const locks = dynamic(race, 'Quick-release catches')
  for (const s of SIDES) {
    const p = surface(s, 0.337, 0.636, 0.005)
    trace(locks, 'Lid lock', f.chrome, 0.003, [
      V(p.x, p.y, p.z),
      V(p.x + 0.011, 0.603, s * 0.331),
      V(2.164, 0.559, s * 0.333),
      V(2.166, 0.536, s * 0.321),
    ])
    add(
      locks,
      'Locking pin',
      new T.CylinderGeometry(0.01, 0.01, 0.014, 14),
      f.chrome,
      ...p.toArray(),
    ).rotation.z = PI / 2
  }
  return locks
}

function createWing(lid: T.Group, f: Finish) {
  const group = dynamic(lid, 'Rear spoiler')
  const road = dynamic(group, 'GTR • short wing')
  const race = dynamic(group, 'GT • high wing')
  const carbon = mat(0x191c23, 0.42, 0.256)
  const uprights = mat(0x31353d, 0.44, 0.36)
  const fin = mat(0x12151a, 0.44, 0.26)
  const airfoil = mat(0xb1b7bc, 0.53, 0.28)
  const flat = mat(0x101116, 0.14, 0.36)
  for (const tall of [true, false]) {
    const parent = tall ? race : road
    const span = tall ? 0.904 : 0.809
    const p = (u: number, v: number) => {
      const a = PI * 2 * u
      const r = (1 - Math.cos(a)) * 0.5
      const k = 2 * v - 1
      const x = tall ? 1.963 + 0.277 * r : 1.932 + 0.166 * r - 0.024 * k * k
      const thickness = Math.sin(a) * (1.5 - r) * (tall ? 0.011 : 0.012)
      const h = tall
        ? 1.162 + 0.047 * r - 0.017 * Math.sin(PI * r)
        : 0.987 + 0.023 * r - 0.034 * k * k
      return V(x, h + thickness, span * k)
    }
    patch(parent, 'Inverted airfoil', tall ? airfoil : carbon, 48, 26, p)
    sweep(
      parent,
      'Gurney flap',
      tall ? flat : carbon,
      0.004,
      (t) => p(0.5, t).add(V(0, 0.002, 0)),
      26,
    )
    for (const s of SIDES) {
      if (tall) {
        const shape = [
          [1.944, 1.193],
          [2.258, 1.217],
          [2.254, 1.068],
          [2.237, 1.052],
          [2.006, 1.037],
          [1.969, 1.05],
          [1.954, 1.073],
        ]
        sheet(race, 'GT wing endplate', fin, shape, s * span, 0.005, 0.002)
        sheet(
          race,
          'GT wing support',
          uprights,
          [
            [1.864, 0.894],
            [2.055, 0.894],
            [2.171, 1.164],
            [2.169, 1.19],
            [1.99, 1.168],
          ],
          s * 0.316,
          0.014,
          0.003,
        )
        add(
          race,
          'Mounting foot',
          new RoundedBoxGeometry(0.209, 0.012, 0.043, 1, 0.005),
          uprights,
          1.958,
          0.901,
          s * 0.316,
        )
        for (const z of [0.325, 0.909]) {
          for (const [x, y] of [
            [2.013, 1.147],
            [2.143, 1.153],
            [2.207, 1.169],
          ]) {
            if (z < 0.5 && x > 2.16) continue
            add(
              race,
              'Countersunk fastener',
              new T.CylinderGeometry(0.005, 0.005, 0.005, 8),
              f.chrome,
              x,
              y,
              z * s,
            ).rotation.x = PI / 2
          }
        }
      } else {
        sheet(
          road,
          'Road wing • shoe',
          carbon,
          [
            [1.846, 0.875],
            [2.118, 0.872],
            [2.138, 0.9],
            [2.115, 0.944],
            [2.071, 0.982],
            [1.935, 0.969],
            [1.875, 0.927],
          ],
          0.777 * s,
          0.039,
          0.009,
        )
        sheet(
          road,
          'Short strut',
          carbon,
          [
            [1.955, 0.899],
            [2.015, 0.897],
            [2.092, 0.999],
            [1.982, 0.989],
          ],
          0.322 * s,
          0.025,
          0.004,
        )
      }
    }
  }
  return {
    setWing: (on: boolean) => {
      group.visible = on
    },
    setVariant: (style: Style) => {
      race.visible = style !== 'plain'
      road.visible = !race.visible
      const works = style === 'motorsport'
      uprights.color.setHex(works ? 0xecf0f7 : 0x222630)
      fin.color.setHex(works ? 0x173986 : 0x13151c)
      airfoil.color.setHex(works ? 0xf4f6fa : 0xbfc4cf)
    },
  }
}

function createLuggage(
  body: T.Group,
  lid: T.Group,
  car: T.Group,
  hinge: T.Group,
  race: T.Group,
  f: Finish,
) {
  const felt = mat(0x33363c, 0.08, 0.933),
    stamping = mat(0x575f67, 0.5, 0.385)
  felt.name = 'Trunk • charcoal velour'
  felt.map = tex(256, 256, (c) => {
    let seed = 46
    c.fillStyle = '#e8e8e8'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#11111166'
    for (let i = 0; i < 18000; i++) {
      seed = Math.imul(seed, 16807) >>> 0
      c.fillRect((seed >>> 5) % 256, (seed >>> 15) % 256, 1, 2)
    }
  })
  add(body, 'Rear bulkhead', new T.BoxGeometry(0.025, 0.519, 1.31), felt, 1.545, 0.618, 0)
  add(body, 'Carpeted floor', new T.BoxGeometry(0.645, 0.046, 1.272), felt, 1.838, 0.356, 0)
  add(body, 'Sill', new T.BoxGeometry(0.042, 0.201, 1.147), f.seal, 2.103, 0.425, 0)
  add(
    body,
    'Scuff plate',
    new RoundedBoxGeometry(0.065, 0.018, 0.91, 1, 0.005),
    f.dark,
    2.098,
    0.52,
    0,
  )
  add(
    body,
    'Striker',
    new RoundedBoxGeometry(0.047, 0.015, 0.099, 1, 0.004),
    stamping,
    2.098,
    0.533,
    0,
  )
  add(body, 'Lock', new T.BoxGeometry(0.019, 0.013, 0.061), f.seal, 2.098, 0.535, 0)
  const cable = mat(0x9c1a11, 0.25, 0.29)
  add(
    race,
    'Fuel cell • outer casing',
    new RoundedBoxGeometry(0.414, 0.266, 0.765, 3, 0.031),
    stamping,
    1.814,
    0.495,
    0,
  )
  add(
    race,
    'Fuel cell • lid',
    new RoundedBoxGeometry(0.334, 0.014, 0.561, 2, 0.006),
    f.dark,
    1.82,
    0.633,
    0,
  )
  add(
    race,
    'Access port',
    new T.CylinderGeometry(0.103, 0.103, 0.015, 32),
    stamping,
    1.821,
    0.647,
    0,
  )
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    add(
      race,
      'Port screw',
      new T.CylinderGeometry(0.005, 0.006, 0.009, 6),
      f.chrome,
      1.821 + 0.085 * Math.sin(a),
      0.655,
      0.085 * Math.cos(a),
    )
  }
  return SIDES.map((s) => {
    const at = (u: number, v: number) => deck(s, mix(CUT, EDGE, u), v)
    const line = (v: number) => surface(s, lidCut(mix(SEAM, TOP, v)), mix(SEAM, TOP, v))
    patch(body, 'Deck surround', f.paint, 24, 32, at, s < 0)
    patch(
      body,
      'Tail corner',
      f.paint,
      42,
      45,
      (u, v) => {
        const y = mix(SEAM, TOP, v)
        return surface(s, mix(lidCut(y), EDGE, u), y)
      },
      s > 0,
    )
    for (const profile of [(t: number) => at(0, t), line]) {
      sweep(body, 'Trunk seam', f.seal, 0.0036, profile, 36)
      sweep(
        body,
        'Trunk weatherstrip',
        f.seal,
        0.009,
        (t) => profile(t).add(V(-0.009, -0.012, -s * 0.006)),
        40,
      )
      patch(body, 'Crossmember', stamping, 30, 4, (u, v) =>
        profile(u).add(V(-0.034 * v, -0.034 * v, s * 0.008 * v)),
      )
    }
    patch(body, 'Side pocket', felt, 18, 12, (u, v) => {
      const a = at(0, u)
      return V(
        a.x - 0.01,
        mix(0.371, a.y - 0.019, v),
        s * (0.528 + 0.041 * v - 0.071 * u * (1 - v)),
      )
    })
    patch(body, 'Lamp access panel', felt, 16, 9, (u, v) => {
      const p = line(v)
      return V(p.x - 0.021, p.y, s * mix(Math.abs(p.z) + 0.005, 0.616, u))
    })
    add(
      body,
      'Wheel housing',
      new RoundedBoxGeometry(0.284, 0.278, 0.258, 3, 0.068),
      felt,
      1.623,
      0.469,
      0.599 * s,
    )
    const brace = (u: number, v: number) => deck(s, CUT * u, v)
    const vertical = (u: number, v: number) => {
      const y = mix(SEAM, TOP, v)
      return surface(s, u * lidCut(y), y)
    }
    patch(lid, 'Trunk skin', f.paint, 32, 35, brace, s < 0)
    patch(lid, 'Trunk skin', f.paint, 58, 50, vertical, s > 0)
    patch(
      lid,
      'Trunk headliner',
      felt,
      18,
      20,
      (u, v) => brace(u, v).add(V(-0.013 * v, -0.018, 0)),
      s > 0,
    )
    patch(
      lid,
      'Trunk lining',
      felt,
      16,
      15,
      (u, v) => vertical(u, v).add(V(-0.049 + 0.036 * v ** 4, -0.018 * v, 0)),
      s < 0,
    )
    patch(lid, 'Trunk lower lip', stamping, 24, 3, (u, v) =>
      vertical(u, 0).add(V(-0.049 * v, 0, 0)),
    )
    patch(lid, 'Folded edge', stamping, 26, 3, (u, v) =>
      vertical(1, u).add(V(v * (-0.049 + 0.036 * u ** 4), -0.018 * u * v, 0)),
    )
    patch(lid, 'Folded edge', stamping, 26, 3, (u, v) =>
      brace(1, u).add(V(-0.013 * v * u, -0.018 * v, 0)),
    )
    sweep(body, 'Rear cowl drain', f.seal, 0.007, (t) => brace(t, 0), 30)
    patch(body, 'Rear cowl', felt, 24, 2, (u, v) => brace(u, 0).add(V(-0.004 * v, -0.052 * v, 0)))
    sweep(
      lid,
      'Stamped brace',
      stamping,
      0.012,
      (t) => brace(0.914, t).add(V(-0.014 * t, -0.022, 0)),
      26,
    )
    sweep(
      lid,
      'Pressed rib',
      stamping,
      0.011,
      (t) => brace(0.16 + 0.58 * t, 0.15 + 0.716 * t).add(V(-0.008, -0.022, 0)),
      27,
    )
    sweep(lid, 'Tail beam', f.dark, 0.013, (t) => vertical(t, 0.177).add(V(-0.048, 0, 0)), 25)
    trace(race, 'Fuel hose', s === 1 ? f.dark : cable, 0.013, [
      V(1.817, 0.66, 0.047 * s),
      V(1.824, 0.735, 0.062 * s),
      V(1.827, 0.739, 0.298 * s),
      V(1.753, 0.692, 0.552 * s),
    ])
    const center = V(1.647, 0.711, 0.496 * s)
    const attach = brace(0.905, 0.69).add(V(-0.012, -0.022, 0))
    const pivot = new T.Group()
    pivot.name = s > 0 ? 'RearStay_L' : 'RearStay_R'
    car.add(pivot)
    pivot.position.copy(center)
    add(pivot, 'Gas spring', new T.CylinderGeometry(0.01, 0.01, 0.214, 14), f.dark, 0, 0.107, 0)
    const ram = add(
      pivot,
      s > 0 ? 'RearRam_L' : 'RearRam_R',
      new T.CylinderGeometry(0.005, 0.005, 1, 12),
      f.chrome,
    )
    add(lid, 'Stay socket', new T.SphereGeometry(0.015, 14, 8), stamping, ...attach.toArray())
    trace(body, 'Lower stay bracket', stamping, 0.012, [
      V(1.647, 0.689, 0.548 * s),
      center,
      V(1.647, 0.737, 0.56 * s),
    ])
    return () => {
      const direction = attach
        .clone()
        .sub(hinge.position)
        .applyQuaternion(hinge.quaternion)
        .add(hinge.position)
        .sub(center)
      ram.scale.y = direction.length() - 0.214
      ram.position.y = 0.214 + ram.scale.y / 2
      pivot.quaternion.setFromUnitVectors(V(0, 1, 0), direction.normalize())
    }
  })
}

export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const hinge = new T.Group(),
    lid = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(1.566, 0.915, 0)
  lid.name = 'Boot lid'
  lid.position.copy(hinge.position).negate()
  car.add(hinge)
  hinge.add(lid)
  const race = dynamic(body, 'GTR • rear apron and fuel cell'),
    street = dynamic(body, 'E46 • quad exhaust')
  const stays = createLuggage(body, lid, car, hinge, race, f)
  const wing = createWing(lid, f)
  const lights = createLamps(body, lid, f)
  createEmblem(lid, f)
  const locks = createBumper(body, street, race, f)
  function openTrunk(t: number) {
    hinge.rotation.z = 1.187 * t
    locks.visible = t < 0.01
    stays.forEach((update) => update())
  }
  function setStyle(style: Style) {
    street.visible = style === 'plain'
    race.visible = !street.visible
    wing.setVariant(style)
  }
  openTrunk(0)
  setStyle('plain')
  return { openTrunk, lights, setStyle, setWing: wing.setWing }
}
