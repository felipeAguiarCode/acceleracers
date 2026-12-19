import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  trace,
  V,
  type XYZ,
  type Finish,
} from './geometry'

function tools(g: T.Group) {
  function block(m: T.Material, c: XYZ, size: XYZ, r = 0, tilt = 0) {
    const geo = r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)
    const o = add(g, 'Trim', geo, m, ...c)
    o.rotation.z = tilt
    return o
  }
  function line(m: T.Material, r: number, pts: XYZ[], n = 9) {
    return trace(
      g,
      'Details',
      m,
      r,
      pts.map((p) => V(...p)),
      6,
      false,
      n,
    )
  }
  function disk(m: T.Material, c: XYZ, r: number, depth: number, steps = 20) {
    return add(g, 'Dial', new T.CylinderGeometry(r, r, depth, steps).rotateX(PI / 2), m, ...c)
  }
  function ring(m: T.Material, c: XYZ, r: number, tube: number, n = 32) {
    return add(g, 'Rim', new T.TorusGeometry(r, tube, 6, n), m, ...c)
  }
  return { block, line, disk, ring }
}

// The five independent dials share a canvas with the wheel crest, gear pattern and radio.
function instrumentAtlas() {
  const m = mat(0xffffff, 0.065, 0.43)
  m.name = 'Gauge markings'
  m.map = tex(2048, 256, (c) => {
    const white = '#e9e7dc',
      orange = '#ff5919',
      red = '#de2813',
      gold = '#dfad59'
    c.fillStyle = '#111216'
    c.fillRect(0, 0, 2048, 256)
    const label = (text: string, x: number, y: number, size: number, color = white) => {
      c.fillStyle = color
      c.font = 'bold ' + size + 'px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, x, y)
    }
    const bar = (angle: number, start: number, end: number, width: number, color = white) => {
      c.save()
      c.rotate(angle)
      c.fillStyle = color
      c.fillRect(-width / 2, -end, width, end - start)
      c.restore()
    }
    const dot = (x: number, y: number, r: number, colour: string) => {
      c.fillStyle = colour
      c.beginPath()
      c.arc(x, y, r, 0, PI * 2)
      c.fill()
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i < 2) {
        for (const s of [-1, 1]) {
          c.save()
          c.translate(s * 13, 0)
          for (let j = -5; j <= 5; j++) bar(s * (PI / 2 + j * 0.118), j % 5 ? 80 : 68, 91, j % 5 ? 3 : 5)
          bar(s * (i ? 1.56 : 1.5 + 0.22 * s), -6, 77, 5, orange)
          dot(0, 0, 9, '#353539')
          label((i ? ['TEMP', 'DRUCK'] : ['FUEL', 'OIL'])[s < 0 ? 0 : 1], s * 37, -62, 15)
          c.restore()
        }
        dot(-15, 72, 9, '#6d1717')
        dot(15, 72, 9, '#723116')
      } else if (i < 5) {
        const clock = i === 4
        const divisions = i === 2 ? 8 : i === 3 ? 15 : 12,
          arc = clock ? 2 * PI : 4.795
        for (let j = 0; j <= divisions * 5; j++) {
          const a = arc * (j / (divisions * 5) - 0.5)
          const color = i === 2 && j >= 34 ? '#ff3d25' : white
          bar(a, j % 5 === 0 ? 94 : 102, 111, j % 5 === 0 ? 4 : 2, color)
          if (j % 5 === 0) {
            const value = clock ? (j / 5 + 6) % 12 || 12 : i === 2 ? j / 5 : j * 4
            if (!clock || value % 3 === 0)
              label(String(value), 77 * Math.sin(a), -77 * Math.cos(a), i === 3 ? 13 : 19, color)
          }
        }
        label(['1/min x 1000', 'km/h', 'QUARZ'][i - 2], 0, i === 2 ? -36 : 31, 12)
        if (i === 2) {
          c.save()
          c.translate(0, 53)
          dot(0, 0, 33, '#29292d')
          dot(0, 0, 30, '#0d0e11')
          for (let j = -5; j <= 5; j++) bar(j * 0.302, 23, 29, 2)
          bar(-1.41, -2, 22, 3, orange)
          label('bar', 0, 11, 12)
          c.restore()
        }
        if (i === 3) label('0 4 3 2 7 8', 0, -28, 12)
        bar([-2.01, -2.38, 1.12][i - 2], -17, 96, 5, clock ? white : orange)
        if (clock) bar(-0.935, -13, 61, 8)
        dot(0, 0, 15, '#2f3034')
        dot(0, 0, 11, '#070809')
      } else if (i === 5) {
        c.beginPath()
        c.moveTo(-88, -92)
        c.quadraticCurveTo(0, -111, 88, -92)
        c.lineTo(88, 17)
        c.quadraticCurveTo(84, 79, 0, 108)
        c.quadraticCurveTo(-84, 79, -88, 17)
        c.closePath()
        c.fillStyle = gold
        c.fill()
        c.save()
        c.clip()
        label('PORSCHE', 0, -80, 26, '#201819')
        for (const s of [-1, 1]) {
          for (let j = 0; j < 4; j++) {
            c.fillStyle = j % 2 ? red : '#151515'
            c.fillRect(s > 0 ? 1 : -87, s > 0 ? -60 + j * 21 : 27 + j * 21, 86, 20)
          }
          for (let k = 0; k < 3; k++) {
            c.save()
            c.translate(s * 53, (s < 0 ? -48 : 40) + k * 20)
            c.strokeStyle = '#151515'
            c.lineWidth = 4
            c.beginPath()
            c.moveTo(-22, 3)
            c.lineTo(22, -2)
            for (let h = -1; h < 2; h++) {
              c.moveTo(12 * h, -h)
              c.lineTo(12 * h - 4, -h - 8)
            }
            c.stroke()
            c.restore()
          }
        }
        c.restore()
        c.lineWidth = 3
        c.strokeStyle = '#111216'
        c.fillStyle = gold
        c.beginPath()
        c.moveTo(-34, -31)
        c.lineTo(34, -31)
        c.lineTo(34, 20)
        c.quadraticCurveTo(34, 41, 0, 50)
        c.quadraticCurveTo(-34, 41, -34, 20)
        c.closePath()
        c.fill()
        c.stroke()
        c.fillStyle = '#150e0d'
        c.beginPath()
        c.moveTo(20, -12)
        for (const [x, y] of [
          [13, -8],
          [7, 4],
          [-14, 10],
          [-20, 4],
          [-22, -7],
          [-22, 14],
          [-15, 15],
          [-11, 22],
          [-19, 37],
          [-8, 34],
          [0, 20],
          [11, 11],
          [23, 12],
          [22, 5],
          [12, 1],
          [14, -6],
          [25, -4],
        ])
          c.lineTo(x, y)
        c.fill()
      } else if (i === 6) {
        label('R     1     3', 0, -62, 39)
        label('2     4', 31, 62, 39)
        c.fillStyle = white
        for (const x of [-64, 0, 64]) c.fillRect(x - 3, -32, 6, x < 0 ? 35 : 64)
        c.fillRect(-64, -3, 128, 6)
      } else {
        label('BLAUPUNKT', 0, -56, 31)
        label('FM   98.5   ST', 0, 25, 34, '#ffa242')
        for (let k = -10; k <= 10; k++) c.fillRect(10 * k, 58, 2, k % 2 ? 11 : 21)
      }
      c.restore()
    }
  })
  return m
}

