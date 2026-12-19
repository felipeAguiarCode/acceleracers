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

// One dial sheet for the six analogue instruments, spokes and gear knob.
// The tachometer belongs at the centre of the cluster.
function dialSheet() {
  const marks = mat(0xffffff, 0.025, 0.57)
  marks.name = 'Gauge markings'
  marks.map = tex(2048, 256, (c) => {
    const orange = '#ffa459',
      red = '#ff4219',
      white = '#ece5d6'
    c.fillStyle = '#0b0d11'
    c.fillRect(0, 0, 2048, 256)
    const label = (text: string, x: number, y: number, size: number, color = orange) => {
      c.fillStyle = color
      c.font = 'bold ' + size + 'px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, x, y)
    }
    const bar = (angle: number, start: number, end: number, width: number, color = orange) => {
      c.save()
      c.rotate(angle)
      c.fillStyle = color
      c.fillRect(-width / 2, -end, width, end - start)
      c.restore()
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i < 6) {
        const primary = i < 2
        const divisions = primary ? 9 : 4,
          arc = primary ? 4.84 : 3.6
        for (let j = 0; j <= divisions * 5; j++) {
          const a = arc * (j / (divisions * 5) - 0.5)
          const color = (i === 0 && j >= 35) || ((i === 2 || i === 4) && j >= 18) ? red : orange
          if (primary || j % 5 === 0) bar(a, j % 5 === 0 ? 90 : 99, 110, j % 5 === 0 ? 5 : 2.45, color)
          if (j % 5 === 0) {
            const tick = primary
              ? String(i === 0 ? j / 5 : j * 4)
              : [
                  ['C', 'H'],
                  ['E', 'F'],
                  ['–', '+'],
                  ['0', '8'],
                ][i - 2][j === 0 ? 0 : 1]
            if (primary || j === 0 || j === 20)
              label(tick, 72 * Math.sin(a), -72 * Math.cos(a), primary ? 17 : 28, color)
          }
        }
        label(
          ['x1000r/min', 'km/h', 'WATER', 'FUEL', 'BOOST', 'OIL'][i],
          0,
          primary ? 36 : 55,
          primary ? 13 : 23,
        )
        if (i === 0) label('ROTARY', 0, 56, 10)
        if (i === 1) label('0 8 7 1 4 9', 0, -27, 13, white)
        const a = [-1.956, -2.413, -0.205, 0.77, -1.37, 0.31][i]
        bar(a, -19, 98, i < 2 ? 5 : 9, '#ff6635')
        c.beginPath()
        c.arc(0, 0, i < 2 ? 12 : 17, 0, PI * 2)
        c.fillStyle = '#303238'
        c.fill()
      } else if (i === 6) {
        label('1   3   5', 0, -63, 46, white)
        label('2   4   R', 0, 63, 46, white)
        c.fillStyle = white
        for (const x of [-60, 0, 60]) c.fillRect(x - 3, -32, 6, 64)
        c.fillRect(-60, -3, 120, 6)
      } else {
        c.save()
        c.transform(1, 0, -0.23, 1, 0, 0)
        label('RX-7', 0, 0, 72, white)
        c.restore()
        c.fillStyle = orange
        c.fillRect(-73, 42, 135, 6)
      }
      c.restore()
    }
  })
  return marks
}

function face(g: T.Group, m: T.Material, index: number, r: number, center: XYZ) {
  const geo = new T.CircleGeometry(r, 40)
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index) / 8)
  return add(g, 'Graphics', geo, m, ...center)
}

