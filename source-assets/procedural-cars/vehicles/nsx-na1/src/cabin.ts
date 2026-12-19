import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
  bell,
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

// One canvas for the six instrument faces, the five-speed pattern and the audio fascia.
function dialSheet() {
  const m = mat(0xffffff, 0.06, 0.49)
  m.name = 'Gauge markings'
  m.map = tex(2048, 256, (c) => {
    const white = '#f4eee2',
      red = '#ff321c'
    c.fillStyle = '#27262c'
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
      if (i < 6) {
        const main = i < 2
        const divisions = main ? 9 : 4,
          arc = main ? 4.787 : 3.36
        for (let j = 0; j <= divisions * 5; j++) {
          const a = arc * (j / (divisions * 5) - 0.5)
          const color = (i === 0 && j >= 40) || (i === 2 && j > 17) ? red : white
          if (main || j % 5 === 0) bar(a, j % 5 === 0 ? 94 : 105, 114, j % 5 === 0 ? 5 : 2.7, color)
          if (j % 5 === 0) {
            const tick = main
              ? String(i === 0 ? j / 5 : j * 4)
              : [
                  ['C', 'H'],
                  ['E', 'F'],
                  ['0', '8'],
                  ['8', '16'],
                ][i - 2][j === 0 ? 0 : 1]
            if (main || j === 0 || j === 20)
              label(tick, 72 * Math.sin(a), -72 * Math.cos(a), main ? 18 : 27, color)
          }
        }
        label(
          ['x1000r/min', 'km/h', 'TEMP', 'FUEL', 'OIL', 'VOLT'][i],
          0,
          main ? 51 : 49,
          main ? 12 : 22,
        )
        if (i === 0) for (let j = 120; j <= 138; j++) bar((j * PI) / 180, 96, 114, 2, red)
        bar([-1.944, -2.39, -0.11, 0.512, -0.66, 0.297][i], -20, 105, main ? 5 : 9, red)
        c.fillStyle = '#101115'
        c.beginPath()
        c.arc(0, 0, main ? 9 : 14, 0, PI * 2)
        c.fill()
      } else if (i === 6) {
        label('1   3   5', 0, -63, 46, white)
        label('2   4   R', 0, 63, 46, white)
        c.fillStyle = white
        for (const x of [-60, 0, 60]) c.fillRect(x - 3, -32, 6, 64)
        c.fillRect(-60, -3, 120, 6)
      } else {
        c.fillStyle = '#13151a'
        c.fillRect(-128, -128, 256, 256)
        c.save()
        c.scale(0.5, 1)
        c.transform(1, 0, -0.24, 1, 0, 0)
        label('BOSE', 0, -79, 51)
        c.restore()
        c.fillStyle = '#391516'
        c.fillRect(-101, -34, 202, 83)
        c.save()
        c.scale(0.59, 1)
        label('FM   81.3   ST', 0, 10, 44, '#ff7245')
        label('1     2     3     4     5     6', 0, 86, 26, white)
        c.restore()
      }
      c.restore()
    }
  })
  return m
}

function decal(g: T.Group, m: T.Material, index: number, geo: T.BufferGeometry, center: XYZ) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index) / 8)
  return add(g, 'Markings', geo, m, ...center)
}

function finish(f: Finish) {
  const leather = mat(0x3d4046, 0.056, 0.443)
  leather.name = 'Graphite leather'
  const insert = mat(0x4d4e51, 0.039, 0.52)
  insert.name = 'Leather cushions'
  const vinyl = mat(0x292b31, 0.064, 0.458)
  vinyl.name = 'Dash vinyl'
  const thread = mat(0x636266, 0.012, 0.697)
  thread.name = 'Stitching'
  const carpet = mat(0x222328, 0.021, 0.923)
  carpet.name = 'Carpet'
  const metal = mat(0xb5b6bc, 0.703, 0.36)
  metal.name = 'Satin trim'
  const red = mat(0xbf2618, 0.107, 0.322)
  red.name = 'Buckle release'
  return { ...f, leather, insert, vinyl, thread, carpet, metal, red, marks: dialSheet() }
}
type Trim = ReturnType<typeof finish>

