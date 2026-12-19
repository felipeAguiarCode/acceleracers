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

// Late Japanese-market combination meter, including its mechanical odometer.
const reading = (rpm: number) => 4.18 * (0.5 - Math.min(8000, Math.max(0, rpm)) / 8000)
const ivory = '#ffe4b2'
type Instrument = 'Speedometer' | 'Tachometer' | 'Boost' | 'Coolant' | 'Fuel'
function gaugeFace(id: Instrument) {
  const face = new T.MeshBasicMaterial({ toneMapped: false })
  face.name = id
  face.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    const { print, radial, pivot } = printing(c)
    const shadow = c.createRadialGradient(0, -26, 48, 0, 0, 256)
    shadow.addColorStop(0, '#242528')
    shadow.addColorStop(0.77, '#191b20')
    shadow.addColorStop(0.955, '#0d0f13')
    shadow.addColorStop(1, '#040509')
    c.fillStyle = shadow
    c.fillRect(-256, -256, 512, 512)
    if (id === 'Speedometer' || id === 'Tachometer') {
      const rpm = id === 'Tachometer'
      const n = rpm ? 8 : 9
      const divisions = rpm ? 10 : 4
      const theta = (i: number) => (rpm ? -reading(1000 * i) : 4.014 * (i / n) - 2.172)
      if (rpm) {
        c.lineWidth = 23
        c.strokeStyle = '#5c1d13'
        c.beginPath()
        c.arc(0, 0, 210, theta(6.8) - PI / 2, theta(n) - PI / 2)
        c.stroke()
      }
      for (let i = 0; i <= n * divisions; i++) {
        const t = i / divisions
        const a = theta(t)
        const major = i % divisions === 0
        const half = i % divisions === divisions / 2
        const red = rpm && t >= 6.8
        radial(
          a,
          major ? 177 : half ? 192 : 204,
          225,
          major ? 6 : half ? 3.8 : 2.4,
          red ? scarlet : silver,
        )
        if (major) print(String(rpm ? t : t * 20), 147 * Math.sin(a), -147 * Math.cos(a), rpm ? 40 : 30)
      }
      if (rpm) {
        print('×1000r/min', 0, 74, 21)
        c.fillStyle = '#383734'
        c.beginPath()
        c.moveTo(-73, 107)
        c.lineTo(73, 107)
        c.lineTo(110, 158)
        c.lineTo(-110, 158)
        c.closePath()
        c.fill()
        print('TRC', -57, 136, 19, '#6e6652')
        print('SLIP', 1, 136, 19, '#6e6652')
        print('!', 64, 136, 24, '#805446')
      } else {
        for (const [digits, y] of [
          ['098162', -53],
          ['0172', 59],
        ] as const) {
          for (let i = 0; i < digits.length; i++) {
            const x = (i - (digits.length - 1) * 0.5) * 27
            const last = i === digits.length - 1 && y > 0
            c.fillStyle = last ? '#dfd9c8' : '#07080b'
            c.fillRect(x - 13, y - 16, 26, 31)
            print(digits.charAt(i), x, y + 1, 25, last ? '#151619' : silver)
          }
        }
        print('km/h', 88, 102, 25)
        radial(theta(0), -23, 202, 8, ivory)
      }
    } else {
      const boost = id === 'Boost',
        fuel = id === 'Fuel'
      for (let j = 0; j < 11; j++) {
        const major = j % 5 === 0
        const angle = -PI / 2 + 0.86 * (j / 5 - 1)
        radial(
          angle,
          major ? 148 : 174,
          209,
          major ? 10 : 6,
          !boost && ((j >= 9 && !fuel) || (j === 0 && fuel)) ? scarlet : silver,
        )
      }
      print(fuel ? 'E' : boost ? '−' : 'C', -43, 151, 41)
      print(fuel ? 'F' : boost ? '+' : 'H', -43, -146, 41)
      if (boost) print('0', -123, 0, 34)
      c.save()
      c.translate(31, -102)
      c.strokeStyle = silver
      c.lineWidth = 7
      if (boost) {
        c.beginPath()
        c.arc(0, 0, 23, PI, 2.42 * PI)
        c.lineTo(-25, 22)
        c.stroke()
        for (let j = 0; j < 6; j++) radial((j * PI) / 3 + 0.25, 4, 14, 6)
      } else if (fuel) {
        c.strokeRect(-17, -22, 28, 38)
        c.strokeRect(-12, -16, 18, 11)
        c.beginPath()
        c.moveTo(-24, 19)
        c.lineTo(17, 19)
        c.moveTo(11, -6)
        c.lineTo(21, -6)
        c.lineTo(23, 9)
        c.lineTo(32, 9)
        c.lineTo(32, -17)
        c.lineTo(23, -25)
        c.stroke()
      } else {
        c.beginPath()
        c.arc(0, 5, 10, 0, 2 * PI)
        c.moveTo(0, 0)
        c.lineTo(0, -27)
        c.stroke()
        for (let j = 0; j < 3; j++) c.fillRect(3, -27 + 9 * j, 11, 4)
        c.beginPath()
        for (let k = -30; k < 32; k++) c.lineTo(k, 23 + Math.sin(k / 4) * 3)
        c.stroke()
      }
      c.restore()
      const at = fuel ? -0.988 : boost ? -2.2 : -1.54
      radial(at, -38, 177, 12, ivory)
      if (fuel) {
        c.fillStyle = '#323033'
        c.beginPath()
        c.arc(50, 120, 24, 0, PI * 2)
        c.fill()
      }
    }
    pivot()
  })
  return face
}