// Interleaved light yarn and pinstripes across the centre panels.
function upholstery() {
  const m = mat(0xffffff, 0.01, 0.855)
  m.name = 'Striped cloth'
  m.map = tex(256, 512, (c) => {
    for (let y = 0; y < 512; y += 2) {
      const id = Math.floor(y / 4) % 8
      for (let x = 0; x < 256; x += 2) {
        const rib = [70, 117, 143, 106, 92, 125, 97, 62][id]
        const value = rib + ((x + y) % 4 === 0 ? 16 : -20) + 6 * Math.sin(x * y)
        c.fillStyle = 'rgb(' + value + ',' + (value + 1) + ',' + (value + 4) + ')'
        c.fillRect(x, y, 2, 2)
      }
    }
  })
  m.map.wrapS = m.map.wrapT = T.RepeatWrapping
  m.map.repeat.set(1, 2)
  return m
}
function getTrim(f: Finish) {
  const cloth = mat(0x38393e, 0.015, 0.791)
  cloth.name = 'Charcoal cloth'
  const vinyl = mat(0x30333a, 0.054, 0.493)
  vinyl.name = 'Dashboard vinyl'
  const carpet = mat(0x1b1b1d, 0.01, 0.963)
  carpet.name = 'Carpet'
  const metal = mat(0x858b97, 0.76, 0.33)
  metal.name = 'Satin alloy'
  const red = mat(0xba240e, 0.1, 0.42)
  red.name = 'Seat belt buckles'
  const amber = mat(0xff8126, 0.03, 0.41)
  amber.name = 'Amber radio'
  amber.emissive.setHex(0xbb3805)
  amber.emissiveIntensity = 0.53
  return { ...f, cloth, vinyl, carpet, metal, red, amber, pattern: upholstery(), marks: dialSheet() }
}
type Trim = ReturnType<typeof getTrim>

