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

// One canvas for the six instrument faces, the six-speed pattern and the horn cap.
function dialSheet() {
  const m = mat(0xffffff, 0.015, 0.89)
  m.name = 'Gauge markings'
  m.emissive.setHex(0x918780)
  m.map = tex(4096, 512, (c) => {
    c.scale(2, 2)
    const white = '#f4eee2',
      red = '#ff321c'
    c.fillStyle = '#0a0b0d'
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
        if (i === 1) {
          c.fillStyle = '#34312a'
          c.fillRect(-35, -36, 70, 17)
          label('0 1 9 9 7 0', 0, -27.5, 11, '#ffdaa1')
        }
        if (i !== 0) bar([0, -2.39, -0.11, 0.512, -0.66, 0.297][i], -20, 105, main ? 5 : 9, red)
        c.fillStyle = '#101115'
        c.beginPath()
        c.arc(0, 0, main ? 9 : 14, 0, PI * 2)
        c.fill()
      } else if (i === 6) {
        c.fillStyle = '#b0aaa0'
        c.fillRect(-128, -128, 256, 256)
        for (let k = 0; k < 4; k++) {
          const x = -72 + k * 48
          label(k < 3 ? String(1 + 2 * k) : 'R', x, -59, 34, k < 3 ? '#24242a' : '#d23920')
          if (k < 3) label(String(2 + 2 * k), x, 59, 34, '#24242a')
          c.fillStyle = '#25262a'
          c.fillRect(x - 3, -30, 6, k === 3 ? 30 : 60)
        }
        c.fillRect(-72, -3, 144, 6)
      } else {
        c.fillStyle = '#0c0d0e'
        c.fillRect(-128, -128, 256, 256)
        c.strokeStyle = '#efefeb'
        c.lineWidth = 9
        c.beginPath()
        c.roundRect(-68, -58, 136, 116, 27)
        c.stroke()
        for (const sign of [-1, 1]) {
          c.beginPath()
          c.moveTo(sign * 39, -44)
          c.lineTo(sign * 30, 44)
          c.moveTo(sign * 34, -13)
          c.quadraticCurveTo(sign * 32, 2, sign * 14, 2)
          c.lineTo(0, 2)
          c.stroke()
        }
      }
      c.restore()
    }
  })
  m.emissiveMap = m.map
  return m
}

function decal(g: T.Group, m: T.Material, index: number, geo: T.BufferGeometry, center: XYZ) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index) / 8)
  return add(g, 'Markings', geo, m, ...center)
}