// Distance from the front lip, X, Y, half width and lateral bolster depth.
const SEAT = [
  [0, -0.293, 0.218, 0.18, 0],
  [0.039, -0.322, 0.248, 0.202, 0.002],
  [0.082, -0.315, 0.29, 0.214, 0.009],
  [0.12, -0.283, 0.31, 0.222, 0.014],
  [0.223, -0.18, 0.297, 0.222, 0.036],
  [0.334, -0.069, 0.27, 0.222, 0.057],
  [0.432, 0.027, 0.26, 0.222, 0.066],
  [0.499, 0.09, 0.277, 0.218, 0.064],
  [0.543, 0.118, 0.311, 0.217, 0.067],
  [0.623, 0.14, 0.387, 0.211, 0.084],
  [0.749, 0.154, 0.512, 0.212, 0.104],
  [0.848, 0.179, 0.606, 0.215, 0.098],
  [0.941, 0.209, 0.696, 0.216, 0.078],
  [0.997, 0.218, 0.751, 0.209, 0.064],
  [1.038, 0.225, 0.79, 0.188, 0.037],
  [1.056, 0.233, 0.799, 0.153, 0.014],
  [1.069, 0.245, 0.811, 0.126, 0.003],
]
function seat(g: T.Group, f: Trim, center: number) {
  const { dark, leather, insert, thread, seal, metal } = f
  const { block, disk } = tools(g)
  const end = 1.069
  const seams = [0.254, 0.414, 0.516, 0.654, 0.743]
  const point = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.003) - spline(SEAT, t - 0.003),
      dy = spline(SEAT, t + 0.003, 2) - spline(SEAT, t - 0.003, 2)
    const d = Math.hypot(dx, dy),
      a = Math.abs(k)
    const bolster = spline(SEAT, t, 4) * (smooth(0.585, 0.872, a) - 0.402 * smooth(0.88, 1, a))
    const span = smooth(0.012, 0.087, t) * (1 - smooth(0.984, end, t))
    const seam = seams.reduce((v, r) => v + bell(t, r, 0.011), 0)
    const wrinkling = 0.0015 * Math.cos(56 * k + Math.sin(35 * t)) * bell(a, 0.51, 0.142)
    const cushion =
      (0.017 - 0.016 * seam + 0.01 * bell(t, 0.707, 0.027) + wrinkling) *
      span *
      (1 - smooth(0.541, 0.63, a))
    const depth = back ? -0.073 + 0.013 * a : bolster + cushion
    const cap = smooth(0.932, end, t)
    const height = y + mix(dx / d, 0, cap) * depth
    return V(x - mix(dy / d, 1, cap) * depth, Math.max(0.219, height), center + k * w)
  }
  const rim = 0.62
  patch(g, 'Leather insert', insert, 16, 124, (u, v) => point(v * end, (2 * u - 1) * rim))
  patch(g, 'Back shell', leather, 5, 124, (u, v) => point(v * end, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    const t = s < 0 ? 0 : end
    patch(g, 'Side support', leather, 7, 124, (u, v) => point(v * end, s * mix(rim, 1, u)), s < 0)
    patch(g, 'Binding', leather, 4, 124, (u, v) =>
      point(v * end, s)
        .lerp(point(v * end, s, true), u)
        .add(V(0, 0, s * 0.009 * Math.sin(PI * u))),
    )
    patch(g, 'End', leather, 21, 4, (u, v) => point(t, 2 * u - 1).lerp(point(t, 2 * u - 1, true), v))
    sweep(g, 'Piping', dark, 0.002, (u) => point(u * end, s * rim), 84)
    sweep(g, 'Stitching', thread, 0.0012, (u) => point(u * end, s * 0.965), 84)
    sweep(g, 'Outer welt', leather, 0.0033, (u) => point(u * end, s * 0.996), 75)
    block(dark, [-0.068, 0.224, center + 0.123 * s], [0.45, 0.042, 0.04], 0.004)
    disk(dark, [0.126, 0.323, center + s * 0.218], 0.042, 0.023)
  }
  for (const t of seams) sweep(g, 'Seam', dark, 0.0019, (u) => point(t, (2 * u - 1) * rim), 18)
  // Separate leather head restraint with a softly rolled crown.
  for (const s of [-1, 1]) block(seal, [0.241, 0.818, center + s * 0.079], [0.022, 0.068, 0.017], 0.004)
  const pad = add(
    g,
    'Headrest',
    new RoundedBoxGeometry(0.12, 0.216, 0.29, 4, 0.052),
    leather,
    0.253,
    0.914,
    center,
  )
  pad.rotation.z = -0.137
  for (const s of [-1, 1]) {
    const path = (t: number) => {
      const a = PI * 2 * t
      const dx = Math.cos(a),
        dy = Math.sin(a)
      // Offset the headrest seam by the circular fillet radius at the stitching line.
      let lo = 0,
        hi = 0.14
      for (let i = 0; i < 14; i++) {
        const m = (lo + hi) / 2
        if (
          Math.hypot(
            Math.max(0, Math.abs(dx * m) - 0.008),
            Math.max(0, Math.abs(dy * m) - 0.056),
            0.01,
          ) > 0.052
        )
          hi = m
        else lo = m
      }
      return V(dx * lo, dy * lo, 0.103 * s)
        .applyAxisAngle(V(0, 0, 1), -0.137)
        .add(pad.position)
    }
    sweep(g, 'Headrest piping', dark, 0.00185, path, 74)
  }
  const sign = Math.sign(center)
  block(seal, [-0.153, 0.256, center + 0.221 * sign], [0.169, 0.052, 0.013], 0.009)
  for (const x of [-0.191, -0.117]) {
    block(leather, [x, 0.257, center + 0.229 * sign], [0.053, 0.028, 0.009], 0.004)
    block(metal, [x, 0.257, center + 0.236 * sign], [0.029, 0.009, 0.005], 0.002)
  }
  block(dark, [-0.088, 0.232, center], [0.393, 0.047, 0.371], 0.019)
}

