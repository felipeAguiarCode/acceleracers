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

// The domestic Silvia's pale instruments use a shallow 220-degree sweep.
const sweepAngle = 3.84
function gauges() {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'Tachometer'
  m.map = tex(2048, 640, (c) => {
    c.fillStyle = '#191b21'
    c.fillRect(0, 0, 2048, 640)
    const { print, radial, pivot } = printing(c)
    c.translate(1024, 320)
    c.scale(5, 5)
    c.save()
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * 52, 0)
      for (let k = 0; k <= 90; k++) {
        const a = sweepAngle * (k / 90 - 0.5)
        const major = k % 10 === 0
        radial(a, major ? 40 : k % 5 === 0 ? 43 : 44, 48, major ? 1.33 : k % 5 === 0 ? 0.78 : 0.35)
        if (major) print(String(side < 0 ? k * 2 : k / 10), 35 * Math.sin(a), -35 * Math.cos(a), 6.9)
      }
      if (side < 0) {
        print('km/h', 0, -18, 5.8)
        for (const [i, d] of [...'004138  0018'].entries()) {
          if (d === ' ') continue
          const x = (i - 5.5) * 5.3
          c.fillStyle = i === 11 ? '#c4c4ba' : '#080a0e'
          c.fillRect(x - 2.45, 22, 5, 7.5)
          print(d, x, 26, 5.9, i === 11 ? '#000' : '#d2d2c8')
        }
        radial(-sweepAngle / 2, -1, 47, 1.8)
      } else {
        c.lineWidth = 1.95
        c.strokeStyle = scarlet
        c.beginPath()
        c.arc(0, 0, 42, sweepAngle * (7.5 / 9 - 0.5) - PI / 2, sweepAngle / 2 - PI / 2)
        c.stroke()
        print('x1000r/min', 0, -18, 5.5)
        c.fillStyle = '#080a0e'
        c.fillRect(-30, 22, 28, 8)
        print(' 1:13', -16, 26, 6.7, '#a2eccc')
        print('PUSH', 14, 24, 3.4)
        print('RESET', 14, 28, 3.4)
      }
      c.scale(0.49, 0.49)
      pivot()
      c.restore()
      c.save()
      c.translate(side * 145, 4)
      for (let j = 0; j <= 8; j++) {
        radial(
          side * (-1.59 + 0.18 * j),
          j % 4 ? 31 : 27,
          33,
          j % 4 ? 0.68 : 1.23,
          (side < 0 ? j < 2 : j > 6) ? scarlet : silver,
        )
      }
      print(side < 0 ? 'E' : 'C', side * -21, 1, 7)
      print(side < 0 ? 'F' : 'H', side * -1, -20, 7)
      radial(side < 0 ? 0.64 : -0.96, -2, 31, 1.65)
      print(side < 0 ? 'FUEL' : 'TEMP', 0, 10, 4.2)
      const legends = side < 0 ? ['ABS', 'BELT', 'OIL'] : ['HICAS', 'BRAKE', '(!)']
      for (const [i, t] of legends.entries()) {
        const x = (i - 1) * 21
        c.fillStyle = '#101217'
        c.fillRect(x - 10, 16, 20, 10)
        print(t, x, 21, 4.15, '#938889')
      }
      c.scale(0.45, 0.45)
      pivot()
      c.restore()
    }
    c.restore()
  })
  return m
}

