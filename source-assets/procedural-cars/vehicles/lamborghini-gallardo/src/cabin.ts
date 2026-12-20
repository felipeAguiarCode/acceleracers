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
  ring(f.steel, [x, y, 0.009], 0.97 * r, 0.05 * r, 56)
  ring(f.satin, [x, y, 0.011], 0.954 * r, 0.022 * r, 56)
  ring(f.seal, [x, y, 0.009], 0.912 * r, 0.02 * r, 56)
  const dial = printPanel(
    g,
    'Gallardo • ' + name,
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
      const steps = aux || tach ? 5 : 4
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
            aux ? 42 : tach ? 43 : 27,
            '#fff',
            'bold italic',
          )
        }
      }
      print(c, unit, 0, -68, aux ? 32 : 21, '#eeeef3', 'bold')
      if (readout) {
        c.fillStyle = '#3e000b'
        c.fillRect(-89, 88, 178, 69)
        const [row1, row2] = readout.split('|')
        print(c, row1, 0, 106, 30, '#ff5749', 'bold')
        print(c, row2, 0, 140, 23, '#ff5749', 'bold')
      }
    },
    512,
    512,
  )
  dial.name = 'Dial • ' + name
  const red = f.red.clone()
  red.emissive.setHex(0xcf0712)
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
    [-0.195, -0.028],
    [-0.172, -0.079],
    [0.172, -0.079],
    [0.195, -0.028],
  ]
  for (let j = 0; j <= 40; j++) {
    const t = (j * PI) / 40
    shroud.push([0.195 * Math.cos(t), 0.087 * Math.pow(Math.max(0, Math.sin(t)), 0.62)])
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
    const k = Math.pow(Math.max(0, Math.sin(t)), 0.62)
    return V(
      0.195 * Math.cos(t),
      0.087 * k + 0.003 * Math.sin(PI * v),
      mix(-0.101, 0.032 + 0.022 * k, v),
    )
  }
  patch(pod, 'Dash cowl', f.panel, 64, 10, edge)
  sweep(pod, 'Contrast welt', f.accent, 0.0013, (t) => edge(t, 0.885), 62)
  sweep(pod, 'Hood lip', f.leather, 0.004, (t) => edge(t, 1), 62)
  const tach = instrument(
    pod,
    f,
    'tachometer',
    -0.082,
    0.002,
    0.0585,
    '1/min × 1000',
    Array.from({ length: 11 }, (_, i) => String(i)),
    0.085,
    '18:52|11.03.2009',
  )
  instrument(
    pod,
    f,
    'speedometer',
    0.082,
    0.002,
    0.0585,
    'km/h',
    Array.from({ length: 18 }, (_, i) => String(i * 20)),
    0,
    '05604|77.8 km',
  )
  instrument(pod, f, 'coolant', -0.165, -0.012, 0.023, '°C', ['50', '90', '130'], 0.5)
  instrument(pod, f, 'fuel', 0.165, -0.012, 0.023, 'FUEL', ['0', '½', '1'], 0.76)
  tools(pod).block(f.shiny, [0, 0, 0.006], [0.046, 0.094, 0.009], 0.003)
  printPanel(
    pod,
    'Gallardo • trip computer',
    [0, 0, 0.0108],
    [0.041, 0.085],
    (c) => {
      c.fillStyle = '#130406'
      c.fillRect(0, 0, 256, 512)
      for (const y of [68, 209, 300]) {
        c.fillStyle = '#eb311f'
        c.fillRect(8, y, 240, 3)
      }
      const red = '#ff5b43'
      print(c, 'FM  96.5', 128, 38, 39, red, 'bold')
      print(c, '+22.0 °C', 128, 139, 45, '#fff', 'bold')
      print(c, '0 km/h', 128, 257, 46, '#fff', 'bold')
      print(c, 'N', 128, 384, 124, red, 'bold')
      print(c, 'R   1 2 3 4 5 6', 128, 472, 32, red, 'bold')
    },
    256,
    512,
  )
  return (rpm: number) => {
    tach.rotation.z = -arc(Math.min(1, Math.max(0, rpm / 10000)))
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
      f.carbon,
      profile.map(([x, y]) => [x * s, y]),
      0.005,
      -0.054,
      0.0019,
    )
    paddle.rotation.y = -0.072 * s
    c.block(f.led, [0.118 * s, 0.063, -0.038], [0.012, 0.002, 0.0012])
    if (s === 1) c.block(f.led, [0.118 * s, 0.063, -0.038], [0.002, 0.012, 0.0012])
    c.block(f.dark, [0.07 * s, -0.002, -0.064], [0.065, 0.031, 0.024], 0.008)
  }
  // Continuous D-profile with thicker thumb rests and separate suede hand grips.
  const hoop = (u: number, v: number, offset = 0) => {
    const angle = u * 2 * PI,
      t = v * 2 * PI,
      s = Math.sin(angle)
    const grip = Math.exp(-(((s - 0.39) / 0.16) ** 2))
    const r = 0.169 - 0.004 * grip + (0.016 + 0.004 * grip + offset) * Math.cos(t)
    return V(
      Math.cos(angle) * r,
      mix(s, -0.936, smooth(-0.867, -0.998, s)) * r,
      -0.005 + (0.019 + offset) * Math.sin(t),
    )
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
    [-0.044, -0.046],
    [-0.03, -0.138],
    [-0.021, -0.149],
    [0.021, -0.149],
    [0.03, -0.138],
    [0.044, -0.046],
  ]
  face(wheel, 'Brushed lower spoke', f.satin, stem, 0.009, 0.001, 0.003)
  face(
    wheel,
    'Spoke recess',
    f.steel,
    [
      [-0.031, -0.073],
      [-0.021, -0.133],
      [0.021, -0.133],
      [0.031, -0.073],
    ],
    0.002,
    0.011,
    0.001,
  )
  face(
    wheel,
    'Spoke inlay',
    spokes,
    [
      [-0.028, -0.077],
      [-0.018, -0.129],
      [0.018, -0.129],
      [0.028, -0.077],
    ],
    0.002,
    0.014,
    0.001,
  )
  printPanel(wheel, 'Gallardo spoke script', [0, -0.098, 0.0185], [0.038, 0.013], (c) =>
    print(c, 'Gallardo', 256, 128, 128, '#e3e3df', 'italic bold', 498),
  )
  const pad = grain('Airbag cover', 0x34343b, 0.48, 76)
  a.disk(f.shiny, [0, 0, 0], 0.081, 0.042, 56)
  a.ring(f.steel, [0, 0, 0.016], 0.077, 0.0053, 52)
  a.disk(pad, [0, 0, 0.024], 0.073, 0.021, 64)
  a.ring(pad, [0, 0, 0.027], 0.068, 0.008, 60)
  a.ring(f.dark, [0, 0, 0.035], 0.058, 0.00065, 50)
  printPanel(wheel, 'Bull emblem', [0, 0.005, 0.0359], [0.051, 0.056], shield, 256, 256)
  printPanel(wheel, 'Airbag marking', [0, -0.041, 0.036], [0.029, 0.009], (c) =>
    print(c, 'AIRBAG', 256, 128, 148, '#acacaf', 'bold'),
  )
  for (const s of [-1, 1]) {
    const pts: XY[] = [
      [0.077, -0.023],
      [0.077, 0.026],
      [0.138, 0.022],
      [0.145, -0.014],
      [0.129, -0.025],
    ]
    const inlay = face(
      wheel,
      'Thumb grips',
      f.leather,
      pts.map(([x, y]) => [s * x, y]),
      0.013,
      -0.006,
      0.003,
    )
    inlay.rotation.y = s * 0.126
    inlay.position.z = 0.013
    a.block(f.steel, [s * 0.104, 0, 0.011], [0.01, 0.037, 0.011], 0.003)
    a.block(f.shiny, [s * 0.104, 0, 0.016], [0.009, 0.031, 0.006], 0.002)
    for (let j = -3; j <= 3; j++)
      a.block(f.steel, [s * 0.104, j * 0.0038, 0.019], [0.008, 0.001, 0.00085])
    printPanel(
      wheel,
      'Multifunction symbol',
      [s * 0.125, 0, 0.016],
      [0.016, 0.019],
      (c) => print(c, s > 0 ? ' +   − ' : '◀   ▶', 128, 128, 86, '#dadbdd', 'bold', 244),
      256,
      256,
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
  for (const side of [-1, 1]) {
    const p = mounted(g, 'Outer vent', [-0.524, 0.675, 0.639 * side], 0.194)
    const a = tools(p)
    a.disk(f.leather, [0, 0, -0.027], 0.057, 0.066, 42)
    a.ring(f.steel, [0, 0, 0.009], 0.049, 0.006, 42)
    a.ring(f.satin, [0, 0, 0.013], 0.048, 0.0018, 42)
    a.disk(f.seal, [0, 0, 0.008], 0.045, 0.005, 42)
    for (let i = -3; i <= 3; i++) {
      const y = i * 0.0115
      a.block(
        f.panel,
        [0, y, 0.013],
        [2 * Math.sqrt(0.044 ** 2 - y * y), 0.003, 0.009],
        0.001,
      ).rotation.x = -0.26
    }
    a.block(f.satin, [0, 0, 0.018], [0.027, 0.004, 0.008], 0.001)
  }
  const p = mounted(g, 'Auxiliary instruments', [-0.531, 0.761, 0], 0.23)
  const a = tools(p)
  a.block(f.leather, [0, -0.022, -0.064], [0.284, 0.131, 0.14], 0.028)
  a.block(f.carbon, [0, -0.018, -0.016], [0.263, 0.114, 0.032], 0.013)
  for (const j of [-1, 0, 1]) {
    a.disk(f.leather, [j * 0.083, 0, -0.024], 0.041, 0.05, 48)
    a.ring(f.shiny, [j * 0.083, 0, 0.003], 0.039, 0.004, 48)
  }
  instrument(p, f, 'oil temperature', -0.083, 0, 0.036, '°C', ['60', '90', '120', '150'], 0.358)
  const pressure = instrument(
    p,
    f,
    'oil pressure',
    0,
    0,
    0.036,
    'bar',
    ['0', '2', '4', '6', '8'],
    0.22,
  )
  instrument(p, f, 'voltmeter', 0.083, 0, 0.036, 'V', ['8', '12', '16'], 0.74)
  return (bar: number) => {
    pressure.rotation.z = -arc(Math.max(0, Math.min(bar / 8, 1)), true)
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
      c.fillText('Lamborghini', 512, 178, 997)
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
  const oil = vents(g, f)
  const tach = cluster(g, f)
  return (rpm: number, bar = 1.72) => {
    oil(bar)
    tach(rpm)
  }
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
    a.block(f.steel, [s * 0.057, 0.138, 0.012], [0.109, 0.046, 0.01], 0.004)
    a.block(f.seal, [s * 0.057, 0.138, 0.017], [0.105, 0.042, 0.01], 0.003)
    for (let i = -2; i <= 2; i++) {
      a.block(
        f.panel,
        [s * 0.057, 0.138 + 0.007 * i, 0.023],
        [0.101, 0.0019, 0.008],
        0.0006,
      ).rotation.x = -0.24
    }
    a.block(f.satin, [s * 0.057, 0.138, 0.027], [0.025, 0.004, 0.004], 0.001)
  }
  a.block(f.shiny, [0, 0.047, 0.011], [0.223, 0.122, 0.014], 0.006)
  a.block(f.steel, [0, 0.047, 0.019], [0.156, 0.1, 0.004], 0.002)
  a.block(f.seal, [0, 0.047, 0.021], [0.151, 0.096, 0.004], 0.001)
  printPanel(
    panel,
    'Gallardo • navigation',
    [0, 0.047, 0.024],
    [0.145, 0.09],
    (c) => {
      const bg = c.createRadialGradient(384, 220, 37, 384, 230, 404)
      bg.addColorStop(0, '#363231')
      bg.addColorStop(0.68, '#101014')
      bg.addColorStop(1, '#020204')
      c.fillStyle = bg
      c.fillRect(0, 0, 768, 480)
      c.save()
      c.translate(260, 57)
      c.scale(0.97, 0.97)
      shield(c)
      c.restore()
      print(c, 'Lamborghini', 384, 355, 67, '#efeeea', 'bold italic')
      const tricolor = ['#25a456', '#fcfbf7', '#e43231']
      for (const [i, t] of tricolor.entries()) {
        c.fillStyle = t
        c.fillRect(291 + 62 * i, 417, 62, 5)
      }
    },
    768,
    480,
  )
  for (const s of [-1, 1]) {
    const legends = s < 0 ? ['RADIO', 'CD / TV', 'NAME', 'TEL'] : ['NAV', 'INFO', 'CAR', 'SETUP']
    for (let i = 0; i < 4; i++) {
      const x = s * 0.094,
        y = 0.093 - 0.016 * i
      a.block(f.panel, [x, y, 0.021], [0.027, 0.014, 0.007], 0.001)
      printPanel(
        panel,
        'Media key ' + legends[i],
        [x, y, 0.025],
        [0.021, 0.008],
        (c) => print(c, legends[i], 128, 48, 62, '#ffb09b', 'bold', 238),
        256,
        96,
      )
    }
    a.disk(f.satin, [s * 0.094, 0.011, 0.021], 0.014, 0.016, 24)
    a.disk(f.leather, [s * 0.094, 0.011, 0.029], 0.012, 0.009, 24)
    a.block(f.led, [s * 0.094, 0.019, 0.034], [0.0018, 0.005, 0.001])
  }
  // Individual metal rockers below the navigation unit.
  a.block(f.dark, [0, -0.042, 0.016], [0.211, 0.05, 0.014], 0.003)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.029
    a.block(f.seal, [x, -0.042, 0.025], [0.026, 0.044, 0.012], 0.003)
    a.block(f.steel, [x, -0.045, 0.031], [0.023, 0.029, 0.005], 0.001)
    a.block(f.satin, [x, -0.037, 0.036], [0.021, 0.025, 0.008], 0.0015).rotation.x = -0.33
    a.block(i ? f.led : f.red, [x, -0.058, 0.032], [0.008, 0.0016, 0.003])
    printPanel(
      panel,
      'Switch symbol',
      [x, -0.037, 0.041],
      [0.018, 0.015],
      (c) =>
        print(
          c,
          ['L', 'ESP', 'LIFT', '△', 'P', 'OFF', 'R'][i + 3],
          64,
          64,
          82,
          i ? '#14131a' : '#ef111a',
          'bold',
          120,
        ),
      128,
      128,
    ).rotation.x = -0.33
  }
  a.block(f.shiny, [0, -0.118, 0.014], [0.185, 0.085, 0.016], 0.006)
  for (const s of [-1, 1]) {
    const x = s * 0.062
    a.disk(f.steel, [x, -0.124, 0.025], 0.023, 0.015, 36)
    a.ring(f.satin, [x, -0.124, 0.032], 0.021, 0.0018, 36)
    a.disk(f.leather, [x, -0.124, 0.031], 0.018, 0.01, 36)
    printPanel(
      panel,
      'Climate knob',
      [x, -0.124, 0.037],
      [0.028, 0.012],
      (c) => print(c, s < 0 ? 'AUTO' : 'ECON', 128, 60, 68, '#f5e5dd', 'bold', 239),
      256,
      120,
    )
    printPanel(
      panel,
      'Temperature',
      [x, -0.09, 0.024],
      [0.038, 0.012],
      (c) => print(c, '21.0°', 128, 42, 78, '#ff462e', 'bold'),
      256,
      84,
    )
    a.block(f.red, [x - 0.014, -0.109, 0.032], [0.004, 0.003, 0.003])
  }
  for (let i = 0; i < 3; i++) {
    const y = -0.096 - i * 0.021
    a.block(f.panel, [0, y, 0.026], [0.061, 0.018, 0.008], 0.003)
    printPanel(
      panel,
      'Airflow',
      [0, y, 0.031],
      [0.044, 0.012],
      (c) =>
        print(
          c,
          ['◀   A/C   ▶', '−   FAN   +', 'MAX   OFF'][i],
          128,
          36,
          48,
          '#f98b75',
          'bold',
          236,
        ),
      256,
      72,
    )
  }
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
  for (const i of [-1, 0, 1]) {
    const x = 0.042 * i,
      y = 0.031 + (i === 0 ? 0.016 : 0)
    b.block(f.steel, [x, y, 0.03], [0.035, 0.046, 0.008], 0.004)
    b.block(f.leather, [x, y, 0.035], [0.031, 0.042, 0.008], 0.003)
    printPanel(
      bridge,
      'E-gear button',
      [x, y, 0.04],
      [0.027, 0.012],
      (c) =>
        print(c, ['SPORT', 'R', 'CORSA'][i + 1], 128, 56, i ? 76 : 112, '#f7ebe7', 'bold', 237),
      256,
      112,
    )
    b.block(i ? f.seal : f.red, [x, y + 0.013, 0.04], [0.009, 0.002, 0.002])
  }
  printPanel(
    bridge,
    'E-gear inscription',
    [0, -0.007, 0.03],
    [0.055, 0.019],
    (c) => print(c, 'e·gear', 256, 88, 144, '#e0e2e5', 'italic bold', 488),
    512,
    176,
  )
  b.block(f.steel, [0, -0.096, 0.013], [0.134, 0.055, 0.006], 0.004)
  printPanel(
    bridge,
    'Serial plaque',
    [0, -0.096, 0.017],
    [0.123, 0.047],
    (c) => {
      print(c, 'Gallardo', 256, 65, 96, '#131316', 'bold italic')
      print(c, 'L P   5 6 0 - 4', 256, 148, 48, '#131316', 'bold')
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
    patch(g, 'Shoulder bolster', f.leather, 23, 33, bolster)
    sweep(g, 'Contrast piping', f.accent, 0.0023, (v) => bolster(0.915, v))
    sweep(g, 'Outer seam', f.leather, 0.0016, (v) => bolster(0.017, v))
    for (const j of [0, 1]) {
      patch(g, 'Bolster return', f.leather, 16, 4, (u, v) => bolster(u, j).add(V(0.108 * v, 0, 0)))
    }
    const hole = (angle: number, r: number) => {
      const t = angle * PI * 2,
        y =
          0.801 +
          0.035 * r * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.52 +
          0.007 * r * Math.cos(t)
      const lateral =
        0.111 +
        0.045 * r * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.64 -
        0.021 * r * Math.sin(t)
      return shell((s * lateral) / spline(back, y, 4), (y - 0.225) / 0.761, 0)
    }
    const escutcheon = (u: number, v: number) =>
      hole(u, 0.72 + 0.28 * v).add(V(-0.018 + 0.01 * v, 0, 0))
    patch(g, 'Harness trim', f.accent, 57, 6, escutcheon)
    patch(g, 'Harness well', f.dark, 48, 9, (u, v) =>
      hole(u, 0.72 * (v + 0.0001)).add(V(-0.009, 0, 0)),
    )
    patch(g, 'Harness throat', f.seal, 48, 5, (u, v) => escutcheon(u, 0).add(V(0.0112 * v, 0, 0)))
    patch(g, 'Shoulder slot rim', f.steel, 48, 5, (u, v) =>
      escutcheon(u, 1).add(V(0.013 * v, 0, 0)),
    )
    sweep(g, 'Belt surround', f.accent, 0.003, (t) => escutcheon(t, 0))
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
    patch(g, 'Seat side bolster', f.leather, 24, 18, side)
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
  function setStyle(style: 'plain' | 'gulf' | 'trofeo', paint: number) {
    const { color } = trim.accent
    color.setHex(style === 'gulf' ? 0xff660b : style === 'trofeo' ? 0xb4fa15 : paint)
    if (Math.max(color.r, color.g, color.b) < 0.08) color.setHex(0xb3bac4)
    trim.chevron.color.copy(color).multiplyScalar(0.42)
    trim.inlay.color.setHex(style === 'gulf' ? 0x2e6388 : style === 'trofeo' ? 0x35383a : 0x45464b)
  }
  return { steer, setDisplay, setStyle }
}