// Wheel coordinates use +Z towards the driver's chest.
function steering(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal, thread } = f
  const wheel = new T.Group()
  g.add(wheel)
  wheel.position.set(-0.43, 0.652, -0.357)
  wheel.rotation.set(0, PI / 2, 0.244, 'ZXY')
  const { disk, ring, line, block } = tools(wheel)
  disk(seal, [0, 0, -0.121], 0.048, 0.246, 32)
  for (let i = 0; i < 8; i++) disk(vinyl, [0, 0, -0.105 + 0.011 * i], 0.052, 0.006)
  add(wheel, 'Leather rim', new T.TorusGeometry(0.173, 0.016, 12, 80), vinyl, 0, 0, 0.02)
  ring(thread, [0, 0, 0.024], 0.1575, 0.00097, 72)
  for (const s of [-1, 1]) {
    block(vinyl, [0.123 * s, 0.004, 0.013], [0.101, 0.048, 0.035], 0.013, -s * 0.095)
    block(vinyl, [0.108 * s, 0.012, 0.016], [0.043, 0.064, 0.033], 0.011, -s * 0.154)
    block(dark, [0.111 * s, 0.009, 0.034], [0.024, 0.032, 0.008], 0.004, -s * 0.142)
    block(thread, [0.112 * s, 0.009, 0.039], [0.009, 0.003, 0.002])
    line(
      dark,
      0.005,
      [
        [0.039 * s, 0.019, -0.095],
        [0.133 * s, 0.045, -0.068],
      ],
      1,
    )
    block(seal, [0.144 * s, 0.045, -0.067], [0.043, 0.019, 0.021], 0.008, 0.171 * s)
    for (const d of [-1, 1]) block(thread, [0.143 * s + d * 0.006, 0.045, -0.056], [0.002, 0.008, 0.002])
  }
  block(vinyl, [0, -0.132, 0.011], [0.068, 0.078, 0.034], 0.013)
  // Sculpted central pad slopes inwards towards the lower spoke.
  const rim = new T.Shape()
  rim.moveTo(-0.093, 0.045)
  rim.quadraticCurveTo(-0.091, 0.066, 0, 0.066)
  rim.quadraticCurveTo(0.091, 0.066, 0.093, 0.045)
  rim.lineTo(0.093, -0.017)
  rim.lineTo(0.051, -0.096)
  rim.quadraticCurveTo(0.045, -0.104, 0.031, -0.104)
  rim.lineTo(-0.031, -0.104)
  rim.quadraticCurveTo(-0.045, -0.104, -0.051, -0.096)
  rim.lineTo(-0.093, -0.017)
  rim.closePath()
  add(
    wheel,
    'Horn pad',
    new T.ExtrudeGeometry(rim, {
      depth: 0.029,
      bevelSize: 0.007,
      bevelThickness: 0.012,
      bevelSegments: 3,
      curveSegments: 12,
    }),
    vinyl,
    0,
    0,
    0.004,
  )
  // Raised H with the tapered shoulders of the original horn badge.
  const bevel = (t: number) => {
    const a = t * 2 * PI
    const p = (x: number) => Math.sign(x) * Math.abs(x) ** 0.409
    return V(0.027 * p(Math.cos(a)), 0.014 + 0.024 * p(Math.sin(a)), 0.0455)
  }
  sweep(wheel, 'Badge rim', metal, 0.00155, bevel, 48)
  for (const side of [-1, 1]) {
    line(metal, 0.0026, [
      [side * 0.017, 0.032, 0.046],
      [side * 0.014, 0.017, 0.046],
      [side * 0.014, -0.004, 0.046],
    ])
    line(metal, 0.0024, [
      [side * 0.015, 0.025, 0.046],
      [side * 0.01, 0.015, 0.046],
      [side * 0.005, 0.014, 0.046],
    ])
  }
  block(metal, [0, 0.014, 0.046], [0.025, 0.005, 0.003], 0.001)
  block(dark, [0, -0.079, 0.046], [0.036, 0.015, 0.004], 0.002)
}