function face(g: T.Group, m: T.Material, index: number, r: number, z: number) {
  const geo = new T.CircleGeometry(r, 40)
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index) / 8)
  return add(g, 'Graphics', geo, m, 0, 0, z)
}

type CabinTrim = ReturnType<typeof getTrim>
function champagner() {
  const leather = mat(0xd6ae7b, 0.037, 0.53)
  leather.name = 'Champagne leather'
  return leather
}
function getTrim(f: Finish) {
  const vinyl = mat(0x262629, 0.028, 0.49)
  vinyl.name = 'Black leather'
  const piping = mat(0x937251, 0.035, 0.61)
  piping.name = 'Seat piping'
  const carpet = mat(0x1c1919, 0.01, 0.97)
  carpet.name = 'Carpet'
  const steel = mat(0x949593, 0.65, 0.36)
  steel.name = 'Satin steel'
  const switches = mat(0xb82513, 0.21, 0.38)
  switches.name = 'Hazard switch'
  return {
    ...f,
    vinyl,
    leather: champagner(),
    piping,
    carpet,
    steel,
    switches,
    atlas: instrumentAtlas(),
  }
}

// Distance along each seat, X, Y, half width and rise of the sports bolsters.
const PROFILE = [
  [0, -0.023, 0.286, 0.185, 0.002],
  [0.038, -0.043, 0.328, 0.21, 0.005],
  [0.092, -0.023, 0.378, 0.22, 0.018],
  [0.15, 0.034, 0.379, 0.22, 0.052],
  [0.256, 0.14, 0.35, 0.221, 0.068],
  [0.374, 0.258, 0.326, 0.219, 0.079],
  [0.436, 0.317, 0.338, 0.219, 0.071],
  [0.487, 0.344, 0.381, 0.218, 0.066],
  [0.593, 0.356, 0.482, 0.219, 0.081],
  [0.724, 0.376, 0.616, 0.219, 0.089],
  [0.86, 0.405, 0.747, 0.219, 0.077],
  [0.944, 0.425, 0.827, 0.207, 0.053],
  [0.99, 0.435, 0.865, 0.18, 0.024],
  [1.032, 0.443, 0.9, 0.14, 0.013],
  [1.077, 0.447, 0.947, 0.127, 0.007],
  [1.19, 0.464, 1.061, 0.122, 0.007],
  [1.23, 0.471, 1.103, 0.107, 0.002],
  [1.25, 0.486, 1.114, 0.087, 0],
]

