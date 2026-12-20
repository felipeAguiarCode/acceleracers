import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  mat,
  mix,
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

function finish(name: string, color: number, metalness = 0.1, roughness = 0.55) {
  const material = mat(color, metalness, roughness)
  material.name = name
  return material
}
function grain(name: string, shade: number, roughness: number, amount: number) {
  const material = finish(name, shade, 0.07, roughness)
  material.map = tex(128, 128, (c) => {
    let sequence = 1729
    const data = c.createImageData(128, 128)
    for (let i = 0; i < data.data.length; i += 4) {
      sequence = (sequence * 16807) % 2147483647
      const ink = 255 - (amount * sequence) / 2147483647
      data.data.set([ink, ink, ink, 255], i)
    }
    c.putImageData(data, 0, 0)
  })
  material.map.wrapS = material.map.wrapT = T.RepeatWrapping
  material.map.repeat.set(5, 3)
  return material
}
function mounted(parent: T.Group, name: string, p: XYZ, tilt: number) {
  const part = new T.Group()
  part.name = name
  part.rotation.set(0, PI / 2, tilt, 'ZXY')
  part.position.set(...p)
  parent.add(part)
  return part
}

type XY = [number, number]
type Context = CanvasRenderingContext2D
function cabinTrim(f: Finish) {
  const leather = grain('Wheel leather', 0x222127, 0.46, 52)
  const suede = grain('Alcantara', 0x45454c, 0.67, 128)
  const rug = grain('Floor carpet', 0x202126, 0.79, 96)
  const panel = grain('Anthracite dashboard', 0x3f4146, 0.7, 116)
  const accent = finish('Contrast stitching', 0xffd321, 0.14, 0.4)
  const inlay = grain('Diamond quilted seat insert', 0x454650, 0.66, 84)
  const bolster = grain('Seat shoulder leather', 0x575350, 0.51, 65)
  const chevron = finish('Quilting thread', 0xb19d54, 0.04, 0.62)
  const red = finish('Rosso', 0xf42013, 0.25, 0.29)
  const satin = finish('Satin trim', 0xc1bec3, 0.7, 0.25)
  const steel = finish('Switch surrounds', 0x54575e, 0.62, 0.323)
  const shiny = finish('Piano black', 0x111217, 0.52, 0.173)
  const led = finish('Control indicator', 0xd9e1ec, 0.15, 0.4)
  led.emissive.setHex(0x657189)
  const carbon = finish('Cabin carbon weave', 0x615e60, 0.29, 0.34)
  carbon.map = tex(256, 256, (c) => {
    c.fillStyle = '#3c3c3d'
    c.fillRect(0, 0, 256, 256)
    c.translate(128, 128)
    c.rotate(PI * 0.25)
    c.scale(Math.SQRT2, Math.SQRT2)
    for (let i = -18; i <= 18; i++)
      for (let j = -18; j <= 18; j++) {
        c.save()
        c.translate(i * 8, j * 8)
        const across = (i + j + 36) % 4 < 2
        if (!across) c.rotate(PI * 0.5)
        const col = across ? '#dedee1' : '#99989b'
        const grad = c.createLinearGradient(-4, 0, 4, 0)
        grad.addColorStop(0, '#3f3f42')
        grad.addColorStop(0.15, col)
        grad.addColorStop(0.6, col)
        grad.addColorStop(1, '#5b5b5d')
        c.fillStyle = grad
        c.fillRect(-4, -4, 8, 8)
        c.fillStyle = '#17171950'
        for (let k = -3; k <= 3; k += 2) c.fillRect(k, -4, 0.7, 8)
        c.restore()
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(2.5, 2.5)
  return {
    ...f,
    inlay,
    bolster,
    chevron,
    leather,
    suede,
    rug,
    panel,
    red,
    accent,
    satin,
    steel,
    shiny,
    carbon,
    led,
  }
}
type Trim = ReturnType<typeof cabinTrim>
function face(
  g: T.Group,
  name: string,
  m: T.Material,
  points: XY[],
  depth: number,
  z: number,
  bevel = 0.0015,
) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  })
  const { uv } = geo.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3)
  return add(g, name, geo, m, 0, 0, z)
}
function print(
  c: Context,
  label: string,
  x: number,
  y: number,
  size: number,
  color = '#eef2ff',
  style = 'bold italic',
  width = 900,
) {
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = style + ' ' + size + 'px Arial, sans-serif'
  c.fillText(label, x, y, width)
}
function printPanel(
  g: T.Group,
  name: string,
  pos: XYZ,
  size: XY,
  draw: (c: Context) => void,
  w = 512,
  h = 256,
) {
  const m = new T.MeshBasicMaterial({ toneMapped: false, alphaTest: 0.48 })
  m.name = name
  m.map = tex(w, h, draw)
  return add(g, name, new T.PlaneGeometry(...size), m, ...pos)
}
function shield(c: Context, stitched = false) {
  c.save()
  const dye = c.createLinearGradient(0, 0, 240, 240)
  for (const [n, v] of [
    [0, '#ba7d24'],
    [0.2, '#ffdd7f'],
    [0.45, '#fcf2c8'],
    [0.67, '#c79941'],
    [1, '#ffdf91'],
  ] as const)
    dye.addColorStop(n, stitched ? '#fdfaf6' : v)
  const path = new Path2D('M12 30 Q128 -7 244 30 Q238 179 128 247 Q18 179 12 30Z')
  c.lineWidth = 8
  c.strokeStyle = dye
  c.fillStyle = '#0e0f13'
  c.fill(path)
  c.stroke(path)
  c.fillStyle = dye
  c.font = 'bold 23px Arial'
  c.textAlign = 'center'
  c.fillText('LAMBORGHINI', 128, 55, 189)
  c.fill(
    new Path2D(
      'M47 139L33 122 48 126 50 112Q67 96 91 98C105 81 120 76 143 88Q168 93 171 106L182 134 171 161 159 182 145 186 151 176 157 159 146 141 145 166 138 171 140 135 117 133 101 161 93 191 81 193 96 156 93 138 85 143 62 176 53 183 53 174 74 143 59 147Z',
    ),
  )
  c.lineWidth = 4
  c.stroke(new Path2D('M171 107Q197 125 198 93Q198 76 167 73L153 64M72 128L50 129L39 102'))
  c.fill(new Path2D('M166 74L143 69 155 62 172 70'))
  c.strokeStyle = '#170e09'
  c.lineWidth = 2.6
  c.stroke(
    new Path2D('M127 86Q146 89 155 122M96 96L104 133 90 154M54 111L70 115 77 132M160 125L166 140'),
  )
  c.restore()
}
// Physical needles pivot in local dial space. A full-scale sweep is clockwise.
const arc = (t: number, auxiliary = false) => PI * (1.5 + (t - 0.5) * (auxiliary ? 1.14 : 1.49))

