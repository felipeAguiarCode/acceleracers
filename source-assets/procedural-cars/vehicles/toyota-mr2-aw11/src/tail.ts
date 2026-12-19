import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  smooth,
  spline,
  patch,
  sweep,
  trace,
  tex,
  haloTexture,
  V,
  PI,
  type Finish,
  type XYZ,
} from './geometry'

// Registration glyphs drawn from paths to avoid a runtime Japanese font dependency.
export function plateMaterial() {
  const m = mat(0xfffff8, 0.087, 0.365)
  m.name = 'Gunma 55 · 19-88'
  m.map = tex(1024, 512, (c) => {
    c.fillStyle = '#f8f9ee'
    c.fillRect(0, 0, 1024, 512)
    c.lineWidth = 7
    c.strokeStyle = '#bcc1b3'
    c.beginPath()
    c.roundRect(11, 11, 1002, 490, 30)
    c.stroke()
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = 13
    c.strokeStyle = '#104830'
    // 群馬 55. Strokes are local to a 148-unit square.
    c.save()
    c.translate(256, 43)
    c.lineWidth = 10
    c.stroke(
      new Path2D(
        'M13 18H68V71H11M4 44H78M42 13Q39 72 5 99M22 133V87H69V130M24 121H68M85 7L96 26M132 6L120 27M84 33H144M86 65H139M80 98H145M112 34V137',
      ),
    )
    c.translate(168, 0)
    c.stroke(
      new Path2D(
        'M131 14H24V90H139L134 125Q133 140 108 132M27 39H124M25 64H124M73 16V88M23 104L9 132M44 105L49 128M69 104L79 124M94 101L107 117',
      ),
    )
    c.restore()
    const five = new Path2D('M71 8H10L5 63Q23 45 56 54C95 64 78 139 26 125Q12 124 2 110')
    for (const x of [624, 736]) {
      c.save()
      c.translate(x, 54)
      c.lineWidth = 17
      c.stroke(five)
      c.restore()
    }
    c.lineWidth = 17
    c.stroke(
      new Path2D(
        'M71 303Q138 292 206 295 M157 247C161 342 170 374 135 368C84 358 138 293 158 347Q175 400 118 427',
      ),
    )
    c.lineWidth = 30
    c.stroke(new Path2D('M269 276L324 231V437 M558 337H610'))
    for (const x of [399, 660, 826]) {
      c.beginPath()
      c.roundRect(x, 229, 107, 104, 45)
      c.stroke()
      if (x !== 399) {
        c.beginPath()
        c.roundRect(x - 4, 336, 115, 101, 43)
        c.stroke()
      } else c.stroke(new Path2D(`M${x + 107} 286V381Q${x + 98} 475 ${x + 7} 430`))
    }
  })
  return m
}

import { REAR, joinRear, sideRear, trunkEdge, STRIP_BOTTOM, STRIP_TOP } from './join'

function coating(name: string, color: number, metal = 0.18, rough = 0.32) {
  const surface = mat(color, metal, rough)
  surface.name = name
  return surface
}

function block(g: T.Group, name: string, m: T.Material, p: XYZ, d: XYZ, r = 0.003) {
  const mesh = add(g, name, new RoundedBoxGeometry(d[0], d[1], d[2], 2, r), m, ...p)
  return mesh
}
function axis(g: T.Group, name: string, m: T.Material, p: XYZ, r: number, d: number, segments = 18) {
  const cylinder = add(g, name, new T.CylinderGeometry(r, r, d, segments), m, ...p)
  cylinder.rotation.z = -PI / 2
  return cylinder
}
function textMaterial(name: string, w: number, h: number, fn: (ctx: CanvasRenderingContext2D) => void) {
  const m = coating(name, 0xffffff, 0.18, 0.32)
  m.map = tex(w, h, fn)
  m.alphaTest = 0.4
  return m
}

const START = 1.317
const EDGE = 0.629
const TOP = 0.818
const END = 1.772
const radius = 0.045
// The polycarbonate tail panel sits on a shallow longitudinal arc.
function face(z: number, y: number, depth = 0) {
  const ratio = z / 0.76
  return V(1.785 + (0.762 - y) * 0.124 - 0.014 * ratio ** 4 + depth, y, z)
}
const lip = (z: number) =>
  V(END - 0.014 * (z / 0.76) ** 4, trunkEdge(END).y + 0.009 * (1 - (z / EDGE) ** 2), z)
const cornerBase = (y: number) => sideRear(y).z - 0.012 * smooth(0.53, 0.81, y)