function seat(g: T.Group, center: number, f: CabinTrim) {
  const { leather, dark, seal, piping } = f
  const { block, disk, ring } = tools(g)
  const end = 1.25
  const pitch = end / 16
  const surface = (t: number, k: number, rear = false) => {
    const x = spline(PROFILE, t),
      y = spline(PROFILE, t, 2),
      w = spline(PROFILE, t, 3)
    const a = Math.abs(k)
    const dx = spline(PROFILE, t + 0.003) - spline(PROFILE, t - 0.003)
    const dy = spline(PROFILE, t + 0.003, 2) - spline(PROFILE, t - 0.003, 2)
    const length = Math.hypot(dx, dy)
    const roll = (smooth(0.57, 0.881, a) - 0.38 * smooth(0.89, 1, a)) * spline(PROFILE, t, 4)
    const pleats = (1 - smooth(0.59, 0.68, a)) * smooth(0.064, 0.105, t) * (1 - smooth(0.935, 0.99, t))
    const depth = rear
      ? -0.055 + 0.008 * a
      : roll + pleats * (0.004 + 0.01 * (1 - Math.cos((t * PI) / pitch) ** 8))
    return V(x - (dy * depth) / length, y + (dx * depth) / length, center + k * w)
  }
  patch(g, 'Ribbed seat', leather, 26, 192, (u, v) => surface(end * v, 2 * u - 1))
  patch(g, 'Seat shell', leather, 7, 42, (u, v) => surface(end * v, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    const t = s < 0 ? 0 : end
    patch(g, 'Binding', leather, 4, 53, (u, v) =>
      surface(v * end, s)
        .lerp(surface(v * end, s, true), u)
        .add(V(0, 0, 0.006 * s * Math.sin(PI * u))),
    )
    patch(g, 'Capping', leather, 16, 2, (u, v) =>
      surface(t, 2 * u - 1).lerp(surface(t, 2 * u - 1, true), v),
    )
    sweep(g, 'Welt', leather, 0.0038, (u) => surface(0.99 * end * u, 0.994 * s), 62)
    sweep(g, 'Pleat edging', piping, 0.0021, (u) => surface(0.07 + 0.92 * u, 0.634 * s), 62)

    block(dark, [0.304, 0.368, center + s * 0.218], [0.174, 0.057, 0.016], 0.006)
    disk(dark, [0.37, 0.391, center + s * 0.219], 0.043, 0.013)
    ring(seal, [0.37, 0.391, center + s * 0.228], 0.029, 0.003, 20)
    for (const x of [0.246, 0.288]) disk(seal, [x, 0.366, center + s * 0.229], 0.016, 0.014, 16)
    block(dark, [0.409, 0.8, center + s * 0.217], [0.043, 0.024, 0.016], 0.005)
    block(dark, [0.2, 0.254, center + 0.136 * s], [0.445, 0.045, 0.029], 0.005)
  }
  for (let i = 2; i <= 12; i++) {
    const t = pitch * i
    sweep(g, 'Pleat stitch', piping, 0.00155, (u) => surface(t, (u - 0.5) * 1.25), 10)
  }
  sweep(g, 'Headrest seam', piping, 0.002, (u) => surface(1.027, 2 * u - 1), 22)
  block(seal, [0.163, 0.286, center], [0.343, 0.07, 0.394], 0.027)
}

// The wheel and its spokes share an inclined local Z axis aimed towards the driver.
function steering(root: T.Group, f: CabinTrim) {
  const { vinyl, seal, dark, atlas } = f
  const wheel = new T.Group()
  root.add(wheel)
  wheel.position.set(-0.094, 0.71, 0.343)
  wheel.rotation.set(0, PI / 2, 0.251, 'ZXY')
  const { disk, block, line, ring } = tools(wheel)
  disk(dark, [0, 0, -0.123], 0.046, 0.244, 32)
  for (let i = 0; i < 5; i++) disk(seal, [0, 0, -0.083 + i * 0.009], 0.048, 0.004)
  add(wheel, 'Leather wheel', new T.TorusGeometry(0.171, 0.016, 12, 72), vinyl)
  ring(dark, [0, 0, 0.004], 0.156, 0.00135, 72)
  for (const s of [-1, 1]) {
    block(dark, [s * 0.125, 0.005, -0.003], [0.083, 0.037, 0.028], 0.011)
    block(dark, [s * 0.096, -0.078, 0], [0.141, 0.031, 0.027], 0.009, -s * 0.669)
    line(
      dark,
      0.006,
      [
        [0.035 * s, 0.015, -0.083],
        [0.129 * s, 0.037, -0.072],
      ],
      1,
    )
    block(vinyl, [0.143 * s, 0.044, -0.072], [0.046, 0.016, 0.02], 0.004, s * 0.23)
  }
  block(seal, [0, -0.017, 0.002], [0.221, 0.101, 0.04], 0.017)
  block(vinyl, [0, -0.013, 0.02], [0.226, 0.098, 0.039], 0.018)
  block(vinyl, [0, -0.006, 0.04], [0.189, 0.073, 0.004], 0.002)
  const badge = face(wheel, atlas, 5, 0.022, 0.0424)
  badge.position.y = -0.004
}

function dashboard(root: T.Group, f: CabinTrim) {
  const { vinyl, dark, seal, atlas, steel, switches, leather } = f
  const { block, line } = tools(root)
  block(vinyl, [-0.411, 0.74, 0], [0.252, 0.164, 1.318], 0.019)
  block(vinyl, [-0.414, 0.794, 0], [0.252, 0.058, 1.328], 0.021)
  block(leather, [-0.373, 0.604, 0], [0.196, 0.119, 1.301], 0.025)
  block(dark, [-0.345, 0.658, 0], [0.128, 0.057, 1.309], 0.013)
  const cluster = new T.Group()
  root.add(cluster)
  cluster.position.set(-0.295, 0.762, 0.343)
  cluster.rotation.set(0, PI / 2, 0.122, 'ZXY')
  const { disk, ring, block: panel } = tools(cluster)
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.285 * a, 0.094 - 0.043 * a * a - 0.027 * a ** 16, 0)
  }
  patch(cluster, 'Binnacle', vinyl, 48, 8, (u, v) => {
    const p = arch(u)
    p.z = 0.045 - 0.215 * v
    p.y -= 0.068 * v * v
    return p
  })
  patch(cluster, 'Instrument panel', dark, 48, 1, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.078, p.y, v)
    p.z = 0.012
    return p
  })
  patch(cluster, 'Brow', seal, 48, 1, (u, v) => {
    const p = arch(u)
    p.y -= 0.009
    p.z = 0.012 + 0.033 * v
    return p
  })
  sweep(cluster, 'Peak', vinyl, 0.008, (u) => arch(u).add(V(0, -0.004, 0.045)), 56)
  for (const side of [-1, 1]) {
    panel(vinyl, [0.279 * side, -0.022, 0.017], [0.018, 0.104, 0.05], 0.008)
    patch(cluster, 'Binnacle cheek', vinyl, 8, 1, (u, v) =>
      V(0.285 * side, mix(-0.06, 0.024 - 0.068 * u * u, v), 0.045 - 0.215 * u),
    )
  }
  // The central rev counter is larger than the four adjacent instruments.
  const gauges = [
    [-0.213, -0.024, 0.041],
    [-0.114, -0.007, 0.0495],
    [0, 0.001, 0.059],
    [0.114, -0.007, 0.0495],
    [0.213, -0.024, 0.041],
  ]
  for (const [i, [x, y, r]] of gauges.entries()) {
    disk(seal, [x, y, 0.017], r * 1.038, 0.013, 40)
    disk(vinyl, [x, y, 0.024], r, 0.006, 40)
    ring(dark, [x, y, 0.028], r * 0.952, 0.0034, 40)
    ring(steel, [x, y, 0.03], r * 0.925, 0.00085, 40)
    face(cluster, atlas, i, r * 0.92, 0.0275).position.set(x, y, 0.0275)
  }
  for (const s of [-1, 1]) {
    block(seal, [-0.488, 0.824, 0.323 * s], [0.035, 0.003, 0.34])
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.488 + 0.01 * i, 0.826, s * 0.323], [0.004, 0.003, 0.338])
  }
  const fascia = new T.Group()
  root.add(fascia)
  fascia.position.set(-0.28, 0.702, 0)
  fascia.rotation.y = PI / 2
  const { block: plate, disk: knob } = tools(fascia)
  const vent = (x: number, y: number, w: number, h: number) => {
    plate(seal, [x, y, 0], [w, h, 0.015], 0.004)
    for (let i = -2; i <= 2; i++) plate(vinyl, [x, y + i * h * 0.18, 0.011], [w - 0.007, 0.004, 0.012])
    plate(dark, [x, y, 0.014], [0.007, h - 0.002, 0.011])
    plate(steel, [x, y + 0.008, 0.023], [0.016, 0.006, 0.007], 0.002)
  }
  vent(-0.624, 0.01, 0.068, 0.098)
  vent(0.596, 0.035, 0.073, 0.106)
  for (const x of [0.025, 0.134]) vent(x, 0.056, 0.102, 0.054)
  // Glove box, push button and stitched knee roll.
  plate(seal, [0.375, -0.011, 0.002], [0.356, 0.156, 0.019], 0.006)
  plate(vinyl, [0.375, -0.011, 0.013], [0.346, 0.148, 0.018], 0.005)
  knob(dark, [0.375, 0.034, 0.027], 0.019, 0.023)
  knob(steel, [0.375, 0.034, 0.041], 0.011, 0.004)
  plate(seal, [0.375, 0.034, 0.044], [0.013, 0.003, 0.003])
  line(
    dark,
    0.004,
    [
      [-0.267, 0.612, -0.622],
      [-0.267, 0.612, -0.093],
    ],
    1,
  )
  for (let i = 0; i < 4; i++) {
    const x = -0.564 + i * 0.042
    knob(seal, [x, -0.081, 0.013], 0.018, 0.024)
    knob(i === 3 ? switches : vinyl, [x, -0.081, 0.028], 0.015, 0.016)
    knob(steel, [x, -0.081, 0.037], 0.004, 0.003, 10)
  }
  plate(seal, [0.079, -0.005, 0.002], [0.218, 0.055, 0.02], 0.005)
  for (let i = 0; i < 3; i++) {
    const y = 0.01 - i * 0.016
    plate(vinyl, [0.071, y, 0.013], [0.16, 0.007, 0.005])
    plate(steel, [0.069, y, 0.017], [0.145, 0.002, 0.003])
    plate(i === 2 ? switches : vinyl, [0.065 + i * 0.019, y, 0.023], [0.018, 0.011, 0.019], 0.003)
  }
  plate(vinyl, [0.016, -0.08, 0.002], [0.235, 0.088, 0.019], 0.006)
  plate(seal, [0.016, -0.08, 0.012], [0.209, 0.067, 0.016], 0.004)
  const radio = new T.PlaneGeometry(0.092, 0.03)
  const uv = radio.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (7 + uv.getX(i)) / 8)
  add(fascia, 'Radio', radio, atlas, 0.015, -0.066, 0.0205)
  for (let k = -3; k <= 3; k++) {
    plate(vinyl, [0.015 + 0.019 * k, -0.098, 0.025], [0.016, 0.012, 0.014], 0.002)
  }
  for (const s of [-1, 1]) {
    knob(vinyl, [0.015 + 0.083 * s, -0.074, 0.026], 0.017, 0.026)
    knob(dark, [0.015 + 0.083 * s, -0.074, 0.04], 0.012, 0.003)
  }
}

