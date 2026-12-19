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

const silver = '#f9f3dc'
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

// Twin Nippondenso instruments with inward sloped upper corners. The panel
// artwork uses a 400-unit design grid, with the surface projected in metres.
const SWEEP = Math.PI * 1.48
const START = -2.3
const TACH_END = 0.83
const TACH_MAX = 9000
const DIAL_Z = 0.003
const DIAL_X = 0.0492
const getAngle = (rpm: number) => START + (TACH_END - START) * Math.min(1, Math.max(0, rpm / TACH_MAX))
function gauges() {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'Nippondenso • AW11'
  m.map = tex(2400, 864, (c) => {
    c.scale(6, 6)
    c.fillStyle = '#14161c'
    c.fillRect(0, 0, 400, 144)
    c.translate(200, 72)
    const { print, radial, pivot } = printing(c)
    const cream = '#faeed8',
      hot = '#ee2540'
    c.fillStyle = '#21232a'
    c.fillRect(-105, -66, 209, 112)
    c.fillStyle = '#171922'
    c.fillRect(-104, -65, 105, 111)
    c.beginPath()
    c.moveTo(-12, 46)
    c.lineTo(-12, -18)
    c.lineTo(27, -65)
    c.lineTo(104, -65)
    c.lineTo(104, 46)
    c.fill()
    for (const s of [-1, 1]) {
      const tach = s < 0
      c.save()
      c.translate(s * 51.25, 0)
      const divisions = 90
      for (let i = 0; i <= divisions; i++) {
        const big = i % 10 === 0
        const half = i % 5 === 0
        const a = tach ? getAngle(i * 100) : START + (SWEEP * i) / divisions
        radial(a, big ? 47.7 : half ? 50.7 : 52, 55.5, big ? 1.58 : half ? 0.86 : 0.45, cream)
        if (big) {
          c.save()
          c.translate(Math.sin(a) * 40.6, -Math.cos(a) * 40.6)
          c.scale(0.9, 1)
          print(String(tach ? i / 10 : i * 2), 0, 0, tach ? 8.7 : 8.3, cream)
          c.restore()
        }
      }
      if (tach) {
        for (let i = 0; i < 14; i++) radial(0.337 + i * 0.03, 12, 34, 0.61, hot)
        c.strokeStyle = hot
        c.beginPath()
        c.lineWidth = 1.32
        c.arc(0, 0, 47, getAngle(7000) - PI / 2, TACH_END - PI / 2)
        c.stroke()
        print('SUPER', 0, 16.3, 4.99)
        print('CHARGER', 0, 21.3, 4.99)
        print('ENGINE    ×1000r/min', 0, 40.7, 4.96)
      } else {
        for (const [row, digits] of ['019889', '0811'].entries()) {
          const y = row ? 16.5 : -17
          for (const [index, ch] of Array.from(digits).entries()) {
            const x = (index - (digits.length - 1) / 2) * 6.1
            const invert = row === 1 && index === 3
            c.fillStyle = invert ? '#dbdacf' : '#050709'
            c.fillRect(x - 2.87, y - 3.85, 5.74, 7.7)
            print(ch, x, y + 0.3, 6.27, invert ? '#20232e' : '#ece9de')
          }
        }
        print('km/h', 0, 40, 6.8)
        radial(START, -4, 49, 1.68, '#ffdcaa')
      }
      c.scale(0.607, 0.607)
      pivot()
      c.restore()
      c.save()
      c.translate(25 * s, -61.9)
      c.scale(s * 0.7, 0.7)
      c.fillStyle = '#285745'
      c.beginPath()
      c.moveTo(7, 0)
      c.lineTo(-1, -6)
      c.lineTo(-1, -3)
      c.lineTo(-5, -3)
      c.lineTo(-5, 3)
      c.lineTo(-1, 3)
      c.lineTo(-1, 6)
      c.closePath()
      c.fill()
      c.restore()
      for (const row of [0, 1]) {
        c.save()
        c.translate(143 * s, row ? 11 : -27)
        c.fillStyle = '#090b10'
        c.fillRect(-27, -14, 54, 28)
        c.fillStyle = '#14161c'
        c.fillRect(-26, -13, 52, 26)
        const label = tach ? (row ? 'FUEL' : 'VOLT') : row ? 'TEMP' : 'OIL'
        print(label, 0, row ? 5 : -5, 5.2, '#d9d8cf')
        const labels =
          label === 'FUEL'
            ? ['E', 'F']
            : label === 'TEMP'
              ? ['C', 'H']
              : label === 'OIL'
                ? ['L', 'H']
                : ['0', '18']
        for (let i = 0; i <= 14; i++) {
          const x = (i - 7) * 2.49
          const y = (row ? -1 : 1) * (5.6 + 0.012 * x * x)
          c.fillStyle = i === (tach ? 0 : 14) ? hot : cream
          const h = i % 7 === 0 ? 4 : 2.3
          c.fillRect(x - 0.43, y - (row ? 0 : h), 0.91, h)
        }
        print(labels[0], -22, row ? -7 : 8, 5.6)
        print(labels[1], 22, row ? -7 : 8, 5.6)
        c.strokeStyle = '#ffad49'
        c.lineWidth = 1.78
        const x = tach ? (row ? 13 : 8) : row ? -5 : 5
        c.beginPath()
        c.moveTo(x * 0.5, row ? 11 : -11)
        c.lineTo(x, row ? -6 : 6)
        c.stroke()
        c.restore()
      }
      for (const row of [-1, 1]) {
        c.fillStyle = '#0a0c10'
        for (let k = 0; k < 10; k++) c.fillRect(143 * s - 25, k * 1.25 + row * 52, 50, 0.63)
      }
    }
    const labels = ['BELT', 'DOOR', 'CHECK', 'BRAKE', 'OIL', 'CHARGE']
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 34
      c.fillStyle = '#0a0b10'
      c.fillRect(x - 16.3, 54, 32.6, 12)
      print(labels[i], x, 60.7, 5.3, i === 3 ? '#fb5832' : '#6a3631')
    }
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
    c.fillStyle = '#7d91a8'
    c.fillRect(0, 0, 512, 512)
    for (const rotate of [false, true]) {
      c.save()
      if (rotate) {
        c.translate(512, 0)
        c.rotate(PI / 2)
      }
      for (let i = 0; i < 512; i += 64) {
        for (const [color, y, h] of [
          ['#1f365773', 0, 26],
          ['#243957', 2, 4],
          ['#b9c7cd', 8, 2],
          ['#253955', 17, 2],
          ['#d0d3d9', 26, 1],
          ['#b8c6d0', 36, 5],
          ['#404f65', 45, 2],
          ['#d6d4d0', 52, 1],
        ] as const) {
          c.fillStyle = color
          c.fillRect(0, i + y, 512, h)
        }
      }
      c.restore()
    }
    let k = 88
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 128; x++) {
        k = (k * 16807) % 2147483647
        c.fillStyle = k % 3 ? '#0712225a' : '#e2e8f052'
        c.fillRect(4 * x + (y % 2) * 2, 2 * y, 2, 2)
      }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}