function instruments(g: T.Group, f: Trim) {
  const pod = new T.Group()
  g.add(pod)
  pod.position.set(-0.622, 0.675, -0.357)
  pod.rotation.set(0, PI / 2, 0.146, 'ZXY')
  const { disk, ring, block } = tools(pod)
  const { vinyl, dark, seal, marks, metal, red } = f
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.218 * a, 0.104 - 0.021 * a ** 2 - 0.08 * a ** 8, 0)
  }
  patch(pod, 'Binnacle', vinyl, 56, 16, (u, v) => {
    const p = arch(u)
    p.z = 0.052 - 0.261 * v
    p.y -= 0.107 * v ** 1.76
    return p
  })
  patch(pod, 'Instruments', dark, 56, 1, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.073, p.y - 0.009, v)
    return p
  })
  patch(pod, 'Hood lining', seal, 56, 1, (u, v) => {
    const p = arch(u)
    return V(p.x, p.y - 0.012, 0.052 * v)
  })
  sweep(pod, 'Hood welt', vinyl, 0.008, (u) => arch(u).add(V(0, -0.005, 0.052)), 56)
  for (const s of [-1, 1]) {
    patch(pod, 'Hood cheek', vinyl, 16, 1, (u, v) =>
      V(0.218 * s, mix(-0.118, 0.003 - 0.107 * u ** 1.76, v), 0.052 - 0.261 * u),
    )
    block(vinyl, [0.211 * s, -0.039, 0.016], [0.024, 0.096, 0.078], 0.011)
    block(dark, [0.173 * s, -0.055, 0.025], [0.059, 0.023, 0.044], 0.004)
    block(s > 0 ? red : seal, [0.169 * s, -0.054, 0.048], [0.017, 0.015, 0.005], 0.002)
    block(metal, [0.174 * s, -0.054, 0.051], [0.002, 0.008, 0.002])
  }
  block(vinyl, [0, -0.077, 0.02], [0.417, 0.029, 0.068], 0.012)
  const gauges = [
    [-0.063, 0.01, 0.0585],
    [0.063, 0.01, 0.0585],
    [-0.153, 0.038, 0.0255],
    [-0.172, -0.014, 0.0235],
    [0.153, 0.038, 0.0255],
    [0.172, -0.014, 0.0235],
  ]
  for (const [i, [x, y, r]] of gauges.entries()) {
    disk(seal, [x, y, 0.003], r + 0.003, 0.008, 40)
    ring(vinyl, [x, y, 0.008], r + 0.001, 0.002, 40)
    decal(pod, marks, i, new T.CircleGeometry(r, 42), [x, y, 0.0075])
  }
  block(seal, [0, 0.067, 0.005], [0.056, 0.012, 0.007])
  for (const s of [-1, 1]) {
    block(seal, [0.117 * s, -0.045, 0.009], [0.044, 0.011, 0.007])
    for (let i = 0; i < 4; i++)
      disk(i === 1 && s < 0 ? red : f.thread, [s * (0.102 + i * 0.01), -0.045, 0.013], 0.0022, 0.002, 8)
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal } = f
  const { block, line } = tools(g)
  block(vinyl, [-0.808, 0.617, 0], [0.304, 0.152, 1.277], 0.043)
  block(dark, [-0.765, 0.535, 0], [0.169, 0.119, 1.249], 0.037)
  // A low, curved dash top, following the base of the windscreen.
  const top = (u: number, v: number) => {
    const a = (u - 0.5) * 2
    return V(
      mix(-1.037 + 0.26 * a * a, -0.656 + 0.025 * a * a, v),
      0.729 - 0.018 * a * a + 0.008 * Math.sin(PI * v) - 0.009 * v,
      0.638 * a,
    )
  }
  patch(g, 'Dash top', vinyl, 48, 20, top)
  patch(g, 'Leading edge', vinyl, 48, 7, (u, v) => {
    const p = top(u, 0)
    return V(p.x + 0.046 * v, p.y - 0.06 * v, p.z)
  })
  patch(g, 'Rolled dash', vinyl, 48, 9, (u, v) => {
    const p = top(u, 1)
    return V(p.x + 0.018 * Math.sin(PI * v), p.y - 0.117 * v, p.z)
  })
  for (const s of [-1, 1]) {
    patch(g, 'Vent return', vinyl, 8, 3, (u, v) => {
      const p = top(s < 0 ? 0 : 1, 1)
      p.x += v * 0.018 * Math.sin(PI * u)
      p.y -= 0.117 * u
      return p
    })
    patch(g, 'Dashboard end', vinyl, 20, 7, (u, v) => {
      const p = top(s < 0 ? 0 : 1, u)
      return V(p.x, p.y - 0.114 * v, p.z)
    })
    sweep(g, 'Defroster', seal, 0.011, (t) => top(0.5 + s * (0.061 + 0.243 * t), 0.252), 36)
    sweep(
      g,
      'Vent vane',
      dark,
      0.003,
      (t) => top(0.5 + s * (0.061 + 0.243 * t), 0.252).add(V(0, 0.011, 0)),
      36,
    )
    block(vinyl, [-0.714, 0.612, 0.601 * s], [0.176, 0.191, 0.091], 0.021)
    block(seal, [-0.624, 0.613, 0.601 * s], [0.011, 0.141, 0.073], 0.004)
    for (let i = -5; i <= 5; i++)
      block(vinyl, [-0.614, 0.613 + i * 0.012, 0.601 * s], [0.014, 0.005, 0.066], 0.002)
    block(metal, [-0.606, 0.618, 0.602 * s], [0.005, 0.006, 0.021])
  }
  block(dark, [-0.67, 0.577, 0.348], [0.097, 0.19, 0.398], 0.029)
  block(vinyl, [-0.629, 0.579, 0.348], [0.076, 0.154, 0.376], 0.03)
  block(seal, [-0.59, 0.563, 0.347], [0.011, 0.039, 0.11], 0.005)
  block(dark, [-0.583, 0.566, 0.347], [0.009, 0.024, 0.094], 0.004)
  block(metal, [-0.578, 0.575, 0.347], [0.004, 0.003, 0.067])
  line(
    seal,
    0.003,
    [
      [-0.628, 0.596, 0.126],
      [-0.631, 0.66, 0.159],
      [-0.638, 0.671, 0.351],
      [-0.65, 0.664, 0.537],
      [-0.655, 0.621, 0.568],
    ],
    28,
  )
  instruments(g, f)
}