function legend(
  g: T.Group,
  name: string,
  p: XYZ,
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const m = new T.MeshBasicMaterial({ toneMapped: false, alphaTest: 0.36, side: T.DoubleSide })
  m.name = name
  m.map = tex(512, 128, draw)
  return add(g, name, new T.PlaneGeometry(w, h), m, ...p)
}

// One atlas for static labels. Only the tachometer changes when the car is revved.
function gauges() {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'Gauge markings'
  m.map = tex(2048, 256, (c) => {
    c.fillStyle = '#17191e'
    c.fillRect(0, 0, 2048, 256)
    const { print, radial, pivot } = printing(c)
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i === 2) {
        for (let j = 0; j < 60; j++) radial((j * PI) / 30, j % 5 ? 98 : 82, 107, j % 5 ? 1.9 : 5)
        radial(-1.06, -12, 54, 8)
        radial(1.2, -14, 82, 5)
        radial(2.82, -17, 90, 2.5, scarlet)
        pivot()
      } else if (i === 3 || i === 4) {
        for (let k = -6; k <= 6; k++)
          radial(
            k * 0.338,
            92,
            110,
            k % 3 ? 4 : 7,
            i === 3 ? (k > 2 ? '#ee7b61' : k < -2 ? '#6999ed' : silver) : silver,
          )
        print(i === 3 ? 'TEMP' : 'FAN', 0, 96, 20)
        radial(i === 3 ? -0.077 : -0.65, 36, 68, 10)
      } else if (i === 5) {
        print('R   1   3   5', -2, -46, 32)
        print('2   4   6', 22, 48, 32)
        c.fillStyle = silver
        for (const x of [-78, -26, 26, 78]) c.fillRect(x - 2, -23, 4, x === -78 ? 23 : 46)
        c.fillRect(-80, -2, 160, 4)
      } else if (i === 6) {
        c.scale(0.41, 1)
        print('FM  81.3    ST', 0, 0, 84, '#c5db9b')
      } else {
        c.scale(0.276, 1)
        print('AUTO   A/C   MODE   OFF', 0, 0, 64)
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
  const vinyl = mat(0x2a2c30, 0.043, 0.54)
  vinyl.name = 'Dash vinyl'
  const steel = mat(0x494a4f, 0.19, 0.48)
  steel.name = 'Gunmetal fascia'
  const metal = mat(0xa7adb4, 0.655, 0.334)
  metal.name = 'Satin alloy'
  const suede = mat(0x35393f, 0.019, 0.904)
  suede.name = 'Graphite suede'
  const cloth = mat(0xffffff, 0.015, 0.87)
  cloth.name = 'Woven cloth'
  cloth.map = tex(512, 512, (c) => {
    c.fillStyle = '#21252d'
    c.fillRect(0, 0, 512, 512)
    // Short overlaid broken twill in the coloured weave of the JDM RZ seat.
    const cols = [
      '#464959',
      '#484c5a',
      '#394862',
      '#4d4650',
      '#575564',
      '#3b4152',
      '#443739',
      '#56799a',
      '#1585a2',
      '#ac4960',
      '#d5ceac',
      '#566889',
    ]
    let seed = 161
    const rand = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let j = 0; j < 64; j++) {
      for (let i = 0; i < 64; i++) {
        const x = 8 * i + ((j * 4) % 8),
          y = 8 * j
        const tone = rand()
        c.fillStyle = cols[Math.floor(tone < 0.83 ? 7 * rand() : 7 + 5 * rand())]
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 3, y)
        c.lineTo(x + 10, y - 6)
        c.lineTo(x + 7, y - 6)
        c.fill()
      }
    }
    c.fillStyle = '#14171966'
    for (let i = 0; i <= 512; i += 2) c.fillRect(0, i, 512, 1)
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(1, 2.39)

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
  [0.15, -0.02, 0.321, 0.23, 0.059],
  [0.269, 0.099, 0.303, 0.232, 0.082],
  [0.365, 0.193, 0.277, 0.23, 0.051],
  [0.46, 0.289, 0.269, 0.224, 0.081],
  [0.52, 0.342, 0.296, 0.217, 0.059],
  [0.59, 0.35, 0.366, 0.22, 0.09],
  [0.67, 0.36, 0.446, 0.219, 0.11],
  [0.77, 0.384, 0.546, 0.228, 0.122],
  [0.87, 0.414, 0.644, 0.208, 0.093],
  [0.98, 0.443, 0.748, 0.189, 0.082],
  [1.078, 0.459, 0.845, 0.203, 0.047],
  [1.102, 0.478, 0.865, 0.198, 0.06],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, vinyl, seal, dark } = f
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
    const cross = (1 - smooth(0.532, 0.666, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.032, end, t))
    const ribs =
      cross *
      (0.012 -
        0.007 *
          Math.cos(((t - 0.491) * PI) / 0.098) ** 10 *
          smooth(0.162, 0.236, t) *
          (1 - smooth(0.83, 0.908, t)))
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.035, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.571
  patch(g, 'Herringbone insert', cloth, 18, 111, (u, v) => face(v * end, (2 * u - 1) * band))
  patch(g, 'Seat shell', vinyl, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.295, 0.491, 0.687, 0.785])
    sweep(g, 'Pleat', vinyl, 0.00092, (u) => face(t, (u * 2 - 1) * band), 16)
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
  }
  block(seal, [0.118, 0.226, z], [0.421, 0.071, 0.392], 0.024)
  // SR-II shoulder wings and belt pass-through are a single upholstered piece.
  const head = new T.Group()
  g.add(head)
  head.position.set(0.488, 0.81, z)
  head.rotation.set(0, -PI / 2, -0.167, 'ZXY')
  const shape = new T.Shape()
  shape.moveTo(-0.183, -0.049)
  shape.bezierCurveTo(-0.189, -0.008, -0.244, 0.035, -0.215, 0.078)
  shape.bezierCurveTo(-0.194, 0.117, -0.153, 0.117, -0.141, 0.154)
  shape.bezierCurveTo(-0.123, 0.231, -0.109, 0.237, 0, 0.238)
  shape.bezierCurveTo(0.109, 0.237, 0.123, 0.231, 0.141, 0.154)
  shape.bezierCurveTo(0.153, 0.117, 0.194, 0.117, 0.215, 0.078)
  shape.bezierCurveTo(0.244, 0.035, 0.189, -0.008, 0.183, -0.049)
  shape.closePath()
  const slot = (w: number, r: number) => {
    const path = new T.Path()
    path.moveTo(-w, 0.13 + r)
    path.lineTo(w, 0.13 + r)
    path.absarc(w, 0.13, r, PI / 2, -PI / 2, true)
    path.lineTo(-w, 0.13 - r)
    path.absarc(-w, 0.13, r, -PI / 2, PI / 2, true)
    path.closePath()
    return path
  }
  shape.holes.push(slot(0.081, 0.031))
  const foam = new T.ExtrudeGeometry(shape, {
    depth: 0.076,
    bevelThickness: 0.012,
    bevelSize: 0.009,
    bevelSegments: 5,
    curveSegments: 24,
  })
  const p = foam.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = smooth(0.112, 0.233, Math.abs(p.getX(i)))
    const b = smooth(0.16, 0.05, p.getY(i))
    p.setZ(i, p.getZ(i) + 0.062 * a * b - 0.026)
  }
  foam.computeVertexNormals()
  add(head, 'SR-II headrest', foam, suede)
  const surround = new T.Shape(slot(0.081, 0.03).getPoints(44))
  surround.holes.push(slot(0.081, 0.018))
  add(
    head,
    'Harness grommet',
    new T.ExtrudeGeometry(surround, {
      depth: 0.105,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 4,
      curveSegments: 15,
    }),
    dark,
    0,
    0,
    -0.039,
  )
  for (const dist of [-0.043, 0.07]) {
    for (const r of [0.031, 0.018]) {
      const outline = slot(0.081, r).getPoints(32)
      trace(
        head,
        'Eyelet welt',
        vinyl,
        0.0019,
        outline.map((p) => V(p.x, p.y, dist)),
        5,
        true,
        85,
      )
    }
  }
  const brand = legend(head, 'Recaro embroidery', [0, 0.203, 0.0635], 0.181, 0.041, (c) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#f3f3ed'
    c.font = '900 125px Arial,sans-serif'
    c.fillText('RECARO', 256, 63, 502)
  })
  brand.position.z = 0.064
  const bridge = (u: number, v: number) => V(mix(-0.117, 0.117, u), mix(-0.064, 0.072, v), 0.0635)
  patch(head, 'Shoulder yoke', suede, 22, 11, bridge)
  for (const side of [-1, 1])
    sweep(
      head,
      'Shoulder seam',
      vinyl,
      0.0018,
      (t) => V(side * (0.13 + 0.048 * t), 0.085 - 0.12 * t, 0.063 + 0.039 * t),
      29,
    )
}

