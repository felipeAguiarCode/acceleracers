import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  patch,
  mat,
  tex,
  mix,
  smooth,
  clamp,
  haloTexture,
  spline,
  type Finish,
  type XYZ,
} from './geometry'
import type { Style } from './car'
import { point } from './body'

function imageFinish(map: T.Texture, name: string, metal = 0.1, rough = 0.27) {
  const m = mat(0xffffff, metal, rough)
  m.name = name
  m.map = map
  return m
}

function brushed(c: CanvasRenderingContext2D, y: number, h: number) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  ;['#868991', '#fcffff', '#c9d2d8', '#717985', '#fafafa', '#9aa5b1', '#eef0f3'].forEach((v, i) =>
    g.addColorStop(i / 6, v),
  )
  return g
}

export function fiatBadge() {
  const map = tex(512, 512, (c) => {
    const ring = (r: number, col: string | CanvasGradient) => {
      c.beginPath()
      c.arc(256, 256, r, 0, 2 * PI)
      c.fillStyle = col
      c.fill()
    }
    ring(255, '#1c2125')
    ring(252, brushed(c, 0, 512))
    ring(243, '#83808a')
    ring(240, brushed(c, 0, 429))
    const ruby = new Path2D(
      'M59 132Q65 81 121 65Q256 40 391 65Q447 81 453 132L433 356Q412 465 256 467Q100 465 79 356Z',
    )
    const enamel = c.createLinearGradient(0, 60, 0, 461)
    ;['#720012', '#c11229', '#a4051d', '#740511', '#790511', '#d62a3a'].forEach((v, i) =>
      enamel.addColorStop(i / 5, v),
    )
    c.lineWidth = 18
    c.strokeStyle = '#50545e'
    c.stroke(ruby)
    c.lineWidth = 13
    c.strokeStyle = brushed(c, 0, 507)
    c.stroke(ruby)
    c.fillStyle = enamel
    c.fill(ruby)
    c.save()
    c.clip(ruby)
    c.fillStyle = '#32010639'
    for (let i = 13; i < 440; i += 5) c.fillRect(i, 20, 2, 470)
    c.restore()
    const glyphs = new Path2D(
      'M94 127H176V152H134L140 224H175V248H142L153 380H122Z M188 127H226L231 380H202Z M246 380V127H307Q339 206 333 380H304V248H277L276 380Z M278 224H304Q301 185 292 152H278Z M319 127H419L417 152H388L370 380H342L352 152H327Z',
    )
    c.strokeStyle = '#37020c'
    c.lineWidth = 7
    c.stroke(glyphs)
    c.fillStyle = '#ffffff'
    c.fill(glyphs, 'evenodd')
    c.strokeStyle = '#ffffff7d'
    c.lineWidth = 2
    c.stroke(glyphs)
  })
  const m = imageFinish(map, 'FIAT • rubi e cromo', 0.17, 0.19)
  m.alphaTest = 0.45
  m.emissiveMap = map
  m.emissive.setHex(0x777777)
  return m
}

export function plateMaterial() {
  const canvas = tex(1200, 390, (c) => {
    c.fillStyle = '#dbdcd8'
    c.fillRect(0, 0, 1200, 390)
    c.strokeStyle = '#25232a'
    c.lineWidth = 10
    c.beginPath()
    c.roundRect(15, 15, 1170, 360, 23)
    c.stroke()
    c.fillStyle = '#191d22'
    c.strokeStyle = '#989a99'
    c.lineWidth = 4
    c.strokeRect(261, 23, 678, 78)
    c.textAlign = 'center'
    c.font = 'bold 71px Arial,sans-serif'
    c.fillText('MG - BETIM', 600, 89)
    c.font = 'bold 296px Arial,sans-serif'
    c.translate(600, 344)
    c.scale(1058 / c.measureText('MIL-1000').width, 1.045)
    c.fillText('MIL-1000', 0, 0)
  })
  const m = imageFinish(canvas, 'MIL-1000 • MG – Betim', 0.055, 0.44)
  m.emissiveMap = canvas
  m.emissive.setHex(0xfff2d4)
  m.emissiveIntensity = 0.12
  return m
}