const rearStations = [
  [0.143, 1.603, 0.615],
  [0.187, 1.631, 0.639],
  [0.23, 1.748, 0.755],
  [0.277, 1.785, 0.787],
  [0.301, 1.809, 0.794],
  [0.31, 1.883, 0.799],
  [0.324, 1.92, 0.807],
  [0.342, 1.934, 0.811],
  [0.405, 1.943, 0.819],
  [STRIP_BOTTOM, 1.945, 0.823],
  [STRIP_TOP, 1.945, 0.824],
  [0.507, 1.942, 0.823],
  [0.519, 1.926, 0.816],
  [0.529, 1.89, 0.81],
  [0.538, 1.823, 0.805],
]
function panelCorner(y: number, lower: boolean) {
  const z = lower ? spline(rearStations, y, 2) : cornerBase(y)
  const x = lower ? spline(rearStations, y, 1) - 0.013 : face(z - radius, y).x
  return { x, z }
}
function wrap(t: number, y: number, lower: boolean, sign: number, offset = 0) {
  const { x, z } = panelCorner(y, lower)
  const angle = PI * 0.5 * t
  return V(
    x - (1 - Math.cos(angle)) * radius + offset * Math.cos(angle),
    y,
    sign * (z - radius + (radius + offset) * Math.sin(angle)),
  )
}
function quarter(t: number, y: number, lower: boolean, sign: number, offset = 0) {
  const a = sideRear(y),
    b = wrap(1, y, lower, 1)
  const x = mix(a.x, b.x, t)
  const k = lower ? mix(t, smooth(1.634, 1.71, x), smooth(0.22, 0.27, y)) : smooth(REAR, b.x, x)
  return V(x, y, sign * (mix(a.z, b.z, mix(t, k, 0.87)) + offset))
}
const strip = (v: number) =>
  spline(
    [
      [0, 0.0002],
      [0.1, 0.004],
      [0.76, 0.006],
      [0.84, 0.006],
      [1, 0.0002],
    ],
    v,
  )
function shapeTail(g: T.Group, f: Finish) {
  for (const sign of [-1, 1]) {
    const sections: [number, number, T.Material, number, boolean][] = [
      [0.143, 0.3, f.lower, 26, true],
      [0.3, STRIP_BOTTOM, f.lower, 38, true],
      [STRIP_BOTTOM, STRIP_TOP, f.strip, 10, true],
      [STRIP_TOP, 0.538, f.paint, 27, true],
      [0.538, TOP, f.paint, 24, false],
    ]
    for (const [lo, hi, m, res, lower] of sections) {
      const h = (v: number) => mix(lo, hi, v)
      const step = (v: number) => (m === f.strip ? strip(v) : 0)
      const a = (u: number, v: number) => quarter(u, h(v), lower, sign, step(v))
      const b = (u: number, v: number) => wrap(u, h(v), lower, sign, step(v))
      patch(g, 'Rear flank', m, 28, res, a, sign < 0)
      patch(g, 'Corner', m, 16, res, b, sign < 0)
      if (lower)
        patch(g, 'Urethane bumper', m, 28, res, (u, v) => {
          const p = b(0, v)
          return V(p.x + 0.013 * (1 - u ** 4), h(v), p.z * u)
        })
      if (m === f.strip) {
        const bright = (v: number) => mix(0.62, 0.8, v)
        patch(g, 'Bumper inlay', f.lower, 28, 2, (u, v) => a(u, bright(v)).add(V(0, 0, 0.0007 * sign)))
        patch(g, 'Bumper inlay', f.lower, 16, 2, (u, v) =>
          wrap(u, h(bright(v)), true, sign, step(bright(v)) + 0.0007),
        )
        patch(g, 'Bumper inlay', f.lower, 28, 2, (u, v) => {
          const p = b(0, bright(v))
          return V(p.x + 0.013 * (1 - u ** 4) + 0.0007, p.y, p.z * u)
        })
        for (const q of [0, 0.9999]) {
          const y = h(q)
          patch(g, 'Side rub strip return', m, 12, 2, (u, v) => quarter(u, y, true, sign, v * strip(q)))
          patch(g, 'Rub strip return', m, 12, 2, (u, v) => wrap(u, y, true, sign, v * strip(q)))
          patch(g, 'Bumper moulding edge', m, 18, 2, (u, v) => {
            const p = wrap(0, y, true, sign, v * strip(q))
            return V(p.x + 0.013 * (1 - u ** 4), y, p.z * u)
          })
        }
      }
    }
    // Horizontal bumper landing and the long seam between the painted
    // quarter and the detachable bumper corner.
    const shoulder = (u: number, v: number) =>
      wrap(u, 0.538, false, sign).lerp(wrap(u, 0.538, true, sign), v)
    patch(g, 'Bumper shoulder', f.paint, 18, 5, shoulder)
    const cornerSeat = (u: number, v: number) =>
      quarter(u, 0.538, false, sign).lerp(quarter(u, 0.538, true, sign), v)
    patch(g, 'Side shoulder', f.paint, 28, 8, cornerSeat)
    patch(g, 'Bumper top', f.paint, 44, 6, (u, v) => {
      const a = shoulder(0, 0).z * u,
        b = shoulder(0, 1)
      return face(a, 0.538).lerp(V(b.x + 0.013 * (1 - u ** 4), 0.538, b.z * u), v)
    })
    const seam = (v: number) => {
      const y = 0.301 + 0.237 * v
      return quarter(
        (1.649 - REAR) / (wrap(1, y, true, 1).x - REAR),
        y,
        true,
        sign,
        y < STRIP_BOTTOM || y > STRIP_TOP ? 0 : strip((y - STRIP_BOTTOM) / (STRIP_TOP - STRIP_BOTTOM)),
      )
    }
    sweep(g, 'Quarter return seam', f.dark, 0.002, seam, 20)
    sweep(g, 'Tail panel seal', f.seal, 0.002, (u) => shoulder(u, 0))

    const z0 = wrap(0, TOP, false, 1).z
    patch(g, 'Tail face', f.paint, 30, 22, (u, v) => {
      const y = mix(0.538, TOP, v)
      return face(u * (cornerBase(y) - radius) * sign, y)
    })
    // Upper rail extends to the luggage lid and terminates in a softly rounded shoulder.
    const rail = (u: number, v: number) => {
      const base = joinRear(v)
      base.z *= sign
      const edge = lip(sign * EDGE)
      const end =
        v < 0.638 ? lip(sign * mix(EDGE, z0, v / 0.638)) : wrap((v - 0.638) / 0.362, TOP, false, sign)
      if (v >= 0.638) end.y += ((lip(z0).y - TOP) * (1 - v)) / 0.362
      const p = base.lerp(end, u)
      const tx = mix(REAR, edge.x, u)
      const ty = trunkEdge(tx).y
      p.y += Math.pow(1 - v, 2) * (ty - mix(trunkEdge(REAR).y, edge.y, u))
      return p
    }
    patch(g, 'Luggage side rail', f.paint, 26, 48, rail, sign === 1)
    patch(g, 'Tail upper bevel', f.paint, 40, 5, (u, v) =>
      rail(1, 0.638 * u).lerp(face(sign * mix(EDGE, z0, u), TOP), v),
    )
    patch(g, 'Corner bevel', f.paint, 24, 5, (u, v) =>
      rail(1, 0.638 + 0.362 * u).lerp(wrap(u, TOP, false, sign), v),
    )
    patch(g, 'Side rail beading', f.paint, 30, 4, (u, v) =>
      rail(u, 1).lerp(quarter(u, TOP, false, sign), v),
    )
    const outer = wrap(0, 0.143, true, sign)
    patch(g, 'Lower apron', f.lower, 12, 3, (u, v) => V(mix(REAR, outer.x, u), 0.143, v * sign * 0.65))
    const join = wrap(0, 0.538, false, sign)
    sweep(g, 'Bumper gap', f.seal, 0.0022, (u) => face(join.z * u, 0.539, 0.001))
    const notch = (t: number) =>
      quarter(mix((1.649 - REAR) / (wrap(1, 0.538, false, 1).x - REAR), 1, t), 0.538, false, sign)
    sweep(g, 'Bumper corner seam', f.dark, 0.00165, notch)
  }
}

