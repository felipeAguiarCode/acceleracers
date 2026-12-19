import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { REAR, skin } from './body'
import {
  add,
  mat,
  patch,
  sweep,
  trace,
  tex,
  V,
  haloTexture,
  PI,
  mix,
  smooth,
  spline,
  oval,
  type Finish,
} from './geometry'

// White passenger-car registration, painted with paths to avoid local font dependencies.
export function plateMaterial() {
  const plate = mat(0xfffef2, 0.13, 0.34)
  plate.name = 'Yokohama 33 · 19-94'
  plate.map = tex(1024, 512, (c) => {
    c.fillStyle = '#f4f5ec'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 7
    c.strokeStyle = '#b4b8ad'
    c.beginPath()
    c.roundRect(11, 11, 1002, 490, 30)
    c.stroke()
    c.fillStyle = c.strokeStyle = '#124832'
    c.lineWidth = 10
    c.lineJoin = 'round'
    c.lineCap = 'round'
    // 横浜
    c.stroke(
      new Path2D(
        'M226 84H271 M249 42V185 M246 85L221 151 M251 97L271 124 M276 64H359 M293 44V83 M338 44V83 M272 83H363 M316 83V154 M280 101H352V154H280Z M280 127H352 M300 165L273 182 M333 165L360 182',
      ),
    )
    c.stroke(
      new Path2D(
        'M404 48L426 61 M399 90L422 103 M402 178L426 130 M519 44L453 59V139 M453 90H527 M501 90V139 M434 139H531 M465 156L435 183 M501 156L529 183',
      ),
    )
    const three = 'M0 16C12 -4 59 -4 70 15Q84 49 44 58C81 60 88 111 62 123Q25 139 1 114'
    for (const x of [587, 700]) {
      c.save()
      c.translate(x, 54)
      c.lineWidth = 17
      c.stroke(new Path2D(three))
      c.restore()
    }
    c.lineWidth = 17
    c.stroke(
      new Path2D('M76 310Q139 322 203 289 M118 254Q148 326 186 358Q94 331 87 385Q83 430 178 425'),
    )
    c.lineWidth = 30
    c.stroke(new Path2D('M273 269L324 229V442 M600 338H654 M946 442V229L862 369H982'))
    for (const x of [430, 694]) {
      c.beginPath()
      c.roundRect(x, 229, 108, 104, 42)
      c.moveTo(x + 108, 282)
      c.lineTo(x + 108, 382)
      c.bezierCurveTo(x + 108, 445, x + 37, 460, x + 5, 421)
      c.stroke()
    }
  })
  return plate
}

