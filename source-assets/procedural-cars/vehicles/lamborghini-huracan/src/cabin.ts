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
  const accent = finish('Contrast stitching', 0x9af12d, 0.14, 0.4)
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
  return { ...f, leather, suede, rug, panel, red, accent, satin, steel, shiny, carbon, led }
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
// Display stays fixed inside the instrument hood, separate from the steering column.
const tachAngle = (rpm: number) => PI * (0.76 + 1.48 * Math.max(0, Math.min(rpm / 9000, 1)))
function paintTft(c: Context) {
  c.fillStyle = '#060810'
  c.fillRect(0, 0, 1024, 424)
  const fog = c.createRadialGradient(512, 211, 96, 512, 211, 520)
  fog.addColorStop(0, '#324250')
  fog.addColorStop(0.56, '#17202d')
  fog.addColorStop(1, '#000005')
  c.fillStyle = fog
  c.fillRect(0, 0, 1024, 424)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(512, 0)
    c.scale(side, 1)
    c.lineWidth = 3
    c.strokeStyle = '#96aabe'
    c.stroke(new Path2D('M70 45H387L431 116H510M63 357H428L463 296H510'))
    c.fillStyle = '#070911'
    c.fill(new Path2D('M189 67 H369 L393 103 H195Z'))
    for (let j = 0; j < 11; j++) {
      c.fillStyle = j > (side < 0 ? 5 : 8) ? '#364350' : j === 0 ? '#ff3847' : '#faffff'
      c.fillRect(225 + j * 13, 76, 10, 18)
    }
    c.restore()
  }
  print(c, '°C', 137, 86, 25)
  print(c, 'F', 885, 86, 25)
  print(c, '0', 204, 189, 103)
  print(c, 'km/h', 202, 257, 30, '#c4d5ea')
  print(c, 'P', 123, 308, 34, '#ff4040')
  c.strokeStyle = '#ff4040'
  c.lineWidth = 4
  c.beginPath()
  c.arc(123, 308, 24, 0, 2 * PI)
  c.stroke()
  print(c, '20.5 °C', 211, 310, 24)
  print(c, 'OIL', 785, 155, 24, '#bbc7d8')
  print(c, '92°C', 872, 154, 32)
  print(c, 'V10', 830, 299, 27, '#a6b8ce')
  c.fillStyle = '#ebf4ff'
  c.fill(new Path2D('M743 209 H910 L893 249 H726Z'))
  print(c, 'STRADA', 821, 230, 32, '#151924')
  c.save()
  c.translate(512, 207)
  const bezel = c.createLinearGradient(0, -193, 0, 193)
  for (const [k, v] of [
    [0, '#ffffff'],
    [0.1, '#454956'],
    [0.43, '#ccd7e2'],
    [0.53, '#070a0e'],
    [0.91, '#465362'],
    [1, '#c1ccdc'],
  ] as const)
    bezel.addColorStop(k, v)
  const circle = (r: number, v: string | CanvasGradient) => {
    c.beginPath()
    c.arc(0, 0, r, 0, PI * 2)
    c.fillStyle = v
    c.fill()
  }
  circle(202, '#07090e')
  circle(198, bezel)
  circle(191, '#131923')
  circle(177, '#2f3945')
  circle(132, '#141922')
  circle(113, '#06070b')
  c.lineWidth = 30
  c.strokeStyle = '#d90d29'
  c.beginPath()
  c.arc(0, 0, 162, tachAngle(8000), tachAngle(9000))
  c.stroke()
  for (let i = 0; i <= 90; i++) {
    c.save()
    c.rotate(tachAngle(i * 100))
    c.fillStyle = '#f4faff'
    c.fillRect(
      i % 10 ? (i % 5 ? 160 : 151) : 141,
      i % 10 ? -1.7 : -3,
      i % 10 ? (i % 5 ? 12 : 21) : 31,
      i % 10 ? 3.4 : 6,
    )
    c.restore()
    if (i % 10 === 0)
      print(
        c,
        String(i / 10),
        124 * Math.cos(tachAngle(i * 100)),
        124 * Math.sin(tachAngle(i * 100)),
        32,
      )
  }
  print(c, 'N', 0, -15, 108, '#fff6d2')
  print(c, '1/min x 1000', 0, 51, 19, '#ecf7ff')
  c.restore()
}

