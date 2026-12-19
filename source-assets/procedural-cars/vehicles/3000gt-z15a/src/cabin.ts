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

const silver = '#f9f3dc',
  scarlet = '#ff442c'
function printing(c: CanvasRenderingContext2D) {
  const print = (t: string, x: number, y: number, n: number, col = silver) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = col
    c.font = 'bold ' + n + 'px Arial, sans-serif'
    c.fillText(t, x, y)
  }
  const radial = (angle: number, start: number, end: number, width: number, color = silver) => {
    c.save()
    c.rotate(angle)
    c.fillStyle = color
    c.fillRect(-width / 2, -end, width, end - start)
    c.restore()
  }
  const pivot = () => {
    c.fillStyle = '#30303a'
    c.beginPath()
    c.arc(0, 0, 10, 0, 2 * PI)
    c.fill()
  }
  return { print, radial, pivot }
}

function dial(c: CanvasRenderingContext2D, rpm = false) {
  const { print, radial, pivot } = printing(c)
  const theta = (t: number) => 4.6 * (t / 9 - 0.5)
  if (rpm) {
    c.strokeStyle = scarlet
    c.lineWidth = 11
    c.beginPath()
    c.arc(0, 0, 108, theta(7) - PI / 2, theta(9) - PI / 2)
    c.stroke()
  }
  for (let i = 0; i <= 45; i++) {
    const a = theta(i / 5)
    radial(a, i % 5 ? 101 : 88, 112, i % 5 ? 2.35 : 4.4)
    if (i % 5 === 0)
      print(String(rpm ? i / 5 : i * 4), 71 * Math.sin(a), -71 * Math.cos(a), rpm ? 22 : 17)
  }
  if (rpm) {
    print('x1000r/min', 0, 45, 14)
  } else {
    print('km/h', 0, 68, 15)
    for (const [t, y] of [
      ['053799', -26],
      ['0027', 32],
    ] as const) {
      c.fillStyle = '#07080a'
      c.fillRect(-t.length * 6, y - 10, t.length * 12, 20)
      for (const [i, k] of [...t].entries()) print(k, 12 * (i + 0.5 - t.length / 2), y, 16)
    }
    radial(theta(0), -13, 97, 5, scarlet)
  }
  pivot()
}

function auxiliary(c: CanvasRenderingContext2D, i: number) {
  const { print, radial, pivot } = printing(c)
  const labels = [
    ['C', '', 'H'],
    ['L', '', 'H'],
    ['−', '0', '+'],
  ][i]
  for (let k = -5; k <= 5; k++) {
    radial(
      k * 0.324,
      k % 5 ? 89 : 77,
      103,
      k % 5 ? 4 : 7,
      (i === 0 && k > 3) || (i === 1 && k < -3) ? scarlet : silver,
    )
  }
  for (const [j, t] of labels.entries()) {
    const a = (j - 1) * 1.62
    print(t, 59 * Math.sin(a), -59 * Math.cos(a), 27)
  }
  print(['TEMP', 'OIL', 'TURBO'][i], 0, 57, 21)
  if (i !== 2) radial(i ? 0.36 : -0.1, -16, 93, 8, scarlet)
  pivot()
}

// Sharing a single atlas for the fixed markings keeps the animated needles independent.
function gauges() {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'Gauge markings'
  m.map = tex(2048, 256, (c) => {
    c.fillStyle = '#16171d'
    c.fillRect(0, 0, 2048, 256)
    const { print, radial, pivot } = printing(c)
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i === 0) dial(c)
      else if (i === 1) {
        for (let j = -4; j <= 4; j++)
          radial(j * 0.239, j % 2 ? 84 : 69, 101, j % 2 ? 4 : 8, j === -4 ? scarlet : silver)
        print('E', -62, -16, 26)
        print('F', 62, -16, 26)
        print('FUEL', 0, 53, 22)
        radial(0.481, -12, 89, 7, scarlet)
        pivot()
      } else if (i < 5) auxiliary(c, i - 2)
      else if (i === 5) {
        print('1   3   5', -24, -46, 32)
        print('2   4   6   R', 2, 48, 32)
        c.fillStyle = silver
        for (const x of [-78, -26, 26, 78]) c.fillRect(x - 2, x === 78 ? 0 : -23, 4, x === 78 ? 23 : 46)
        c.fillRect(-80, -2, 160, 4)
      } else if (i === 6) {
        c.scale(0.45, 1)
        print('FM  80.2  ST', 0, 0, 82, '#ffbd72')
      } else {
        c.scale(0.3, 1)
        print('AUTO   A/C    22.0 °C', 0, 0, 69, '#c1eede')
      }
      c.restore()
    }
  })
  return m
}
function mark(g: T.Group, m: T.Material, index: number, geo: T.BufferGeometry, p: XYZ) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * 0.96875 + 0.015625 + index) / 8)
  return add(g, 'Markings', geo, m, ...p)
}