type OpticKind = 'red' | 'amber' | 'clear'
function prism(kind: OpticKind, cells: number) {
  // Two bands on the same wraparound lens. The upper portion scatters light
  // from the sky while the lower drum reflectors concentrate each bulb.
  const w = 192 * cells,
    h = 256
  return tex(w, h, (c) => {
    const base = c.createLinearGradient(0, 0, 0, h)
    const palette = {
      red: ['#620619', '#d7021b', '#c30013', '#ba0319', '#a40010', '#c2041b', '#61000c'],
      amber: ['#9c4502', '#ff9c08', '#fa8702', '#f67904', '#c65604', '#f07701', '#9e3c03'],
      clear: ['#59565e', '#d7d6cf', '#bcbec9', '#9fa5ab', '#808997', '#bfc3c5', '#53555e'],
    }
    const stops = [0, 0.091, 0.23, 0.555, 0.564, 0.862, 1]
    stops.forEach((pos, i) => base.addColorStop(pos, palette[kind][i]))
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < cells; i++) {
      const x = 192 * i
      const bevel = c.createLinearGradient(x, 0, x + 192, 0)
      bevel.addColorStop(0, '#11010880')
      bevel.addColorStop(0.044, '#ffe8d556')
      bevel.addColorStop(0.11, '#0700090a')
      bevel.addColorStop(0.6, '#0009171f')
      bevel.addColorStop(0.96, '#ffd4d210')
      bevel.addColorStop(1, '#10061288')
      c.fillStyle = bevel
      c.fillRect(x, 0, 192, h)
      const halo = c.createRadialGradient(x + 96, 172, 2, x + 96, 172, 96)
      halo.addColorStop(0, kind === 'red' ? '#ff512c49' : '#fffaca4e')
      halo.addColorStop(0.63, kind === 'red' ? '#ff570824' : '#ffff9f2b')
      halo.addColorStop(0.7, '#ffffde15')
      halo.addColorStop(0.77, '#340b1605')
      halo.addColorStop(0.84, '#ffdfcd11')
      halo.addColorStop(1, '#2a060c05')
      c.fillStyle = halo
      c.fillRect(x, 0, 192, h)
    }
    for (let y = 4; y < h; y += kind === 'clear' ? 4 : 6) {
      c.fillStyle = '#0606113d'
      c.fillRect(0, y, w, 1)
      c.fillStyle = '#fff7d92c'
      c.fillRect(0, y + 1, w, 1)
      for (let x = 0; x < w; x += 7) {
        c.fillStyle = '#fff4bf47'
        c.fillRect(x, y + 1, 2, 2)
        c.fillStyle = '#1306174d'
        c.fillRect(x + 2, y + 2, 1, 3)
      }
    }
    for (const [pos, color] of [
      [12, '#fff4dc57'],
      [h - 13, '#12091650'],
      [h - 11, '#ffeacc32'],
    ] as const) {
      c.fillStyle = color
      c.fillRect(0, pos, w, 3)
    }
  })
}