function instrument(
  g: T.Group,
  f: Trim,
  name: string,
  x: number,
  y: number,
  r: number,
  unit: string,
  marks: string[],
  value: number,
  readout?: string,
) {
  const { disk, ring } = tools(g)
  const aux = !readout
  const tach = name === 'tachometer'
  const center = 0.009
  disk(f.shiny, [x, y, 0.003], r, 0.01, 48)
  ring(f.steel, [x, y, 0.009], 0.97 * r, 0.021 * r, 56)
  ring(f.shiny, [x, y, 0.011], 0.954 * r, 0.016 * r, 56)
  ring(f.seal, [x, y, 0.009], 0.912 * r, 0.02 * r, 56)
  const dial = printPanel(
    g,
    'Murciélago • ' + name,
    [x, y, center],
    [1.84 * r, 1.84 * r],
    (c) => {
      c.translate(256, 256)
      const grad = c.createRadialGradient(0, 0, 32, 0, 0, 255)
      grad.addColorStop(0, '#20212b')
      grad.addColorStop(0.75, '#0d0e12')
      grad.addColorStop(1, '#272931')
      c.fillStyle = grad
      c.beginPath()
      c.arc(0, 0, 255, 0, PI * 2)
      c.fill()
      c.lineWidth = 3
      c.strokeStyle = '#656b74'
      c.beginPath()
      c.arc(0, 0, 241, arc(0, aux), arc(1, aux))
      c.stroke()
      if (tach) {
        c.strokeStyle = '#d30023'
        c.lineWidth = 35
        c.beginPath()
        c.arc(0, 0, 220, arc(0.85), arc(1))
        c.stroke()
      }
      const segments = marks.length - 1
      const steps = aux || tach ? 5 : 8
      for (let i = 0; i <= segments * steps; i++) {
        const angle = arc(i / (segments * steps), aux)
        const main = i % steps === 0
        c.save()
        c.rotate(angle)
        c.fillStyle = '#faf9ff'
        c.fillRect(main ? 197 : 217, main ? -3.5 : -1.6, main ? 40 : 20, main ? 7 : 3.2)
        c.restore()
        if (main) {
          const mark = marks[i / steps]
          const rad = aux ? 156 : tach ? 164 : 162
          print(
            c,
            mark,
            Math.cos(angle) * rad,
            Math.sin(angle) * rad,
            aux ? 42 : tach ? 43 : 31,
            '#fff',
            'bold italic',
          )
        }
      }
      print(c, unit, 0, -74, aux ? 29 : 19, '#eeeef3', 'bold')
      if (tach) {
        c.save()
        c.translate(-24, 76)
        c.scale(0.19, 0.19)
        shield(c)
        c.restore()
      }
      if (readout && !tach) {
        c.fillStyle = '#1e3018'
        c.fillRect(-89, 88, 178, 69)
        const [row1, row2] = readout.split('|')
        print(c, row1, 0, 106, 30, '#b6f476', 'bold')
        print(c, row2, 0, 140, 23, '#b6f476', 'bold')
      }
    },
    512,
    512,
  )
  dial.name = 'Dial • ' + name
  const red = f.accent.clone()
  red.color.setHex(0xfcc56d)
  red.emissive.setHex(0xe68929)
  red.name = 'Illuminated needle'
  const needle = face(
    g,
    tach ? 'Tachometer_needle' : name === 'oil pressure' ? 'Oil_pressure_needle' : name + ' hand',
    red,
    [
      [-0.19 * r, -0.055 * r],
      [0.81 * r, -0.012 * r],
      [0.81 * r, 0.012 * r],
      [-0.19 * r, 0.055 * r],
    ],
    0.0008,
    0.011,
    0,
  )
  needle.position.set(x, y, 0.011)
  needle.rotation.z = -arc(value, aux)
  needle.userData.dynamic = tach || name === 'oil pressure'
  disk(f.shiny, [x, y, 0.012], 0.112 * r, 0.006, 24)
  ring(f.satin, [x, y, 0.015], 0.096 * r, 0.01 * r, 24)
  return needle
}

function cluster(body: T.Group, f: Trim) {
  const pod = mounted(body, 'Instrument binnacle', [-0.498, 0.724, 0.366], 0.25)
  const shroud: XY[] = [
    [-0.195, -0.038],
    [-0.172, -0.079],
    [0.172, -0.079],
    [0.195, -0.038],
  ]
  for (let j = 0; j <= 40; j++) {
    const t = (j * PI) / 40
    shroud.push([0.195 * Math.cos(t), 0.089 * Math.pow(Math.max(0, Math.sin(t)), 0.81)])
  }
  face(pod, 'Cluster shell', f.leather, shroud, 0.14, -0.146, 0.004)
  face(
    pod,
    'Carbon bezel',
    f.carbon,
    shroud.map(([x, y]) => [x * 0.974, y * 0.967]),
    0.005,
    -0.004,
    0.001,
  )
  const edge = (u: number, v: number) => {
    const t = u * PI
    const k = Math.pow(Math.max(0, Math.sin(t)), 0.81)
    return V(
      0.195 * Math.cos(t),
      0.089 * k + 0.003 * Math.sin(PI * v),
      mix(-0.101, 0.032 + 0.022 * k, v),
    )
  }
  patch(pod, 'Dash cowl', f.panel, 64, 10, edge)
  sweep(pod, 'Contrast welt', f.accent, 0.001, (t) => edge(t, 0.885), 62)
  sweep(pod, 'Hood lip', f.leather, 0.004, (t) => edge(t, 1), 62)
  const bezel = tools(pod)
  sweep(pod, 'Binnacle moulding', f.shiny, 0.0065, (t) => edge(t, 0.7).add(V(0, -0.004, 0)), 64)
  const tach = instrument(
    pod,
    f,
    'tachometer',
    -0.065,
    -0.001,
    0.056,
    'rpm',
    Array.from({ length: 11 }, (_, i) => String(i)),
    0.085,
    'badge',
  )
  instrument(
    pod,
    f,
    'speedometer',
    0.065,
    -0.001,
    0.056,
    'km/h',
    Array.from({ length: 10 }, (_, i) => String(i * 40)),
    0,
    '00640 | 6.5',
  )
  instrument(pod, f, 'coolant', -0.141, 0.013, 0.019, '°C', ['50', '90', '130'], 0.48)
  instrument(pod, f, 'fuel', 0.141, 0.013, 0.019, 'FUEL', ['0', '½', '1'], 0.76)
  instrument(pod, f, 'oil temperature', -0.145, -0.03, 0.02, '°C', ['60', '110', '160'], 0.36)
  const oil = instrument(pod, f, 'oil pressure', 0.145, -0.03, 0.02, 'bar', ['0', '4', '8'], 0.24)
  bezel.block(f.seal, [0, 0.063, 0.004], [0.087, 0.022, 0.008], 0.002)
  printPanel(
    pod,
    'Murciélago • trip computer',
    [0, 0.063, 0.0085],
    [0.083, 0.018],
    (c) => {
      c.fillStyle = '#102012'
      c.fillRect(0, 0, 512, 110)
      print(c, 'L P   6 4 0    ·    V 1 2', 256, 54, 54, '#96e772', 'bold', 493)
    },
    512,
    110,
  )
  printPanel(
    pod,
    'Neutral',
    [0, -0.002, 0.012],
    [0.012, 0.018],
    (c) => print(c, 'N', 64, 96, 153, '#9cff45', 'bold', 125),
    128,
    192,
  )
  printPanel(
    pod,
    'Indicator bank',
    [0, 0.034, 0.011],
    [0.032, 0.014],
    (c) => print(c, '◀     ▶', 128, 56, 95, '#92ed56', 'bold', 245),
    256,
    112,
  )
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      bezel.disk(i ? f.shiny : f.red, [sign * (0.011 + i * 0.011), -0.059, 0.006], 0.0034, 0.004)
  }
  return (rpm: number, bar = 1.72) => {
    tach.rotation.z = -arc(Math.max(0, Math.min(1, rpm / 10000)))
    oil.rotation.z = -arc(Math.max(0, Math.min(1, bar / 8)), true)
  }
}