// Fine grain is generated only once and shared between the wheel and dashboard.
function vinylGrain() {
  const map = tex(256, 256, (c) => {
    let state = 83
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        state = (state * 48271) % 2147483647
        const v = 200 + (state % 56)
        c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
        c.fillRect(x, y, 1, 1)
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(2, 2)
  return map
}

function getTrim(f: Finish) {
  const vinyl = mat(0x253142, 0.043, 0.49)
  vinyl.name = 'Dash vinyl'
  vinyl.map = vinylGrain()
  const steel = mat(0x424957, 0.242, 0.435)
  steel.name = 'Gunmetal fascia'
  const metal = mat(0xa7adb4, 0.655, 0.334)
  metal.name = 'Satin alloy'
  const suede = mat(0x2e4056, 0.019, 0.904)
  suede.name = 'Midnight velour'
  const cloth = mat(0xffffff, 0.015, 0.87)
  cloth.name = 'AW11 • plaid upholstery'

  cloth.map = weave()
  cloth.map.repeat.set(1.31, 4.05)
  const red = mat(0xc42126, 0.055, 0.52)
  red.name = 'Belt latch'
  const carpet = mat(0x1c2531, 0.026, 0.903)
  carpet.name = 'Carpet'
  const slate = mat(0x455267, 0.03, 0.61)
  slate.name = 'Mist grey vinyl'
  return { ...f, slate, vinyl, steel, metal, suede, cloth, red, carpet, marks: gauges() }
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
  [1.102, 0.469, 0.865, 0.164, 0.032],
  [1.158, 0.48, 0.921, 0.138, 0.027],
  [1.247, 0.499, 1.01, 0.13, 0.014],
  [1.284, 0.512, 1.043, 0.112, 0.007],
  [1.305, 0.532, 1.055, 0.086, 0.002],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, vinyl, seal, dark } = f
  const { block, disk, ring } = tools(g)
  const end = 1.305
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.002) - spline(SEAT, t - 0.002)
    const dy = spline(SEAT, t + 0.002, 2) - spline(SEAT, t - 0.002, 2)
    const d = Math.hypot(dx, dy),
      a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * 0.9 * (smooth(0.577, 0.885, a) - 0.378 * smooth(0.883, 1, a))
    const cross = (1 - smooth(0.601, 0.721, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.066, 1.157, t))
    const ribs =
      cross * (0.017 - 0.003 * Math.cos((t * PI) / 0.247) ** 14 - 0.004 * Math.cos(k * 4.5 * PI) ** 12)
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.241, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.675
  // The AW11 bucket seats have an integral upper cushion.
  const crown = 1.078
  patch(g, 'Patterned cloth', cloth, 34, 112, (u, v) => face(v * crown, (2 * u - 1) * band))
  patch(g, 'Head cushion', suede, 22, 24, (u, v) => face(mix(crown, end, v), (2 * u - 1) * band))
  sweep(g, 'Crown seam', vinyl, 0.0015, (u) => face(crown, (u * 2 - 1) * band), 28)
  for (const i of [-2, -1, 0, 1, 2])
    sweep(g, 'Upholstery seam', suede, 0.00064, (u) => face(0.052 + (crown - 0.052) * u, i / 4.5), 86)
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
  }
  const patchPanel = new T.Group()
  patchPanel.position.set(0.485, 0.961, z)
  patchPanel.rotation.set(0, -PI / 2, -0.239, 'ZXY')
  g.add(patchPanel)
  const stitching = legend(
    patchPanel,
    'MR2 headrest embroidery',
    [0.125, 0.033],
    [0, 0, 0.0115],
    (c) => {
      c.scale(1, 1.8)
      c.font = 'italic bold 105px Arial'
      c.fillStyle = '#a4b9cd'
      c.scale(1.96, 1)
      c.fillText('MR2', 15, 104)
    },
  )
  stitching.material.alphaTest = 0.33
  block(seal, [0.118, 0.226, z], [0.421, 0.071, 0.392], 0.024)
  for (const side of [-1, 1]) {
    const release = block(vinyl, [0.455, 0.751, z + side * 0.173], [0.063, 0.035, 0.024], 0.007, -0.17)
    release.name = 'Backrest release'
    block(dark, [0.451, 0.749, z + side * 0.185], [0.044, 0.013, 0.008], 0.003, -0.17)
  }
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
  const m = new T.MeshBasicMaterial({ color: 0xffd68d, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  return add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
}

function steering(f: Trim) {
  const { seal, steel, dark, vinyl } = f
  const wheel = new T.Group(),
    column = new T.Group()
  wheel.name = 'Steering_wheel'
  column.name = 'Steering_column'
  const { disk, line, block } = tools(column)
  block(dark, [0, -0.004, -0.105], [0.128, 0.09, 0.195], 0.012)
  disk(seal, [0, 0, -0.088], 0.042, 0.181)
  disk(steel, [0, 0, -0.019], 0.048, 0.008, 36)
  const h = tools(wheel)
  const leather = mat(0x151b25, 0.028, 0.475)
  leather.map = vinyl.map
  leather.name = 'AW11 • leather wheel'
  const thread = mat(0x667381, 0.046, 0.51)
  thread.name = 'Navy wheel stitching'
  const radius = 0.176
  add(wheel, 'Hand wheel', new T.TorusGeometry(radius, 0.0136, 18, 114), leather, 0, 0, 0.027)
  h.ring(seal, [0, 0, 0.03], 0.1631, 0.00095, 108)
  // The interrupted, alternating seam follows the inner radius of the leather.
  const stitch: T.Vector3[] = []
  for (let j = 0; j < 360; j++) {
    const a = (2 * PI * j) / 360
    stitch.push(V(Math.cos(a) * 0.1646, Math.sin(a) * 0.1646, 0.0338 + (j % 2) * 0.0021))
  }
  trace(wheel, 'Thread', thread, 0.00053, stitch, 4, true, 720)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 19; j++) {
      const a = (side * (j + 1) * PI) / 20
      const grip = oval(
        wheel,
        'Scallop',
        leather,
        V(radius * Math.sin(a), radius * Math.cos(a), 0.017),
        0.009,
        0.01,
        0.008,
        12,
      )
      grip.rotation.z = -a
    }
  }
  h.disk(seal, [0, 0, -0.003], 0.046, 0.039)
  for (const s of [-1, 0, 1]) {
    const group = new T.Group()
    group.rotation.z = s === 0 ? -PI / 2 : s === 1 ? -0.145 : PI + 0.145
    wheel.add(group)
    const spoke = tools(group)
    spoke.block(leather, [0.116, 0, 0.021], [0.113, 0.043, 0.028], 0.011)
    spoke.block(vinyl, [0.115, 0, 0.034], [0.092, 0.039, 0.009], 0.004)
    spoke.block(leather, [0.116, 0, 0.038], [0.091, 0.037, 0.007], 0.003)
    for (const t of [-1, 1]) spoke.block(seal, [0.129 + t * 0.032, 0, 0.0395], [0.0011, 0.037, 0.0024])
    spoke.ring(dark, [0.176, 0, 0.027], 0.0139, 0.00065, 24).rotation.x = PI / 2
  }
  const outline = new T.Shape()
  outline.moveTo(-0.084, 0.026)
  outline.quadraticCurveTo(-0.084, 0.045, -0.066, 0.049)
  outline.quadraticCurveTo(0, 0.063, 0.066, 0.049)
  outline.quadraticCurveTo(0.084, 0.045, 0.084, 0.026)
  outline.lineTo(0.079, -0.02)
  outline.quadraticCurveTo(0.047, -0.029, 0.03, -0.061)
  outline.quadraticCurveTo(0.025, -0.071, 0.013, -0.073)
  outline.lineTo(-0.013, -0.073)
  outline.quadraticCurveTo(-0.025, -0.071, -0.03, -0.061)
  outline.quadraticCurveTo(-0.047, -0.029, -0.079, -0.02)
  outline.closePath()
  const horn = mat(0x303946, 0.035, 0.535)
  horn.name = 'Horn pad'
  horn.map = vinyl.map
  for (const [m, k, z, d] of [
    [leather, 1, 0.003, 0.034],
    [horn, 0.975, 0.038, 0.006],
    [seal, 0.896, 0.044, 0.001],
    [horn, 0.86, 0.046, 0.001],
  ] as const) {
    const geo = new T.ExtrudeGeometry(outline, {
      depth: d,
      bevelSegments: 3,
      curveSegments: 12,
      bevelThickness: d * 0.18,
      bevelSize: d * 0.17,
    })
    const mesh = add(wheel, 'Moulded horn pad', geo, m, 0, 0, z)
    mesh.scale.set(k, k, 1)
  }
  const mark = legend(wheel, 'Embossed MR2 emblem', [0.087, 0.022], [0, 0.01, 0.0478], (ctx) => {
    ctx.scale(1, 2)
    ctx.transform(1, 0, -0.17, 1, 8, 0)
    ctx.font = 'italic bold 109px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const [a, b, col] of [
      [6, 6, '#728193'],
      [-5, -6, '#070c15'],
      [0, 0, '#30394a'],
    ] as const) {
      ctx.fillStyle = col
      ctx.save()
      ctx.translate(258 + a, 71 + b)
      ctx.scale(1.8, 1)
      ctx.fillText('MR2', 0, 0)
      ctx.restore()
    }
  })
  mark.material.alphaTest = 0.2
  const note = legend(wheel, 'Horn marking', [0.014, 0.008], [0, -0.045, 0.0479], (c) => {
    c.lineWidth = 16
    c.strokeStyle = '#c6cacf'
    c.beginPath()
    c.moveTo(81, 126)
    c.lineTo(81, 100)
    c.lineTo(200, 100)
    c.lineTo(278, 48)
    c.lineTo(278, 206)
    c.lineTo(200, 162)
    c.lineTo(81, 162)
    c.closePath()
    c.stroke()
    for (const r of [77, 116]) {
      c.beginPath()
      c.arc(264, 128, r, -0.72, 0.72)
      c.stroke()
    }
  })
  note.material.alphaTest = 0.3
  // Only the right-side indicator stalk protrudes. The rotary switches sit on the binnacle.
  line(dark, 0.006, [
    [0.052, 0.005, -0.078],
    [0.092, 0.012, -0.064],
    [0.181, 0.036, -0.047],
  ])
  block(leather, [0.162, 0.031, -0.05], [0.064, 0.023, 0.021], 0.007, 0.23)
  const stalk = legend(column, 'Indicator lever', [0.05, 0.014], [0.161, 0.031, -0.038], (c) => {
    c.scale(1, 1.86)
    c.lineWidth = 7
    c.strokeStyle = '#f1ead4'
    c.beginPath()
    c.moveTo(65, 69)
    c.lineTo(442, 69)
    c.stroke()
    for (const j of [-1, 1]) {
      c.beginPath()
      c.moveTo(254 + 209 * j, 69)
      c.lineTo(254 + 169 * j, 41)
      c.lineTo(254 + 169 * j, 97)
      c.closePath()
      c.stroke()
    }
  })
  stalk.material.alphaTest = 0.23
  stalk.rotation.z = 0.23
  return { column, wheel }
}

