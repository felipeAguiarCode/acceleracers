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

const silver = '#ff9d40',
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

function drawHorse(c: CanvasRenderingContext2D, ink = '#17140d', light = '#ffdb36') {
  const silhouette = new Path2D(`
    M36 19 L33 7 43 14 47 5 49 15 Q64 17 71 13
    L64 20 80 22 70 25 Q72 30 82 34 L75 35 85 46 78 44
    Q79 58 88 69 Q95 79 100 97 Q116 104 120 122
    C137 115 111 84 125 60 Q124 75 130 79 Q133 68 138 61
    Q133 75 141 92 L144 85 Q152 113 122 130
    C130 148 108 151 112 160 L124 167 Q132 170 127 178
    L121 184 117 194 108 192 111 185 117 182 120 174
    L99 166 Q98 161 101 156 L91 149 82 155 89 169 78 172
    Q64 169 54 174 L48 183 38 182 43 173 49 173 59 165
    L78 163 66 151 76 138 Q74 127 79 118
    Q71 106 60 100 L51 94 39 114 Q36 117 31 113 L19 94
    L12 99 5 96 11 85 24 86 36 102 43 86 Q40 82 41 78
    L26 81 15 66 8 70 2 67 6 58 18 57 31 70
    L47 64 Q53 52 49 42 L36 47 29 46 19 54 11 53 7 45
    L16 39 22 30 31 24 27 24 31 20 25 19 Z`)
  c.fillStyle = ink
  c.fill(silhouette)
  c.fillStyle = light
  c.fill(
    new Path2D(`
    M26 32 L37 27 34 31Z M10 47 L16 45 13 49Z
    M41 39 Q61 24 61 57 Q57 34 41 39Z
    M54 74 Q74 57 65 90 Q68 65 54 74Z
    M76 105 Q89 113 87 124 L81 115 Z M87 125 Q101 107 113 130 Q103 116 87 125 Z
    M105 141 L98 157 101 143 Z`),
  )
}