function lampPanel(g: T.Group, f: Finish) {
  const gloss = coating('AW11 smoked garnish', 0x1b181b, 0.21, 0.203)
  const gasket = coating('Lamp bed', 0x09090b, 0.03, 0.38)
  const red = coating('Tail lamps', 0xffffff, 0.26, 0.261)
  const amber = coating('Amber indicators', 0xffffff, 0.17, 0.32)
  const clear = coating('Reversing lamps', 0xffffff, 0.29, 0.28)
  red.map = prism('red', 3)
  amber.map = prism('amber', 2)
  clear.map = prism('clear', 1)
  red.emissiveMap = red.map
  const ridge = coating('Rear lamp fluting', 0x3a3c42, 0.19, 0.28)
  const frame = coating('Plate surround', 0x36353a, 0.37, 0.28)
  const spec = coating('Lamp optic highlights', 0x9b9ba1, 0.41, 0.18)
  const bulbs: T.Sprite[] = []
  const texture = haloTexture()
  const glow = new T.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    color: 0xff3214,
    blending: T.AdditiveBlending,
    opacity: 0.418,
  })
  function panel(
    name: string,
    m: T.Material,
    left: number,
    right: number,
    lo: number,
    hi: number,
    d: number,
    r = 0.004,
    bow = 0.001,
  ) {
    const plane = (u: number, v: number) => {
      const z = mix(left, right, u),
        y = mix(lo, hi, v)
      const zu = Math.sign(u - 0.5) * Math.max(0, r - Math.min(Math.abs(z - left), Math.abs(z - right)))
      const yv = Math.sign(v - 0.5) * Math.max(0, r - Math.min(y - lo, hi - y))
      const a = Math.max(1, Math.hypot(zu, yv) / r)
      return face(
        z + Math.sign(right - left) * zu * (1 / a - 1),
        y + yv * (1 / a - 1),
        d + bow * Math.sin(u * PI) * Math.sin(v * PI),
      )
    }
    patch(g, name, m, 32, 14, plane, right > left)
    for (const i of [0, 1]) {
      patch(g, name, m, 32, 2, (u, v) => plane(u, i).add(V(-v * Math.min(d, 0.018), 0, 0)))
      patch(g, name, m, 12, 2, (u, v) => plane(i, u).add(V(-v * Math.min(d, 0.018), 0, 0)))
    }
    return plane
  }
  panel('Rubber backing', gasket, 0.75, -0.75, 0.544, 0.767, 0.007, 0.015)
  for (const s of [-1, 1]) {
    panel('Lamp block', gloss, s * 0.743, s * 0.215, 0.612, 0.758, 0.014, 0.007)
    panel('Lamp bead', gasket, s * 0.737, s * 0.411, 0.621, 0.75, 0.019, 0.006)
    const p = panel('Fresnel red', red, s * 0.73, s * 0.418, 0.628, 0.743, 0.023, 0.005, 0.004)
    sweep(g, 'Upper glint', spec, 0.00067, (u) => p(u, 0.995), 18)
    for (const t of [0.154, 0.46, 0.85]) {
      const light = new T.Sprite(glow)
      light.name = 'Rear lamp halo'
      light.position.copy(p(t, 0.5)).add(V(0.018, 0, 0))
      light.scale.set(0.18, 0.131, 1)
      light.visible = false
      g.add(light)
      bulbs.push(light)
    }
    panel('Ribbed insert', gloss, s * 0.744, s * 0.155, 0.549, 0.61, 0.013, 0.002)
    panel('Turn signal', amber, s * 0.73, s * 0.53, 0.557, 0.6, 0.022, 0.003)
    panel('Reverse', clear, s * 0.527, s * 0.426, 0.557, 0.6, 0.022, 0.002)
    for (let j = 0; j < 5; j++) {
      sweep(
        g,
        'Flutes',
        ridge,
        0.0014,
        (t) => face(s * mix(0.16, 0.425, t), 0.55 + j * 0.012, 0.017),
        20,
      )
      sweep(
        g,
        'Lens ribs',
        gasket,
        0.00078,
        (t) => face(s * mix(0.426, 0.731, t), 0.558 + j * 0.01, 0.0238),
        14,
      )
    }
    panel('Side corner', gasket, s * 0.754, s * 0.739, 0.549, 0.747, 0.015, 0.004)
    panel('Lamp wash sleeve', frame, s * 0.208, s * 0.188, 0.618, 0.739, 0.019, 0.007)
    panel('Lamp wash slit', clear, s * 0.196, s * 0.186, 0.629, 0.728, 0.024, 0.003)
  }
  panel('Plate recess', gloss, 0.212, -0.212, 0.608, 0.761, 0.012, 0.008)
  panel('Plate holder', f.dark, 0.176, -0.176, 0.593, 0.763, 0.019, 0.006)
  panel('Glass inset', gloss, 0.157, -0.157, 0.55, 0.599, 0.014, 0.004)
  for (let i = 0; i < 4; i++)
    sweep(
      g,
      'Central rib',
      ridge,
      0.0012,
      (t) => face(mix(-0.154, 0.154, t), 0.554 + 0.011 * i, 0.017),
      10,
    )
  const enamel = plateMaterial()
  panel('Registration', enamel, 0.165, -0.165, 0.599, 0.764, 0.023, 0.004, 0.0001)
  for (const s of [1, -1]) {
    axis(g, 'Plate bolt', f.chrome, face(0.105 * s, 0.737, 0.024).toArray(), 0.005, 0.007)
    axis(g, 'Slot', gasket, face(0.105 * s, 0.737, 0.028).toArray(), 0.0018, 0.001)
  }
  axis(g, 'Key ring', f.chrome, face(-0.388, 0.728, 0.018).toArray(), 0.012, 0.007)
  axis(g, 'Trunk lock', gasket, face(-0.388, 0.728, 0.022).toArray(), 0.009, 0.004)
  block(g, 'Lock tongue', spec, face(-0.388, 0.728, 0.024).toArray(), [0.003, 0.003, 0.012], 0.001)
  return (on: boolean, brake: boolean) => {
    red.emissive.setHex(brake ? 0xeb3b29 : on ? 0xce220e : 0x280700)
    red.emissiveIntensity = brake ? 5.1 : on ? 1.32 : 1
    glow.opacity = brake ? 0.572 : 0.152
    for (const light of bulbs) light.visible = on || brake
  }
}

