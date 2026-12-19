import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { side, baseY, topY } from './shape'
import {
  V,
  PI,
  add,
  mat,
  clamp,
  mix,
  smooth,
  spline,
  patch,
  sweep,
  trace,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

const JOIN = 1.718,
  BOTTOM = baseY(JOIN),
  TOP = topY(JOIN)
const EDGE = 1.084,
  KNEE = 0.423
const SECTION = [
  [0.245, 2.061],
  [0.25, 2.081],
  [0.261, 2.105],
  [0.292, 2.131],
  [0.365, 2.156],
  [0.447, 2.167],
  [0.523, 2.17],
  [0.604, 2.164],
  [0.685, 2.151],
  [0.755, 2.13],
  [0.777, 2.121],
  [0.79, 2.116],
  [0.818, 2.105],
  [0.868, 2.079],
  [0.925, 2.051],
  [0.946, 2.04],
  [0.953, 2.035],
  [0.957, 2.028],
]
const PLATE = 0.553,
  EXHAUST = 0.451
const deckY = (x: number, z: number) =>
  TOP + 0.038 * (1 - (z / 0.739) ** 2) - 0.2 * (x - JOIN) + 0.106 * (x - JOIN) ** 2
const bezier = (t: number, a: number, b: number, c: number, d: number) =>
  (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d

// A continuous transverse coordinate runs over the rounded quarter, then along the flank.
// The arc of the trailing edge is also the top edge of the two tapered lamps.
function corner(a: number, h: number, s: number, d = 0) {
  const t = clamp((a - KNEE) / (EDGE - KNEE))
  const w = side(JOIN, h, 1).z,
    end = spline(SECTION, h)
  const depth = 0.028 + 0.016 * smooth(0.654, TOP, h)
  const wrap = smooth(0.71, 0.903, h) * smooth(0.981, 0.953, h)
  const cheek = wrap * smooth(0.53, 0.824, a) * smooth(EDGE, 0.81, a)
  const z = (a <= KNEE ? a : bezier(t, KNEE, 0.644, w - 0.022, w)) - 0.044 * cheek
  const x =
    (a <= KNEE
      ? end - depth * (a / KNEE) ** 2
      : bezier(t, end - depth, end - depth * 2.044, JOIN + 0.196, JOIN)) +
    0.022 * smooth(0.404, 0.249, h) * smooth(0.84, 0.465, a)
  const theta = 0.19 * Math.min(1, a / KNEE) + 1.27 * t
  const top =
    smooth(0.71, TOP, h) *
    (deckY(x, z) - TOP + smooth(0.791, EDGE, a) * 0.038 * Math.max(0, (z / 0.739) ** 2 - 1))
  const dip = 0.007 * smooth(0.844, 0.653, a)
  const lip = 0.028 * smooth(0.029, 0.124, Math.abs(a - EXHAUST))
  const arch = 0.046 * smooth(0.113, 0.038, Math.abs(a - EXHAUST))
  const y =
    h +
    top +
    (arch - dip - lip * smooth(0.972, 0.64, a) - 0.012 * smooth(EDGE, 0.871, a)) *
      smooth(0.394, BOTTOM, h)
  const tagX = 0.206 + 0.127 * (h - PLATE)
  const round = Math.hypot(Math.max(a - tagX, 0), Math.max(Math.abs(h - PLATE) - 0.087, 0))
  const plateDepth = smooth(0.046, 0.013, round) * Math.max(0, x - 2.087)
  const lipDepth = 0.0014 * smooth(0.653, 0.585, a) * smooth(0.329, 0.302, h) * smooth(0.254, 0.281, h)
  const slotDist = Math.hypot(
    Math.max(Math.abs(a - 0.644) - 0.184, 0),
    Math.max(Math.abs(h - 0.465) - 0.019, 0),
  )
  const slotDepth = 0.009 * smooth(0.02, 0.008, slotDist)
  const groove = 0.0019 * smooth(0.004, 0.001, Math.abs(h - 0.788)) * smooth(0.683, 0.55, a)
  const shift = d - slotDepth - lipDepth
  return V(x - plateDepth - groove + shift * Math.cos(theta), y, s * (z + shift * Math.sin(theta)))
}
function shell(g: T.Group, f: Finish, s: number) {
  const rows = SECTION.flatMap(([h], i) => {
    const b = SECTION[i + 1]?.[0]
    if (!b) return [h]
    const n = Math.max(1, Math.ceil((b - h) / (h < 0.7 ? 0.0043 : 0.0083)))
    return Array.from({ length: n }, (_, j) => mix(h, b, j / n))
  })
  patch(
    g,
    'Rear bumper',
    f.paint,
    158,
    rows.length - 1,
    (u, v) => corner(EDGE * u, rows[Math.round(v * (rows.length - 1))], s),
    s > 0,
  )
  patch(
    g,
    'Hatchback lid',
    f.paint,
    108,
    16,
    (u, v) => {
      const p = corner(EDGE * u, TOP, s)
      const x = mix(JOIN, p.x, v)
      return V(x, deckY(x, p.z), p.z)
    },
    s < 0,
  )
  patch(g, 'Valance return', f.paint, 125, 4, (u, v) => {
    const p = corner(EDGE * u, BOTTOM, s)
    p.y -= v * 0.006
    p.x = mix(p.x, JOIN, v * 0.19)
    p.z *= 1 - 0.053 * v
    return p
  })
  patch(g, 'Rear floor', f.dark, 128, 4, (u, v) => {
    const p = corner(EDGE * u, BOTTOM, s)
    return V(mix(p.x, JOIN, 0.17 + 0.83 * v), mix(p.y - 0.005, 0.24, v), p.z * 0.95)
  })
  sweep(g, 'Hatch opening', f.seal, 0.0032, (t) => corner(t * 0.566, 0.788, s, 0.001))
  sweep(g, 'Bumper shoulder seam', f.seal, 0.0018, (t) =>
    corner(mix(0.796, EDGE, t), 0.643 + 0.006 * Math.sin(PI * t), s, 0.0007),
  )
  sweep(
    g,
    'Bumper corner seam',
    f.seal,
    0.0018,
    (t) => corner(0.796 + 0.008 * t, mix(0.643, 0.705, t), s, 0.0008),
    10,
  )
}

function texture(name: string, w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const m = mat(0xffffff, 0.14, 0.235)
  m.name = name
  m.map = tex(w, h, paint)
  return m
}

function registration(g: T.Group, f: Finish) {
  const tag = texture('California • Z33', 1024, 512, (c) => {
    const gloss = c.createLinearGradient(0, 0, 0, 512)
    gloss.addColorStop(0, '#ced8e3')
    gloss.addColorStop(0.4, '#fbfaf3')
    gloss.addColorStop(1, '#dce1ee')
    c.fillStyle = gloss
    c.fillRect(0, 0, 1024, 512)
    c.strokeStyle = '#a3a8af'
    c.lineWidth = 6
    c.beginPath()
    c.roundRect(15, 17, 994, 478, 28)
    c.stroke()
    c.fillStyle = '#cd1c22'
    c.textAlign = 'center'
    c.font = 'italic 900 108px Georgia,serif'
    c.fillText('California', 512, 117, 660)
    c.fillStyle = '#132756'
    c.font = 'bold 51px Arial,sans-serif'
    c.fillText('AUG', 98, 91)
    c.fillStyle = '#e9bb43'
    c.fillRect(851, 44, 126, 65)
    c.fillStyle = '#201829'
    c.fillText('2003', 915, 93)
    c.font = 'bold 36px Arial,sans-serif'
    c.fillStyle = '#c52836'
    c.fillText('dmv.ca.gov', 512, 479)
    c.save()
    c.scale(1, 1.63)
    c.font = '900 212px Arial,sans-serif'
    c.fillStyle = '#ffffff'
    c.fillText('Z33  350', 515, 256, 836)
    c.fillStyle = '#112854'
    c.fillText('Z33  350', 512, 253, 836)
    c.restore()
  })
  const light = mat(0xe3e2df, 0.35, 0.3)
  light.name = 'License plate lamps'
  light.emissive.setHex(0xfff2d3)
  const frame = add(
    g,
    'Plate surround',
    new RoundedBoxGeometry(0.018, 0.172, 0.327, 3, 0.011),
    f.dark,
    2.097,
    PLATE,
    0,
  )
  frame.rotation.z = 0.03
  patch(g, 'Registration', tag, 6, 4, (u, v) =>
    V(2.107 - 0.004 * (v - 0.5), PLATE + (v - 0.5) * 0.1524, 0.3048 * (0.5 - u)),
  )
  for (const s of [-1, 1]) {
    for (const y of [-0.06, 0.059]) {
      oval(g, 'Plate screw', f.chrome, V(2.11 - 0.03 * y, PLATE + y, 0.09 * s), 0.003, 0.005, 0.005, 16)
    }
    add(
      g,
      'Hatch light',
      new RoundedBoxGeometry(0.023, 0.009, 0.042, 2, 0.002),
      light,
      2.119,
      0.655,
      0.107 * s,
    )
  }
  tag.emissiveMap = tag.map
  tag.emissive.setHex(0xf2e8cf)
  return (on: boolean) => {
    tag.emissiveIntensity = on ? 0.58 : 0.123
    light.emissiveIntensity = on ? 1.17 : 0.035
  }
}

function badges(g: T.Group, f: Finish) {
  // The Z emblem includes the three recessed hash marks in its diagonal.
  const mark = texture('350Z rear badge', 920, 225, (c) => {
    const z = new Path2D('M611 7H909L894 40L676 182H842L888 150L863 214H551L562 181L782 41H631L588 69Z')
    const shade = c.createLinearGradient(0, 0, 0, 222)
    shade.addColorStop(0, '#ced3da')
    shade.addColorStop(0.33, '#ffffff')
    shade.addColorStop(0.49, '#acb2c1')
    shade.addColorStop(0.55, '#717682')
    shade.addColorStop(0.8, '#f7f8ff')
    shade.addColorStop(1, '#d0d5e0')
    c.strokeStyle = '#03060a'
    c.lineWidth = 20
    c.fillStyle = shade
    c.font = 'italic 900 214px Arial,sans-serif'
    c.save()
    c.scale(1.78, 0.934)
    c.strokeText('350', 11, 214, 300)
    c.fillText('350', 11, 214, 300)
    c.restore()
    c.stroke(z)
    c.fill(z)
    c.lineWidth = 6
    for (const i of [-1, 0, 1]) {
      c.beginPath()
      c.moveTo(705 + i * 25, 135 - i * 16)
      c.lineTo(760 + i * 25, 86 - i * 16)
      c.stroke()
    }
  })
  mark.alphaTest = 0.3
  mark.metalness = 0.26
  mark.emissiveMap = mark.map
  mark.emissive.setHex(0x252525)
  patch(g, '350Z', mark, 35, 8, (u, v) =>
    corner(0.38 + (0.5 - u) * 0.197, 0.834 + (v - 0.5) * 0.049, 1, 0.003),
  )
  const silver = mat(0xe1e7ed, 0.78, 0.205)
  silver.name = 'Nissan chrome badge'
  const logo = new T.Group()
  g.add(logo)
  logo.position.copy(corner(0, 0.866, 1, 0.004))
  logo.rotation.z = 0.465
  add(
    logo,
    'Badge ring',
    new T.TorusGeometry(0.047, 0.00625, 12, 60).rotateY(PI / 2).scale(1, 0.848, 1),
    silver,
    0.001,
  )
  add(logo, 'Badge shadow', new RoundedBoxGeometry(0.011, 0.027, 0.107, 2, 0.004), f.seal, 0.002)
  add(logo, 'Chrome bar', new RoundedBoxGeometry(0.012, 0.026, 0.106, 3, 0.004), silver, 0.005)
  const text = texture('NISSAN • rear', 640, 144, (c) => {
    c.font = '900 152px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillStyle = '#07090c'
    c.fillText('NISSAN', 320, 128, 623)
  })
  text.alphaTest = 0.33
  patch(logo, 'Nissan', text, 6, 2, (u, v) => V(0.0113, (v - 0.5) * 0.0219, (0.5 - u) * 0.102))
}

function reflector() {
  const w = 1536,
    h = 456
  const cells = [396]
  const m = texture('Ruby rear combination lights', w, h, (c) => {
    c.fillStyle = '#830312'
    c.fillRect(0, 0, w, h)
    const backing = c.createLinearGradient(0, 0, w, 0)
    for (const [r, k] of [
      [0, '#78030e'],
      [0.15, '#ad0618'],
      [0.37, '#d2071b'],
      [0.49, '#76040b'],
      [0.63, '#c90b17'],
      [0.82, '#df0a17'],
      [1, '#bf0214'],
    ] as const)
      backing.addColorStop(r, k)
    c.fillStyle = backing
    c.fillRect(0, 0, w, h)
    for (const cx of cells) {
      const rad = c.createRadialGradient(cx, 243, 9, cx, 243, 218)
      for (const [r, k] of [
        [0, '#ff9992'],
        [0.23, '#de1325'],
        [0.47, '#85000a'],
        [0.68, '#f21d2c'],
        [0.86, '#ae0418'],
        [1, '#67000a53'],
      ] as const)
        rad.addColorStop(r, k)
      c.fillStyle = rad
      c.fillRect(cx - 218, 25, 436, 436)
      for (let i = 0; i < 32; i++) {
        c.fillStyle = i % 2 === 0 ? '#ffbaa114' : '#44011138'
        c.beginPath()
        c.moveTo(cx, 243)
        c.arc(cx, 243, 196, (PI * i) / 16, (PI * (i + 1)) / 16)
        c.fill()
      }
      for (let r = 21; r < 197; r += 8) {
        c.beginPath()
        c.arc(cx, 243, r, 0, PI * 2)
        c.lineWidth = 2
        c.strokeStyle = r % 12 === 5 ? '#ffc5b433' : '#3e000256'
        c.stroke()
      }
    }
    // The early Z33 has one bulb reflected in a corrugated, segmented cup.
    c.save()
    c.beginPath()
    c.moveTo(113, 74)
    c.lineTo(807, 51)
    c.lineTo(721, 325)
    c.lineTo(358, 342)
    c.closePath()
    c.clip()
    for (let x = 98; x < 811; x += 28) {
      const slide = (x - 380) * 0.12
      const slope = c.createLinearGradient(x, 0, x + 32, slide * 0.09)
      slope.addColorStop(0, '#85031268')
      slope.addColorStop(0.37, '#95061374')
      slope.addColorStop(0.58, '#ff535447')
      slope.addColorStop(0.77, '#bc001752')
      slope.addColorStop(1, '#86000f71')
      c.fillStyle = slope
      c.fillRect(x, 26, 28, 343)
      for (let y = 42; y < 331; y += 53) {
        const light = 0.5 + 0.5 * Math.sin(x * 3.17 + y * 0.037)
        c.fillStyle = 'rgba(255,121,119,' + 0.3 * light ** 5 + ')'
        c.beginPath()
        c.moveTo(x + 5, y + 11)
        c.lineTo(x + 30, y)
        c.lineTo(x + 27, y + 29 * light)
        c.lineTo(x + 4, y + 47 * light)
        c.fill()
      }
    }
    c.restore()
    c.beginPath()
    c.lineWidth = 13
    c.moveTo(126, 84)
    c.lineTo(338, 344)
    c.lineTo(725, 335)
    c.lineTo(808, 55)
    c.strokeStyle = '#4a000b9b'
    c.stroke()
    c.fillStyle = '#72000fbb'
    c.fillRect(53, 345, 637, 100)
    c.fillRect(88, 26, 629, 21)
    for (let x = 59; x < 691; x += 5) {
      c.fillStyle = '#ff3726c9'
      c.fillRect(x, 351, 2, 88)
    }
    c.fillStyle = '#64000d8b'
    c.fillRect(794, 13, 8, 307)
    c.fillRect(799, 65, 628, 6)
    const shade = c.createLinearGradient(0, 0, 0, h)
    for (const [r, k] of [
      [0, '#250001df'],
      [0.069, '#ffbfa53f'],
      [0.21, '#60030311'],
      [0.44, '#38071417'],
      [0.73, '#9101022c'],
      [0.88, '#ff99892c'],
      [1, '#390000ae'],
    ] as const)
      shade.addColorStop(r, k)
    c.fillStyle = shade
    c.fillRect(0, 0, w, h)
    for (let x = 2; x < w; x += 10) {
      c.fillStyle = '#3d000435'
      c.fillRect(x, 0, 1.5, h)
      c.fillStyle = '#ffb8b039'
      c.fillRect(x + 3, 0, 1.65, h)
    }
    for (let y = 2; y < h; y += 9) {
      c.fillStyle = '#52010856'
      c.fillRect(0, y, w, 1.94)
      c.fillStyle = '#ffe6b730'
      c.fillRect(0, y + 2, w, 1.51)
    }
  })
  m.roughness = 0.154
  m.metalness = 0.08
  m.emissive.setHex(0xff3823)
  m.emissiveMap = tex(w, h, (c) => {
    c.fillStyle = '#320204'
    c.fillRect(0, 0, w, h)
    for (const cx of cells) {
      const g = c.createRadialGradient(cx, 243, 1, cx, 243, 205)
      for (const [r, k] of [
        [0, '#ffdd9e'],
        [0.27, '#ff9f72'],
        [0.52, '#fe3921'],
        [0.8, '#f10006'],
        [1, '#e9000100'],
      ] as const)
        g.addColorStop(r, k)
      c.fillStyle = g
      c.fillRect(cx - 205, 38, 410, 410)
    }
    c.fillStyle = '#81000c8a'
    c.fillRect(142, 342, 555, 88)
    c.fillStyle = '#61000db6'
    c.fillRect(762, 13, 628, 220)
    c.fillStyle = '#46010071'
    for (let y = 4; y < h; y += 12) c.fillRect(0, y, w, 3.18)
  })
  return m
}

function reverse() {
  const w = 920,
    h = 142
  const m = texture('Reverse lamps and indicators', w, h, (c) => {
    c.fillStyle = '#9b9da0'
    c.fillRect(0, 0, w, h)
    for (const i of [0, 1]) {
      c.save()
      c.translate(i === 0 ? 201 : 621, 70)
      c.scale(2.27, 1)
      const lens = c.createRadialGradient(0, 0, 4, 0, 0, 112)
      const colors =
        i === 0
          ? ['#faf9ea', '#d3d4d0', '#bdc0c4', '#808488', '#47414a']
          : ['#ffdc92', '#ccaf8f', '#d6d9dc', '#b7b9be', '#58575e']
      colors.forEach((k, j) => lens.addColorStop(j / 4, k))
      c.fillStyle = lens
      c.fillRect(-96, -70, 195, 143)
      c.restore()
    }
    c.fillStyle = '#352f35'
    c.fillRect(397, 0, 14, h)
    c.fillRect(799, 0, 7, h)
    const shade = c.createLinearGradient(0, 0, 0, h)
    for (const [r, k] of [
      [0, '#100c12cc'],
      [0.11, '#78777470'],
      [0.43, '#2c27232f'],
      [0.78, '#fffffb72'],
      [1, '#372f26cc'],
    ] as const)
      shade.addColorStop(r, k)
    c.fillStyle = shade
    c.fillRect(0, 0, w, h)
    for (let x = 1; x < w; x += 9) {
      c.fillStyle = '#3729233e'
      c.fillRect(x, 0, 2, h)
      c.fillStyle = '#fffffb5d'
      c.fillRect(x + 2, 0, 1.32, h)
    }
    for (let y = 2; y < h; y += 16) {
      c.fillStyle = '#07040634'
      c.fillRect(0, y, w, 1.7)
    }
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0x555555)
  return m
}

function opticArc(u: number, v: number) {
  const inner = 0.497 + 0.18 * v + 0.113 * v ** 3
  const outer = 0.806 + 0.351 * v + 0.316 * v ** 2
  return mix(inner, outer, u)
}
function opticPoint(u: number, v: number, s: number) {
  const a = opticArc(u, v)
  const d = 0.0022 + 0.0028 * Math.sin(PI * u) * Math.sin(PI * v)
  const h = mix(0.694 + 0.012 * u, TOP - 0.00008, v)
  if (a < EDGE) return corner(a, h, s, d)
  const x = JOIN - (a - EDGE) * 0.916
  return side(x, h + v * (topY(x) - TOP), s, d)
}
function lamps(g: T.Group, f: Finish) {
  const burgundy = reflector()
  const clear = reverse()
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff2206,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (const s of [-1, 1]) {
    const N = 88,
      M = 68
    const ramp = (t: number) => 1 - (1 - t) ** 1.65
    const panel = patch(
      g,
      'Combination lens',
      burgundy,
      N,
      M,
      (u, t) => opticPoint(u, ramp(t), s),
      s > 0,
    )
    const uv = panel.geometry.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i),
        v = ramp(uv.getY(i))
      uv.setXY(i, (opticArc(u, v) - 0.497) / 0.976, v)
    }
    for (const i of [0, 1]) {
      sweep(g, 'Side lens seal', f.seal, 0.0026, (u) => opticPoint(i, ramp(u), s), 79)
      sweep(g, 'Rear lens seal', f.seal, 0.0026, (u) => opticPoint(u, i, s), 77)
    }
    for (const a of [0.749]) {
      const sprite = new T.Sprite(halo)
      sprite.name = 'Red halo'
      sprite.position.copy(corner(a, 0.824, s, 0.038))
      sprite.scale.set(0.31, 0.31, 1)
      g.add(sprite)
    }
    const slot = (u: number, v: number) => {
      const rounding = 1 - Math.sqrt(1 - clamp((Math.abs(u - 0.5) - 0.472) / 0.028) ** 2)
      const a = 0.644 + (u - 0.5) * 0.389 + (v - 0.5) * 0.0044
      const h = 0.465 + (v - 0.5) * (0.054 - 0.017 * rounding)
      return corner(a, h, s, 0.003)
    }
    patch(g, 'Backup lens', clear, 72, 12, slot, s > 0)
    for (const i of [0, 1]) {
      sweep(g, 'Lower lamp bezel', f.seal, 0.0023, (u) => slot(u, i), 56)
      sweep(g, 'Lower lamp end', f.seal, 0.0023, (v) => slot(i, v), 10)
    }
  }
  const power = (brake: boolean, on: boolean) => {
    burgundy.emissiveIntensity = brake ? 2.23 : on ? 0.693 : 0.194
    halo.opacity = brake ? 0.47 : on ? 0.171 : 0
  }
  power(false, false)
  return power
}

function exhaust(g: T.Group, f: Finish) {
  const stainless = mat(0xaaaaae, 0.83, 0.233)
  stainless.name = 'Stainless exhaust tips'
  const shell = mat(0x69696c, 0.71, 0.412)
  shell.name = 'Silencer shell'
  const soot = mat(0x060405, 0.03, 0.94)
  soot.name = 'Exhaust bore'
  add(
    g,
    'Transverse muffler',
    new RoundedBoxGeometry(0.279, 0.107, 1.049, 4, 0.052),
    shell,
    1.868,
    0.219,
  )
  for (const s of [-1, 1]) {
    const z = s * EXHAUST
    add(
      g,
      'Silencer crimp',
      new RoundedBoxGeometry(0.272, 0.101, 0.018, 4, 0.047),
      stainless,
      1.868,
      0.219,
      s * 0.52,
    )
    trace(g, 'Exhaust pipe', shell, 0.031, [
      V(1.21, 0.226, s * 0.111),
      V(1.414, 0.225, s * 0.147),
      V(1.549, 0.225, s * 0.214),
      V(1.766, 0.216, s * 0.227),
    ])
    const pipe = (m: T.Material, r: number, start: number, end: number, open = true) => {
      const o = add(
        g,
        'Tailpipe',
        new T.CylinderGeometry(r, r, end - start, 52, 1, open),
        m,
        (start + end) * 0.5,
        0.208,
        z,
      )
      o.rotation.z = PI / 2
    }
    pipe(stainless, 0.052, 1.94, 2.1035)
    pipe(soot, 0.048, 1.94, 2.104)
    pipe(soot, 0.048, 1.998, 2.008, false)
    add(
      g,
      'Rolled tip',
      new T.TorusGeometry(0.05, 0.00275, 12, 58),
      f.chrome,
      2.104,
      0.208,
      z,
    ).rotation.y = PI / 2
    add(
      g,
      'Tailpipe surround',
      new RoundedBoxGeometry(0.186, 0.069, 0.167, 4, 0.029),
      f.dark,
      1.962,
      0.281,
      z,
    )
    trace(g, 'Exhaust hanger', shell, 0.007, [
      V(1.974, 0.323, z - 0.066),
      V(1.994, 0.208, z - 0.057),
      V(1.993, 0.155, z),
      V(1.996, 0.207, z + 0.057),
      V(1.977, 0.309, z + 0.068),
    ])
    add(
      g,
      'Heat shield',
      new RoundedBoxGeometry(0.245, 0.012, 0.233, 3, 0.004),
      shell,
      1.878,
      0.276,
      s * 0.566,
    )
  }
}
function antenna(g: T.Group, f: Finish) {
  const mount = side(1.399, 0.857, 1)
  oval(g, 'Aerial gasket', f.seal, mount, 0.021, 0.014, 0.017)
  const pole = (t: number) => mount.clone().add(V(0.066 * t, 0.432 * t, 0.069 * t))
  sweep(g, 'Aerial socket', f.dark, 0.009, (t) => pole(0.132 * t), 13)
  sweep(g, 'Radio whip', f.dark, 0.0032, (t) => pole(t), 20)
  oval(g, 'Whip cap', f.dark, pole(1), 0.0048, 0.006, 0.0048, 12)
}
export function createTail(body: T.Group, f: Finish) {
  for (const s of [-1, 1]) shell(body, f, s)
  badges(body, f)
  exhaust(body, f)
  antenna(body, f)
  const light = registration(body, f)
  const power = lamps(body, f)
  return (brake: boolean, on: boolean) => {
    light(on)
    power(brake, on)
  }
}

const SECTION_LIP = [
  [0, 1.88, -0.004],
  [0.096, 1.907, 0.006],
  [0.29, 1.969, 0.027],
  [0.44, 2.039, 0.049],
  [0.495, 2.059, 0.053],
  [0.518, 2.064, 0.052],
  [0.543, 2.062, 0.047],
  [0.64, 2.036, 0.03],
  [0.771, 2.009, 0.012],
  [0.856, 1.999, -0.004],
  [1, 1.88, -0.004],
]
function lip(u: number, v: number) {
  const t = 2 * u - 1
  const z = t * 0.638
  const taper = Math.sqrt(Math.max(0, 1 - t ** 32))
  const x = mix(1.903, spline(SECTION_LIP, v), taper) - 0.089 * t * t
  const y = deckY(x, z) + spline(SECTION_LIP, v, 2) * taper
  return V(x, y, z)
}
export function createWing(wing: T.Group, f: Finish) {
  patch(wing, 'Track lip spoiler', f.paint, 126, 47, lip)
  sweep(
    wing,
    'Lip seal',
    f.seal,
    0.0019,
    (t) => {
      const p = lip(t, 0.052)
      p.y = deckY(p.x, p.z) + 0.0004
      return p
    },
    108,
  )
}