function steering(f: Trim) {
  const column = new T.Group(),
    wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const c = tools(column),
    a = tools(wheel)
  c.block(f.dark, [0, 0, -0.151], [0.131, 0.081, 0.257], 0.025)
  c.disk(f.leather, [0, 0, -0.081], 0.056, 0.08, 36)
  c.disk(f.steel, [0, 0, -0.044], 0.041, 0.021, 36)
  for (const s of [1, -1]) {
    const profile: XY[] = [
      [0.076, -0.006],
      [0.117, -0.065],
      [0.132, -0.042],
      [0.137, 0.053],
      [0.123, 0.092],
      [0.11, 0.091],
      [0.106, 0.033],
      [0.078, 0.018],
    ]
    const paddle = face(
      column,
      'Gear paddle',
      f.accent,
      profile.map(([x, y]) => [x * s, y - 0.011]),
      0.005,
      -0.054,
      0.0019,
    )
    paddle.rotation.y = -0.072 * s
    c.block(f.led, [0.118 * s, 0.052, -0.038], [0.012, 0.002, 0.0012])
    if (s === 1) c.block(f.led, [0.118 * s, 0.052, -0.038], [0.002, 0.012, 0.0012])
    c.block(f.dark, [0.07 * s, -0.002, -0.064], [0.065, 0.031, 0.024], 0.008)
  }
  // Continuous circular profile with thicker thumb rests and separate suede hand grips.
  const hoop = (u: number, v: number, offset = 0) => {
    const angle = u * 2 * PI,
      t = v * 2 * PI,
      s = Math.sin(angle)
    const grip = Math.exp(-(((s - 0.39) / 0.16) ** 2))
    const r = 0.169 - 0.004 * grip + (0.016 + 0.004 * grip + offset) * Math.cos(t)
    return V(Math.cos(angle) * r, s * r, -0.005 + (0.019 + offset) * Math.sin(t))
  }
  const spokes = f.carbon.clone()
  spokes.name = 'Carbon paddle trim'
  spokes.color.setHex(0x8a898e)
  spokes.map = f.carbon.map!.clone()
  spokes.map.repeat.set(1.47, 0.741)
  spokes.map.needsUpdate = true
  const perforated = finish('Perforated Nappa grips', 0x393940, 0.09, 0.57)
  perforated.map = tex(256, 256, (c) => {
    c.fillStyle = '#f4f4f4'
    c.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        const x = 4 + (j % 2) * 8 + i * 16
        const y = 8 + j * 16
        c.fillStyle = '#393939'
        c.beginPath()
        c.arc(x, y, 3.71, 0, 2 * PI)
        c.fill()
      }
  })
  perforated.map.wrapS = perforated.map.wrapT = T.RepeatWrapping
  perforated.map.repeat.set(2, 1.5)
  const bands = [0, 0.125, 0.244, 0.256, 0.375, 0.61, 0.89, 1]
  for (let i = 0; i < bands.length - 1; i++) {
    const finish = i === 2 ? f.accent : [0, 4, 6].includes(i) ? perforated : f.leather
    patch(
      wheel,
      'Leather wheel',
      finish,
      Math.round(190 * (bands[i + 1] - bands[i])) + 3,
      24,
      (u, v) => hoop(mix(bands[i], bands[i + 1], u), v),
    )
    if (i) sweep(wheel, 'Seam', f.dark, 0.00067, (t) => hoop(bands[i], t, 0.00018), 24)
  }
  sweep(wheel, 'Inside seam', f.accent, 0.00072, (t) => hoop(t, 0.402, 0.00037), 132)
  for (const s of [-1, 1]) {
    const pt = (u: number, v: number, depth = 0) =>
      V(
        s * (0.04 + 0.126 * u),
        (0.044 - 0.021 * u + 0.007 * u * u) * (v * 2 - 1) + 0.003,
        0.011 - 0.025 * u + 0.003 * Math.sin(v * PI) - depth,
      )
    patch(wheel, 'Carbon spoke', spokes, 26, 12, pt)
    patch(wheel, 'Grip backing', f.dark, 12, 6, (u, v) => pt(u, v, 0.034))
    for (const t of [0, 1]) {
      patch(wheel, 'Spoke top', spokes, 22, 5, (u, v) => pt(u, t, v * 0.034))
      patch(wheel, 'Spoke edge', f.dark, 11, 4, (u, v) => pt(t, u, v * 0.034))
    }
    sweep(wheel, 'Spoke seam', f.steel, 0.0011, (t) => pt(0.809, t), 16)
  }
  // Cast lower spoke and leather horn pad. The e-gear paddles remain
  // attached to the column as the rim turns.
  a.block(f.leather, [0, -0.111, -0.016], [0.064, 0.108, 0.034], 0.01)
  const stem: XY[] = [
    [-0.066, -0.031],
    [-0.048, -0.069],
    [-0.027, -0.159],
    [0.027, -0.159],
    [0.048, -0.069],
    [0.066, -0.031],
  ]
  face(wheel, 'Leather spine', f.leather, stem, 0.032, -0.02, 0.006)
  const pad = grain('SRS cover', 0x414147, 0.48, 76)
  a.disk(f.leather, [0, 0, -0.003], 0.086, 0.037, 64)
  a.ring(f.leather, [0, 0, 0.011], 0.074, 0.014, 64)
  a.disk(pad, [0, 0, 0.018], 0.072, 0.022, 64)
  a.ring(f.satin, [0, 0, 0.028], 0.071, 0.0022, 64)
  a.ring(f.dark, [0, 0, 0.029], 0.022, 0.00095, 44)
  for (const side of [-1, 1]) {
    a.block(f.dark, [side * 0.046, 0, 0.029], [0.047, 0.0014, 0.0016])
  }
  printPanel(wheel, 'SRS tag', [0, -0.043, 0.0299], [0.041, 0.009], (c) =>
    print(c, 'SRS AIRBAG', 256, 128, 134, '#77787d', 'bold', 500),
  )
  for (const s of [-1, 1]) {
    const pts: XY[] = [
      [0.059, -0.034],
      [0.066, 0.043],
      [0.108, 0.032],
      [0.148, 0.028],
      [0.156, -0.025],
      [0.116, -0.02],
    ]
    face(
      wheel,
      'Thumb pads',
      f.leather,
      pts.map(([x, y]) => [s * x, y]),
      0.022,
      -0.009,
      0.003,
    )
    a.line(f.suede, 0.0012, [
      [s * 0.109, -0.021, 0.0165],
      [s * 0.102, 0.003, 0.0165],
      [s * 0.109, 0.034, 0.0165],
    ])
    printPanel(
      wheel,
      'Horn pictogram',
      [0.134 * s, 0.003, 0.0165],
      [0.016, 0.012],
      (c) => {
        c.strokeStyle = '#848289'
        c.lineWidth = 8
        c.stroke(new Path2D('M25 44h37l26 -18v62l-26 -17H25ZM101 35q15 22 0 44'))
      },
      128,
      112,
    )
    c.line(f.dark, 0.007, [
      [s * 0.027, -0.012, -0.089],
      [s * 0.128, -0.007, -0.113],
      [s * 0.176, 0.021, -0.099],
    ])
    c.block(f.leather, [s * 0.18, 0.023, -0.097], [0.054, 0.022, 0.021], 0.006, s * 0.21)
    c.block(f.satin, [s * 0.198, 0.028, -0.097], [0.002, 0.022, 0.02], 0.0008, s * 0.21)
  }

  column.position.set(-0.242, 0.684, 0.366)
  column.rotation.set(0, PI / 2, 0.245, 'ZXY')
  column.add(wheel)
  wheel.userData.dynamic = true
  return { wheel, column }
}