const box = (g: T.Group, name: string, m: T.Material, p: XYZ, d: XYZ, r = 0.003) =>
  add(g, name, new RoundedBoxGeometry(...d, 2, r), m, ...p)
const disc = (g: T.Group, name: string, m: T.Material, p: XYZ, r: number, l: number) =>
  add(g, name, new T.CylinderGeometry(r, r, l, 28).rotateZ(PI / 2), m, ...p)
const BASE = 0.459,
  BELT = 0.873,
  ROOF = 1.396,
  SPLIT = 0.722
const width = (h: number) =>
  h < BELT ? point(1.733, h, 1).z : archWidth((h - BELT) / (ROOF - BELT))
function archWidth(t: number) {
  return mix(0.75 - (0.013 * 0.168 * t) / 2.323, 0.649, t) + 0.005 * Math.sin(PI * t)
}
const gateEdge = (h: number) => 0.693 - 0.101 * clamp((h - BELT) / (ROOF - BELT))
const notch = (h: number) =>
  0.515 -
  0.009 * Math.sin(PI * clamp((h - BASE) / (SPLIT - BASE))) +
  0.037 * smooth(0.679, SPLIT, h) ** 3
const windowEdge = (h: number) =>
  gateEdge(h) - 0.058 - 0.03 * (smooth(0.941, 0.883, h) ** 3 + smooth(1.291, 1.35, h) ** 3)
const station = [
  [BASE, 1.763],
  [0.471, 1.772],
  [0.578, 1.79],
  [0.601, 1.793],
  [0.64, 1.792],
  [0.839, 1.788],
  [0.87, 1.784],
  [0.894, 1.778],
  [1.303, 1.634],
  [1.365, 1.61],
  [1.385, 1.6],
  [ROOF, 1.59],
]
// Height and width describe the projected press lines before the roof crown
// and the shoulder radius are added. All seals and lighting sample this skin.
function skin(z: number, h: number, d = 0) {
  const t = clamp((h - BELT) / (ROOF - BELT))
  const a = z / width(h)
  const k = clamp((Math.abs(a) - 0.8) / 0.2)
  const x0 = 1.733 - 0.168 * t
  const crown = 0.049 * t ** 3 * (1 - 0.45 * a * a - 0.55 * a ** 6)
  const roofBend = 0.017 * Math.sin((PI * (x0 + 0.103)) / 1.668)
  const taper = (-0.012 * 0.168 * t * (1 - t)) / 2.323 + roofBend * 0.15 * t
  const bow = (spline(station, h) - x0 - 0.014 * a * a) * Math.sqrt(1 - k * k)
  return V(x0 + bow + d, h + crown + taper, z)
}
function sheet(
  g: T.Group,
  name: string,
  m: T.Material,
  h0: number,
  h1: number,
  lo: (h: number) => number,
  hi: (h: number) => number,
  offset = 0,
  inside = false,
) {
  patch(
    g,
    name,
    m,
    53,
    31,
    (u, v) => {
      const h = mix(h0, h1, v)
      return skin(mix(hi(h), lo(h), u), h, offset)
    },
    inside,
  )
}
function rolled(g: T.Group, f: Finish, fn: (u: number) => T.Vector3, depth: number) {
  patch(g, 'Folded seam', f.paint, 60, 3, (u, v) => fn(u).add(V(-depth * v, 0, 0)))
  sweep(g, 'Gasket', f.seal, 0.0037, (t) => fn(t).add(V(-0.002, 0, 0)), 63)
}

