import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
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

// A single atlas for the two driver instruments, three centre gauges and trim.
function instrumentAtlas() {
  const m = mat(0xffffff, 0.06, 0.42)
  m.name = 'Gauge markings'
  m.map = tex(2048, 256, (c) => {
    const white = '#e9ecd6',
      orange = '#ff6d2a'
    c.fillStyle = '#101117'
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
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i < 5) {
        const clock = i === 4
        const divisions = [11, 8, 4, 4, 12][i],
          arc = clock ? 2 * PI : i < 2 ? 4.54 : 3.4
        for (let j = 0; j <= divisions * 5; j++) {
          const a = arc * (j / (divisions * 5) - 0.5)
          const color = i === 1 && j >= 34 ? '#ff4423' : white
          bar(a, j % 5 === 0 ? 89 : 97, 105, j % 5 === 0 ? 4 : 1.7, color)
          if (j % 5 === 0) {
            const value = clock
              ? (j / 5 + 6) % 12 || 12
              : i === 0
                ? j * 4
                : i === 1
                  ? j / 5
                  : ['E', '¼', '½', '¾', 'F'][j / 5]
            if (i < 2 || clock || j === 0 || j === 20)
              label(
                i === 2 ? (j === 0 ? 'C' : 'H') : String(value),
                74 * Math.sin(a),
                -74 * Math.cos(a),
                i < 2 ? 16 : 22,
                color,
              )
          }
        }
        label(['km/h', 'x1000', 'TEMP', 'FUEL', 'QUARTZ'][i], 0, 35, i < 2 ? 14 : 17)
        if (i === 0) label('0 4 1 5 7', 0, -29, 12)
        if (i === 1) label('r/min', 0, 51, 12)
        bar([-2.24, -1.83, -0.26, 0.72, 1.07][i], -18, 91, 5, clock ? white : orange)
        if (clock) bar(-0.98, -13, 62, 8)
        c.beginPath()
        c.fillStyle = '#b9b5ab'
        c.arc(0, 0, 8, 0, 2 * PI)
        c.fill()
      } else if (i === 5) {
        c.fillStyle = '#b52e15'
        c.beginPath()
        c.arc(0, 0, 102, 0, 2 * PI)
        c.fill()
        c.transform(1, 0, -0.23, 1, 0, 0)
        label('Z', 0, 5, 178)
        c.fillStyle = white
        c.fillRect(-75, -6, 150, 12)
      } else if (i === 6) {
        label('1   3   5', 0, -63, 46)
        label('2   4   R', 0, 63, 46)
        c.fillStyle = white
        for (const x of [-60, 0, 60]) c.fillRect(x - 3, -32, 6, 64)
        c.fillRect(-60, -3, 120, 6)
      } else {
        label('NISSAN', 0, -60, 47)
        label('54   70   90   120   160', 0, 18, 21, '#fff0ae')
        for (let k = -10; k <= 10; k++) c.fillRect(10 * k, 40, 2, k % 2 ? 11 : 21)
        c.fillStyle = orange
        c.fillRect(25, -2, 5, 69)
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

function lacquer() {
  const m = mat(0xffffff, 0.05, 0.254)
  m.name = 'Walnut'
  m.map = tex(1024, 128, (c) => {
    c.fillStyle = '#a9531d'
    c.fillRect(0, 0, 1024, 128)
    for (let i = 0; i < 136; i++) {
      c.strokeStyle = i % 3 === 0 ? 'rgba(74,22,6,.34)' : 'rgba(255,182,86,.26)'
      c.lineWidth = 0.5 + Math.sin(i * 0.418) ** 2
      c.beginPath()
      for (let j = 0; j <= 128; j++) {
        const a = (PI * j) / 64
        c.lineTo(j * 8, i - 4 + 3.8 * Math.cos(a * 2 + i * 0.18) + 2.1 * Math.sin(a * 3 + i * 0.42))
      }
      c.stroke()
    }
  })
  return m
}

type CabinTrim = ReturnType<typeof getTrim>
function getTrim(f: Finish) {
  const vinyl = mat(0x27292c, 0.05, 0.47)
  vinyl.name = 'Graphite vinyl'
  const carpet = mat(0x15161a, 0.01, 0.97)
  carpet.name = 'Carpet'
  const steel = mat(0x949593, 0.65, 0.36)
  steel.name = 'Satin steel'
  const switches = mat(0xb62513, 0.21, 0.38)
  switches.name = 'Hazard switch'
  return { ...f, vinyl, carpet, steel, switches, atlas: instrumentAtlas(), wood: lacquer() }
}

// Each station gives the distance along the seat, X, Y, half width and bolster rise.
const PROFILE = [
  [0, 0.143, 0.292, 0.174, 0],
  [0.044, 0.121, 0.331, 0.205, 0.002],
  [0.082, 0.136, 0.365, 0.216, 0.011],
  [0.156, 0.208, 0.38, 0.219, 0.029],
  [0.278, 0.328, 0.357, 0.219, 0.041],
  [0.386, 0.435, 0.346, 0.216, 0.05],
  [0.44, 0.488, 0.363, 0.209, 0.047],
  [0.516, 0.515, 0.434, 0.208, 0.049],
  [0.643, 0.529, 0.557, 0.206, 0.054],
  [0.786, 0.55, 0.701, 0.211, 0.046],
  [0.891, 0.573, 0.801, 0.204, 0.035],
  [0.946, 0.586, 0.856, 0.178, 0.018],
  [1.006, 0.599, 0.911, 0.126, 0.01],
  [1.058, 0.613, 0.968, 0.119, 0.005],
  [1.149, 0.63, 1.054, 0.114, 0.004],
  [1.181, 0.641, 1.084, 0.087, 0.001],
  [1.19, 0.651, 1.09, 0.067, 0],
]
function seat(g: T.Group, center: number, f: CabinTrim) {
  const { vinyl, dark, seal, steel, chrome } = f
  const { block, disk, ring } = tools(g)
  const end = 1.19
  const pitch = end / 36
  const surface = (t: number, k: number, rear = false) => {
    const x = spline(PROFILE, t),
      y = spline(PROFILE, t, 2),
      w = spline(PROFILE, t, 3)
    const a = Math.abs(k)
    const dx = spline(PROFILE, t + 0.003) - spline(PROFILE, t - 0.003)
    const dy = spline(PROFILE, t + 0.003, 2) - spline(PROFILE, t - 0.003, 2)
    const length = Math.hypot(dx, dy)
    const roll = (smooth(0.57, 0.881, a) - 0.38 * smooth(0.89, 1, a)) * spline(PROFILE, t, 4)
    const pleats = (1 - smooth(0.59, 0.68, a)) * smooth(0.064, 0.105, t) * (1 - smooth(0.915, 0.95, t))
    const depth = rear
      ? -0.055 + 0.008 * a
      : roll + pleats * (0.004 + 0.005 * (1 - Math.cos((t * PI) / pitch) ** 4))
    return V(x - (dy * depth) / length, y + (dx * depth) / length, center + k * w)
  }
  patch(g, 'Ribbed seat', vinyl, 24, 216, (u, v) => surface(end * v, 2 * u - 1))
  patch(g, 'Seat shell', dark, 7, 42, (u, v) => surface(end * v, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    const t = s < 0 ? 0 : end
    patch(g, 'Binding', vinyl, 4, 53, (u, v) =>
      surface(v * end, s)
        .lerp(surface(v * end, s, true), u)
        .add(V(0, 0, 0.006 * s * Math.sin(PI * u))),
    )
    patch(g, 'Capping', vinyl, 16, 2, (u, v) =>
      surface(t, 2 * u - 1).lerp(surface(t, 2 * u - 1, true), v),
    )
    sweep(g, 'Welt', vinyl, 0.0038, (u) => surface(0.99 * end * u, 0.994 * s), 62)
    sweep(g, 'Pleat edging', seal, 0.0021, (u) => surface(0.07 + 0.888 * u, 0.634 * s), 62)
    disk(dark, [0.519, 0.401, center + s * 0.215], 0.048, 0.012)
    disk(steel, [0.519, 0.401, center + s * 0.222], 0.032, 0.007)
    ring(chrome, [0.519, 0.401, center + s * 0.227], 0.022, 0.0024, 18)
    block(dark, [0.358, 0.254, center + 0.136 * s], [0.445, 0.045, 0.029], 0.005)
  }
  for (let i = 3; i <= 28; i += 2) {
    const t = pitch * i
    sweep(g, 'Pleat stitch', dark, 0.00115, (u) => surface(t, (u - 0.5) * 1.25), 10)
  }
  sweep(g, 'Headrest seam', dark, 0.002, (u) => surface(0.978, 2 * u - 1), 22)
  block(seal, [0.358, 0.286, center], [0.414, 0.079, 0.394], 0.027)
}

// Local Z points at the driver's chest, local X to the driver's right.
function steering(root: T.Group, f: CabinTrim) {
  const { steel, chrome, seal, dark, wood, atlas } = f
  const wheel = new T.Group()
  root.add(wheel)
  wheel.position.set(0.055, 0.693, -0.337)
  wheel.rotation.set(0, PI / 2, 0.274, 'ZXY')
  const { line, ring, disk } = tools(wheel)
  disk(dark, [0, 0, -0.135], 0.041, 0.275, 32)
  for (let i = 0; i < 6; i++) disk(seal, [0, 0, -0.069 + i * 0.009], 0.046, 0.006)
  add(wheel, 'Walnut rim', new T.TorusGeometry(0.174, 0.0148, 12, 80), wood, 0, 0, 0.021)
  ring(dark, [0, 0, 0.021], 0.189, 0.0011, 80)
  ring(chrome, [0, 0, 0.021], 0.1595, 0.0011, 80)

  // Actual cut-outs in the sheet metal of all three dished spokes.
  const spoke = new T.Shape()
  spoke.moveTo(0.019, -0.025)
  spoke.lineTo(0.135, -0.013)
  spoke.lineTo(0.167, -0.021)
  spoke.lineTo(0.167, 0.021)
  spoke.lineTo(0.135, 0.013)
  spoke.lineTo(0.019, 0.025)
  spoke.closePath()
  for (const [x, r] of [
    [0.065, 0.012],
    [0.098, 0.0095],
    [0.126, 0.007],
  ]) {
    const cut = new T.Path()
    cut.absarc(x, 0, r, 0, PI * 2, true)
    spoke.holes.push(cut)
  }
  const metal = new T.ExtrudeGeometry(spoke, {
    depth: 0.004,
    bevelSegments: 1,
    bevelSize: 0.00065,
    bevelThickness: 0.0006,
    curveSegments: 10,
  })
  metal.rotateY(-0.147).translate(0, 0, -0.005)
  for (const a of [-0.078, -PI / 2, PI + 0.078]) {
    add(wheel, 'Drilled spoke', metal.clone(), steel).rotation.z = a
    disk(chrome, [0.056 * Math.cos(a), 0.056 * Math.sin(a), 0.001], 0.002, 0.002, 8)
  }
  metal.dispose()
  disk(dark, [0, 0, 0.008], 0.05, 0.035, 36)
  ring(chrome, [0, 0, 0.025], 0.046, 0.002, 36)
  disk(seal, [0, 0, 0.029], 0.04, 0.014, 36)
  ring(steel, [0, 0, 0.036], 0.027, 0.0018, 36)
  face(wheel, atlas, 5, 0.026, 0.0364)
  for (const s of [-1, 1]) {
    line(
      chrome,
      0.004,
      [
        [0.028 * s, 0.017, -0.081],
        [0.135 * s, 0.044, -0.058],
      ],
      1,
    )
    line(
      seal,
      0.009,
      [
        [0.118 * s, 0.04, -0.061],
        [0.155 * s, 0.05, -0.054],
      ],
      1,
    )
  }
}

function gauge(root: T.Group, f: CabinTrim, center: XYZ, r: number, index: number) {
  const pod = new T.Group()
  pod.position.set(...center)
  pod.rotation.set(0, PI / 2 + (index > 1 ? 0.186 : 0), 0.141, 'ZXY')
  root.add(pod)
  const { seal, vinyl, dark, steel, chrome, atlas } = f
  const { disk, ring } = tools(pod)
  disk(vinyl, [0, 0, -0.057], r * 1.12, 0.11, 40)
  disk(dark, [0, 0, 0], r * 1.022, 0.01, 40)
  ring(steel, [0, 0, 0.005], r * 0.965, 0.00225)
  face(pod, atlas, index, r * 0.943, 0.0056)
  ring(chrome, [0, 0, 0.007], r * 0.937, 0.0008)
  // The brow projects furthest at twelve o'clock.
  const lip = (u: number, v: number, outer: boolean) => {
    const a = u * PI * 2
    const hood = 0.215 + 0.354 * (1 + Math.sin(a))
    const radius = r * ((outer ? 1.12 : 1.015) + 0.035 * v)
    return V(radius * Math.cos(a), radius * Math.sin(a), v * r * hood - 0.003)
  }
  patch(pod, 'Hood', vinyl, 36, 4, (u, v) => lip(u, v, true))
  patch(pod, 'Recess', seal, 36, 4, (u, v) => lip(u, v, false), true)
  patch(pod, 'Lip', dark, 36, 1, (u, v) => lip(u, 1, true).lerp(lip(u, 1, false), v))
}

function dashboard(root: T.Group, f: CabinTrim) {
  const { vinyl, seal, steel, chrome, dark, atlas, switches } = f
  const { block, line } = tools(root)
  block(vinyl, [-0.274, 0.702, 0], [0.254, 0.188, 1.31], 0.037)
  block(dark, [-0.269, 0.79, 0], [0.27, 0.038, 1.293], 0.016)
  block(dark, [-0.242, 0.612, 0], [0.162, 0.09, 1.26], 0.019)
  block(vinyl, [-0.191, 0.622, 0.359], [0.084, 0.16, 0.432], 0.019)
  block(seal, [-0.144, 0.66, 0.355], [0.02, 0.147, 0.39], 0.009)
  block(vinyl, [-0.136, 0.66, 0.355], [0.018, 0.139, 0.379], 0.009)
  line(
    steel,
    0.0025,
    [
      [-0.13, 0.739, 0.137],
      [-0.13, 0.739, 0.557],
    ],
    1,
  )
  for (const s of [-1, 1]) {
    const z = s * 0.606
    block(seal, [-0.295, 0.811, s * 0.322], [0.035, 0.003, 0.356])
    for (let i = 0; i < 3; i++)
      block(vinyl, [-0.306 + 0.011 * i, 0.813, s * 0.322], [0.005, 0.002, 0.353])
    // End vents
    const vent = new T.Group()
    vent.rotation.y = PI / 2
    vent.position.set(-0.14, 0.687, z)
    root.add(vent)
    const { disk, ring, block: slot } = tools(vent)
    disk(dark, [0, 0, 0], 0.043, 0.02)
    ring(steel, [0, 0, 0.01], 0.037, 0.002)
    disk(seal, [0, 0, 0.012], 0.034, 0.004)
    for (let i = -2; i <= 2; i++)
      slot(vinyl, [0, i * 0.011, 0.016], [Math.sqrt(0.032 ** 2 - (i * 0.011) ** 2) * 2, 0.003, 0.007])
  }
  block(dark, [-0.178, 0.738, -0.337], [0.097, 0.16, 0.361], 0.029)
  gauge(root, f, [-0.107, 0.764, -0.413], 0.066, 0)
  gauge(root, f, [-0.107, 0.764, -0.261], 0.066, 1)
  for (let i = 0; i < 3; i++) gauge(root, f, [-0.136, 0.794, (i - 1) * 0.106], 0.043, i + 2)
  const stack = new T.Group()
  root.add(stack)
  stack.position.set(-0.133, 0.583, 0)
  stack.rotation.set(0, PI / 2, 0.12, 'ZXY')
  const { block: plate, disk, ring } = tools(stack)
  plate(vinyl, [0, 0, -0.048], [0.252, 0.341, 0.138], 0.018)
  plate(seal, [0, 0, 0.026], [0.221, 0.304, 0.014], 0.009)
  plate(steel, [0, 0, 0.034], [0.208, 0.288, 0.004], 0.002)
  plate(dark, [0, 0, 0.037], [0.201, 0.283, 0.005], 0.002)
  // Horizontal air vanes and heater sliders
  for (const side of [-1, 1]) {
    plate(seal, [side * 0.048, 0.104, 0.039], [0.091, 0.061, 0.01])
    for (let i = -2; i <= 2; i++)
      plate(vinyl, [side * 0.048, 0.104 + i * 0.011, 0.046], [0.091, 0.004, 0.009])
    plate(steel, [side * 0.059, 0.104, 0.051], [0.012, 0.012, 0.012], 0.003)
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.051 - i * 0.025
    plate(seal, [0, y, 0.042], [0.133, 0.013, 0.006], 0.002)
    plate(steel, [0, y, 0.045], [0.128, 0.002, 0.003])
    plate(vinyl, [(i - 1) * 0.035, y, 0.054], [0.02, 0.014, 0.023], 0.003)
    plate(chrome, [(i - 1) * 0.035, y, 0.067], [0.02, 0.009, 0.002])
  }
  for (const x of [-0.081, 0.081]) {
    disk(chrome, [x, 0.026, 0.044], 0.012, 0.014)
    disk(x > 0 ? switches : seal, [x, 0.026, 0.054], 0.01, 0.011)
  }
  // Radio and five mechanical station presets
  plate(steel, [0, -0.056, 0.042], [0.184, 0.064, 0.011], 0.004)
  plate(seal, [0, -0.056, 0.048], [0.178, 0.059, 0.005], 0.002)
  const dial = new T.PlaneGeometry(0.103, 0.028)
  const uv = dial.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (7 + uv.getX(i)) / 8)
  add(stack, 'Radio dial', dial, atlas, 0, -0.043, 0.051)
  for (let i = -2; i <= 2; i++) plate(vinyl, [0.021 * i, -0.073, 0.058], [0.019, 0.014, 0.018], 0.002)
  for (const s of [-1, 1]) {
    disk(chrome, [s * 0.071, -0.055, 0.055], 0.015, 0.013)
    disk(seal, [s * 0.071, -0.055, 0.065], 0.013, 0.015)
    ring(steel, [s * 0.071, -0.055, 0.072], 0.01, 0.0015)
  }
  plate(vinyl, [0, -0.117, 0.044], [0.186, 0.036, 0.012], 0.004)
  plate(chrome, [0, -0.116, 0.053], [0.096, 0.008, 0.011], 0.002)
  const glove = new T.Group()
  glove.position.set(-0.125, 0.695, 0.36)
  glove.rotation.y = PI / 2
  root.add(glove)
  const latch = tools(glove)
  latch.disk(dark, [0, 0, 0], 0.017, 0.009)
  latch.disk(chrome, [0, 0, 0.007], 0.012, 0.008)
  latch.block(seal, [0, 0, 0.012], [0.012, 0.003, 0.002])
}

function gearConsole(g: T.Group, f: CabinTrim) {
  const { vinyl, dark, seal, steel, chrome, atlas, wood } = f
  const { line, block } = tools(g)
  block(dark, [0.238, 0.303, 0], [1.198, 0.174, 0.21], 0.043)
  block(vinyl, [0.294, 0.386, 0], [0.824, 0.055, 0.19], 0.018)
  block(steel, [0.142, 0.413, 0], [0.39, 0.013, 0.179], 0.006)
  block(dark, [0.142, 0.419, 0], [0.384, 0.008, 0.173], 0.003)
  block(seal, [0.123, 0.423, 0], [0.161, 0.01, 0.149], 0.004)
  const lever = new T.Group()
  g.add(lever)
  lever.rotation.x = -PI / 2
  lever.position.set(0.124, 0.418, 0)
  const { disk, ring } = tools(lever)
  ring(steel, [0, 0, 0.012], 0.069, 0.003, 32)
  for (let i = 0; i < 5; i++) {
    const r = 0.066 - i * 0.01
    add(
      lever,
      'Pleated boot',
      new T.CylinderGeometry(r - 0.018, r, 0.021, 28).rotateX(PI / 2),
      seal,
      0,
      0,
      0.021 + i * 0.013,
    )
    ring(dark, [0, 0, 0.014 + i * 0.013], r - 0.003, 0.0034, 28)
  }
  disk(chrome, [0, 0, 0.109], 0.006, 0.081)
  disk(steel, [0, 0, 0.149], 0.014, 0.009)
  oval(lever, 'Wooden gear knob', wood, V(0, 0, 0.177), 0.029, 0.029, 0.035, 26)
  disk(chrome, [0, 0, 0.208], 0.015, 0.004)
  face(lever, atlas, 6, 0.014, 0.2105)
  block(steel, [0.272, 0.424, 0], [0.081, 0.008, 0.144], 0.004)
  block(vinyl, [0.272, 0.429, 0], [0.074, 0.009, 0.137], 0.004)
  block(chrome, [0.245, 0.435, 0], [0.008, 0.007, 0.086], 0.003)
  block(dark, [0.463, 0.416, 0], [0.236, 0.02, 0.176], 0.008)
  block(seal, [0.463, 0.425, 0], [0.213, 0.006, 0.151], 0.003)
  line(seal, 0.015, [
    [0.486, 0.398, -0.086],
    [0.39, 0.476, -0.086],
    [0.273, 0.497, -0.086],
  ])
  line(
    vinyl,
    0.017,
    [
      [0.391, 0.476, -0.086],
      [0.266, 0.499, -0.086],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [0.27, 0.498, -0.086],
      [0.247, 0.502, -0.086],
    ],
    1,
  )
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { seal, dark, chrome, switches, carpet, steel } = trim
  const { block, line } = tools(body)
  block(carpet, [0.2375, 0.212, 0], [1.305, 0.022, 1.352])
  block(carpet, [-0.399, 0.521, 0], [0.032, 0.608, 1.344], 0.01)
  block(carpet, [0.854, 0.442, 0], [0.072, 0.449, 1.346], 0.02)
  block(dark, [0.856, 0.655, 0], [0.071, 0.032, 1.35], 0.012)
  for (const s of [-1, 1]) {
    const z = (a: number) => a * s
    block(carpet, [0.23, 0.235, z(0.65)], [1.29, 0.048, 0.051], 0.008)
    block(dark, [0.821, 0.512, z(0.644)], [0.122, 0.556, 0.063], 0.016)
    block(carpet, [-0.34, 0.509, z(0.654)], [0.135, 0.569, 0.043], 0.012)
    block(seal, [-0.108, 0.226, z(0.35)], [0.527, 0.012, 0.44], 0.006)
    block(carpet, [-0.113, 0.232, z(0.35)], [0.503, 0.005, 0.418], 0.002)
    seat(body, z(0.337), trim)
    // Belt webbing, lower anchor and release button.
    patch(body, 'Seat belt', seal, 2, 12, (u, v) =>
      V(0.774 - 0.187 * v * v, 0.773 - 0.5 * v, z(0.61 + 0.046 * (u - 0.5) + 0.014 * Math.sin(PI * v))),
    )
    block(dark, [0.76, 0.772, z(0.62)], [0.059, 0.04, 0.094], 0.011)
    block(steel, [0.732, 0.765, z(0.612)], [0.01, 0.012, 0.06], 0.004)
    block(dark, [0.58, 0.282, z(0.609)], [0.049, 0.082, 0.059], 0.008)
    block(chrome, [0.357, 0.39, z(0.119)], [0.029, 0.085, 0.016], 0.003, -0.3)
    block(dark, [0.367, 0.43, z(0.119)], [0.042, 0.059, 0.024], 0.005, -0.3)
    block(switches, [0.377, 0.46, z(0.119)], [0.031, 0.011, 0.019], 0.003, -0.3)
  }
  for (const i of [-1, 0, 1]) {
    const z = -0.337 + i * 0.091,
      accelerator = i === -1
    const length = accelerator ? 0.104 : 0.066,
      width = accelerator ? 0.039 : 0.054
    line(steel, 0.008, [
      [-0.349, 0.318, z],
      [-0.37, 0.415, z],
      [-0.347, 0.54, z],
    ])
    block(dark, [-0.344, 0.318, z], [0.019, length, width], 0.006, 0.29)
    for (let k = -2; k <= 2; k++)
      block(seal, [-0.333, 0.318, z + k * 0.007], [0.005, length - 0.006, 0.004], 0.001, 0.29)
  }
  dashboard(body, trim)
  steering(body, trim)
  gearConsole(body, trim)
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, disk, line, ring } = tools(parent)
  const z = (a: number) => a * s
  const leather = mat(0x232428, 0.05, 0.47)
  leather.name = 'Door upholstery'
  block(leather, [0.231, 0.542, z(0.7085)], [0.998, 0.544, 0.039], 0.017)
  block(dark, [0.231, 0.777, z(0.704)], [0.997, 0.071, 0.036], 0.015)
  block(seal, [0.23, 0.805, z(0.71)], [0.974, 0.019, 0.033], 0.008)
  block(chrome, [0.229, 0.726, z(0.687)], [0.956, 0.007, 0.006], 0.002)
  block(dark, [0.231, 0.564, z(0.689)], [0.947, 0.251, 0.01], 0.005)
  for (let i = 0; i < 10; i++) {
    const y = 0.452 + i * 0.025
    block(leather, [0.231, y, z(0.684)], [0.938, 0.023, 0.008], 0.004)
  }
  block(chrome, [0.231, 0.432, z(0.687)], [0.948, 0.007, 0.006], 0.002)
  // Armrest, inset pull, bright door release and lock pin.
  block(dark, [0.332, 0.508, z(0.656)], [0.399, 0.075, 0.075], 0.018)
  block(leather, [0.342, 0.532, z(0.645)], [0.356, 0.043, 0.071], 0.018)
  block(seal, [0.311, 0.552, z(0.645)], [0.167, 0.008, 0.039], 0.004)
  line(chrome, 0.008, [
    [0.158, 0.512, z(0.657)],
    [0.09, 0.566, z(0.629)],
    [0.033, 0.61, z(0.646)],
    [0.033, 0.613, z(0.687)],
  ])
  line(leather, 0.014, [
    [0.146, 0.521, z(0.65)],
    [0.09, 0.566, z(0.629)],
    [0.042, 0.604, z(0.64)],
  ])
  block(chrome, [0.103, 0.664, z(0.68)], [0.148, 0.057, 0.012], 0.005)
  block(seal, [0.103, 0.664, z(0.673)], [0.138, 0.047, 0.008], 0.004)
  block(chrome, [0.108, 0.665, z(0.663)], [0.104, 0.015, 0.012], 0.004, -0.087)
  line(
    chrome,
    0.004,
    [
      [0.63, 0.791, z(0.702)],
      [0.63, 0.837, z(0.702)],
    ],
    1,
  )
  line(
    seal,
    0.007,
    [
      [0.63, 0.825, z(0.702)],
      [0.63, 0.843, z(0.702)],
    ],
    1,
  )
  // Crank with a rotating bakelite knob.
  const x = -0.104,
    y = 0.569
  disk(seal, [x, y, z(0.677)], 0.031, 0.015)
  ring(chrome, [x, y, z(0.668)], 0.026, 0.0022)
  disk(chrome, [x, y, z(0.663)], 0.017, 0.016)
  line(chrome, 0.009, [
    [x, y, z(0.659)],
    [x - 0.039, y - 0.019, z(0.643)],
    [x - 0.078, y - 0.048, z(0.642)],
  ])
  disk(chrome, [x - 0.078, y - 0.048, z(0.642)], 0.015, 0.01)
  disk(seal, [x - 0.078, y - 0.048, z(0.623)], 0.017, 0.031)
  disk(chrome, [x - 0.078, y - 0.048, z(0.607)], 0.007, 0.003)
}
