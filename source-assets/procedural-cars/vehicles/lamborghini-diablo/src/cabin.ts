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
  const inlay = grain('Pleated leather insert', 0x454650, 0.66, 84)
  const bolster = grain('Seat shoulder leather', 0x575350, 0.51, 65)
  const chevron = finish('Flute seam', 0xb19d54, 0.04, 0.62)
  const red = finish('Rosso', 0xf42013, 0.25, 0.29)
  const satin = finish('Satin trim', 0xc1bec3, 0.7, 0.25)
  const steel = finish('Switch surrounds', 0x54575e, 0.62, 0.323)
  const shiny = finish('Piano black', 0x111217, 0.52, 0.173)
  const led = finish('Control indicator', 0xd9e1ec, 0.15, 0.4)
  led.emissive.setHex(0x657189)
  const vinyl = grain('Black moulded vinyl', 0x2c2d32, 0.51, 64)
  const alloy = finish('Anodised black aluminium', 0x2d2d30, 0.45, 0.38)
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
    vinyl,
    alloy,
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
    'Diablo • ' + name,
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
        c.arc(0, 0, 220, arc(0.836), arc(1))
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
            aux ? 42 : tach ? 43 : 31,
            '#fff',
            'bold',
          )
        }
      }
      print(c, unit, 0, -74, aux ? 29 : 19, '#eeeef3', 'bold')
      if (tach) {
        print(c, 'Lamborghini', 0, 98, 27, '#fafafa', 'bold italic', 152)
        print(c, 'VEGLIA', 0, 132, 15, '#cfcfcf', 'bold')
      }
      if (readout && !tach) {
        // Odometer with a contrasting last drum for tenths.
        const digits = [...readout]
        digits.forEach((char, i) => {
          const x = (i - (digits.length - 1) / 2) * 26
          const last = i === digits.length - 1
          c.fillStyle = last ? '#eee8dc' : '#343539'
          c.fillRect(x - 12, 82, 24, 38)
          print(c, char, x, 103, 29, last ? '#1b1d20' : '#fffdf0', 'bold')
        })
        print(c, 'VEGLIA', 0, 147, 15, '#cfcfcf', 'bold')
      }
    },
    512,
    512,
  )
  dial.name = 'Dial • ' + name
  const red = f.accent.clone()
  red.color.setHex(0xffb615)
  red.emissive.setHex(0xdd7a09)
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
  // Early cars have a separate tall binnacle with a long flat visor.
  const shroud: XY[] = [
    [-0.198, -0.136],
    [-0.214, -0.097],
    [-0.213, 0.034],
    [-0.177, 0.093],
    [-0.149, 0.104],
    [0.149, 0.104],
    [0.177, 0.093],
    [0.213, 0.034],
    [0.214, -0.097],
    [0.198, -0.136],
  ]
  face(pod, 'Binnacle', f.vinyl, shroud, 0.141, -0.149, 0.006)
  face(
    pod,
    'Instrument panel',
    f.alloy,
    shroud.map(([x, y]) => [x * 0.962, y * 0.937]),
    0.005,
    -0.005,
  )
  for (let j = 1; j < shroud.length - 2; j++) {
    const from = shroud[j],
      to = shroud[j + 1]
    const edge = (u: number, v: number) => {
      const x = mix(from[0], to[0], u)
      return V(x, mix(from[1], to[1], u), mix(-0.137, 0.016 + 0.043 * (1 - (x / 0.215) ** 4), v))
    }
    patch(pod, 'Visor', f.vinyl, 12, 4, edge)
    sweep(pod, 'Visor piping', f.leather, 0.0015, (u) => edge(u, 0.963), 13)
    sweep(pod, 'Visor edge', f.leather, 0.004, (u) => edge(u, 1), 13)
  }
  const bezel = tools(pod)
  const tach = instrument(
    pod,
    f,
    'tachometer',
    0.121,
    0.014,
    0.057,
    'GIRI × 1000',
    Array.from({ length: 10 }, (_, i) => String(i)),
    0.1,
    'badge',
  )
  instrument(
    pod,
    f,
    'speedometer',
    -0.121,
    0.014,
    0.057,
    'km/h',
    Array.from({ length: 10 }, (_, i) => String(i * 40)),
    0,
    '001991',
  )
  instrument(pod, f, 'coolant', -0.032, 0.041, 0.025, 'ACQUA', ['50', '90', '130'], 0.48)
  const oil = instrument(pod, f, 'oil pressure', 0.032, 0.041, 0.025, 'bar', ['0', '4', '8'], 0.24)
  bezel.block(f.seal, [0, -0.047, 0.009], [0.401, 0.005, 0.021], 0.001)
  instrument(pod, f, 'fuel', 0.058, -0.083, 0.026, 'BENZINA', ['0', '½', '1'], 0.76)
  instrument(pod, f, 'oil temperature', -0.058, -0.083, 0.026, 'OLIO', ['60', '110', '160'], 0.36)
  instrument(pod, f, 'voltmeter', 0, -0.083, 0.026, 'VOLT', ['8', '12', '16'], 0.68)
  for (const side of [-1, 1]) {
    bezel.block(f.seal, [0.132 * side, -0.084, 0.004], [0.072, 0.062, 0.006], 0.005)
    bezel.block(f.vinyl, [0.132 * side, -0.084, 0.008], [0.068, 0.058, 0.006], 0.005)
    for (const h of [-0.101, -0.024]) {
      bezel.disk(f.steel, [0.187 * side, h, 0.003], 0.005, 0.003, 12)
      bezel.block(f.seal, [0.187 * side, h, 0.005], [0.006, 0.001, 0.001])
    }
  }
  bezel.block(f.seal, [0, -0.018, 0.004], [0.107, 0.019, 0.007], 0.004)
  printPanel(
    pod,
    'Warning lights',
    [0, -0.018, 0.008],
    [0.099, 0.013],
    (ctx) => {
      const indicators = ['◀', 'P', '(!)', 'OIL', '12V', '▶']
      const colors = ['#92b75e', '#da512a', '#d04f39', '#d69138', '#c44e32', '#92b75e']
      for (let i = 0; i < indicators.length; i++) {
        const x = 64 + i * 128
        ctx.fillStyle = colors[i] + '56'
        ctx.fillRect(x - 56, 3, 112, 90)
        print(ctx, indicators[i], x, 51, 59, colors[i], 'bold', 102)
      }
    },
    768,
    96,
  )
  return (rpm: number, bar = 1.72) => {
    tach.rotation.z = -arc(Math.max(0, Math.min(1, rpm / 9000)))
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
  // A compact leather-rimmed, three-spoke wheel with a separate central horn button.
  const hoop = (u: number, v: number, offset = 0) => {
    const t = 2 * PI * u,
      phase = 2 * PI * v
    const grip = Math.exp(-(((Math.sin(t) - 0.28) / 0.15) ** 2))
    const r = 0.169 - 0.003 * grip + (0.015 + 0.003 * grip + offset) * Math.cos(phase)
    return V(Math.cos(t) * r, Math.sin(t) * r, -0.003 + (0.018 + offset) * Math.sin(phase))
  }
  patch(wheel, 'Leather wheel', f.leather, 156, 20, hoop)
  for (const t of [0.08, 0.42, 0.58, 0.92])
    sweep(wheel, 'Grip seam', f.vinyl, 0.0008, (v) => hoop(t, v, 0.0005), 27)
  for (const v of [0.378, 0.399])
    sweep(wheel, 'Inner rim piping', f.suede, 0.00063, (t) => hoop(t, v, 0.00028), 138)
  for (const s of [-1, 1]) {
    const points: XY[] = [
      [0.025, -0.034],
      [0.123, -0.024],
      [0.156, -0.035],
      [0.164, 0.024],
      [0.123, 0.018],
      [0.034, 0.018],
    ]
    face(
      wheel,
      'Leather spoke',
      f.leather,
      points.map(([x, y]) => [s * x, y]),
      0.024,
      -0.017,
      0.0038,
    )
    a.block(f.alloy, [s * 0.104, -0.004, 0.011], [0.046, 0.025, 0.004], 0.003)
    a.block(f.vinyl, [s * 0.104, -0.004, 0.014], [0.041, 0.019, 0.005], 0.002)
    printPanel(
      wheel,
      'Horn icon',
      [s * 0.104, -0.004, 0.017],
      [0.025, 0.012],
      (ctx) => {
        ctx.lineWidth = 5
        ctx.strokeStyle = '#a2a2a2'
        ctx.stroke(new Path2D('M48 36 L77 36 L112 13 V83 L77 60 H48 Z M129 24 Q155 48 129 72'))
      },
      192,
      96,
    )
    c.line(f.dark, 0.007, [
      [s * 0.027, -0.012, -0.089],
      [s * 0.128, -0.007, -0.113],
      [s * 0.176, 0.021, -0.099],
    ])
    c.block(f.leather, [s * 0.18, 0.023, -0.097], [0.054, 0.022, 0.021], 0.006, s * 0.21)
    c.block(f.satin, [s * 0.198, 0.028, -0.097], [0.002, 0.022, 0.02], 0.0008, s * 0.21)
  }
  face(
    wheel,
    'Lower spoke',
    f.leather,
    [
      [-0.044, -0.025],
      [-0.022, -0.118],
      [-0.025, -0.162],
      [0.025, -0.162],
      [0.022, -0.118],
      [0.044, -0.025],
    ],
    0.024,
    -0.017,
    0.004,
  )
  const cap: XY[] = [
    [-0.083, 0.013],
    [-0.061, 0.032],
    [0.061, 0.032],
    [0.083, 0.013],
    [0.069, -0.032],
    [0.031, -0.098],
    [-0.031, -0.098],
    [-0.069, -0.032],
  ]
  face(wheel, 'Leather horn pad', f.bolster, cap, 0.022, -0.003, 0.005)
  a.disk(f.dark, [0, -0.021, 0.025], 0.028, 0.008, 48)
  a.ring(f.leather, [0, -0.021, 0.029], 0.026, 0.002, 54)
  printPanel(wheel, 'Horn shield', [0, -0.021, 0.0293], [0.039, 0.04], (c) => shield(c), 256, 256)
  column.position.set(-0.242, 0.684, 0.366)
  column.rotation.set(0, PI / 2, 0.245, 'ZXY')
  column.add(wheel)
  wheel.userData.dynamic = true
  return { wheel, column }
}

