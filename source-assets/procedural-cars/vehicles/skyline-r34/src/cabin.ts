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

// MFD pages are synthetic instrument readings. Selecting a page only swaps a texture.
function monitorPage(page: number) {
  return tex(768, 432, (c) => {
    const lime = '#99e558',
      orange = '#ff8b54',
      ink = '#eee7d4',
      blue = '#72d5fc'
    const g = c.createLinearGradient(0, 0, 0, 432)
    g.addColorStop(0, '#213442')
    g.addColorStop(0.2, '#07111f')
    g.addColorStop(1, '#080d17')
    c.fillStyle = g
    c.fillRect(0, 0, 768, 432)
    const print = (
      t: string,
      x: number,
      y: number,
      size = 28,
      col = ink,
      align: CanvasTextAlign = 'left',
    ) => {
      c.fillStyle = col
      c.font = 'bold ' + size + 'px Arial, sans-serif'
      c.textAlign = align
      c.textBaseline = 'middle'
      c.fillText(t, x, y)
    }
    const fill = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col
      c.fillRect(x, y, w, h)
    }
    const circle = (x: number, y: number, r: number, col: string, width: number) => {
      c.strokeStyle = col
      c.lineWidth = width
      c.beginPath()
      c.arc(x, y, r, 0, 2 * PI)
      c.stroke()
    }
    print(['MULTI MONITOR', 'BOOST PRESSURE', 'G METER'][page], 26, 30, 33)
    print('V·spec II', 730, 31, 28, blue, 'right')
    fill(18, 56, 732, 3, '#b0b6b9')
    if (page === 0) {
      const readings = [
        ['BOOST', '−0.54', 'bar', 0.224],
        ['THROTTLE', '0', '%', 0],
        ['INJECTOR', '3', '%', 0.03],
        ['OIL TEMP', '82', '°C', 0.498],
        ['WATER TEMP', '86', '°C', 0.568],
        ['INTAKE TEMP', '32', '°C', 0.276],
        ['EXHAUST', '387', '°C', 0.403],
      ] as const
      readings.forEach(([title, value, unit, frac], i) => {
        const y = 87 + i * 50
        print(title, 24, y, 27)
        fill(236, y - 15, 331, 30, '#78818b')
        fill(239, y - 12, 325, 24, '#0b1521')
        fill(239, y - 12, Math.max(3, 325 * frac), 24, lime)
        for (let j = 1; j < 10; j++) fill(239 + j * 32.5, y - 12, 2, 24, '#384855')
        fill(532, y - 17, 4, 34, orange)
        print(value, 674, y, 31, ink, 'right')
        print(unit, 685, y, 23, blue)
      })
    } else if (page === 1) {
      c.save()
      c.translate(255, 246)
      const theta = (i: number) => PI * (0.73 + (1.54 * i) / 50)
      c.lineWidth = 13
      for (const [lo, hi, col] of [
        [0, 20, blue],
        [20, 42, lime],
        [42, 50, orange],
      ] as const) {
        c.strokeStyle = col
        c.beginPath()
        c.arc(0, 0, 158, theta(lo), theta(hi))
        c.stroke()
      }
      for (let i = 0; i <= 50; i++) {
        const a = theta(i)
        c.save()
        c.rotate(a)
        fill(i % 5 ? 140 : 129, -2, i % 5 ? 10 : 21, 4, ink)
        c.restore()
        if (i % 10 === 0)
          print((i / 20 - 1).toFixed(1), Math.cos(a) * 101, Math.sin(a) * 101, 22, ink, 'center')
      }
      c.save()
      c.rotate(theta(9.2))
      fill(-21, -4, 160, 8, '#ff4536')
      c.restore()
      circle(0, 0, 14, ink, 6)
      print('bar', 0, 63, 26, blue, 'center')
      c.restore()
      print('BOOST', 521, 126, 29, blue)
      print('−0.54', 516, 189, 70)
      fill(516, 239, 184, 2, '#647886')
      print('PEAK', 521, 287, 26, orange)
      print('+0.85', 519, 347, 50)
    } else {
      for (const r of [40, 80, 120, 160]) circle(248, 244, r, blue, 2.5)
      fill(67, 243, 362, 2, '#91aebd')
      fill(247, 69, 2, 349, '#91aebd')
      for (let j = -4; j <= 4; j++) {
        fill(247 + j * 40, 237, 2, 14, ink)
        fill(241, 243 + j * 40, 14, 2, ink)
      }
      circle(248, 244, 12, lime, 10)
      print('LATERAL', 483, 128, 28, blue)
      print('0.00 G', 481, 183, 54)
      print('LONGITUDINAL', 483, 275, 27, blue)
      print('0.00 G', 481, 330, 54)
    }
  })
}