function vents(g: T.Group, f: Trim) {
  const p = mounted(g, 'Center vent pod', [-0.498, 0.723, 0], 0.23)
  const a = tools(p)
  a.block(f.suede, [0, -0.017, -0.061], [0.329, 0.156, 0.115], 0.039)
  for (const i of [-1, 0, 1, -6, 6]) {
    const outer = Math.abs(i) === 6
    const n = outer
      ? mounted(g, 'Outer eyeball vent', [-0.505, 0.668, 0.642 * Math.sign(i)], 0.194)
      : p
    const t = tools(n),
      x = outer ? 0 : i * 0.102
    t.disk(f.leather, [x, 0, -0.022], 0.05, 0.05, 36)
    t.ring(f.satin, [x, 0, 0.003], 0.044, 0.0032, 40)
    t.disk(f.seal, [x, 0, 0.002], 0.043, 0.006, 40)
    const eyeball = add(n, 'Swivel ball', new T.SphereGeometry(0.041, 32, 20), f.panel, x, 0, 0.002)
    eyeball.scale.z = 0.43
    sweep(n, 'Flap', f.seal, 0.0026, (u) => {
      const a = 0.97 * (u - 0.5) * Math.PI
      return V(x + 0.041 * Math.sin(a), 0, 0.003 + 0.0173 * Math.cos(a))
    })
  }
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.rug, [-0.866, 0.432, 0], [0.038, 0.529, 1.48], 0.014)
  block(f.leather, [-0.694, 0.575, 0], [0.32, 0.246, 1.462], 0.035)
  block(f.panel, [-0.623, 0.539, 0], [0.196, 0.201, 1.47], 0.025)
  const surface = (u: number, v: number) => {
    const a = 2 * u - 1
    return V(
      mix(-0.977 + 0.222 * a * a, -0.53 - 0.022 * a * a, v),
      0.712 - 0.027 * a * a + 0.012 * Math.sin(v * PI) + 0.008 * v,
      0.747 * a,
    )
  }
  patch(g, 'Dashtop', f.panel, 48, 21, surface)
  for (const i of [0, 1]) {
    patch(g, 'Dash valance', f.leather, 48, 3, (u, v) => surface(u, i).add(V(0, -0.156 * v, 0)))
    patch(g, 'Dash side', f.leather, 24, 3, (u, v) => surface(i, u).add(V(0, -0.136 * v, 0)))
  }
  sweep(g, 'Dashtop edge', f.leather, 0.007, (u) => surface(u, 1))
  sweep(g, 'Dash stitch', f.accent, 0.0014, (u) => surface(u, 0.954).add(V(0, 0.001, 0)))
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      sweep(
        g,
        'Screen heater',
        f.seal,
        0.0024,
        (t) => surface(0.5 + s * (0.02 + 0.327 * t), 0.11 + 0.025 * j),
        23,
      )
    block(f.dark, [-0.561, 0.531, s * 0.732], [0.112, 0.24, 0.023], 0.008)
  }
  const passenger = mounted(g, 'Passenger trim', [-0.51, 0.63, -0.361], 0.17)
  const trim = tools(passenger)
  trim.block(f.carbon, [0, 0, -0.011], [0.396, 0.131, 0.046], 0.012)
  trim.block(f.accent, [0, -0.062, 0.012], [0.379, 0.003, 0.006], 0.001)
  trim.block(f.seal, [0, -0.129, -0.011], [0.395, 0.113, 0.054], 0.012)
  trim.block(f.leather, [0, -0.129, 0.014], [0.386, 0.103, 0.022], 0.009)
  trim.block(f.steel, [-0.118, -0.105, 0.027], [0.101, 0.01, 0.01], 0.004)
  printPanel(
    passenger,
    'Passenger script',
    [0.024, 0, 0.013],
    [0.184, 0.036],
    (c) => {
      c.font = 'bold italic 194px Georgia, serif'
      c.fillStyle = '#e6e6ec'
      c.textAlign = 'center'
      c.fillText('Murciélago', 512, 178, 997)
    },
    1024,
    256,
  )
  const console = mounted(g, 'Headlamp dial', [-0.515, 0.564, 0.634], 0.19)
  const t = tools(console)
  t.block(f.carbon, [0, 0, -0.019], [0.16, 0.088, 0.068], 0.013)
  t.disk(f.seal, [0, 0, 0.02], 0.035, 0.015)
  t.disk(f.steel, [0, 0, 0.03], 0.025, 0.018)
  t.disk(f.leather, [0, 0, 0.035], 0.023, 0.02)
  t.block(f.satin, [0, 0, 0.05], [0.011, 0.041, 0.01], 0.003, 0.16)
  vents(g, f)
  return cluster(g, f)
}
function centerStack(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const panel = mounted(g, 'Center stack', [-0.409, 0.53, 0], 0.57)
  const a = tools(panel)
  const outline: XY[] = [
    [-0.137, 0.179],
    [0.137, 0.179],
    [0.129, 0.046],
    [0.098, -0.179],
    [-0.098, -0.179],
    [-0.129, 0.046],
  ]
  face(panel, 'Transmission tunnel', f.leather, outline, 0.138, -0.14, 0.008)
  face(
    panel,
    'Carbon console',
    f.carbon,
    outline.map(([x, y]) => [0.95 * x, 0.962 * y]),
    0.016,
    -0.009,
    0.003,
  )
  for (const s of [-1, 1]) {
    a.line(f.satin, 0.002, [
      [s * 0.127, 0.165, 0.009],
      [s * 0.123, 0.053, 0.009],
      [s * 0.095, -0.165, 0.009],
    ])
    a.line(f.accent, 0.001, [
      [s * 0.137, 0.16, 0.001],
      [s * 0.132, 0.046, 0.002],
      [s * 0.101, -0.156, 0.004],
    ])
  }
  a.block(f.shiny, [0, 0.123, 0.006], [0.244, 0.078, 0.022], 0.009)
  a.block(f.steel, [0, 0.089, 0.018], [0.234, 0.002, 0.002])
  printPanel(
    panel,
    'Console script',
    [0, 0.121, 0.018],
    [0.147, 0.031],
    (c) => {
      c.font = 'bold italic 195px Georgia,serif'
      c.textAlign = 'center'
      c.fillStyle = '#e7e7e2'
      c.fillText('Lamborghini', 512, 175, 997)
    },
    1024,
    256,
  )
  a.block(f.steel, [0, 0.006, 0.013], [0.224, 0.14, 0.013], 0.004)
  a.block(f.shiny, [0, 0.006, 0.021], [0.217, 0.134, 0.015], 0.004)
  a.block(f.seal, [0, 0.006, 0.028], [0.197, 0.104, 0.006], 0.002)
  printPanel(
    panel,
    'Murciélago • navigation',
    [0, 0.007, 0.032],
    [0.186, 0.097],
    (c) => {
      c.fillStyle = '#11273f'
      c.fillRect(0, 0, 800, 420)
      const panelBg = c.createLinearGradient(0, 0, 0, 420)
      panelBg.addColorStop(0, '#254465')
      panelBg.addColorStop(0.25, '#182940')
      panelBg.addColorStop(1, '#102037')
      c.fillStyle = panelBg
      c.fillRect(0, 0, 800, 420)
      for (const [start, heading, ink] of [
        [243, 0, '#fbfbfc'],
        [568, 0.12, '#d3e7fa'],
      ] as const) {
        c.save()
        c.translate(start, 196)
        c.rotate(heading)
        for (let i = -5; i < 6; i++) {
          c.beginPath()
          c.strokeStyle = ink + '53'
          c.lineWidth = 2
          c.moveTo(-300, i * 29)
          c.lineTo(0, i * 29)
          c.lineTo(172, i * 29 - 146)
          c.stroke()
          c.beginPath()
          c.moveTo(i * 48, -146)
          c.lineTo(i * 48, 134)
          c.stroke()
        }
        c.restore()
      }
      c.lineJoin = 'round'
      c.lineCap = 'round'
      for (const [d, ink] of [
        ['M-1 90L132 192 418 192 661 325 789 317', '#f7c367'],
        ['M369 405L369 192 511 192 581 122 616 122 758 5', '#72ebff'],
      ]) {
        const path = new Path2D(d)
        c.lineWidth = 17
        c.strokeStyle = '#031832'
        c.stroke(path)
        c.lineWidth = 10
        c.strokeStyle = ink
        c.stroke(path)
      }
      c.fillStyle = '#ef4c32'
      c.strokeStyle = '#fff'
      c.lineWidth = 5
      const arrow = new Path2D('M370 207L405 283 370 267 334 283Z')
      c.fill(arrow)
      c.stroke(arrow)
      c.fillStyle = '#060e19'
      c.fillRect(0, 0, 800, 65)
      c.fillRect(0, 357, 800, 63)
      print(c, 'SANT’AGATA BOLOGNESE', 315, 34, 38, '#e8f2fc', 'bold', 581)
      print(c, '16:40', 716, 34, 38, '#7ce2ff', 'bold')
      print(c, 'VIA MODENA', 178, 389, 34, '#e8f2fc', 'bold')
      print(c, 'NAV', 727, 389, 32, '#7be1fc', 'bold')
      c.fillStyle = '#197dd5'
      c.fillRect(0, 350, 800, 6)
    },
    800,
    420,
  )
  printPanel(panel, 'Screen lettering', [0, 0.064, 0.029], [0.043, 0.007], (c) =>
    print(c, 'KENWOOD', 256, 128, 170, '#b5b2ae', 'bold', 504),
  )
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      a.block(
        i === 1 ? f.satin : f.dark,
        [s * (0.091 - i * 0.019), -0.052, 0.031],
        [0.015, 0.006, 0.003],
        0.001,
      )
  }
  // Three round switches are recessed into each side of the brushed climate panel.
  a.block(f.steel, [0, -0.107, 0.012], [0.194, 0.079, 0.022], 0.011)
  for (const side of [-1, 1]) {
    for (const i of [0, 1, 2]) {
      const x = side * (0.039 + 0.021 * i)
      a.ring(f.satin, [x, -0.088, 0.024], 0.0094, 0.0013, 20)
      a.disk(f.leather, [x, -0.088, 0.025], 0.0083, 0.0045, 20)
      a.disk(i === 0 && side < 0 ? f.red : f.led, [x, -0.088, 0.028], 0.002, 0.001, 12)
    }
    a.block(f.seal, [0.062 * side, -0.122, 0.023], [0.056, 0.027, 0.003], 0.005)
    for (const i of [-1, 1])
      a.block(
        f.leather,
        [0.062 * side + 0.012 * i, -0.122, 0.027],
        [0.018, 0.02, 0.008],
        0.004,
      ).rotation.y = i * 0.13
  }
  a.block(f.dark, [0, -0.103, 0.022], [0.052, 0.059, 0.004], 0.004)
  printPanel(
    panel,
    'Climate LCD',
    [0, -0.103, 0.0246],
    [0.047, 0.046],
    (c) => {
      print(c, '21.0°', 128, 86, 73, '#b4f981', 'bold', 224)
      print(c, 'AUTO', 128, 179, 55, '#a1ee75', 'bold', 218)
    },
    256,
    256,
  )
  block(f.dark, [0.006, 0.267, 0], [1.229, 0.216, 0.207], 0.017)
  block(f.carbon, [0.108, 0.335, 0], [0.634, 0.082, 0.214], 0.021)
  const ramp = mounted(g, 'Tunnel ramp', [-0.222, 0.372, 0], 1.306)
  const r = tools(ramp)
  r.block(f.leather, [0, 0, -0.047], [0.211, 0.221, 0.092], 0.009)
  r.block(f.carbon, [0, 0, 0], [0.196, 0.215, 0.012], 0.004)
  r.block(f.steel, [0, 0, 0.009], [0.161, 0.117, 0.013], 0.008)
  r.block(f.dark, [0, 0, 0.016], [0.156, 0.111, 0.008], 0.005)
  for (let j = -2; j <= 2; j++) r.block(f.panel, [0, j * 0.019, 0.021], [0.134, 0.003, 0.002])
  const bridge = mounted(g, 'Console bridge', [0.022, 0.379, 0], PI / 2)
  const b = tools(bridge)
  b.block(f.leather, [0, 0, -0.009], [0.207, 0.307, 0.031], 0.009)
  b.block(f.carbon, [0, 0, 0.007], [0.194, 0.297, 0.011], 0.005)
  b.disk(f.satin, [0, 0.031, 0.017], 0.082, 0.013, 56)
  b.disk(f.shiny, [0, 0.031, 0.023], 0.074, 0.01, 56)
  b.ring(f.satin, [0, 0.031, 0.028], 0.069, 0.002, 56)
  for (let j = 0; j < 8; j++) {
    const theta = (2 * PI * j) / 8
    const x = 0.078 * Math.cos(theta),
      y = 0.031 + 0.078 * Math.sin(theta)
    b.disk(f.dark, [x, y, 0.024], 0.0027, 0.002, 8)
    b.block(f.satin, [x, y, 0.025], [0.003, 0.0008, 0.0006], 0, theta)
  }
  b.disk(f.accent, [0, 0.031, 0.03], 0.066, 0.006, 64)
  for (const i of [-1, 0, 1]) {
    const x = 0.038 * i
    b.ring(f.steel, [x, 0.038, 0.033], 0.014, 0.0015, 24)
    b.disk(f.shiny, [x, 0.038, 0.034], 0.013, 0.004, 24)
    printPanel(
      bridge,
      'E-gear button',
      [x, 0.038, 0.0362],
      [0.021, 0.009],
      (c) => print(c, ['SPORT', 'R', 'AUTO'][i + 1], 128, 56, i ? 69 : 113, '#f1f0ed', 'bold', 249),
      256,
      112,
    )
    b.disk(i === 0 ? f.red : f.shiny, [x, 0.015, 0.0335], 0.0027, 0.0013, 12)
  }
  printPanel(
    bridge,
    'E-gear inscription',
    [0, -0.007, 0.0339],
    [0.055, 0.012],
    (c) => print(c, 'e·gear', 256, 88, 142, '#07090a', 'italic bold', 492),
    512,
    176,
  )
  for (const sign of [-1, 1]) {
    b.block(f.satin, [sign * 0.073, -0.046, 0.018], [0.033, 0.05, 0.017], 0.006)
    b.block(f.seal, [sign * 0.073, -0.046, 0.028], [0.024, 0.04, 0.005], 0.004)
    b.block(f.leather, [sign * 0.073, -0.046, 0.033], [0.021, 0.029, 0.012], 0.004).rotation.x =
      0.17
    b.block(f.satin, [sign * 0.073, -0.046, 0.039], [0.018, 0.003, 0.003])
  }
  b.block(f.steel, [0, -0.096, 0.013], [0.134, 0.055, 0.006], 0.004)
  printPanel(
    bridge,
    'Serial plaque',
    [0, -0.096, 0.017],
    [0.123, 0.047],
    (c) => {
      print(c, 'Murciélago', 256, 65, 96, '#131316', 'bold italic')
      print(c, 'L P   6 4 0 - 4', 256, 148, 48, '#131316', 'bold')
    },
    512,
    196,
  )
  block(f.leather, [0.392, 0.375, 0], [0.426, 0.11, 0.203], 0.027)
  block(f.panel, [0.399, 0.427, 0], [0.416, 0.04, 0.192], 0.018)
  for (const s of [-1, 1]) block(f.accent, [0.398, 0.444, 0.082 * s], [0.385, 0.002, 0.002], 0.0009)
}