// Parametric seat cross sections. Distance, X, Y, half width and lateral support.
const PROFILE = [
  [0, -0.053, 0.237, 0.172, 0.003],
  [0.043, -0.074, 0.276, 0.212, 0.006],
  [0.094, -0.046, 0.318, 0.223, 0.017],
  [0.154, 0.012, 0.332, 0.229, 0.037],
  [0.269, 0.127, 0.306, 0.232, 0.058],
  [0.382, 0.24, 0.284, 0.233, 0.069],
  [0.449, 0.305, 0.3, 0.232, 0.068],
  [0.5, 0.332, 0.344, 0.225, 0.066],
  [0.637, 0.344, 0.481, 0.222, 0.089],
  [0.795, 0.378, 0.632, 0.223, 0.098],
  [0.93, 0.413, 0.763, 0.215, 0.079],
  [0.977, 0.422, 0.811, 0.188, 0.049],
  [1.032, 0.441, 0.863, 0.148, 0.022],
  [1.083, 0.445, 0.909, 0.141, 0.009],
  [1.171, 0.46, 0.996, 0.134, 0.005],
  [1.232, 0.478, 1.052, 0.098, 0.003],
  [1.25, 0.49, 1.063, 0.072, 0.001],
]
function seat(g: T.Group, f: Trim, center: number) {
  const { dark, seal, cloth, pattern } = f
  const { block, disk, ring } = tools(g)
  const end = 1.25,
    pitch = end / 16
  const point = (t: number, r: number, back = false) => {
    const x = spline(PROFILE, t),
      y = spline(PROFILE, t, 2),
      width = spline(PROFILE, t, 3)
    const dx = spline(PROFILE, t + 0.004) - spline(PROFILE, t - 0.004)
    const dy = spline(PROFILE, t + 0.004, 2) - spline(PROFILE, t - 0.004, 2)
    const d = Math.hypot(dx, dy)
    const a = Math.abs(r),
      bolsters = smooth(0.538, 0.876, a) - 0.48 * smooth(0.875, 1, a)
    const rib = (1 - smooth(0.54, 0.615, a)) * smooth(0.059, 0.105, t) * (1 - smooth(0.942, 1, t))
    const depth = back
      ? -0.058 + 0.007 * a
      : bolsters * spline(PROFILE, t, 4) + rib * (0.013 - 0.009 * Math.cos((t * PI) / pitch) ** 8)
    return V(x - (dy * depth) / d, y + (dx * depth) / d, center + r * width)
  }
  const skirt = 0.625
  // Separate the centre insert from the solid top without overlapping the upholstery.
  const head = (end * 152) / 192
  for (const s of [-1, 1])
    patch(g, 'Side bolster', cloth, 7, 192, (u, v) => point(end * v, s * mix(skirt, 1, u)), s < 0)
  patch(g, 'Striped centre', pattern, 14, 152, (u, v) => point(head * v, (2 * u - 1) * skirt))
  patch(g, 'Headrest', cloth, 14, 40, (u, v) => point(mix(head, end, v), (2 * u - 1) * skirt))
  sweep(g, 'Binding', dark, 0.0026, (u) => point(head, (2 * u - 1) * skirt), 22)
  patch(g, 'Seat shell', cloth, 8, 48, (u, v) => point(end * v, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    const t = s < 0 ? 0 : end
    patch(g, 'Seat edge', cloth, 4, 64, (u, v) =>
      point(end * v, s)
        .lerp(point(end * v, s, true), u)
        .add(V(0, 0, 0.008 * s * Math.sin(PI * u))),
    )
    patch(g, 'Seat end', cloth, 24, 3, (u, v) => point(t, 2 * u - 1).lerp(point(t, 2 * u - 1, true), v))
    sweep(g, 'Welt', cloth, 0.0035, (u) => point(end * u, s * 0.99), 64)
    sweep(g, 'Inset piping', dark, 0.002, (u) => point(end * u, s * skirt), 110)
    block(dark, [0.16, 0.229, center + s * 0.133], [0.431, 0.038, 0.039], 0.006)
    block(dark, [0.314, 0.33, center + s * 0.227], [0.16, 0.06, 0.02], 0.011)
    disk(dark, [0.365, 0.35, center + s * 0.231], 0.048, 0.018)
    ring(seal, [0.365, 0.35, center + s * 0.241], 0.032, 0.003, 20)
    block(dark, [0.425, 0.776, center + s * 0.213], [0.041, 0.024, 0.018], 0.006)
  }
  for (let i = 2; i <= 12; i++) {
    sweep(g, 'Pleat seam', dark, 0.0014, (u) => point(i * pitch, (2 * u - 1) * skirt), 14)
  }
  block(seal, [0.154, 0.256, center], [0.356, 0.06, 0.394], 0.022)
}

// Local +Z faces the driver. The wheel column slopes upwards from the fascia.
function steering(g: T.Group, f: Trim) {
  const { dark, vinyl, seal, metal, chrome, marks } = f
  const wheel = new T.Group()
  g.add(wheel)
  wheel.position.set(-0.081, 0.663, -0.359)
  wheel.rotation.set(0, PI / 2, 0.288, 'ZXY')
  const { disk, line, ring, block } = tools(wheel)
  disk(seal, [0, 0, -0.127], 0.045, 0.246, 28)
  for (let j = 0; j < 7; j++) disk(dark, [0, 0, -0.085 + j * 0.009], 0.048, 0.005)
  disk(dark, [0, 0, -0.016], 0.046, 0.042, 32)
  add(wheel, 'Leather rim', new T.TorusGeometry(0.169, 0.016, 12, 72), vinyl, 0, 0, 0.022)
  ring(dark, [0, 0, 0.026], 0.154, 0.0013, 72)
  for (const a of [0.08, PI - 0.08, -PI / 2]) {
    const spoke = new T.Group()
    wheel.add(spoke)
    spoke.rotation.z = a
    const { block: strip } = tools(spoke)
    strip(metal, [0.102, 0, 0.01], [0.136, 0.034, 0.007], 0.003).rotation.y = -0.173
    strip(dark, [0.099, 0, 0.011], [0.129, 0.03, 0.009], 0.003).rotation.y = -0.173
    strip(vinyl, [0.15, 0, 0.021], [0.039, 0.049, 0.025], 0.011)
    strip(seal, [0.094, 0, 0.017], [0.062, 0.009, 0.003], 0.001).rotation.y = -0.173
  }
  disk(metal, [0, 0, 0.005], 0.049, 0.015, 40)
  disk(dark, [0, 0, 0.013], 0.046, 0.011, 40)
  disk(vinyl, [0, 0, 0.022], 0.035, 0.016, 40)
  ring(metal, [0, 0, 0.03], 0.031, 0.002, 40)
  face(wheel, marks, 7, 0.03, [0, 0, 0.0304])
  for (let j = 0; j < 6; j++) {
    const a = ((j + 0.5) * PI) / 3
    disk(chrome, [0.041 * Math.cos(a), 0.041 * Math.sin(a), 0.019], 0.00265, 0.003, 8)
  }
  for (const s of [-1, 1]) {
    line(
      dark,
      0.005,
      [
        [0.035 * s, 0.012, -0.081],
        [0.142 * s, 0.038, -0.061],
      ],
      1,
    )
    block(vinyl, [0.143 * s, 0.038, -0.06], [0.044, 0.018, 0.021], 0.007, s * 0.18)
  }
}
function instruments(g: T.Group, f: Trim) {
  const cluster = new T.Group()
  g.add(cluster)
  cluster.position.set(-0.258, 0.733, -0.359)
  cluster.rotation.set(0, PI / 2, 0.155, 'ZXY')
  const { vinyl, dark, seal, amber, red, marks } = f
  const { block, ring, disk } = tools(cluster)
  const arch = (u: number) => {
    const a = u * 2 - 1
    return V(0.213 * a, 0.099 - 0.019 * a ** 2 - 0.049 * a ** 10, 0)
  }
  patch(cluster, 'Instrument brow', vinyl, 48, 12, (u, v) => {
    const p = arch(u)
    p.y -= 0.102 * v ** 1.6
    p.z = 0.051 - 0.2 * v
    return p
  })
  patch(cluster, 'Face', seal, 48, 1, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.068, p.y - 0.007, v)
    return p
  })
  patch(cluster, 'Lining', dark, 48, 1, (u, v) => {
    const p = arch(u)
    return V(p.x, p.y - 0.011, 0.051 * v)
  })
  sweep(cluster, 'Bezel', vinyl, 0.007, (u) => arch(u).add(V(0, -0.005, 0.051)), 48)
  for (const s of [-1, 1]) {
    block(vinyl, [s * 0.205, -0.018, 0.014], [0.032, 0.108, 0.08], 0.014)
    block(dark, [s * 0.202, -0.03, 0.053], [0.027, 0.08, 0.014], 0.005)
    for (let i = -1; i <= 1; i++) {
      block(vinyl, [s * 0.202, -0.028 + i * 0.024, 0.062], [0.022, 0.019, 0.012], 0.003)
      block(
        i === 1 && s < 0 ? red : amber,
        [s * 0.202, -0.028 + i * 0.024, 0.069],
        [0.008, 0.003, 0.001],
      )
    }
    patch(cluster, 'Instrument wall', vinyl, 12, 1, (u, v) =>
      V(0.213 * s, mix(-0.082, 0.031 - 0.102 * u ** 1.6, v), 0.051 - 0.2 * u),
    )
  }
  block(dark, [0, -0.069, 0.016], [0.411, 0.018, 0.069], 0.006)
  const gauges = [
    [0, 0.011, 0.057],
    [0.118, 0.01, 0.051],
    [-0.154, 0.04, 0.027],
    [-0.09, 0.04, 0.027],
    [-0.154, -0.024, 0.027],
    [-0.09, -0.024, 0.027],
  ]
  for (const [i, [x, y, r]] of gauges.entries()) {
    disk(dark, [x, y, 0.004], r + 0.003, 0.01, 36)
    ring(vinyl, [x, y, 0.009], r + 0.0005, 0.0024, 36)
    face(cluster, marks, i, r, [x, y, 0.0094])
  }
  for (let i = 0; i < 5; i++)
    block(i === 1 ? red : dark, [0.066 + i * 0.022, -0.052, 0.008], [0.017, 0.011, 0.007], 0.002)
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal } = f
  const { block } = tools(g)
  block(vinyl, [-0.418, 0.679, 0], [0.307, 0.193, 1.356], 0.034)
  block(vinyl, [-0.438, 0.766, 0], [0.298, 0.046, 1.333], 0.018)
  block(dark, [-0.377, 0.581, 0], [0.178, 0.116, 1.307], 0.029)
  for (const s of [-1, 1]) {
    block(seal, [-0.497, 0.79, 0.322 * s], [0.039, 0.003, 0.33])
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.494 + i * 0.011, 0.792, 0.322 * s], [0.005, 0.002, 0.319])
  }
  // Recessed glovebox and slotted vents.
  block(seal, [-0.263, 0.648, 0.335], [0.014, 0.161, 0.382], 0.007)
  block(vinyl, [-0.256, 0.648, 0.335], [0.019, 0.15, 0.368], 0.009)
  block(dark, [-0.243, 0.68, 0.34], [0.014, 0.037, 0.104], 0.005)
  block(vinyl, [-0.237, 0.68, 0.34], [0.014, 0.032, 0.066], 0.003)
  block(metal, [-0.229, 0.68, 0.36], [0.004, 0.012, 0.012], 0.002)
  for (const s of [-1, 1]) {
    const z = 0.619 * s
    block(vinyl, [-0.301, 0.677, z], [0.113, 0.177, 0.122], 0.019)
    block(metal, [-0.243, 0.68, z], [0.012, 0.109, 0.091], 0.006)
    block(seal, [-0.237, 0.68, z], [0.01, 0.102, 0.084], 0.005)
    for (let i = -3; i <= 3; i++)
      block(vinyl, [-0.229, 0.68 + i * 0.013, z], [0.014, 0.007, 0.077], 0.002)
    block(dark, [-0.22, 0.68, z], [0.005, 0.093, 0.007])
    block(metal, [-0.216, 0.676, z], [0.005, 0.006, 0.025])
  }
  block(dark, [-0.439, 0.793, 0.004], [0.081, 0.035, 0.229], 0.009)
  block(seal, [-0.395, 0.794, 0.004], [0.008, 0.025, 0.195], 0.003)
  // Recessed seven-segment clock.
  for (const [i, segments] of ['bc', 'abdeg', 'abcdg', 'abfgc'].entries()) {
    const z = 0.04 - 0.025 * i - (i > 1 ? 0.006 : 0)
    for (const [j, key] of ['a', 'g', 'd'].entries())
      if (segments.includes(key)) block(f.amber, [-0.39, 0.802 - j * 0.008, z], [0.002, 0.0015, 0.011])
    for (const [j, key] of ['f', 'b', 'e', 'c'].entries())
      if (segments.includes(key))
        block(
          f.amber,
          [-0.39, 0.798 - Math.floor(j / 2) * 0.008, z + (j % 2 ? -0.006 : 0.006)],
          [0.002, 0.006, 0.0015],
        )
  }
  for (const y of [0.798, 0.79]) block(f.amber, [-0.39, y, 0], [0.002, 0.002, 0.002])
  instruments(g, f)
}