function display(g: T.Group, f: Trim) {
  const pod = new T.Group()
  g.add(pod)
  pod.position.set(-0.288, 0.946, 0)
  pod.rotation.set(0, PI / 2 + 0.124, 0.146, 'ZXY')
  const { block, disk, ring } = tools(pod)
  const { seal, vinyl, dark, metal, steel } = f
  block(vinyl, [0, -0.031, -0.084], [0.267, 0.195, 0.173], 0.025)
  block(steel, [0, -0.004, 0.005], [0.249, 0.142, 0.012], 0.006)
  block(dark, [0, -0.004, 0.011], [0.244, 0.137, 0.011], 0.005)
  block(seal, [-0.021, -0.004, 0.018], [0.182, 0.111, 0.009], 0.004)
  const pages = [0, 1, 2].map(monitorPage)
  const lcd = new T.MeshBasicMaterial({ map: pages[0], toneMapped: false })
  lcd.name = 'MFD'
  add(pod, 'Multi-function display', new T.PlaneGeometry(0.173, 0.0973), lcd, -0.021, -0.004, 0.023)
  disk(metal, [0.093, -0.028, 0.024], 0.018, 0.015)
  ring(dark, [0.093, -0.028, 0.031], 0.015, 0.0026, 24)
  disk(vinyl, [0.093, -0.028, 0.034], 0.011, 0.009)
  for (const y of [0.011, 0.037]) {
    disk(seal, [0.094, y, 0.02], 0.009, 0.01)
    disk(steel, [0.094, y, 0.025], 0.004, 0.002, 12)
  }
  block(vinyl, [0, 0.066, 0.007], [0.253, 0.015, 0.059], 0.006)
  return (mode: number) => {
    lcd.map = pages[mode] ?? pages[0]
  }
}

function gauges() {
  const marks = mat(0xffffff, 0.051, 0.463)
  marks.name = 'Gauge markings'
  marks.map = tex(2048, 256, (c) => {
    const white = '#eeeef4',
      red = '#fe2429'
    c.fillStyle = '#12141a'
    c.fillRect(0, 0, 2048, 256)
    const print = (t: string, x: number, y: number, n: number, col = white) => {
      c.fillStyle = col
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = 'bold ' + n + 'px Arial, sans-serif'
      c.fillText(t, x, y)
    }
    const line = (angle: number, lo: number, hi: number, w: number, col: string) => {
      c.save()
      c.rotate(angle)
      c.fillStyle = col
      c.fillRect(-w / 2, -hi, w, hi - lo)
      c.restore()
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(i * 256 + 128, 128)
      if (i < 4) {
        const main = i < 2,
          n = i === 0 ? 10 : i === 1 ? 9 : 4,
          arc = main ? 4.55 : 3.73
        for (let j = 0; j <= n * 5; j++) {
          const a = (j / (n * 5) - 0.5) * arc
          const color = (i === 0 && j >= 40) || (i === 2 && j > 17) || (i === 3 && j < 3) ? red : white
          if (main || j % 5 === 0) line(a, j % 5 ? 102 : 88, 113, main ? 3.5 : 5, color)
          if (j % 5 === 0) {
            const value = main
              ? String(i === 0 ? j / 5 : j * 4)
              : [
                  ['C', 'H'],
                  ['E', 'F'],
                ][i - 2][j === 0 ? 0 : 1]
            if (main || j === 0 || j === 20)
              print(value, 71 * Math.sin(a), -71 * Math.cos(a), main ? 17 : 25, color)
          }
        }
        print(['x1000r/min', 'km/h', 'TEMP', 'FUEL'][i], 0, main ? 46 : 52, main ? 13 : 23)
        line([-1.89, -2.276, -0.12, 0.82][i], -14, 102, main ? 5 : 8, red)
        c.fillStyle = '#39383d'
        c.beginPath()
        c.arc(0, 0, 10, 0, PI * 2)
        c.fill()
      } else if (i === 4) {
        print('1   3   5', 0, -62, 43)
        print('2   4   6', 0, 61, 43)
        c.fillStyle = white
        for (const x of [-59, 0, 59]) c.fillRect(x - 3, -32, 6, 64)
        c.fillRect(-59, -3, 147, 6)
        c.fillRect(85, -3, 6, 33)
        print('R', 94, 46, 21, red)
      } else if (i === 5) {
        c.save()
        c.transform(1.23, 0, -0.092, 1, 0, 0)
        print('GT', -2, -58, 89)
        c.font = '900 154px Arial, sans-serif'
        c.lineWidth = 8
        c.strokeStyle = white
        c.strokeText('R', 3, 42)
        c.fillStyle = '#ed1727'
        c.fillText('R', 3, 42)
        c.restore()
      } else if (i === 6) {
        c.fillStyle = '#18294c'
        c.fillRect(-128, -128, 256, 256)
        c.scale(0.467, 1)
        print('FM   81.3    ST', 0, 0, 69, '#b5eaff')
      } else {
        c.fillStyle = '#b5c4b4'
        c.fillRect(-128, -128, 256, 256)
        c.scale(0.48, 1)
        print('AUTO  22.0 °C', 0, 0, 76, '#22212b')
      }
      c.restore()
    }
  })
  return marks
}