function bucket(g: T.Group, f: Trim, side: number) {
  const z = 0
  const { block, line } = tools(g)
  // Backrest stations store height, front and rear depths and the width of the bucket.
  const back = [
    [0.225, 0.291, 0.364, 0.116, 0.201],
    [0.261, 0.269, 0.371, 0.121, 0.228],
    [0.395, 0.291, 0.408, 0.124, 0.239],
    [0.508, 0.307, 0.42, 0.117, 0.211],
    [0.624, 0.338, 0.438, 0.106, 0.229],
    [0.706, 0.365, 0.456, 0.114, 0.24],
    [0.748, 0.389, 0.473, 0.113, 0.229],
    [0.769, 0.401, 0.477, 0.109, 0.199],
    [0.838, 0.422, 0.506, 0.064, 0.159],
    [0.865, 0.427, 0.509, 0.093, 0.133],
    [0.942, 0.447, 0.527, 0.126, 0.128],
    [0.974, 0.471, 0.526, 0.109, 0.106],
    [0.986, 0.488, 0.503, 0.081, 0.071],
  ]
  const shell = (t: number, v: number, depth: number) => {
    const y = mix(0.225, 0.986, v)
    const bow =
      0.035 +
      0.066 * smooth(0.295, 0.564, y) * smooth(0.803, 0.697, y) -
      0.024 * smooth(0.769, 0.885, y)
    return V(
      mix(spline(back, y, 1), spline(back, y, 2), depth) - bow * t * t,
      y,
      z + spline(back, y, 4) * t,
    )
  }
  for (const j of [0, 1]) {
    patch(g, 'Bucket shell', f.carbon, 41, 62, (u, v) => shell(2 * u - 1, v, j))
    patch(g, 'Shell return', f.carbon, 11, 49, (u, v) => shell(2 * j - 1, v, u))
    patch(g, 'Shell lip', f.carbon, 33, 8, (u, v) => shell(2 * u - 1, j, v))
  }
  const pad = (t: number, v: number) => {
    const y = mix(0.286, 0.752, v)
    const p = t * spline(back, y, 3)
    const u = p / spline(back, y, 4)
    return shell(u, (y - 0.225) / 0.761, 0).add(
      V(-0.011 - 0.016 * Math.sin(PI * v) - 0.003 * Math.sin(PI * v * 3) ** 2, 0, 0),
    )
  }
  patch(g, 'Back cushion', f.inlay, 31, 33, (u, v) => pad(u * 2 - 1, v))
  for (let j = 0; j < 2; j++) {
    patch(g, 'Inlay return', f.leather, 24, 5, (u, v) => pad(2 * u - 1, j).add(V(0.027 * v, 0, 0)))
  }
  for (const t of [-0.95, 0.95]) sweep(g, 'Welt', f.dark, 0.001, (u) => pad(t, u))
  for (const s of [-1, 1]) {
    const bolster = (u: number, v: number) => {
      const p = pad(s, v),
        outer = shell(s, (p.y - 0.225) / 0.761, 0)
      return p
        .lerp(outer, u)
        .add(
          V(
            -Math.pow(Math.max(0, Math.sin(PI * u)), 0.72) *
              (0.018 + 0.083 * Math.sin(v * PI * 1.39) ** 2),
            0,
            0,
          ),
        )
    }
    patch(g, 'Shoulder bolster', f.bolster, 23, 33, bolster)
    sweep(g, 'Contrast piping', f.accent, 0.0023, (v) => bolster(0.915, v))
    sweep(g, 'Outer seam', f.leather, 0.0016, (v) => bolster(0.017, v))
    for (const j of [0, 1]) {
      patch(g, 'Bolster return', f.bolster, 16, 4, (u, v) => bolster(u, j).add(V(0.108 * v, 0, 0)))
    }

    patch(g, 'Upper piping return', f.leather, 26, 4, (u, v) => {
      const p = pad(s * u, 1)
      return p.lerp(
        shell(
          (u * s * spline(back, 0.752, 3)) / spline(back, 0.752, 4),
          (0.752 - 0.225) / 0.761,
          0,
        ).add(V(-0.004, 0, 0)),
        v,
      )
    })
    patch(g, 'Nappa shoulder', f.leather, 20, 14, (u, v) => {
      const t = mix(0.752, 0.883, v)
      return shell(s * u, (t - 0.225) / 0.761, 0).add(V(-0.004 - 0.013 * Math.sin(v * PI), 0, 0))
    })
    for (const h of [0.755, 0.76])
      sweep(g, 'Top stitch', f.accent, 0.0012, (t) =>
        shell(t * s, (h - 0.225) / 0.761, 0).add(
          V(-0.005 - 0.013 * Math.sin(((h - 0.752) / 0.131) * PI), 0, 0),
        ),
      )
    sweep(g, 'Seat side edge', f.accent, 0.0019, (t) => shell(s, t, 0.064), 55)
  }
  block(f.panel, [0.42, 0.92, z], [0.067, 0.144, 0.225], 0.029, -0.183)
  const headrest = mounted(g, 'Headrest', [0.381, 0.919, z], -0.183)
  headrest.rotation.set(0, -PI / 2, -0.183, 'ZXY')
  const badge = printPanel(
    headrest,
    'Embroidered shield',
    [0, 0, 0],
    [0.064, 0.071],
    (c) => shield(c, true),
    256,
    256,
  )
  const imprint = badge.material as T.MeshBasicMaterial
  imprint.color = f.accent.color
  for (const s of [-1, 1]) {
    sweep(g, 'Shoulder tuck', f.accent, 0.0018, (v) => pad(0.95 * s, v), 36)
  }
  // Cross seams follow the curvature of each pad rather than a flat decal.
  function quilt(surface: (t: number, v: number) => T.Vector3) {
    for (let row = -3; row <= 13; row++) {
      for (const sign of [-1, 1]) {
        const start = Math.max(-0.95, -row / 3)
        const end = Math.min(0.95, (10 - row) / 3)
        if (end - start < 0.08) continue
        sweep(
          g,
          'Quilted seam',
          f.chevron,
          0.00082,
          (u) => {
            const t = mix(start, end, u)
            return surface(sign * t, (row + t * 3) / 10)
          },
          16,
        )
      }
    }
  }
  quilt(pad)
  // Seat pan and raised front thigh supports.
  const cushions = [
    [-0.182, 0.233, 0.291, 0.112, 0.182],
    [-0.147, 0.219, 0.305, 0.116, 0.213],
    [-0.105, 0.211, 0.307, 0.12, 0.228],
    [0.016, 0.203, 0.284, 0.124, 0.233],
    [0.171, 0.202, 0.26, 0.122, 0.24],
    [0.296, 0.214, 0.259, 0.116, 0.242],
    [0.347, 0.227, 0.262, 0.114, 0.226],
    [0.377, 0.231, 0.241, 0.111, 0.189],
  ]
  const base = (t: number, v: number, bottom: number) => {
    const x = mix(-0.182, 0.377, v)
    const y = mix(spline(cushions, x, 2), spline(cushions, x, 1), bottom)
    return V(x, y + 0.056 * t * t * smooth(-0.19, -0.079, x), z + t * spline(cushions, x, 4))
  }
  for (let j = 0; j < 2; j++) {
    patch(g, 'Seat pan', f.carbon, 28, 20, (u, v) => base(2 * u - 1, v, j))
    patch(g, 'Seat pan edge', f.carbon, 27, 6, (u, v) => base(2 * u - 1, j, v))
    patch(g, 'Seat pan outer edge', f.carbon, 17, 6, (u, v) => base(j * 2 - 1, u, v))
  }
  const cushion = (u: number, v: number) =>
    base(0.568 * u, v, 0).add(V(0, 0.009 + 0.008 * Math.sin(PI * v * 2) ** 2, 0))
  patch(g, 'Seat insert', f.inlay, 37, 30, (u, v) => cushion(2 * u - 1, v))
  quilt(cushion)
  for (const v of [0, 1]) {
    patch(g, 'Seat binding', f.suede, 19, 5, (u, t) =>
      cushion(2 * u - 1, v).add(V(0, -0.011 * t, 0)),
    )
  }
  for (const s of [-1, 1]) {
    const side = (u: number, v: number) => {
      return cushion(s, v)
        .lerp(base(s, v, 0), u)
        .add(
          V(
            0,
            (0.026 + 0.057 * Math.sin(v * PI)) * Math.pow(Math.max(0, Math.sin(PI * u)), 0.63),
            0,
          ),
        )
    }
    patch(g, 'Seat side bolster', f.bolster, 24, 18, side)
    sweep(g, 'Seat piping', f.accent, 0.002, (u) => side(0.841, u))
    sweep(g, 'Seat stitch', f.leather, 0.0011, (u) => side(0.008, u))
    for (const j of [0, 1])
      patch(g, 'Seat return', f.suede, 17, 4, (u, v) => side(u, j).add(V(0, -0.039 * v, 0)))
    block(f.steel, [0.073, 0.174, z + s * 0.163], [0.511, 0.035, 0.041], 0.006)
    block(f.dark, [0.068, 0.193, z + s * 0.163], [0.493, 0.024, 0.034], 0.005)
    line(f.steel, 0.019, [
      [0.036, 0.224, z + s * 0.161],
      [0.1, 0.25, z + s * 0.209],
      [0.309, 0.251, z + s * 0.211],
      [0.388, 0.441, z + s * 0.209],
    ])
    line(f.accent, 0.0016, [
      [-0.119, 0.29, z + s * 0.218],
      [0.001, 0.322, z + s * 0.222],
      [0.193, 0.318, z + s * 0.233],
      [0.309, 0.341, z + s * 0.226],
    ])
  }
  const buckle: XYZ = [0.235, 0.318, z - 0.247 * side]
  block(f.dark, buckle, [0.062, 0.069, 0.031], 0.009)
  block(f.red, [buckle[0], 0.351, buckle[2]], [0.039, 0.008, 0.022], 0.003)
}