function legend(
  g: T.Group,
  name: string,
  size: [number, number],
  pos: XYZ,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = name
  m.map = tex(512, 256, draw)
  return add(g, name, new T.PlaneGeometry(...size), m, ...pos)
}
function weave() {
  const t = tex(512, 512, (c) => {
    c.fillStyle = '#696975'
    c.fillRect(0, 0, 512, 512)
    let k = 313
    for (let y = 0; y < 156; y++)
      for (let x = 0; x < 126; x++) {
        k = (k * 16807) % 2147483647
        const l = (x + y + Math.floor(y / 9)) % 12
        c.fillStyle = ['#858690', '#a4a3aa', '#696978', '#484952', '#787880', '#505261', '#97979f'][
          l < 2 ? 6 : k % 6
        ]
        c.fillRect(x * 4.1, y * 3.32 + (x % 2) * 1.5, 3.33, 2.96)
      }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
function getTrim(f: Finish) {
  const vinyl = mat(0x303039, 0.043, 0.49)
  vinyl.name = 'Dash vinyl'
  const steel = mat(0x61636b, 0.242, 0.435)
  steel.name = 'Gunmetal fascia'
  const metal = mat(0xa7adb4, 0.655, 0.334)
  metal.name = 'Satin alloy'
  const suede = mat(0x666773, 0.019, 0.904)
  suede.name = 'Grey velour'
  const cloth = mat(0xffffff, 0.015, 0.87)
  cloth.name = 'Woven cloth'

  cloth.map = weave()
  cloth.map.repeat.set(1, 3.6)
  const red = mat(0xc42126, 0.055, 0.52)
  red.name = 'Belt latch'
  const carpet = mat(0x34343c, 0.026, 0.903)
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
  [0.67, 0.36, 0.446, 0.219, 0.077],
  [0.77, 0.384, 0.546, 0.21, 0.075],
  [0.87, 0.414, 0.644, 0.199, 0.076],
  [0.98, 0.443, 0.748, 0.172, 0.062],
  [1.078, 0.459, 0.845, 0.173, 0.04],
  [1.102, 0.478, 0.865, 0.17, 0.02],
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
    const ribs = cross * (0.018 - 0.003 * Math.cos((t * PI) / 0.247) ** 14)
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.035, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.675
  patch(g, 'Patterned cloth', cloth, 18, 111, (u, v) => face(v * end, (2 * u - 1) * band))
  patch(g, 'Seat shell', suede, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.247, 0.494, 0.741])
    sweep(g, 'Pleat', suede, 0.00071, (u) => face(t, (u * 2 - 1) * band), 16)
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
    const y = 0.895 + 0.158 * v
    return V(
      0.493 + 0.022 * v - 0.069 * width * round(Math.cos(a)) - 0.016 * Math.sin(a) ** 2,
      y,
      z + 0.135 * width * round(Math.sin(a)),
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
  const { vinyl, dark, steel, seal } = f
  const wheel = new T.Group()
  const column = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, line } = tools(column)
  const { ring } = tools(wheel)
  disk(seal, [0, 0, -0.135], 0.057, 0.272, 32)
  for (let j = 0; j < 6; j++) disk(vinyl, [0, 0, -0.093 + j * 0.007], 0.058, 0.005)

  // Single moulded pad with the wide lower spoke and concave thumb rests.
  add(wheel, 'Urethane rim', new T.TorusGeometry(0.169, 0.0145, 16, 96), vinyl, 0, 0, 0.021)
  ring(dark, [0, 0, 0.013], 0.157, 0.001, 88)
  const shape = new T.Shape()
  shape.moveTo(0, 0.042)
  shape.bezierCurveTo(0.063, 0.042, 0.108, -0.059, 0.163, 0.002)
  shape.lineTo(0.149, -0.077)
  shape.bezierCurveTo(0.134, -0.025, 0.008, -0.022, 0.028, -0.126)
  shape.quadraticCurveTo(0.033, -0.151, 0.067, -0.152)
  shape.quadraticCurveTo(0, -0.178, -0.067, -0.152)
  shape.quadraticCurveTo(-0.033, -0.151, -0.028, -0.126)
  shape.bezierCurveTo(-0.008, -0.022, -0.134, -0.025, -0.149, -0.077)
  shape.lineTo(-0.163, 0.002)
  shape.bezierCurveTo(-0.108, -0.059, -0.063, 0.042, 0, 0.042)
  shape.closePath()
  add(
    wheel,
    'Three spoke centre',
    new T.ExtrudeGeometry(shape, {
      depth: 0.011,
      bevelThickness: 0.013,
      bevelSize: 0.007,
      bevelSegments: 5,
      curveSegments: 15,
    }),
    vinyl,
    0,
    0,
    0.011,
  )
  const hub = tools(wheel)
  hub.disk(dark, [0, -0.006, 0.034], 0.044, 0.005, 56)
  hub.disk(vinyl, [0, -0.006, 0.036], 0.0426, 0.006, 56)
  const nameplate = legend(wheel, 'Silvia horn pad', [0.067, 0.0335], [0, -0.012, 0.0394], (c) => {
    c.fillStyle = '#ebe5ce'
    c.save()
    c.translate(256, 128)
    c.scale(1.57, 0.86)
    c.transform(1, 0, -0.23, 1, 0, 0)
    c.font = '900 82px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('SILVIA', 0, 0)
    c.restore()
  })

  ;(nameplate.material as T.MeshBasicMaterial).alphaTest = 0.35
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
    const cap = tools(column)
    const barrel = cap.disk(vinyl, [s * 0.181, 0.053, -0.072], 0.014, 0.007)
    barrel.rotation.y = s * PI * 0.438
    barrel.rotation.x = -0.161
    const lever = legend(
      column,
      s > 0 ? 'Headlights' : 'Wipers',
      [0.044, 0.015],
      [s * 0.153, 0.048, -0.062],
      (c) => {
        const { print } = printing(c)
        print(s > 0 ? '◁  ↔  ▷' : 'INT   LOW', 255, 68, 77)
        print(s > 0 ? 'OFF     ON' : 'OFF   HIGH', 255, 181, 72)
      },
    )
    ;(lever.material as T.MeshBasicMaterial).alphaTest = 0.25
    lever.rotation.set(0, -s * 0.199, s * 0.16, 'ZXY')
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
  const m = new T.MeshBasicMaterial({ color: 0xfff7ce, toneMapped: false, side: T.DoubleSide })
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

  pod.position.set(-0.337, 0.653, -0.358)
  pod.rotation.set(0, PI / 2, 0.171, 'ZXY')
  g.add(pod)
  const { block, ring, disk } = tools(pod)
  // A flattened visor runs continuously into the padded dashboard.
  const roof = (u: number, v: number) => {
    const a = u * 2 - 1
    const w = 0.219 - 0.021 * v
    const y = 0.127 - 0.032 * a * a - 0.105 * a ** 8
    return V(a * w, mix(y, 0.029 - 0.04 * a * a, v), mix(0.061 - 0.027 * a * a, -0.261, v))
  }
  patch(pod, 'Cluster hood', vinyl, 68, 22, roof)
  patch(pod, 'Inner visor', dark, 68, 9, (u, v) => roof(u, 0.195 * v).add(V(0, -0.01, 0)))
  patch(pod, 'Binnacle', seal, 68, 2, (u, v) => {
    const p = roof(u, 0)
    return V(p.x, mix(-0.056, p.y, v), 0)
  })
  sweep(pod, 'Visor edge', vinyl, 0.006, (u) => roof(u, 0), 68)
  sweep(pod, 'Visor shadow', dark, 0.003, (u) => roof(u, 0).add(V(0, -0.009, 0)), 68)
  block(vinyl, [0, -0.122, -0.015], [0.447, 0.133, 0.134], 0.019)
  block(dark, [0, -0.058, 0.03], [0.411, 0.015, 0.075], 0.007)
  for (const j of [-1, 1]) {
    block(vinyl, [j * 0.202, -0.042, -0.028], [0.033, 0.084, 0.122], 0.011)
    block(dark, [j * 0.091, -0.086, 0.042], [0.061, 0.059, 0.039], 0.006)
    for (let i = -2; i <= 2; i++)
      block(vinyl, [j * 0.091, -0.086 + i * 0.009, 0.065], [0.052, 0.002, 0.014], 0.001)
    for (let i = 0; i < 2; i++)
      block(vinyl, [j * 0.091 + (i - 0.5) * 0.028, -0.086, 0.062], [0.003, 0.051, 0.011], 0.001)
    block(seal, [j * 0.19, -0.095, 0.056], [0.031, 0.074, 0.021], 0.007)
    for (const k of [-1, 1])
      block(vinyl, [j * 0.19, -0.095 + k * 0.016, 0.067], [0.025, 0.03, 0.012], 0.005)
    if (j < 0) disk(f.red, [j * 0.19, -0.074, 0.075], 0.009, 0.006, 18)
    disk(vinyl, [j < 0 ? -0.001 : 0.085, -0.031, 0.013], 0.003, 0.019)
    disk(dark, [j < 0 ? -0.001 : 0.085, -0.031, 0.024], 0.004, 0.005)
  }
  add(pod, 'Meter panel', new T.PlaneGeometry(0.398, 0.124), marks, 0, 0.004, 0.002)
  const needle = pointer(pod, 'Tachometer needle', 0.05053, 0.004, 0.006, 0.0518)
  disk(vinyl, [0.05053, 0.004, 0.007], 0.0058, 0.003)
  disk(vinyl, [-0.05053, 0.004, 0.007], 0.0058, 0.003)
  disk(dark, [0.133, -0.111, 0.061], 0.024, 0.016)
  ring(metal, [0.133, -0.111, 0.071], 0.017, 0.002)
  disk(steel, [0.133, -0.111, 0.072], 0.016, 0.008)
  block(seal, [0.133, -0.111, 0.077], [0.019, 0.003, 0.004], 0.001, 0.65)
  return (rpm: number) => {
    needle.rotation.z = sweepAngle * (0.5 - Math.min(9000, Math.max(0, rpm)) / 9000)
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, steel, cloth } = f
  const { block } = tools(g)
  block(vinyl, [-0.532, 0.64, 0], [0.337, 0.199, 1.379], 0.049)
  block(dark, [-0.485, 0.524, 0], [0.313, 0.179, 1.325], 0.04)
  block(vinyl, [-0.504, 0.693, 0.284], [0.36, 0.129, 0.803], 0.057)
  block(vinyl, [-0.568, 0.697, -0.245], [0.221, 0.091, 0.879], 0.04)
  for (const j of [-1, 1]) {
    block(seal, [-0.588, 0.761, j * 0.316], [0.035, 0.005, 0.416], 0.002)
    for (let k = -1; k <= 1; k++)
      block(vinyl, [-0.588 + k * 0.008, 0.764, j * 0.316], [0.004, 0.005, 0.414], 0.002)
    block(vinyl, [-0.59, 0.731, j * 0.316], [0.177, 0.062, 0.53], 0.029)
  }
  const ga = new T.Group()
  g.add(ga)
  ga.position.set(-0.323, 0.601, 0.395)
  ga.rotation.set(0, PI / 2, 0.142, 'ZXY')
  const { block: pad, disk } = tools(ga)
  pad(vinyl, [0, 0.059, -0.055], [0.574, 0.153, 0.141], 0.052)
  pad(seal, [0.027, -0.065, -0.032], [0.444, 0.14, 0.15], 0.036)
  pad(cloth, [0.027, -0.065, -0.025], [0.434, 0.131, 0.15], 0.033)
  pad(dark, [0.016, -0.041, 0.05], [0.097, 0.035, 0.021], 0.012)
  pad(vinyl, [0.016, -0.044, 0.057], [0.078, 0.025, 0.014], 0.006)
  disk(steel, [0.092, -0.045, 0.056], 0.011, 0.005)
  pad(seal, [0.092, -0.045, 0.059], [0.002, 0.011, 0.003])
  for (const side of [-1, 1]) {
    const pod = new T.Group()
    g.add(pod)
    pod.position.set(-0.331, 0.628, 0.631 * side)
    pod.rotation.set(0, PI / 2 - side * 0.18, 0.109, 'ZXY')
    tools(pod).block(vinyl, [0, 0, -0.045], [0.114, 0.177, 0.109], 0.038)
    louver(pod, f, 0, 0, 0.013, 0.058, 0.089)
  }
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const { vinyl, steel, seal, dark, metal } = f
  const a = new T.Group()
  a.position.set(-0.301, 0.611, 0.009)
  a.rotation.set(0, PI / 2 + 0.059, 0.21, 'ZXY')
  g.add(a)
  const { block, ring, disk } = tools(a)
  block(vinyl, [0, -0.023, -0.077], [0.279, 0.301, 0.149], 0.025)
  block(vinyl, [0, 0.055, -0.084], [0.272, 0.154, 0.165], 0.039)
  for (const j of [-1, 1]) louver(a, f, j * 0.057, 0.059, 0.004, 0.103, 0.064)
  block(metal, [0, 0.058, 0.015], [0.004, 0.044, 0.005], 0.002)
  block(seal, [0, -0.111, -0.017], [0.248, 0.246, 0.044], 0.018)
  block(steel, [0, -0.113, -0.023], [0.244, 0.249, 0.06], 0.018)
  // Analogue climate levers, cassette deck and storage pocket.
  block(dark, [0, -0.041, 0.007], [0.193, 0.072, 0.019], 0.008)
  const climate = legend(a, 'Climate controls', [0.184, 0.061], [0, -0.041, 0.018], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#15161b'
    c.fillRect(0, 0, 512, 256)
    for (const [j, txt] of ['VENT', 'B/L', 'FOOT', 'HEAT', 'DEF', 'REC', 'A/C'].entries()) {
      const x = 11 + j * 69 + (j > 4 ? 12 : 0)
      c.fillStyle = '#373941'
      c.fillRect(x, 12, 61, 92)
      print(txt, x + 31, 61, 16)
      c.fillStyle = j === 1 || j === 6 ? '#eab95e' : '#15191c'
      c.fillRect(x + 22, 20, 17, 12)
    }
    c.fillStyle = '#4aafdd'
    c.fillRect(19, 126, 109, 18)
    c.fillStyle = '#ee5942'
    c.fillRect(128, 126, 109, 18)
    print('OFF   1   2   3   4   MAX', 371, 137, 18)
    for (let i = 0; i < 2; i++) {
      c.fillStyle = '#050509'
      c.fillRect(i * 248 + 20, 169, 217, 39)
      c.fillStyle = '#767681'
      c.fillRect(i * 248 + 20, 206, 217, 3)
    }
  })
  climate.name = 'Ventilation'
  for (const j of [-1, 1]) {
    block(vinyl, [j * 0.044 - 0.012, -0.056, 0.025], [0.012, 0.016, 0.02], 0.004)
    block(metal, [j * 0.044 - 0.012, -0.056, 0.036], [0.002, 0.009, 0.002])
  }
  block(seal, [0, -0.137, 0.009], [0.212, 0.116, 0.022], 0.008)
  block(vinyl, [0, -0.107, 0.019], [0.204, 0.053, 0.009], 0.004)
  block(dark, [0, -0.107, 0.025], [0.198, 0.048, 0.008], 0.003)
  block(seal, [0, -0.165, 0.02], [0.191, 0.046, 0.009], 0.004)
  block(steel, [0, -0.184, 0.023], [0.195, 0.005, 0.012], 0.002)
  legend(a, 'FM cassette', [0.131, 0.026], [0, -0.099, 0.03], (c) => {
    c.fillStyle = '#0b0f13'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.36)
    const { print } = printing(c)
    print('NISSAN', 102, 94, 48)
    print('FM  80.0  ST', 351, 94, 48, '#acc8b6')
  })
  for (const j of [-1, 1]) {
    disk(steel, [j * 0.082, -0.106, 0.035], 0.014, 0.016)
    ring(metal, [j * 0.082, -0.106, 0.042], 0.011, 0.00079)
    block(metal, [j * 0.082, -0.098, 0.044], [0.0017, 0.005, 0.002])
  }
  for (let i = -3; i <= 3; i++) {
    block(steel, [i * 0.0185, -0.12, 0.032], [0.016, 0.011, 0.008], 0.002)
    block(metal, [i * 0.0185, -0.12, 0.036], [0.005, 0.0014, 0.002])
  }
  block(vinyl, [0, -0.211, -0.041], [0.251, 0.034, 0.128], 0.011)
}
function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal } = f
  const { block, line } = tools(g)
  block(dark, [0.174, 0.274, 0], [1.197, 0.172, 0.224], 0.039)
  block(vinyl, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(vinyl, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)

  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.022)
  lever.rotation.x = -PI / 2
  lever.scale.z = 0.83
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
  oval(lever, 'Five speed gear lever', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.039, 26)
  disk(vinyl, [0, 0, 0.194], 0.018, 0.009)

  const shift = legend(lever, '5MT shift pattern', [0.025, 0.025], [0, 0, 0.2007], (c) => {
    c.scale(2, 1)
    const { print } = printing(c)
    for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(t, 55 + (i % 3) * 73, i > 2 ? 210 : 46, 43)
    c.fillStyle = silver
    for (const x of [55, 128, 201]) c.fillRect(x - 3, 78, 6, 101)
    c.fillRect(55, 125, 146, 6)
  })
  shift.rotation.z = PI / 2
  ;(shift.material as T.MeshBasicMaterial).alphaTest = 0.35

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
  g.scale.set(1.063, 0.925, 1.045)
  g.position.set(0.046, -0.024, 0)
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
    patch(g, 'Rear cushion', cloth, 5, 33, cushion)
    patch(g, 'Rear backrest', cloth, 5, 33, back)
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
    block(vinyl, [0.926, 0.676, side * 0.548], [0.237, 0.449, 0.059], 0.017)
    block(dark, [0.944, 0.91, side * 0.586], [0.286, 0.037, 0.184], 0.015)
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { carpet, red, dark, seal, steel } = trim
  const { block, line } = tools(body)

  const seats = new T.Group()
  seats.position.set(0.064, 0.049, 0)
  body.add(seats)
  block(carpet, [0.087, 0.208, 0], [1.612, 0.019, 1.407])
  block(carpet, [1.087, 0.208, 0], [0.399, 0.019, 1.114])
  block(carpet, [1.285, 0.513, 0], [0.026, 0.621, 1.145])

  block(carpet, [-0.685, 0.469, 0], [0.035, 0.503, 1.361], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [-0.022, 0.24, z(0.696)], [1.277, 0.044, 0.031], 0.013)
    block(seal, [-0.345, 0.223, z(0.358)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.344, 0.231, z(0.358)], [0.408, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.358))
    block(trim.vinyl, [0.72, 0.547, z(0.666)], [0.3, 0.598, 0.073], 0.029)
    block(trim.vinyl, [1.031, 0.768, z(0.666)], [0.394, 0.19, 0.073], 0.035)
    block(trim.suede, [0.838, 0.64, z(0.624)], [0.461, 0.173, 0.035], 0.022)
    block(trim.vinyl, [-0.548, 0.476, z(0.684)], [0.256, 0.518, 0.019], 0.008)
    block(dark, [0.802, 0.833, z(0.651)], [0.424, 0.019, 0.084], 0.008)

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
    block(steel, [0.281, 0.394, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.298, 0.453, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.308, 0.485, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = -0.358 + k * 0.094,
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
  block(dark, [-0.459, 0.298, -0.18], [0.027, 0.145, 0.063], 0.011, 0.36)
  for (let i = -4; i <= 4; i++)
    block(trim.vinyl, [-0.446 - i * 0.005, 0.301 + i * 0.013, -0.18], [0.005, 0.006, 0.059], 0.002, 0.36)
  // Ribbed heel pad set into the driver's carpet.
  block(dark, [-0.255, 0.235, -0.356], [0.169, 0.005, 0.297], 0.002)
  for (let j = 0; j < 21; j++)
    block(carpet, [-0.327 + j * 0.0072, 0.238, -0.356], [0.004, 0.003, 0.278], 0.001)
  rearBench(body, trim)

  const setRpm = dashboard(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  consoleTrim(body, trim)
  setRpm(850)
  return { setDisplay: setRpm, ...controls }
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const vinyl = mat(0x303039, 0.025, 0.49)
  vinyl.name = 'Door upholstery'
  const cloth = mat(0xffffff, 0.01, 0.845)
  cloth.map = weave()
  cloth.map.repeat.set(3, 1)
  cloth.name = 'Door insert'
  const red = mat(0xcd2321, 0.06, 0.49)
  red.emissive.setHex(0x6a0301)
  red.name = 'Door reflector'
  const z = (q: number) => q * s

  const card = (u: number, v: number, depth = 0.748) => {
    const curve = Math.sin(v * PI)
    return V(
      mix(-0.601 - 0.045 * v - 0.035 * curve, 0.427 + 0.098 * v + 0.016 * curve, u),
      mix(0.288, 0.791 + 0.048 * u, v),
      z(depth),
    )
  }
  patch(parent, 'Door card', vinyl, 16, 32, card, s > 0)
  patch(parent, 'Backing', dark, 16, 32, (u, v) => card(u, v, 0.768), s < 0)
  for (const k of [0, 1]) {
    patch(parent, 'Binding', vinyl, 32, 1, (u, v) => card(k, u, 0.748 + 0.02 * v))
    patch(parent, 'Binding', vinyl, 16, 1, (u, v) => card(u, k, 0.748 + 0.02 * v))
  }
  block(vinyl, [-0.061, 0.779, z(0.742)], [1.176, 0.082, 0.047], 0.022, 0.045)
  block(dark, [-0.061, 0.817, z(0.733)], [1.172, 0.013, 0.022], 0.005, 0.045)
  const insert = (u: number, v: number) => {
    const x = mix(
      -0.381 + 0.062 * (1 - v) ** 4 + 0.061 * v ** 5,
      0.439 - 0.04 * (1 - v) ** 5 - 0.043 * v ** 5,
      u,
    )
    return V(x, 0.497 + 0.242 * v + 0.04 * u, z(0.735 - 0.009 * Math.sin(v * PI) * Math.sin(u * PI)))
  }
  patch(parent, 'Tweed inlay', cloth, 40, 25, insert, s > 0)
  for (const k of [0, 1])
    for (const edge of [(t: number) => insert(t, k), (t: number) => insert(k, t)]) {
      sweep(parent, 'Piping', dark, 0.0028, edge, 33)
      patch(parent, 'Inset edge', cloth, 32, 1, (u, v) => edge(u).add(V(0, 0, z(v * 0.014))))
    }
  block(vinyl, [0.011, 0.494, z(0.726)], [0.793, 0.097, 0.047], 0.024, 0.032)
  block(dark, [-0.056, 0.537, z(0.721)], [0.469, 0.035, 0.037], 0.016, 0.032)
  block(seal, [-0.007, 0.543, z(0.711)], [0.171, 0.022, 0.018], 0.009, 0.032)
  block(vinyl, [0.003, 0.532, z(0.712)], [0.138, 0.014, 0.02], 0.006, 0.032)
  for (const i of s === -1 ? [-1, 0, 1] : [0]) {
    block(vinyl, [-0.19 + 0.044 * i, 0.554 + 0.001 * i, z(0.718)], [0.038, 0.014, 0.028], 0.005, 0.146)
    block(chrome, [-0.19 + 0.044 * i, 0.562 + 0.001 * i, z(0.718)], [0.003, 0.002, 0.015])
  }
  block(dark, [-0.232, 0.665, z(0.724)], [0.18, 0.079, 0.036], 0.017, 0.041)
  block(seal, [-0.232, 0.665, z(0.709)], [0.162, 0.061, 0.011], 0.005, 0.041)
  block(vinyl, [-0.213, 0.666, z(0.708)], [0.098, 0.019, 0.012], 0.006, -0.07)
  block(vinyl, [-0.172, 0.666, z(0.709)], [0.023, 0.044, 0.014], 0.006, 0.021)
  block(red, [-0.292, 0.668, z(0.707)], [0.011, 0.027, 0.01], 0.004)
  block(dark, [-0.037, 0.375, z(0.727)], [0.81, 0.099, 0.041], 0.019, 0.029)
  block(vinyl, [-0.033, 0.36, z(0.719)], [0.806, 0.076, 0.029], 0.012, 0.029)
  line(
    dark,
    0.002,
    [
      [-0.401, 0.391, z(0.704)],
      [0.331, 0.414, z(0.704)],
    ],
    1,
  )
  block(red, [0.411, 0.358, z(0.738)], [0.079, 0.031, 0.013], 0.006)
  disk(dark, [-0.472, 0.432, z(0.736)], 0.096, 0.027, 44)
  ring(vinyl, [-0.472, 0.432, z(0.721)], 0.092, 0.006, 44)
  disk(seal, [-0.472, 0.432, z(0.72)], 0.085, 0.009, 44)
  for (let j = -14; j <= 14; j++) {
    const h = j * 0.0058
    block(vinyl, [-0.472, 0.432 + h, z(0.714)], [2 * Math.sqrt(0.085 ** 2 - h * h), 0.003, 0.003])
  }
}