function ballVent(g: T.Group, f: Trim, x: number, y: number, z: number) {
  const { ring, disk, block } = tools(g)
  disk(f.dark, [x, y, z], 0.043, 0.005, 36)
  ring(f.slate, [x, y, z + 0.004], 0.041, 0.0015, 40)
  ring(f.seal, [x, y, z + 0.005], 0.036, 0.006, 48)
  disk(f.seal, [x, y, z + 0.004], 0.035, 0.004, 42)
  ring(f.vinyl, [x, y, z + 0.008], 0.031, 0.002, 42)
  for (const d of [-2, -1, 0, 1, 2]) {
    block(
      f.steel,
      [x, y + 0.012 * d, z + 0.009],
      [Math.sqrt(0.03 ** 2 - (0.012 * d) ** 2) * 2, 0.003, 0.01],
      0.001,
    )
  }
  for (const d of [-1, 1]) block(f.steel, [x + 0.015 * d, y, z + 0.011], [0.003, 0.048, 0.004], 0.001)
  disk(f.slate, [x, y, z + 0.014], 0.011, 0.007)
  disk(f.dark, [x, y, z + 0.019], 0.009, 0.005)
}

function instrumentPanel(g: T.Group, f: Trim) {
  const pod = new T.Group()
  pod.position.set(-0.366, 0.686, -0.35)
  pod.rotation.set(0, PI / 2, 0.145, 'ZXY')
  pod.name = 'RHD cluster'
  g.add(pod)
  const { block, ring, disk } = tools(pod)
  const { vinyl, steel, dark, seal, marks } = f
  block(vinyl, [0, -0.02, -0.081], [0.487, 0.213, 0.16], 0.022)
  block(dark, [0, 0, -0.01], [0.409, 0.157, 0.024], 0.009)
  block(seal, [0, 0, -0.003], [0.39, 0.146, 0.01], 0.004)
  add(pod, 'Gauges', new T.PlaneGeometry(0.384, 0.13824), marks, 0, 0, DIAL_Z)
  const needle = pointer(pod, 'Tachometer needle', -DIAL_X, 0, DIAL_Z + 0.003, 0.057)
  for (const x of [-DIAL_X, DIAL_X]) {
    disk(vinyl, [x, 0, DIAL_Z + 0.004], 0.0068, 0.0035)
    disk(dark, [x, 0, DIAL_Z + 0.006], 0.0054, 0.0011)
  }
  const green = new T.MeshBasicMaterial({ color: 0x163930, toneMapped: false })
  green.name = 'SUPER CHARGER lamp'
  disk(seal, [-DIAL_X, -0.028, 0.005], 0.0043, 0.002)
  disk(green, [-DIAL_X, -0.028, 0.0065], 0.00345, 0.002)
  const shine = mat(0x0c2119, 0, 0.29)
  shine.transparent = true
  shine.opacity = 0.09
  shine.name = 'Indicator lens'
  oval(pod, 'Pilot lens', shine, V(-DIAL_X, -0.028, 0.008), 0.004, 0.004, 0.0015, 12)
  disk(vinyl, [0.108, -0.039, 0.019], 0.003, 0.032)
  disk(steel, [0.108, -0.039, 0.038], 0.0042, 0.009)
  const hood = (u: number, v: number) =>
    V((u - 0.5) * 0.481, 0.091 - 0.019 * Math.abs(2 * u - 1) ** 4 - 0.009 * v, 0.12 - 0.224 * v)
  patch(pod, 'Meter cowl', vinyl, 44, 12, hood)
  patch(pod, 'Cowl lining', dark, 32, 6, (u, v) => hood(u, v).add(V(0, -0.009, 0)))
  sweep(pod, 'Hood edge', vinyl, 0.005, (t) => hood(t, 0).add(V(0, -0.004, 0)))
  for (const s of [-1, 1]) {
    const x = s * 0.217
    block(vinyl, [x, -0.003, 0.05], [0.045, 0.166, 0.129], 0.01)
    block(dark, [x, -0.009, 0.117], [0.045, 0.144, 0.016], 0.006)
    block(f.steel, [x, -0.009, 0.124], [0.043, 0.141, 0.009], 0.005)
    disk(seal, [x, 0.024, 0.13], 0.017, 0.008, 30)
    ring(vinyl, [x, 0.024, 0.133], 0.016, 0.0017, 26)
    disk(dark, [x, 0.024, 0.146], 0.0148, 0.027, 30)
    block(steel, [x + s * 0.024, 0.024, 0.147], [0.048, 0.011, 0.021], 0.003, -s * 0.202)
    block(vinyl, [x + s * 0.043, 0.02, 0.147], [0.022, 0.015, 0.024], 0.003, -s * 0.202)
    for (const d of [-1, 0, 1])
      block(dark, [x + s * (0.044 + d * 0.003), 0.021, 0.159], [0.0014, 0.012, 0.0014], 0, -s * 0.202)
    const title = legend(
      pod,
      s === 1 ? 'Lamp control' : 'Wiper control',
      [0.027, 0.017],
      [x, 0.024, 0.1602],
      (c) => {
        c.scale(0.9, 0.8)
        const { print } = printing(c)
        print(s === 1 ? 'LIGHT' : 'WIPER', 284, 136, 94)
        print('OFF', 284, 245, 70)
      },
    )
    title.material.alphaTest = 0.25
    for (let k = 0; k < 3; k++)
      block(seal, [x - s * 0.008, -0.005 - k * 0.004, 0.129], [0.017, 0.002, 0.002])
    disk(seal, [x, -0.046, 0.131], 0.014, 0.01)
    disk(vinyl, [x, -0.046, 0.137], 0.0114, 0.009)
    const icon = legend(
      pod,
      s === 1 ? 'Rear defrost' : 'Washer',
      [0.02, 0.013],
      [x, -0.046, 0.142],
      (c) => {
        c.scale(1.125, 0.875)
        printing(c).print(s === 1 ? 'DEF' : 'WASH', 228, 160, 119)
      },
    )
    icon.material.alphaTest = 0.3
  }
  block(vinyl, [0, -0.112, 0.005], [0.489, 0.076, 0.157], 0.013)
  block(dark, [0, -0.08, 0.045], [0.402, 0.009, 0.075], 0.004)
  disk(dark, [0.153, -0.113, 0.087], 0.026, 0.014)
  ring(f.metal, [0.153, -0.113, 0.095], 0.019, 0.0014)
  disk(steel, [0.153, -0.113, 0.096], 0.017, 0.009)
  block(seal, [0.153, -0.113, 0.102], [0.013, 0.002, 0.003], 0, 0.67)
  return (rpm: number) => {
    needle.rotation.z = -getAngle(rpm)
    green.color.setHex(rpm >= 2450 ? 0x65ff93 : 0x103a28)
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, steel, dark, seal, slate } = f
  const { block } = tools(g)
  block(vinyl, [-0.574, 0.564, 0], [0.278, 0.27, 1.29], 0.021)
  block(dark, [-0.462, 0.488, 0], [0.29, 0.092, 1.28], 0.011)
  block(vinyl, [-0.587, 0.705, 0], [0.201, 0.055, 1.284], 0.016)
  for (const s of [-1, 1]) {
    block(dark, [-0.631, 0.729, s * 0.266], [0.039, 0.014, 0.46], 0.003)
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.631 + i * 0.009, 0.735, s * 0.266], [0.005, 0.007, 0.45], 0.002)
    for (let j = -1; j <= 1; j++)
      block(vinyl, [-0.631, 0.736, s * 0.266 + j * 0.141], [0.032, 0.005, 0.006], 0.002)
  }
  // The AW11 has a near-vertical bin door below a sloping passenger pad.
  const support = new T.Group()
  support.position.set(-0.342, 0.582, 0.364)
  support.rotation.y = PI / 2
  g.add(support)
  const { block: pad, disk } = tools(support)
  pad(vinyl, [0, -0.043, -0.061], [0.561, 0.149, 0.154], 0.02)
  pad(seal, [0.049, -0.033, 0.014], [0.446, 0.123, 0.015], 0.009)
  pad(steel, [0.049, -0.033, 0.018], [0.442, 0.117, 0.015], 0.008)
  pad(seal, [0.048, -0.015, 0.029], [0.081, 0.021, 0.008], 0.004)
  pad(slate, [0.048, -0.012, 0.034], [0.053, 0.011, 0.005], 0.002)
  disk(f.metal, [0.082, -0.014, 0.034], 0.006, 0.005, 16)
  pad(dark, [0.082, -0.014, 0.037], [0.008, 0.001, 0.002])
  const rake = (x: number, y: number, z: number, w: number, h: number) => {
    const a = new T.Group()
    a.position.set(x, y, z)
    a.rotation.set(0, PI / 2, 0.7, 'ZXY')
    g.add(a)
    tools(a).block(vinyl, [0, 0, -0.043], [w, h, 0.089], 0.012)
    return a
  }
  const passenger = rake(-0.42, 0.665, 0.289, 0.41, 0.222)
  tools(passenger).block(seal, [0, 0, 0.003], [0.394, 0.201, 0.009], 0.008)
  tools(passenger).block(steel, [0, 0, 0.007], [0.389, 0.194, 0.009], 0.007)
  const central = rake(-0.405, 0.671, 0.001, 0.196, 0.213)
  tools(central).block(seal, [0, 0.062, 0.003], [0.168, 0.044, 0.011], 0.005)
  const clock = legend(central, 'Quartz clock', [0.143, 0.032], [0, 0.062, 0.009], (ctx) => {
    ctx.fillStyle = '#10141a'
    ctx.fillRect(0, 0, 512, 256)
    ctx.scale(1, 2.14)
    printing(ctx).print('8:11', 184, 65, 74, '#9eebd2')
    printing(ctx).print('H      M      :00', 400, 67, 24)
  })
  clock.name = 'Digital clock'
  louver(central, f, -0.017, -0.015, 0.004, 0.114, 0.051)
  tools(central).block(dark, [0.057, -0.015, 0.01], [0.032, 0.051, 0.021], 0.002)
  tools(central).block(f.red, [0.057, -0.015, 0.021], [0.025, 0.042, 0.006], 0.002)
  const hazard = legend(central, 'Hazard switch', [0.016, 0.016], [0.057, -0.015, 0.0244], (ctx) => {
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 26
    ctx.beginPath()
    ctx.moveTo(255, 39)
    ctx.lineTo(396, 202)
    ctx.lineTo(116, 202)
    ctx.closePath()
    ctx.stroke()
  })
  hazard.material.alphaTest = 0.23
  for (const s of [-1, 1]) {
    const driver = s === -1
    const x = driver ? -0.422 : -0.431
    const z = driver ? -0.612 : 0.569
    const end = rake(x, 0.673, z, driver ? 0.1 : 0.145, 0.222)
    const { disk, ring } = tools(end)
    const r = driver ? 0.039 : 0.049
    disk(dark, [0, 0.048, 0.003], r, 0.008, 48)
    ring(slate, [0, 0.048, 0.008], r, 0.0016, 42)
    const mesh = legend(end, 'Speaker grille', [r * 2, r * 2], [0, 0.048, 0.0077], (ctx) => {
      ctx.scale(2, 1)
      ctx.fillStyle = '#485564'
      for (let row = 0; row < 29; row++)
        for (let col = 0; col < 29; col++) {
          const px = (col + (row % 2) * 0.5 - 14) * 8.8,
            py = (row - 14) * 8.8
          if (Math.hypot(px, py) > 113) continue
          ctx.beginPath()
          ctx.arc(128 + px, 128 + py, 3, 0, 2 * PI)
          ctx.fill()
        }
    })
    mesh.material.alphaTest = 0.32
    ballVent(end, f, 0, -0.054, 0.011)
  }
  return instrumentPanel(g, f)
}
function centreStack(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal, steel } = f
  const a = new T.Group()
  a.position.set(-0.221, 0.534, 0.013)
  a.rotation.set(0, PI / 2 + 0.043, 0.131, 'ZXY')
  g.add(a)
  const { block, ring, disk } = tools(a)
  block(vinyl, [0, -0.013, -0.103], [0.233, 0.217, 0.2], 0.014)
  block(seal, [0, -0.003, -0.014], [0.215, 0.164, 0.028], 0.01)
  block(dark, [0, -0.004, 0], [0.198, 0.152, 0.011], 0.004)
  block(vinyl, [0, -0.021, 0.007], [0.203, 0.006, 0.009], 0.003)
  block(dark, [0, 0.095, -0.089], [0.201, 0.002, 0.141], 0.001)
  block(steel, [0, 0.097, -0.089], [0.192, 0.002, 0.13], 0.001)
  const face = legend(a, 'Climate control panel', [0.188, 0.071], [0, 0.032, 0.006], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#15181e'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#060709'
    c.fillRect(88, 79, 286, 24)
    c.fillRect(91, 179, 284, 22)
    c.fillStyle = '#78818e'
    c.fillRect(87, 104, 290, 2)
    c.fillRect(91, 201, 284, 2)
    print('VENT    BI-L    FOOT     HEAT     DEF', 232, 45, 16.2)
    print('OFF   LO   1   2   3   HI', 202, 220, 16)
    c.fillStyle = '#2f98eb'
    c.fillRect(92, 132, 144, 17)
    c.fillStyle = '#e43529'
    c.fillRect(236, 132, 136, 17)
    c.fillStyle = '#070810'
    c.fillRect(91, 153, 284, 17)
    print('FAN', 45, 185, 19)
    print('TEMP', 426, 209, 16)
    print('A/C', 450, 43, 21)
    c.fillStyle = '#94d3ac'
    c.fillRect(427, 72, 44, 5)
  })
  face.name = 'Heater'
  for (const [j, x] of [-0.019, -0.044, -0.002].entries()) {
    const y = [0.043, 0.023, 0.015][j]
    block(steel, [x, y, 0.012], [0.013, 0.011, 0.011], 0.002)
    block(metal, [x, y, 0.018], [0.0016, 0.007, 0.002])
  }
  disk(vinyl, [-0.078, 0.037, 0.014], 0.013, 0.012)
  block(metal, [-0.078, 0.045, 0.022], [0.002, 0.004, 0.003])
  disk(seal, [0.07, 0.034, 0.017], 0.019, 0.019)
  ring(steel, [0.07, 0.034, 0.027], 0.018, 0.002)
  disk(steel, [0.07, 0.034, 0.027], 0.014, 0.002)
  const temp = legend(a, 'Face level selector', [0.021, 0.012], [0.07, 0.034, 0.0285], (c) =>
    printing(c).print('AUTO', 256, 134, 134, '#abe2c4'),
  )
  temp.material.alphaTest = 0.22
  const radio = legend(a, 'FM cassette', [0.145, 0.047], [0, -0.046, 0.006], (c) => {
    c.fillStyle = '#17191c'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    c.fillStyle = '#0f1411'
    c.fillRect(164, 36, 342, 97)
    print('TOYOTA', 79, 82, 31)
    print('FM   88.1   ST', 330, 79, 49, '#b9ecbd')
    print('AM     FM     TUNE     SEEK    TAPE', 246, 163, 22)
  })
  radio.name = 'Toyota audio'
  for (const j of [-1, 1]) {
    disk(dark, [j * 0.083, -0.047, 0.009], 0.014, 0.014, 24)
    ring(metal, [j * 0.083, -0.047, 0.016], 0.011, 0.00084, 24)
    block(metal, [j * 0.083, -0.039, 0.016], [0.0017, 0.004, 0.002])
  }
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 0.019
    block(steel, [x, -0.062, 0.009], [0.017, 0.009, 0.009], 0.001)
    const t = legend(a, 'Preset ' + (j + 1), [0.011, 0.006], [x, -0.062, 0.014], (c) =>
      printing(c).print(String(j + 1), 256, 132, 211),
    )
    t.material.alphaTest = 0.4
  }
  block(dark, [0, -0.084, 0.002], [0.219, 0.034, 0.011], 0.003)
  block(seal, [-0.016, -0.081, 0.01], [0.133, 0.009, 0.008], 0.002)
  block(vinyl, [0.071, -0.082, 0.012], [0.03, 0.017, 0.013], 0.002)
  const eject = legend(a, 'Tape eject', [0.018, 0.01], [0.071, -0.082, 0.019], (c) =>
    printing(c).print('▲', 256, 112, 177),
  )
  eject.material.alphaTest = 0.21
}