function getTrim(f: Finish) {
  const vinyl = mat(0x353740, 0.043, 0.49)
  vinyl.name = 'Dash vinyl'
  const steel = mat(0x61636b, 0.242, 0.435)
  steel.name = 'Gunmetal fascia'
  const metal = mat(0xa7adb4, 0.655, 0.334)
  metal.name = 'Satin alloy'
  const suede = mat(0x3a3b45, 0.019, 0.904)
  suede.name = 'Graphite suede'
  const cloth = mat(0xffffff, 0.015, 0.87)
  cloth.name = 'Woven cloth'

  cloth.map = tex(512, 512, (c) => {
    c.fillStyle = '#35373f'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 128; i++)
      for (let j = 0; j < 64; j++) {
        const band = Math.sin((i * 0.125 + j * 0.25) * PI)
        const tone = (i * 37 + j * 59 + i * j * 11) % 89
        c.fillStyle =
          tone < 4
            ? '#8a645f'
            : tone < 11
              ? '#738499'
              : tone < 24
                ? '#616779'
                : band > 0.22
                  ? '#555965'
                  : '#43434a'
        c.fillRect(i * 4, j * 8 + (i % 2) * 2, 2.7, 5)
      }
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(1, 1.26)
  const red = mat(0xc42126, 0.055, 0.52)
  red.name = 'Belt latch'
  const carpet = mat(0x282a2e, 0.026, 0.903)
  carpet.name = 'Carpet'
  return { ...f, vinyl, steel, metal, suede, cloth, red, carpet, marks: gauges() }
}
type Trim = ReturnType<typeof getTrim>

const SEAT = [
  [0, -0.084, 0.22, 0.181, 0],
  [0.047, -0.107, 0.264, 0.213, 0.002],
  [0.09, -0.084, 0.305, 0.228, 0.009],
  [0.15, -0.02, 0.321, 0.23, 0.023],
  [0.269, 0.099, 0.303, 0.232, 0.045],
  [0.365, 0.193, 0.277, 0.23, 0.051],
  [0.46, 0.289, 0.269, 0.224, 0.032],
  [0.52, 0.342, 0.296, 0.217, 0.059],
  [0.59, 0.35, 0.366, 0.22, 0.09],
  [0.67, 0.36, 0.446, 0.219, 0.11],
  [0.77, 0.384, 0.546, 0.21, 0.101],
  [0.87, 0.414, 0.644, 0.199, 0.076],
  [0.98, 0.443, 0.748, 0.172, 0.062],
  [1.078, 0.459, 0.845, 0.14, 0.04],
  [1.102, 0.478, 0.865, 0.121, 0.02],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, vinyl, seal, dark, metal } = f
  const { block, disk, ring } = tools(g)
  const end = 1.102
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.002) - spline(SEAT, t - 0.002)
    const dy = spline(SEAT, t + 0.002, 2) - spline(SEAT, t - 0.002, 2)
    const d = Math.hypot(dx, dy),
      a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * (smooth(0.577, 0.885, a) - 0.378 * smooth(0.883, 1, a))
    const cross = (1 - smooth(0.601, 0.721, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.032, end, t))
    const ribs =
      cross *
      (0.014 -
        0.005 * Math.exp(-((k * k) / 0.003)) -
        0.006 *
          Math.cos(((t - 0.491) * PI) / 0.098) ** 10 *
          smooth(0.162, 0.236, t) *
          (1 - smooth(0.83, 0.908, t)))
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.035, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.675
  patch(g, 'Patterned cloth', cloth, 18, 111, (u, v) => face(v * end, (2 * u - 1) * band))
  patch(g, 'Seat shell', vinyl, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.197, 0.295, 0.393, 0.491, 0.589, 0.687, 0.785])
    sweep(g, 'Pleat', vinyl, 0.00136, (u) => face(t, (u * 2 - 1) * band), 16)
  for (const s of [-1, 1]) {
    patch(g, 'Side bolster', suede, 9, 111, (u, v) => face(end * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Welt', vinyl, 0.00166, (t) => face(end * t, s * band), 76)
    sweep(g, 'Stitching', cloth, 0.0014, (t) => face(0.068 + 1.025 * t, s * 0.961), 76)
    patch(g, 'Seat side', suede, 5, 111, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    const cap = s < 0 ? 0 : end
    patch(g, 'Binding', suede, 25, 3, (u, v) => face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v))
    block(dark, [0.114, 0.207, z + s * 0.163], [0.472, 0.049, 0.031], 0.005)
    block(dark, [0.247, 0.256, z + s * 0.216], [0.231, 0.073, 0.034], 0.014)
    disk(vinyl, [0.164, 0.258, z + s * 0.234], 0.032, 0.024)
    ring(dark, [0.164, 0.258, z + s * 0.247], 0.023, 0.003, 22)
    disk(vinyl, [0.328, 0.287, z + s * 0.215], 0.058, 0.027)
    block(vinyl, [0.311, 0.289, z + s * 0.235], [0.103, 0.021, 0.017], 0.006, 0.371)
    block(metal, [0.487, 0.856, z + 0.096 * s], [0.013, 0.107, 0.013], 0.005, -0.194)
  }
  block(seal, [0.118, 0.226, z], [0.421, 0.071, 0.392], 0.024)
  // Padded wraparound head restraint
  const head = (u: number, v: number) => {
    const a = (u * 2 - 1) * PI
    const round = (k: number) => Math.sign(k) * Math.abs(k) ** 0.647
    const width = 1 - 0.17 * v ** 5 - 0.062 * (1 - v) ** 5
    const y = 0.869 + 0.178 * v
    return V(
      0.493 + 0.022 * v - 0.069 * width * round(Math.cos(a)) - 0.016 * Math.sin(a) ** 2,
      y,
      z + 0.132 * width * round(Math.sin(a)),
    )
  }
  patch(g, 'Head restraint', suede, 48, 15, head)
  for (const k of [0, 1]) {
    patch(g, 'Headrest cap', suede, 48, 5, (u, v) => {
      const p = head(u, k)
      return p
        .lerp(V(0.493 + 0.022 * k, p.y, z), v)
        .add(V(0, (k ? 1 : -1) * 0.021 * Math.sin((v * PI) / 2), 0))
    })
    sweep(g, 'Seam', vinyl, 0.00162, (u) => head(u, k), 48)
    sweep(g, 'Stitching', vinyl, 0.00128, (u) => head(k ? 0.613 : 0.387, u), 16)
  }
}

function steering(f: Trim) {
  const { vinyl, dark, steel, metal, seal } = f
  const wheel = new T.Group()
  const column = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, block, line } = tools(column)
  const { ring } = tools(wheel)
  disk(seal, [0, 0, -0.135], 0.057, 0.272, 32)
  for (let j = 0; j < 6; j++) disk(vinyl, [0, 0, -0.093 + j * 0.007], 0.058, 0.005)
  add(wheel, 'Stitched leather', new T.TorusGeometry(0.169, 0.015, 14, 88), dark, 0, 0, 0.021)
  ring(steel, [0, 0, 0.026], 0.155, 0.00086, 88)
  for (const angle of [0.177, PI - 0.177, PI + 0.85, -0.85]) {
    const spoke = new T.Group()
    spoke.rotation.z = angle
    wheel.add(spoke)
    const arm = tools(spoke)

    const base = angle === 0.177 || angle === PI - 0.177 ? 0.114 : 0.128
    const section = (u: number, v: number) => {
      const t = 2 * PI * u
      const r = 0.026 - 0.007 * Math.sin(PI * v) + 0.012 * v ** 4
      const a = (n: number) => Math.sign(n) * Math.abs(n) ** 0.772
      return V(
        mix(base - 0.024, 0.169, v) - 0.003 * v * Math.cos(t) ** 2,
        r * a(Math.cos(t)),
        0.018 + (0.021 - 0.006 * v) * a(Math.sin(t)),
      )
    }
    patch(spoke, 'Wrapped spoke', dark, 30, 12, section)
    sweep(spoke, 'Leather welt', seal, 0.00092, (t) => section(t, 0.57), 30)
    arm.block(vinyl, [base - 0.015, 0, 0.02], [0.036, 0.034, 0.024], 0.009)
  }
  const horn = new T.Shape()
  horn.moveTo(-0.113, 0.041)
  horn.bezierCurveTo(-0.081, 0.053, -0.049, 0.063, 0, 0.063)
  horn.bezierCurveTo(0.049, 0.063, 0.081, 0.053, 0.113, 0.041)
  horn.lineTo(0.11, 0.009)
  horn.bezierCurveTo(0.066, 0.005, 0.072, -0.061, 0.089, -0.078)
  horn.lineTo(0.065, -0.103)
  horn.bezierCurveTo(0.023, -0.072, -0.023, -0.072, -0.065, -0.103)
  horn.lineTo(-0.089, -0.078)
  horn.bezierCurveTo(-0.072, -0.061, -0.066, 0.005, -0.11, 0.009)
  horn.closePath()
  add(
    wheel,
    'SRS airbag',
    new T.ExtrudeGeometry(horn, {
      depth: 0.025,
      bevelThickness: 0.014,
      bevelSize: 0.004,
      bevelSegments: 4,
      curveSegments: 10,
    }),
    vinyl,
  )
  sweep(
    wheel,
    'Airbag flap',
    dark,
    0.00083,
    (t) => V(0.144 * (t - 0.5), 0.004 - 0.007 * (2 * t - 1) ** 2, 0.039),
    27,
  )
  // Nested lozenges form the three diamonds at the centre of the airbag pad.
  for (let i = 0; i < 3; i++) {
    const h = 0.017
    const dx = h / Math.sqrt(12)
    const lozenge = new T.Shape()
    lozenge.moveTo(0, 0)
    lozenge.lineTo(dx, h / 2)
    lozenge.lineTo(0, h)
    lozenge.lineTo(-dx, h / 2)
    lozenge.closePath()
    const part = add(
      wheel,
      'Three diamonds',
      new T.ExtrudeGeometry(lozenge, {
        depth: 0.0013,
        bevelThickness: 0.00037,
        bevelSize: 0.00022,
        bevelSegments: 2,
      }),
      metal,
      0,
      0.017,
      0.039,
    )
    part.rotation.z = (2 * PI * i) / 3
  }
  const srs = new T.MeshBasicMaterial({ toneMapped: false })
  srs.name = 'SRS embossing'
  srs.map = tex(256, 64, (c) => {
    c.fillStyle = '#2a3038'
    c.fillRect(0, 0, 256, 64)
    printing(c).print('SRS AIRBAG', 128, 32, 37, '#a8afb1')
  })
  add(wheel, 'SRS embossing', new T.PlaneGeometry(0.047, 0.009), srs, 0, -0.004, 0.0397)
  for (const s of [-1, 1]) {
    line(
      dark,
      0.007,
      [
        [s * 0.033, 0.015, -0.11],
        [s * 0.168, 0.049, -0.076],
      ],
      1,
    )
    line(
      vinyl,
      0.014,
      [
        [s * 0.121, 0.043, -0.084],
        [s * 0.182, 0.053, -0.072],
      ],
      1,
    )
    for (const i of [-1, 1]) block(metal, [s * 0.161 + i * 0.006, 0.05, -0.062], [0.002, 0.009, 0.003])
    for (const a of [0.383, 1.862]) {
      const seam = new T.Group()
      seam.rotation.z = s > 0 ? a : PI - a
      wheel.add(seam)
      tools(seam).ring(steel, [0.169, 0, 0.021], 0.015, 0.00088, 16).rotation.x = PI / 2
    }
  }
  return { column, wheel }
}
function louver(g: T.Group, f: Trim, x: number, y: number, z: number, w: number, h: number) {
  const { block } = tools(g)
  block(f.vinyl, [x, y, z], [w + 0.012, h + 0.012, 0.022], 0.009)
  block(f.seal, [x, y, z + 0.01], [w, h, 0.014], 0.006)
  const n = Math.floor(h / 0.009)
  for (let i = 1; i < n; i++)
    block(f.vinyl, [x, y + h * (i / n - 0.5), z + 0.019], [w - 0.006, 0.0036, 0.009])
  for (const s of [-1, 1]) block(f.dark, [x + s * 0.29 * w, y, z + 0.016], [0.002, h, 0.008])
  block(f.steel, [x, y, z + 0.025], [0.017, 0.006, 0.007], 0.002)
}