function footwell(g: T.Group, f: Trim) {
  const { block, line, disk } = tools(g)
  block(f.rug, [-0.11, 0.154, 0], [1.552, 0.018, 1.534], 0.005)
  for (const s of [-1, 1]) {
    block(f.rug, [-0.722, 0.32, s * 0.719], [0.303, 0.327, 0.013], 0.005)
    block(f.dark, [-0.593, 0.166, s * 0.391], [0.67, 0.011, 0.457], 0.004)
    line(
      f.accent,
      0.003,
      [
        [-0.81, 0.173, 0.611 * s],
        [-0.45, 0.173, 0.611 * s],
        [-0.277, 0.173, 0.611 * s],
        [-0.273, 0.173, 0.55 * s],
        [-0.273, 0.173, 0.22 * s],
        [-0.277, 0.173, 0.169 * s],
        [-0.45, 0.173, 0.169 * s],
        [-0.81, 0.173, 0.169 * s],
      ],
      40,
    )
    block(f.leather, [-0.128, 0.205, s * 0.751], [1.42, 0.086, 0.032], 0.009)
    for (let j = -6; j <= 6; j++)
      block(f.rug, [-0.563, 0.173, s * 0.391 + 0.028 * j], [0.587, 0.003, 0.011], 0.001)
  }
  for (const [x, y, z, w, h] of [
    [-0.765, 0.285, 0.435, 0.11, 0.082],
    [-0.781, 0.265, 0.273, 0.054, 0.141],
    [-0.794, 0.278, 0.602, 0.073, 0.15],
  ]) {
    line(f.steel, 0.013, [
      [x, y, z],
      [x - 0.036, y + 0.079, z],
      [x - 0.071, 0.584, z],
    ])
    block(f.dark, [x, y, z], [0.027, h, w], 0.008, 0.329)
    block(f.satin, [x + 0.009, y + 0.004, z], [0.014, h - 0.006, w - 0.006], 0.004, 0.329)
    const n = Math.floor((w - 0.009) / 0.014),
      m = Math.floor((h - 0.011) / 0.017)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const delta = 0.017 * (j - (m - 1) / 2)
        disk(
          f.seal,
          [x + 0.016 - 0.323 * delta, y + 0.006 + 0.947 * delta, z + 0.014 * (i - (n - 1) / 2)],
          0.004,
          0.004,
          8,
        ).rotation.set(0, PI / 2, 0.329, 'ZXY')
      }
  }
}