// Each row defines a transverse contour. At the sides the surface meets
// the exact section of the quarter panel used by body.ts.
const PROFILE = [
  [0.202, 2.035],
  [0.22, 2.067],
  [0.25, 2.101],
  [0.33, 2.14],
  [0.424, 2.17],
  [0.486, 2.181],
  [0.521, 2.174],
  [0.55, 2.146],
  [0.568, 2.112],
  [0.575, 2.104],
  [0.588, 2.104],
  [0.665, 2.109],
  [0.747, 2.107],
  [0.815, 2.098],
  [0.874, 2.089],
  [0.904, 2.079],
  [0.925, 2.062],
  [0.934, 2.044],
  [0.936, 2.036],
]
const JOIN = 0.755
const TOP = 0.936
const SILL = 0.817
const deckY = (z: number) => TOP + 0.016 * (1 - (z / 0.714) ** 2)
function edge(a: number, y: number, s: number, d = 0) {
  const w = skin(REAR, y)
  const b = 0.536
  const t = Math.max(0, (a - b) / (1 - b))
  const h = 1 - t
  const z = a <= b ? a : b + (w - b) * (1 - h ** 2.3)
  const l = spline(PROFILE, y)
  const c = Math.min(a / b, 1)
  const x = l - 0.014 * c * c - (l - REAR - 0.014) * (0.146 * t + 0.854 * t * t)
  const theta = (1 - h ** 2) * PI * 0.5
  const lip = 0.012 * smooth(0.67, 0.54, a)
  const arch = s < 0 ? 0.058 * smooth(0.125, 0.046, Math.abs(z - 0.46)) : 0
  const h0 = y + (deckY(z) - TOP) * smooth(0.788, TOP, y) + (lip + arch) * smooth(0.305, 0.202, y)
  const slot = Math.hypot(Math.max(a - 0.184, 0), Math.max(Math.abs(y - 0.396) - 0.081, 0))
  const recess = smooth(0.059, 0.027, slot) * Math.max(0, x - 2.087)
  const returnLip = 0.008 * smooth(0.248, 0.213, a) * smooth(0.301, 0.273, y)
  return V(x - recess - returnLip + d * Math.cos(theta), h0, (z + d * Math.sin(theta)) * s)
}
function shell(body: T.Group, hatch: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    const band = (
      root: T.Group,
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      n: number,
      m: number,
    ) => {
      patch(
        root,
        'Rounded rear quarters',
        f.paint,
        n,
        m,
        (u, v) => edge(mix(x0, x1, u), mix(y0, y1, v), s),
        s > 0,
      )
    }
    band(body, 0, 1, 0.202, 0.568, 150, 84)
    band(body, 0, 1, 0.568, SILL, 122, 32)
    band(body, JOIN, 1, SILL, TOP, 28, 34)
    band(hatch, 0, JOIN, SILL, TOP, 94, 34)
    const top = (u: number, v: number) => {
      const near = REAR
      const a = u < 0.925 ? (u * JOIN) / 0.925 : mix(JOIN, 1, (u - 0.925) / 0.075)
      const p = edge(a, TOP, s)
      const z = mix(0.714 * s * u, p.z, v)
      return V(mix(near, p.x, v), deckY(z), z)
    }
    patch(hatch, 'Liftback flange', f.paint, 82, 10, (u, v) => top(0.925 * u, v), s < 0)
    patch(body, 'Rear shoulder', f.paint, 26, 10, (u, v) => top(0.925 + 0.075 * u, v), s < 0)
    sweep(hatch, 'Deck line', f.seal, 0.0019, (t) => top(0.925, t), 26)
    sweep(
      hatch,
      'Hatch shut line',
      f.seal,
      0.0023,
      (t) => edge(JOIN, mix(SILL, TOP, t), s, 0.0006),
      32,
    )
    sweep(hatch, 'Hatch lower seam', f.seal, 0.0023, (t) => edge(JOIN * t, SILL, s, 0.0007), 64)
    sweep(body, 'Bumper separation', f.seal, 0.0023, (t) => edge(t, 0.568, s, 0.0006), 88)
    patch(body, 'Tail closing trim', f.dark, 68, 2, (u, v) =>
      edge(u * JOIN, SILL, s, -0.003).lerp(V(1.906, 0.801, 0.639 * u * s), v),
    )
    patch(body, 'Valance underside', f.dark, 94, 3, (u, v) =>
      edge(u, 0.202, s).lerp(V(REAR, 0.201, 0.756 * u * s), v),
    )
    patch(hatch, 'Folded steel return', f.paint, 68, 5, (u, v) =>
      edge(u * JOIN, SILL, s).lerp(V(1.91, 0.902, 0.66 * u * s), v),
    )
    patch(hatch, 'Liftback end trim', f.dark, 20, 7, (u, v) => {
      const a = edge(JOIN, mix(SILL, TOP, u), s, -0.002)
      return a.lerp(V(1.91, 0.898 + 0.036 * u, 0.658 * s), v)
    })
    patch(body, 'Quarter return', f.paint, 12, 4, (u, v) =>
      edge(JOIN, mix(SILL, TOP, u), s).lerp(V(1.906, 0.811 + u * 0.119, 0.666 * s), v),
    )
    patch(body, 'Quarter seam backing', f.paint, 3, 72, (u, v) =>
      V(1.904 + 0.012 * u, mix(0.202, 0.936, v), s * (skin(REAR, mix(0.202, 0.936, v)) - 0.001)),
    )
    sweep(body, 'Rear bumper to quarter joint', f.dark, 0.0015, (t) =>
      edge(0.988 + 0.012 * t, mix(0.568, 0.618, t), s, 0.001),
    )
  }
  oval(body, 'Spare tyre well', f.dark, V(1.714, 0.231, 0), 0.31, 0.053, 0.385, 24)
}