function consoleTrim(g: T.Group, f: CabinTrim) {
  const { vinyl, dark, seal, chrome, atlas, leather, switches } = f
  const { line, block } = tools(g)
  block(dark, [0.054, 0.284, 0], [1.073, 0.132, 0.19], 0.027)
  block(leather, [-0.116, 0.36, 0], [0.534, 0.124, 0.192], 0.024)
  block(leather, [-0.302, 0.471, 0], [0.135, 0.213, 0.191], 0.013, -0.105)
  block(dark, [-0.23, 0.476, 0], [0.013, 0.148, 0.154], 0.006, -0.105)
  block(seal, [-0.215, 0.445, 0], [0.012, 0.068, 0.132], 0.003)
  for (const s of [-1, 1]) {
    add(
      g,
      'Climate control',
      new T.CylinderGeometry(0.023, 0.023, 0.032, 24).rotateZ(PI / 2),
      vinyl,
      -0.212,
      0.519,
      s * 0.041,
    )
    block(chrome, [-0.195, 0.529, s * 0.041], [0.003, 0.014, 0.004])
  }
  block(vinyl, [-0.087, 0.424, 0], [0.267, 0.018, 0.166], 0.007)
  block(seal, [-0.075, 0.434, 0], [0.16, 0.008, 0.145], 0.003)
  const lever = new T.Group()
  g.add(lever)
  lever.rotation.x = -PI / 2
  lever.position.set(-0.075, 0.436, 0)
  const { disk, ring } = tools(lever)
  ring(dark, [0, 0, 0.006], 0.069, 0.004, 32)
  patch(lever, 'Leather boot', vinyl, 32, 23, (u, v) => {
    const a = u * PI * 2,
      r = 0.064 - 0.046 * Math.sqrt(v) + 0.004 * Math.sin(v * 22 + Math.cos(a * 3))
    return V(r * Math.cos(a) + 0.014 * v, r * Math.sin(a), 0.137 * v)
  })
  disk(seal, [0.014, 0, 0.143], 0.016, 0.018)
  oval(lever, 'Shift knob', vinyl, V(0.014, 0, 0.171), 0.03, 0.03, 0.037, 28)
  disk(dark, [0.014, 0, 0.203], 0.019, 0.009)
  face(lever, atlas, 6, 0.018, 0.208).position.x = 0.014
  block(dark, [0.355, 0.382, 0], [0.211, 0.108, 0.129], 0.018)
  block(vinyl, [0.354, 0.429, 0], [0.176, 0.039, 0.116], 0.01)
  add(g, 'Heater', new T.CylinderGeometry(0.025, 0.025, 0.014, 20), seal, 0.337, 0.456, 0)
  block(switches, [0.337, 0.465, 0.012], [0.004, 0.003, 0.014])
  line(seal, 0.016, [
    [0.354, 0.377, 0.075],
    [0.243, 0.445, 0.074],
    [0.131, 0.471, 0.074],
  ])
  line(
    vinyl,
    0.018,
    [
      [0.217, 0.451, 0.074],
      [0.118, 0.474, 0.074],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [0.116, 0.474, 0.074],
      [0.096, 0.479, 0.074],
    ],
    1,
  )
}