function rearApron(g: T.Group, f: Finish) {
  const tubing = coating('Exhaust stainless', 0x525355, 0.881, 0.27)
  const carbon = coating('Exhaust soot', 0x0c0909, 0.36, 0.684)
  const vent = coating('Valance louvers', 0x13151b, 0.065, 0.475)
  const alloy = coating('Muffler', 0x777673, 0.85, 0.55)
  const cylinder = add(
    g,
    'Exhaust body',
    new T.CylinderGeometry(0.083, 0.083, 0.77, 24),
    alloy,
    1.51,
    0.173,
    0.033,
  )
  cylinder.rotation.x = PI * 0.5
  for (const start of [0.478, 0.577]) {
    trace(
      g,
      'Tail pipe',
      tubing,
      0.029,
      [
        V(1.467, 0.179, -0.312),
        V(1.52, 0.178, -start + 0.046),
        V(1.608, 0.181, -start),
        V(1.787, 0.184, -start),
      ],
      14,
    )
    const tube = (u: number, d: number, r: number) =>
      V(d, 0.184 + r * Math.sin(2 * PI * u), -start + r * Math.cos(2 * PI * u))
    patch(g, 'Chrome twin tips', tubing, 32, 5, (u, t) =>
      tube(u, mix(1.63, 1.862, t), 0.034 + 0.002 * t),
    )
    patch(g, 'Rolled rim', f.chrome, 32, 7, (u, v) =>
      tube(u, 1.862 + 0.003 * Math.sin(PI * v), mix(0.036, 0.031, v)),
    )
    patch(g, 'Inner tube', carbon, 32, 3, (u, v) => tube(u, mix(1.862, 1.742, v), 0.031))
    axis(g, 'Dark core', carbon, [1.793, 0.184, -start], 0.031, 0.003, 22)
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const p = V(1.782, 0.261, side * (0.562 + j * 0.049))
      axis(g, 'Valance hole', vent, p.toArray(), 0.009, 0.006, 12)
    }
    const x = 1.512
    const fin = (t: number, u: number) =>
      V(
        x + 0.015 + 0.036 * (1 - u),
        mix(0.097, 0.312, u),
        side * (0.645 + 0.17 * t + 0.011 * smooth(0.0, 0.45, u)),
      )
    patch(g, 'Rear flap', f.lower, 6, 10, fin, side < 0)
    const script = textMaterial('Rear mudflap lettering', 480, 121, (c) => {
      c.font = 'italic 900 174px Arial,sans-serif'
      c.fillStyle = '#17181b'
      c.fillText('MR2', 6, 107, 466)
    })
    patch(
      g,
      'MR2 mudflap insignia',
      script,
      6,
      3,
      (u, v) => fin(0.15 + 0.77 * (side > 0 ? 1 - u : u), 0.065 + 0.194 * v).add(V(0.003, 0, 0)),
      true,
    )
    sweep(g, 'Mudflap bead', f.dark, 0.003, (t) => fin(t, 0), 9)
  }
  for (let j = -2; j <= 2; j++)
    for (let k = 0; k < 2; k++) {
      const y = 0.251 + k * 0.022
      const x = spline(rearStations, y, 1) - 0.013 * (j * 0.2) ** 4 + 0.002
      block(g, 'Cooling slot', vent, [x, y, j * 0.177], [0.006, 0.009, 0.132], 0.003).rotation.z = -0.52
    }
}