function vents(g: T.Group, f: Trim) {
  const p = mounted(g, 'Center vent pod', [-0.498, 0.723, 0], 0.23)
  const a = tools(p)
  a.block(f.panel, [0, -0.027, -0.061], [0.308, 0.161, 0.115], 0.012)
  for (const i of [-0.55, 0.55, -6, 6]) {
    const outer = Math.abs(i) === 6
    const n = outer
      ? mounted(g, 'Outer eyeball vent', [-0.505, 0.668, 0.642 * Math.sign(i)], 0.194)
      : p
    const t = tools(n),
      x = outer ? 0 : i * 0.099
    t.disk(f.leather, [x, 0, -0.022], 0.05, 0.05, 36)
    t.ring(f.shiny, [x, 0, 0.003], 0.044, 0.004, 40)
    t.disk(f.seal, [x, 0, 0.002], 0.043, 0.006, 40)
    for (let j = -3; j <= 3; j++) {
      const y = j * 0.0102,
        w = Math.sqrt(0.041 ** 2 - y * y)
      t.block(
        f.vinyl,
        [x, y, 0.012 - Math.abs(y) * 0.12],
        [w * 2, 0.0035, 0.012],
        0.001,
      ).rotation.x = 0.13
    }
    t.block(f.leather, [x, 0, 0.018], [0.011, 0.079, 0.006], 0.001)
    t.block(f.steel, [x, 0, 0.022], [0.022, 0.006, 0.005], 0.001)
  }
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.rug, [-0.866, 0.432, 0], [0.038, 0.529, 1.48], 0.014)
  block(f.leather, [-0.694, 0.575, 0], [0.32, 0.246, 1.462], 0.035)
  block(f.bolster, [-0.623, 0.539, 0], [0.196, 0.201, 1.47], 0.025)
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
    patch(g, 'Dash valance', f.bolster, 48, 3, (u, v) => surface(u, i).add(V(0, -0.156 * v, 0)))
    patch(g, 'Dash side', f.bolster, 24, 3, (u, v) => surface(i, u).add(V(0, -0.136 * v, 0)))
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
  trim.block(f.bolster, [0, 0, -0.011], [0.396, 0.131, 0.046], 0.012)
  trim.block(f.accent, [0, -0.062, 0.012], [0.379, 0.003, 0.006], 0.001)
  trim.block(f.seal, [0, -0.129, -0.011], [0.395, 0.113, 0.054], 0.012)
  trim.block(f.bolster, [0, -0.129, 0.014], [0.386, 0.103, 0.022], 0.009)
  trim.block(f.bolster, [0, -0.093, 0.056], [0.372, 0.035, 0.069], 0.016)
  printPanel(
    passenger,
    'Passenger script',
    [0.024, 0, 0.013],
    [0.184, 0.036],
    (c) => {
      c.font = 'bold italic 194px Georgia, serif'
      c.fillStyle = '#e6e6ec'
      c.textAlign = 'center'
      c.fillText('Diablo', 512, 178, 997)
    },
    1024,
    256,
  )
  const switches = mounted(g, 'Lighting controls', [-0.504, 0.574, 0.641], 0.19)
  const t = tools(switches)
  t.block(f.bolster, [0, 0, -0.02], [0.157, 0.106, 0.068], 0.008)
  t.block(f.seal, [0, 0, 0.015], [0.129, 0.065, 0.009], 0.003)
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.04
    t.block(f.vinyl, [x, 0, 0.023], [0.035, 0.056, 0.013], 0.002).rotation.x = 0.079
    t.block(f.led, [x, -0.012, 0.031], [0.019, 0.003, 0.003], 0.0008)
    printPanel(
      switches,
      'Lamp legend',
      [x, 0.011, 0.032],
      [0.026, 0.014],
      (c) => {
        c.strokeStyle = '#eee7df'
        c.lineWidth = 8
        c.stroke(new Path2D('M70 15 Q167 56 70 99 Q51 57 70 15 Z'))
        for (let j = 0; j < 3; j++) c.stroke(new Path2D('M47 ' + (j * 23 + 24) + ' l-36 ' + i * 9))
      },
      148,
      112,
    )
  }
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
  face(panel, 'Transmission tunnel', f.bolster, outline, 0.138, -0.14, 0.008)
  face(
    panel,
    'Centre console trim',
    f.vinyl,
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
  a.block(f.shiny, [0, 0.121, 0.009], [0.244, 0.082, 0.022], 0.007)
  printPanel(
    panel,
    'Console script',
    [0, 0.12, 0.0205],
    [0.17, 0.035],
    (c) => {
      c.font = 'bold italic 194px Georgia,serif'
      c.textAlign = 'center'
      c.fillStyle = '#e8e7df'
      c.fillText('Lamborghini', 512, 174, 996)
    },
    1024,
    256,
  )
  // Single-DIN cassette deck, mechanical keys and amber backlit display.
  a.block(f.steel, [0, 0.035, 0.011], [0.209, 0.072, 0.016], 0.003)
  a.block(f.leather, [0, 0.035, 0.019], [0.203, 0.066, 0.013], 0.003)
  a.block(f.seal, [0, 0.052, 0.025], [0.116, 0.012, 0.005], 0.002)
  a.block(f.steel, [0, 0.054, 0.028], [0.108, 0.003, 0.002], 0.0005)
  for (const side of [-1, 1]) {
    a.ring(f.steel, [side * 0.08, 0.04, 0.029], 0.0145, 0.0015, 24)
    a.disk(f.shiny, [side * 0.08, 0.04, 0.033], 0.0135, 0.015)
    a.block(f.led, [side * 0.08, 0.049, 0.041], [0.0013, 0.005, 0.001])
  }
  printPanel(
    panel,
    'Radio tuner',
    [0, 0.033, 0.027],
    [0.111, 0.017],
    (c) => {
      c.fillStyle = '#3e2111'
      c.fillRect(0, 0, 640, 98)
      print(c, 'FM 1     101.9    MHz', 320, 52, 61, '#ffb451', 'bold', 591)
    },
    640,
    98,
  )
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.023
    a.block(f.alloy, [x, 0.0125, 0.03], [0.02, 0.01, 0.01], 0.001)
    a.block(f.led, [x, 0.012, 0.0355], [0.009, 0.0015, 0.001])
  }
  a.block(f.seal, [0, -0.043, 0.008], [0.206, 0.064, 0.016], 0.004)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.027
    a.block(
      i === 0 ? f.red : f.vinyl,
      [x, -0.042, 0.023],
      [0.024, 0.044, 0.017],
      0.003,
    ).rotation.x = -0.12
    a.block(f.led, [x, -0.03, 0.031], [0.012, 0.002, 0.001])
  }
  printPanel(
    panel,
    'Hazard triangle',
    [0, -0.048, 0.034],
    [0.018, 0.015],
    (ctx) => {
      ctx.lineWidth = 13
      ctx.strokeStyle = '#fff'
      ctx.stroke(new Path2D('M90 18L161 129H19Z'))
    },
    180,
    150,
  )
  a.block(f.leather, [0, -0.118, 0.014], [0.184, 0.071, 0.016], 0.004)
  printPanel(
    panel,
    'Climate control',
    [0, -0.117, 0.023],
    [0.063, 0.035],
    (ctx) => {
      ctx.fillStyle = '#141c10'
      ctx.fillRect(0, 0, 448, 252)
      print(ctx, '21.0°', 224, 95, 139, '#c4df85', 'bold', 374)
      print(ctx, 'A U T O', 224, 201, 56, '#cce498', 'bold', 300)
    },
    448,
    252,
  )
  for (const side of [-1, 1]) {
    for (const i of [0, 1]) {
      const x = side * (0.047 + 0.026 * i)
      for (const j of [-1, 1]) {
        const y = -0.118 + j * 0.014
        a.block(f.alloy, [x, y, 0.025], [0.023, 0.021, 0.012], 0.002)
        a.block(!i && side === -1 && j === 1 ? f.red : f.led, [x, y, 0.032], [0.011, 0.002, 0.001])
        if (j === 1)
          a.block(!i && side === -1 ? f.red : f.led, [x, y, 0.032], [0.002, 0.011, 0.001])
      }
    }
  }

  block(f.bolster, [0.006, 0.264, 0], [1.229, 0.216, 0.207], 0.017)
  block(f.vinyl, [0.108, 0.335, 0], [0.634, 0.082, 0.214], 0.021)
  const ramp = mounted(g, 'Console ramp', [-0.222, 0.373, 0], 1.306)
  const r = tools(ramp)
  r.block(f.bolster, [0, 0, -0.047], [0.211, 0.221, 0.092], 0.009)
  r.block(f.vinyl, [0, 0, 0], [0.196, 0.215, 0.012], 0.004)
  r.block(f.seal, [0, 0, 0.008], [0.159, 0.136, 0.009], 0.004)
  for (let i = -4; i <= 4; i++)
    r.block(f.alloy, [0, i * 0.013, 0.016], [0.146, 0.009, 0.005], 0.001)
  const bridge = mounted(g, 'Five-speed dogleg gearbox', [0.022, 0.379, 0], PI / 2)
  const b = tools(bridge)
  b.block(f.bolster, [0, 0, -0.009], [0.207, 0.307, 0.031], 0.009)
  b.block(f.vinyl, [0, 0, 0.007], [0.194, 0.297, 0.011], 0.005)
  b.block(f.seal, [0, 0.041, 0.014], [0.155, 0.183, 0.014], 0.009)
  // The six legs of the dogleg gate are true cut-outs between the fingers.
  const y0 = 0.04
  for (const side of [-1, 1]) {
    b.block(f.satin, [0, y0 + side * 0.074, 0.023], [0.148, 0.023, 0.009], 0.002)
    b.block(f.satin, [side * 0.062, y0, 0.023], [0.024, 0.132, 0.009], 0.002)
    for (const direction of [-1, 1]) {
      b.block(f.satin, [0.019 * side, y0 + direction * 0.037, 0.023], [0.018, 0.055, 0.009], 0.002)
      b.disk(f.steel, [side * 0.062, y0 + direction * 0.073, 0.028], 0.004, 0.003, 10)
      b.block(
        f.seal,
        [side * 0.062, y0 + direction * 0.073, 0.0296],
        [0.006, 0.0008, 0.001],
        0,
        0.48,
      )
    }
  }
  b.disk(f.chrome, [0, y0, 0.099], 0.0085, 0.168, 32)
  b.disk(f.leather, [0, y0, 0.163], 0.026, 0.078, 32)
  b.disk(f.steel, [0, y0, 0.167], 0.0145, 0.024, 24)
  const knob = add(
    bridge,
    'Shift knob',
    new T.SphereGeometry(0.031, 36, 24),
    f.leather,
    0,
    y0,
    0.197,
  )
  knob.scale.z = 1.06
  b.disk(f.shiny, [0, y0, 0.23], 0.017, 0.005, 32)
  printPanel(
    bridge,
    'Dogleg pattern',
    [0, y0, 0.2326],
    [0.0225, 0.0225],
    (c) => {
      c.lineWidth = 7
      c.strokeStyle = '#eeeae4'
      c.stroke(new Path2D('M39 78V178M128 78V178M217 78V178M39 128H217'))
      for (let i = 0; i < 3; i++) {
        print(c, ['R', '2', '4'][i], 39 + i * 89, 42, 56, '#f5f4f1', 'bold')
        print(c, String(i * 2 + 1), 39 + i * 89, 216, 56, '#f5f4f1', 'bold')
      }
    },
    256,
    256,
  )
  for (const sign of [-1, 1]) {
    b.block(f.seal, [sign * 0.065, -0.099, 0.016], [0.032, 0.052, 0.015], 0.004)
    b.block(f.vinyl, [sign * 0.065, -0.099, 0.025], [0.024, 0.043, 0.013], 0.002).rotation.x = 0.13
    b.block(f.led, [sign * 0.065, -0.084, 0.034], [0.015, 0.002, 0.002])
  }
  b.block(f.satin, [0, -0.099, 0.015], [0.079, 0.035, 0.006], 0.003)
  printPanel(
    bridge,
    'Console plate',
    [0, -0.099, 0.0183],
    [0.068, 0.024],
    (ctx) => {
      print(ctx, 'Diablo', 256, 99, 153, '#111214', 'bold italic', 479)
    },
    512,
    186,
  )
  block(f.bolster, [0.392, 0.375, 0], [0.426, 0.11, 0.203], 0.027)
  block(f.bolster, [0.399, 0.427, 0], [0.416, 0.04, 0.192], 0.018)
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
    patch(g, 'Bucket shell', f.vinyl, 41, 62, (u, v) => shell(2 * u - 1, v, j))
    patch(g, 'Shell return', f.vinyl, 11, 49, (u, v) => shell(2 * j - 1, v, u))
    patch(g, 'Shell lip', f.vinyl, 33, 8, (u, v) => shell(2 * u - 1, j, v))
  }
  const pad = (t: number, v: number) => {
    const y = mix(0.286, 0.752, v)
    const p = t * spline(back, y, 3)
    const u = p / spline(back, y, 4)
    return shell(u, (y - 0.225) / 0.761, 0).add(
      V(-0.011 - 0.016 * Math.sin(PI * v) - 0.004 * Math.sin(PI * v * 7) ** 2, 0, 0),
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
    patch(g, 'Leather shoulder', f.bolster, 20, 14, (u, v) => {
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
  block(f.bolster, [0.42, 0.92, z], [0.067, 0.144, 0.225], 0.029, -0.183)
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
  // Horizontal pleats wrap around the bolsters of the early leather seats.
  function pleats(surface: (t: number, v: number) => T.Vector3) {
    for (let row = 1; row < 7; row++)
      sweep(g, 'Pleat', f.chevron, 0.0014, (u) => surface(1.96 * u - 0.98, row / 7), 27)
  }
  pleats(pad)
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
    patch(g, 'Seat pan', f.vinyl, 28, 20, (u, v) => base(2 * u - 1, v, j))
    patch(g, 'Seat pan edge', f.vinyl, 27, 6, (u, v) => base(2 * u - 1, j, v))
    patch(g, 'Seat pan outer edge', f.vinyl, 17, 6, (u, v) => base(j * 2 - 1, u, v))
  }
  const cushion = (u: number, v: number) =>
    base(0.568 * u, v, 0).add(V(0, 0.009 + 0.004 * Math.sin(PI * v * 7) ** 2, 0))
  patch(g, 'Seat insert', f.inlay, 37, 30, (u, v) => cushion(2 * u - 1, v))
  pleats(cushion)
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
  setDisplay(900)
  const { column, wheel } = steering(trim)
  body.add(column)
  const steer = (amount: number) => {
    wheel.rotation.z = amount * 3.851
  }
  function setStyle(style: 'plain' | 'jota' | 'corsa', paint: number) {
    const { color } = trim.accent
    color.setHex(style === 'jota' ? 0x7a4bad : style === 'corsa' ? 0xf06518 : paint)
    if (Math.max(color.r, color.g, color.b) < 0.08) color.setHex(0x5f5048)
    const isRace = style === 'corsa',
      isJota = style === 'jota'
    trim.bolster.color.setHex(isRace ? 0x28292d : isJota ? 0xb1b1be : 0xc48d5d)
    trim.inlay.color.setHex(isRace ? 0x393a42 : isJota ? 0xcfcfdc : 0xd5a573)
    trim.rug.color.setHex(isRace ? 0x222329 : isJota ? 0x535360 : 0x805136)
    trim.panel.color.setHex(isRace ? 0x242528 : isJota ? 0x414155 : 0x40302c)
    trim.chevron.color.copy(trim.inlay.color).multiplyScalar(0.45)
  }
  return { steer, setDisplay, setStyle }
}