function steering(f: Trim) {
  const { vinyl, dark, metal, seal } = f
  const column = new T.Group()
  const wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, block, line } = tools(column)
  disk(seal, [0, 0, -0.125], 0.058, 0.22, 44)
  block(vinyl, [0, -0.022, -0.142], [0.144, 0.126, 0.144], 0.037)
  for (let i = 0; i < 8; i++) disk(vinyl, [0, 0, -0.09 + i * 0.007], 0.061, 0.004)
  for (const s of [-1, 1]) {
    line(
      dark,
      0.008,
      [
        [s * 0.047, 0.016, -0.105],
        [s * 0.164, 0.052, -0.064],
      ],
      1,
    )
    for (let j = 0; j < 3; j++) {
      const stalk = disk(
        j % 2 ? dark : vinyl,
        [(0.112 + j * 0.02) * s, 0.037 + 0.006 * j, -0.081 + j * 0.007],
        0.0148,
        0.021,
        28,
      )
      stalk.rotation.set(0, s * 1.235, s * 0.28, 'ZXY')
    }
    const legendLabel = legend(
      column,
      s < 0 ? 'Wiper lever' : 'Headlamp lever',
      [s * 0.134, 0.044, -0.062],
      0.055,
      0.013,
      (c) => {
        const { print } = printing(c)
        print(s < 0 ? 'MIST  INT  LO' : 'OFF   ◉   ◐', 256, 64, 64, '#d4d3c8')
      },
    )
    legendLabel.rotation.z = s * 0.3
  }
  const { ring } = tools(wheel)
  const leather = mat(0x161820, 0.032, 0.47)
  leather.name = 'Steering wheel leather'
  const grip = mat(0xffffff, 0.041, 0.48)
  grip.name = 'Perforated leather'
  grip.map = tex(256, 96, (c) => {
    c.fillStyle = '#20222a'
    c.fillRect(0, 0, 256, 96)
    for (let i = 0; i <= 16; i++)
      for (let j = 0; j <= 6; j++) {
        c.fillStyle = '#34363a'
        c.beginPath()
        c.arc(16 * i + 8 * (j % 2), 16 * j + 1, 3, 0, 2 * PI)
        c.fill()
        c.fillStyle = '#09090d'
        c.beginPath()
        c.arc(16 * i + 8 * (j % 2), 16 * j - 1, 3, 0, 2 * PI)
        c.fill()
      }
  })
  grip.map.wrapS = grip.map.wrapT = T.RepeatWrapping
  grip.map.repeat.set(5, 4)
  const rim = (u: number, v: number) => {
    const a = PI * 2 * u,
      b = PI * 2 * v
    const thumb = Math.exp(-(((Math.sin(a) - 0.253) / 0.083) ** 2))
    const r = 0.164 + (0.015 + 0.0025 * thumb) * Math.cos(b) - 0.0036 * thumb
    return V(Math.cos(a) * r, Math.sin(a) * r, 0.021 + (0.018 + 0.003 * thumb) * Math.sin(b))
  }
  for (let j = 0; j < 4; j++) {
    const start = j * 0.25 - 0.102
    patch(wheel, 'Steering grip', j % 2 ? leather : grip, 39, 16, (u, v) => rim(start + u * 0.25, v))
    sweep(wheel, 'Leather seam', seal, 0.00098, (t) => rim(start, t), 25)
  }
  ring(dark, [0, 0, 0.025], 0.1491, 0.0012, 104)
  for (let i = 0; i < 107; i++) {
    const a = (2 * PI * i) / 107
    const p = (t: number, r: number) => V(r * Math.cos(a + t), r * Math.sin(a + t), 0.024)
    trace(wheel, 'Rim seam', f.steel, 0.00063, [p(-0.018, 0.151), p(0.018, 0.148)], 5, false, 2)
  }
  const { block: pad, disk: core } = tools(wheel)
  core(leather, [0, 0, -0.006], 0.064, 0.048, 38)
  for (const s of [-1, 1]) {
    pad(grip, [s * 0.133, 0.004, 0.018], [0.071, 0.058, 0.042], 0.014, s * 0.019)
    pad(leather, [s * 0.149, 0.011, 0.021], [0.031, 0.077, 0.033], 0.013, -s * 0.052)
    pad(seal, [s * 0.111, 0.002, 0.015], [0.009, 0.055, 0.042], 0.004, s * 0.17)
    pad(metal, [s * 0.107, 0.008, 0.037], [0.0025, 0.039, 0.002], 0.0009, s * 0.141)
  }
  pad(leather, [0, -0.141, 0.02], [0.063, 0.057, 0.034], 0.012)
  pad(seal, [0, -0.119, 0.021], [0.058, 0.005, 0.038], 0.002)
  const horn = new T.Shape()
  horn.moveTo(-0.104, 0.022)
  horn.bezierCurveTo(-0.066, 0.027, -0.05, 0.056, 0, 0.056)
  horn.bezierCurveTo(0.05, 0.056, 0.066, 0.027, 0.104, 0.022)
  horn.lineTo(0.104, -0.016)
  horn.bezierCurveTo(0.066, -0.025, 0.032, -0.06, 0.021, -0.111)
  horn.lineTo(-0.021, -0.111)
  horn.bezierCurveTo(-0.032, -0.06, -0.066, -0.025, -0.104, -0.016)
  horn.closePath()
  add(
    wheel,
    'Horn pad',
    new T.ExtrudeGeometry(horn, {
      depth: 0.022,
      bevelThickness: 0.015,
      bevelSize: 0.006,
      bevelSegments: 4,
      curveSegments: 10,
    }),
    vinyl,
  )
  oval(wheel, 'Horn button', vinyl, V(0, -0.006, 0.032), 0.069, 0.067, 0.012, 44)
  const badge = mat(0x7f8285, 0.748, 0.324)
  badge.name = 'Toyota steering emblem'
  for (const [rx, ry, y] of [
    [0.027, 0.0178, 0],
    [0.019, 0.0072, 0.0078],
    [0.0061, 0.017, 0],
  ])
    sweep(
      wheel,
      'Toyota oval',
      badge,
      0.00144,
      (t) => V(rx * Math.cos(PI * 2 * t), y + ry * Math.sin(PI * 2 * t), 0.0444),
      49,
    )
  legend(wheel, 'SRS airbag', [0, -0.049, 0.0414], 0.053, 0.013, (c) => {
    printing(c).print('S R S   A I R B A G', 256, 67, 47, '#9b9da3')
  }).rotation.x = 0.14
  return { column, wheel }
}