function loadBay(g: T.Group, f: Finish) {
  const carpet = coating('Boot carpet', 0x24232a, 0.02, 0.858)
  const ribs = coating('Seal ribs', 0x141619, 0.03, 0.58)
  const bay = new T.Group()
  bay.name = 'Luggage compartment'
  g.add(bay)
  block(bay, 'Carpet', carpet, [1.558, 0.38, 0], [0.472, 0.05, 1.266], 0.022)
  block(bay, 'Rear bulkhead', carpet, [1.341, 0.59, 0], [0.041, 0.41, 1.258], 0.017)
  block(bay, 'Tail bulkhead', carpet, [1.75, 0.594, 0], [0.049, 0.404, 1.241], 0.011)
  for (const s of [-1, 1]) {
    block(bay, 'Side liner', carpet, [1.55, 0.599, s * 0.591], [0.451, 0.426, 0.09], 0.024)
    block(bay, 'Frame', f.paint, [1.56, 0.795, s * 0.587], [0.412, 0.049, 0.091], 0.016)
    block(bay, 'Arch lining', carpet, [1.386, 0.49, s * 0.501], [0.15, 0.187, 0.133], 0.037)
  }
  block(bay, 'Luggage sill', f.paint, [1.739, 0.788, 0], [0.053, 0.058, 1.178], 0.012)
  block(bay, 'Luggage sill', f.paint, [1.341, 0.801, 0], [0.047, 0.028, 1.216], 0.008)
  block(bay, 'Rear wall', f.dark, [1.749, 0.741, 0], [0.028, 0.055, 1.218], 0.009)
  const edge = new T.Shape()
  edge.moveTo(-0.464, -0.168)
  edge.lineTo(0.464, -0.168)
  edge.quadraticCurveTo(0.547, -0.168, 0.547, -0.085)
  edge.lineTo(0.547, 0.084)
  edge.quadraticCurveTo(0.547, 0.168, 0.464, 0.168)
  edge.lineTo(-0.464, 0.168)
  edge.quadraticCurveTo(-0.547, 0.168, -0.547, 0.084)
  edge.lineTo(-0.547, -0.085)
  edge.quadraticCurveTo(-0.547, -0.168, -0.464, -0.168)
  const rim = edge
    .getSpacedPoints(100)
    .slice(0, -1)
    .map((p) => V(1.538 + p.y, 0.818, p.x))
  trace(bay, 'Cargo seal', ribs, 0.009, rim, 7, true, 112)
  block(bay, 'Striker', f.chrome, [1.727, 0.818, 0], [0.025, 0.005, 0.054])
  block(bay, 'Striker slot', f.seal, [1.727, 0.821, 0], [0.013, 0.005, 0.031])
  // A small period overnight bag fills part of the boot without hiding the carpet.
  const leather = coating('Saddle bag', 0x894023, 0.07, 0.574)
  const walnut = coating('Leather handles', 0x462317, 0.07, 0.54)
  const brass = coating('Bag hardware', 0xb8914d, 0.76, 0.25)
  // A thin leather document wallet, with a gold MR2 owner's handbook stamp.
  const folder = coating('Document wallet', 0x202638, 0.114, 0.52)
  const ownerLabel = textMaterial('Owner handbook', 512, 160, (ctx) => {
    ctx.fillStyle = '#edca83'
    ctx.font = 'italic 900 96px Arial'
    ctx.fillText('MR2', 121, 92)
    ctx.font = '700 32px Arial'
    ctx.fillText('TOYOTA    1 9 8 8', 111, 145)
  })
  block(bay, 'Manual pouch', folder, [1.539, 0.422, -0.283], [0.221, 0.032, 0.284], 0.009)
  patch(
    bay,
    'Handbook lettering',
    ownerLabel,
    2,
    2,
    (u, v) => V(mix(1.576, 1.519, v), 0.4385, mix(-0.198, -0.368, u)),
    true,
  )
  block(bay, 'Tool wallet', ribs, [1.545, 0.438, 0.174], [0.211, 0.064, 0.473], 0.024)
  const bag = new T.Group()
  bag.name = 'Touring bag'
  bay.add(bag)
  bag.position.set(1.548, 0.598, 0.176)
  bag.rotation.y = -0.09
  block(bag, 'Holdall', leather, [0, 0, 0], [0.249, 0.257, 0.526], 0.046)
  block(bag, 'Pocket', walnut, [0.123, -0.014, 0], [0.038, 0.153, 0.216], 0.017)
  block(bag, 'Tag', brass, [0.144, 0.003, 0], [0.004, 0.022, 0.079])
  block(bag, 'Zip', walnut, [0, 0.129, 0], [0.022, 0.006, 0.433])
  block(bag, 'Zipper', brass, [0, 0.132, 0], [0.006, 0.005, 0.43], 0.002)
  for (const s of [-1, 1]) {
    const z = s * 0.155
    trace(
      bag,
      'Leather strap',
      walnut,
      0.009,
      [
        V(0.126, -0.067, z),
        V(0.126, 0.071, z),
        V(0.114, 0.116, z),
        V(0.05, 0.13, z),
        V(-0.064, 0.13, z),
        V(-0.114, 0.112, z),
        V(-0.126, 0.055, z),
        V(-0.127, -0.067, z),
      ],
      8,
    )
    block(bag, 'Buckle', brass, [0.134, 0.03, z], [0.01, 0.037, 0.029], 0.003)
    trace(
      bag,
      'Handles',
      walnut,
      0.008,
      [
        V(s * 0.048, 0.127, -0.153),
        V(s * 0.031, 0.163, -0.131),
        V(s * 0.017, 0.192, -0.073),
        V(s * 0.017, 0.192, 0.073),
        V(s * 0.031, 0.163, 0.131),
        V(s * 0.048, 0.127, 0.153),
      ],
      8,
    )
  }
}