function finish(f: Finish) {
  const leather = mat(0x24262a, 0.056, 0.696)
  leather.name = 'Graphite leather'
  const insert = mat(0xff5813, 0.016, 0.848)
  insert.name = 'Orange RECARO inserts'
  insert.map = tex(256, 256, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#c5c5c5'
    for (let row = 0; row < 64; row++) {
      for (let col = 0; col < 64; col++) c.fillRect(4 * col + (row % 2), 4 * row, 2, 2)
    }
  })
  insert.map.wrapS = insert.map.wrapT = T.RepeatWrapping
  insert.map.repeat.set(2, 4)
  const embroidery = mat(0xfefefe, 0.015, 0.872)
  embroidery.name = 'RECARO embroidery'
  embroidery.map = tex(512, 128, (c) => {
    c.font = '900 112px Arial, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#e2e1df'
    c.fillText('RECARO', 256, 66, 490)
  })
  embroidery.alphaTest = 0.45
  const carbon = mat(0x363637, 0.277, 0.308)
  carbon.name = 'Carbon composite shell'
  carbon.map = tex(256, 256, (c) => {
    c.fillStyle = '#a6a8ae'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#595b5d'
    for (let row = 0; row < 32; row++) {
      for (let col = -1; col < 32; col++) c.fillRect(col * 16 + (row % 2) * 8, row * 8, 7, 8)
    }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(6, 15)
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
  return {
    ...f,
    leather,
    insert,
    vinyl,
    thread,
    carpet,
    metal,
    red,
    embroidery,
    carbon,
    marks: dialSheet(),
  }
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
  [0.848, 0.179, 0.606, 0.231, 0.12],
  [0.941, 0.209, 0.696, 0.24, 0.107],
  [0.997, 0.218, 0.751, 0.222, 0.078],
  [1.038, 0.225, 0.79, 0.19, 0.037],
  [1.079, 0.233, 0.83, 0.158, 0.018],
  [1.138, 0.243, 0.89, 0.135, 0.008],
  [1.229, 0.252, 0.978, 0.128, 0.004],
  [1.254, 0.258, 1.006, 0.122, 0.003],
  [1.275, 0.263, 1.025, 0.099, 0.003],
  [1.284, 0.266, 1.032, 0.066, 0.003],
]
function seat(g: T.Group, f: Trim, center: number) {
  const { dark, leather, insert, thread, seal, metal, embroidery, carbon } = f
  const { block, disk } = tools(g)
  const end = 1.284
  const seams = [0.23, 0.414, 0.516, 0.685, 0.825, 0.962]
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
  const shoulder = 0.962
  patch(g, 'RECARO insert', insert, 24, 152, (u, v) => point(v * shoulder, (2 * u - 1) * rim))
  patch(g, 'Head restraint', leather, 16, 44, (u, v) =>
    point(mix(shoulder, end, v), (2 * u - 1) * rim),
  )
  patch(g, 'RECARO', embroidery, 18, 6, (u, v) => {
    const t = mix(1.155, 1.188, v)
    return point(t, (0.073 * (2 * u - 1)) / spline(SEAT, t, 3)).add(V(-0.001, 0, 0))
  })
  patch(g, 'Back shell', carbon, 5, 124, (u, v) => point(v * end, 2 * u - 1, true), true)
  for (const s of [-1, 1]) {
    const t = s < 0 ? 0 : end
    patch(g, 'Side support', leather, 7, 124, (u, v) => point(v * end, s * mix(rim, 1, u)), s < 0)
    patch(g, 'Binding', leather, 4, 124, (u, v) =>
      point(v * end, s)
        .lerp(point(v * end, s, true), u)
        .add(V(0, 0, s * 0.009 * Math.sin(PI * u))),
    )
    patch(g, 'End', leather, 21, 9, (u, v) => {
      const k = 2 * u - 1
      const p = point(t, k).lerp(point(t, k, true), v)
      const bulge = Math.sin(PI * v)
      p.y += s > 0 ? 0.008 * bulge * (1 - k * k) : 0
      p.z += 0.009 * bulge * k
      return p
    })
    sweep(g, 'Piping', dark, 0.002, (u) => point(u * end, s * rim), 84)
    sweep(g, 'Stitching', thread, 0.0012, (u) => point(u * end, s * 0.965), 84)
    sweep(g, 'Outer welt', leather, 0.0033, (u) => point(u * end, s * 0.996), 75)
    block(dark, [-0.068, 0.224, center + 0.123 * s], [0.45, 0.042, 0.04], 0.004)
    block(carbon, [0.013, 0.28, center + s * 0.216], [0.211, 0.098, 0.012], 0.005)
    for (const x of [-0.054, 0.067]) disk(metal, [x, 0.289, center + s * 0.224], 0.009, 0.007, 6)
    const port = new T.Group()
    port.position.set(0.217, 0.78, center + s * 0.067)
    port.rotation.set(0, -PI / 2, -0.202, 'ZXY')
    g.add(port)
    const housing = tools(port)
    housing.block(dark, [0, 0, 0], [0.101, 0.058, 0.034], 0.014, -s * 0.096)
    housing.block(seal, [0, 0, 0.017], [0.085, 0.039, 0.006], 0.003, -s * 0.096)
    housing.block(dark, [0, 0, -0.069], [0.098, 0.053, 0.028], 0.014, -s * 0.096)
    housing.block(seal, [0, 0, -0.083], [0.082, 0.039, 0.005], 0.003, -s * 0.096)
  }
  for (const t of seams)
    sweep(
      g,
      'Seam',
      dark,
      0.0011,
      (u) => point(t, (2 * u - 1) * rim).add(t < 0.48 ? V(0, 0.0003, 0) : V(-0.0005, 0, 0)),
      24,
    )
  block(dark, [-0.088, 0.232, center], [0.393, 0.047, 0.371], 0.019)
}

// Wheel coordinates use +Z towards the driver's chest.
function steering(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal, thread } = f
  const column = new T.Group()
  g.add(column)
  column.name = 'Steering_column'
  column.position.set(-0.43, 0.629, -0.357)
  column.rotation.set(0, PI / 2, 0.244, 'ZXY')
  const wheel = new T.Group()
  wheel.userData.dynamic = true
  wheel.name = 'Steering_wheel'
  column.add(wheel)
  const { disk, ring, block } = tools(wheel)
  const stalk = tools(column)
  stalk.disk(seal, [0, 0, -0.117], 0.046, 0.224, 32)
  for (let i = 0; i < 8; i++) stalk.disk(vinyl, [0, 0, -0.095 + 0.011 * i], 0.049, 0.006)
  const grip = mat(0x1b1d20, 0.032, 0.582)
  grip.name = 'MOMO leather'
  const anodized = mat(0x393b3f, 0.47, 0.323)
  anodized.name = 'MOMO satin spokes'
  add(wheel, 'Leather rim', new T.TorusGeometry(0.162, 0.016, 14, 100), grip, 0, 0, 0.02)
  ring(thread, [0, 0, 0.025], 0.1464, 0.00084, 100)
  for (const side of [-1, 1]) {
    for (const angle of [0.605, -0.59]) {
      const x = side * Math.cos(angle)
      const y = Math.sin(angle)
      ring(dark, [0.162 * x, 0.162 * y, 0.02], 0.016, 0.00077, 18).quaternion.setFromUnitVectors(
        V(0, 0, 1),
        V(-y, x, 0),
      )
    }
  }
  for (const s of [-1, 1]) {
    oval(wheel, 'Thumb grip', grip, V(0.15 * s, 0.042, 0.016), 0.018, 0.04, 0.018, 22).rotation.z =
      s * 0.257
    stalk.line(
      dark,
      0.005,
      [
        [0.039 * s, 0.019, -0.095],
        [0.133 * s, 0.045, -0.068],
      ],
      1,
    )
    stalk.block(seal, [0.144 * s, 0.045, -0.067], [0.043, 0.019, 0.021], 0.008, 0.171 * s)
    for (const d of [-1, 1])
      stalk.block(thread, [0.143 * s + d * 0.006, 0.045, -0.056], [0.002, 0.008, 0.002])
  }
  // Slightly dished, waisted spokes with padded grips wrapping onto the rim.
  for (const [i, angle] of [-0.163, PI + 0.163, -PI / 2].entries()) {
    const stem = new T.Shape()
    stem.moveTo(0.018, -0.026)
    stem.quadraticCurveTo(0.052, -0.019, 0.084, -0.017)
    stem.lineTo(0.145, -0.02)
    stem.lineTo(0.145, 0.02)
    stem.quadraticCurveTo(0.069, 0.017, 0.018, 0.026)
    stem.closePath()
    if (i < 2) {
      const hole = new T.Path()
      hole.absarc(0.061, 0, 0.007, PI / 2, -PI / 2, false)
      hole.absarc(0.101, 0, 0.007, -PI / 2, PI / 2, false)
      hole.closePath()
      stem.holes.push(hole)
    }
    const geo = new T.ExtrudeGeometry(stem, {
      depth: 0.005,
      bevelThickness: 0.001,
      bevelSize: 0.001,
      bevelSegments: 2,
      curveSegments: 8,
    })
    geo.rotateY(-0.074)
    const spoke = add(wheel, 'Satin spoke', geo, anodized, 0, 0, 0.004)
    spoke.rotation.z = angle
    block(
      grip,
      [0.139 * Math.cos(angle), 0.139 * Math.sin(angle), 0.018],
      [0.044, 0.052, 0.032],
      0.011,
      angle,
    )
  }
  disk(grip, [0, 0, 0.007], 0.046, 0.02, 48)
  disk(anodized, [0, 0, 0.019], 0.042, 0.006, 48)
  ring(seal, [0, 0, 0.022], 0.03, 0.0035, 48)
  for (let k = 0; k < 6; k++) {
    const angle = (k * PI) / 3 + PI / 2
    const x = 0.036 * Math.cos(angle),
      y = 0.036 * Math.sin(angle)
    disk(metal, [x, y, 0.022], 0.0034, 0.0024, 12)
    disk(dark, [x, y, 0.0233], 0.0019, 0.0004, 6)
  }
  decal(wheel, f.marks, 7, new T.CircleGeometry(0.028, 52), [0, 0, 0.025]).name = 'Honda horn button'
  const logo = mat(0xffffff, 0.02, 0.5)
  logo.name = 'MOMO lettering'
  logo.map = tex(256, 96, (c) => {
    c.fillStyle = '#ddd9cb'
    c.font = 'italic 900 76px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillText('momo', 128, 63, 248)
  })
  logo.alphaTest = 0.4
  add(wheel, 'MOMO', new T.PlaneGeometry(0.027, 0.01), logo, 0, -0.071, 0.0161).rotation.x = -0.074
  return (t: number) => {
    wheel.rotation.z = T.MathUtils.clamp(t, -1, 1) * 4.53
  }
}