function getTrim(f: Finish) {
  const finish = (name: string, color: number, metal = 0.035, roughness = 0.58) => {
    const m = mat(color, metal, roughness)
    m.name = name
    return m
  }
  const leather = finish('Connolly leather', 0xd7a066, 0.035, 0.49),
    inset = finish('Pleated leather', 0xe8b576, 0.023, 0.57)
  const vinyl = finish('Dash vinyl', 0x282729),
    carpet = finish('Carpet', 0x795339, 0.025, 0.92),
    welt = finish('Leather piping', 0x825028, 0.05, 0.61)
  const metal = finish('Satin alloy', 0xbebfbb, 0.64, 0.32),
    steel = finish('Anodised black', 0x383639, 0.48, 0.36),
    red = finish('Belt release', 0xc82115)
  return { ...f, leather, inset, vinyl, carpet, welt, metal, steel, red }
}
type Trim = ReturnType<typeof getTrim>
const SEAT = [
  [0, -0.084, 0.22, 0.181, 0],
  [0.047, -0.107, 0.264, 0.213, 0.002],
  [0.09, -0.084, 0.305, 0.228, 0.009],
  [0.15, -0.02, 0.321, 0.23, 0.059],
  [0.269, 0.066, 0.303, 0.232, 0.082],
  [0.365, 0.161, 0.277, 0.23, 0.051],
  [0.46, 0.244, 0.269, 0.224, 0.081],
  [0.52, 0.285, 0.296, 0.217, 0.06],
  [0.59, 0.302, 0.366, 0.22, 0.067],
  [0.67, 0.321, 0.446, 0.219, 0.082],
  [0.77, 0.352, 0.523, 0.222, 0.098],
  [0.87, 0.377, 0.621, 0.211, 0.082],
  [0.98, 0.413, 0.713, 0.199, 0.056],
  [1.078, 0.426, 0.778, 0.18, 0.032],
  [1.102, 0.438, 0.787, 0.166, 0.02],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { inset, leather, vinyl, seal, dark } = f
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
    const roll = spline(SEAT, t, 4) * (smooth(0.577, 0.846, a) - 0.378 * smooth(0.883, 1, a))
    const cross = (1 - smooth(0.532, 0.666, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.032, end, t))
    const ribs =
      cross *
      (0.012 -
        0.007 *
          Math.cos(((t - 0.491) * PI) / 0.095) ** 10 *
          smooth(0.162, 0.236, t) *
          (1 - smooth(0.83, 0.908, t)))
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.035, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.571
  patch(g, 'Pleated hide', inset, 18, 111, (u, v) => face(v * end, (2 * u - 1) * band))
  patch(g, 'Seat shell', vinyl, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.206, 0.301, 0.396, 0.491, 0.586, 0.681, 0.776, 0.871])
    sweep(g, 'Pleat', f.welt, 0.00092, (u) => face(t, (u * 2 - 1) * band), 16)
  for (const s of [-1, 1]) {
    patch(g, 'Side bolster', leather, 9, 111, (u, v) => face(end * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Welt', f.welt, 0.00166, (t) => face(end * t, s * band), 76)
    sweep(g, 'Stitching', f.welt, 0.0014, (t) => face(0.068 + 1.025 * t, s * 0.961), 76)
    patch(g, 'Seat side', leather, 5, 111, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    const cap = s < 0 ? 0 : end
    patch(g, 'Binding', leather, 25, 3, (u, v) =>
      face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v),
    )
    block(dark, [0.114, 0.207, z + s * 0.163], [0.472, 0.049, 0.031], 0.005)
    block(dark, [0.247, 0.256, z + s * 0.216], [0.231, 0.073, 0.034], 0.014)
    disk(vinyl, [0.164, 0.258, z + s * 0.234], 0.032, 0.024)
    ring(dark, [0.164, 0.258, z + s * 0.247], 0.023, 0.003, 22)
    disk(vinyl, [0.283, 0.287, z + s * 0.215], 0.058, 0.027)
    block(vinyl, [0.311, 0.289, z + s * 0.235], [0.103, 0.021, 0.017], 0.006, 0.371)
  }
  block(seal, [0.118, 0.226, z], [0.421, 0.071, 0.392], 0.024)

  for (const side of [-1, 1]) {
    block(f.metal, [0.445, 0.803, z + side * 0.069], [0.014, 0.105, 0.012], 0.003, -0.1)
  }
  const head = (u: number, v: number) => {
    const c = 2 * u - 1,
      a = 2 * PI * v
    const end = Math.pow(Math.max(0.00001, 1 - c ** 8), 0.35)
    const dy = 0.081 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.63 * end
    const dx = 0.053 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.69 * end
    return V(0.437 + dx + 0.135 * dy - 0.018 * c * c, 0.893 + dy - 0.009 * c * c, z + 0.14 * c)
  }
  patch(g, 'Padded headrest', leather, 46, 32, head)
  for (const v of [0.12, 0.88]) sweep(g, 'Headrest welt', f.welt, 0.00152, (t) => head(t, v), 44)
  const s = Math.sign(z)
  block(vinyl, [0.13, 0.31, z - 0.255 * s], [0.052, 0.085, 0.028], 0.01, 0.184)
  block(f.red, [0.127, 0.351, z - 0.255 * s], [0.034, 0.009, 0.026], 0.002, 0.184)
  block(f.seal, [0.411, 0.551, z + 0.25 * s], [0.013, 0.516, 0.048], 0.007, -0.122)
  block(f.steel, [0.443, 0.788, z + 0.25 * s], [0.024, 0.055, 0.076], 0.006)
  block(f.seal, [0.455, 0.79, z + 0.25 * s], [0.028, 0.028, 0.037], 0.006)
}

function steering(f: Trim) {
  const { vinyl, dark, seal } = f
  const column = new T.Group()
  const wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, block, line } = tools(column)
  disk(seal, [0, 0, -0.125], 0.048, 0.22, 44)
  block(vinyl, [0, -0.022, -0.142], [0.129, 0.117, 0.144], 0.037)
  for (let i = 0; i < 8; i++) disk(vinyl, [0, 0, -0.09 + i * 0.007], 0.047, 0.004)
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
      [s * 0.134, 0.044, -0.0525],
      0.048,
      0.013,
      (c) => {
        const { print } = printing(c)
        print(s < 0 ? 'INT    I    II' : 'OFF   •   ◐', 256, 64, 64, '#d4d3c8')
      },
    )
    legendLabel.rotation.set(0, -s * 0.33, s * 0.3, 'ZXY')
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
    const r = 0.174 + (0.015 + 0.0025 * thumb) * Math.cos(b) - 0.0036 * thumb
    return V(Math.cos(a) * r, Math.sin(a) * r, 0.021 + (0.018 + 0.003 * thumb) * Math.sin(b))
  }
  for (let j = 0; j < 4; j++) {
    const start = j * 0.25 - 0.102
    patch(wheel, 'Steering grip', j % 2 ? leather : grip, 39, 16, (u, v) => rim(start + u * 0.25, v))
    sweep(wheel, 'Leather seam', seal, 0.00098, (t) => rim(start, t), 25)
  }
  ring(dark, [0, 0, 0.025], 0.1591, 0.0012, 104)
  for (let i = 0; i < 107; i++) {
    const a = (2 * PI * i) / 107
    const p = (t: number, r: number) => V(r * Math.cos(a + t), r * Math.sin(a + t), 0.024)
    trace(wheel, 'Rim seam', f.steel, 0.00063, [p(-0.018, 0.161), p(0.018, 0.158)], 5, false, 2)
  }

  const { disk: core, block: pad } = tools(wheel)
  core(seal, [0, 0, -0.028], 0.047, 0.066, 48)
  core(f.steel, [0, 0, 0.0015], 0.044, 0.012, 58)
  core(dark, [0, 0, 0.009], 0.039, 0.004, 58)
  for (const angle of [-PI / 2, PI + 0.064, -0.064]) {
    const a = new T.Group()
    a.rotation.z = angle
    wheel.add(a)
    const vertical = angle === -PI / 2

    // Tapered spokes stamped from dark alloy with a small constant dish.
    const profile = new T.Shape()
    profile.moveTo(0.023, -0.028)
    profile.bezierCurveTo(0.063, -0.012, 0.089, -0.013, 0.154, -0.021)
    profile.lineTo(0.166, -0.018)
    profile.lineTo(0.166, 0.018)
    profile.bezierCurveTo(0.089, 0.013, 0.063, 0.012, 0.023, 0.028)
    profile.closePath()
    const blade = new T.ExtrudeGeometry(profile, {
      depth: 0.004,
      bevelSize: 0.0014,
      bevelThickness: 0.0012,
      bevelSegments: 3,
      curveSegments: 12,
    })
    blade.rotateY(-0.122).translate(0, 0, -0.004)
    add(a, 'Three-spoke wheel', blade, f.steel)
    const wheelTools = tools(a)
    wheelTools.block(seal, [0.121, 0, 0.016], [0.003, 0.04, 0.02], 0.001)
    const stem = tools(a)
    stem.block(leather, [0.145, 0, 0.02], [0.048, vertical ? 0.046 : 0.054, 0.025], 0.012)
    stem.block(seal, [0.127, 0, 0.02], [0.003, 0.046, 0.021], 0.001)
  }
  pad(seal, [0, -0.089, 0.014], [0.026, 0.012, 0.004], 0.002)
  legend(wheel, 'Wheel maker', [0, -0.089, 0.0162], 0.023, 0.0074, (c) => {
    c.font = 'italic 900 104px Arial'
    c.fillStyle = '#b1aba0'
    c.fillText('momo', 43, 101, 434)
  })
  for (let i = 0; i < 6; i++) {
    const angle = (i * PI) / 3 + PI / 6
    const x = 0.0337 * Math.cos(angle),
      y = 0.0337 * Math.sin(angle)
    core(f.steel, [x, y, 0.011], 0.0036, 0.003, 18)
    core(seal, [x, y, 0.013], 0.00198, 0.001, 6)
  }
  ring(f.steel, [0, 0, 0.013], 0.026, 0.0025, 64)
  ring(seal, [0, 0, 0.014], 0.0235, 0.0026, 64)
  core(dark, [0, 0, 0.014], 0.023, 0.005, 64)
  const emblem = new T.MeshBasicMaterial({ toneMapped: false })
  emblem.name = 'Cavallino horn'
  emblem.map = tex(384, 384, (c) => {
    const light = c.createRadialGradient(182, 70, 8, 192, 140, 201)
    light.addColorStop(0, '#ffe359')
    light.addColorStop(1, '#ffb407')
    c.fillStyle = light
    c.fillRect(0, 0, 384, 384)
    c.translate(91, 44)
    c.scale(1.46, 1.48)
    drawHorse(c)
  })
  add(wheel, 'Horn push', new T.CircleGeometry(0.0216, 64), emblem, 0, 0, 0.017)
  return { column, wheel }
}