function windowPanel(lid: T.Group, f: Finish) {
  const bottom = 0.883,
    top = 1.35
  const screen = (u: number, v: number, off = 0) => {
    const h = mix(bottom, top, v)
    return skin(windowEdge(h) * (1 - 2 * u), h, off)
  }
  const glass = f.glass.clone()
  glass.name = 'Vigia traseira'
  glass.side = T.DoubleSide
  glass.forceSinglePass = true
  glass.opacity = 0.6
  const pane = patch(lid, 'Rear glass', glass, 84, 69, screen)
  pane.renderOrder = 2
  const conductor = mat(0x703616, 0.12, 0.62)
  for (let i = 1; i < 12; i++)
    sweep(lid, 'Defogger', conductor, 0.00059, (t) => screen(t, i / 12, 0.0004))
  for (const s of [1, -1]) {
    const ends = [(u: number) => screen((s + 1) / 2, u), (u: number) => screen(u, (s + 1) / 2)]
    for (const border of ends) {
      sweep(lid, 'Vigia • borracha', f.seal, 0.015, border, 83)
      sweep(lid, 'Vigia • friso', f.dark, 0.004, (t) => border(t).add(V(0.013, 0.003, 0)), 83)
      patch(lid, 'Window return', f.dark, 76, 3, (t, v) => border(t).add(V(-0.026 * v, 0, 0)))
    }
  }

  for (const u of [0, 1])
    for (const v of [0, 1]) {
      const p = screen(u, v)
      add(lid, 'Rubber corner', new T.SphereGeometry(0.015, 16, 10), f.seal, p.x, p.y, p.z)
    }

  // A single-arm wiper mounted at the tailgate centre parks to the right.
  const hub = skin(0, 0.849, 0.017)
  disc(lid, 'Wiper motor seal', f.seal, hub.toArray(), 0.03, 0.045)
  disc(
    lid,
    'Wiper nut',
    f.dark,
    hub
      .clone()
      .add(V(0.021, 0, 0))
      .toArray(),
    0.022,
    0.019,
  )
  const blade = (t: number) => skin(-0.139 - 0.405 * t, 0.939 + 0.01 * t, 0.011)
  sweep(lid, 'Rear wiper rubber', f.seal, 0.0062, (t) => blade(t).add(V(-0.007, 0, 0)))
  sweep(lid, 'Rear wiper rail', f.dark, 0.0062, blade)
  const mount = blade(0.485).add(V(0.022, 0, 0))
  for (const t of [0.146, 0.814]) {
    const arm = blade(t)
    trace(lid, 'Wiper bow', f.dark, 0.006, [
      arm,
      arm.clone().add(V(0.008, 0.007, 0)),
      mount
        .clone()
        .lerp(arm, 0.32)
        .add(V(0.004, 0.003, 0)),
      mount,
    ])
  }
  trace(lid, 'Wiper arm', f.dark, 0.01, [
    hub.clone().add(V(0.025, 0, 0)),
    hub.clone().add(V(0.024, 0.034, -0.095)),
    V(1.814, 0.924, -0.231),
    mount,
  ])
  trace(lid, 'Wiper cover', f.seal, 0.016, [
    hub.clone().add(V(0.024, 0, 0)),
    hub.clone().add(V(0.024, 0.028, -0.078)),
  ])
}