function mark(g: T.Group, m: T.Material, index: number, geo: T.BufferGeometry, p: XYZ) {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + index) / 8)
  return add(g, 'Markings', geo, m, ...p)
}

function getTrim(f: Finish) {
  const vinyl = mat(0x32343b, 0.054, 0.508)
  vinyl.name = 'Dash vinyl'
  const steel = mat(0x777d88, 0.525, 0.378)
  steel.name = 'Titanium trim'
  const metal = mat(0xc0bfbc, 0.643, 0.314)
  metal.name = 'Alloy pedals'
  const suede = mat(0x484952, 0.017, 0.874)
  suede.name = 'Graphite suede'
  const cloth = mat(0xffffff, 0.01, 0.803)
  cloth.name = 'Woven cloth'
  cloth.map = tex(512, 512, (c) => {
    c.fillStyle = '#60646e'
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#92949d'
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 64; i++) c.fillRect(8 * i + 4 * (j % 2), 4 * j, 2, 2)
  })
  cloth.map.wrapS = cloth.map.wrapT = T.RepeatWrapping
  cloth.map.repeat.set(1, 2)
  const red = mat(0xaa1b20, 0.05, 0.588)
  red.name = 'Crimson stitching'
  const carpet = mat(0x212225, 0.019, 0.94)
  carpet.name = 'Carpet'
  return { ...f, vinyl, metal, steel, suede, cloth, red, carpet, marks: gauges() }
}
type Trim = ReturnType<typeof getTrim>