const reading = (rpm: number) => 4.605 * (0.5 - Math.min(10000, Math.max(0, rpm)) / 10000)
type Instrument = 'Tachometer' | 'Speedometer' | 'Oil pressure' | 'Coolant' | 'Oil temp' | 'Fuel'
function face(id: Instrument) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = id
  m.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    const { print, radial, pivot } = printing(c)
    const shadow = c.createRadialGradient(0, -1, 160, 0, 0, 254)
    shadow.addColorStop(0, '#191918')
    shadow.addColorStop(1, '#060607')
    c.fillStyle = shadow
    c.fillRect(-256, -256, 512, 512)
    if (id === 'Tachometer' || id === 'Speedometer') {
      const tach = id === 'Tachometer'
      const marks = tach ? 10 : 8
      const angle = (t: number) => (tach ? -reading(t * 1000) : 4.605 * (t / marks - 0.5))
      const step = tach ? 5 : 8
      if (tach) {
        c.beginPath()
        c.arc(0, 0, 203, angle(7.2) - PI / 2, angle(10) - PI / 2)
        c.strokeStyle = '#ca3019'
        c.lineWidth = 26
        c.stroke()
      }
      for (let i = 0; i <= step * marks; i++) {
        const a = angle(i / step)
        const major = i % step === 0
        const half = i % step === step / 2
        radial(a, major ? 174 : half ? 189 : 202, 222, major ? 6.8 : half ? 5 : 2.95)
        if (major)
          print(
            String((i / step) * (tach ? 1 : 40)),
            142 * Math.sin(a),
            -142 * Math.cos(a),
            tach ? 39 : 32,
          )
      }
      print('VEGLIA', 0, 152, 17)
      print('BORLETTI', 0, 170, 12)
      c.save()
      c.translate(-22, -98)
      c.scale(0.302, 0.358)
      drawHorse(c, silver, '#191918')
      c.restore()
      print(tach ? 'GIRI × 1000' : 'km/h', 0, 44, tach ? 23 : 24)
      if (tach) {
        print('elettronico', 0, 72, 17)
        for (const i of [-1, 0, 1]) {
          c.fillStyle = ['#40261f', '#203c2c', '#28304b'][i + 1]
          c.beginPath()
          c.arc(42 * i, 108, 13, 0, 2 * PI)
          c.fill()
        }
      } else {
        const digits = '019850'
        for (let j = 0; j < digits.length; j++) {
          const x = (j - 2.5) * 26
          c.fillStyle = j === 5 ? '#eea56c' : '#09090a'
          c.fillRect(x - 12, 71, 24, 33)
          print(digits.charAt(j), x, 90, 24, j === 5 ? '#171518' : silver)
        }
        radial(angle(0), -24, 194, 7, '#ff6c2f')
      }
    } else {
      const [labels, title, units, needle] = (
        {
          'Oil pressure': [['0', '6', '12'], 'OLIO', 'bar', -0.23],
          Coolant: [['40', '90', '120'], 'ACQUA', '°C', -0.1],
          'Oil temp': [['60', '100', '140'], 'OLIO', '°C', -0.21],
          Fuel: [['0', '½', '1'], 'BENZINA', '', 0.48],
        } as const
      )[id]
      for (let i = -5; i <= 5; i++) {
        const a = i * 0.218
        c.save()
        c.translate(0, 44)
        radial(
          a,
          i % 5 ? 222 : 192,
          248,
          i % 5 ? 6 : 10,
          (id === 'Fuel' ? i < -3 : i > 3) ? scarlet : silver,
        )
        if (!(i % 5)) print(labels[(i + 5) / 5], 151 * Math.sin(a), -151 * Math.cos(a), 40)
        c.restore()
      }
      print(title, 0, 113, 34)
      print(units, 0, 149, 27)
      c.translate(0, 44)
      radial(needle, -22, 230, 12, '#ff6c2f')
    }
    pivot()
  })
  return m
}
function instrument(g: T.Group, f: Trim, id: Instrument, x: number, y: number, r: number) {
  const dial = new T.Group()
  g.add(dial)
  dial.name = id + ' bezel'
  dial.position.z = id === 'Oil temp' || id === 'Fuel' ? 0.008 : 0
  const { disk, ring } = tools(dial)
  disk(f.dark, [x, y, 0.005], r + 0.006, 0.01, 48)
  ring(f.vinyl, [x, y, 0.012], r + 0.0028, 0.003, 64)
  ring(f.steel, [x, y, 0.013], r + 0.0007, 0.00117, 64)
  add(dial, id, new T.CircleGeometry(r, 64), face(id), x, y, 0.0105)
}
function groupAt(g: T.Group, p: XYZ, tilt: number, name: string) {
  const local = new T.Group()
  local.name = name
  local.position.set(...p)
  local.rotation.set(0, PI / 2, tilt, 'ZXY')
  g.add(local)
  return local
}
function instruments(g: T.Group, f: Trim) {
  const p = groupAt(g, [-0.481, 0.631, 0.36], 0.212, 'Veglia instruments')
  const { block, disk, ring } = tools(p)
  const { dark, seal, vinyl, metal } = f
  block(vinyl, [0, -0.009, -0.085], [0.449, 0.196, 0.19], 0.029)
  block(seal, [0, 0.009, -0.003], [0.421, 0.157, 0.018], 0.012)
  block(dark, [0, 0.008, 0.003], [0.416, 0.15, 0.008], 0.007)
  block(vinyl, [0, 0.093, -0.036], [0.438, 0.025, 0.174], 0.012)
  block(seal, [0, 0.081, 0.019], [0.419, 0.005, 0.051], 0.002)
  for (const side of [-1, 1]) {
    const x = side * 0.211
    block(vinyl, [x, 0.006, 0.004], [0.014, 0.159, 0.056], 0.006)
    for (const h of [-1, 1]) disk(metal, [side * 0.194, h * 0.053 + 0.007, 0.008], 0.0029, 0.003, 8)
    block(seal, [side * 0.175, 0.011, 0.006], [0.029, 0.115, 0.01], 0.004)
    for (let i = 0; i < 6; i++) {
      const color = new T.MeshBasicMaterial({
        toneMapped: false,
        color: [0x8f3a2e, 0x77602a, 0x3d6c47, 0x2e465d, 0x7f2922, 0x54291f][i],
      })
      color.name = 'Tell-tale'
      block(color, [side * 0.175, 0.067 - i * 0.017, 0.011], [0.021, 0.011, 0.0015], 0.0006)
      block(seal, [side * 0.175, 0.067 - i * 0.017, 0.012], [0.01, 0.003, 0.001])
    }
    disk(seal, [side * 0.177, -0.052, 0.017], 0.011, 0.021)
    ring(vinyl, [side * 0.177, -0.052, 0.029], 0.009, 0.002)
  }
  instrument(p, f, 'Speedometer', -0.09, 0.01, 0.058)
  instrument(p, f, 'Tachometer', 0.09, 0.01, 0.058)
  instrument(p, f, 'Oil pressure', 0, 0.0435, 0.026)
  instrument(p, f, 'Coolant', 0, -0.021, 0.026)
  const pen = new T.MeshBasicMaterial({ toneMapped: false, color: 0xff792f, side: T.DoubleSide })
  pen.name = 'Tachometer needle'
  const pointer = new T.Shape()
  pointer.moveTo(-0.0018, -0.008)
  pointer.lineTo(0.0018, -0.008)
  pointer.lineTo(0.00077, 0.049)
  pointer.lineTo(-0.00077, 0.049)
  pointer.closePath()
  const needle = add(p, pen.name, new T.ShapeGeometry(pointer), pen, 0.09, 0.01, 0.012)
  for (const x of [-0.09, 0.09]) {
    disk(dark, [x, 0.01, 0.014], 0.0051, 0.003)
    ring(vinyl, [x, 0.01, 0.015], 0.0048, 0.001)
  }
  const setDisplay = (rpm: number) => {
    needle.rotation.z = reading(rpm)
  }
  setDisplay(950)
  return setDisplay
}