function stack(g: T.Group, f: Trim) {
  const fascia = new T.Group()
  g.add(fascia)
  fascia.position.set(-0.241, 0.596, 0.001)
  fascia.rotation.set(0, PI / 2, 0.176, 'ZXY')
  const { block, disk, ring } = tools(fascia)
  const { dark, seal, vinyl, red, amber, metal } = f
  block(vinyl, [0, 0, -0.05], [0.258, 0.374, 0.141], 0.021)
  block(dark, [0, -0.001, 0.021], [0.23, 0.353, 0.016], 0.007)
  for (const s of [-1, 1]) {
    block(seal, [0.055 * s, 0.13, 0.031], [0.104, 0.066, 0.008], 0.004)
    for (let i = -2; i <= 2; i++) block(vinyl, [0.055 * s, 0.13 + 0.012 * i, 0.036], [0.1, 0.005, 0.01])
    for (let j = -2; j <= 2; j++) block(dark, [0.055 * s + 0.018 * j, 0.13, 0.042], [0.004, 0.06, 0.004])
    block(metal, [0.055 * s, 0.128, 0.047], [0.021, 0.007, 0.006])
  }
  block(seal, [0, 0.054, 0.029], [0.215, 0.071, 0.01], 0.004)
  for (let j = 0; j < 3; j++) {
    const y = 0.076 - j * 0.021
    block(vinyl, [-0.022, y, 0.035], [0.139, 0.009, 0.003])
    block(amber, [-0.022, y, 0.037], [0.122, 0.0016, 0.002])
    block(j === 2 ? red : vinyl, [-0.067 + j * 0.045, y, 0.044], [0.018, 0.012, 0.013], 0.002)
  }
  disk(vinyl, [0.077, 0.055, 0.04], 0.023, 0.024)
  ring(dark, [0.077, 0.055, 0.053], 0.022, 0.002)
  block(amber, [0.077, 0.07, 0.055], [0.003, 0.009, 0.002])
  // DIN cassette radio with channel markers, graphic equalizer and mechanical keys.
  block(vinyl, [0, -0.066, 0.032], [0.202, 0.147, 0.016], 0.006)
  block(seal, [0, -0.064, 0.04], [0.193, 0.133, 0.009], 0.004)
  block(dark, [0, -0.026, 0.047], [0.133, 0.031, 0.007])
  for (let i = 0; i < 9; i++) {
    const h = 0.004 + 0.015 * Math.abs(Math.sin(i * 2.178))
    block(amber, [-0.048 + i * 0.012, -0.037 + h / 2, 0.052], [0.006, h, 0.002])
  }
  for (const s of [-1, 1]) {
    disk(vinyl, [0.08 * s, -0.026, 0.05], 0.013, 0.018, 24)
    ring(metal, [0.08 * s, -0.026, 0.059], 0.011, 0.001, 24)
  }
  for (let j = -4; j <= 4; j++) {
    block(vinyl, [j * 0.019, -0.055, 0.05], [0.016, 0.014, 0.014], 0.002)
    block(amber, [j * 0.019, -0.054, 0.058], [0.004, 0.002, 0.002])
  }
  block(dark, [0, -0.097, 0.046], [0.156, 0.046, 0.005], 0.002)
  block(seal, [0, -0.091, 0.05], [0.128, 0.014, 0.005], 0.002)
  block(metal, [0, -0.102, 0.052], [0.131, 0.002, 0.002])
  block(vinyl, [0, -0.156, 0.041], [0.192, 0.028, 0.018], 0.005)
}