// Distance along upholstery, X, height, half width and side support.
const SEAT = [
  [0, -0.044, 0.268, 0.183, 0],
  [0.058, -0.076, 0.318, 0.216, 0.004],
  [0.103, -0.047, 0.357, 0.226, 0.014],
  [0.217, 0.068, 0.356, 0.23, 0.047],
  [0.318, 0.166, 0.33, 0.23, 0.077],
  [0.427, 0.273, 0.308, 0.229, 0.074],
  [0.486, 0.332, 0.316, 0.225, 0.069],
  [0.543, 0.369, 0.363, 0.221, 0.086],
  [0.692, 0.383, 0.511, 0.222, 0.111],
  [0.827, 0.41, 0.638, 0.214, 0.097],
  [0.92, 0.436, 0.731, 0.216, 0.079],
  [1, 0.45, 0.809, 0.238, 0.05],
  [1.055, 0.461, 0.862, 0.24, 0.029],
  [1.118, 0.471, 0.923, 0.22, 0.015],
  [1.16, 0.477, 0.964, 0.154, 0.012],
  [1.22, 0.486, 1.023, 0.111, 0.003],
  [1.324, 0.504, 1.125, 0.097, 0],
  [1.356, 0.516, 1.155, 0.071, 0],
  [1.369, 0.53, 1.16, 0.043, 0],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, red, seal, vinyl, metal, dark } = f
  const { block, disk, ring } = tools(g)
  const end = 1.369
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.003) - spline(SEAT, t - 0.003)
    const dy = spline(SEAT, t + 0.003, 2) - spline(SEAT, t - 0.003, 2)
    const d = Math.hypot(dx, dy)
    const a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * (smooth(0.537, 0.858, a) - 0.411 * smooth(0.865, 1, a))
    const cross = (1 - smooth(0.521, 0.605, a)) * smooth(0.254, 0.282, t) * (1 - smooth(0.922, 0.95, t))
    const ribs = cross * (0.013 - 0.007 * Math.cos(((t - 0.503) * PI) / 0.091) ** 8)
    const depth = back ? -0.062 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(0.905, 1.04, t), 1 - smooth(0.05, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const start = 0.958,
    finish = 1.152
  const band = 0.575
  for (const s of [-1, 1]) {
    patch(g, 'Bolster', cloth, 8, 104, (u, v) => face(start * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Insert welt', vinyl, 0.002, (t) => face(mix(0.25, start, t), band * s), 70)
    sweep(g, 'Red thread', red, 0.0013, (t) => face(mix(0.108, 0.952, t), 0.949 * s), 84)
    const cap = s < 0 ? 0 : end
    patch(g, 'Upholstery edge', suede, 4, 112, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    patch(g, 'Seat cap', suede, 20, 3, (u, v) =>
      face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v),
    )
    // Each harness slot is a through opening with a rolled metal ring and a dark inner wall.
    // Interpolate the four sides of the fabric to an inclined rounded rectangle in seat UVs.
    const slot = (u: number, v: number, back = false) => {
      const a = 2 * PI * u,
        dx = Math.cos(a),
        dy = Math.sin(a)
      const q = Math.max(Math.abs(dx), Math.abs(dy))
      const round = (n: number) => Math.sign(n) * Math.abs(n) ** 0.46
      const k = 0.485 + 0.187 * round(dx)
      const t = 1.049 + 0.018 * round(dy) - 0.055 * (k - 0.485)
      const p = face(
        mix(t, mix(start, finish, 0.5 + (0.5 * dy) / q), v),
        s * mix(k, 0.5 + (0.5 * dx) / q, v),
        back,
      )
      return p
    }
    for (const back of [false, true]) {
      patch(g, 'Shoulder', back ? suede : cloth, 64, 9, (u, v) => slot(u, v, back))
      sweep(g, 'Slot trim', back ? dark : metal, 0.0054, (u) => slot(u, 0, back), 56)
    }
    patch(g, 'Belt eye', seal, 64, 3, (u, v) => slot(u, 0).lerp(slot(u, 0, true), v))
    block(dark, [0.157, 0.239, z + s * 0.156], [0.469, 0.047, 0.036], 0.005)
    block(dark, [0.295, 0.315, z + s * 0.219], [0.175, 0.075, 0.028], 0.013)
    disk(vinyl, [0.234, 0.303, z + s * 0.239], 0.037, 0.023)
    ring(dark, [0.234, 0.303, z + s * 0.251], 0.025, 0.003, 24)
    disk(dark, [0.361, 0.345, z + s * 0.221], 0.057, 0.019)
    block(vinyl, [0.371, 0.369, z + s * 0.233], [0.069, 0.018, 0.011], 0.006, 0.621)
  }
  patch(g, 'Seat cushion', cloth, 18, 26, (u, v) => face(0.25 * v, band * (2 * u - 1)))
  patch(g, 'Suede insert', suede, 18, 78, (u, v) => face(0.25 + (start - 0.25) * v, band * (2 * u - 1)))
  for (const t of [0.25, 0.503, 0.594, 0.685, 0.776, 0.867, 0.958])
    sweep(g, 'Rib stitching', vinyl, 0.00145, (u) => face(t, (u * 2 - 1) * band), 16)
  patch(g, 'Seat shell', suede, 8, 53, (u, v) => face(start * v, 2 * u - 1, true), true)
  for (const back of [false, true])
    patch(
      g,
      'Headrest',
      back ? suede : cloth,
      16,
      28,
      (u, v) => face(mix(finish, end, v), 2 * u - 1, back),
      back,
    )
  block(seal, [0.149, 0.264, z], [0.411, 0.082, 0.39], 0.024)
}

function steering(g: T.Group, f: Trim) {
  const { dark, seal, steel, red, metal, vinyl, marks } = f
  const wheel = new T.Group()
  g.add(wheel)
  wheel.position.set(-0.069, 0.745, -0.361)
  wheel.rotation.set(0, PI / 2, 0.276, 'ZXY')
  const { disk, ring, line, block } = tools(wheel)
  disk(seal, [0, 0, -0.12], 0.045, 0.239, 32)
  for (let k = 0; k < 6; k++) disk(vinyl, [0, 0, -0.078 + 0.009 * k], 0.052, 0.005)
  add(wheel, 'Leather rim', new T.TorusGeometry(0.17, 0.017, 12, 72), vinyl, 0, 0, 0.022)
  ring(red, [0, 0, 0.026], 0.1536, 0.00115, 72)
  for (const a of [0.133, PI - 0.133, -PI / 2]) {
    const spoke = new T.Group()
    wheel.add(spoke)
    spoke.rotation.z = a
    const { block: pad } = tools(spoke)
    pad(vinyl, [0.123, 0, 0.017], [0.085, 0.044, 0.038], 0.013)
    pad(dark, [0.098, 0, 0.012], [0.012, 0.061, 0.051], 0.005)
    pad(vinyl, [0.148, 0, 0.02], [0.023, 0.055, 0.034], 0.011)
  }
  const cushion = new T.Shape()
  cushion.moveTo(-0.089, 0.046)
  cushion.quadraticCurveTo(0, 0.116, 0.089, 0.046)
  cushion.lineTo(0.084, -0.008)
  cushion.quadraticCurveTo(0.034, -0.032, 0.031, -0.097)
  cushion.lineTo(-0.031, -0.097)
  cushion.quadraticCurveTo(-0.034, -0.032, -0.084, -0.008)
  cushion.closePath()
  add(
    wheel,
    'Airbag',
    new T.ExtrudeGeometry(cushion, {
      depth: 0.028,
      bevelThickness: 0.018,
      bevelSize: 0.007,
      bevelSegments: 4,
      curveSegments: 11,
    }),
    vinyl,
  )
  disk(dark, [0, 0.004, 0.046], 0.046, 0.008, 40)
  disk(metal, [0, 0.004, 0.05], 0.034, 0.005, 40)
  mark(wheel, marks, 5, new T.CircleGeometry(0.025, 40), [0, 0.004, 0.053])
  ring(steel, [0, 0.004, 0.053], 0.025, 0.0014, 40)
  for (const s of [-1, 1]) {
    line(
      dark,
      0.006,
      [
        [s * 0.038, 0.019, -0.089],
        [s * 0.134, 0.051, -0.071],
      ],
      1,
    )
    line(
      vinyl,
      0.013,
      [
        [s * 0.115, 0.045, -0.074],
        [s * 0.151, 0.057, -0.068],
      ],
      1,
    )
    for (const i of [-1, 1]) block(steel, [s * 0.13 + i * 0.006, 0.05, -0.058], [0.002, 0.009, 0.002])
  }
}

function instrumentPanel(g: T.Group, f: Trim) {
  const { vinyl, metal, steel, seal, dark, red, marks } = f
  const pod = new T.Group()
  pod.position.set(-0.271, 0.782, -0.361)
  pod.rotation.set(0, PI / 2, 0.176, 'ZXY')
  g.add(pod)
  const { block, ring, disk } = tools(pod)
  const arch = (u: number) => {
    const a = 2 * u - 1
    return V(0.227 * a, 0.125 - 0.061 * a * a - 0.063 * a ** 8, 0)
  }
  patch(pod, 'Gauge hood', vinyl, 48, 14, (u, v) => {
    const p = arch(u)
    p.y -= 0.101 * v ** 1.53
    p.z = 0.064 - 0.239 * v
    return p
  })
  patch(pod, 'Gauge panel', seal, 48, 2, (u, v) => {
    const p = arch(u)
    p.y = mix(-0.079, p.y - 0.009, v)
    return p
  })
  patch(pod, 'Hood liner', dark, 48, 1, (u, v) => {
    const p = arch(u)
    return V(p.x, p.y - 0.012, 0.064 * v)
  })
  sweep(pod, 'Rolled dash', vinyl, 0.008, (u) => arch(u).add(V(0, -0.006, 0.064)), 48)
  for (const s of [-1, 1]) {
    patch(pod, 'Hood cheek', vinyl, 14, 1, (u, v) =>
      V(s * 0.227, mix(-0.108, 0.001 - 0.101 * u ** 1.53, v), 0.064 - 0.239 * u),
    )
    block(vinyl, [0.218 * s, -0.037, 0.026], [0.028, 0.084, 0.087], 0.011)
    block(steel, [0.177 * s, -0.026, 0.002], [0.055, 0.079, 0.005], 0.002)
    for (let i = 0; i < 4; i++)
      block(i === 1 ? red : metal, [0.149 * s, 0.066 - i * 0.012, 0.008], [0.012, 0.005, 0.004])
  }
  block(metal, [0, -0.018, 0.005], [0.339, 0.097, 0.006], 0.003)
  block(vinyl, [0, -0.081, 0.017], [0.443, 0.029, 0.085], 0.013)
  const dials = [
    [-0.066, 0.021, 0.063],
    [0.066, 0.021, 0.063],
    [-0.167, -0.009, 0.034],
    [0.167, -0.009, 0.034],
  ]
  for (const [i, [x, y, r]] of dials.entries()) {
    disk(dark, [x, y, 0.009], r + 0.003, 0.009, 40)
    ring(vinyl, [x, y, 0.014], r + 0.001, 0.0028, 40)
    mark(pod, marks, i, new T.CircleGeometry(r, 40), [x, y, 0.014])
  }
  block(seal, [0.061, -0.054, 0.012], [0.068, 0.017, 0.008], 0.003)
  for (let k = 0; k < 6; k++) block(steel, [0.036 + k * 0.01, -0.054, 0.017], [0.005, 0.008, 0.003])
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, metal, steel } = f
  const { block } = tools(g)
  block(vinyl, [-0.455, 0.743, 0], [0.324, 0.212, 1.433], 0.04)
  block(vinyl, [-0.438, 0.828, 0], [0.343, 0.076, 1.445], 0.03)
  block(dark, [-0.436, 0.588, 0], [0.22, 0.133, 1.371], 0.029)
  block(dark, [-0.299, 0.657, 0.389], [0.051, 0.18, 0.468], 0.02)
  block(vinyl, [-0.275, 0.657, 0.388], [0.024, 0.158, 0.439], 0.011)
  block(seal, [-0.262, 0.704, 0.391], [0.012, 0.039, 0.105], 0.005)
  block(dark, [-0.255, 0.703, 0.391], [0.008, 0.029, 0.081], 0.004)
  block(steel, [-0.249, 0.713, 0.391], [0.003, 0.003, 0.071])
  for (const side of [-1, 1]) {
    const z = side * 0.665
    block(seal, [-0.556, 0.866, side * 0.324], [0.041, 0.003, 0.43])
    for (let k = -1; k <= 1; k++)
      block(vinyl, [-0.551 + 0.009 * k, 0.867, 0.324 * side], [0.005, 0.003, 0.422])
    block(vinyl, [-0.328, 0.758, z], [0.137, 0.196, 0.118], 0.019)
    block(steel, [-0.259, 0.762, z], [0.011, 0.151, 0.088], 0.005)
    block(seal, [-0.253, 0.763, z], [0.01, 0.145, 0.082], 0.005)
    for (let k = -4; k <= 4; k++)
      block(vinyl, [-0.247, 0.765 + k * 0.014, z], [0.013, 0.006, 0.078], 0.002)
    block(metal, [-0.237, 0.767, z], [0.005, 0.006, 0.019])
    block(dark, [-0.25, 0.667, z], [0.014, 0.022, 0.068], 0.004)
  }
  instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const stack = new T.Group()
  g.add(stack)
  stack.position.set(-0.232, 0.642, 0)
  stack.rotation.set(0, PI / 2 + 0.043, 0.239, 'ZXY')
  const { block, disk, ring } = tools(stack)
  const { steel, vinyl, metal, seal, dark, red, marks } = f
  block(vinyl, [0, 0, -0.061], [0.27, 0.457, 0.158], 0.021)
  block(steel, [0, 0, 0.019], [0.251, 0.436, 0.011], 0.005)
  // Air vents and climate control display.
  for (const s of [-1, 1]) {
    block(seal, [0.057 * s, 0.164, 0.026], [0.106, 0.066, 0.009], 0.004)
    for (let k = -2; k <= 2; k++)
      block(vinyl, [0.057 * s, 0.164 + k * 0.012, 0.033], [0.102, 0.005, 0.014])
    for (let k = -1; k <= 1; k++)
      block(dark, [0.057 * s + 0.022 * k, 0.164, 0.038], [0.004, 0.062, 0.008])
    block(metal, [0.059 * s, 0.164, 0.043], [0.018, 0.006, 0.007])
  }
  block(vinyl, [0, 0.087, 0.027], [0.224, 0.072, 0.016], 0.007)
  block(seal, [-0.014, 0.101, 0.037], [0.166, 0.027, 0.005])
  mark(stack, marks, 7, new T.PlaneGeometry(0.159, 0.022), [-0.014, 0.101, 0.041])
  for (let k = -3; k <= 3; k++) {
    block(dark, [-0.011 + 0.025 * k, 0.069, 0.042], [0.022, 0.016, 0.012], 0.002)
    block(metal, [-0.011 + 0.025 * k, 0.071, 0.049], [0.009, 0.002, 0.002])
  }
  disk(dark, [0.09, 0.094, 0.042], 0.017, 0.024)
  ring(metal, [0.09, 0.094, 0.054], 0.014, 0.0014, 22)
  block(red, [0.09, 0.101, 0.055], [0.004, 0.008, 0.002])
  // Silver disc player, radio and physical preset keys.
  block(metal, [0, 0.011, 0.026], [0.207, 0.06, 0.013], 0.005)
  block(dark, [0, 0.019, 0.034], [0.149, 0.009, 0.004])
  for (const s of [-1, 1]) block(steel, [s * 0.088, 0.009, 0.034], [0.019, 0.024, 0.007], 0.003)
  block(seal, [0, -0.064, 0.025], [0.212, 0.077, 0.018], 0.007)
  mark(stack, marks, 6, new T.PlaneGeometry(0.118, 0.03), [0.011, -0.052, 0.035])
  disk(steel, [-0.078, -0.063, 0.042], 0.022, 0.018)
  disk(metal, [-0.078, -0.063, 0.054], 0.017, 0.01)
  for (let i = 0; i < 6; i++) {
    block(vinyl, [-0.043 + i * 0.023, -0.084, 0.039], [0.019, 0.014, 0.011], 0.002)
    block(metal, [-0.043 + i * 0.023, -0.085, 0.045], [0.006, 0.002, 0.002])
  }
  block(vinyl, [0.026, -0.156, 0.028], [0.153, 0.078, 0.015], 0.007)
  block(steel, [0.026, -0.154, 0.037], [0.139, 0.067, 0.01], 0.005)
  block(metal, [0.026, -0.13, 0.044], [0.101, 0.006, 0.006])
  disk(seal, [-0.082, -0.157, 0.034], 0.021, 0.018)
  ring(metal, [-0.082, -0.157, 0.043], 0.018, 0.0021, 28)
}

function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal, red, marks } = f
  const { block, line } = tools(g)
  block(dark, [0.174, 0.274, 0], [1.197, 0.172, 0.224], 0.039)
  block(vinyl, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(metal, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)
  block(seal, [-0.036, 0.448, 0.016], [0.201, 0.011, 0.128], 0.005)
  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.015)
  lever.rotation.x = -PI / 2
  const { ring, disk } = tools(lever)
  patch(lever, 'Shift gaiter', vinyl, 38, 23, (u, v) => {
    const a = u * PI * 2
    const r = 0.058 - 0.044 * v + 0.004 * Math.cos(18 * v + Math.cos(3 * a))
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.51, 1, v)
    return V(rounded(Math.cos(a)) * r * mix(1.511, 1, v), rounded(Math.sin(a)) * r, 0.11 * v)
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.022, 0.003, 28)
  oval(lever, 'Six speed knob', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.041, 26)
  disk(metal, [0, 0, 0.194], 0.018, 0.009)
  mark(lever, marks, 4, new T.CircleGeometry(0.017, 32), [0, 0, 0.199]).rotation.z = PI / 2
  block(dark, [0.171, 0.425, 0], [0.078, 0.026, 0.179], 0.008)
  block(vinyl, [0.169, 0.44, 0], [0.06, 0.008, 0.153], 0.003)
  block(dark, [0.35, 0.432, 0], [0.271, 0.065, 0.198], 0.021)
  block(vinyl, [0.349, 0.461, 0], [0.268, 0.059, 0.202], 0.023)
  for (const s of [-1, 1])
    line(
      red,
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
      [-0.063, 0.558, -0.115],
    ],
    1,
  )
  line(
    red,
    0.0016,
    [
      [0.039, 0.515, -0.132],
      [-0.058, 0.571, -0.127],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [-0.063, 0.558, -0.115],
      [-0.081, 0.569, -0.114],
    ],
    1,
  )
}