function pointer(g: T.Group, name: string, x: number, y: number, z: number, size: number) {
  // A unique material prevents the batcher from welding this pointer to the dial.
  const m = new T.MeshBasicMaterial({ color: 0xff4426, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  return add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
}

function instrumentPanel(g: T.Group, f: Trim) {
  const { vinyl, seal, dark, marks, metal, steel } = f
  const pod = new T.Group()
  pod.name = 'Main instruments'
  pod.position.set(-0.32, 0.68, -0.373)
  pod.rotation.set(0, PI / 2, 0.155, 'ZXY')
  g.add(pod)
  const { block, ring, disk } = tools(pod)
  // Swept binnacle descends from the central crown to the paired lighting switches.
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.226 * a, 0.197 - 0.139 * a * a - 0.026 * a ** 8, 0.048 - 0.036 * a * a)
  }
  const side = (u: number, v: number) => {
    const p = arch(u)
    p.y = mix(-0.045, p.y, v)
    p.z = 0.002
    return p
  }
  patch(pod, 'Instrument binnacle', vinyl, 56, 14, (u, v) => {
    const p = arch(u)
    p.y -= v ** 1.47 * 0.091
    p.z = mix(p.z, -0.221, v)
    return p
  })
  patch(pod, 'Pod lining', seal, 56, 5, (u, v) => {
    const p = arch(u)
    p.y -= 0.011
    p.z *= v
    return p
  })
  patch(pod, 'Cluster surround', dark, 56, 2, side)
  sweep(pod, 'Cluster lip', vinyl, 0.009, (u) => arch(u).add(V(0, -0.003, 0)), 56)
  sweep(pod, 'Instrument visor', seal, 0.0033, (u) => arch(u).add(V(0, -0.011, -0.001)), 56)
  sweep(pod, 'Lower cluster trim', vinyl, 0.005, (u) => side(u, 0).add(V(0, 0, 0.008)), 32)
  for (const s of [-1, 1]) {
    const px = 0.22 * s
    block(vinyl, [px, -0.004, -0.056], [0.026, 0.087, 0.143], 0.012)
    block(vinyl, [s * 0.24, -0.071, -0.074], [0.164, 0.203, 0.144], 0.036)
    for (const k of [-1, 1]) {
      disk(seal, [s * 0.196, 0.007 + k * 0.018, 0.01], 0.014, 0.014)
      disk(vinyl, [s * 0.196, 0.007 + k * 0.018, 0.019], 0.011, 0.015)
      block(steel, [s * 0.196, 0.007 + k * 0.018, 0.027], [0.009, 0.004, 0.002])
    }
    for (let j = -1; j <= 1; j++) {
      block(seal, [s * 0.151, 0.021 + j * 0.018, 0.005], [0.026, 0.012, 0.006], 0.002)
      block(dark, [s * 0.151, 0.021 + j * 0.018, 0.009], [0.023, 0.009, 0.004], 0.002)
    }
    block(seal, [s * 0.184, -0.106, 0.003], [0.035, 0.063, 0.013], 0.006)
    for (const k of [-1, 1])
      block(vinyl, [s * 0.184, -0.106 + 0.014 * k, 0.011], [0.028, 0.022, 0.014], 0.004)
  }
  block(vinyl, [0, -0.107, -0.054], [0.411, 0.116, 0.141], 0.022)
  louver(pod, f, 0.254, -0.093, 0.006, 0.071, 0.079)
  disk(dark, [0.108, -0.081, 0.023], 0.028, 0.022)
  ring(vinyl, [0.108, -0.081, 0.036], 0.025, 0.003)
  disk(metal, [0.108, -0.081, 0.038], 0.017, 0.009)
  block(seal, [0.108, -0.081, 0.043], [0.023, 0.004, 0.006], 0.002, 0.58)
  const tach = new T.MeshBasicMaterial({ toneMapped: false })
  tach.name = 'Tachometer'
  tach.map = tex(512, 512, (c) => {
    c.fillStyle = '#16171d'
    c.fillRect(0, 0, 512, 512)
    c.translate(256, 256)
    c.scale(2, 2)
    dial(c, true)
  })
  const dials = [
    [-0.068, 0.053, 0.058],
    [0.068, 0.053, 0.058],
    [0, 0.122, 0.024],
  ]
  for (const [i, [x, y, r]] of dials.entries()) {
    disk(vinyl, [x, y, 0.009], r + 0.005, 0.016, 48)
    ring(seal, [x, y, 0.017], r + 0.002, 0.0037, 48)
    ring(steel, [x, y, 0.02], r + 0.001, 0.00125, 48)
    if (i === 0) add(pod, 'Tachometer', new T.CircleGeometry(r, 64), tach, x, y, 0.018)
    else mark(pod, marks, i - 1, new T.CircleGeometry(r, 48), [x, y, 0.018])
  }
  const [x, y, r] = dials[0]
  const needle = pointer(pod, 'Tachometer needle', x, y, 0.021, r)
  disk(vinyl, [x, y, 0.022], 0.0051, 0.0024)
  return (rpm: number) => {
    needle.rotation.z = 4.6 * (0.5 - Math.min(9000, Math.max(0, rpm)) / 9000)
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal } = f
  const { block } = tools(g)
  block(vinyl, [-0.512, 0.671, 0], [0.325, 0.226, 1.419], 0.061)
  block(dark, [-0.481, 0.553, 0], [0.285, 0.188, 1.372], 0.042)
  block(vinyl, [-0.53, 0.748, 0.325], [0.306, 0.104, 0.758], 0.038)
  block(vinyl, [-0.57, 0.755, -0.203], [0.174, 0.084, 0.999], 0.036)
  for (const s of [-1, 1]) {
    block(seal, [-0.583, 0.802, s * 0.31], [0.04, 0.004, 0.425])
    for (let j = -1; j <= 1; j++)
      block(vinyl, [-0.583 + j * 0.009, 0.805, s * 0.31], [0.004, 0.004, 0.417])
  }
  const glove = new T.Group()
  g.add(glove)
  glove.position.set(-0.312, 0.644, 0.42)
  glove.rotation.set(0, PI / 2, 0.138, 'ZXY')
  const { block: pad, disk } = tools(glove)
  pad(vinyl, [0, 0.094, -0.084], [0.575, 0.153, 0.206], 0.056)
  pad(seal, [0.031, 0.093, -0.066], [0.439, 0.144, 0.196], 0.036)
  pad(vinyl, [0.031, 0.093, -0.058], [0.435, 0.14, 0.196], 0.033)
  pad(dark, [0, -0.05, -0.075], [0.566, 0.148, 0.176], 0.037)
  pad(vinyl, [0.039, -0.054, -0.031], [0.421, 0.136, 0.133], 0.042)
  pad(dark, [0.169, -0.044, 0.035], [0.096, 0.043, 0.01], 0.005)
  pad(vinyl, [0.169, -0.044, 0.043], [0.054, 0.037, 0.015], 0.004)
  disk(metal, [0.169, -0.044, 0.051], 0.011, 0.004)
  pad(seal, [0.169, -0.044, 0.053], [0.003, 0.011, 0.003])
  louver(glove, f, -0.224, -0.054, 0.018, 0.076, 0.088)
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const { steel, vinyl, dark, seal, metal, red, marks } = f
  const stack = new T.Group()
  g.add(stack)
  stack.name = 'Triple gauge console'
  stack.position.set(-0.301, 0.68, 0.008)
  stack.rotation.set(0, PI / 2 + 0.111, 0.169, 'ZXY')
  const { block, disk, ring } = tools(stack)
  const centre = 0.134
  const edge = (u: number) => {
    const t = u * 2 - 1
    return V(0.146 * t, centre + 0.041 - 0.0062 * Math.cos(6 * PI * u) - 0.018 * t ** 16, 0.066)
  }
  const fascia = (u: number, v: number) => {
    const p = edge(u)
    p.y = mix(-0.101, p.y, v)
    p.z = 0.037 + 0.031 * smooth(0.05, 0.165, p.y)
    return p
  }
  patch(stack, 'Centre panel', vinyl, 62, 28, fascia)
  patch(stack, 'Instrument crest', vinyl, 62, 14, (u, v) => {
    const p = edge(u)
    p.z -= 0.309 * v
    p.y = mix(p.y, 0.159, v) - 0.024 * v * v
    return p
  })
  for (const s of [0, 1]) {
    patch(stack, 'Console cheeks', vinyl, 27, 2, (u, v) => fascia(s, u).add(V(0, 0, -v * 0.245)))
    sweep(stack, 'Trim', vinyl, 0.008, (u) => fascia(s, u), 28)
  }
  sweep(stack, 'Gauge brow', vinyl, 0.0062, edge, 58)
  let turbo!: T.Mesh
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.095
    const y = centre
    disk(seal, [x, y, 0.059], 0.039, 0.022, 48)
    ring(vinyl, [x, y, 0.069], 0.04, 0.006, 48)
    ring(steel, [x, y, 0.071], 0.034, 0.0014, 48)
    ring(dark, [x, y, 0.073], 0.032, 0.0026, 48)
    mark(stack, marks, i + 2, new T.CircleGeometry(0.031, 48), [x, y, 0.071])
    if (i === 2) turbo = pointer(stack, 'Boost needle', x, y, 0.073, 0.032)
    disk(vinyl, [x, y, 0.074], 0.003, 0.003)
  }
  for (const s of [-1, 1]) louver(stack, f, s * 0.054, 0.043, 0.038, 0.096, 0.065)
  block(dark, [0.119, 0.045, 0.042], [0.023, 0.061, 0.018], 0.005)
  block(red, [0.119, 0.048, 0.052], [0.016, 0.022, 0.006], 0.003)
  block(seal, [0, -0.049, 0.038], [0.222, 0.085, 0.018], 0.008)
  block(dark, [0, -0.049, 0.049], [0.208, 0.079, 0.012], 0.006)
  block(seal, [0, -0.046, 0.055], [0.102, 0.055, 0.008], 0.004)
  mark(stack, marks, 7, new T.PlaneGeometry(0.097, 0.027), [0, -0.046, 0.06])
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const y = -0.048 + 0.022 * j
      block(vinyl, [s * 0.079, y, 0.057], [0.043, 0.02, 0.012], 0.004)
      for (const k of [-1, 1]) block(metal, [s * 0.079 + k * 0.008, y, 0.064], [0.009, 0.003, 0.002])
    }
    block(s === 1 ? red : metal, [s * 0.079, -0.012, 0.059], [0.007, 0.003, 0.002])
  }

  block(vinyl, [0, -0.119, -0.027], [0.293, 0.057, 0.13], 0.012)
  block(seal, [0, -0.101, 0.037], [0.282, 0.003, 0.005])
  const audio = new T.Group()
  g.add(audio)
  audio.position.set(-0.209, 0.516, 0.005)
  audio.rotation.set(0, PI / 2 + 0.083, 0.611, 'ZXY')
  const unit = tools(audio)
  unit.block(vinyl, [0, 0, -0.09], [0.278, 0.146, 0.233], 0.023)
  unit.block(seal, [0, 0, 0.026], [0.201, 0.115, 0.008], 0.004)
  unit.block(steel, [0, 0.024, 0.032], [0.192, 0.052, 0.009], 0.004)
  unit.block(dark, [0, -0.026, 0.032], [0.19, 0.046, 0.01], 0.003)
  unit.block(seal, [0, -0.026, 0.038], [0.173, 0.035, 0.004], 0.002)
  unit.disk(steel, [-0.071, 0.024, 0.042], 0.015, 0.021)
  unit.ring(metal, [-0.071, 0.024, 0.052], 0.014, 0.0012)
  mark(audio, marks, 6, new T.PlaneGeometry(0.108, 0.02), [0.008, 0.031, 0.037])
  for (let i = 0; i < 7; i++) {
    unit.block(dark, [-0.044 + 0.019 * i, 0.011, 0.04], [0.016, 0.011, 0.008], 0.002)
    unit.block(metal, [-0.044 + 0.019 * i, 0.011, 0.045], [0.006, 0.0015, 0.002])
  }
  return (rpm: number) => {
    turbo.rotation.z = 1.4 - 2.88 * smooth(850, 6100, rpm)
  }
}
function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal, marks } = f
  const { block, line } = tools(g)
  block(dark, [0.174, 0.274, 0], [1.197, 0.172, 0.224], 0.039)
  block(vinyl, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(vinyl, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)

  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.022)
  lever.rotation.x = -PI / 2
  lever.scale.z = 0.821
  const { ring, disk } = tools(lever)
  tools(lever).block(dark, [0, 0, 0], [0.154, 0.154, 0.017], 0.008)
  tools(lever).block(seal, [0, 0, 0.006], [0.141, 0.141, 0.009], 0.004)
  patch(lever, 'Shift gaiter', vinyl, 38, 23, (u, v) => {
    const a = u * PI * 2
    const r = 0.071 - 0.057 * v + 0.007 * Math.sin(PI * v) * Math.cos(6 * a + v * 3)
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.516, 1, v)
    return V(rounded(Math.cos(a)) * r, rounded(Math.sin(a)) * r, 0.11 * v)
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.019, 0.002, 28)
  oval(lever, 'Six speed knob', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.041, 26)
  disk(metal, [0, 0, 0.194], 0.018, 0.009)
  mark(lever, marks, 5, new T.CircleGeometry(0.017, 32), [0, 0, 0.199]).rotation.z = PI / 2

  const plate = tools(g)
  block(dark, [0.163, 0.441, -0.034], [0.112, 0.019, 0.109], 0.008)
  block(vinyl, [0.163, 0.451, -0.034], [0.101, 0.012, 0.101], 0.005)
  block(seal, [0.154, 0.442, 0.068], [0.112, 0.018, 0.051], 0.008)
  plate.disk(steel, [0.132, 0.454, 0.068], 0.021, 0.01).rotation.x = PI / 2
  plate.disk(dark, [0.132, 0.468, 0.068], 0.014, 0.029).rotation.x = PI / 2
  plate.ring(metal, [0.132, 0.48, 0.068], 0.013, 0.0017, 22).rotation.x = PI / 2
  block(vinyl, [0.191, 0.452, 0.068], [0.031, 0.011, 0.028], 0.004)
  block(metal, [0.19, 0.459, 0.069], [0.003, 0.002, 0.018])
  block(dark, [0.35, 0.432, 0], [0.271, 0.065, 0.198], 0.021)
  block(vinyl, [0.349, 0.461, 0], [0.268, 0.059, 0.202], 0.023)
  for (const s of [-1, 1])
    line(
      steel,
      0.0015,
      [
        [0.231, 0.486, 0.088 * s],
        [0.464, 0.486, 0.088 * s],
      ],
      1,
    )
  block(seal, [0.142, 0.375, -0.119], [0.223, 0.059, 0.061], 0.014)
  line(dark, 0.017, [
    [0.19, 0.39, -0.126],
    [0.085, 0.475, -0.127],
    [0.037, 0.5, -0.122],
  ])
  line(
    vinyl,
    0.019,
    [
      [0.037, 0.5, -0.122],
      [-0.063, 0.585, -0.115],
    ],
    1,
  )
  line(
    steel,
    0.0016,
    [
      [0.039, 0.515, -0.132],
      [-0.058, 0.598, -0.127],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [-0.063, 0.585, -0.115],
      [-0.081, 0.599, -0.114],
    ],
    1,
  )
}