function createLid(g: T.Group, f: Finish) {
  const skin = (u: number, v: number) => {
    const z = (2 * v - 1) * EDGE
    const end = lip(z)
    const x = mix(START, end.x, u)
    return V(x, trunkEdge(x).y + 0.009 * (1 - (z / EDGE) ** 2) * u + 0.004 * Math.sin(PI * u), z)
  }
  patch(g, 'Boot lid', f.paint, 34, 68, skin, true)
  patch(g, 'Inner lid', f.paint, 21, 36, (u, v) => skin(u, v).add(V(0, -0.013, 0)))
  for (const s of [0, 1]) {
    patch(g, 'Boot lip', f.paint, 22, 3, (u, v) => skin(u, s).add(V(0, -0.013 * v, 0)))
    patch(g, 'Rear hem', f.paint, 36, 4, (u, v) => skin(s, u).add(V(0, -0.013 * v, 0)))
    sweep(g, 'Lid cut', f.seal, 0.00233, (t) => skin(t, s))
  }
  sweep(g, 'Front lid shut line', f.seal, 0.00218, (t) => skin(0, t))
  const lower = (u: number, v: number) => {
    const z = (1 - 2 * u) * EDGE
    const a = lip(z),
      b = face(z, 0.766, 0.0015)
    return b.lerp(a, v).add(V(0.007 * Math.sin(PI * v), 0, 0))
  }
  patch(g, 'Tail flip', f.paint, 42, 12, lower)
  const legend = textMaterial('Toyota MR2 lettering', 1250, 169, (c) => {
    c.font = '900 149px Arial,sans-serif'
    c.lineJoin = 'round'
    c.lineWidth = 3
    c.strokeStyle = '#242529'
    c.strokeText('TOYOTA MR2', 15, 139, 1210)
    c.fillStyle = '#a9abb7'
    c.fillText('TOYOTA MR2', 15, 135, 1210)
  })
  patch(g, 'Rear script', legend, 23, 4, (u, v) =>
    lower(0.782 + 0.182 * u, 0.247 + 0.418 * v).add(V(0.0018, 0, 0)),
  )
  for (const s of [0, 1]) {
    sweep(g, 'Boot lid line', f.seal, 0.00206, (t) => lower(s, t))
    patch(g, 'Garnish return', f.paint, 12, 3, (u, v) => lower(s, u).add(V(-0.014 * v, 0, 0)))
  }
  sweep(g, 'Boot seal', f.seal, 0.00234, (u) => lower(u, 0))
  block(g, 'Lower inner stamping', f.lower, [1.547, 0.827, 0], [0.341, 0.012, 1.02], 0.005).rotation.z =
    -0.012
  for (const s of [-1, 1]) {
    const z = 0.43 * s
    block(g, 'Hinge plate', f.dark, [1.384, 0.821, z], [0.115, 0.013, 0.042])
    trace(
      g,
      'Lid hinge arm',
      f.lower,
      0.01,
      [V(1.327, 0.832, z), V(1.358, 0.789, z), V(1.397, 0.791, z), V(1.425, 0.817, z)],
      8,
    )
    block(g, 'Inner brace', f.paint, [1.535, 0.82, s * 0.347], [0.309, 0.017, 0.041], 0.006).rotation.y =
      0.38 * s
    for (const x of [1.377, 1.415])
      add(g, 'Hinge bolt', new T.CylinderGeometry(0.006, 0.006, 0.006, 6), f.chrome, x, 0.811, z)
  }
  block(g, 'Catch', f.dark, [1.721, 0.808, 0], [0.019, 0.032, 0.048])
}