// The first series has a narrow amber top band and a long fluted red lower
// section, with the reverse lamp next to the licence panel.
function lenses() {
  const w = 1536,
    h = 352
  const map = tex(w, h, (c) => {
    c.fillStyle = '#8f040d'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#671016'
    c.fillRect(0, 0, w, 145)
    const channel = (x: number, y: number, dx: number, dy: number, colors: string[]) => {
      c.save()
      c.translate(x, y)
      c.scale(dx, dy)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.18)
      colors.forEach((shade, i) => g.addColorStop(i / (colors.length - 1), shade))
      c.fillStyle = g
      c.fillRect(-1, -1, 2, 2)
      for (let i = 0.07; i < 1; i += 0.05) {
        c.beginPath()
        c.strokeStyle = '#ffecce33'
        c.lineWidth = 0.013
        c.arc(0, 0, i, 0, 2 * PI)
        c.stroke()
      }
      c.restore()
    }
    channel(140, 72, 124, 62, ['#f8f6ee', '#c7c5bc', '#9ca1a6', '#535a61'])
    for (let i = 0; i < 5; i++)
      channel(399 + 183 * i, 74, 88, 57, ['#df1021', '#b40a17', '#900311', '#64000d'])
    channel(1214, 75, 190, 59, ['#ffdb8e', '#ffad35', '#ec7206', '#aa3601'])
    const r = ['#ff7b63', '#f22a20', '#af0110', '#cc0316', '#70000a']
    channel(265, 248, 247, 91, r)
    channel(792, 248, 273, 91, r)
    channel(1285, 248, 213, 91, r)
    const shine = c.createLinearGradient(0, 0, 0, h)
    for (const [n, k] of [
      [0, '#190007f7'],
      [0.072, '#ffe8c124'],
      [0.25, '#25121d05'],
      [0.38, '#0c060945'],
      [0.411, '#100310dd'],
      [0.437, '#ffdad142'],
      [0.8, '#18000606'],
      [0.924, '#ffa6ad2f'],
      [1, '#110000e5'],
    ] as const)
      shine.addColorStop(n, k)
    c.fillStyle = shine
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < w; i += 10) {
      c.fillStyle = '#26060958'
      c.fillRect(i, 0, 2.2, h)
      c.fillStyle = '#fffff939'
      c.fillRect(i + 3, 0, 2, h)
    }
    for (let i = 0; i < h; i += 13) {
      c.fillStyle = '#25080980'
      c.fillRect(0, i, w, 2)
      c.fillStyle = '#ffded438'
      c.fillRect(0, i + 2, w, 2)
    }
  })
  const m = mat(0xffffff, 0.15, 0.219)
  m.map = map
  m.name = 'ST205 • amber and ruby Koito lenses'
  m.emissive.setHex(0xff7a62)
  m.emissiveMap = tex(w, h, (c) => {
    c.fillStyle = '#300000'
    c.fillRect(0, 0, w, h)
    c.save()
    c.scale(1, 0.52)
    for (const x of [265, 792, 1290]) {
      const g = c.createRadialGradient(x, 467, 3, x, 467, 212)
      g.addColorStop(0, '#ffe0b8')
      g.addColorStop(0.25, '#ff8939')
      g.addColorStop(0.56, '#ff1c08')
      g.addColorStop(1, '#99000600')
      c.fillStyle = g
      c.fillRect(x - 220, 283, 440, 394)
    }
    c.restore()
    c.fillStyle = '#43040565'
    for (let i = 159; i < h; i += 10) c.fillRect(0, i, w, 3)
  })
  return m
}
function lamps(g: T.Group, f: Finish) {
  const lamp = lenses()
  const rim = mat(0x220508, 0.27, 0.27)
  const glow = new T.SpriteMaterial({
    color: 0xff2109,
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (const s of [-1, 1]) {
    const curve = (u: number, v: number, d = 0) => {
      const left = 0.243 + 0.047 * (1 - v) ** 7 + 0.011 * v ** 5
      const right = 0.998 - 0.051 * (1 - v) ** 4 - 0.051 * v ** 5
      const y = mix(0.61 + 0.013 * u ** 4, 0.81 - 0.054 * u ** 6, v)
      return edge(mix(left, right, u), y, s, 0.008 + d + 0.004 * Math.sin(u * PI) * Math.sin(v * PI))
    }
    patch(g, 'Tail lamp', lamp, 90, 30, (u, v) => curve(u, v), s > 0)
    for (const k of [0, 1]) {
      for (const line of [
        (t: number, d: number) => curve(k, t, d),
        (t: number, d: number) => curve(t, k, d),
      ]) {
        patch(g, 'Lamp gasket', rim, 52, 3, (u, v) => line(u, mix(-0.012, 0, v)))
        sweep(g, 'Lamp bezel', f.seal, 0.0031, (t) => line(t, -0.0021), 60)
        sweep(g, 'Lamp rim', rim, 0.0023, (t) => line(t, 0), 60)
      }
    }
    sweep(g, 'Koito divider', rim, 0.0022, (t) => curve(t, 0.585, 0.0003), 69)
    for (const x of [0.173, 0.668, 0.915])
      sweep(g, 'Lens rib', rim, 0.0016, (t) => curve(x, 0.585 + 0.415 * t, 0.0004), 15)
    for (const x of [0.173, 0.515, 0.84]) {
      const sprite = new T.Sprite(glow)
      sprite.position.copy(curve(x, 0.305, 0.017))
      sprite.scale.set(0.272, 0.208, 1)
      g.add(sprite)
    }
  }
  return (brake: boolean, on: boolean) => {
    lamp.emissiveIntensity = brake ? 4.2 : on ? 1.32 : 0.055
    glow.opacity = brake ? 0.68 : on ? 0.261 : 0
  }
}

function block(
  g: T.Group,
  name: string,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.003,
) {
  return add(g, name, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z)
}
function plate(g: T.Group, f: Finish) {
  const sign = plateMaterial()
  sign.emissiveMap = sign.map
  sign.emissive.setHex(0xfff0d4)
  block(g, 'Plate holder', f.dark, 2.091, 0.394, 0, 0.025, 0.178, 0.343, 0.009)
  block(g, 'Polished plate frame', f.chrome, 2.106, 0.394, 0, 0.007, 0.17, 0.335)
  patch(g, 'Yokohama licence plate', sign, 3, 3, (u, v) =>
    V(2.111, 0.394 + 0.165 * (v - 0.5), (0.5 - u) * 0.33),
  )
  for (const s of [1, -1]) {
    block(g, 'Number plate light', f.dark, 2.113, 0.486, 0.111 * s, 0.046, 0.013, 0.075)
    block(g, 'Plate lens', f.chrome, 2.115, 0.48, 0.111 * s, 0.03, 0.004, 0.047, 0.0015)
    const r = s > 0 ? 0.0105 : 0.006
    add(
      g,
      'Inspection seal',
      new T.CylinderGeometry(r, r, 0.007, 21).rotateZ(PI / 2),
      f.chrome,
      2.114,
      0.448,
      0.105 * s,
    )
    block(g, 'Recessed screw', f.seal, 2.118, 0.448, 0.105 * s, 0.001, 0.0013, 0.007, 0.0003)
  }
  return (on: boolean) => (sign.emissiveIntensity = on ? 0.44 : 0.026)
}

function lettering(name: string, text: string, stamp = false) {
  const m = mat(0xffffff, 0.218, 0.34)
  m.name = name
  m.alphaTest = 0.34
  m.map = tex(1024, 168, (c) => {
    const g = c.createLinearGradient(0, 26, 0, 143)
    for (const [i, color] of [
      '#4f5863',
      '#fff',
      '#b2bec8',
      '#50545c',
      '#c0c6cd',
      '#f3f6ff',
    ].entries())
      g.addColorStop(i / 5, color)
    c.font = '900 145px Arial,sans-serif'
    c.save()
    c.setTransform(1, 0, -0.16, 1, 35, 0)
    if (stamp) {
      const p = new Path2D(
        'M164 22H54Q11 22 11 80Q11 139 54 139H164V109H66Q45 109 45 80Q45 51 66 51H164Z M191 22H341V51H228V64H335V93H228V109H341V139H191Z M376 22H414V109H522V139H376Z M556 22H595V139H556Z M790 22H681Q638 22 638 80Q638 139 681 139H790V109H692Q672 109 672 80Q672 51 692 51H790Z M920 22H862L789 139H832L886 49L911 92H872L858 117H927L941 139H987Z',
      )
      c.strokeStyle = '#22262a'
      c.lineWidth = 8
      c.stroke(p)
      c.fillStyle = g
      c.fill(p)
    } else {
      const glyph = text.split('')
      c.scale(1.13, 1)
      c.textAlign = 'center'
      glyph.forEach((v, i) => {
        const x = ((i + 0.5) * 851) / glyph.length
        c.fillStyle = '#ffffff'
        c.fillText(v, x + 1, 143, 124)
        c.strokeStyle = '#161921'
        c.lineWidth = 9
        c.strokeText(v, x, 136, 124)
        c.fillStyle = g
        c.fillText(v, x, 136, 124)
      })
    }
    c.restore()
  })
  return m
}
function badges(g: T.Group, lid: T.Group, f: Finish) {
  const stamp = lettering('CELICA • alloy script', 'CELICA', true)
  patch(g, 'CELICA', stamp, 42, 6, (u, v) => {
    const z = 0.365 * (0.5 - u)
    return edge(Math.abs(z), 0.646 + v * 0.061, z > 0 ? 1 : -1, 0.0026)
  })
  const badge = lettering('GT-FOUR lettering', 'GT-FOUR')
  patch(lid, 'GT-FOUR', badge, 53, 7, (u, v) =>
    edge(0.358 + 0.212 * u, 0.843 + 0.037 * v, -1, 0.0026),
  )
  const silver = mat(0xe0e2e6, 0.76, 0.183)
  silver.name = 'Toyota brightwork'
  const emblem = new T.Group()
  lid.add(emblem)
  const center = edge(0, 0.86, 1, 0.0038)
  emblem.position.copy(center)
  emblem.rotation.z = 0.19
  oval(emblem, 'Toyota mount', f.dark, V(0, 0, 0), 0.004, 0.032, 0.048, 34)
  for (const [z, y, cy, r] of [
    [0.046, 0.031, 0, 0.0026],
    [0.011, 0.026, -0.003, 0.0027],
    [0.033, 0.013, 0.013, 0.0023],
  ]) {
    const pts = Array.from({ length: 48 }, (_, i) => {
      const a = (i * PI) / 24
      return V(0.005 + 0.001 * Math.cos(a), cy + y * Math.cos(a), z * Math.sin(a))
    })
    trace(emblem, 'Toyota oval', silver, r, pts, 9, true, 60)
  }
  const lock = edge(0, 0.748, 1, 0.002)
  for (const [r, d, m] of [
    [0.0165, 0.001, f.dark],
    [0.014, 0.003, silver],
    [0.009, 0.004, f.chrome],
  ] as const) {
    add(
      g,
      'Lock cylinder',
      new T.CylinderGeometry(r, r, 0.003, 28).rotateZ(PI / 2),
      m,
      lock.x + d,
      lock.y,
      0,
    )
  }
  block(g, 'Key', f.seal, lock.x + 0.006, lock.y, 0, 0.001, 0.002, 0.013, 0.0004)
  for (const side of [-1, 1]) {
    sweep(g, 'Lock surround', f.seal, 0.0019, (t) => edge(t * 0.24, 0.792, side, 0.001), 22)
    patch(g, 'Handle rebate', f.dark, 16, 4, (u, v) =>
      edge((0.069 + 0.023 * v) * u, 0.776 + 0.016 * v, side, 0.0017),
    )
  }
}
function exhaust(g: T.Group, f: Finish) {
  const z = -0.457
  const metal = mat(0x8a8a87, 0.761, 0.29)
  const soot = mat(0x030304, 0.06, 0.91)
  const skin = mat(0x676461, 0.67, 0.401)
  metal.name = 'Brushed tailpipe'
  soot.name = 'Exhaust soot'
  skin.name = 'Oval stainless silencer'
  const shell = add(
    g,
    'Main muffler',
    new T.CylinderGeometry(0.113, 0.113, 0.407, 41).rotateZ(-PI / 2),
    skin,
    1.817,
    0.207,
    z,
  )
  shell.scale.y = 0.722
  for (const x of [1.617, 1.642, 2.012]) {
    const bead = add(
      g,
      'Muffler bead',
      new T.TorusGeometry(0.113, 0.003, 7, 48).rotateY(PI / 2),
      metal,
      x,
      0.207,
      z,
    )
    bead.scale.y = 0.722
  }
  trace(g, 'Pipe from catalytic converter', metal, 0.033, [
    V(1.289, 0.191, -0.175),
    V(1.453, 0.201, -0.205),
    V(1.55, 0.207, -0.438),
    V(1.662, 0.207, z),
  ])
  const tip = (a: number, x: number, r: number) =>
    V(x, 0.207 + r * Math.cos(a * PI * 2), z + r * Math.sin(a * PI * 2))
  for (const [x1, x2, r1, r2, m] of [
    [1.988, 2.087, 0.048, 0.057, metal],
    [2.087, 2.176, 0.057, 0.057, f.chrome],
    [2.176, 2.18, 0.057, 0.054, metal],
    [2.18, 2.174, 0.054, 0.051, f.chrome],
    [2.174, 2.019, 0.051, 0.049, soot],
  ] as const) {
    patch(g, 'Rolled exhaust', m, 48, 3, (u, v) => tip(u, mix(x1, x2, v), mix(r1, r2, v)))
  }
  add(g, 'Black bore', new T.CircleGeometry(0.049, 42).rotateY(PI / 2), soot, 2.021, 0.207, z)
  trace(g, 'Towing eye', f.dark, 0.008, [
    V(1.914, 0.232, 0.47),
    V(1.942, 0.16, 0.471),
    V(1.993, 0.153, 0.474),
    V(1.993, 0.23, 0.471),
  ])
}

// Wing profile is exposed so that paint and optional decals use the same surface.
function blade(u: number, v: number, lower: boolean) {
  const angle = Math.acos(1 - 2 * u)
  const shape = Math.sin(angle) * (0.018 - 0.012 * u)
  const x = 1.891 + 0.233 * u + 0.026 * v * v
  const y = 1.164 + 0.039 * u + 0.011 * v * v
  return V(x, y + (lower ? -1 : 1) * (0.0036 + shape), v * 0.635)
}
export function wingPoint(u: number, v: number) {
  return blade(u, v, false)
}

const POSTS = [
  [0, 1.679, 2.011, 0.581, 0.048],
  [0.038, 1.716, 2.005, 0.583, 0.043],
  [0.203, 1.775, 2.006, 0.584, 0.037],
  [0.546, 1.856, 2.046, 0.59, 0.031],
  [0.683, 1.875, 2.06, 0.59, 0.03],
  [0.774, 1.898, 2.081, 0.591, 0.029],
  [0.885, 1.915, 2.121, 0.591, 0.033],
  [1, 1.922, 2.147, 0.59, 0.044],
]
function riser(u: number, v: number, s: number, side: number) {
  const a = spline(POSTS, v),
    b = spline(POSTS, v, 2)
  const center = spline(POSTS, v, 3)
  const rx = spline(POSTS, v, 4)
  const z = center + rx * side * Math.pow(Math.max(0, 1 - Math.abs(2 * u - 1) ** 4), 0.48)
  const x = mix(a, b, u)
  const level = deckY(z) - 0.005
  const h = mix(level, 1.174 + u * 0.038, v)
  return V(x, h, s * z)
}
function wing(lid: T.Group, f: Finish) {
  const group = new T.Group()
  group.name = 'GT_FOUR_Wing'
  group.userData.dynamic = true
  lid.add(group)
  const label = lettering('GT-FOUR • raised riser lettering', 'GT-FOUR')
  for (const s of [-1, 1]) {
    for (const side of [1, -1]) {
      const p = (u: number, v: number) => riser(0.5 - 0.5 * Math.cos(PI * u), v, s, side)
      patch(group, 'WRC raised end support', f.paint, 48, 33, p, s * side < 0)
      for (const h of [0.026, 0.611])
        sweep(group, 'Riser joint', f.dark, h === 0.026 ? 0.0018 : 0.0011, (t) => p(t, h), 43)
    }
    for (const v of [0, 1]) {
      patch(group, 'Riser cap', f.paint, 34, 6, (u, w) =>
        riser(0.5 - 0.5 * Math.cos(PI * u), v, s, w * 2 - 1),
      )
    }
    patch(
      group,
      'GT-FOUR riser',
      label,
      34,
      9,
      (u, v) => {
        const p = riser(0.5 + 0.37 * s * (u - 0.5) * 2, 0.249 + 0.175 * v, s, 1)
        p.z += s * 0.0013
        return p
      },
      false,
    )
  }
  const chord = (t: number) => 0.5 - 0.5 * Math.cos(t * PI)
  for (const bottom of [false, true]) {
    patch(group, 'WRC foil', f.paint, 40, 84, (u, v) => blade(chord(u), 2 * v - 1, bottom), !bottom)
  }
  for (const k of [0, 1]) {
    patch(group, 'Trailing edge', f.paint, 84, 3, (t, u) =>
      blade(k, 2 * t - 1, true).lerp(blade(k, 2 * t - 1, false), u),
    )
    patch(group, 'Foil end cap', f.paint, 38, 4, (t, u) =>
      blade(chord(t), 2 * k - 1, true).lerp(blade(chord(t), 2 * k - 1, false), u),
    )
  }
  return (on: boolean) => {
    group.visible = on
  }
}
export function createTail(body: T.Group, hatch: T.Group, f: Finish) {
  shell(body, hatch, f)
  const lights = lamps(body, f)
  const plateLight = plate(body, f)
  badges(body, hatch, f)
  exhaust(body, f)
  const setWing = wing(hatch, f)
  const tailLights = (brake: boolean, on: boolean) => {
    lights(brake, on)
    plateLight(on)
  }
  tailLights(false, false)
  return { tailLights, setWing }
}