function hatch(body: T.Group, lid: T.Group, f: Finish) {
  const inner = mat(0x191b20, 0.01, 0.65)
  for (const [m, d] of [
    [f.paint, 0],
    [inner, -0.027],
  ] as const) {
    const full = (a: number, b: number, edge: (h: number) => number) =>
      sheet(lid, 'Tailgate', m, a, b, (h) => -edge(h), edge, d, d < 0)
    full(BASE, SPLIT, notch)
    full(SPLIT, 0.883, gateEdge)
    full(1.35, ROOF, gateEdge)
    for (const s of [-1, 1])
      sheet(
        lid,
        'Hatch surround',
        m,
        0.883,
        1.35,
        (h) => (s > 0 ? windowEdge(h) : -gateEdge(h)),
        (h) => (s > 0 ? gateEdge(h) : -windowEdge(h)),
        d,
        d < 0,
      )
  }
  for (const s of [-1, 1]) {
    rolled(lid, f, (t) => skin(s * notch(mix(BASE, SPLIT, t)), mix(BASE, SPLIT, t)), 0.027)
    rolled(lid, f, (t) => skin(s * mix(notch(SPLIT), gateEdge(SPLIT), t), SPLIT), 0.027)
    rolled(lid, f, (t) => skin(s * gateEdge(mix(SPLIT, ROOF, t)), mix(SPLIT, ROOF, t)), 0.027)
    const zAt = (h: number) => s * gateEdge(h)
    sheet(
      body,
      'Dobradiça • painel',
      f.paint,
      SPLIT,
      ROOF,
      (h) => (s > 0 ? zAt(h) : -width(h)),
      (h) => (s > 0 ? width(h) : zAt(h)),
    )
    const opening = (u: number) => {
      const h = mix(SPLIT, ROOF, u)
      return skin(zAt(h), h, -0.033)
    }
    patch(body, 'Pillar return', inner, 48, 3, (u, v) =>
      opening(u).add(V(-0.055 * v, 0, -s * 0.028 * v)),
    )
    patch(body, 'Hatch channel', f.paint, 48, 3, (u, v) => opening(u).add(V(0.033 * v, 0, 0)))
    sweep(body, 'Aperture seal', f.seal, 0.012, (t) =>
      opening(t).add(V(-0.006, -0.005, -0.019 * s)),
    )
    patch(body, 'Hatch channel flange', inner, 37, 9, (u, v) => {
      const h = mix(BASE, SPLIT, u)
      return skin(s * notch(h), h, -0.037 - 0.06 * v).add(V(0, 0, -0.025 * s * v))
    })
    sweep(body, 'Seal • lower', f.seal, 0.014, (t) => {
      const h = mix(BASE, SPLIT, t)
      return skin(s * notch(h), h, -0.041).add(V(0, 0, -0.008 * s))
    })
    box(body, 'Lamp housing', inner, [1.674, 0.586, 0.608 * s], [0.121, 0.265, 0.217], 0.022)
    box(body, 'Liftgate reveal', f.paint, [1.698, 0.694, 0.6 * s], [0.099, 0.046, 0.195], 0.01)
  }
  rolled(lid, f, (t) => skin((t * 2 - 1) * notch(BASE), BASE), 0.027)
  rolled(lid, f, (t) => skin((t * 2 - 1) * gateEdge(ROOF), ROOF), 0.027)
  patch(body, 'Rear roof lip', f.paint, 89, 8, (u, v) => {
    const z = 0.649 * (1 - 2 * u)
    const p = skin(z, ROOF)
    return V(mix(1.565, p.x, v), p.y, p.z)
  })
  trace(
    body,
    'Upper weatherstrip',
    f.seal,
    0.017,
    Array.from({ length: 27 }, (_, i) =>
      skin(0.61 * (i / 13 - 1), ROOF, -0.033).add(V(0, -0.02, 0)),
    ),
  )
  box(body, 'Rear floor jamb', f.paint, [1.674, 0.404, 0], [0.153, 0.085, 1.19], 0.011)
  box(body, 'Trunk sill', inner, [1.684, 0.445, 0], [0.101, 0.024, 1.021], 0.006)
  box(body, 'Threshold latch', f.chrome, [1.683, 0.456, 0], [0.032, 0.019, 0.048])
  for (let i = -12; i <= 12; i++) {
    if (!i) continue
    box(body, 'Sill rib', f.dark, [1.681, 0.457, 0.039 * i], [0.066, 0.002, 0.008], 0.001)
  }
  box(lid, 'Inside handle', f.seal, [1.73, 0.534, -0.247], [0.04, 0.041, 0.17], 0.012)
  box(lid, 'Inside latch', f.seal, [1.737, 0.472, 0], [0.067, 0.045, 0.078], 0.008)
  box(lid, 'Wiper drive', inner, [1.741, 0.819, 0], [0.058, 0.121, 0.29], 0.013)
  windowPanel(lid, f)
}