function radio(g: T.Group, f: Trim) {
  const head = new T.Group()
  g.add(head)
  head.position.set(-0.574, 0.553, 0)
  head.rotation.set(0, PI / 2, 0.43, 'ZXY')
  const { block, disk, ring } = tools(head)
  const { seal, dark, vinyl, metal, red, thread, marks } = f
  block(vinyl, [0, 0, -0.061], [0.269, 0.358, 0.149], 0.023)
  block(thread, [0, 0, 0.014], [0.238, 0.351, 0.01], 0.005)
  block(vinyl, [0, 0, 0.02], [0.231, 0.346, 0.01], 0.005)
  block(seal, [0, 0.119, 0.027], [0.218, 0.089, 0.01], 0.004)
  block(red, [0, 0.148, 0.034], [0.04, 0.011, 0.005], 0.002)
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++)
      block(vinyl, [s * 0.054, 0.107 + 0.012 * i, 0.034], [0.101, 0.005, 0.011])
    block(metal, [s * 0.047, 0.11, 0.041], [0.024, 0.005, 0.006])
  }
  block(seal, [0, 0.044, 0.028], [0.205, 0.053, 0.015], 0.007)
  block(dark, [0, 0.051, 0.036], [0.121, 0.018, 0.008])
  for (let i = -2; i <= 2; i++) {
    block(vinyl, [i * 0.023, 0.032, 0.04], [0.021, 0.011, 0.013], 0.002)
    block(metal, [i * 0.023, 0.033, 0.047], [0.011, 0.002, 0.002])
  }
  block(dark, [0, -0.051, 0.031], [0.201, 0.121, 0.016], 0.005)
  block(seal, [0, -0.011, 0.042], [0.124, 0.015, 0.008])
  block(thread, [0, -0.012, 0.047], [0.104, 0.002, 0.002])
  const dial = new T.PlaneGeometry(0.122, 0.068)
  decal(head, marks, 7, dial, [0, -0.053, 0.04])
  for (const s of [-1, 1]) {
    for (const y of [0.046, -0.057]) {
      disk(vinyl, [0.08 * s, y, 0.048], 0.019, 0.025)
      ring(metal, [0.08 * s, y, 0.059], 0.017, 0.0015, 24)
      disk(dark, [0.08 * s, y, 0.061], 0.014, 0.006)
      block(thread, [0.08 * s, y + 0.009, 0.065], [0.002, 0.007, 0.002])
    }
    for (const j of [0, 1])
      block(vinyl, [(0.077 + j * 0.012) * s, -0.01, 0.045], [0.01, 0.014, 0.011], 0.002)
  }
  for (let k = 0; k < 6; k++)
    block(vinyl, [(k - 2.5) * 0.025, -0.097, 0.046], [0.023, 0.011, 0.011], 0.002)
  block(dark, [0, -0.14, 0.025], [0.21, 0.049, 0.014], 0.005)
  block(vinyl, [0, -0.138, 0.033], [0.201, 0.039, 0.011], 0.005)
  block(metal, [0, -0.151, 0.039], [0.112, 0.003, 0.004])
}

