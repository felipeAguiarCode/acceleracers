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
  const suede = grain('CarbonSkin', 0x605d60, 0.67, 128)
  const rug = grain('Floor carpet', 0x202126, 0.79, 96)
  const panel = grain('Anthracite dashboard', 0x504f4e, 0.7, 116)
  const red = finish('Rosso piping', 0xee251b, 0.19, 0.42)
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
  return { ...f, leather, suede, rug, panel, red, satin, steel, shiny, carbon, led }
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
function shield(c: Context, red = false) {
  c.save()
  const dye = c.createLinearGradient(0, 0, 240, 240)
  for (const [n, v] of [
    [0, '#ba7d24'],
    [0.2, '#ffdd7f'],
    [0.45, '#fcf2c8'],
    [0.67, '#c79941'],
    [1, '#ffdf91'],
  ] as const)
    dye.addColorStop(n, red ? '#da2c2a' : v)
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
const scale = (rpm: number) => Math.min(1, Math.max(0, rpm / 9000))
const sweepAngle = 2.38
const arcOrigin = 197
function staticTft(c: Context) {
  const ink = '#10161f',
    yellow = '#f8e334',
    cyan = '#9ddbff',
    blue = '#173057'
  c.save()
  c.translate(512, 0)
  c.fillStyle = '#080d16'
  c.fillRect(-512, 0, 1024, 384)
  c.fillStyle = yellow
  c.fill(new Path2D('M-302 35L-105 17H105L302 35L341 117V236L204 238 104 295H-104L-204 238H-341V117Z'))
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.fill(new Path2D('M354 120H459L492 156V193H354Z'))
    c.restore()
    c.strokeStyle = '#70889f'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(s * 347, 106)
    c.lineTo(s * 347, 310)
    c.stroke()
  }
  print(c, 'N', 0, 177, 132, ink)
  print(c, 'R', -92, 214, 22, ink)
  print(c, '1 2 3 4 5 6 7', 151, 226, 17, ink, 'bold italic', 146)
  print(c, '0', -238, 269, 47, cyan)
  print(c, 'km/h', -314, 254, 19, '#ed354d')
  print(c, 'CORSA', 283, 260, 21, '#ff525a')
  print(c, 'VENENO', 277, 283, 16, cyan)
  print(c, 'x1000', -140, 198, 16, ink)
  print(c, '17 : 00', -418, 145, 25, ink)
  print(c, '05.03.2013', -420, 174, 16, ink)
  print(c, '357 km', 418, 156, 23, ink)
  print(c, 'OIL', -454, 295, 15, cyan)
  print(c, 'FUEL', -394, 295, 15, cyan)
  for (const x of [-455, -396]) {
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i < (x < -425 ? 5 : 7) ? (i < 2 ? '#ff453e' : cyan) : '#30394b'
      c.fillRect(x - 10, 271 - i * 8, 20, 6)
    }
  }
  c.fillStyle = '#4379aa'
  c.fill(new Path2D('M391 216L414 204H430L451 216L451 281 442 292H402L391 281Z'))
  c.fillStyle = '#0c2435'
  c.fill(new Path2D('M398 231H445L436 247 440 275H404L409 247Z'))
  for (const x of [382, 459])
    for (const y of [221, 278]) {
      c.strokeStyle = yellow
      c.lineWidth = 4
      c.beginPath()
      c.arc(x, y, 10, 0, 2 * PI)
      c.stroke()
    }
  print(c, '23.0°C', -414, 325, 17, cyan)
  print(c, '1  3  5  7  9  11', 419, 326, 15, cyan)
  c.fillStyle = '#152133'
  for (let i = 0; i < 6; i++) c.fillRect(-42 + i * 4, 287 - 6 * i, 84 - i * 8, 4)
  // The legend follows the same elliptical arc as the segmented LEDs.
  for (let i = 0; i <= 9; i++) {
    const t = sweepAngle * (i / 9 - 0.5)
    const x = 278 * Math.sin(t),
      y = arcOrigin + 95 - 183 * Math.cos(t)
    print(c, String(i), x, y, i % 2 === 0 ? 32 : 27, i >= 8 ? '#a31617' : blue, 'bold italic')
  }
  for (const s of [-1, 1]) {
    const x = s * 366
    c.fillStyle = s > 0 ? '#27824a' : '#e88022'
    c.fillRect(x - 9, 79, 20, 13)
    c.fillRect(x - 3, 75, 10, 4)
    c.fillRect(x - 13, 81, 4, 7)
    c.fillRect(x + 10, 81, 7, 7)
  }
  c.restore()
}
function cluster(body: T.Group, f: Trim) {
  const pod = mounted(body, 'Instrument binnacle', [-0.649, 0.736, 0.395], 0.243)
  const { block, disk } = tools(pod)
  const outline: XY[] = [
    [-0.183, -0.024],
    [-0.161, -0.084],
    [0.162, -0.084],
    [0.184, -0.023],
    [0.137, 0.078],
    [0.071, 0.092],
    [-0.073, 0.092],
    [-0.137, 0.078],
  ]
  face(pod, 'Cluster shell', f.panel, outline, 0.157, -0.163, 0.006)
  const edge = (scale: number, z: number) => outline.map(([x, y]) => V(x * scale, y * scale, z))
  for (const [m, r, n, z] of [
    [f.red, 0.005, 1.023, -0.042],
    [f.carbon, 0.009, 1.007, 0.028],
    [f.seal, 0.004, 0.964, 0.027],
  ] as const)
    trace(pod, 'Cluster edge', m, r, edge(n, z), 6, true, 48)
  for (let i = 0; i < outline.length; i++) {
    const pts = edge(1, 0),
      a = pts[i],
      b = pts[(i + 1) % pts.length]
    patch(pod, 'Cluster hood', f.carbon, 8, 12, (u, v) => {
      const p = a.clone().lerp(b, u)
      p.z = mix(-0.043, 0.029 + 0.038 * smooth(-0.01, 0.073, p.y), v)
      return p
    })
  }
  for (const s of [-1, 1]) {
    disk(f.steel, [s * 0.084, 0.07, 0.009], 0.005, 0.012, 16)
    disk(f.seal, [s * 0.084, 0.07, 0.0155], 0.002, 0.003, 6)
  }
  block(f.seal, [0, -0.068, 0.001], [0.19, 0.025, 0.031], 0.006)
  const display = printPanel(
    pod,
    'TFT tachometer',
    [0, 0.005, 0.005],
    [0.34, 0.132],
    staticTft,
    1024,
    384,
  )
  const map = (display.material as T.MeshBasicMaterial).map!
  const c: Context = map.image.getContext('2d')
  const blank = document.createElement('canvas')
  blank.width = 1024
  blank.height = 384
  blank.getContext('2d')!.drawImage(map.image, 0, 0)
  const needleMat = new T.MeshBasicMaterial({ color: 0x5ad7ff, toneMapped: false })
  needleMat.name = 'Tachometer needle'
  const shape = new T.Shape()
  shape.moveTo(-0.0014, 0.063)
  shape.lineTo(0.0014, 0.063)
  shape.lineTo(0.001, 0.079)
  shape.lineTo(-0.001, 0.079)
  const needle = add(pod, needleMat.name, new T.ShapeGeometry(shape), needleMat, 0, -0.028, 0.006)
  let last = -1
  return (rpm: number) => {
    const value = scale(rpm)
    if (Math.round(rpm) === last) return
    last = Math.round(rpm)
    c.drawImage(blank, 0, 0)
    c.save()
    c.translate(512, 292)
    for (let i = 0; i < 45; i++) {
      const t = (i / 45 - 0.5) * sweepAngle
      const q = t + sweepAngle / 46
      const on = i < value * 45
      c.fillStyle = on ? (i >= 38 ? '#fe1a1c' : '#038fff') : i >= 38 ? '#710b20' : '#101d32'
      c.beginPath()
      for (const [a, rx, ry] of [
        [t, 296, 198],
        [t, 337, 249],
        [q, 337, 249],
        [q, 296, 198],
      ]) {
        c.lineTo(rx * Math.sin(a), -ry * Math.cos(a))
      }
      c.closePath()
      c.fill()
      c.lineWidth = 1.4
      c.strokeStyle = i < 38 ? '#9ae4ff' : '#ef3240'
      c.stroke()
    }
    print(c, String(last).padStart(4, '0') + ' rpm', 141, -99, 26, '#101822')
    c.restore()
    map.needsUpdate = true
    const angle = sweepAngle * (0.5 - value)
    const radius = Math.hypot(0.105 * Math.sin(angle), 0.075 * Math.cos(angle))
    needle.rotation.z = Math.atan2(0.105 * Math.sin(angle), 0.075 * Math.cos(angle))
    needle.scale.y = radius / 0.07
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
    c.line(f.dark, 0.01, [
      [0.046 * s, 0.026, -0.102],
      [0.123 * s, 0.019, -0.103],
      [0.17 * s, 0.027, -0.089],
    ])
    const rocker = c.block(f.leather, [s * 0.14, 0.028, -0.092], [0.062, 0.021, 0.029], 0.008)
    rocker.rotation.y = -0.33 * s
    for (let i = -1; i <= 1; i++)
      c.block(
        i ? f.steel : f.seal,
        [(0.14 + 0.013 * i) * s, 0.028, -0.092 + 0.005 * i],
        [0.002, 0.0216, 0.031],
        0.001,
      ).rotation.y = -0.33 * s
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
    c.block(f.red, [0.111 * s, 0.067, -0.038], [0.012, 0.002, 0.0012])
    if (s === 1) c.block(f.red, [0.111 * s, 0.067, -0.038], [0.002, 0.012, 0.0012])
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
    const finish = i === 2 ? f.red : [0, 4, 6].includes(i) ? f.suede : f.leather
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
  for (let k = 0; k < 156; k++)
    sweep(wheel, 'Steering stitch', f.red, 0.00049, (t) => hoop((k + t * 0.627) / 156, 0.406, 0.0002), 3)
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
  face(wheel, 'Airbag', f.leather, outline, 0.042, -0.021, 0.009)
  const pad = grain('Airbag cover', 0x605d5d, 0.502, 83)
  face(
    wheel,
    'Horn pad',
    pad,
    outline.map(([x, y]) => [x * 0.855, y * 0.892]),
    0.01,
    0.025,
    0.006,
  )
  printPanel(wheel, 'Bull emblem', [0, 0.015, 0.042], [0.044, 0.049], shield, 256, 256)
  printPanel(wheel, 'Airbag marking', [0, -0.061, 0.042], [0.029, 0.01], (ctx) =>
    print(ctx, 'AIRBAG', 256, 128, 154, '#99989b', 'bold'),
  )
  return { wheel, column }
}

function climateVents(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const profile: XY[] = [
    [-0.145, 0.043],
    [0.145, 0.043],
    [0.128, -0.036],
    [-0.128, -0.036],
  ]
  for (const [z, count, w] of [
    [0, 2, 1],
    [-0.632, 1, 0.49],
    [0.632, 1, 0.49],
  ]) {
    const vents = mounted(g, 'Vents', [-0.663, 0.717, z], 0.273)
    const { block } = tools(vents)
    face(
      vents,
      'Intake surround',
      f.red,
      profile.map(([x, y]) => [x * w, y]),
      0.039,
      -0.029,
      0.0025,
    )
    face(
      vents,
      'Internal duct',
      f.steel,
      profile.map(([x, y]) => [x * w * 0.934, y * 0.9]),
      0.03,
      -0.017,
      0.002,
    )
    for (let i = 0; i < count; i++) {
      const x = (i - 0.5 * (count - 1)) * 0.126
      block(f.seal, [x, 0.004, 0.014], [0.111, 0.058, 0.01], 0.005)
      for (let j = -2; j <= 2; j++)
        block(f.dark, [x, 0.003 + 0.0115 * j, 0.023], [0.109, 0.004, 0.012], 0.001).rotation.x = 0.128
      block(f.satin, [x, 0.003, 0.03], [0.032, 0.005, 0.011], 0.0012)
    }
  }
  const switches = mounted(g, 'Headlamp controls', [-0.65, 0.619, 0.625], 0.204)
  for (let i = 0; i < 5; i++) {
    const x = 0.026 * (i - 2)
    const t = tools(switches)
    t.block(f.seal, [x, 0, 0.025], [0.025, 0.032, 0.012], 0.003)
    t.block(f.satin, [x, 0, 0.035], [0.016, 0.012, 0.007], 0.002)
    t.block(f.led, [x, 0, 0.039], [0.009, 0.001, 0.001])
  }
  block(f.seal, [-0.682, 0.494, -0.361], [0.079, 0.139, 0.479], 0.013)
  block(f.leather, [-0.638, 0.493, -0.362], [0.015, 0.13, 0.466], 0.007)
  block(f.steel, [-0.624, 0.544, -0.242], [0.014, 0.012, 0.117], 0.003)
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  block(f.dark, [-0.997, 0.451, 0], [0.069, 0.564, 1.449], 0.011)
  block(f.leather, [-0.847, 0.598, 0], [0.36, 0.283, 1.451], 0.032)
  block(f.carbon, [-0.765, 0.657, 0], [0.209, 0.194, 1.441], 0.026)
  block(f.dark, [-0.727, 0.536, 0], [0.146, 0.082, 1.384], 0.018)
  for (const s of [-1, 1]) {
    block(f.panel, [-0.748, 0.524, s * 0.672], [0.191, 0.175, 0.108], 0.027)
    block(f.dark, [-0.689, 0.605, s * 0.713], [0.041, 0.236, 0.023], 0.011)
  }
  block(f.red, [-0.663, 0.57, 0.397], [0.016, 0.041, 0.512], 0.007)
  const pt = (u: number, v: number) => {
    const a = 2 * u - 1
    const z = 0.735 * a
    const x = mix(-1.471 + 0.252 * a * a, -0.667 - 0.027 * a * a, v)
    const wave = 0.03 * Math.sin(v * PI)
    return V(x, 0.755 + wave + 0.029 * v - 0.027 * a * a, z)
  }
  patch(g, 'Upper dash', f.panel, 71, 25, pt)
  for (const t of [0, 1]) {
    patch(g, 'Dash wall', f.dark, 51, 5, (u, v) => pt(u, t).add(V(0, -0.102 * v, 0)))
    patch(g, 'Dash corner', f.dark, 39, 5, (u, v) => pt(t, u).add(V(0, -0.087 * v, 0)))
  }
  sweep(g, 'Dashboard welt', f.leather, 0.007, (u) => pt(u, 1), 64)
  sweep(g, 'Dashboard stitching', f.red, 0.0016, (u) => pt(u, 0.973).add(V(0, 0.001, 0)), 70)
  const passenger = mounted(g, 'Passenger trim', [-0.662, 0.627, -0.341], 0.15)
  const { block: trim } = tools(passenger)
  trim(f.carbon, [0, 0, 0], [0.382, 0.077, 0.049], 0.01)
  trim(f.red, [0, -0.042, 0.016], [0.376, 0.002, 0.02])
  const writing = printPanel(
    passenger,
    'Passenger script',
    [0, 0, 0.026],
    [0.197, 0.027],
    (c) => {
      c.font = 'italic bold 175px Arial,sans-serif'
      c.fillStyle = '#d2d3db'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('V E N E N O', 512, 119, 975)
    },
    1024,
    256,
  )
  writing.position.x = 0.027
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      sweep(
        g,
        'Demister',
        f.seal,
        0.0032,
        (t) => pt(0.5 + s * (0.047 + 0.281 * t), 0.186 + 0.011 * i),
        27,
      )
  }
  climateVents(g, f)
  return cluster(g, f)
}