// Optics with a clear reversing and indicator compartment above the ruby lens.
function lensPattern(mask = false) {
  return tex(768, 768, (c) => {
    c.fillStyle = mask ? '#000' : '#8b0319'
    c.fillRect(0, 0, 768, 768)
    const bulb = (x: number, y: number, r: number, colors: string[]) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
      c.fillStyle = g
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    if (mask) {
      bulb(265, 502, 219, ['white', '#fefefe', '#888888', 'black'])
      c.fillStyle = '#404040'
      c.fillRect(39, 657, 700, 74)
      return
    }
    c.fillStyle = brushed(c, 0, 375)
    c.fillRect(0, 0, 768, 375)
    for (const [x, y, r] of [
      [150, 198, 174],
      [420, 200, 173],
      [253, 507, 231],
      [622, 499, 192],
    ]) {
      const upper = y < 360
      bulb(
        x,
        y,
        r,
        upper
          ? [
              '#ebe9da',
              x === 420 ? '#eba15d' : '#a8acb4',
              '#36333a',
              '#818189',
              '#f3f6f1',
              '#98989900',
            ]
          : ['#ff6056', '#fb0519', '#db0111', '#ac032900'],
      )
      for (let j = 24; j < r; j += 15) {
        c.lineWidth = 5
        c.strokeStyle = upper ? '#fff9de66' : '#ff5b554d'
        c.beginPath()
        c.arc(x, y, j, 0, 2 * PI)
        c.stroke()
      }
    }
    c.fillStyle = '#ac0012'
    c.fillRect(0, 375, 768, 47)
    c.fillStyle = '#171722af'
    c.fillRect(304, 10, 9, 351)
    c.fillRect(569, 10, 9, 351)
    c.fillStyle = '#c80b11'
    c.fillRect(25, 649, 730, 92)
    for (let i = 0; i < 768; i += 10) {
      for (let j = 0; j < 768; j += 11) {
        c.fillStyle = j > 648 ? '#ff645e84' : j < 390 ? '#fffeef74' : '#fe454591'
        c.fillRect(i, j, 6, 5)
      }
      c.fillStyle = '#10041444'
      c.fillRect(i + 6, 0, 2, 768)
      c.fillStyle = '#fff4de69'
      c.fillRect(i, 0, 2, 768)
    }
    for (let j = 0; j < 768; j += 13) {
      c.fillStyle = '#23070939'
      c.fillRect(0, j, 768, 3)
    }
    c.strokeStyle = '#120a16c3'
    c.lineWidth = 26
    c.strokeRect(0, 0, 768, 768)
    c.fillStyle = '#420012'
    c.fillRect(0, 373, 768, 9)
  })
}

function optics(g: T.Group, f: Finish) {
  const lights = imageFinish(lensPattern(), 'Mille Fire • lanternas', 0.19, 0.23)
  lights.emissiveMap = lensPattern(true)
  lights.emissive.setHex(0xff2020)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    color: 0xff0c0b,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (const s of [-1, 1]) {
    const lens = (u: number, v: number) => {
      const h = mix(BASE, SPLIT, v)
      const z = mix(notch(h), width(h), u)
      const p = skin(z * s, h)
      p.x += Math.sqrt(1 - u * u) * (0.007 + 0.008 * Math.sin(v * PI) * Math.sin(u * PI))
      return p
    }
    patch(g, 'Lanterna traseira', lights, 48, 39, lens, s > 0)
    for (const b of [0, 1]) {
      for (const edge of [(t: number) => lens(t, b), (t: number) => lens(b, t)]) {
        sweep(g, 'Tail lamp • gasket', f.seal, 0.005, edge, 60)
        patch(g, 'Tail lamp • housing', f.dark, 59, 3, (u, v) =>
          edge(u).add(V(-0.056 * v, 0, -0.009 * s * v)),
        )
      }
    }
    const sprite = new T.Sprite(glow)
    sprite.name = 'Rear stop glow'
    sprite.position.copy(lens(0.31, 0.34)).add(V(0.026, 0, 0))
    sprite.scale.set(0.331, 0.275, 1)
    g.add(sprite)
  }
  return (brake: boolean, lit: boolean) => {
    glow.opacity = brake ? 0.64 : lit ? 0.073 : 0
    lights.emissiveIntensity = brake ? 3.9 : lit ? 0.747 : 0.057
  }
}