export function createCabin(body: T.Group, finish: Finish) {
  const trim = cabinTrim(finish)
  footwell(body, trim)
  for (const s of [-1, 1]) {
    const seat = new T.Group()
    seat.position.set(0.068, 0, 0.366 * s)
    seat.scale.z = 0.93
    seat.name = s > 0 ? 'Driver seat' : 'Passenger seat'
    body.add(seat)
    bucket(seat, trim, s)
    const { block } = tools(body)
    block(trim.leather, [0.573, 0.726, 0.64 * s], [0.066, 0.109, 0.052], 0.012)
    block(trim.steel, [0.536, 0.734, 0.64 * s], [0.013, 0.034, 0.063], 0.005)
    patch(body, 'Retractable webbing', trim.suede, 4, 24, (u, v) => {
      const x = 0.529 - 0.284 * v - 0.012 * Math.sin(v * PI) + 0.047 * (u - 0.5)
      return V(x, 0.742 - 0.513 * v, 0.64 * s)
    })
    block(trim.leather, [0.459, 0.61, 0.64 * s], [0.058, 0.036, 0.019], 0.006, 0.486)
    block(trim.steel, [0.446, 0.588, 0.628 * s], [0.034, 0.031, 0.013], 0.004, 0.486)
  }
  centerStack(body, trim)
  const setDisplay = dashboard(body, trim)
  setDisplay(850)
  const { column, wheel } = steering(trim)
  body.add(column)
  const steer = (amount: number) => {
    wheel.rotation.z = amount * 3.851
  }
  function setStyle(style: 'plain' | 'sv' | 'midnight', paint: number) {
    const { color } = trim.accent
    color.setHex(style === 'sv' ? 0xf0f0f0 : style === 'midnight' ? 0xeabd60 : paint)
    if (Math.max(color.r, color.g, color.b) < 0.08) color.setHex(0xb3bac4)
    trim.bolster.color
      .setHex(style === 'midnight' ? 0x71468b : style === 'sv' ? 0x22222a : paint)
      .multiplyScalar(style === 'plain' ? 0.38 : 1)
    trim.chevron.color.copy(color).multiplyScalar(0.42)
    trim.inlay.color.setHex(style === 'sv' ? 0x77787e : style === 'midnight' ? 0x48265d : 0x39383e)
  }
  return { steer, setDisplay, setStyle }
}