function rearBench(g: T.Group, f: Trim) {
  const { cloth, suede, dark, vinyl, seal, carpet, red } = f
  const { block } = tools(g)
  block(carpet, [0.834, 0.299, 0], [0.377, 0.202, 1.181], 0.026)
  block(suede, [0.852, 0.424, 0], [0.417, 0.091, 1.105], 0.037, -0.095)
  block(vinyl, [1.026, 0.685, 0], [0.122, 0.455, 1.081], 0.023, -0.17)
  block(cloth, [0.95, 0.656, 0], [0.136, 0.464, 0.208], 0.039, -0.23)
  for (const side of [-1, 1]) {
    const z = 0.312 * side
    block(cloth, [0.793, 0.448, z], [0.359, 0.103, 0.447], 0.045, -0.112)
    block(cloth, [0.944, 0.683, z], [0.131, 0.475, 0.464], 0.047, -0.226)
    block(suede, [0.947, 0.931, z], [0.16, 0.155, 0.304], 0.064, -0.205)
    const cushion = (u: number, v: number) =>
      V(0.646 + 0.233 * v, 0.521 - 0.027 * v + 0.006 * Math.sin(PI * 4 * v) ** 2, z + 0.31 * (u - 0.5))
    const back = (u: number, v: number) =>
      V(0.821 + 0.09 * v - 0.007 * Math.sin(PI * 5 * v) ** 2, 0.494 + 0.366 * v, z + 0.31 * (u - 0.5))
    patch(g, 'Rear cushion', suede, 5, 33, cushion)
    patch(g, 'Rear backrest', suede, 5, 33, back)
    for (const k of [0, 1]) {
      patch(g, 'Binding', suede, 33, 2, (u, v) => cushion(k, u).add(V(0, -0.031 * v, 0)))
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
  block(carpet, [0.231, 0.192, 0], [1.521, 0.019, 1.44])
  block(carpet, [-0.522, 0.443, 0], [0.035, 0.482, 1.361], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [0.061, 0.246, z(0.716)], [1.235, 0.09, 0.035], 0.013)
    block(seal, [-0.267, 0.205, z(0.37)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.265, 0.211, z(0.37)], [0.408, 0.006, 0.452], 0.003)
    bucket(body, trim, z(0.361))
    patch(body, 'Belt', seal, 2, 18, (u, v) =>
      V(
        0.763 - 0.344 * v ** 1.85,
        0.902 - 0.627 * v,
        z(0.658 + 0.051 * (u - 0.5) + 0.034 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.781, 0.896, z(0.65)], [0.059, 0.055, 0.154], 0.012)
    block(steel, [0.75, 0.892, z(0.653)], [0.009, 0.014, 0.078], 0.003)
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
  dashboard(body, trim)
  steering(body, trim)
  centreStack(body, trim)
  consoleTrim(body, trim)
  return display(body, trim)
}

export function createDoorTrim(parent: T.Group, f: Finish, s: number) {
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const vinyl = mat(0x292b32, 0.059, 0.471)
  vinyl.name = 'Door upholstery'
  const cloth = mat(0x595d68, 0.021, 0.839)
  cloth.name = 'Door insert'
  const z = (a: number) => s * a
  const card = (u: number, v: number, depth = 0.752) => {
    const a = -0.596 - 0.083 * Math.sin(PI * v) + 0.052 * v ** 6
    const b = 0.553 + 0.144 * Math.sin(PI * v) + 0.078 * v ** 4
    return V(mix(a, b, u), mix(0.317, 0.913 + 0.025 * u, v), z(depth))
  }
  patch(parent, 'Door card', vinyl, 14, 28, card, s > 0)
  patch(parent, 'Backing', dark, 9, 28, (u, v) => card(u, v, 0.795), s < 0)
  for (const edge of [0, 1]) {
    patch(parent, 'Trim edge', vinyl, 28, 1, (u, v) => card(edge, u, 0.752 + 0.043 * v))
    patch(parent, 'Trim return', vinyl, 14, 1, (u, v) => card(u, edge, 0.752 + 0.043 * v))
  }
  block(vinyl, [0.039, 0.886, z(0.759)], [1.163, 0.101, 0.049], 0.019, 0.019)
  block(seal, [0.039, 0.927, z(0.768)], [1.162, 0.021, 0.023], 0.008, 0.019)
  block(cloth, [0.15, 0.682, z(0.743)], [0.962, 0.166, 0.024], 0.012, 0.054)
  block(dark, [0.067, 0.576, z(0.71)], [0.956, 0.082, 0.09], 0.019, 0.044)
  block(vinyl, [0.089, 0.598, z(0.699)], [0.926, 0.066, 0.087], 0.018, 0.044)
  block(dark, [-0.216, 0.621, z(0.701)], [0.216, 0.021, 0.066], 0.008, 0.041)
  for (let i = 0; i < 3; i++)
    block(vinyl, [-0.278 + i * 0.063, 0.634, z(0.699)], [0.046, 0.016, 0.041], 0.004, 0.057)
  line(vinyl, 0.032, [
    [-0.389, 0.572, z(0.71)],
    [-0.444, 0.65, z(0.689)],
    [-0.478, 0.777, z(0.712)],
    [-0.479, 0.811, z(0.745)],
  ])
  block(seal, [-0.316, 0.798, z(0.729)], [0.198, 0.071, 0.041], 0.017)
  block(chrome, [-0.315, 0.796, z(0.701)], [0.123, 0.018, 0.025], 0.007, 0.051)
  block(vinyl, [-0.373, 0.801, z(0.697)], [0.025, 0.041, 0.029], 0.008)
  block(dark, [0.033, 0.421, z(0.716)], [0.812, 0.156, 0.061], 0.021, 0.024)
  block(seal, [0.051, 0.488, z(0.714)], [0.773, 0.031, 0.041], 0.009)
  block(vinyl, [0.048, 0.425, z(0.687)], [0.815, 0.152, 0.036], 0.015, 0.024)
  disk(dark, [-0.493, 0.452, z(0.72)], 0.109, 0.065, 44)
  disk(seal, [-0.493, 0.452, z(0.684)], 0.094, 0.012, 44)
  ring(vinyl, [-0.493, 0.452, z(0.681)], 0.097, 0.005, 44)
  for (let j = -10; j <= 10; j++) {
    const h = j * 0.0085
    block(vinyl, [-0.493, 0.452 + h, z(0.677)], [2 * Math.sqrt(0.092 ** 2 - h * h), 0.004, 0.003])
  }
}