// Sculpted rising transmission tunnel, gear lever on the right and hand brake on the left.
function tunnel(g: T.Group, f: Trim) {
  const { block, line } = tools(g)
  const { dark, vinyl, seal, leather, metal, chrome, marks, thread, red } = f
  const profile = [
    [-0.72, 0.571, 0.139],
    [-0.569, 0.458, 0.133],
    [-0.443, 0.407, 0.121],
    [-0.293, 0.395, 0.118],
    [-0.148, 0.395, 0.115],
    [0.033, 0.42, 0.112],
    [0.315, 0.443, 0.114],
    [0.455, 0.494, 0.132],
  ]
  const top = (u: number, v: number) => {
    const x = mix(-0.72, 0.455, u)
    return V(x, spline(profile, x) - 0.016 * v ** 8, spline(profile, x, 2) * v)
  }
  patch(g, 'Tunnel', vinyl, 42, 20, (u, v) => top(u, 2 * v - 1), true)
  for (const s of [-1, 1]) {
    patch(g, 'Side wall', dark, 42, 3, (u, v) => {
      const p = top(u, s)
      return V(p.x, mix(0.215, p.y, v), p.z)
    })
    sweep(g, 'Tunnel seam', thread, 0.0016, (u) => top(u, 0.95 * s), 46)
  }
  block(thread, [-0.316, 0.399, 0], [0.237, 0.019, 0.194], 0.009, 0.03)
  block(dark, [-0.316, 0.408, 0], [0.231, 0.015, 0.188], 0.007, 0.03)
  block(seal, [-0.32, 0.418, -0.033], [0.17, 0.013, 0.116], 0.006, 0.019)
  const gear = new T.Group()
  g.add(gear)
  gear.position.set(-0.323, 0.417, -0.033)
  gear.rotation.x = -PI / 2
  const { disk, ring } = tools(gear)
  patch(gear, 'Leather gaiter', vinyl, 48, 32, (u, v) => {
    const a = 2 * PI * u
    const r = 0.056 - 0.042 * v - 0.007 * Math.sin(PI * v) + 0.003 * Math.sin(17 * v + Math.sin(a * 4))
    const round = (w: number) => Math.sign(w) * Math.abs(w) ** mix(0.36, 1, v)
    return V(
      round(Math.cos(a)) * r * mix(1.46, 1, v) + 0.007 * v,
      r * round(Math.sin(a)),
      0.004 + 0.114 * v,
    )
  })
  disk(vinyl, [0.006, 0, 0.126], 0.016, 0.035)
  ring(metal, [0.006, 0, 0.124], 0.017, 0.0015)
  oval(gear, 'Shift knob', leather, V(0.006, 0, 0.158), 0.027, 0.026, 0.039, 24)
  disk(dark, [0.006, 0, 0.191], 0.017, 0.009)
  decal(gear, marks, 6, new T.CircleGeometry(0.015, 32), [0.006, 0, 0.196]).rotation.z = PI / 2
  block(seal, [-0.234, 0.415, 0.062], [0.165, 0.015, 0.038], 0.007)
  line(vinyl, 0.013, [
    [-0.156, 0.407, 0.068],
    [-0.216, 0.458, 0.073],
    [-0.262, 0.49, 0.081],
  ])
  line(
    dark,
    0.017,
    [
      [-0.259, 0.488, 0.081],
      [-0.364, 0.545, 0.09],
    ],
    1,
  )
  line(
    chrome,
    0.007,
    [
      [-0.362, 0.544, 0.09],
      [-0.376, 0.551, 0.092],
    ],
    1,
  )
  block(seal, [-0.147, 0.407, -0.034], [0.109, 0.016, 0.115], 0.007, 0.074)
  for (const x of [-0.173, -0.125])
    for (const z of [-0.058, -0.009]) {
      block(vinyl, [x, 0.416, z], [0.042, 0.011, 0.044], 0.004)
      block(x > -0.13 && z < -0.02 ? red : thread, [x, 0.422, z], [0.01, 0.002, 0.006], 0.001)
    }
  block(dark, [0.122, 0.43, 0], [0.395, 0.063, 0.213], 0.021, 0.062)
  block(leather, [0.121, 0.461, 0], [0.381, 0.064, 0.201], 0.028, 0.062)
  for (const s of [-1, 1])
    line(
      thread,
      0.00125,
      [
        [-0.047, 0.48, s * 0.085],
        [0.085, 0.489, s * 0.085],
        [0.288, 0.502, s * 0.085],
      ],
      12,
    )
  block(metal, [-0.026, 0.486, 0], [0.037, 0.005, 0.077], 0.002, 0.062)
  block(seal, [-0.026, 0.489, 0], [0.031, 0.003, 0.07], 0.001, 0.062)
  // Lettering on the serial plate runs across the console.
  const label = mat(0xffffff, 0.24, 0.38)
  label.name = 'NSX plaque'
  label.map = tex(256, 128, (c) => {
    c.fillStyle = '#15171b'
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#ebeae6'
    c.textAlign = 'center'
    c.font = 'italic bold 88px Arial, sans-serif'
    c.fillText('NSX', 128, 79)
    c.font = 'bold 26px Arial, sans-serif'
    c.fillText('HONDA', 128, 115)
  })
  const plate = add(g, 'Badge', new T.PlaneGeometry(0.067, 0.03), label, -0.026, 0.491, 0)
  plate.geometry
    .rotateZ(PI / 2)
    .rotateX(-PI / 2)
    .rotateZ(0.062)
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = finish(f)
  const { seal, dark, vinyl, red, metal, carpet } = trim
  const { block, line } = tools(body)
  block(carpet, [-0.187, 0.214, 0], [1.292, 0.012, 1.251])
  block(carpet, [-0.819, 0.413, 0], [0.031, 0.388, 1.232], 0.011)
  block(carpet, [0.439, 0.517, 0], [0.062, 0.594, 1.271], 0.015)
  block(vinyl, [0.434, 0.787, 0], [0.077, 0.062, 1.267], 0.016)
  for (const s of [-1, 1]) {
    const z = (a: number) => a * s
    block(seal, [-0.569, 0.224, z(0.36)], [0.438, 0.009, 0.427], 0.004)
    block(carpet, [-0.562, 0.229, z(0.36)], [0.414, 0.005, 0.406], 0.002)
    block(dark, [-0.215, 0.225, z(0.586)], [1.072, 0.015, 0.027], 0.005)
    seat(body, trim, z(0.357))
    patch(body, 'Seat belt', seal, 2, 12, (u, v) =>
      V(
        0.339 - 0.058 * v * v,
        0.717 - 0.456 * v,
        z(0.577 + 0.044 * (u - 0.5) + 0.021 * Math.sin(PI * v)),
      ),
    )
    block(vinyl, [0.383, 0.748, z(0.566)], [0.087, 0.122, 0.103], 0.013)
    block(metal, [0.341, 0.714, z(0.565)], [0.01, 0.01, 0.064], 0.003)
    block(dark, [0.283, 0.269, z(0.569)], [0.056, 0.08, 0.062], 0.006)
    block(metal, [0.034, 0.331, z(0.126)], [0.027, 0.111, 0.014], 0.003, -0.329)
    block(dark, [0.049, 0.378, z(0.127)], [0.038, 0.059, 0.019], 0.005, -0.329)
    block(red, [0.057, 0.409, z(0.127)], [0.034, 0.012, 0.017], 0.003, -0.329)
  }
  for (const i of [-1, 0, 1]) {
    const z = -0.352 + i * 0.086,
      gas = i === -1
    const height = gas ? 0.113 : 0.069,
      width = gas ? 0.042 : 0.058
    line(metal, 0.008, [
      [-0.74, 0.303, z],
      [-0.758, 0.392, z],
      [-0.733, 0.497, z],
    ])
    block(dark, [-0.738, 0.31, z], [0.018, height, width], 0.005, 0.271)
    for (let k = -2; k <= 2; k++)
      block(seal, [-0.728, 0.31, z + 0.007 * k], [0.005, height - 0.007, 0.004], 0.001, 0.271)
  }
  dashboard(body, trim)
  steering(body, trim)
  tunnel(body, trim)
  radio(body, trim)
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line } = tools(parent)
  const z = (a: number) => a * s
  const vinyl = mat(0x26282c, 0.061, 0.473)
  vinyl.name = 'Door upholstery'
  const leather = mat(0x38393f, 0.055, 0.448)
  leather.name = 'Padded door insert'
  const card = (u: number, v: number, depth = 0.656) => {
    const front = -0.744 - 0.022 * Math.sin(PI * v) + 0.038 * smooth(0.739, 1, v)
    const rear = 0.266 + 0.223 * (1 - (1 - v) ** 2.08)
    return V(mix(front, rear, u), mix(0.238, 0.707 + 0.07 * u, v), z(depth))
  }
  patch(parent, 'Door trim', vinyl, 18, 20, card, s > 0)
  patch(parent, 'Back', dark, 8, 20, (u, v) => card(u, v, 0.683), s < 0)
  for (const k of [0, 1]) {
    patch(parent, 'Trim return', dark, 28, 1, (u, v) => card(k, u, 0.656 + 0.027 * v))
    patch(parent, 'Trim edge', dark, 24, 1, (u, v) => card(u, k, 0.656 + 0.027 * v))
  }
  block(vinyl, [-0.108, 0.705, z(0.66)], [1.16, 0.082, 0.052], 0.019, 0.059)
  block(seal, [-0.111, 0.74, z(0.662)], [1.16, 0.015, 0.038], 0.007, 0.059)
  // Three gently padded, diagonal leather flutes within the door pull recess.
  const padding = (u: number, v: number) => {
    const x = -0.307 + 0.652 * u + 0.083 * v
    const y = 0.447 + 0.184 * v + 0.041 * u
    const rise = 0.0065 * Math.sin(PI * u * 4) ** 2
    return V(x, y, z(0.651 - rise - 0.0015 * Math.cos(43 * v + 7 * u)))
  }
  patch(parent, 'Door inset', leather, 32, 32, padding, s > 0)
  for (const k of [0, 0.25, 0.5, 0.75, 1])
    sweep(parent, 'Gathered seam', seal, 0.0022, (t) => padding(k, t), 27)
  for (const k of [0, 1]) sweep(parent, 'Welt', dark, 0.003, (t) => padding(t, k), 44)
  block(vinyl, [0.014, 0.441, z(0.636)], [0.558, 0.072, 0.062], 0.018, 0.081)
  block(leather, [0.013, 0.462, z(0.629)], [0.522, 0.055, 0.049], 0.021, 0.081)
  line(dark, 0.021, [
    [-0.262, 0.421, z(0.637)],
    [-0.317, 0.479, z(0.63)],
    [-0.368, 0.565, z(0.631)],
    [-0.42, 0.587, z(0.66)],
  ])
  block(seal, [-0.446, 0.587, z(0.642)], [0.186, 0.064, 0.025], 0.01, 0.081)
  block(vinyl, [-0.439, 0.584, z(0.628)], [0.121, 0.027, 0.012], 0.005, 0.081)
  block(chrome, [-0.439, 0.59, z(0.622)], [0.104, 0.003, 0.003], 0.001, 0.081)
  block(dark, [-0.511, 0.366, z(0.647)], [0.376, 0.154, 0.03], 0.015, 0.07)
  block(seal, [-0.511, 0.366, z(0.63)], [0.331, 0.117, 0.009], 0.004, 0.07)
  for (let i = -6; i <= 6; i++)
    block(vinyl, [-0.512, 0.366 + i * 0.008, z(0.625)], [0.321, 0.003, 0.004], 0.001, 0.07)
  block(seal, [-0.107, 0.325, z(0.64)], [0.631, 0.093, 0.039], 0.017, 0.068)
  block(vinyl, [-0.094, 0.31, z(0.626)], [0.573, 0.099, 0.032], 0.015, 0.068)
}