function jumpSeats(g: T.Group, f: CabinTrim) {
  const { block } = tools(g)
  const { carpet, leather, piping, seal, dark } = f
  block(carpet, [0.795, 0.328, 0], [0.39, 0.217, 1.059], 0.022)
  block(carpet, [0.958, 0.611, 0], [0.064, 0.399, 1.06], 0.012)
  block(dark, [0.833, 0.48, 0], [0.294, 0.114, 0.132], 0.033)
  for (const s of [-1, 1]) {
    const z = 0.275 * s
    block(leather, [0.782, 0.466, z], [0.282, 0.082, 0.409], 0.036, -0.078)
    block(leather, [0.919, 0.636, z], [0.081, 0.346, 0.435], 0.026, -0.165)
    const cushion = (u: number, v: number) =>
      V(0.654 + 0.24 * v, 0.515 - 0.017 * v + 0.007 * Math.cos(4.5 * PI * v) ** 2, z + 0.303 * (u - 0.5))
    const back = (u: number, v: number) =>
      V(0.841 + 0.052 * v - 0.008 * Math.sin(4 * PI * v) ** 2, 0.503 + 0.274 * v, z + 0.323 * (u - 0.5))
    patch(g, 'Rear cushion', leather, 6, 38, cushion, true)
    patch(g, 'Rear backrest', leather, 6, 38, back)
    for (const edge of [0, 1]) {
      sweep(g, 'Binding', piping, 0.002, (t) => cushion(edge, t), 20)
      sweep(g, 'Binding', piping, 0.002, (t) => back(edge, t), 20)
    }
    block(seal, [0.707, 0.525, z - s * 0.174], [0.043, 0.064, 0.045], 0.006, -0.16)
    block(leather, [0.859, 0.598, s * 0.507], [0.248, 0.395, 0.052], 0.023)
    block(leather, [0.672, 0.548, s * 0.584], [0.2, 0.552, 0.098], 0.026)
    block(dark, [0.797, 0.811, s * 0.577], [0.38, 0.038, 0.15], 0.018)
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { seal, dark, chrome, switches, carpet, steel } = trim
  const { block, line } = tools(body)
  // Keep carpet slightly above the structural pan.
  block(carpet, [0.02, 0.238, 0], [1.16, 0.028, 1.334])
  block(carpet, [-0.545, 0.533, 0], [0.03, 0.553, 1.309], 0.012)
  for (const s of [-1, 1]) {
    const z = (a: number) => a * s
    block(carpet, [0.013, 0.265, z(0.607)], [1.108, 0.027, 0.053], 0.007)
    block(seal, [-0.286, 0.255, z(0.345)], [0.445, 0.008, 0.414], 0.003)
    block(carpet, [-0.286, 0.259, z(0.345)], [0.422, 0.005, 0.391], 0.002)
    seat(body, z(0.343), trim)
    patch(body, 'Seat belt', seal, 2, 16, (u, v) =>
      V(
        0.548 - 0.173 * v * v,
        0.815 - 0.522 * v,
        z(0.595 + 0.043 * (u - 0.5) + 0.01 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.579, 0.819, z(0.61)], [0.058, 0.043, 0.097], 0.008)
    block(steel, [0.55, 0.806, z(0.596)], [0.009, 0.012, 0.057], 0.004)
    block(dark, [0.379, 0.304, z(0.59)], [0.049, 0.089, 0.055], 0.01)
    block(chrome, [0.233, 0.367, z(0.11)], [0.029, 0.112, 0.016], 0.003, -0.23)
    block(dark, [0.24, 0.42, z(0.11)], [0.04, 0.064, 0.023], 0.005, -0.23)
    block(switches, [0.248, 0.455, z(0.11)], [0.03, 0.01, 0.017], 0.003, -0.23)
  }
  for (const i of [-1, 0, 1]) {
    const z = 0.314 + i * 0.09,
      accelerator = i === -1
    const length = accelerator ? 0.127 : 0.07,
      width = accelerator ? 0.046 : 0.063
    line(steel, 0.008, [
      [-0.46, 0.263, z],
      [-0.491, 0.285, z],
      [-0.51, 0.353, z],
    ])
    block(dark, [-0.498, 0.345, z], [0.019, length, width], 0.006, 0.32)
    for (let k = -2; k <= 2; k++)
      block(seal, [-0.487, 0.345, z + k * 0.008], [0.005, length - 0.008, 0.005], 0.001, 0.32)
  }
  jumpSeats(body, trim)
  dashboard(body, trim)
  steering(body, trim)
  consoleTrim(body, trim)
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, disk, line, ring } = tools(parent)
  const leather = champagner()
  const z = (a: number) => a * s
  const skin = (u: number, v: number, depth = 0.684) => {
    const rear = 0.29 + 0.188 * (1 - (1 - v) ** 1.57)
    const front = -0.61 + 0.01 * v + 0.173 * smooth(0.884, 0.988, v)
    return V(mix(front, rear, u), 0.3 + 0.536 * v, z(depth))
  }
  patch(parent, 'Door card', leather, 24, 52, skin, s > 0)
  patch(parent, 'Door backing', dark, 12, 34, (u, v) => skin(u, v, 0.709), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Edge', leather, 52, 1, (u, v) => skin(edge, u, 0.684 + 0.025 * v))
    patch(parent, 'Lip', leather, 10, 1, (u, v) => skin(u, edge, 0.684 + 0.025 * v))
  }
  block(dark, [0.026, 0.804, z(0.688)], [0.899, 0.063, 0.039], 0.015)
  block(seal, [0.026, 0.83, z(0.696)], [0.874, 0.01, 0.027], 0.004)
  line(
    dark,
    0.0028,
    [
      [-0.507, 0.764, z(0.682)],
      [0.454, 0.764, z(0.682)],
    ],
    1,
  )
  // Leather-covered door bin and hinged padded lid.
  block(seal, [-0.103, 0.413, z(0.662)], [0.725, 0.126, 0.054], 0.018)
  block(leather, [-0.102, 0.387, z(0.636)], [0.738, 0.146, 0.03], 0.014)
  block(leather, [-0.107, 0.33, z(0.663)], [0.712, 0.035, 0.052], 0.009)
  for (const x of [-0.456, 0.259]) block(leather, [x, 0.397, z(0.66)], [0.021, 0.128, 0.05], 0.01)
  block(dark, [0.049, 0.477, z(0.653)], [0.458, 0.036, 0.078], 0.011)
  block(leather, [0.05, 0.501, z(0.646)], [0.46, 0.04, 0.07], 0.016)
  // Swept grab handle and inset release lever.
  block(leather, [0.026, 0.552, z(0.644)], [0.316, 0.064, 0.082], 0.018)
  block(seal, [-0.05, 0.554, z(0.601)], [0.128, 0.038, 0.01], 0.005)
  block(dark, [-0.049, 0.55, z(0.593)], [0.108, 0.019, 0.012], 0.004)
  line(leather, 0.028, [
    [-0.118, 0.547, z(0.64)],
    [-0.173, 0.557, z(0.618)],
    [-0.216, 0.639, z(0.617)],
    [-0.25, 0.685, z(0.643)],
    [-0.251, 0.688, z(0.685)],
  ])
  disk(seal, [0.202, 0.678, z(0.68)], 0.047, 0.014, 32)
  disk(dark, [0.202, 0.678, z(0.668)], 0.038, 0.017, 32)
  block(dark, [0.202, 0.678, z(0.654)], [0.015, 0.068, 0.016], 0.004, -0.49)
  for (const x of [-0.425, -0.386]) {
    block(seal, [x, 0.676, z(0.679)], [0.032, 0.053, 0.015], 0.004)
    block(dark, [x, 0.676, z(0.667)], [0.023, 0.039, 0.012], 0.004)
    block(chrome, [x, 0.69, z(0.659)], [0.014, 0.003, 0.003])
  }
  // Round flush speaker with horizontal grille ribs.
  const x = -0.347,
    y = 0.51
  disk(dark, [x, y, z(0.66)], 0.087, 0.047, 40)
  disk(seal, [x, y, z(0.634)], 0.078, 0.006, 40)
  ring(dark, [x, y, z(0.632)], 0.08, 0.004, 44)
  for (let i = -9; i <= 9; i++) {
    const dy = i * 0.0078
    const span = 2 * Math.sqrt(0.075 ** 2 - dy ** 2)
    block(dark, [x, y + dy, z(0.63)], [span, 0.003, 0.004])
  }
}