function vent(g: T.Group, f: Trim, x: number, y: number, depth: number, r: number) {
  const { dark, vinyl, metal, seal } = f
  const { disk, ring, line } = tools(g)
  disk(dark, [x, y, depth], r + 0.004, 0.013, 40)
  ring(vinyl, [x, y, depth + 0.009], r, 0.0037, 40)
  disk(seal, [x, y, depth + 0.006], r - 0.002, 0.005, 40)
  ring(dark, [x, y, depth + 0.011], r * 0.638, 0.0024, 28)
  for (const a of [0.53, 2.625, 4.72])
    line(
      vinyl,
      0.0031,
      [
        [x, y, depth + 0.016],
        [x + Math.cos(a) * r, y + Math.sin(a) * r, depth + 0.009],
      ],
      1,
    )
  disk(metal, [x, y, depth + 0.016], 0.008, 0.005)
  disk(dark, [x, y, depth + 0.019], 0.005, 0.003)
}

function instrumentPanel(g: T.Group, f: Trim) {
  const { vinyl, seal, dark, metal, steel } = f
  const pod = new T.Group()
  pod.position.set(-0.292, 0.696, -0.363)
  pod.rotation.set(0, PI / 2, 0.173, 'ZXY')
  g.add(pod)
  const { block, ring, disk } = tools(pod)
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.297 * a, 0.19 - (a < 0 ? 0.023 * a * a : 0.052 * a * a + 0.063 * a ** 8), 0)
  }
  patch(pod, 'Gauge canopy', vinyl, 56, 12, (u, v) => {
    const p = arch(u)
    p.y -= 0.1 * v ** 1.4
    p.z = 0.077 - 0.297 * v
    return p
  })
  patch(pod, 'Hood lining', seal, 56, 3, (u, v) => {
    const p = arch(u)
    p.y -= 0.012
    p.z = 0.077 * v
    return p
  })
  patch(pod, 'Instrument fascia', steel, 56, 2, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.151, p.y - 0.003, v)
    return p
  })
  sweep(pod, 'Dash piping', vinyl, 0.008, (u) => arch(u).add(V(0, -0.005, 0.077)), 56)
  sweep(pod, 'Hood edge', seal, 0.003, (u) => arch(u).add(V(0, -0.014, 0.075)), 56)
  for (const s of [-1, 1]) {
    if (s > 0)
      patch(pod, 'Pod side', vinyl, 14, 1, (u, v) =>
        V(s * 0.297, mix(-0.162, (s < 0 ? 0.167 : 0.075) - 0.1 * u ** 1.4, v), 0.077 - 0.297 * u),
      )
    if (s > 0) block(vinyl, [s * 0.286, -0.037, 0.036], [0.026, 0.237, 0.083], 0.011)
    block(vinyl, [s * 0.227, 0.081, 0.014], [0.093, 0.035, 0.039], 0.014)
    block(seal, [s * 0.227, 0.079, 0.036], [0.073, 0.014, 0.006], 0.003)
    block(vinyl, [s * 0.214, 0.112, 0.008], [0.069, 0.019, 0.024], 0.007)
  }
  block(vinyl, [0.015, -0.13, 0.001], [0.549, 0.062, 0.112], 0.021)
  const dials: [Instrument, number, number, number][] = [
    ['Speedometer', -0.116, 0.032, 0.053],
    ['Tachometer', 0, 0.069, 0.054],
    ['Boost', 0.116, 0.077, 0.0265],
    ['Coolant', 0.0845, 0.024, 0.0265],
    ['Fuel', 0.146, 0.024, 0.0265],
  ]
  for (const [name, x, y, r] of dials) {
    disk(vinyl, [x, y, 0.008], r + 0.004, 0.018, 56)
    ring(seal, [x, y, 0.018], r + 0.003, 0.0029, 56)
    ring(metal, [x, y, 0.022], r + 0.00038, 0.00117, 56)
    add(pod, name, new T.CircleGeometry(r, 64), gaugeFace(name), x, y, 0.019)
    disk(dark, [x, y, 0.0215], r * 0.072, 0.004)
  }
  disk(dark, [-0.116, -0.003, 0.026], 0.0035, 0.018)
  disk(vinyl, [-0.116, -0.003, 0.031], 0.0033, 0.013)
  for (const s of [-1, 1]) {
    block(dark, [s * 0.071, 0.098, 0.006], [0.021, 0.017, 0.009], 0.002)
    const indicator = mat(0x173935, 0.127, 0.29)
    indicator.name = 'Turn signal indicator'
    const shape = new T.Shape()
    const size = 0.007
    for (const [i, j] of [
      [-1, 0.4],
      [0.08, 0.4],
      [0.08, 0.88],
      [1, 0],
      [0.08, -0.88],
      [0.08, -0.4],
      [-1, -0.4],
    ])
      shape.lineTo(size * s * i, size * j)
    shape.closePath()
    add(pod, 'Tell-tale', new T.ShapeGeometry(shape), indicator, s * 0.071, 0.098, 0.0108)
  }

  // Dedicated material keeps this moving mesh out of the static body batches.
  const needleMaterial = new T.MeshBasicMaterial({
    color: 0xffdda0,
    toneMapped: false,
    side: T.DoubleSide,
  })
  needleMaterial.name = 'Tachometer needle'
  const needleShape = new T.Shape()
  needleShape.moveTo(-0.0017, -0.007)
  needleShape.lineTo(0.0017, -0.007)
  needleShape.lineTo(0.00081, 0.045)
  needleShape.lineTo(-0.00081, 0.045)
  needleShape.closePath()
  const needle = add(
    pod,
    'Tachometer needle',
    new T.ShapeGeometry(needleShape),
    needleMaterial,
    0,
    0.069,
    0.021,
  )
  disk(vinyl, [0, 0.069, 0.022], 0.0051, 0.0024)
  vent(pod, f, 0.223, 0.008, 0.023, 0.038)
  disk(dark, [0.166, -0.058, 0.013], 0.028, 0.021)
  ring(vinyl, [0.166, -0.058, 0.027], 0.024, 0.004)
  disk(metal, [0.166, -0.058, 0.028], 0.016, 0.009)
  block(seal, [0.166, -0.058, 0.034], [0.022, 0.005, 0.006], 0.002, 0.609)
  disk(vinyl, [0.231, -0.081, 0.012], 0.021, 0.022)
  block(dark, [0.231, -0.081, 0.024], [0.027, 0.01, 0.007], 0.002)

  const setRpm = (rpm: number) => {
    needle.rotation.z = reading(rpm)
  }
  setRpm(850)
  return setRpm
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal } = f
  const { block } = tools(g)
  block(vinyl, [-0.487, 0.681, 0], [0.312, 0.213, 1.401], 0.043)
  block(dark, [-0.474, 0.566, 0], [0.258, 0.189, 1.362], 0.039)
  block(vinyl, [-0.493, 0.772, 0.357], [0.315, 0.106, 0.704], 0.037)
  block(vinyl, [-0.567, 0.771, -0.192], [0.168, 0.106, 1.013], 0.037)
  for (const s of [-1, 1]) {
    block(seal, [-0.575, 0.825, s * 0.307], [0.036, 0.003, 0.409])
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.575 + i * 0.009, 0.828, s * 0.307], [0.004, 0.004, 0.402])
  }
  const glove = new T.Group()
  g.add(glove)
  glove.position.set(-0.296, 0.687, 0.423)
  glove.rotation.set(0, PI / 2, 0.341, 'ZXY')
  const { block: pad } = tools(glove)
  pad(vinyl, [0, 0, -0.078], [0.554, 0.286, 0.182], 0.046)
  pad(seal, [0, 0.047, 0.013], [0.469, 0.149, 0.018], 0.009)
  pad(vinyl, [0, 0.047, 0.023], [0.311, 0.143, 0.015], 0.007)
  pad(dark, [0, 0.021, 0.031], [0.092, 0.035, 0.012], 0.006)
  pad(vinyl, [0, 0.019, 0.039], [0.061, 0.023, 0.009], 0.004)
  pad(metal, [0, 0.028, 0.045], [0.049, 0.003, 0.003])
  pad(seal, [0, -0.051, 0.012], [0.417, 0.013, 0.012], 0.005)
  pad(vinyl, [0, -0.099, 0.016], [0.411, 0.079, 0.039], 0.016)
  pad(dark, [0, -0.096, 0.036], [0.069, 0.021, 0.011], 0.004)
  for (const s of [-1, 1]) {
    pad(vinyl, [s * 0.195, 0.047, 0.025], [0.071, 0.141, 0.022], 0.011)
    pad(seal, [s * 0.195, 0.047, 0.037], [0.061, 0.096, 0.009], 0.004)
    for (let k = -3; k <= 3; k++)
      pad(vinyl, [s * 0.195, 0.046 + k * 0.013, 0.043], [0.057, 0.006, 0.011], 0.002)
    pad(metal, [s * 0.195, 0.046, 0.051], [0.019, 0.005, 0.004])
    pad(dark, [s * 0.195, -0.013, 0.037], [0.041, 0.009, 0.006], 0.003)
  }
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const stack = new T.Group()
  g.add(stack)
  stack.position.set(-0.235, 0.645, 0.006)
  stack.rotation.set(0, PI / 2 + 0.361, 0.288, 'ZXY')
  const { steel, vinyl, dark, seal, metal, red, marks } = f
  const { block, disk, ring } = tools(stack)
  const edge = (u: number) => V(-0.121 + 0.079 * u ** 5, -0.203 + 0.405 * u, 0.029)
  const panel = (u: number, v: number) => edge(v).lerp(V(0.121, -0.203 + 0.422 * v, 0.029), u)
  patch(stack, 'One-piece console', steel, 16, 38, panel)
  for (const k of [0, 1]) {
    patch(stack, 'Console side', vinyl, 38, 1, (u, v) => panel(k, u).add(V(0, 0, -0.225 * v)))
    patch(stack, 'Console return', vinyl, 16, 1, (u, v) => panel(u, k).add(V(0, 0, -0.225 * v)))
  }
  sweep(stack, 'Fascia seam', seal, 0.004, edge, 37)
  sweep(stack, 'Curved dash rim', vinyl, 0.009, (u) => edge(u).add(V(-0.01, 0, 0.004)), 37)
  const rim = (u: number) => V(-0.052 + 0.106 * u, 0.202 + 0.0155 * (2 * u - u * u), 0.033 + 0.046 * u)
  sweep(stack, 'Wraparound lip', vinyl, 0.0095, rim, 24)
  sweep(stack, 'Lip binding', seal, 0.0036, (u) => rim(u).add(V(0, -0.009, 0)), 24)
  patch(stack, 'Brow', vinyl, 24, 5, (u, v) => rim(u).add(V(0, 0.009 - 0.053 * v * v, -0.202 * v)))
  sweep(stack, 'Joint', dark, 0.0018, (u) => panel(0.945, u), 12)
  patch(stack, 'Brow lining', seal, 24, 1, (u, v) => rim(u).add(V(0, -0.009, -0.09 * v)))
  disk(dark, [0.035, 0.11, 0.036], 0.027, 0.024)
  mark(stack, marks, 2, new T.CircleGeometry(0.024, 44), [0.035, 0.11, 0.049])
  ring(steel, [0.035, 0.11, 0.05], 0.025, 0.0015, 42)
  block(seal, [0.024, 0.173, 0.036], [0.132, 0.026, 0.019], 0.007)
  block(dark, [0.026, 0.171, 0.047], [0.119, 0.019, 0.008], 0.004)
  block(dark, [-0.061, 0.175, 0.039], [0.023, 0.017, 0.016], 0.005)
  legend(stack, 'Hazard switch', [-0.061, 0.175, 0.048], 0.022, 0.014, (c) => {
    c.strokeStyle = scarlet
    c.lineWidth = 16
    c.beginPath()
    c.moveTo(256, 14)
    c.lineTo(124, 108)
    c.lineTo(388, 108)
    c.closePath()
    c.stroke()
  })
  for (let i = 0; i < 2; i++)
    block(seal, [0.026, 0.167 + 0.007 * i, 0.051], [0.112, 0.003, 0.003], 0.001)
  vent(stack, f, -0.039, 0.113, 0.036, 0.036)
  for (const j of [0, 1]) {
    const y = 0.047 - 0.054 * j
    disk(dark, [-0.067, y, 0.035], 0.025, 0.015, 32)
    mark(stack, marks, j + 3, new T.CircleGeometry(0.024, 32), [-0.067, y, 0.044])
    disk(vinyl, [-0.067, y, 0.048], 0.011, 0.014)
    ring(steel, [-0.067, y, 0.055], 0.011, 0.001, 18)
    block(seal, [0.019, y, 0.031], [0.118, 0.025, 0.011], 0.005)
    for (let i = -2; i <= 2; i++)
      block(dark, [0.019 + i * 0.022, y, 0.039], [0.021, 0.019, 0.011], 0.002)
    if (j) mark(stack, marks, 7, new T.PlaneGeometry(0.104, 0.014), [0.019, y, 0.045])
    else for (let i = -2; i <= 2; i++) block(metal, [0.019 + i * 0.022, y, 0.045], [0.01, 0.003, 0.002])
    for (let i = 0; i < 2; i++)
      block(j ? red : metal, [-0.023 + i * 0.041, y + 0.012, 0.04], [0.007, 0.002, 0.002])
  }
  block(seal, [0, -0.091, 0.033], [0.19, 0.107, 0.013], 0.006)
  block(dark, [0, -0.069, 0.042], [0.179, 0.052, 0.011], 0.003)
  block(vinyl, [0, -0.118, 0.042], [0.179, 0.039, 0.011], 0.004)
  mark(stack, marks, 6, new T.PlaneGeometry(0.081, 0.019), [0, -0.057, 0.049])
  disk(vinyl, [-0.07, -0.065, 0.051], 0.014, 0.019)
  ring(metal, [-0.07, -0.065, 0.061], 0.012, 0.0013)
  block(seal, [0, -0.118, 0.048], [0.148, 0.007, 0.007])
  for (let i = -3; i <= 3; i++) {
    block(vinyl, [i * 0.017, -0.082, 0.049], [0.015, 0.011, 0.006], 0.002)
  }
  legend(stack, 'Radio presets', [0, -0.082, 0.053], 0.119, 0.009, (c) => {
    c.scale(1, 3.3)
    for (let i = 0; i < 7; i++)
      printing(c).print(i === 6 ? 'ST' : String(1 + i), (512 * (i + 0.5)) / 7, 20, 26)
  })
  legend(stack, 'CD player', [0, -0.105, 0.05], 0.073, 0.009, (c) => {
    c.scale(1, 2)
    printing(c).print('TOYOTA    •    CD', 256, 32, 39)
  })
  for (let i = -1; i <= 1; i++) {
    block(seal, [i * 0.055, -0.173, 0.034], [0.048, 0.026, 0.011], 0.004)
    block(vinyl, [i * 0.055, -0.173, 0.039], [0.043, 0.021, 0.009], 0.004)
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
  lever.scale.z = 0.893
  const { ring, disk } = tools(lever)
  disk(seal, [0, 0, 0], 0.073, 0.01, 44)
  ring(steel, [0, 0, 0.005], 0.074, 0.003, 44)
  patch(lever, 'Shift gaiter', vinyl, 38, 23, (u, v) => {
    const a = u * PI * 2
    const r = 0.068 - 0.054 * v + 0.004 * Math.cos(18 * v + Math.cos(3 * a))
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.96, 1, v)
    return V(rounded(Math.cos(a)) * r, rounded(Math.sin(a)) * r, 0.11 * v)
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.019, 0.002, 28)
  oval(lever, 'Six speed knob', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.041, 26)
  disk(metal, [0, 0, 0.194], 0.018, 0.009)
  mark(lever, marks, 5, new T.CircleGeometry(0.017, 32), [0, 0, 0.199]).rotation.z = PI / 2
  block(dark, [0.171, 0.425, 0], [0.078, 0.026, 0.179], 0.008)
  block(vinyl, [0.169, 0.44, 0], [0.06, 0.008, 0.153], 0.003)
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
  const { carpet, red, dark, seal, metal, steel } = trim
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
    const z = -0.349 + k * 0.094,
      gas = k === -1
    const height = gas ? 0.111 : 0.072,
      width = gas ? 0.045 : 0.06
    line(dark, 0.008, [
      [-0.43, 0.309, z],
      [-0.48, 0.409, z],
      [-0.431, 0.541, z],
    ])
    block(metal, [-0.424, 0.308, z], [0.015, height, width], 0.005, 0.235)
    for (const i of [-1, 0, 1])
      for (const j of [-1, 1])
        block(
          seal,
          [-0.416 - i * 0.004, 0.309 + i * 0.019, z + j * 0.012],
          [0.004, 0.01, 0.009],
          0.002,
          0.235,
        )
  }
  rearBench(body, trim)
  const setRpm = dashboard(body, trim)
  const { column, wheel } = steering(trim)
  centreStack(body, trim)
  consoleTrim(body, trim)
  return { setDisplay: setRpm, column, wheel }
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const vinyl = mat(0x303239, 0.05, 0.484)
  vinyl.name = 'Door upholstery'
  const cloth = mat(0x52515e, 0.017, 0.843)
  cloth.name = 'Door insert'
  const red = mat(0xbf1619, 0.061, 0.538)
  red.name = 'Lock tab'
  const z = (q: number) => q * s
  const card = (u: number, v: number, depth = 0.738) => {
    const a = -0.506 - 0.098 * Math.sin(PI * v) - 0.014 * v
    const b = 0.546 + 0.142 * Math.sin(PI * v) + 0.043 * v ** 5
    return V(mix(a, b, u), mix(0.301, 0.853 + 0.037 * u, v), z(depth))
  }
  patch(parent, 'Door card', vinyl, 16, 30, card, s > 0)
  patch(parent, 'Backing', dark, 10, 30, (u, v) => card(u, v, 0.769), s < 0)
  for (const k of [0, 1]) {
    patch(parent, 'Trim edge', vinyl, 30, 1, (u, v) => card(k, u, 0.738 + 0.031 * v))
    patch(parent, 'Trim edge', vinyl, 16, 1, (u, v) => card(u, k, 0.738 + 0.031 * v))
  }
  block(vinyl, [0.033, 0.823, z(0.743)], [1.105, 0.1, 0.056], 0.024, 0.032)
  block(seal, [0.035, 0.869, z(0.745)], [1.106, 0.017, 0.024], 0.008, 0.032)
  block(dark, [0.067, 0.633, z(0.736)], [0.995, 0.288, 0.032], 0.016, 0.042)
  block(vinyl, [0.171, 0.492, z(0.698)], [0.88, 0.103, 0.096], 0.034, 0.018)
  block(seal, [0.201, 0.536, z(0.696)], [0.37, 0.024, 0.043], 0.011, 0.021)
  line(vinyl, 0.039, [
    [-0.243, 0.49, z(0.705)],
    [-0.356, 0.51, z(0.701)],
    [-0.447, 0.588, z(0.714)],
    [-0.488, 0.692, z(0.739)],
  ])
  // Upholstery piping follows the sweep of the armrest into the grab handle.
  line(
    cloth,
    0.0019,
    [
      [-0.47, 0.628, z(0.685)],
      [-0.415, 0.553, z(0.66)],
      [-0.29, 0.492, z(0.665)],
      [-0.21, 0.478, z(0.658)],
      [0.16, 0.489, z(0.648)],
      [0.54, 0.498, z(0.648)],
      [0.58, 0.5, z(0.655)],
    ],
    24,
  )
  block(seal, [0.551, 0.394, z(0.73)], [0.089, 0.047, 0.025], 0.009)
  block(red, [0.551, 0.394, z(0.716)], [0.078, 0.034, 0.009], 0.004)
  for (let k = -3; k <= 3; k++)
    block(red, [0.551 + k * 0.009, 0.394, z(0.711)], [0.003, 0.029, 0.004], 0.001)
  block(dark, [-0.392, 0.554, z(0.688)], [0.127, 0.031, 0.082], 0.014, -0.744)
  for (const k of s < 0 ? [-1, 1] : [0]) {
    block(seal, [-0.387, 0.574, z(0.688 + k * 0.016)], [0.079, 0.026, 0.03], 0.009, -0.746)
    block(chrome, [-0.38, 0.581, z(0.688 + k * 0.016)], [0.008, 0.006, 0.021], 0.002, -0.746)
  }
  block(vinyl, [-0.166, 0.513, z(0.686)], [0.252, 0.129, 0.095], 0.036)
  block(seal, [-0.159, 0.518, z(0.638)], [0.177, 0.073, 0.017], 0.008)
  block(chrome, [-0.164, 0.511, z(0.626)], [0.117, 0.019, 0.024], 0.007, 0.073)
  block(vinyl, [-0.222, 0.517, z(0.622)], [0.021, 0.046, 0.031], 0.008)
  block(red, [-0.199, 0.534, z(0.628)], [0.009, 0.017, 0.011], 0.003)
  block(seal, [0.089, 0.39, z(0.719)], [0.832, 0.08, 0.048], 0.021)
  block(vinyl, [0.084, 0.379, z(0.684)], [0.857, 0.091, 0.042], 0.02, 0.02)
  disk(dark, [-0.255, 0.672, z(0.709)], 0.106, 0.045, 48)
  ring(vinyl, [-0.255, 0.672, z(0.688)], 0.1, 0.008, 48)
  disk(cloth, [-0.255, 0.672, z(0.685)], 0.094, 0.013, 48)
  for (let j = -14; j <= 14; j++) {
    const h = j * 0.0064
    block(vinyl, [-0.255, 0.672 + h, z(0.677)], [2 * Math.sqrt(0.092 ** 2 - h * h), 0.0024, 0.003])
  }
}