const bumpRows = [
  [0.207, 1.772, 0.747],
  [0.219, 1.786, 0.751],
  [0.25, 1.796, 0.755],
  [0.255, 1.792, 0.754],
  [0.262, 1.8, 0.757],
  [0.335, 1.822, 0.776],
  [0.35, 1.825, 0.778],
  [0.354, 1.831, 0.78],
  [0.364, 1.839, 0.781],
  [0.426, 1.842, 0.783],
  [0.434, 1.837, 0.781],
  [0.445, 1.806, 0.771],
  [0.455, 1.756, 0.761],
]
function bumper(g: T.Group, f: Finish) {
  const plastic = mat(0x2a2b2d, 0.045, 0.594)
  plastic.name = 'Cinta de proteção'
  const shell = (h: number, q: number, s: number) => {
    const max = spline(bumpRows, h),
      w = spline(bumpRows, h, 2)
    const theta = (clamp((q - 0.66) / 0.19) * PI) / 2
    const z = q < 0.66 ? q : 0.66 + (w - 0.66) * Math.sin(theta)
    const x0 = 1.716
    const x =
      x0 +
      (max - x0 - 0.016 * (Math.min(q, 0.66) / 0.66) ** 2) * Math.cos(theta) -
      (Math.max(0, q - 0.85) * 0.126) / 0.15
    const pocket =
      (1 - smooth(0.221, 0.262, z)) * smooth(0.244, 0.258, h) * (1 - smooth(0.393, 0.409, h))
    return V(mix(x, 1.776, pocket), h, s * z)
  }
  for (const s of [1, -1]) {
    for (const [lo, hi, mat] of [
      [0.207, 0.351, f.paint],
      [0.351, 0.455, plastic],
    ] as const)
      patch(g, 'Rear bumper', mat, 115, 47, (u, v) => shell(mix(lo, hi, v), u, s), s > 0)
    for (const h of [0.207, 0.455]) {
      patch(
        g,
        'Bumper return',
        h < 0.4 ? f.dark : plastic,
        112,
        4,
        (u, v) => {
          const p = shell(h, u, s)
          return p.lerp(V(1.59, h, s * 0.71 * u), v)
        },
        s > 0 === h < 0.4,
      )
    }
    sweep(g, 'Rear bumper • bead', plastic, 0.0021, (t) => shell(0.351, t, s))
    patch(g, 'Bumper corner', plastic, 37, 4, (u, v) =>
      shell(mix(0.207, 0.455, u), 1, s).add(V(0, 0, -s * 0.059 * v)),
    )
  }
  box(g, 'License plate bracket', f.dark, [1.781, 0.326, 0], [0.014, 0.144, 0.42], 0.006)
  box(g, 'License plate edge', f.chrome, [1.79, 0.326, 0], [0.01, 0.133, 0.403], 0.005)
  const plate = plateMaterial()
  add(g, 'MIL-1000', new T.PlaneGeometry(0.4, 0.13).rotateY(PI / 2), plate, 1.7956, 0.326, 0)
  for (const s of [-1, 1]) {
    disc(g, 'Bolt recess', f.dark, [1.798, 0.367, s * 0.136], 0.0075, 0.003)
    disc(g, 'Bolt', f.chrome, [1.801, 0.367, s * 0.136], 0.005, 0.004)
    box(g, 'Tag lamp', f.dark, [1.805, 0.405, 0.141 * s], [0.037, 0.012, 0.08], 0.004)
    box(g, 'Tag lamp lens', f.chrome, [1.805, 0.399, 0.141 * s], [0.031, 0.002, 0.062], 0.001)
  }
  // The recessed plate well is directly above the low factory muffler.
  const metal = mat(0x808486, 0.75, 0.37)
  metal.name = 'Abafador'
  box(g, 'Muffler', metal, [1.546, 0.193, 0.432], [0.292, 0.122, 0.213], 0.038)
  trace(g, 'Tubo de escape', metal, 0.022, [
    V(1.472, 0.208, 0.423),
    V(1.609, 0.197, 0.425),
    V(1.723, 0.189, 0.439),
    V(1.779, 0.185, 0.443),
  ])
  for (const [r, l, x, m] of [
    [0.024, 0.126, 1.788, metal],
    [0.021, 0.127, 1.788, f.seal],
    [0.0248, 0.009, 1.848, metal],
  ] as const)
    add(
      g,
      'Saída de escape',
      new T.CylinderGeometry(r, r, l, 31, 1, true).rotateZ(PI / 2),
      m,
      x,
      0.185,
      0.443,
    )
  disc(g, 'Bore', f.seal, [1.789, 0.185, 0.443], 0.021, 0.002)
  add(
    g,
    'Tailpipe rim',
    new T.TorusGeometry(0.0227, 0.002, 8, 31).rotateY(PI / 2),
    metal,
    1.851,
    0.185,
    0.443,
  )
  return (on: boolean) => {
    plate.emissiveIntensity = on ? 0.46 : 0.12
  }
}

