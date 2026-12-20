import * as T from 'three'
import { screenBase } from './shape'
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
  const accent = grain('Contrasting leather', 0xff7018, 0.53, 48)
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
function shield(c: Context) {
  c.save()
  const dye = c.createLinearGradient(0, 0, 240, 240)
  for (const [n, v] of [
    [0, '#ba7d24'],
    [0.2, '#ffdd7f'],
    [0.45, '#fcf2c8'],
    [0.67, '#c79941'],
    [1, '#ffdf91'],
  ] as const)
    dye.addColorStop(n, v)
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
const tachAngle = (rpm: number) => PI * (0.5 + Math.min(1, Math.max(0, rpm / 9000)) * 1.5)
function paintTft(c: Context) {
  const metal = c.createLinearGradient(0, 12, 0, 419)
  for (const [n, color] of [
    [0, '#292c31'],
    [0.17, '#fbfbfb'],
    [0.35, '#868d9a'],
    [0.53, '#f6fafc'],
    [0.7, '#aab2c0'],
    [0.96, '#414753'],
  ] as const)
    metal.addColorStop(n, color)
  const rim = new Path2D(
    'M515 5L764 23Q833 26 876 83L1005 257Q1014 268 1003 288L954 385Q946 401 924 401H754L659 365H365L274 401H100Q78 401 69 385L21 288Q10 268 19 257L148 83Q191 26 260 23Z',
  )
  c.fillStyle = '#101722'
  c.fill(rim)
  c.strokeStyle = metal
  c.lineWidth = 21
  c.stroke(rim)
  c.save()
  c.clip(rim)
  const surface = c.createLinearGradient(0, 0, 0, 400)
  surface.addColorStop(0, '#192536')
  surface.addColorStop(1, '#080a0d')
  c.fillStyle = surface
  c.fillRect(0, 0, 1024, 424)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(512, 182)
    c.scale(side, 1)
    c.fillStyle = '#090c12'
    c.fill(new Path2D('M271 -176H511V218H276L238 171V-97Z'))
    c.restore()
  }
  c.restore()
  c.fillStyle = '#ffba24'
  for (const h of [197, 223, 286, 326]) c.fillRect(97, h, 127, 2)
  c.fillRect(788, 213, 120, 2)
  print(c, 'FM 101.2', 161, 211, 18)
  print(c, '18:32', 160, 245, 32)
  print(c, '20.5°C', 160, 306, 18)
  print(c, '06.03.2012', 160, 273, 16)
  print(c, 'V12', 850, 191, 24, '#fff')
  c.fillStyle = '#d2dbe5'
  c.fill(new Path2D('M829 236L840 226H861L872 236L874 316L865 323H836L827 316Z'))
  c.fillStyle = '#2b3241'
  c.fill(new Path2D('M831 245L841 237H859L870 245L865 261H836Z M836 288H865L869 313H832Z'))
  for (const side of [-1, 1]) {
    c.save()
    c.translate(512, 189)
    c.scale(side, 1)
    for (const bottom of [false, true]) {
      c.save()
      c.scale(1, bottom ? 1 : -1)
      for (let i = 0; i < 13; i++) {
        c.save()
        c.rotate(0.05 + i * 0.034)
        c.fillStyle = i < 3 ? '#e52c22' : i < 7 ? '#fdb933' : '#ddeeff'
        c.fillRect(210, 0, 9, 6)
        c.restore()
      }
      c.rotate(bottom ? 0.218 : 0.27)
      c.fillStyle = '#ff3340'
      c.fillRect(188, -1.7, 43, 3.4)
      c.restore()
    }
    c.restore()
  }
  for (const [x, y, t] of [
    [298, 74, 'FUEL'],
    [298, 305, 'TEMP'],
    [725, 74, 'BAR'],
    [725, 305, 'OIL'],
  ] as const)
    print(c, t, x, y, 16)
  print(c, '(P)', 755, 354, 24, '#ff233d', 'bold')
  c.save()
  c.translate(512, 189)
  for (const [r, v] of [
    [190, metal],
    [181, '#15171d'],
    [171, '#677985'],
    [165, '#11141b'],
    [105, '#37475c'],
    [89, '#090a11'],
  ] as const) {
    c.beginPath()
    c.arc(0, 0, r, 0, 2 * PI)
    c.fillStyle = v
    c.fill()
  }
  c.lineWidth = 3
  c.strokeStyle = '#e7ecef'
  c.beginPath()
  c.arc(0, 0, 156, tachAngle(0), tachAngle(9000))
  c.stroke()
  for (let i = 0; i <= 90; i++) {
    c.save()
    c.rotate(tachAngle(i * 100))
    c.fillStyle = i > 77 ? '#ff1622' : '#ffffff'
    const len = i % 10 ? (i % 5 ? 6 : 11) : 19
    c.fillRect(156 - len, i % 10 ? -1 : -3, len, i % 10 ? 2 : 6)
    c.restore()
    if (i % 10 === 0)
      print(
        c,
        String(i / 10),
        125 * Math.cos(tachAngle(i * 100)),
        125 * Math.sin(tachAngle(i * 100)),
        36,
        i > 77 ? '#ff1622' : '#ffffff',
      )
  }
  print(c, 'Giri / min × 1000', 0, -42, 15)
  print(c, 'SPORT', 0, -64, 15, '#ffcd1f')
  c.fillStyle = '#11141b'
  c.fillRect(12, 3, 153, 60)
  c.fillStyle = '#f7fbff'
  c.fill(new Path2D('M55 8H155L148 35H45Z'))
  print(c, '0', 132, 22, 26, '#0a0c10')
  print(c, 'km/h', 124, 45, 14)
  c.fillStyle = '#385775'
  c.fill(new Path2D('M6 57H135L125 78H-2Z'))
  print(c, 'N', 29, 67, 27, '#ffdf39')
  print(c, '1 2 3 4 5 6 7', 81, 66, 16)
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
    'Aventador • digital instrument cluster',
    [0, -0.002, 0.001],
    [0.323, 0.134],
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

    display.translate(512, 189)
    const a = tachAngle(n)
    print(display, n + ' RPM', 53, 94, 17, n > 7800 ? '#ff3448' : '#ecfafc')
    display.rotate(a)
    display.fillStyle = '#e1ebf7'
    display.fill(new Path2D('M-37 -4L-18 -4L0 -10L148 -3L159 0L148 3L0 10L-18 4H-37Z'))
    display.fillStyle = '#fc0c30'
    display.fill(new Path2D('M-36 -2L2 -4L156 -1V1L2 4L-36 2Z'))
    display.beginPath()
    display.arc(0, 0, 12, 0, 2 * PI)
    display.fillStyle = '#d1dced'
    display.fill()
    display.beginPath()
    display.arc(0, 0, 8, 0, 2 * PI)
    display.fillStyle = '#345470'
    display.fill()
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
    const finish = [0, 4, 6].includes(i) ? f.suede : f.leather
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
  face(wheel, 'Lower spoke', f.satin, base, 0.008, 0.001, 0.002)
  const outline: XY[] = [
    [-0.036, 0.07],
    [0.036, 0.07],
    [0.075, 0.048],
    [0.079, 0.006],
    [0.061, -0.059],
    [0.027, -0.091],
    [0, -0.102],
    [-0.027, -0.091],
    [-0.061, -0.059],
    [-0.079, 0.006],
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

  const lip: XY[] = [
    [-0.035, -0.066],
    [-0.022, -0.124],
    [-0.038, -0.139],
    [-0.035, -0.151],
    [0.035, -0.151],
    [0.038, -0.139],
    [0.022, -0.124],
    [0.035, -0.066],
  ]
  face(wheel, 'Split spoke', f.satin, lip, 0.009, 0.013, 0.003)
  face(
    wheel,
    'Spoke shadow',
    f.steel,
    [
      [-0.022, -0.068],
      [0, -0.119],
      [0.022, -0.068],
    ],
    0.003,
    0.022,
    0.001,
  )
  for (const s of [-1, 1]) {
    const x = 0.116 * s
    const bezel: XY[] = [
      [0.084, -0.032],
      [0.134, -0.022],
      [0.142, 0.026],
      [0.114, 0.038],
      [0.084, 0.029],
    ]
    face(
      wheel,
      'Multifunction bezel',
      f.satin,
      bezel.map(([x, y]) => [x * s, y]),
      0.01,
      0,
      0.003,
    )
    face(
      wheel,
      'Steering switches',
      f.shiny,
      bezel.map(([x, y]) => [(x * 0.82 + 0.02) * s, y * 0.84]),
      0.007,
      0.01,
      0.001,
    )
    for (const t of [-1, 1]) {
      const y = 0.003 + 0.012 * t
      a.block(f.dark, [x, y, 0.018], [0.038, 0.021, 0.008], 0.003)
      printPanel(
        wheel,
        'Key legend',
        [x, y, 0.0225],
        [0.026, 0.012],
        (c) =>
          print(
            c,
            s < 0 ? (t > 0 ? '▲    ▼' : 'OK') : t > 0 ? '−   +' : 'MODE',
            128,
            64,
            76,
            'white',
            'bold',
            223,
          ),
        256,
        128,
      )
    }
    c.line(f.dark, 0.006, [
      [0.048 * s, -0.012, -0.111],
      [0.125 * s, -0.032, -0.109],
      [0.166 * s, -0.041, -0.09],
    ])
    c.block(f.dark, [0.162 * s, -0.04, -0.085], [0.068, 0.02, 0.024], 0.007, -0.21 * s)
    for (let i = 0; i < 3; i++)
      c.block(
        i === 0 ? f.steel : f.leather,
        [(0.177 + 0.005 * i) * s, -0.046, -0.085],
        [0.0025, 0.024, 0.023],
        0,
        -0.21 * s,
      )
  }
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
        [main ? -0.491 : -0.525, main ? 0.72 : 0.672, (main ? 0.07 : 0.663) * side],
        0.238,
      )
      const { block } = tools(p)
      const shape: XY[] = [
        [-0.066, 0.025],
        [-0.057, 0.036],
        [0.068, 0.036],
        [0.059, -0.013],
        [0.044, -0.032],
        [-0.063, -0.032],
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
          [0, 0.0097 * i + 0.002, 0.017],
          [0.098 - 0.005 * Math.abs(i), 0.003, 0.012],
          0.001,
        ).rotation.x = -0.2
      block(f.satin, [0, 0.003, 0.023], [0.027, 0.004, 0.011], 0.001)
      block(f.steel, [0, -0.043, 0.011], [0.055, 0.011, 0.017], 0.003)
      for (let j = -3; j <= 3; j++) block(f.seal, [0.006 * j, -0.043, 0.018], [0.002, 0.009, 0.008])
    }
  }
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.rug, [-0.866, 0.432, 0], [0.038, 0.529, 1.48], 0.014)
  block(f.leather, [-0.699, 0.575, 0], [0.34, 0.246, 1.514], 0.022)
  block(f.panel, [-0.623, 0.539, 0], [0.196, 0.201, 1.47], 0.025)
  const surface = (u: number, v: number) => {
    const a = 2 * u - 1
    return V(
      mix(-1.065 + 0.212 * a * a, -0.511 - 0.052 * Math.abs(a), v),
      0.712 - 0.027 * a * a + 0.018 * Math.min(v * 3, 1) + 0.006 * v,
      0.769 * a,
    )
  }
  // The demister shelf follows the deep windscreen without intruding into the luggage lid.
  const apron = (u: number, v: number) => {
    const a = 2 * u - 1
    return screenBase(a)
      .add(V(0.003, -0.016, 0))
      .lerp(surface(u, 0), v)
      .add(V(0, 0.012 * Math.sin(v * PI), 0))
  }
  patch(g, 'Demister shelf', f.panel, 48, 18, apron)
  for (const i of [0, 1]) {
    patch(g, 'Dash side return', f.leather, 22, 4, (u, v) => apron(i, u).add(V(0, -0.108 * v, 0)))
    sweep(
      g,
      'Air duct',
      f.seal,
      0.009,
      (t) => apron(0.5 + (2 * i - 1) * (0.067 + 0.303 * t), 0.36),
      29,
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
    block(f.dark, [-0.561, 0.531, s * 0.756], [0.112, 0.24, 0.023], 0.008)
  }
  const passenger = mounted(g, 'Passenger trim', [-0.502, 0.634, -0.361], 0.17)
  const trim = tools(passenger)
  const fascia: XY[] = [
    [-0.218, -0.062],
    [-0.194, 0.073],
    [0.178, 0.073],
    [0.225, -0.062],
  ]
  face(passenger, 'Leather glovebox', f.leather, fascia, 0.06, -0.051, 0.005)
  trim.block(f.panel, [0, -0.053, 0.014], [0.408, 0.002, 0.002], 0.0008)
  trim.block(f.accent, [0, -0.057, 0.014], [0.408, 0.0015, 0.002], 0.0006)
  trim.block(f.seal, [0, -0.129, -0.011], [0.395, 0.113, 0.054], 0.012)
  trim.block(f.leather, [0, -0.129, 0.014], [0.386, 0.103, 0.022], 0.009)
  trim.block(f.steel, [-0.118, -0.105, 0.027], [0.101, 0.01, 0.01], 0.004)
  printPanel(
    passenger,
    'Passenger script',
    [0.024, -0.012, 0.016],
    [0.151, 0.03],
    (c) => {
      c.font = 'bold italic 194px Georgia, serif'
      c.fillStyle = '#e6e6ec'
      c.textAlign = 'center'
      c.fillText('Lamborghini', 512, 178, 997)
    },
    1024,
    256,
  )
  const console = mounted(g, 'Headlamp dial', [-0.515, 0.564, 0.646], 0.19)
  const t = tools(console)
  t.block(f.carbon, [0, 0, -0.019], [0.16, 0.088, 0.068], 0.013)

  for (let i = -2; i <= 2; i++) {
    const x = i * 0.028
    t.block(f.steel, [x, 0.006, 0.019], [0.026, 0.04, 0.014], 0.002)
    t.block(f.satin, [x, 0.008, 0.031], [0.021, 0.022, 0.013], 0.002).rotation.x = 0.25
    t.block(f.leather, [x, 0.009, 0.038], [0.019, 0.019, 0.004], 0.001).rotation.x = 0.25
    printPanel(
      console,
      'Auxiliary key',
      [x, 0.009, 0.041],
      [0.016, 0.012],
      (c) => print(c, ['DRL', 'OFF', 'AUTO', 'ON', 'FOG'][i + 2], 64, 32, 47, 'white', 'bold', 116),
      128,
      64,
    ).rotation.x = 0.25
  }
  vents(g, f)
  return cluster(g, f)
}
function centerStack(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const panel = mounted(g, 'ISR transmission tunnel', [-0.265, 0.507, 0], 0.988)
  const a = tools(panel)
  const coords: XY[] = [
    [-0.153, 0.257],
    [0.153, 0.257],
    [0.146, 0.128],
    [0.119, -0.231],
    [0, -0.273],
    [-0.119, -0.231],
    [-0.146, 0.128],
  ]
  const scale = (shape: XY[], k: number): XY[] => shape.map(([x, y]) => [x * k, y * k])
  face(panel, 'Tunnel', f.leather, coords, 0.186, -0.188, 0.009)
  face(panel, 'Console sides', f.panel, coords, 0.032, -0.032, 0.004)
  face(panel, 'Machined console frame', f.satin, scale(coords, 0.919), 0.008, 0.001, 0.002)
  const bed: XY[] = [
    [-0.121, 0.23],
    [0.121, 0.23],
    [0.115, 0.08],
    [0.066, 0.014],
    [0.056, -0.218],
    [0, -0.237],
    [-0.056, -0.218],
    [-0.066, 0.014],
    [-0.115, 0.08],
  ]
  face(panel, 'Console inset', f.steel, bed, 0.013, 0.001)
  const screen = new T.Group()
  screen.name = 'Infotainment'
  screen.position.set(0, 0.189, 0.035)
  screen.rotation.x = -0.112
  panel.add(screen)
  const h = tools(screen)
  const border: XY[] = [
    [-0.133, 0.057],
    [-0.117, 0.077],
    [0.117, 0.077],
    [0.133, 0.057],
    [0.118, -0.067],
    [-0.118, -0.067],
  ]
  face(screen, 'Monitor shroud', f.satin, border, 0.098, -0.103, 0.003)
  for (const s of [-1, 1]) {
    h.disk(f.steel, [s * 0.117, 0.045, -0.002], 0.0036, 0.009, 6)
    h.disk(f.seal, [s * 0.117, 0.045, 0.002], 0.0024, 0.004, 6)
    h.block(f.steel, [s * 0.103, 0, -0.007], [0.01, 0.125, 0.016], 0.003, 0.036 * s)
  }
  h.block(f.seal, [0, 0.002, -0.001], [0.203, 0.125, 0.009], 0.004)
  const info = printPanel(
    screen,
    'Aventador • navigation display',
    [0, 0.002, 0.004],
    [0.192, 0.112],
    () => {},
    768,
    448,
  )
  const map = (info.material as T.MeshBasicMaterial).map!
  const ctx = map.image.getContext('2d') as Context
  let police: boolean | undefined
  function updateScreen(enabled: boolean) {
    if (enabled === police) return
    police = enabled
    ctx.save()
    const fill = ctx.createLinearGradient(0, 0, 0, 448)
    fill.addColorStop(0, '#1d1d20')
    fill.addColorStop(0.54, '#020409')
    fill.addColorStop(1, '#16171b')
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 768, 448)
    if (!enabled) {
      ctx.strokeStyle = '#ffcc69'
      ctx.shadowColor = '#f1911d'
      ctx.shadowBlur = 14
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(0, 200)
      ctx.lineTo(768, 200)
      ctx.stroke()
      ctx.shadowBlur = 0
      print(ctx, 'LP 700-4', 384, 373, 24, '#efeee9')
      ctx.translate(273, 92)
      ctx.scale(0.87, 0.87)
      shield(ctx)
    } else {
      ctx.fillStyle = '#162133'
      ctx.fillRect(0, 0, 768, 448)
      ctx.lineWidth = 5
      ctx.strokeStyle = '#32445b'
      for (let j = -4; j <= 10; j++) {
        ctx.beginPath()
        ctx.moveTo(110 * j, 0)
        ctx.lineTo(110 * j + 180, 448)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, 84 * j)
        ctx.lineTo(768, 84 * j - 320)
        ctx.stroke()
      }
      ctx.strokeStyle = '#728395'
      ctx.lineWidth = 15
      ctx.stroke(
        new Path2D(
          'M12 448L0 360L180 304L302 345L564 238L514 103L746 22 M221 75L287 224L345 280L665 164L730 334L650 449',
        ),
      )
      ctx.strokeStyle = '#21b5ff'
      ctx.lineWidth = 9
      ctx.stroke(new Path2D('M0 365L180 304L302 345L564 238L514 103L746 22'))
      ctx.fillStyle = '#f3fbff'
      ctx.fill(new Path2D('M391 294L354 307L417 243L429 333Z'))
      ctx.fillStyle = '#0951a0'
      ctx.fillRect(0, 0, 768, 68)
      print(ctx, 'POLIZIA', 110, 34, 36)
      print(ctx, '113', 696, 34, 33)
      ctx.fillStyle = '#081522'
      ctx.fillRect(0, 393, 768, 55)
      print(ctx, 'GPS', 105, 420, 28, '#7ae2fa')
      print(ctx, 'N', 695, 420, 27)
    }
    ctx.restore()
    map.needsUpdate = true
  }
  updateScreen(false)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.032
    a.block(f.seal, [x, 0.093, 0.016], [0.03, 0.055, 0.009], 0.002)
    a.block(f.steel, [x, 0.094, 0.023], [0.021, 0.044, 0.012], 0.003)
    a.block(i === 0 ? f.red : f.led, [x, 0.081, 0.03], [0.009, 0.003, 0.002], 0.001)
    a.block(f.satin, [x, 0.102, 0.039], [0.01, 0.026, 0.025], 0.003).rotation.x = -0.48
    a.block(f.satin, [x, 0.103, 0.05], [0.024, 0.021, 0.012], 0.003).rotation.x = -0.48
    printPanel(
      panel,
      'Toggle legend',
      [x, 0.103, 0.057],
      [0.016, 0.013],
      (c) =>
        print(
          c,
          ['L', 'ESC', '↑', '△', 'P', 'A', 'R'][i + 3],
          64,
          64,
          80,
          i === 0 ? '#de1c24' : '#15171d',
          'bold',
          123,
        ),
      128,
      128,
    ).rotation.x = -0.48
  }
  const climate: XY[] = [
    [-0.112, 0.052],
    [-0.09, 0.065],
    [0.09, 0.065],
    [0.112, 0.052],
    [0.11, 0.009],
    [0.086, -0.003],
    [-0.086, -0.003],
    [-0.11, 0.009],
  ]
  face(panel, 'Climate panel', f.leather, climate, 0.015, 0.012, 0.002)
  a.disk(f.steel, [0, 0.031, 0.038], 0.027, 0.021, 24)
  a.disk(f.shiny, [0, 0.031, 0.05], 0.02, 0.01, 24)
  a.ring(f.satin, [0, 0.031, 0.054], 0.019, 0.001)
  printPanel(
    panel,
    'Dual-zone temperature',
    [0, 0.031, 0.056],
    [0.053, 0.053],
    (c) => {
      for (const side of [-1, 1]) {
        c.save()
        c.translate(128, 128)
        c.scale(side, 1)
        c.beginPath()
        c.arc(0, 0, 113, -0.985, 1.24)
        c.strokeStyle = side < 0 ? '#229ee2' : '#f43425'
        c.lineWidth = 18
        c.stroke()
        c.restore()
      }
      print(c, '22.0°', 129, 128, 56, '#f3f7ff', 'bold')
    },
    256,
    256,
  )
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        const x = s * (0.043 + 0.029 * i),
          y = 0.018 + j * 0.025
        a.block(f.panel, [x, y, 0.032], [0.026, 0.021, 0.011], 0.003)
        printPanel(
          panel,
          'Climate key',
          [x, y, 0.038],
          [0.019, 0.012],
          (c) =>
            print(
              c,
              (s < 0 ? ['OFF', 'A/C', 'MIN', 'MAX'] : ['AUTO', 'SYNC', '▲', '▼'])[2 * i + j],
              64,
              32,
              39,
              s === -1 && i === 1 && j === 1 ? '#fc513c' : '#fff',
              'bold',
              113,
            ),
          128,
          64,
        )
      }
    for (let j = -3; j <= 3; j++)
      a.block(f.steel, [0.094 * s, 0.029 + 0.006 * j, 0.029], [0.012, 0.002, 0.003])
  }
  a.block(f.dark, [0, -0.031, 0.017], [0.129, 0.032, 0.012], 0.006)
  for (const [i, text] of ['STRADA', 'SPORT', 'CORSA'].entries()) {
    const x = 0.039 * (i - 1)
    a.block(f.shiny, [x, -0.031, 0.023], [0.038, 0.023, 0.009], 0.002)
    printPanel(
      panel,
      'Drive mode',
      [x, -0.031, 0.028],
      [0.03, 0.013],
      (c) => print(c, text, 128, 64, 79, i === 1 ? '#ff4533' : '#d4dde6', 'bold', 236),
      256,
      128,
    )
  }
  const lid: XY[] = [
    [-0.026, -0.064],
    [-0.035, -0.086],
    [-0.027, -0.112],
    [0.027, -0.112],
    [0.035, -0.086],
    [0.026, -0.064],
  ]
  face(panel, 'Ignition bezel', f.satin, lid, 0.012, 0.016, 0.003)
  face(
    panel,
    'Ignition safety cover',
    f.red,
    lid.map(([x, y]) => [x * 0.88, (y + 0.09) * 0.87 - 0.09]),
    0.015,
    0.029,
    0.003,
  )
  a.block(f.seal, [0, -0.105, 0.046], [0.027, 0.006, 0.003], 0.001)
  printPanel(
    panel,
    'Engine switch',
    [0, -0.081, 0.047],
    [0.04, 0.018],
    (c) => print(c, 'START', 128, 64, 74, '#ffeeec', 'bold', 236),
    256,
    128,
  )
  for (const s of [-1, 1]) {
    a.disk(f.steel, [0.053 * s, -0.085, 0.012], 0.009, 0.015, 24)
    a.disk(f.dark, [0.053 * s, -0.085, 0.021], 0.006, 0.006, 24)
    for (let j = 0; j < 4; j++) {
      const y = -0.112 - 0.029 * j
      a.block(f.leather, [0.081 * s, y, 0.016], [0.043, 0.027, 0.01], 0.003)
      printPanel(
        panel,
        'Infotainment key',
        [0.081 * s, y, 0.022],
        [0.034, 0.016],
        (c) =>
          print(
            c,
            (s < 0 ? ['NAV', 'INFO', 'CAR', 'SETUP'] : ['RADIO', 'MEDIA', 'TEL', 'NAME'])[j],
            128,
            64,
            68,
            '#eee',
            'bold',
            234,
          ),
        256,
        128,
      )
    }
    a.block(f.shiny, [0.037 * s, -0.172, 0.023], [0.03, 0.059, 0.013], 0.005)
    a.block(f.panel, [0.037 * s, -0.172, 0.03], [0.029, 0.002, 0.003])
  }
  a.disk(f.satin, [0.084, -0.074, 0.019], 0.015, 0.026)
  a.disk(f.shiny, [0.084, -0.074, 0.034], 0.013, 0.007)
  a.disk(f.satin, [0, -0.172, 0.028], 0.03, 0.025, 36)
  a.disk(f.dark, [0, -0.172, 0.04], 0.027, 0.018, 36)
  a.disk(f.steel, [0, -0.172, 0.05], 0.014, 0.009, 24)
  a.disk(f.shiny, [0, -0.172, 0.055], 0.011, 0.009, 24)
  a.ring(f.steel, [0, -0.172, 0.049], 0.023, 0.001)
  a.block(f.shiny, [0, -0.217, 0.018], [0.064, 0.019, 0.011], 0.003)
  printPanel(
    panel,
    'Media key',
    [0, -0.217, 0.024],
    [0.028, 0.012],
    (c) => print(c, 'BACK', 128, 64, 68, 'white', 'bold', 236),
    256,
    128,
  )
  block(f.dark, [0.006, 0.267, 0], [1.229, 0.216, 0.207], 0.017)
  block(f.leather, [0.168, 0.343, 0], [0.53, 0.089, 0.214], 0.021)
  const bridge = mounted(g, 'Console bridge', [0.06, 0.389, 0], PI / 2)
  const b = tools(bridge)
  b.block(f.leather, [0, 0, 0], [0.199, 0.258, 0.021], 0.01)
  for (const s of [-1, 1]) {
    b.block(f.steel, [s * 0.054, 0.018, 0.017], [0.053, 0.09, 0.016], 0.008)
    b.block(f.dark, [s * 0.054, 0.018, 0.026], [0.045, 0.079, 0.013], 0.006)
    printPanel(
      bridge,
      'Gear mode',
      [s * 0.054, 0.018, 0.034],
      [0.028, 0.026],
      (c) => print(c, s < 0 ? 'R' : 'M', 128, 64, 104, '#fff', 'bold'),
      256,
      128,
    )
    block(f.accent, [0.254, 0.359, 0.111 * s], [0.667, 0.072, 0.022], 0.01)
  }
  b.block(f.steel, [0, -0.051, 0.017], [0.047, 0.092, 0.018], 0.007)
  b.block(f.shiny, [0, -0.048, 0.028], [0.041, 0.082, 0.013], 0.005)
  printPanel(
    bridge,
    'Parking brake',
    [0, -0.042, 0.036],
    [0.028, 0.02],
    (c) => print(c, '(P)', 128, 64, 92, '#fff', 'bold'),
    256,
    128,
  )
  block(f.leather, [0.392, 0.375, 0], [0.426, 0.11, 0.203], 0.027)
  block(f.accent, [0.399, 0.427, 0], [0.416, 0.04, 0.192], 0.018)
  return updateScreen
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
    patch(g, 'Bucket shell', f.leather, 41, 62, (u, v) => shell(2 * u - 1, v, j))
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
  patch(g, 'Back cushion', f.accent, 31, 33, (u, v) => pad(u * 2 - 1, v))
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
              (0.011 + 0.056 * Math.sin(v * PI * 1.06) ** 2),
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
    sweep(g, 'Outer piping', f.suede, 0.0018, (t) => shell(s, t, 0.08), 52)
  }
  const collar = (t: number, v: number) => {
    const y = 0.752 + v * 0.116
    const x = t * mix(0.108, 0.096, v)
    return shell(x / spline(back, y, 4), (y - 0.225) / 0.761, 0).add(
      V(-0.008 - 0.015 * Math.sin(v * PI), 0, 0),
    )
  }
  patch(g, 'Seat shoulders', f.accent, 19, 18, (u, v) => collar(2 * u - 1, v))
  for (const s of [-1, 1])
    patch(g, 'Seat shoulder return', f.leather, 4, 18, (u, v) =>
      collar(s, v).add(V(0.032 * u, 0, 0)),
    )
  block(f.accent, [0.42, 0.919, z], [0.078, 0.155, 0.218], 0.03, -0.183)
  const headrest = mounted(g, 'Headrest', [0.377, 0.919, z], -0.183)
  headrest.rotation.set(0, -PI / 2, -0.183, 'ZXY')
  printPanel(headrest, 'Embroidered shield', [0, 0, 0], [0.064, 0.071], shield, 256, 256)
  for (const s of [-1, 1]) {
    sweep(g, 'Shoulder tuck', f.leather, 0.00085, (v) => pad(0.973 * s, v), 36)
    for (let i = 0; i < 4; i++) {
      sweep(
        g,
        'Quilt seam',
        f.panel,
        0.00068,
        (u) => pad(0.964 * s * u, 0.098 + 0.213 * i + 0.081 * u),
        16,
      )
      sweep(
        g,
        'Quilt seam',
        f.panel,
        0.00068,
        (u) => pad(0.964 * s * u, 0.098 + 0.213 * i + 0.081 * (1 - u)),
        16,
      )
    }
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
  patch(g, 'Seat insert', f.accent, 37, 30, (u, v) => cushion(2 * u - 1, v))
  for (const v of [0, 1]) {
    patch(g, 'Seat binding', f.accent, 19, 5, (u, t) =>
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
  block(f.rug, [-0.11, 0.154, 0], [1.552, 0.018, 1.56], 0.005)
  for (const s of [-1, 1]) {
    block(f.rug, [-0.722, 0.32, s * 0.719], [0.303, 0.327, 0.013], 0.005)
    block(f.dark, [-0.593, 0.166, s * 0.391], [0.67, 0.011, 0.457], 0.004)
    block(f.leather, [-0.128, 0.205, s * 0.774], [1.42, 0.086, 0.032], 0.009)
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
    seat.scale.z = 0.946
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
  const updateScreen = centerStack(body, trim)
  const setDisplay = dashboard(body, trim)
  setDisplay(850)
  const { column, wheel } = steering(trim)
  body.add(column)
  const steer = (amount: number) => {
    wheel.rotation.z = amount * 3.851
  }
  const setPolice = (enabled: boolean, paint = 0xfa640e) => {
    updateScreen(enabled)
    const { color } = trim.accent
    color.setHex(enabled ? 0x568cd9 : paint)
    if (Math.max(color.r, color.g, color.b) < 0.08) color.setHex(0xb3bac4)
  }
  return { steer, setDisplay, setPolice }
}