function instruments(g: T.Group, f: Trim) {
  const pod = new T.Group()
  pod.name = 'Instrument_cluster'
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
  // Match the printed 0–9 scale on the tachometer.
  const needle = new T.Group()
  needle.name = 'Tachometer_needle'
  needle.position.set(gauges[0][0], gauges[0][1], 0.0095)
  needle.userData.dynamic = true
  pod.add(needle)
  const vermilion = mat(0xff3720, 0.01, 0.4)
  vermilion.name = 'Vermilion tach needle'
  vermilion.emissive.setHex(0xcc1510)
  const shape = new T.Shape()
  shape.moveTo(-0.00093, 0.049)
  shape.lineTo(0.00093, 0.049)
  shape.lineTo(0.00175, -0.009)
  shape.lineTo(-0.00175, -0.009)
  shape.closePath()
  add(needle, 'Pointer', new T.ShapeGeometry(shape), vermilion)
  disk(seal, [gauges[0][0], gauges[0][1], 0.0108], 0.005, 0.003)
  block(seal, [0, 0.067, 0.005], [0.056, 0.012, 0.007])
  for (const s of [-1, 1]) {
    block(seal, [0.117 * s, -0.045, 0.009], [0.044, 0.011, 0.007])
    for (let i = 0; i < 4; i++)
      disk(
        i === 1 && s < 0 ? red : f.thread,
        [s * (0.102 + i * 0.01), -0.045, 0.013],
        0.0022,
        0.002,
        8,
      )
  }
  return (rpm: number) => {
    needle.rotation.z = 4.787 * (0.5 - T.MathUtils.clamp(rpm, 0, 9000) / 9000)
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal } = f
  const { block, line } = tools(g)
  // A padded under-dash panel conceals the pedal pivots.
  block(dark, [-0.713, 0.487, -0.355], [0.174, 0.117, 0.396], 0.019, -0.081)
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
  return instruments(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const head = new T.Group()
  g.add(head)
  head.position.set(-0.574, 0.553, 0)
  head.rotation.set(0, PI / 2, 0.43, 'ZXY')
  const { block, disk } = tools(head)
  const { seal, dark, vinyl, metal, red, thread } = f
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
  // The Zero omitted the A/C and stereo. Keep the demister controls and blanking plate.
  block(seal, [0, 0.044, 0.028], [0.205, 0.053, 0.015], 0.007)
  block(dark, [0, 0.044, 0.036], [0.131, 0.043, 0.008])
  const legend = mat(0xffffff, 0.02, 0.76)
  legend.name = 'Ventilation'
  legend.map = tex(512, 128, (c) => {
    c.fillStyle = '#0c0d0f'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#e3e2dd'
    c.font = 'bold 35px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillText('OFF     1    2    3    4      DEF', 256, 48)
    c.fillStyle = '#55595a'
    c.fillRect(32, 78, 448, 6)
  })
  add(head, 'Fan speed', new T.PlaneGeometry(0.127, 0.036), legend, 0, 0.044, 0.041)
  block(thread, [-0.051, 0.038, 0.045], [0.012, 0.009, 0.008], 0.001)
  for (const s of [-1, 1]) {
    disk(vinyl, [s * 0.081, 0.044, 0.041], 0.016, 0.014, 24)
    disk(dark, [s * 0.081, 0.044, 0.048], 0.013, 0.004, 24)
    block(metal, [s * 0.081, 0.052, 0.051], [0.002, 0.006, 0.001])
  }
  const blank = mat(0x222326, 0.03, 0.647)
  blank.name = 'S-Zero radio delete'
  block(seal, [0, -0.045, 0.029], [0.208, 0.115, 0.014], 0.006)
  block(blank, [0, -0.045, 0.036], [0.2, 0.107, 0.009], 0.004).name = 'S-Zero radio delete'
  for (const x of [-0.09, 0.09]) {
    for (const y of [-0.007, -0.085]) {
      disk(dark, [x, y, 0.041], 0.0035, 0.001, 10)
      block(thread, [x, y, 0.0417], [0.004, 0.0007, 0.0004])
    }
  }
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
    const r =
      0.056 - 0.042 * v - 0.007 * Math.sin(PI * v) + 0.003 * Math.sin(17 * v + Math.sin(a * 4))
    const round = (w: number) => Math.sign(w) * Math.abs(w) ** mix(0.36, 1, v)
    return V(
      round(Math.cos(a)) * r * mix(1.46, 1, v) + 0.007 * v,
      r * round(Math.sin(a)),
      0.004 + 0.114 * v,
    )
  })
  disk(vinyl, [0.006, 0, 0.126], 0.016, 0.035)
  ring(metal, [0.006, 0, 0.124], 0.017, 0.0015)
  const titanium = mat(0xdad8d4, 0.717, 0.25)
  titanium.name = 'Titanium 6MT'
  const profileKnob = [
    [0.122, 0.013],
    [0.127, 0.015],
    [0.144, 0.023],
    [0.156, 0.0256],
    [0.168, 0.0242],
    [0.176, 0.0218],
    [0.181, 0.0196],
    [0.182, 0.0188],
  ]
  patch(gear, 'Titanium 6MT', titanium, 44, 21, (u, v) => {
    const a = 2 * PI * u
    const h = mix(0.122, 0.182, v)
    const r = spline(profileKnob, h)
    return V(0.006 + r * Math.cos(a), r * Math.sin(a), h)
  })
  disk(titanium, [0.006, 0, 0.181], 0.0189, 0.002)
  decal(gear, marks, 6, new T.CircleGeometry(0.0184, 50), [0.006, 0, 0.18205]).rotation.z = PI / 2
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
    c.fillStyle = '#ff783e'
    c.fillText('TYPE S • ZERO', 128, 115)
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
    // Carpet wraps up the footwells, terminating on the inner lip of the door seal.
    block(carpet, [-0.786, 0.425, z(0.618)], [0.139, 0.409, 0.057], 0.012)
    block(dark, [-0.728, 0.629, z(0.649)], [0.147, 0.148, 0.037], 0.012)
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
    line(dark, 0.008, [
      [-0.74, 0.303, z],
      [-0.758, 0.392, z],
      [-0.733, 0.497, z],
    ])
    block(dark, [-0.738, 0.31, z], [0.018, height, width], 0.005, 0.271)
    for (let k = -2; k <= 2; k++)
      block(seal, [-0.728, 0.31, z + 0.007 * k], [0.005, height - 0.007, 0.004], 0.001, 0.271)
  }
  const setDisplay = dashboard(body, trim)
  const steer = steering(body, trim)
  tunnel(body, trim)
  centreStack(body, trim)
  setDisplay(850)
  return { setDisplay, steer }
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line } = tools(parent)
  const z = (a: number) => a * s
  const vinyl = mat(0x26282c, 0.061, 0.473)
  vinyl.name = 'Door upholstery'
  const leather = mat(0xf85816, 0.016, 0.755)
  leather.name = 'Orange door insert'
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
  // Window scraper on the inner edge of the painted skin.
  block(dark, [-0.105, 0.747, z(0.698)], [1.174, 0.033, 0.101], 0.011, 0.06)
  // Four lightly gathered flutes within the door pull recess.
  const padding = (u: number, v: number) => {
    const x = -0.307 + 0.652 * u + 0.083 * v
    const y = 0.447 + 0.184 * v + 0.041 * u
    const rise = 0.0065 * Math.sin(PI * u * 4) ** 2
    return V(x, y, z(0.651 - rise - 0.0005 * Math.cos(43 * v + 7 * u)))
  }
  patch(parent, 'Door inset', leather, 32, 32, padding, s > 0)
  for (const k of [0, 0.25, 0.5, 0.75, 1])
    sweep(parent, 'Gathered seam', seal, 0.0022, (t) => padding(k, t), 27)
  for (const k of [0, 1]) sweep(parent, 'Welt', dark, 0.003, (t) => padding(t, k), 44)
  block(vinyl, [0.014, 0.441, z(0.636)], [0.558, 0.072, 0.062], 0.018, 0.081)
  block(vinyl, [0.013, 0.462, z(0.629)], [0.522, 0.055, 0.049], 0.021, 0.081)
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