function vent(g: T.Group, f: Trim, x: number, y: number, w: number, h: number) {
  const { block } = tools(g)
  block(f.vinyl, [x, y, 0.004], [w + 0.012, h + 0.011, 0.019], 0.004)
  block(f.seal, [x, y, 0.013], [w, h, 0.009], 0.003)
  for (let i = -2; i <= 2; i++) {
    block(f.steel, [x, y + i * h * 0.174, 0.018], [w - 0.006, 0.0035, 0.009], 0.001).rotation.x = -0.214
  }
  for (let i = -1; i <= 1; i++) block(f.vinyl, [x + w * 0.283 * i, y, 0.017], [0.0025, h - 0.001, 0.004])
  block(f.vinyl, [x, y, 0.022], [0.019, 0.012, 0.01], 0.003)
  for (let k = -1; k <= 1; k++) block(f.steel, [x, y + 0.003 * k, 0.027], [0.016, 0.001, 0.0015])
}
function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, leather, welt, steel, metal } = f
  const { block } = tools(g)
  // Black stitched upper pad over the leather dashboard.
  block(vinyl, [-0.757, 0.653, 0], [0.517, 0.105, 1.432], 0.026)
  block(vinyl, [-0.703, 0.679, 0], [0.348, 0.093, 1.436], 0.021)
  block(dark, [-0.808, 0.686, 0], [0.535, 0.061, 1.348], 0.021)
  block(vinyl, [-0.637, 0.592, 0], [0.258, 0.163, 1.393], 0.027)
  block(leather, [-0.613, 0.516, 0], [0.22, 0.108, 1.381], 0.021)
  block(leather, [-0.629, 0.469, 0], [0.135, 0.072, 1.366], 0.019)
  block(seal, [-0.502, 0.57, 0], [0.01, 0.007, 1.38], 0.002)
  for (const side of [-1, 1]) {
    block(seal, [-0.835, 0.726, 0.371 * side], [0.033, 0.004, 0.441], 0.002)
    for (let i = -1; i <= 1; i++)
      block(vinyl, [-0.835 + i * 0.008, 0.728, 0.371 * side], [0.003, 0.003, 0.433])
    block(vinyl, [-0.67, 0.692, 0.692 * side], [0.19, 0.056, 0.085], 0.019)
  }
  const dash = groupAt(g, [-0.502, 0.623, 0], 0.036, 'Fascia')
  const toolsFace = tools(dash)
  for (const x of [-0.637, 0.637]) vent(dash, f, x, 0.018, 0.079, 0.068)
  for (const x of [-0.099, 0, 0.099]) vent(dash, f, x, 0.018, 0.087, 0.068)
  toolsFace.block(vinyl, [-0.371, 0.016, 0.003], [0.402, 0.068, 0.015], 0.007)
  toolsFace.block(dark, [-0.371, -0.028, 0.007], [0.411, 0.003, 0.007])
  toolsFace.block(welt, [-0.371, -0.106, 0.002], [0.388, 0.071, 0.009], 0.005)
  toolsFace.block(leather, [-0.371, -0.106, 0.004], [0.381, 0.066, 0.012], 0.005)
  toolsFace.block(steel, [-0.371, -0.093, 0.011], [0.077, 0.017, 0.018], 0.003)
  toolsFace.disk(metal, [-0.371, -0.094, 0.023], 0.007, 0.005)
  toolsFace.block(seal, [-0.371, -0.094, 0.026], [0.001, 0.008, 0.002])
  legend(dash, 'Testarossa badge', [-0.292, 0.02, 0.011], 0.169, 0.037, (c) => {
    c.fillStyle = '#d6d0ba'
    c.font = 'italic 900 103px Arial,sans-serif'
    c.fillText('testarossa', 8, 104, 477)
    c.fillRect(47, 19, 426, 6)
  })
  const controls = groupAt(g, [-0.446, 0.491, 0], 0.311, 'Centre stack')
  const bank = tools(controls)
  bank.block(vinyl, [0, -0.003, -0.055], [0.257, 0.206, 0.118], 0.018)
  bank.block(seal, [0, 0.006, 0.002], [0.241, 0.173, 0.013], 0.004)
  bank.block(steel, [0, 0.058, 0.012], [0.217, 0.04, 0.013], 0.003)
  bank.block(vinyl, [0, 0.058, 0.015], [0.212, 0.036, 0.011], 0.003)
  bank.block(seal, [0, 0.044, 0.021], [0.087, 0.004, 0.009], 0.001)
  bank.block(dark, [0, -0.025, 0.008], [0.231, 0.104, 0.01], 0.006)
  for (const s of [-1, 1]) {
    bank.disk(dark, [s * 0.086, 0.058, 0.023], 0.013, 0.018, 26)
    bank.ring(steel, [s * 0.086, 0.058, 0.032], 0.011, 0.0018)
    bank.block(metal, [s * 0.086, 0.067, 0.033], [0.0015, 0.005, 0.001])
    bank.disk(vinyl, [s * 0.087, -0.024, 0.024], 0.016, 0.022, 26)
    bank.block(leather, [s * 0.087, -0.014, 0.035], [0.002, 0.007, 0.001])
  }
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * 0.023
    bank.block(dark, [x, 0.053, 0.021], [0.022, 0.016, 0.009], 0.002)
    bank.block(steel, [x, 0.06, 0.025], [0.019, 0.004, 0.002], 0.0005)
  }
  legend(controls, 'Stereo presets', [0, 0.053, 0.026], 0.13, 0.016, (c) => {
    const { print } = printing(c)
    print('1       2       3       4       5       6', 256, 64, 40, '#e6d9c4')
  })
  instrument(controls, f, 'Oil temp', -0.035, -0.024, 0.027)
  instrument(controls, f, 'Fuel', 0.035, -0.024, 0.027)
}
function consoleTrim(g: T.Group, f: Trim) {
  const { block, line } = tools(g)
  const { dark, chrome, metal, seal, leather, welt, steel, vinyl } = f
  block(welt, [-0.046, 0.239, 0], [1.105, 0.119, 0.263], 0.021)
  block(leather, [-0.039, 0.292, 0], [1.068, 0.097, 0.267], 0.024)
  block(leather, [-0.247, 0.349, 0], [0.51, 0.08, 0.264], 0.019, -0.121)
  block(seal, [-0.094, 0.354, 0], [0.624, 0.046, 0.225], 0.013, -0.12)
  block(vinyl, [0.372, 0.337, 0], [0.274, 0.023, 0.21], 0.006)
  block(leather, [0.381, 0.363, 0], [0.258, 0.057, 0.235], 0.019)
  block(welt, [0.236, 0.35, 0], [0.012, 0.031, 0.222], 0.004)
  const c = new T.Group()
  c.position.set(-0.171, 0.388, 0)
  c.rotation.z = -0.12
  c.name = 'Central tunnel'
  g.add(c)
  const deck = tools(c)
  deck.block(steel, [0, 0.001, 0], [0.372, 0.006, 0.196], 0.004)
  deck.block(dark, [0, 0.005, 0], [0.344, 0.006, 0.18], 0.003)
  // The exposed five-speed gate is a single piece of aluminium, pierced by three slots.
  const plate = new T.Shape()
  plate.moveTo(-0.063, -0.061)
  plate.lineTo(0.063, -0.061)
  plate.lineTo(0.063, 0.061)
  plate.lineTo(-0.063, 0.061)
  plate.closePath()
  const cut = new T.Path()
  cut.moveTo(-0.042, 0.008)
  for (const k of [-0.035, 0, 0.035]) {
    cut.lineTo(k - 0.007, 0.008)
    cut.lineTo(k - 0.007, 0.047)
    cut.absarc(k, 0.047, 0.007, PI, 0, true)
    cut.lineTo(k + 0.007, 0.008)
  }
  cut.lineTo(0.042, -0.008)
  for (const k of [0.035, 0, -0.035]) {
    cut.lineTo(k + 0.007, -0.008)
    cut.lineTo(k + 0.007, -0.047)
    cut.absarc(k, -0.047, 0.007, 0, -PI, true)
    cut.lineTo(k - 0.007, -0.008)
  }
  cut.closePath()
  plate.holes.push(cut)
  const gate = new T.ExtrudeGeometry(plate, {
    depth: 0.004,
    bevelSize: 0.00069,
    bevelThickness: 0.00064,
    bevelSegments: 2,
    curveSegments: 10,
  })
  add(c, 'Gated five speed', gate.rotateX(-PI / 2).rotateY(PI / 2), metal, 0, 0.009, 0)
  for (const x of [-0.05, 0.05])
    for (const z of [-0.053, 0.053]) {
      oval(c, 'Gate screw', chrome, V(x, 0.014, z), 0.0034, 0.0016, 0.0034, 12)
      deck.block(dark, [x, 0.0156, z], [0.004, 0.0004, 0.0009]).rotation.y = x * z * 480
    }
  line(
    chrome,
    0.0053,
    [
      [-0.171, 0.378, 0],
      [-0.16, 0.555, 0],
    ],
    2,
  )
  oval(g, 'Polished collar', metal, V(-0.161, 0.523, 0), 0.01, 0.017, 0.01, 20)
  oval(g, 'Shift knob', dark, V(-0.16, 0.55, 0), 0.027, 0.027, 0.027, 42)
  const pattern = new T.MeshBasicMaterial({ toneMapped: false })
  pattern.map = tex(256, 256, (c) => {
    c.fillStyle = '#171719'
    c.fillRect(0, 0, 256, 256)
    const { print } = printing(c)
    const ink = '#efe9dc'
    print('R  2  4', 128, 68, 39, ink)
    print('1  3  5', 128, 193, 39, ink)
    for (const x of [76, 128, 180]) c.fillRect(x - 2, 96, 4, 64)
    c.fillRect(75, 126, 107, 4)
  })
  pattern.name = 'Five speed pattern'
  add(g, 'Shift pattern', new T.CircleGeometry(0.016, 36), pattern, -0.143, 0.5715, 0).rotation.set(
    0,
    PI / 2,
    0.914,
    'ZXY',
  )
  // Sliders, rocker switches, power window controls and ashtray.
  deck.block(vinyl, [-0.116, 0.009, 0], [0.082, 0.011, 0.147], 0.004)
  for (const x of [-0.098, -0.119, -0.14]) {
    deck.block(seal, [x, 0.015, 0], [0.008, 0.005, 0.121], 0.001)
    deck.block(steel, [x, 0.025, (x + 0.113) * 1.5], [0.018, 0.023, 0.012], 0.003)
    deck.block(metal, [x, 0.037, (x + 0.113) * 1.5], [0.009, 0.001, 0.004], 0.0005)
  }
  const controlsLabel = legend(c, 'Ventilation settings', [-0.169, 0.013, 0], 0.11, 0.018, (ctx) => {
    const { print } = printing(ctx)
    print('MIN         A/C         MAX', 256, 62, 45, '#ded9bf')
  })
  controlsLabel.rotation.set(0, PI / 2, PI / 2, 'ZXY')
  for (let j = 0; j < 6; j++) {
    const z = 0.025 * (j - 2.5)
    deck.block(seal, [0.102, 0.01, z], [0.047, 0.008, 0.024], 0.002)
    deck.block(vinyl, [0.101, 0.017, z], [0.04, 0.014, 0.02], 0.003, j % 2 ? 0.14 : -0.14)
    deck.block(j === 0 ? f.red : metal, [0.101, 0.024, z], [0.006, 0.001, 0.009], 0.0005)
  }
  deck.block(vinyl, [0.261, -0.008, 0], [0.183, 0.016, 0.182], 0.007)
  deck.block(dark, [0.261, 0.001, 0], [0.178, 0.012, 0.177], 0.007)
  deck.block(steel, [0.257, 0.007, 0], [0.145, 0.006, 0.129], 0.002)
  deck.block(vinyl, [0.267, 0.01, 0], [0.119, 0.005, 0.122], 0.002)
  deck.block(metal, [0.22, 0.014, 0], [0.004, 0.005, 0.091], 0.001)
}