function centerStack(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const tilt = 0.938
  const panel = mounted(g, 'Center stack', [-0.451, 0.513, 0], tilt)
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
    'Console script',
    [0, 0.203, 0.0115],
    [0.152, 0.032],
    (c) => {
      c.font = 'italic bold 164px Georgia,serif'
      c.fillStyle = '#f5f6f9'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('Lamborghini', 512, 128, 1005)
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
      printPanel(panel, 'Climate switch ' + s + ' ' + i, [s * 0.059, y, 0.038], [0.037, 0.012], (c) => {
        print(c, s > 0 ? (i ? 'MAX' : 'REAR') : i ? 'A/C' : 'OFF', 256, 128, 154, '#c6cbce', 'bold')
      })
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.067 + 0.0047 * (i - 3.5)
      a.block(f.steel, [s * 0.089, y, 0.03], [0.008, 0.0012, 0.007])
    }
  }
  a.block(f.seal, [0, 0.004, 0.022], [0.139, 0.035, 0.016], 0.005)
  for (const [i, mode] of ['STRADA', 'SPORT', 'CORSA'].entries()) {
    printPanel(panel, 'Mode ' + mode, [0.043 * (i - 1), 0.003, 0.031], [0.034, 0.014], (c) => {
      print(c, mode, 256, 128, 105, i === 2 ? '#ff3730' : '#c6cbcf', 'bold')
    })
  }
  for (const s of [-1, 1]) {
    const x = s * 0.058
    a.block(f.leather, [x, -0.065, 0.023], [0.037, 0.075, 0.028], 0.008)
    printPanel(panel, 'Drive switch ' + s, [x, -0.058, 0.038], [0.022, 0.02], (c) => {
      print(c, s < 0 ? 'R' : 'M', 256, 128, 166, '#ced0d3', 'bold')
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
  for (const s of [-1, 1]) lid.block(f.red, [s * 0.025, -0.029, 0.002], [0.007, 0.057, 0.015], 0.003)
  block(f.dark, [-0.111, 0.286, 0], [0.915, 0.25, 0.194], 0.018)
  block(f.carbon, [-0.127, 0.349, 0], [0.414, 0.105, 0.212], 0.019)
  const bridge = mounted(g, 'Tricolore panel', [-0.145, 0.405, 0], PI / 2 - 0.035)
  const b = tools(bridge)
  b.block(f.shiny, [0, 0, 0], [0.167, 0.169, 0.018], 0.012)
  for (const [i, swatch] of [0x148440, 0xf4ede0, 0xd4131b].entries()) {
    const x = (i - 1) * 0.046
    b.block(f.satin, [x, 0.021, 0.009], [0.041, 0.081, 0.007], 0.004)
    b.block(f.seal, [x, 0.019, 0.013], [0.039, 0.079, 0.007], 0.003)
    const color = finish(['Verde', 'Bianco', 'Rosso'][i] + ' toggle', swatch, 0.32, 0.263)
    b.block(color, [x, 0.013, 0.024], [0.029, 0.057, 0.014], 0.003).rotation.x = 0.193
    b.block(f.satin, [x, -0.021, 0.021], [0.028, 0.009, 0.007], 0.001)
    b.block(f.steel, [x, -0.051, 0.018], [0.021, 0.035, 0.012], 0.004)
  }
  block(f.leather, [0.21, 0.368, 0], [0.511, 0.118, 0.203], 0.031)
  block(f.panel, [0.217, 0.418, 0], [0.486, 0.056, 0.193], 0.018)
  for (const s of [-1, 1]) block(f.red, [0.213, 0.408, s * 0.097], [0.451, 0.004, 0.004], 0.0015)
}

function bucket(g: T.Group, f: Trim, z: number) {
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
      0.035 + 0.066 * smooth(0.295, 0.564, y) * smooth(0.803, 0.697, y) - 0.024 * smooth(0.769, 0.885, y)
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
    patch(g, 'Shoulder bolster', f.suede, 23, 33, bolster)
    sweep(g, 'Red piping', f.red, 0.0023, (v) => bolster(0.915, v))
    sweep(g, 'Outer seam', f.leather, 0.0016, (v) => bolster(0.017, v))
    for (const j of [0, 1]) {
      patch(g, 'Bolster return', f.suede, 16, 4, (u, v) => bolster(u, j).add(V(0.108 * v, 0, 0)))
    }
    const hole = (angle: number, r: number) => {
      const t = angle * PI * 2,
        y =
          0.801 +
          0.039 * r * Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.52 +
          0.007 * Math.cos(t)
      const lateral =
        0.121 + 0.052 * r * Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.64 - 0.021 * Math.sin(t)
      return shell((s * lateral) / spline(back, y, 4), (y - 0.225) / 0.761, 0)
    }
    const escutcheon = (u: number, v: number) => hole(u, 0.72 + 0.28 * v).add(V(-0.018 + 0.01 * v, 0, 0))
    patch(g, 'Harness trim', f.red, 57, 6, escutcheon)
    patch(g, 'Harness well', f.dark, 48, 9, (u, v) => hole(u, 0.72 * (v + 0.0001)).add(V(-0.007, 0, 0)))
    patch(g, 'Harness throat', f.seal, 48, 5, (u, v) => escutcheon(u, 0).add(V(0.0112 * v, 0, 0)))
    patch(g, 'Shoulder slot rim', f.steel, 48, 5, (u, v) => escutcheon(u, 1).add(V(0.013 * v, 0, 0)))
    sweep(g, 'Belt surround', f.red, 0.003, (t) => escutcheon(t, 0))
    sweep(g, 'Seat side edge', f.red, 0.0019, (t) => shell(s, t, 0.064), 55)
  }
  block(f.panel, [0.42, 0.92, z], [0.067, 0.144, 0.225], 0.029, -0.183)
  const headrest = mounted(g, 'Headrest', [0.381, 0.919, z], -0.183)
  headrest.rotation.set(0, -PI / 2, -0.183, 'ZXY')
  printPanel(headrest, 'Embroidered shield', [0, 0, 0], [0.064, 0.071], (c) => shield(c, true), 256, 256)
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
    patch(g, 'Seat binding', f.suede, 19, 5, (u, t) => cushion(2 * u - 1, v).add(V(0, -0.011 * t, 0)))
  }
  for (const s of [-1, 1]) {
    const side = (u: number, v: number) => {
      return cushion(s, v)
        .lerp(base(s, v, 0), u)
        .add(V(0, (0.026 + 0.057 * Math.sin(v * PI)) * Math.pow(Math.max(0, Math.sin(PI * u)), 0.63), 0))
    }
    patch(g, 'Seat side bolster', f.suede, 24, 18, side)
    sweep(g, 'Seat piping', f.red, 0.002, (u) => side(0.841, u))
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
    line(f.red, 0.0016, [
      [-0.119, 0.29, z + s * 0.218],
      [0.001, 0.322, z + s * 0.222],
      [0.193, 0.318, z + s * 0.233],
      [0.309, 0.341, z + s * 0.226],
    ])
  }
  const buckle: XYZ = [0.235, 0.318, z - 0.259 * Math.sign(z)]
  block(f.dark, buckle, [0.062, 0.069, 0.031], 0.009)
  block(f.red, [buckle[0], 0.351, buckle[2]], [0.039, 0.008, 0.022], 0.003)
}

function footwell(g: T.Group, f: Trim) {
  const { block, line, disk } = tools(g)
  block(f.rug, [-0.212, 0.154, 0], [1.445, 0.018, 1.422], 0.005)
  for (const s of [-1, 1]) {
    block(f.rug, [-0.791, 0.32, s * 0.719], [0.442, 0.327, 0.013], 0.005)
    block(f.dark, [-0.593, 0.166, s * 0.391], [0.67, 0.011, 0.457], 0.004)
    block(f.leather, [-0.193, 0.205, s * 0.705], [1.283, 0.086, 0.032], 0.009)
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
  for (const s of [-1, 1]) bucket(body, trim, s * 0.403)
  centerStack(body, trim)
  const setDisplay = dashboard(body, trim)
  setDisplay(900)
  return { ...steering(trim), setDisplay }
}