function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal } = f
  const { block, line } = tools(g)
  block(dark, [0.089, 0.274, 0], [0.919, 0.172, 0.224], 0.039)
  block(f.slate, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(vinyl, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)

  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.022)
  lever.rotation.x = -PI / 2
  lever.scale.z = 0.748
  const { ring, disk } = tools(lever)
  tools(lever).block(dark, [0, 0, 0], [0.154, 0.154, 0.017], 0.008)
  tools(lever).block(seal, [0, 0, 0.006], [0.141, 0.141, 0.009], 0.004)
  const gaiter = mat(0x20252f, 0.021, 0.568)
  gaiter.name = 'Leather shifter gaiter'
  const bellows = [
    [0, 0.066],
    [0.004, 0.068],
    [0.011, 0.067],
    [0.018, 0.049],
    [0.025, 0.064],
    [0.031, 0.064],
    [0.039, 0.047],
    [0.045, 0.061],
    [0.053, 0.06],
    [0.059, 0.043],
    [0.064, 0.057],
    [0.072, 0.057],
    [0.079, 0.052],
    [0.087, 0.029],
    [0.099, 0.022],
    [0.115, 0.017],
  ]
  patch(lever, 'Shift gaiter', gaiter, 52, 54, (u, v) => {
    const a = u * PI * 2
    const r = spline(bellows, 0.115 * v)
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.255, 1, smooth(0.63, 0.88, v))
    const rippled = r * (1 + 0.118 * Math.sin(a * 4 - v * 2) + 0.054 * Math.cos(a * 9 + v * 3))
    return V(
      rounded(Math.cos(a)) * rippled,
      rounded(Math.sin(a)) * rippled,
      0.115 * v + 0.004 * Math.sin(a * 2),
    )
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.019, 0.002, 28)
  oval(lever, 'Five speed gear lever', vinyl, V(0, 0, 0.159), 0.029, 0.028, 0.041, 26)
  disk(seal, [0, 0, 0.199], 0.018, 0.012)
  ring(steel, [0, 0, 0.204], 0.017, 0.0017, 34)

  const shift = legend(lever, '5MT shift pattern', [0.025, 0.025], [0, 0, 0.206], (c) => {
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
  const pattern = legend(
    g,
    'Console transmission diagram',
    [0.055, 0.048],
    [0.16, 0.4576, -0.034],
    (ctx) => {
      ctx.fillStyle = '#202732'
      ctx.fillRect(0, 0, 512, 256)
      ctx.scale(2, 1)
      const { print } = printing(ctx)
      for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries()) {
        print(t, 55 + (i % 3) * 73, i > 2 ? 210 : 46, 43)
      }
      ctx.fillStyle = silver
      for (const xx of [55, 128, 201]) ctx.fillRect(xx - 3, 78, 6, 101)
      ctx.fillRect(55, 125, 146, 6)
    },
  )
  pattern.rotation.set(-PI / 2, 0, PI / 2)

  block(seal, [0.154, 0.442, 0.068], [0.112, 0.018, 0.051], 0.008)
  plate.disk(steel, [0.132, 0.454, 0.068], 0.021, 0.01).rotation.x = PI / 2
  plate.disk(dark, [0.132, 0.468, 0.068], 0.014, 0.029).rotation.x = PI / 2
  plate.ring(metal, [0.132, 0.48, 0.068], 0.013, 0.0017, 22).rotation.x = PI / 2
  block(vinyl, [0.191, 0.452, 0.068], [0.031, 0.011, 0.028], 0.004)
  block(metal, [0.19, 0.459, 0.069], [0.003, 0.002, 0.018])
  block(dark, [0.35, 0.432, 0], [0.271, 0.065, 0.198], 0.021)
  block(f.slate, [0.349, 0.461, 0], [0.268, 0.059, 0.202], 0.023)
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
    [0.19, 0.39, -0.113],
    [0.085, 0.453, -0.127],
    [0.037, 0.462, -0.122],
  ])
  line(
    vinyl,
    0.019,
    [
      [0.037, 0.462, -0.122],
      [-0.072, 0.514, -0.115],
    ],
    1,
  )
  line(
    steel,
    0.0016,
    [
      [0.039, 0.477, -0.132],
      [-0.068, 0.529, -0.127],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [-0.072, 0.514, -0.115],
      [-0.093, 0.522, -0.114],
    ],
    1,
  )
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { carpet, red, dark, seal, steel } = trim
  const { block, line } = tools(body)

  const seats = new T.Group()
  seats.position.set(-0.039, -0.013, 0)
  seats.scale.set(0.936, 1, 0.988)
  body.add(seats)
  block(carpet, [-0.745, 0.416, 0], [0.035, 0.531, 1.285], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [-0.101, 0.2, z(0.631)], [1.218, 0.044, 0.031], 0.013)
    block(seal, [-0.345, 0.166, z(0.35)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.344, 0.172, z(0.35)], [0.408, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.35))
    patch(body, 'Belt', seal, 2, 18, (u, v) =>
      V(
        0.48 - 0.23 * v ** 1.85,
        0.846 - 0.605 * v,
        z(0.579 + 0.049 * (u - 0.5) + 0.034 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.49, 0.846, z(0.598)], [0.059, 0.055, 0.154], 0.012)
    block(steel, [0.456, 0.84, z(0.588)], [0.009, 0.014, 0.078], 0.003)
    block(dark, [0.291, 0.264, z(0.615)], [0.058, 0.087, 0.078], 0.008)
    block(steel, [0.281, 0.394, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.298, 0.453, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.308, 0.485, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = -0.35 + k * 0.094,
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
  block(dark, [-0.255, 0.177, -0.356], [0.169, 0.005, 0.297], 0.002)
  for (let j = 0; j < 21; j++)
    block(carpet, [-0.327 + j * 0.0072, 0.18, -0.356], [0.004, 0.003, 0.278], 0.001)
  const mirror = mat(0x677684, 0.628, 0.162)
  mirror.name = 'Rear view mirror'
  block(dark, [-0.056, 1.074, 0], [0.025, 0.063, 0.218], 0.01, -0.03)
  block(mirror, [-0.0425, 1.074, 0], [0.006, 0.051, 0.206], 0.003, -0.03)
  line(dark, 0.009, [
    [-0.073, 1.228, 0],
    [-0.086, 1.097, 0],
    [-0.066, 1.075, 0],
  ])
  block(dark, [-0.054, 1.041, 0], [0.024, 0.013, 0.033], 0.003, -0.15)

  const setRpm = dashboard(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  const centre = new T.Group()
  centre.position.y = -0.033
  body.add(centre)
  consoleTrim(centre, trim)
  setRpm(850)
  return { setDisplay: setRpm, ...controls }
}