function createSpoiler(g: T.Group, f: Finish) {
  const high = coating('High mount stop lamp', 0x6e0312, 0.176, 0.245)
  const span = (u: number, v: number, upper: boolean) => {
    const p = 2 * v - 1
    const t = Math.abs(p)
    const thick = (upper ? 0.012 : -0.012) * (1 - 0.7 * (1 - u) ** 6 - 0.192 * u ** 6)
    return V(
      mix(1.47 + 0.07 * t ** 2, 1.825 - 0.023 * t ** 3, u),
      0.881 + 0.09 * u - 0.008 * t ** 2 + 0.012 * Math.sin(PI * u) + thick,
      0.676 * p,
    )
  }
  for (const up of [true, false])
    patch(g, 'Spoiler plane', f.paint, 32, 60, (u, v) => span(u, v, up), up)
  for (const side of [0, 1]) {
    patch(g, 'Spoiler return', f.paint, 32, 4, (u, v) =>
      span(u, side, true).lerp(span(u, side, false), v),
    )
    patch(g, 'End treatment', f.paint, 68, 6, (u, v) =>
      span(side, u, true)
        .lerp(span(side, u, false), v)
        .add(V((side ? 0.004 : -0.003) * Math.sin(PI * v), 0, 0)),
    )
    const s = side === 0 ? -1 : 1
    const support = (u: number, v: number) => {
      const x = mix(1.495 + 0.052 * v, 1.74 + 0.057 * v, u)
      const z = (0.585 + 0.062 * v) * s
      const y = mix(trunkEdge(x).y - 0.003, 0.873 + 0.092 * u + 0.012 * Math.sin(PI * u), v)
      return V(x, y, z)
    }
    const inboard = (u: number, v: number) =>
      support(u, v).add(V(0.004, 0, -s * (0.023 + 0.012 * Math.sin(PI * v))))
    patch(g, 'Spoiler riser', f.paint, 24, 8, support, side === 0)
    patch(g, 'Inner spoiler riser', f.paint, 24, 8, inboard, side !== 0)
    for (const t of [0, 1]) {
      patch(g, 'Pedestal', f.paint, 9, 5, (u, v) => support(t, u).lerp(inboard(t, u), v))
    }
    sweep(g, 'Wing fillet', f.paint, 0.004, (u) => support(u, 0))
  }
  block(g, 'Spoiler centre pad', f.seal, [1.704, 0.847, 0], [0.073, 0.012, 0.046])
  block(
    g,
    'Spoiler centre bracket',
    f.paint,
    [1.703, 0.899, 0],
    [0.042, 0.092, 0.026],
    0.008,
  ).rotation.z = 0.096
  block(g, 'Upper stop surround', f.seal, [1.827, 0.967, 0], [0.011, 0.024, 0.394], 0.005)
  block(g, 'Centre stop lens', high, [1.833, 0.967, 0], [0.007, 0.017, 0.383], 0.003)
  for (const s of [-1, 1]) axis(g, 'Lens screw', f.chrome, [1.837, 0.967, s * 0.171], 0.003, 0.003, 10)
  for (let i = -8; i <= 8; i++)
    block(g, 'Stop cells', high, [1.837, 0.967, i * 0.019], [0.002, 0.012, 0.016], 0.001)
  return (brake: boolean) => high.emissive.setHex(brake ? 0xff1703 : 0)
}

export function createTail(body: T.Group, car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const shell = new T.Group()
  shell.name = 'Rear body'
  body.add(shell)
  shapeTail(shell, f)
  const setTail = lampPanel(shell, f)
  rearApron(shell, f)
  loadBay(shell, f)
  axis(shell, 'Tail aerial socket', f.dark, [1.69, 0.832, -0.707], 0.016, 0.011, 20).rotation.z = 0
  const pivot = new T.Group(),
    lid = new T.Group()
  pivot.name = 'Trunk'
  lid.name = 'AW11 trunk lid'
  createLid(lid, f)
  const setHigh = createSpoiler(lid, f)
  merge(lid)
  pivot.position.set(START, 0.845, 0)
  lid.position.copy(pivot.position).multiplyScalar(-1)
  pivot.add(lid)
  car.add(pivot)
  function openTrunk(v: number) {
    pivot.rotation.z = 1.16 * v
  }
  function lights(on: boolean, brake: boolean) {
    setTail(on, brake)
    setHigh(brake)
  }
  return { lights, openTrunk }
}