function signage(lid: T.Group, f: Finish) {
  disc(lid, 'FIAT • suporte', f.chrome, [1.792, 0.761, 0], 0.049, 0.012)
  add(
    lid,
    'FIAT • rubi',
    new T.PlaneGeometry(0.098, 0.098).rotateY(PI / 2),
    fiatBadge(),
    1.7986,
    0.761,
    0,
  )
  disc(lid, 'Cilindro', f.dark, [1.786, 0.523, 0], 0.019, 0.021)
  disc(lid, 'Fechadura', f.chrome, [1.797, 0.523, 0], 0.011, 0.004)
  box(lid, 'Keyway', f.seal, [1.8, 0.523, 0], [0.003, 0.013, 0.002], 0.001)
  const emblem = (m: T.Material, y: number, z: number, w: number, h: number) => {
    patch(lid, 'Mille Fire • emblema', m, 28, 11, (u, v) =>
      skin(z + w * (0.5 - u), y + h * (v - 0.5), 0.003),
    )
  }
  const stamp = (name: string, x: number, y: number, w: number, h: number, size: number) => {
    const m = imageFinish(
      tex(640, 208, (c) => {
        c.textAlign = 'center'
        c.font = 'italic bold ' + size + 'px Arial,sans-serif'
        c.translate(320, 178)
        c.scale(595 / c.measureText(name).width, 1)
        c.lineWidth = 19
        c.lineJoin = 'round'
        c.strokeStyle = '#232329'
        c.strokeText(name, 0, 0)
        c.fillStyle = brushed(c, -170, 180)
        c.fillText(name, 0, 0)
      }),
      name,
    )
    m.alphaTest = 0.41
    emblem(m, y, x, w, h)
  }
  stamp('Mille', 0.449, 0.789, 0.148, 0.052, 211)
  stamp('Fire', 0.379, 0.753, 0.083, 0.032, 193)
  const economy = imageFinish(
    tex(639, 131, (c) => {
      c.strokeStyle = '#4b5157'
      c.lineWidth = 10
      c.beginPath()
      c.roundRect(13, 12, 612, 108, 26)
      c.stroke()
      c.fillStyle = brushed(c, 0, 128)
      c.fill()
      c.fillStyle = '#154b83'
      c.font = 'italic bold 108px Arial,sans-serif'
      c.fillText('economy', 72, 86, 501)
    }),
    'Economy',
  )
  economy.alphaTest = 0.41
  emblem(economy, 0.791, -0.441, 0.157, 0.034)
  const services = new Map<Style, T.Group>()
  for (const style of ['rescue', 'fiber'] as const) {
    const isRescue = style === 'rescue'
    const base = isRescue ? '#11161d' : '#082a60',
      accent = isRescue ? '#dc101c' : '#0068df'
    const decor = new T.Group()
    decor.name = isRescue ? 'Resgate • 01' : 'Giro Fibra • 07'
    const strip = imageFinish(
      tex(1536, 145, (c) => {
        c.fillStyle = base
        c.fillRect(0, 0, 1536, 145)
        for (let s of [1, -1]) {
          c.save()
          c.translate(768, 0)
          c.scale(s, 1)
          c.fillStyle = accent
          c.fillRect(314, 0, 454, 145)
          c.fillStyle = isRescue ? '#ffffff' : '#ffca05'
          for (let i = 0; i < 5; i++)
            c.fill(new Path2D('M' + (329 + 110 * i) + ' 0h54l80 145h-54Z'))
          c.restore()
        }
        c.font = 'italic 900 92px Arial,sans-serif'
        c.fillStyle = '#ffffff'
        c.textAlign = 'center'
        c.fillText(isRescue ? 'RESGATE   01' : 'GIRO FIBRA   07', 768, 106, 549)
      }),
      decor.name,
    )
    patch(decor, 'Reflective chevrons', strip, 66, 9, (u, v) =>
      skin(0.5 - u, 0.605 + 0.093 * v, 0.0021),
    )
    decor.userData.dynamic = true
    lid.add(decor)
    services.set(style, decor)
  }
  return (style: Style) => {
    services.forEach((g, id) => {
      g.visible = style === id
    })
  }
}