// Broad transmission tunnel with the parking brake on the passenger side.
function consoleTrim(g: T.Group, f: Trim) {
  const { dark, vinyl, seal, chrome, metal, marks } = f
  const { line, block } = tools(g)
  block(dark, [0.113, 0.303, 0], [1.134, 0.143, 0.224], 0.031)
  block(vinyl, [0.098, 0.382, 0], [0.826, 0.086, 0.211], 0.022)
  block(dark, [0.032, 0.416, 0], [0.495, 0.033, 0.184], 0.011)
  block(vinyl, [0.341, 0.441, 0], [0.263, 0.073, 0.2], 0.019)
  block(seal, [0.342, 0.467, 0], [0.258, 0.027, 0.193], 0.009)
  block(vinyl, [0.342, 0.49, 0], [0.264, 0.043, 0.198], 0.016)
  for (const s of [-1, 1]) {
    line(
      dark,
      0.0021,
      [
        [0.223, 0.506, s * 0.081],
        [0.46, 0.506, s * 0.081],
      ],
      1,
    )
    block(seal, [0.087, 0.433, s * 0.042], [0.093, 0.008, 0.065], 0.003)
    for (let i = 0; i < 2; i++) {
      block(vinyl, [0.067 + i * 0.04, 0.441, s * 0.042], [0.031, 0.017, 0.052], 0.003)
      block(metal, [0.074 + i * 0.04, 0.45, s * 0.042], [0.002, 0.002, 0.016])
    }
  }
  block(seal, [0.169, 0.438, 0], [0.046, 0.011, 0.148], 0.004)
  block(vinyl, [0.169, 0.445, 0], [0.04, 0.006, 0.142], 0.003)
  block(chrome, [0.181, 0.449, 0], [0.004, 0.003, 0.081])
  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.085, 0.435, -0.015)
  lever.rotation.x = -PI / 2
  const { disk, ring } = tools(lever)
  block(vinyl, [-0.084, 0.432, -0.015], [0.185, 0.019, 0.15], 0.008)
  block(seal, [-0.084, 0.442, -0.015], [0.166, 0.01, 0.132], 0.004)
  patch(lever, 'Gaiter', dark, 40, 27, (u, v) => {
    const a = 2 * PI * u
    const r = 0.062 - 0.047 * Math.sqrt(v) + 0.004 * Math.sin(v * 21 + Math.cos(a * 3))
    const square = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.42, 1, v)
    return V(
      r * mix(1.26, 1, v) * square(Math.cos(a)) + 0.012 * v,
      r * square(Math.sin(a)),
      0.012 + 0.128 * v,
    )
  })
  disk(seal, [0.012, 0, 0.145], 0.016, 0.025)
  ring(metal, [0.012, 0, 0.151], 0.017, 0.0016)
  oval(lever, 'Gear knob', vinyl, V(0.012, 0, 0.178), 0.027, 0.027, 0.039, 28)
  disk(dark, [0.012, 0, 0.212], 0.017, 0.009)
  face(lever, marks, 6, 0.016, [0.012, 0, 0.217])
  block(seal, [0.092, 0.395, 0.114], [0.149, 0.05, 0.035], 0.008)
  line(dark, 0.014, [
    [0.142, 0.399, 0.116],
    [0.055, 0.486, 0.125],
    [-0.016, 0.518, 0.13],
  ])
  line(
    vinyl,
    0.017,
    [
      [-0.015, 0.518, 0.13],
      [-0.121, 0.555, 0.13],
    ],
    1,
  )
  line(
    chrome,
    0.009,
    [
      [-0.121, 0.555, 0.13],
      [-0.137, 0.56, 0.13],
    ],
    1,
  )
}
function rearSeats(g: T.Group, f: Trim) {
  const { cloth, carpet, pattern, dark, seal } = f
  const { block } = tools(g)
  block(carpet, [0.81, 0.326, 0], [0.36, 0.169, 1.062], 0.024)
  block(carpet, [0.945, 0.568, 0], [0.09, 0.419, 1.055], 0.012)
  block(dark, [0.781, 0.428, 0], [0.262, 0.079, 0.154], 0.02)
  for (const s of [-1, 1]) {
    const z = 0.283 * s
    block(cloth, [0.754, 0.424, z], [0.288, 0.069, 0.394], 0.034, -0.1)
    block(cloth, [0.91, 0.602, z], [0.104, 0.344, 0.413], 0.041, -0.155)
    const cushion = (u: number, v: number) =>
      V(0.634 + 0.217 * v, 0.473 - 0.021 * v + 0.006 * Math.sin(PI * 4 * v) ** 2, z + (u - 0.5) * 0.274)
    const back = (u: number, v: number) =>
      V(0.828 + 0.045 * v - 0.006 * Math.sin(PI * 4 * v) ** 2, 0.443 + 0.284 * v, z + (u - 0.5) * 0.274)
    patch(g, 'Rear cushion', pattern, 4, 38, cushion)
    patch(g, 'Rear backrest', pattern, 4, 38, back)
    for (const edge of [0, 1]) {
      patch(g, 'Cushion hem', cloth, 38, 1, (u, v) => cushion(edge, u).add(V(0, -v * 0.02, 0)))
      patch(g, 'Backrest hem', cloth, 38, 1, (u, v) => back(edge, u).add(V(v * 0.022, 0, 0)))
      patch(g, 'Seat fold', cloth, 5, 1, (u, v) => cushion(u, edge).add(V(0, -v * 0.03, 0)))
      patch(g, 'Seat fold', cloth, 5, 1, (u, v) => back(u, edge).add(V(v * 0.028, 0, 0)))
      sweep(g, 'Seat seam', dark, 0.002, (t) => cushion(edge, t), 28)
      sweep(g, 'Seat seam', dark, 0.002, (t) => back(edge, t), 20)
    }
    block(seal, [0.736, 0.465, z - s * 0.157], [0.038, 0.051, 0.041], 0.006)
    block(cloth, [0.855, 0.566, s * 0.503], [0.239, 0.415, 0.063], 0.025)
    block(dark, [0.805, 0.552, s * 0.583], [0.132, 0.531, 0.118], 0.016)
    block(dark, [0.888, 0.81, s * 0.61], [0.205, 0.045, 0.177], 0.022)
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { seal, dark, chrome, red, carpet, metal } = trim
  const { block, line } = tools(body)
  block(carpet, [0.032, 0.241, 0], [1.192, 0.023, 1.345])
  block(carpet, [-0.549, 0.52, 0], [0.03, 0.533, 1.335], 0.012)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [0.024, 0.26, z(0.636)], [1.133, 0.018, 0.053], 0.006)
    block(seal, [-0.303, 0.256, z(0.356)], [0.435, 0.009, 0.432], 0.004)
    block(carpet, [-0.305, 0.261, z(0.356)], [0.424, 0.005, 0.411], 0.002)
    const bucket = new T.Group()
    body.add(bucket)
    bucket.position.y = 0.025
    seat(bucket, trim, z(0.358))
    patch(body, 'Seat belt', seal, 2, 16, (u, v) =>
      V(
        0.723 - 0.215 * v * v,
        0.818 - 0.534 * v,
        z(0.619 + 0.045 * (u - 0.5) + 0.018 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.755, 0.825, z(0.624)], [0.074, 0.044, 0.09], 0.009)
    block(metal, [0.717, 0.816, z(0.624)], [0.012, 0.013, 0.064], 0.004)
    block(dark, [0.509, 0.286, z(0.612)], [0.055, 0.072, 0.064], 0.006)
    block(chrome, [0.215, 0.381, z(0.119)], [0.027, 0.113, 0.014], 0.003, -0.26)
    block(dark, [0.227, 0.425, z(0.119)], [0.041, 0.063, 0.024], 0.005, -0.26)
    block(red, [0.236, 0.456, z(0.119)], [0.029, 0.012, 0.016], 0.003, -0.26)
  }
  for (const i of [-1, 0, 1]) {
    const z = -0.355 + i * 0.09,
      accelerator = i === -1
    const length = accelerator ? 0.112 : 0.067,
      width = accelerator ? 0.04 : 0.058
    line(metal, 0.008, [
      [-0.478, 0.343, z],
      [-0.511, 0.411, z],
      [-0.479, 0.507, z],
    ])
    block(dark, [-0.473, 0.343, z], [0.019, length, width], 0.006, 0.28)
    for (let k = -2; k <= 2; k++)
      block(seal, [-0.462, 0.343, z + 0.007 * k], [0.005, length - 0.008, 0.005], 0.001, 0.28)
  }
  rearSeats(body, trim)
  dashboard(body, trim)
  steering(body, trim)
  stack(body, trim)
  consoleTrim(body, trim)
}
export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { dark, seal, chrome } = f
  const vinyl = mat(0x30333a, 0.067, 0.502)
  vinyl.name = 'Door upholstery'
  const cloth = mat(0x45454a, 0.018, 0.871)
  cloth.name = 'Door insert'
  const { block, line, disk, ring } = tools(parent)
  const z = (a: number) => s * a
  const panel = (u: number, v: number, d = 0.683) => {
    const x = mix(-0.531, 0.591 + 0.157 * (1 - (1 - v) ** 1.6), u)
    return V(x, mix(0.255, 0.808 + 0.026 * u, v), z(d))
  }
  patch(parent, 'Door card', vinyl, 28, 21, panel, s > 0)
  patch(parent, 'Backing', seal, 18, 16, (u, v) => panel(u, v, 0.717), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Side binding', vinyl, 24, 2, (u, v) => panel(edge, u, 0.683 + 0.034 * v))
    patch(parent, 'Top binding', vinyl, 24, 2, (u, v) => panel(u, edge, 0.683 + 0.034 * v))
  }
  block(dark, [0.102, 0.786, z(0.687)], [1.24, 0.066, 0.039], 0.017, 0.021)
  block(seal, [0.102, 0.815, z(0.692)], [1.244, 0.014, 0.022], 0.006, 0.021)
  block(cloth, [0.089, 0.601, z(0.682)], [1.161, 0.264, 0.012], 0.006)
  line(
    seal,
    0.0028,
    [
      [-0.468, 0.712, z(0.673)],
      [0.652, 0.727, z(0.673)],
    ],
    1,
  )
  // Speaker, moulded storage bin and powered window switches.
  block(dark, [0.071, 0.362, z(0.654)], [0.879, 0.139, 0.066], 0.018)
  block(vinyl, [0.078, 0.366, z(0.627)], [0.867, 0.151, 0.033], 0.015)
  block(seal, [0.081, 0.438, z(0.66)], [0.826, 0.011, 0.039], 0.004)
  block(dark, [0.101, 0.506, z(0.646)], [0.63, 0.09, 0.091], 0.018)
  block(vinyl, [0.103, 0.548, z(0.646)], [0.626, 0.057, 0.095], 0.021)
  block(seal, [-0.073, 0.574, z(0.641)], [0.161, 0.012, 0.062], 0.005)
  for (const x of [-0.119, -0.066, -0.02]) {
    block(dark, [x, 0.584, z(0.641)], [0.037, 0.015, 0.04], 0.004)
    block(chrome, [x, 0.593, z(0.641)], [0.013, 0.002, 0.002])
  }
  line(vinyl, 0.025, [
    [-0.195, 0.521, z(0.64)],
    [-0.265, 0.562, z(0.635)],
    [-0.335, 0.661, z(0.646)],
    [-0.346, 0.679, z(0.689)],
  ])
  block(dark, [-0.094, 0.665, z(0.669)], [0.184, 0.069, 0.022], 0.01)
  block(seal, [-0.094, 0.665, z(0.654)], [0.161, 0.055, 0.014], 0.006)
  block(vinyl, [-0.109, 0.665, z(0.647)], [0.118, 0.032, 0.017], 0.007)
  block(chrome, [-0.105, 0.678, z(0.637)], [0.109, 0.003, 0.004], 0.001)
  const x = -0.405,
    y = 0.414
  disk(dark, [x, y, z(0.654)], 0.098, 0.059, 40)
  disk(seal, [x, y, z(0.623)], 0.088, 0.007, 40)
  ring(vinyl, [x, y, z(0.621)], 0.091, 0.005, 40)
  for (let i = -10; i <= 10; i++) {
    const h = i * 0.008
    block(dark, [x, y + h, z(0.619)], [2 * Math.sqrt(0.086 ** 2 - h * h), 0.003, 0.003])
  }
}