function cluster(body: T.Group, f: Trim) {
  const pod = mounted(body, 'Instrument binnacle', [-0.506, 0.719, 0.366], 0.247)
  const outline: XY[] = [
    [-0.181, -0.026],
    [-0.159, -0.081],
    [0.159, -0.081],
    [0.181, -0.026],
    [0.15, 0.074],
    [0.071, 0.086],
    [-0.071, 0.086],
    [-0.15, 0.074],
  ]
  face(pod, 'Cluster shell', f.leather, outline, 0.144, -0.151, 0.005)
  const edge = (i: number, t: number) => {
    const [x, y] = outline[i % outline.length]
    return V(x, y, mix(-0.075, 0.027 + 0.028 * smooth(0, 0.076, y), t))
  }
  for (let i = 0; i < outline.length; i++) {
    const wall = (u: number, v: number) => edge(i, v).lerp(edge(i + 1, v), u)
    patch(pod, 'Instrument hood', f.panel, 5, 3, wall)
    sweep(pod, 'Contrast welt', f.accent, 0.0012, (u) => wall(u, 0.84), 4)
    sweep(pod, 'Hood lip', f.leather, 0.004, (u) => wall(u, 1), 4)
    sweep(pod, 'Bezel', f.steel, 0.002, (u) => wall(u, 0.1).setZ(0.002), 4)
  }
  const tft = printPanel(
    pod,
    'Huracán • digital instrument cluster',
    [0, 0, 0.001],
    [0.304, 0.126],
    paintTft,
    1024,
    424,
  )
  const map = (tft.material as T.MeshBasicMaterial).map!
  const display = map.image.getContext('2d') as Context
  const blank = document.createElement('canvas')
  blank.width = 1024
  blank.height = 424
  blank.getContext('2d')!.drawImage(map.image, 0, 0)
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  let last = -1
  return (rpm: number) => {
    const n = Math.round(rpm / 10) * 10
    if (n === last) return
    last = n
    display.drawImage(blank, 0, 0)
    display.save()
    display.translate(512, 207)
    const a = tachAngle(n)
    display.strokeStyle = n > 7800 ? '#ff2836' : '#ffe531'
    display.lineWidth = 9
    display.beginPath()
    display.arc(0, 0, 183, tachAngle(0), a)
    display.stroke()
    print(display, n + ' RPM', 0, 117, 26, n > 7800 ? '#ff3236' : '#ffec53')
    display.rotate(a)
    display.shadowBlur = 7
    display.shadowColor = '#ff1920'
    display.fillStyle = '#ff1622'
    display.fill(new Path2D('M76 -8L186 -2V2L76 8Z'))
    display.fillStyle = '#fff5d4'
    display.fillRect(83, -1.8, 97, 3.6)
    display.restore()
    map.needsUpdate = true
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
      [0.131, 0.053],
      [0.108, 0.108],
      [0.096, 0.112],
      [0.101, 0.033],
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
    c.block(f.led, [0.111 * s, 0.067, -0.038], [0.012, 0.002, 0.0012])
    if (s === 1) c.block(f.led, [0.111 * s, 0.067, -0.038], [0.002, 0.012, 0.0012])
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
      mix(s, -0.855, smooth(-0.74, -0.914, s)) * r,
      -0.005 + (0.019 + offset) * Math.sin(t),
    )
  }
  const spokes = f.carbon.clone()
  spokes.name = 'Carbon paddle trim'
  spokes.color.setHex(0x8a898e)
  spokes.map = f.carbon.map!.clone()
  spokes.map.repeat.set(1.47, 0.741)
  spokes.map.needsUpdate = true
  const bands = [0, 0.125, 0.244, 0.256, 0.375, 0.61, 0.89, 1]
  for (let i = 0; i < bands.length - 1; i++) {
    const finish = i === 2 ? f.accent : [0, 4, 6].includes(i) ? f.suede : f.leather
    patch(
      wheel,
      'Flat-bottom wheel',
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
  a.block(f.leather, [0, -0.103, -0.014], [0.056, 0.098, 0.036], 0.009)
  const base: XY[] = [
    [-0.034, -0.054],
    [-0.022, -0.151],
    [0.022, -0.151],
    [0.034, -0.054],
  ]
  face(wheel, 'Lower spoke', spokes, base, 0.008, 0.001, 0.002)
  const outline: XY[] = [
    [-0.036, 0.07],
    [0.036, 0.07],
    [0.075, 0.048],
    [0.081, 0.012],
    [0.061, -0.059],
    [0.027, -0.091],
    [0, -0.102],
    [-0.027, -0.091],
    [-0.061, -0.059],
    [-0.081, 0.012],
    [-0.075, 0.048],
  ]
  face(
    wheel,
    'Airbag',
    f.leather,
    outline.map(([x, y]) => [x, y * 0.711]),
    0.042,
    -0.021,
    0.009,
  )
  const pad = grain('Airbag cover', 0x37363b, 0.502, 83)
  face(
    wheel,
    'Horn pad',
    pad,
    outline.map(([x, y]) => [x * 0.855, y * 0.635]),
    0.01,
    0.025,
    0.006,
  )
  printPanel(wheel, 'Bull emblem', [0, 0.001, 0.042], [0.044, 0.049], shield, 256, 256)
  printPanel(wheel, 'Airbag marking', [0, -0.045, 0.042], [0.029, 0.01], (ctx) =>
    print(ctx, 'AIRBAG', 256, 128, 154, '#99989b', 'bold'),
  )
  for (const s of [-1, 1]) {
    const x = 0.112 * s
    a.block(f.steel, [x, 0, 0.002], [0.055, 0.064, 0.017], 0.006)
    a.block(f.shiny, [x, 0, 0.009], [0.05, 0.058, 0.012], 0.004)
    for (let j = -1; j < 2; j++) {
      a.block(f.leather, [x, 0.018 * j, 0.015], [0.046, 0.016, 0.006], 0.002)
      const mark = s < 0 ? ['▲      ▼', 'OK   ESC', '◁   ▷'] : ['+      −', 'VIEW', 'TEL   VOL']
      printPanel(
        wheel,
        'Multifunction switch',
        [x, 0.018 * j, 0.0186],
        [0.034, 0.012],
        (c) => print(c, mark[1 - j], 128, 60, 82, 'white', 'bold', 234),
        256,
        128,
      )
    }
  }
  const panel: XY[] = [
    [-0.029, -0.077],
    [0.029, -0.077],
    [0.021, -0.14],
    [-0.021, -0.14],
  ]
  face(wheel, 'ANIMA surround', f.steel, panel, 0.01, 0.01)
  face(
    wheel,
    'Mode selector',
    f.shiny,
    panel.map(([x, y]) => [x * 0.91, (y + 0.108) * 0.91 - 0.108]),
    0.006,
    0.018,
  )
  printPanel(
    wheel,
    'ANIMA levels',
    [0.005, -0.107, 0.028],
    [0.029, 0.04],
    (c) => {
      for (const [j, t] of ['STRADA', 'SPORT', 'CORSA'].entries())
        print(c, t, 128, 60 + 126 * j, 63, j ? '#eeeeee' : '#ff4032', 'bold', 240)
    },
    256,
    384,
  )
  a.block(f.red, [-0.015, -0.105, 0.027], [0.008, 0.037, 0.009], 0.002)
  a.block(f.red, [-0.015, -0.094, 0.032], [0.013, 0.011, 0.008], 0.002)
  column.position.set(-0.242, 0.684, 0.366)
  column.rotation.set(0, PI / 2, 0.245, 'ZXY')
  column.add(wheel)
  wheel.userData.dynamic = true
  return { wheel, column }
}

function vents(g: T.Group, f: Trim) {
  for (const side of [-1, 1]) {
    for (const main of [false, true]) {
      const p = mounted(
        g,
        'Hexagonal vent',
        [main ? -0.509 : -0.535, main ? 0.727 : 0.683, (main ? 0.074 : 0.635) * side],
        0.238,
      )
      const { block } = tools(p)
      const shape: XY[] = [
        [-0.064, 0.005],
        [-0.05, 0.043],
        [0.054, 0.043],
        [0.07, 0.014],
        [0.052, -0.039],
        [-0.046, -0.039],
      ]
      for (const [sc, z, m] of [
        [1, -0.052, f.leather],
        [0.912, 0.006, f.steel],
        [0.828, 0.009, f.seal],
      ] as const)
        face(
          p,
          'Jet vent',
          m,
          shape.map(([x, y]) => [x * sc * side, y * sc]),
          z < 0 ? 0.058 : 0.004,
          z,
        )
      for (let i = -2; i <= 2; i++)
        block(
          f.dark,
          [0, 0.012 * i + 0.002, 0.017],
          [0.098 - 0.008 * Math.abs(i), 0.003, 0.012],
          0.001,
        ).rotation.x = -0.2
      block(f.satin, [0, 0.003, 0.023], [0.027, 0.004, 0.011], 0.001)
      block(f.steel, [0, -0.051, 0.011], [0.055, 0.011, 0.017], 0.003)
      for (let j = -3; j <= 3; j++) block(f.seal, [0.006 * j, -0.051, 0.018], [0.002, 0.009, 0.008])
    }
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
  vents(g, f)
  return cluster(g, f)
}
function centerStack(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const tilt = 1.014
  const panel = mounted(g, 'Center stack', [-0.285, 0.512, 0], tilt)
  const a = tools(panel)
  const coords: XY[] = [
    [-0.138, 0.241],
    [0.138, 0.241],
    [0.132, 0.123],
    [0.09, -0.261],
    [-0.09, -0.261],
    [-0.132, 0.123],
  ]
  face(panel, 'Transmission tunnel', f.dark, coords, 0.152, -0.16, 0.009)
  face(panel, 'Carbon console', f.carbon, coords, 0.031, -0.031, 0.005)
  face(
    panel,
    'Switchgear surround',
    f.steel,
    coords.map(([x, y]) => [x * 0.835, y * 0.955]),
    0.013,
    -0.006,
    0.002,
  )
  face(
    panel,
    'Black lacquer',
    f.shiny,
    coords.map(([x, y]) => [x * 0.812, y * 0.933]),
    0.011,
    -0.002,
    0.0015,
  )
  for (let j = 0; j < 2; j++) {
    const side = j === 0 ? -1 : 1
    a.line(
      f.steel,
      0.0025,
      [
        [side * 0.126, 0.227, 0.006],
        [side * 0.117, 0.121, 0.006],
        [side * 0.081, -0.257, 0.006],
      ],
      16,
    )
  }
  printPanel(
    panel,
    'Auxiliary gauges',
    [0, 0.201, 0.0115],
    [0.188, 0.045],
    (c) => {
      c.fillStyle = '#070810'
      c.fillRect(0, 0, 1024, 256)
      for (const [i, t] of ['OIL °C', 'BATT V', 'OIL bar'].entries()) {
        c.save()
        c.translate(185 + 327 * i, 131)
        c.beginPath()
        c.arc(0, 0, 108, 0.77 * PI, 2.23 * PI)
        c.lineWidth = 10
        c.strokeStyle = '#93a2ae'
        c.stroke()
        for (let j = 0; j < 19; j++) {
          c.save()
          c.rotate((0.77 + (1.46 * j) / 18) * PI)
          c.fillStyle = j > 15 ? '#ff2233' : '#dfeaff'
          c.fillRect(81, -3.8, 20, 7)
          c.restore()
        }
        c.rotate((0.77 + [0.5, 0.71, 0.29][i] * 1.46) * PI)
        c.fillStyle = '#ff2a16'
        c.fillRect(63, -6, 51, 12)
        c.restore()
        print(c, ['92', '14.1', '2.7'][i], 185 + 327 * i, 124, 66, '#fff', 'italic bold')
        print(c, t, 185 + 327 * i, 218, 35, '#c4d6e1', 'bold')
      }
    },
    1024,
    256,
  )
  for (let i = -3; i <= 3; i++) {
    const x = 0.029 * i
    a.block(f.seal, [x, 0.137, 0.019], [0.024, 0.059, 0.021], 0.003)
    a.block(f.steel, [x, 0.128, 0.029], [0.024, 0.031, 0.006], 0.001)
    const toggle = a.block(f.satin, [x, 0.151, 0.035], [0.021, 0.029, 0.011], 0.002)
    toggle.rotation.x = -0.374
    a.block(f.dark, [x, 0.141, 0.044], [0.015, 0.002, 0.001])
    printPanel(
      panel,
      'Switch symbol',
      [x, 0.15, 0.042],
      [0.018, 0.015],
      (c) => {
        print(
          c,
          ['L', 'P', 'LIFT', '△', 'ESC', 'A', 'R'][i + 3],
          64,
          64,
          82,
          i === 0 ? '#d90d16' : '#0b1018',
          'bold',
          124,
        )
      },
      128,
      128,
    ).rotation.x = -0.374
    a.block(i ? f.led : f.red, [x, 0.127, 0.033], [0.008, 0.002, 0.002])
  }
  a.block(f.dark, [0, 0.069, 0.018], [0.189, 0.055, 0.019], 0.006)
  a.disk(f.satin, [0, 0.067, 0.03], 0.027, 0.021, 36)
  a.disk(f.shiny, [0, 0.067, 0.041], 0.023, 0.012, 36)
  a.ring(f.chrome, [0, 0.067, 0.047], 0.021, 0.0015, 36)
  printPanel(panel, 'Climate mode', [0, 0.067, 0.048], [0.038, 0.021], (c) => {
    print(c, 'AUTO', 256, 128, 125, '#f9eedd', 'bold')
  })
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const y = 0.055 + 0.022 * i
      a.block(f.leather, [s * 0.059, y, 0.033], [0.052, 0.02, 0.008], 0.002)
      printPanel(
        panel,
        'Climate switch ' + s + ' ' + i,
        [s * 0.059, y, 0.038],
        [0.037, 0.012],
        (c) => {
          print(
            c,
            s > 0 ? (i ? 'MAX' : 'REAR') : i ? 'A/C' : 'OFF',
            256,
            128,
            154,
            '#c6cbce',
            'bold',
          )
        },
      )
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.067 + 0.0047 * (i - 3.5)
      a.block(f.steel, [s * 0.089, y, 0.03], [0.008, 0.0012, 0.007])
    }
  }
  a.block(f.seal, [0, 0.004, 0.022], [0.139, 0.035, 0.016], 0.005)
  for (const [i, mode] of ['NAV', 'MEDIA', 'RADIO'].entries()) {
    printPanel(panel, 'Mode ' + mode, [0.043 * (i - 1), 0.003, 0.031], [0.037, 0.019], (c) => {
      print(c, mode, 256, 128, 105, i === 2 ? '#ffba26' : '#c6cbcf', 'bold')
    })
  }
  for (const s of [-1, 1]) {
    const x = s * 0.058
    a.block(f.leather, [x, -0.065, 0.023], [0.037, 0.075, 0.028], 0.008)
    printPanel(panel, 'Audio switch ' + s, [x, -0.058, 0.038], [0.029, 0.012], (c) => {
      print(c, s < 0 ? 'VOL' : 'TUNE', 256, 128, 116, '#ced0d3', 'bold')
    })
  }
  a.block(f.steel, [0, -0.068, 0.022], [0.047, 0.072, 0.027], 0.004)
  a.block(f.seal, [0, -0.071, 0.036], [0.036, 0.045, 0.008], 0.003)
  a.block(f.red, [0, -0.058, 0.041], [0.028, 0.003, 0.001])
  a.block(f.dark, [0, -0.169, 0.016], [0.084, 0.092, 0.022], 0.011)
  a.disk(f.satin, [0, -0.163, 0.031], 0.028, 0.014, 42)
  a.disk(f.red, [0, -0.163, 0.037], 0.024, 0.008, 42)
  printPanel(panel, 'Start button', [0, -0.163, 0.042], [0.037, 0.027], (c) => {
    print(c, 'START', 256, 75, 92, 'white', 'bold')
    print(c, 'STOP', 256, 174, 82, 'white', 'bold')
  })
  // Hinged safety lid held up to reveal the ignition switch.
  a.block(f.steel, [0, -0.128, 0.039], [0.066, 0.012, 0.02], 0.004)
  const flip = mounted(panel, 'Ignition safety cover', [0, -0.127, 0.041], 0)
  flip.rotation.set(-1.748, 0, 0)
  const lid = tools(flip)
  lid.block(f.red, [0, -0.022, 0], [0.055, 0.049, 0.006], 0.004)
  lid.block(f.seal, [0, -0.023, -0.0035], [0.031, 0.009, 0.003], 0.002)
  for (const s of [-1, 1])
    lid.block(f.red, [s * 0.025, -0.029, 0.002], [0.007, 0.057, 0.015], 0.003)
  block(f.dark, [0.006, 0.267, 0], [1.229, 0.216, 0.207], 0.017)
  block(f.carbon, [0.168, 0.343, 0], [0.53, 0.089, 0.214], 0.021)
  const bridge = mounted(g, 'Console bridge', [0.06, 0.389, 0], PI / 2)
  const b = tools(bridge)
  b.block(f.steel, [0, 0, 0], [0.199, 0.258, 0.021], 0.01)
  b.block(f.shiny, [0, 0, 0.011], [0.185, 0.249, 0.01], 0.005)
  b.disk(f.satin, [0, -0.05, 0.026], 0.036, 0.027, 36)
  b.disk(f.leather, [0, -0.05, 0.034], 0.033, 0.018, 36)
  b.ring(f.satin, [0, -0.05, 0.042], 0.031, 0.0016, 36)
  printPanel(bridge, 'Multimedia knob', [0, -0.05, 0.044], [0.044, 0.025], (c) =>
    print(c, 'MENU', 256, 128, 136, '#fff', 'bold'),
  )
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const y = -0.013 - 0.037 * j
      b.block(f.leather, [0.064 * s, y, 0.02], [0.039, 0.032, 0.011], 0.003)
      printPanel(
        bridge,
        'Command key',
        [0.064 * s, y, 0.026],
        [0.027, 0.016],
        (c) =>
          print(
            c,
            (s < 0 ? ['CAR', 'NAV', 'TEL'] : ['MEDIA', 'RADIO', 'BACK'])[j],
            128,
            64,
            74,
            '#fff',
            'bold',
            239,
          ),
        256,
        128,
      )
    }
    b.block(f.steel, [0.058 * s, 0.064, 0.022], [0.051, 0.073, 0.014], 0.005)
    b.block(f.leather, [0.058 * s, 0.064, 0.029], [0.045, 0.067, 0.014], 0.005)
    printPanel(
      bridge,
      'Gear mode',
      [0.058 * s, 0.064, 0.037],
      [0.031, 0.022],
      (c) => print(c, s < 0 ? 'P' : 'M', 128, 64, 118, '#fff', 'bold'),
      256,
      128,
    )
  }
  b.block(f.steel, [0, 0.063, 0.021], [0.051, 0.081, 0.01], 0.005)
  b.block(f.seal, [0, 0.063, 0.027], [0.044, 0.075, 0.009], 0.004)
  b.block(f.satin, [0, 0.07, 0.055], [0.034, 0.014, 0.046], 0.004).rotation.x = -0.3
  b.block(f.dark, [0, 0.082, 0.077], [0.059, 0.032, 0.016], 0.005)
  printPanel(
    bridge,
    'Reverse',
    [0, 0.082, 0.086],
    [0.022, 0.021],
    (c) => print(c, 'R', 128, 64, 113, '#fff', 'bold'),
    256,
    128,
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
  patch(g, 'Back cushion', f.suede, 31, 33, (u, v) => pad(u * 2 - 1, v))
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
    for (let i = 0; i < 7; i++)
      sweep(
        g,
        'Chevron',
        f.leather,
        0.0015,
        (u) => pad(0.96 * s * u, 0.014 + 0.136 * i + 0.046 * u),
        10,
      )
  }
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
  patch(g, 'Seat insert', f.suede, 37, 30, (u, v) => cushion(2 * u - 1, v))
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
  const setGold = (gold: boolean, paint = 0x95ef25) => {
    const { color } = trim.accent
    color.setHex(gold ? 0xf4b94c : paint)
    if (Math.max(color.r, color.g, color.b) < 0.08) color.setHex(0xb3bac4)
  }
  return { steer, setDisplay, setGold }
}