export function createCard(door: T.Group, finish: Finish, side: number) {
  const f = getTrim(finish)
  const { leather, welt, vinyl, dark, seal, metal } = f
  const { block, disk, ring, line } = tools(door)
  const z = (t: number) => side * (0.73 - t)
  block(leather, [-0.144, 0.471, z(-0.014)], [1.281, 0.492, 0.032], 0.012)
  block(vinyl, [-0.144, 0.713, z(-0.003)], [1.287, 0.072, 0.059], 0.013)
  block(seal, [-0.144, 0.676, z(0.019)], [1.27, 0.006, 0.013])
  block(welt, [-0.112, 0.528, z(0.003)], [1.115, 0.235, 0.008], 0.004)
  block(leather, [-0.112, 0.528, z(0.007)], [1.107, 0.228, 0.013], 0.006)
  for (let i = 0; i < 6; i++) {
    const y = 0.507 + 0.023 * i
    block(f.inset, [0.134, y, z(0.013)], [0.549, 0.0228, 0.014], 0.006)
  }
  block(vinyl, [-0.086, 0.457, z(0.038)], [0.853, 0.069, 0.083], 0.014)
  block(leather, [-0.086, 0.465, z(0.04)], [0.851, 0.056, 0.088], 0.012)
  block(welt, [-0.086, 0.448, z(0.083)], [0.811, 0.003, 0.0018], 0.001)
  block(dark, [-0.31, 0.58, z(0.018)], [0.169, 0.063, 0.016], 0.004)
  block(vinyl, [-0.31, 0.58, z(0.027)], [0.142, 0.044, 0.008], 0.003)
  block(metal, [-0.304, 0.574, z(0.032)], [0.097, 0.013, 0.014], 0.004)
  line(
    vinyl,
    0.015,
    [
      [-0.215, 0.464, z(0.066)],
      [-0.197, 0.522, z(0.064)],
      [-0.191, 0.598, z(0.053)],
      [-0.208, 0.653, z(0.018)],
    ],
    16,
  )
  block(seal, [0.02, 0.324, z(0.016)], [0.789, 0.102, 0.032], 0.012)
  block(leather, [0.024, 0.317, z(0.034)], [0.783, 0.095, 0.017], 0.008)
  block(welt, [0.02, 0.356, z(0.042)], [0.759, 0.003, 0.003], 0.001)
  disk(vinyl, [-0.566, 0.354, z(0.019)], 0.094, 0.022, 48)
  disk(seal, [-0.566, 0.354, z(0.031)], 0.081, 0.008, 48)
  ring(dark, [-0.566, 0.354, z(0.036)], 0.085, 0.004, 48)
  for (let i = -13; i <= 13; i++)
    block(
      vinyl,
      [-0.566, 0.354 + i * 0.0058, z(0.036)],
      [2 * Math.sqrt(0.081 ** 2 - (i * 0.0058) ** 2), 0.0025, 0.002],
    )
  block(dark, [0.378, 0.747, z(0.006)], [0.012, 0.039, 0.012], 0.005)
}
export function createCabin(g: T.Group, finish: Finish) {
  const f = getTrim(finish)
  const { carpet, leather, seal, metal, vinyl, dark } = f
  const { block, line } = tools(g)
  block(carpet, [-0.144, 0.18, 0], [1.358, 0.026, 1.453], 0.009)
  block(carpet, [-0.794, 0.397, 0], [0.047, 0.428, 1.45])
  block(carpet, [-0.579, 0.294, 0], [0.364, 0.198, 0.232], 0.019)
  block(dark, [-0.613, 0.443, 0], [0.209, 0.032, 1.386], 0.009)
  block(leather, [0.506, 0.492, 0], [0.043, 0.622, 1.448], 0.01)
  block(vinyl, [0.497, 0.787, 0], [0.056, 0.048, 1.36], 0.009)
  for (const s of [-1, 1]) {
    block(carpet, [-0.684, 0.348, s * 0.686], [0.208, 0.342, 0.076], 0.023)
    block(dark, [-0.373, 0.195, s * 0.386], [0.694, 0.013, 0.451], 0.006)
    block(carpet, [-0.115, 0.21, s * 0.685], [1.218, 0.06, 0.104], 0.01)
    bucket(g, f, 0.392 * s)
  }
  // Leather-wrapped handbrake by the driver's sill.
  block(vinyl, [0.239, 0.241, 0.673], [0.151, 0.062, 0.051], 0.014)
  block(dark, [0.124, 0.272, 0.673], [0.249, 0.03, 0.028], 0.011, -0.196)
  block(vinyl, [0.023, 0.293, 0.673], [0.152, 0.037, 0.036], 0.015, -0.15)
  line(
    metal,
    0.007,
    [
      [-0.064, 0.306, 0.673],
      [-0.044, 0.303, 0.673],
    ],
    2,
  )
  // Hanging pedals and rest plate.
  for (let i = 0; i < 3; i++) {
    const z = 0.298 + 0.101 * i
    const y = i ? 0.275 : 0.256
    line(
      dark,
      0.009,
      [
        [-0.676, 0.51, z],
        [-0.647, 0.342, z],
        [-0.596, y, z],
      ],
      8,
    )
    block(metal, [-0.592, y, z], [0.013, i ? 0.072 : 0.104, i ? 0.064 : 0.051], 0.004, 0.21)
    for (let j = -2; j <= 2; j++)
      block(seal, [-0.584, y + 0.001, z + j * 0.009], [0.003, i ? 0.056 : 0.093, 0.004], 0.001, 0.21)
  }
  block(dark, [-0.629, 0.248, 0.603], [0.012, 0.123, 0.071], 0.005, 0.468)
  dashboard(g, f)
  const setDisplay = instruments(g, f)
  consoleTrim(g, f)
  return { setDisplay, ...steering(f) }
}