function actuators(car: T.Group, body: T.Group, lid: T.Group, hinge: T.Group, f: Finish) {
  const stayLinks: (() => void)[] = []
  for (const s of [1, -1]) {
    const suffix = s === 1 ? '_L' : '_R'
    const base = V(1.636, 0.756, 0.644 * s),
      end = V(1.602, 1.215, 0.579 * s)
    const stay = new T.Group()
    stay.name = 'RearStay' + suffix
    stay.position.copy(base)
    car.add(stay)
    const len = 0.358
    add(stay, 'Lift cylinder', new T.CylinderGeometry(0.0105, 0.0105, len, 16), f.dark, 0, len / 2)
    add(
      stay,
      'Piston seal',
      new T.CylinderGeometry(0.0115, 0.0115, 0.013, 16),
      f.chrome,
      0,
      len - 0.006,
    )
    const ram = add(stay, 'RearRam' + suffix, new T.CylinderGeometry(0.005, 0.005, 1, 16), f.chrome)
    add(stay, 'Lower socket', new T.SphereGeometry(0.016, 16, 12), f.dark)
    box(
      body,
      'Lower strap',
      f.dark,
      [base.x - 0.01, base.y - 0.01, base.z + 0.015 * s],
      [0.1, 0.06, 0.034],
      0.008,
    )
    box(
      lid,
      'Upper strap',
      f.dark,
      [end.x + 0.012, end.y, end.z + 0.012 * s],
      [0.032, 0.027, 0.02],
      0.005,
    )
    add(lid, 'Upper socket', new T.SphereGeometry(0.016, 16, 12), f.dark, end.x, end.y, end.z)
    const z = 0.402 * s
    box(body, 'Hinge plate', f.paint, [1.53, 1.402, z], [0.081, 0.012, 0.081])
    add(
      body,
      'Hinge',
      new T.CylinderGeometry(0.012, 0.012, 0.079, 21).rotateX(PI / 2),
      f.dark,
      1.564,
      1.404,
      z,
    )
    box(lid, 'Hatch hinge', f.dark, [1.571, 1.402, z], [0.021, 0.028, 0.043])
    stayLinks.push(() => {
      const vec = end
        .clone()
        .sub(hinge.position)
        .applyQuaternion(hinge.quaternion)
        .add(hinge.position)
        .sub(base)
      ram.scale.y = vec.length() - len
      ram.position.y = len + ram.scale.y / 2
      stay.quaternion.setFromUnitVectors(V(0, 1, 0), vec.normalize())
    })
  }
  return (t: number) => {
    hinge.rotation.z = 1.58 * t
    stayLinks.forEach((update) => update())
  }
}

export function createTail(body: T.Group, car: T.Group, f: Finish) {
  const hinge = new T.Group()
  hinge.name = 'Trunk'
  hinge.position.set(1.583, 1.419, 0)
  const lid = new T.Group()
  lid.name = 'Tampa traseira'
  lid.position.copy(hinge.position).negate()
  hinge.add(lid)
  car.add(hinge)
  hatch(body, lid, f)
  const setStyle = signage(lid, f)
  const lamps = optics(body, f)
  const plate = bumper(body, f)
  const lights = (brake: boolean, lit: boolean) => {
    lamps(brake, lit)
    plate(lit)
  }
  const openTrunk = actuators(car, body, lid, hinge, f)
  setStyle('plain')
  openTrunk(0)
  lights(false, false)
  return { lid, setStyle, lights, openTrunk }
}