function rearBench(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.scale.set(0.974, 0.925, 1)
  g.position.set(0, -0.059, 0)
  const { cloth, suede, dark, vinyl, seal, carpet, red } = f
  const { block } = tools(g)
  block(carpet, [0.834, 0.326, 0], [0.377, 0.148, 1.181], 0.026)
  block(suede, [0.852, 0.424, 0], [0.417, 0.091, 1.105], 0.037, -0.095)
  block(vinyl, [1.026, 0.685, 0], [0.122, 0.455, 1.081], 0.023, -0.17)
  block(cloth, [0.95, 0.656, 0], [0.136, 0.464, 0.208], 0.039, -0.23)
  for (const side of [-1, 1]) {
    const z = 0.312 * side
    block(cloth, [0.793, 0.448, z], [0.359, 0.103, 0.447], 0.045, -0.112)
    block(cloth, [0.944, 0.683, z], [0.131, 0.475, 0.464], 0.047, -0.226)
    block(suede, [0.956, 0.931, z], [0.14, 0.101, 0.334], 0.041, -0.205)
    const cushion = (u: number, v: number) =>
      V(0.646 + 0.233 * v, 0.521 - 0.027 * v + 0.006 * Math.sin(PI * 4 * v) ** 2, z + 0.31 * (u - 0.5))
    const back = (u: number, v: number) =>
      V(0.821 + 0.09 * v - 0.007 * Math.sin(PI * 5 * v) ** 2, 0.494 + 0.366 * v, z + 0.31 * (u - 0.5))
    patch(g, 'Rear cushion', suede, 5, 33, cushion)
    patch(g, 'Rear backrest', suede, 5, 33, back)
    for (const k of [0, 1]) {
      patch(g, 'Binding', suede, 33, 2, (u, v) => cushion(k, u).add(V(0, -0.031 * v, 0)))
      patch(g, 'Binding', suede, 4, 1, (u, v) => cushion(u, k).add(V(0, -v * 0.042, 0)))
      patch(g, 'Binding', suede, 4, 1, (u, v) => back(u, k).add(V(v * 0.032, 0, 0)))
      patch(g, 'Binding', suede, 33, 2, (u, v) => back(k, u).add(V(0.027 * v, 0, 0)))
      sweep(g, 'Piping', dark, 0.002, (u) => back(k, u), 32)
      sweep(g, 'Piping', dark, 0.002, (u) => cushion(k, u), 32)
    }
    block(seal, [0.772, 0.517, z - 0.167 * side], [0.046, 0.053, 0.036], 0.007)
    block(red, [0.772, 0.542, z - 0.167 * side], [0.038, 0.009, 0.027], 0.003)
    block(vinyl, [0.926, 0.58, side * 0.585], [0.237, 0.649, 0.097], 0.026)
    block(dark, [0.944, 0.91, side * 0.586], [0.286, 0.037, 0.184], 0.015)
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { carpet, red, dark, seal, steel } = trim
  const { block, line } = tools(body)
  block(carpet, [0.282, 0.166, 0], [1.631, 0.019, 1.44])
  block(carpet, [-0.522, 0.424, 0], [0.035, 0.497, 1.361], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [0.061, 0.223, z(0.716)], [1.235, 0.09, 0.035], 0.013)
    block(seal, [-0.267, 0.181, z(0.37)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.265, 0.187, z(0.37)], [0.408, 0.006, 0.452], 0.003)
    bucket(body, trim, z(0.373))
    patch(body, 'Belt', seal, 2, 18, (u, v) =>
      V(
        0.729 - 0.31 * v ** 1.85,
        0.846 - 0.605 * v,
        z(0.634 + 0.049 * (u - 0.5) + 0.034 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.74, 0.846, z(0.62)], [0.059, 0.055, 0.154], 0.012)
    block(steel, [0.707, 0.84, z(0.622)], [0.009, 0.014, 0.078], 0.003)
    block(dark, [0.425, 0.264, z(0.647)], [0.058, 0.087, 0.078], 0.008)
    block(steel, [0.232, 0.361, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.249, 0.42, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.259, 0.452, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = -0.369 + k * 0.094,
      gas = k === -1
    const height = gas ? 0.111 : 0.072,
      width = gas ? 0.045 : 0.06
    line(dark, 0.008, [
      [-0.43, 0.309, z],
      [-0.48, 0.409, z],
      [-0.431, 0.541, z],
    ])
    block(dark, [-0.424, 0.308, z], [0.015, height, width], 0.005, 0.235)
    for (const i of gas ? [-3, -2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2])
      block(
        steel,
        [-0.416 - i * 0.00345, 0.309 + i * 0.014, z],
        [0.004, 0.004, width - 0.01],
        0.002,
        0.235,
      )
  }
  rearBench(body, trim)
  const setRpm = dashboard(body, trim)
  const controls = steering(trim)
  const setBoost = centreStack(body, trim)
  consoleTrim(body, trim)
  const update = (rpm: number) => {
    setRpm(rpm)
    setBoost(rpm)
  }
  update(850)
  return { setDisplay: update, ...controls }
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const vinyl = mat(0x363842, 0.023, 0.491)
  vinyl.name = 'Door upholstery'
  const cloth = mat(0x444656, 0.01, 0.845)
  cloth.name = 'Door insert'
  const red = mat(0xcd2321, 0.06, 0.49)
  red.emissive.setHex(0x6a0301)
  red.name = 'Door reflector'
  const z = (q: number) => q * s
  const card = (u: number, v: number, depth = 0.738) => {
    const k = Math.sin(PI * v)
    return V(
      mix(-0.534 - 0.064 * k - 0.032 * v, 0.464 + 0.073 * k + 0.133 * v, u),
      mix(0.309, 0.828 + 0.037 * u, v),
      z(depth),
    )
  }
  patch(parent, 'Door card', vinyl, 16, 30, card, s > 0)
  patch(parent, 'Backing', dark, 10, 30, (u, v) => card(u, v, 0.769), s < 0)
  for (const k of [0, 1]) {
    patch(parent, 'Trim edge', vinyl, 30, 1, (u, v) => card(k, u, 0.738 + 0.031 * v))
    patch(parent, 'Trim edge', vinyl, 16, 1, (u, v) => card(u, k, 0.738 + 0.031 * v))
  }
  block(vinyl, [0.013, 0.807, z(0.742)], [1.183, 0.085, 0.049], 0.023, 0.035)
  block(seal, [0.013, 0.848, z(0.745)], [1.183, 0.014, 0.024], 0.006, 0.035)
  // Cloth panel with a raised piped border and tapered ends.
  const insert = (u: number, v: number) => {
    const w = Math.sin(PI * v)
    const x = mix(-0.143 - 0.039 * w, 0.363 + 0.109 * v + 0.039 * w, u)
    return V(x, 0.625 + 0.126 * v + 0.02 * u, z(0.714 - 0.01 * w * Math.sin(PI * u)))
  }
  patch(parent, 'Door inlay', cloth, 35, 22, insert)
  for (const k of [0, 1])
    for (const point of [(t: number) => insert(k, t), (t: number) => insert(t, k)]) {
      sweep(parent, 'Piped border', dark, 0.0045, point, 24)
      patch(parent, 'Inlay edge', vinyl, 24, 2, (u, v) => point(u).add(V(0, 0, z(0.029 * v))))
    }
  for (let i = 1; i < 16; i++) sweep(parent, 'Inlay weave', vinyl, 0.00082, (u) => insert(u, i / 16), 12)
  block(vinyl, [0.124, 0.497, z(0.712)], [0.771, 0.099, 0.099], 0.04, 0.021)
  block(dark, [0.114, 0.541, z(0.702)], [0.468, 0.025, 0.042], 0.012, 0.019)
  block(vinyl, [-0.336, 0.54, z(0.713)], [0.217, 0.116, 0.085], 0.029, -0.083)
  block(seal, [-0.341, 0.555, z(0.668)], [0.139, 0.06, 0.012], 0.006, -0.083)
  for (const k of s < 0 ? [-1, 0, 1] : [0]) {
    block(vinyl, [-0.341 + 0.043 * k, 0.555 - 0.003 * k, z(0.659)], [0.036, 0.031, 0.015], 0.006)
    block(chrome, [-0.341 + 0.043 * k, 0.564 - 0.003 * k, z(0.649)], [0.017, 0.002, 0.004])
  }
  line(vinyl, 0.022, [
    [-0.24, 0.688, z(0.715)],
    [-0.241, 0.632, z(0.669)],
    [-0.189, 0.527, z(0.663)],
    [-0.169, 0.488, z(0.691)],
  ])
  block(dark, [-0.301, 0.679, z(0.722)], [0.226, 0.098, 0.048], 0.022)
  block(seal, [-0.302, 0.678, z(0.696)], [0.205, 0.08, 0.017], 0.008)
  block(vinyl, [-0.287, 0.672, z(0.679)], [0.11, 0.021, 0.026], 0.008, -0.084)
  block(vinyl, [-0.237, 0.68, z(0.686)], [0.025, 0.047, 0.036], 0.008)
  block(red, [-0.367, 0.677, z(0.684)], [0.011, 0.037, 0.009], 0.003)
  block(dark, [0.072, 0.376, z(0.72)], [0.773, 0.096, 0.047], 0.018, 0.031)
  block(vinyl, [0.073, 0.364, z(0.702)], [0.766, 0.085, 0.036], 0.017, 0.031)
  block(seal, [0.35, 0.434, z(0.717)], [0.101, 0.047, 0.014], 0.006)
  block(red, [0.35, 0.434, z(0.709)], [0.092, 0.04, 0.008], 0.004)
  disk(dark, [-0.403, 0.405, z(0.721)], 0.098, 0.042, 48)
  ring(vinyl, [-0.403, 0.405, z(0.699)], 0.092, 0.006, 44)
  disk(cloth, [-0.403, 0.405, z(0.698)], 0.088, 0.011, 44)
  for (let j = -13; j <= 13; j++) {
    const h = j * 0.0062
    block(vinyl, [-0.403, 0.405 + h, z(0.691)], [2 * Math.sqrt(0.086 ** 2 - h * h), 0.0029, 0.003])
  }
}
