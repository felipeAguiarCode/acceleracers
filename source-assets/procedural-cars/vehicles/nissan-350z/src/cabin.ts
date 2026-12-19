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
function cabinTrim(f: Finish) {
  const vinyl = grain('Leather bolsters', 0x272729, 0.428, 52)
  const coal = grain('Charcoal cloth', 0x414144, 0.444, 57)
  const rug = grain('Loop pile carpet', 0x27242b, 0.905, 91)
  const piping = finish('Seat welting', 0x737172, 0.058, 0.394)
  const aluminum = finish('Brushed aluminium', 0xc2c1bc, 0.57, 0.328)
  const rubber = finish('Pedal rubber', 0x17171a, 0.01, 0.78)
  const steel = finish('Seat rails', 0x424349, 0.55, 0.51)
  const fascia = grain('Anthracite instrument panel', 0x282629, 0.449, 129)
  const signal = finish('Belt release', 0xaa1f0d, 0.12, 0.43)
  return { ...f, vinyl, coal, rug, piping, aluminum, rubber, steel, fascia, signal }
}
type Trim = ReturnType<typeof cabinTrim>
function mounted(parent: T.Group, name: string, p: XYZ, tilt: number) {
  const part = new T.Group()
  part.name = name
  part.rotation.set(0, PI / 2, tilt, 'ZXY')
  part.position.set(...p)
  parent.add(part)
  return part
}
const SWEEP = (4 * PI) / 3
function faceArt(name: string) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = name
  m.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2.56, 2.56)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 102)
    g.addColorStop(0, '#252225')
    g.addColorStop(0.72, '#161517')
    g.addColorStop(1, '#080709')
    c.fillStyle = g
    c.fillRect(-101, -101, 202, 202)
    const { print, radial, pivot } = printing(c)
    const amber = '#ff932d',
      hot = '#ffb34a',
      dull = '#ca5a18'
    const backlit = (x: number, y: number, w: number, h: number) => {
      c.save()
      c.shadowColor = '#fb5b19'
      c.shadowBlur = 5
      c.fillStyle = '#f98920'
      c.fillRect(x, y, w, h)
      c.restore()
    }
    const needle = (a: number, r: number) => {
      radial(a, -9, r, 4, '#ff2225')
      radial(a, -10, r - 1, 1, '#ff9761')
      pivot()
    }
    if (name === 'Tachometer' || name === 'Speedometer') {
      const tach = name === 'Tachometer'
      const marks = tach ? 40 : 48
      for (let i = 0; i <= marks; i++) {
        const a = SWEEP * (i / marks - 0.5),
          major = i % (tach ? 5 : 6) === 0
        const color = tach && i >= 33 ? scarlet : amber
        radial(a, major ? 75 : 80, 92, major ? 2.4 : 1.32, color)
        if (major) {
          const r = tach ? 64 : 63
          print(
            String(tach ? i / 5 : (i * 20) / 6),
            Math.sin(a) * r,
            -Math.cos(a) * r,
            tach ? 18 : 13,
            hot,
          )
        }
      }
      if (tach) {
        c.beginPath()
        c.arc(0, 0, 75, -PI / 2 + 0.3125 * SWEEP, -PI / 2 + 0.5 * SWEEP)
        c.strokeStyle = scarlet
        c.lineWidth = 3
        c.stroke()
        print('×1000 r/min', 0, -30, 9.5, amber)
        print('REV', 0, 34, 8, dull)
      } else {
        for (let i = 0; i <= 13; i++) {
          const a = SWEEP * ((i * 20) / 257.5 - 0.5)
          radial(a, 49, 52, 1.2, dull)
          if (i % 2 === 0) print(String(i * 20), 41 * Math.sin(a), -41 * Math.cos(a), 8, dull)
        }
        print('km/h', 0, -24, 7, amber)
        print('MPH', 0, 22, 10, amber)
        backlit(-30, 31, 60, 31)
        print('035026', 1, 39, 13, '#271605')
        print('A    33.0', 0, 54, 12, '#271605')
        needle(-SWEEP * 0.5, 87)
      }
    } else if (name === 'Fuel and temperature') {
      for (const side of [-1, 1]) {
        c.save()
        c.translate(side * 58, 4)
        c.rotate((-side * PI) / 2)
        for (let i = -2; i <= 2; i++) radial(i * 0.326, 26, 36, i % 2 ? 1.5 : 3, amber)
        needle(side < 0 ? -0.33 : 0.12, 33)
        c.restore()
        print(side < 0 ? 'F' : 'H', side * 31, -36, 14, hot)
        print(side < 0 ? 'E' : 'C', side * 31, 44, 14, hot)
      }
      print('◀', -51, -37, 10, amber)
      print('BRAKE', 0, 66, 10, scarlet)
    } else if (name === 'Trip computer') {
      print('DISTANCE', 0, -44, 14, hot)
      backlit(-74, -24, 148, 58)
      print('  287', -18, 5, 39, '#362111')
      print('mi', 49, 11, 18, '#362111')
      print('DTE', 0, 58, 15, amber)
    } else {
      const oil = name === 'Oil pressure'
      for (let i = -8; i <= 8; i++)
        radial(i * 0.165, i % 4 === 0 ? 65 : 70, 81, i % 4 === 0 ? 3 : 1.9, amber)
      print(oil ? '60' : '12', 0, -43, 17, hot)
      print(oil ? '0' : '8', -47, 0, 16, hot)
      print(oil ? '120' : '16', 44, 0, 16, hot)
      print(oil ? 'PSI' : 'VOLT', 0, 48, 16, amber)
      needle(oil ? -0.61 : 0.54, 77)
    }
  })
  return m
}
function dial(g: T.Group, f: Trim, name: string, x: number, y: number, r: number) {
  const { disk, ring } = tools(g)
  const { aluminum, seal, vinyl } = f
  disk(vinyl, [x, y, -0.039], r + 0.01, 0.101, 46)
  disk(aluminum, [x, y, 0.01], r + 0.006, 0.018, 50)
  disk(seal, [x, y, 0.019], r + 0.0017, 0.003, 50)
  ring(aluminum, [x, y, 0.022], r + 0.0042, 0.003, 50)
  ring(f.chrome, [x, y, 0.024], r + 0.0041, 0.0009, 50)
  ring(f.dark, [x, y, 0.021], r, 0.00125, 48)
  add(g, name, new T.CircleGeometry(r, 60), faceArt(name), x, y, 0.0207)
}
function cluster(g: T.Group, f: Trim) {
  const pod = mounted(g, 'Tilting cluster', [-0.26, 0.814, 0.39], 0.264)
  const { block, ring, disk } = tools(pod)
  const { aluminum, seal, vinyl, steel } = f
  block(vinyl, [0, -0.015, -0.039], [0.428, 0.147, 0.1], 0.041)
  const shape = (u: number, v: number) => {
    const x = 0.205 * (u * 2 - 1)
    const rise = 0.024 * Math.exp(-((x / 0.069) ** 2))
    const edge = 0.061 + 0.008 * Math.cos(x * 37) - 0.026 * smooth(0.153, 0.21, Math.abs(x))
    return V(x, mix(-0.073 + 0.016 * Math.abs(x / 0.2), rise + edge, v), 0.005)
  }
  patch(pod, 'Aluminium fascia', aluminum, 72, 6, shape)
  sweep(pod, 'Cluster brow', vinyl, 0.004, (t) => shape(t, 1), 52)
  dial(pod, f, 'Fuel and temperature', -0.122, -0.007, 0.051)
  dial(pod, f, 'Speedometer', 0.122, -0.007, 0.053)
  dial(pod, f, 'Tachometer', 0, 0.012, 0.064)
  for (const s of [-1, 1]) {
    disk(seal, [0.081 * s, 0.046, 0.01], 0.008, 0.017)
    ring(steel, [0.081 * s, 0.046, 0.018], 0.008, 0.0014)
    for (const y of [-0.026, 0.001]) {
      block(aluminum, [s * 0.196, y, 0.002], [0.036, 0.023, 0.02], 0.004)
      for (let i = -1; i <= 1; i++) disk(steel, [s * 0.196 + 0.006 * i, y, 0.012], 0.0013, 0.0018, 8)
    }
  }
  disk(seal, [0.077, -0.041, 0.022], 0.004, 0.043)
  const material = new T.MeshBasicMaterial({ color: 0xff3024, toneMapped: false })
  material.name = 'Tachometer needle'
  const shapeNeedle = new T.Shape()
  shapeNeedle.moveTo(-0.002, -0.016)
  shapeNeedle.lineTo(0.002, -0.016)
  shapeNeedle.lineTo(0.00056, 0.06)
  shapeNeedle.lineTo(-0.00056, 0.06)
  shapeNeedle.closePath()
  const needle = add(pod, material.name, new T.ShapeGeometry(shapeNeedle), material, 0, 0.012, 0.0248)
  disk(aluminum, [0, 0.012, 0.0228], 0.008, 0.003)
  disk(f.chrome, [0, 0.012, 0.025], 0.003, 0.002)
  return (rpm: number) => {
    needle.rotation.z = SWEEP * (0.5 - Math.max(0, Math.min(1, rpm / 8000)))
  }
}

function drawZ(ctx: CanvasRenderingContext2D) {
  ctx.translate(128, 128)
  const gloss = ctx.createLinearGradient(0, -87, 0, 90)
  gloss.addColorStop(0, '#9397a2')
  gloss.addColorStop(0.43, '#ffffff')
  gloss.addColorStop(0.51, '#818489')
  gloss.addColorStop(0.6, '#e4e4e0')
  gloss.addColorStop(1, '#b2b2b2')
  ctx.beginPath()
  ctx.moveTo(-84, -57)
  ctx.lineTo(94, -57)
  ctx.lineTo(-28, 38)
  ctx.lineTo(80, 38)
  ctx.lineTo(65, 59)
  ctx.lineTo(-94, 59)
  ctx.lineTo(31, -37)
  ctx.lineTo(-98, -37)
  ctx.closePath()
  ctx.fillStyle = gloss
  ctx.fill()
  for (let x = -8; x <= 8; x += 8) {
    ctx.fillStyle = '#494b52'
    ctx.fillRect(-x - 15, x - 0.9, 31, 1.8)
  }
}
function badge(name: string, bg: string) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = name
  m.map = tex(256, 256, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 256, 256)
    drawZ(c)
  })
  return m
}
function steering(f: Trim) {
  const column = new T.Group(),
    wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { seal, vinyl, aluminum, chrome, rubber, dark, steel } = f
  const c = tools(column)
  const grip = grain('Steering wheel leather', 0x242426, 0.397, 72)
  const pad = grain('Airbag cover', 0x27282c, 0.438, 101)
  c.block(dark, [0, 0, -0.152], [0.146, 0.104, 0.26], 0.032)
  c.disk(vinyl, [0, 0, -0.076], 0.061, 0.073, 34)
  c.disk(seal, [0, 0, -0.041], 0.058, 0.013, 34)
  c.disk(steel, [0, 0, -0.028], 0.046, 0.02, 34)
  for (const s of [-1, 1]) {
    c.line(dark, 0.009, [
      [0.047 * s, 0, -0.109],
      [0.116 * s, 0.021, -0.103],
      [0.161 * s, 0.024, -0.084],
    ])
    for (let i = 0; i < 3; i++) {
      const x = (0.127 + 0.018 * i) * s
      const p: XYZ = [x, 0.022 + i * 0.001, -0.096 + i * 0.006]
      const tip = c.disk(grip, p, 0.0148, 0.017, 24)
      tip.quaternion.setFromUnitVectors(V(0, 0, 1), V(s, 0.056, 0.34).normalize())
      c.disk(
        i === 2 ? aluminum : steel,
        [x + s * 0.0088, p[1], p[2] + 0.0028],
        0.0147,
        0.0015,
      ).quaternion.copy(tip.quaternion)
      c.block(aluminum, [x, 0.025, p[2] + 0.014], [0.005, 0.0015, 0.001])
    }
  }
  const { disk, block, ring } = tools(wheel)
  // A subtly thicker section at the two thumb rests.
  const hoop = (u: number, v: number) => {
    const a = u * 2 * PI,
      t = v * 2 * PI
    const swell =
      Math.exp(-(((Math.abs(Math.sin(a)) - 0.39) / 0.125) ** 2)) * smooth(0.01, 0.4, Math.sin(a))
    const r = 0.168 - 0.003 * swell + (0.0145 + 0.004 * swell) * Math.cos(t)
    return V(Math.cos(a) * r, Math.sin(a) * r, -0.006 + (0.017 + swell * 0.002) * Math.sin(t))
  }
  patch(wheel, 'Wrapped leather', grip, 128, 22, hoop)
  for (const p of [0.12, 0.38, 0.62, 0.88])
    sweep(wheel, 'Leather joint', seal, 0.00075, (t) => hoop(p, t), 24)
  for (const v of [0.42, 0.47]) sweep(wheel, 'Rim stitching', steel, 0.00038, (t) => hoop(t, v), 124)
  for (const s of [-1, 1]) {
    const a = 0.08
    const radial = (x: number, y: number, z: number) =>
      V(s * (x * Math.cos(a) - y * Math.sin(a)), x * Math.sin(a) + y * Math.cos(a), z)
    const shape = (u: number, v: number, lower = false) => {
      const x = 0.034 + 0.127 * u
      const w = 0.033 + 0.017 * (1 - u) ** 2 + 0.014 * u ** 6
      return radial(
        x,
        (2 * v - 1) * w - 0.005,
        0.017 - 0.02 * u + 0.006 * Math.sin(v * PI) - (lower ? 0.04 : 0),
      )
    }
    patch(wheel, 'Side spoke', pad, 25, 12, shape)
    patch(wheel, 'Back of spoke', grip, 16, 8, (u, v) => shape(u, v, true))
    for (const j of [0, 1]) {
      patch(wheel, 'Side spoke return', grip, 21, 4, (u, v) => shape(u, j).lerp(shape(u, j, true), v))
      patch(wheel, 'Side spoke end', grip, 11, 4, (u, v) => shape(j, u).lerp(shape(j, u, true), v))
    }
    const cladding = (u: number, v: number) => shape(0.19 + u * 0.513, v).add(V(0, 0, 0.0022))
    patch(wheel, 'Brushed spoke', aluminum, 12, 9, cladding)
    for (const edge of [0, 1]) {
      patch(wheel, 'Trim return', aluminum, 12, 4, (u, v) => cladding(u, edge).add(V(0, 0, -0.016 * v)))
      sweep(wheel, 'Spoke trim', steel, 0.0012, (t) => cladding(edge, t), 12)
    }
    if (s === 1) {
      for (const [i, label] of ['CANCEL', 'RES +', 'SET −'].entries()) {
        const offset = cladding(0.647, 0.77 - i * 0.265)
        block(seal, offset.toArray(), [0.032, 0.014, 0.006], 0.002).rotation.set(0, 0.155, 0.078)
        const control = legend(
          wheel,
          'Cruise ' + label,
          [0.024, 0.01],
          [offset.x, offset.y, offset.z + 0.00364],
          (c) => {
            c.fillStyle = '#11141a'
            c.fillRect(0, 0, 512, 256)
            printing(c).print(label, 256, 130, 103, '#d0d3da')
          },
        )
        control.rotation.set(0, 0.155, 0.078)
      }
    }
  }
  block(grip, [0, -0.095, -0.009], [0.074, 0.142, 0.044], 0.016)
  const lower = (u: number, v: number) => {
    const t = 0.014 + 0.124 * u
    const w = 0.035 + 0.021 * (1 - u) ** 1.85
    return V(w * (2 * v - 1), -t, 0.028 - 0.0185 * u + 0.004 * Math.sin(PI * v))
  }
  patch(wheel, 'Bottom spoke', pad, 28, 16, lower)
  for (const j of [0, 1]) {
    patch(wheel, 'Spoke edge', pad, 20, 5, (u, v) => lower(u, j).add(V(0, 0, -0.057 * v)))
    patch(wheel, 'Spoke base', grip, 13, 6, (u, v) => lower(j, u).add(V(0, 0, -0.051 * v)))
  }
  oval(wheel, 'Airbag', pad, V(0, 0, 0.003), 0.083, 0.075, 0.045, 48)
  disk(rubber, [0, 0.005, 0.046], 0.032, 0.008, 48)
  ring(grip, [0, 0.005, 0.05], 0.033, 0.002, 46)
  add(
    wheel,
    'Z horn emblem',
    new T.CircleGeometry(0.03, 52),
    badge('Z horn emblem', '#242529'),
    0,
    0.005,
    0.0506,
  )
  const lettering = legend(wheel, 'SRS airbag', [0.033, 0.007], [0, -0.107, 0.0198], (c) =>
    printing(c).print('SRS AIRBAG', 256, 131, 76, '#646467'),
  )
  lettering.rotation.x = 0.148
  lettering.material.alphaTest = 0.37
  const lock = c.disk(chrome, [0.064, -0.024, -0.115], 0.015, 0.032)
  lock.rotation.y = 1.064
  c.disk(dark, [0.079, -0.024, -0.106], 0.011, 0.009).rotation.y = 1.064
  c.block(chrome, [0.082, -0.024, -0.103], [0.002, 0.014, 0.003])
  return { column, wheel }
}

function radio(m: T.Group, f: Trim) {
  const { seal, coal, vinyl, steel, aluminum, dark } = f
  const { block, disk, ring } = tools(m)
  block(seal, [0, 0.077, 0.003], [0.196, 0.138, 0.024], 0.011)
  block(coal, [0, 0.078, 0.01], [0.191, 0.133, 0.018], 0.008)
  block(vinyl, [0, 0.018, 0.021], [0.056, 0.014, 0.008], 0.004)
  block(steel, [0, 0.021, 0.025], [0.047, 0.002, 0.001])
  block(seal, [0, -0.055, 0.006], [0.195, 0.114, 0.015], 0.005)
  block(dark, [0, -0.055, 0.013], [0.187, 0.11, 0.007], 0.002)
  block(seal, [0, -0.017, 0.016], [0.133, 0.004, 0.004])
  block(steel, [0, -0.042, 0.017], [0.121, 0.033, 0.004], 0.002)
  legend(m, 'Radio display', [0.114, 0.024], [0, -0.042, 0.02], (c) => {
    c.fillStyle = '#321c0c'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    print('FM 1     102.7', 256, 128, 69, '#ffb043')
  })
  for (const s of [-1, 1]) {
    disk(seal, [s * 0.075, -0.043, 0.02], 0.014, 0.013, 22)
    ring(aluminum, [s * 0.075, -0.043, 0.026], 0.0125, 0.001, 22)
    block(aluminum, [s * 0.075, -0.034, 0.027], [0.002, 0.004, 0.001])
    for (let i = 0; i < 3; i++)
      block(vinyl, [s * 0.077, -0.066 - 0.013 * i, 0.019], [0.027, 0.01, 0.007], 0.002)
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.0203
    block(vinyl, [x, -0.071, 0.019], [0.0187, 0.014, 0.007], 0.002)
    for (const p of [-1, 1]) block(steel, [x + p * 0.001, -0.071, 0.023], [0.0013, 0.005, 0.001])
  }
  block(seal, [0, -0.09, 0.016], [0.121, 0.016, 0.006], 0.002)
  block(steel, [0, -0.088, 0.019], [0.09, 0.0018, 0.002])
  // Three round climate controls, with individual tick marks on the fixed bezels.
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.065,
      y = -0.15
    disk(seal, [x, y, 0.01], 0.029, 0.022, 38)
    ring(aluminum, [x, y, 0.022], 0.026, 0.0021, 38)
    disk(coal, [x, y, 0.024], 0.022, 0.024, 36)
    disk(dark, [x, y, 0.033], 0.021, 0.009, 36)
    for (let k = -5; k <= 5; k++) {
      const a = 0.403 * k
      block(
        k === 4 && i === 0 ? f.signal : aluminum,
        [x + 0.024 * Math.sin(a), y + 0.024 * Math.cos(a), 0.024],
        [0.001, 0.003, 0.001],
      ).rotation.z = -a
    }
    const a = (i + 0.5) * 0.847
    block(
      aluminum,
      [x + 0.017 * Math.sin(a), y + 0.017 * Math.cos(a), 0.038],
      [0.002, 0.006, 0.001],
    ).rotation.z = -a
    disk(steel, [x, y, 0.037], 0.008, 0.002, 16)
  }
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const { vinyl, dark, seal, aluminum, fascia, steel } = f
  block(seal, [-0.57, 0.536, 0], [0.075, 0.647, 1.467], 0.023)
  block(dark, [-0.469, 0.637, 0], [0.264, 0.232, 1.46], 0.028)
  block(fascia, [-0.463, 0.769, 0], [0.295, 0.236, 1.48], 0.056)
  const shell = (u: number, v: number) => {
    const z = 2 * u - 1
    const t = PI * (v * 1.123 - 0.63)
    return V(
      -0.338 + 0.047 * Math.cos(t) - 0.028 * z ** 4,
      0.829 + 0.084 * Math.sin(t) - 0.043 * z ** 4,
      z * 0.739,
    )
  }
  patch(g, 'Dash pad', fascia, 47, 25, shell)
  patch(g, 'Upper pad', fascia, 47, 8, (u, v) =>
    shell(u, 1).lerp(
      V(-0.636 + 0.104 * (2 * u - 1) ** 2, 0.883 - 0.026 * (2 * u - 1) ** 2, 0.754 * (2 * u - 1)),
      v,
    ),
  )
  patch(g, 'Passenger side', vinyl, 47, 3, (u, v) => shell(u, 0).add(V(-0.071 * v, -0.041 * v, 0)))
  for (const s of [0, 1])
    patch(g, 'Dash cap', fascia, 24, 4, (u, v) =>
      shell(s, u).lerp(V(-0.395, 0.801, (s * 2 - 1) * 0.739), v),
    )
  for (const s of [1, -1]) {
    block(seal, [-0.497, 0.898, s * 0.319], [0.033, 0.009, 0.41], 0.003)
    for (let i = 0; i < 6; i++)
      block(steel, [-0.504 + 0.003 * i, 0.903, s * 0.319], [0.001, 0.001, 0.408])
  }
  block(vinyl, [-0.338, 0.657, -0.426], [0.092, 0.183, 0.518], 0.036)
  block(seal, [-0.292, 0.673, -0.425], [0.004, 0.0026, 0.464])
  block(dark, [-0.299, 0.616, -0.423], [0.017, 0.045, 0.404], 0.004)
  for (const sign of [1, -1]) {
    block(dark, [-0.401, 0.669, 0.685 * sign], [0.185, 0.232, 0.085], 0.031)
    block(dark, [-0.432, 0.533, 0.723 * sign], [0.133, 0.328, 0.065], 0.026)
  }
  const facade = mounted(g, 'Centre console', [-0.262, 0.707, 0], 0.266)
  const fb = tools(facade)
  fb.block(dark, [0, -0.021, -0.047], [0.344, 0.415, 0.107], 0.018)
  fb.block(f.coal, [0, -0.016, -0.036], [0.337, 0.415, 0.084], 0.012)
  fb.block(steel, [0, -0.016, -0.016], [0.218, 0.373, 0.046], 0.009)
  for (const s of [1, -1]) {
    const x = s * 0.134
    fb.block(seal, [x, 0.092, 0.008], [0.05, 0.131, 0.018], 0.011)
    for (let i = 0; i <= 10; i++)
      fb.block(vinyl, [x, 0.038 + i * 0.011, 0.018], [0.048, 0.006, 0.012], 0.002).rotation.x = -0.37
    fb.block(steel, [x, 0.09, 0.029], [0.029, 0.009, 0.014], 0.002)
    fb.block(aluminum, [x, 0.09, 0.036], [0.022, 0.003, 0.002])
    fb.block(dark, [x, 0.012, 0.013], [0.035, 0.009, 0.008], 0.002)
  }
  radio(facade, f)
  for (const [i, name] of ['Trip computer', 'Oil pressure', 'Voltmeter'].entries()) {
    const z = (1 - i) * 0.096
    const pod = mounted(g, name + ' hood', [-0.313, 0.937, z], 0.246)
    // Incline instruments towards the driver.
    pod.quaternion
      .setFromAxisAngle(V(0, 1, 0), -0.202)
      .multiply(new T.Quaternion().setFromEuler(new T.Euler(0, PI / 2, 0.219, 'ZXY')))
    dial(pod, f, name, 0, 0, 0.034)
    const b = tools(pod)
    b.block(vinyl, [0, -0.027, -0.046], [0.081, 0.071, 0.115], 0.025)
    oval(pod, 'Gauge shell', vinyl, V(0, 0, -0.081), 0.043, 0.044, 0.062)
    b.ring(steel, [0, 0, 0.019], 0.043, 0.0018, 39)
  }
  block(dark, [-0.311, 0.646, 0.425], [0.073, 0.133, 0.532], 0.028)
  for (let i = 0; i < 4; i++)
    block(f.coal, [-0.273, 0.657, 0.56 + 0.032 * i], [0.013, 0.025, 0.027], 0.003)
  return cluster(g, f)
}
function shifter(g: T.Group, f: Trim) {
  const { aluminum, steel, chrome, coal, vinyl, dark, signal } = f
  const { block, line, ring, disk } = tools(g)
  block(dark, [0.137, 0.321, 0], [0.917, 0.251, 0.269], 0.059)
  block(vinyl, [0.416, 0.452, 0], [0.468, 0.071, 0.25], 0.028)
  block(coal, [0.348, 0.49, -0.044], [0.287, 0.008, 0.133], 0.004)
  block(dark, [0.346, 0.497, -0.044], [0.282, 0.013, 0.126], 0.006)
  block(steel, [0.273, 0.504, -0.044], [0.067, 0.005, 0.072], 0.002)
  for (const s of [-1, 1]) block(vinyl, [0.27, 0.509, -0.044 + 0.018 * s], [0.032, 0.008, 0.033], 0.002)
  const tunnel = [
    [-0.235, 0.513, 0.159],
    [-0.208, 0.515, 0.16],
    [-0.184, 0.51, 0.162],
    [-0.138, 0.487, 0.154],
    [-0.083, 0.476, 0.148],
    [-0.005, 0.482, 0.142],
    [0.089, 0.482, 0.138],
    [0.166, 0.471, 0.134],
    [0.196, 0.446, 0.137],
  ]
  const surface = (u: number, v: number) => {
    const x = mix(-0.235, 0.196, u),
      z = 2 * v - 1
    return V(x, spline(tunnel, x) - 0.026 * z ** 8, spline(tunnel, x, 2) * z)
  }
  patch(g, 'Aluminium console', steel, 42, 32, surface)
  for (const i of [0, 1]) {
    patch(g, 'Console return', f.fascia, 36, 6, (u, v) => surface(u, i).add(V(0, -v * 0.192, 0)))
    sweep(g, 'Console seam', aluminum, 0.0018, (t) => surface(t, i), 33)
    patch(g, 'Console seam return', f.fascia, 25, 3, (u, v) => surface(i, u).add(V(0, -v * 0.183, 0)))
  }
  const x = 0.046
  const hor = (m: T.Material, y: number, r: number, h: number) =>
    (disk(m, [x, y, 0], r, h, 46).rotation.x = PI / 2)
  hor(aluminum, 0.48, 0.109, 0.014)
  hor(dark, 0.485, 0.102, 0.008)
  ring(chrome, [x, 0.49, 0], 0.104, 0.0029, 66).rotation.x = PI / 2
  const gaiter = (u: number, v: number) => {
    const a = 2 * PI * u
    const t = 0.096 * (1 - v) ** 1.37 + 0.017 * v + 0.002 * Math.sin(11 * v * PI)
    const r = t * (1 - 0.108 * Math.cos(4 * a) * Math.sin(PI * v))
    return V(
      x + r * Math.cos(a) - 0.011 * v,
      0.488 + 0.086 * v + 0.009 * Math.sin(3 * a) * Math.sin(PI * v),
      r * Math.sin(a),
    )
  }
  patch(g, 'Stitched gear gaiter', vinyl, 56, 32, gaiter)
  for (const t of [0.125, 0.375, 0.625, 0.875])
    sweep(g, 'Gaiter seam', coal, 0.001, (t2) => gaiter(t, t2), 22)
  disk(aluminum, [0.035, 0.567, 0], 0.021, 0.025, 30).rotation.x = PI / 2
  disk(chrome, [0.035, 0.58, 0], 0.019, 0.011, 34).rotation.x = PI / 2
  const grip = grain('Leather shifter', 0x28282a, 0.359, 66)
  oval(g, 'Leather knob', grip, V(0.034, 0.606, 0), 0.028, 0.04, 0.029)
  const cap = mounted(g, 'Shifter cap', [0.042, 0.637, 0], 1.07)
  const top = tools(cap)
  top.disk(aluminum, [0, 0, 0], 0.022, 0.008, 36)
  top.disk(steel, [0, 0, 0.004], 0.019, 0.002, 36)
  const art = legend(cap, '6-speed pattern', [0.032, 0.021], [0, 0, 0.0053], (c) => {
    c.fillStyle = '#f1eee6'
    c.fillRect(55, 124, 404, 8)
    const { print } = printing(c)
    for (let i = 0; i < 4; i++) {
      const u = 54 + i * 134
      if (i < 3) print(String(i * 2 + 1), u, 40, 70)
      print(i === 3 ? 'R' : String(i * 2 + 2), u, 212, 70)
      c.fillRect(u - 5, i === 3 ? 124 : 76, 10, i === 3 ? 50 : 99)
    }
  })
  art.material.alphaTest = 0.4
  block(vinyl, [0.303, 0.477, 0.083], [0.202, 0.06, 0.081], 0.025)
  line(dark, 0.015, [
    [0.346, 0.478, 0.081],
    [0.239, 0.545, 0.093],
    [0.156, 0.601, 0.095],
  ])
  line(grip, 0.018, [
    [0.255, 0.535, 0.092],
    [0.2, 0.572, 0.094],
    [0.136, 0.608, 0.094],
  ])
  line(aluminum, 0.011, [
    [0.138, 0.607, 0.094],
    [0.124, 0.615, 0.094],
  ])
  block(dark, [-0.11, 0.48, 0.111], [0.039, 0.016, 0.033], 0.005, -0.227)
  block(signal, [-0.11, 0.489, 0.111], [0.032, 0.01, 0.026], 0.004, -0.227)
  const hazard = mounted(g, 'Hazard switch', [-0.109, 0.495, 0.111], 1.344)
  tools(hazard).line(
    aluminum,
    0.00078,
    [
      [-0.007, -0.007, 0],
      [0, 0.007, 0],
      [0.007, -0.007, 0],
      [-0.007, -0.007, 0],
    ],
    7,
  )
}

type Surface = (u: number, v: number) => T.Vector3
function edgeBinding(g: T.Group, m: T.Material, fn: Surface, r: number) {
  for (const i of [0, 1]) {
    sweep(g, 'Piping', m, r, (t) => fn(t, i), 24)
    sweep(g, 'Piping', m, r, (t) => fn(i, t), 24)
  }
}
function bucket(g: T.Group, f: Trim, z: number) {
  const { block, disk, line } = tools(g)
  const { vinyl, coal, piping, rubber, chrome, dark, steel } = f
  // Cross sections along the backrest. Each row specifies height, leading surface,
  // rear panel, pleat width and outer half width.
  const back = [
    [0.406, 0.378, 0.477, 0.121, 0.206],
    [0.423, 0.322, 0.497, 0.139, 0.238],
    [0.458, 0.31, 0.515, 0.14, 0.257],
    [0.527, 0.316, 0.535, 0.139, 0.261],
    [0.677, 0.36, 0.576, 0.136, 0.252],
    [0.832, 0.414, 0.604, 0.143, 0.246],
    [0.949, 0.457, 0.625, 0.142, 0.224],
    [0.984, 0.467, 0.629, 0.139, 0.198],
    [1.014, 0.483, 0.628, 0.121, 0.166],
    [1.027, 0.503, 0.613, 0.109, 0.125],
    [1.032, 0.536, 0.587, 0.084, 0.109],
  ]
  for (const side of [-1, 1])
    line(chrome, 0.008, [
      [0.536, 1.007, z + side * 0.07],
      [0.555, 1.099, z + side * 0.07],
    ])
  block(vinyl, [0.554, 1.123, z], [0.123, 0.184, 0.296], 0.049, -0.183)
  block(coal, [0.517, 1.118, z], [0.056, 0.162, 0.23], 0.026, -0.183)
  for (const side of [-1, 1]) {
    const seam = (u: number) => {
      const t = 2 * PI * u,
        c = Math.cos(t),
        s = Math.sin(t)
      const y = 0.086 * Math.sign(s) * Math.abs(s) ** 0.62
      return V(
        0.555 + 0.053 * Math.sign(c) * Math.abs(c) ** 0.7 + 0.182 * y,
        1.123 + y,
        z + 0.118 * side,
      )
    }
    sweep(g, 'Headrest welt', piping, 0.00129, seam, 39)
  }
  const section = (u: number, v: number) => {
    const y = mix(0.406, 1.032, v)
    const w = spline(back, y, 4)
    const a = 2 * PI * u
    const sn = Math.sin(a),
      cs = Math.cos(a)
    const p = Math.sign(sn) * Math.abs(sn) ** 0.54
    const t = 0.5 + 0.5 * Math.sign(cs) * Math.abs(cs) ** 0.53
    const b = spline(back, y),
      d = spline(back, y, 2)
    const hug = 0.047 * smooth(0.45, 0.542, y) * smooth(1.04, 0.937, y) * (1 - t)
    return V(mix(b, d, t) - hug * p * p, y, z + w * p)
  }
  patch(g, 'Seat back', vinyl, 52, 39, section)
  for (const j of [0, 1])
    patch(g, 'Foam cap', vinyl, 21, 4, (u, v) => section(0.5 * u, j).lerp(section(1 - 0.5 * u, j), v))
  // Pleats are raised toward the seated occupant.
  const face = (u: number, v: number) => {
    const a = u * 2 - 1,
      y = 0.445 + 0.548 * v,
      p = spline(back, y, 3)
    const curve = 0.005 + 0.018 * smooth(0.97, 0.75, y) * a * a
    const depth = 0.014 * Math.abs(Math.sin(PI * v)) + 0.004 * Math.abs(Math.sin(PI * v * 3))
    return V(spline(back, y) - curve - depth, y, z + p * a)
  }
  patch(g, 'Cloth backrest', coal, 48, 21, face)
  edgeBinding(g, piping, face, 0.00165)
  for (const v of [0.327, 0.669]) sweep(g, 'Backrest stitch', rubber, 0.0013, (t) => face(t, v), 22)
  for (const side of [-1, 1]) {
    const shoulder = (u: number, v: number) => {
      const y = 0.445 + 0.548 * v,
        a = side === 1 ? 1 : 0
      const angle = side === 1 ? 0.319 : 0.681
      const p = face(a, v).lerp(section(angle, (y - 0.406) / 0.626), u)
      return p.add(V(-0.094 * Math.sin(PI * u) * Math.sin(PI * v), 0, 0.006 * side * Math.sin(PI * u)))
    }
    patch(g, 'Bucket bolster', vinyl, 12, 23, shoulder)
    sweep(g, 'Edge cord', piping, 0.0014, (t) => shoulder(0.572, t), 24)
    for (let i = 0; i < 42; i++)
      sweep(g, 'Running stitch', piping, 0.00066, (t) => shoulder(0.526, (i + 0.574 * t) / 42), 3)
    const band = (u: number, v: number) => {
      const a = 0.255 + 0.065 * (1 - u)
      return section(side === 1 ? a : 1 - a, 0.016 + 0.959 * v).add(V(0, 0, 0.0018 * side))
    }
    patch(g, 'Charcoal insert', coal, 9, 32, band)
    edgeBinding(g, piping, band, 0.0017)
  }
  const cushion = [
    [-0.099, 0.374, 0.416, 0.105, 0.171],
    [-0.089, 0.351, 0.46, 0.138, 0.197],
    [-0.063, 0.331, 0.477, 0.156, 0.23],
    [-0.031, 0.32, 0.483, 0.166, 0.25],
    [0.063, 0.303, 0.467, 0.177, 0.262],
    [0.169, 0.293, 0.447, 0.181, 0.266],
    [0.27, 0.294, 0.437, 0.183, 0.266],
    [0.371, 0.308, 0.434, 0.182, 0.259],
    [0.425, 0.315, 0.402, 0.155, 0.239],
    [0.458, 0.344, 0.38, 0.138, 0.186],
  ]
  const base = (u: number, v: number) => {
    const x = mix(-0.099, 0.458, v),
      a = u * 2 * PI
    const c = Math.cos(a),
      n = Math.sin(a)
    const hi = spline(cushion, x, 2),
      lo = spline(cushion, x)
    return V(
      x,
      mix(lo, hi, 0.5 + 0.5 * Math.sign(c) * Math.abs(c) ** 0.54),
      z + spline(cushion, x, 4) * Math.sign(n) * Math.abs(n) ** 0.54,
    )
  }
  patch(g, 'Bucket pan', vinyl, 48, 28, base)
  for (const v of [0, 1])
    patch(g, 'Pan corners', vinyl, 20, 4, (u, t) => base(0.5 * u, v).lerp(base(1 - 0.5 * u, v), t))
  const pad = (u: number, t: number) => {
    const a = 2 * u - 1,
      x = mix(-0.021 + 0.024 * a * a, 0.37, t)
    const y = spline(cushion, x, 2) + 0.003 + 0.009 * a * a + 0.006 * Math.sin(t * PI * 3) ** 2
    return V(x, y, z + spline(cushion, x, 3) * a)
  }
  patch(g, 'Cloth seat insert', coal, 48, 18, pad)
  edgeBinding(g, piping, pad, 0.0024)
  for (const v of [0.334, 0.666]) sweep(g, 'Stitch', rubber, 0.001, (t) => pad(t, v), 16)
  for (const s of [-1, 1]) {
    const side = (u: number, v: number) => {
      const p = pad(s > 0 ? 1 : 0, v)
      return p
        .lerp(base(s > 0 ? 0.166 : 0.834, (p.x + 0.099) / 0.557), u)
        .add(V(0, 0.063 * Math.sin(PI * u) * Math.sin(PI * v), 0))
    }
    patch(g, 'Cushion bolster', vinyl, 12, 17, side)
    for (const v of [0, 1]) {
      patch(g, 'Pad binding', vinyl, 11, 2, (u, t) => side(u, v).add(V(0, -0.051 * t, 0)))
      if (s === 1) {
        patch(g, 'Pleat return', vinyl, 22, 2, (u, t) => pad(u, v).add(V(0, -0.031 * t, 0)))
        patch(g, 'Backrest return', vinyl, 24, 2, (u, t) => face(u, v).add(V(0.072 * t, 0, 0)))
      }
      patch(g, 'Shoulder return', vinyl, 12, 2, (u, t) => {
        const y = 0.445 + 0.548 * v
        const b = face(s > 0 ? 1 : 0, v).lerp(section(s > 0 ? 0.319 : 0.681, (y - 0.406) / 0.626), u)
        return b.add(V(0.068 * t, 0, 0))
      })
    }
    const seam = (u: number, v: number) => {
      const a = 0.17 + 0.081 * u
      return base(s > 0 ? a : 1 - a, 0.01 + 0.972 * v).add(V(0, 0.0007, 0.0011 * s))
    }
    patch(g, 'Pan insert', coal, 8, 28, seam)
    edgeBinding(g, piping, seam, 0.0016)
    block(steel, [0.185, 0.243, z + s * 0.178], [0.501, 0.042, 0.037], 0.007)
    block(rubber, [0.192, 0.263, z + s * 0.178], [0.422, 0.042, 0.043], 0.01)
    for (const x of [0.018, 0.351]) block(steel, [x, 0.297, z + s * 0.178], [0.066, 0.078, 0.044], 0.009)
    line(steel, 0.016, [
      [0.211, 0.306, z + s * 0.248],
      [0.322, 0.329, z + s * 0.248],
      [0.416, 0.369, z + s * 0.248],
      [0.46, 0.484, z + s * 0.248],
    ])
    disk(steel, [0.226, 0.368, z + s * 0.255], 0.045, 0.031)
    disk(dark, [0.226, 0.368, z + s * 0.27], 0.041, 0.017)
    disk(vinyl, [0.444, 0.467, z + s * 0.247], 0.044, 0.035)
  }
  line(
    chrome,
    0.006,
    [
      [0.02, 0.276, z - 0.17],
      [-0.109, 0.291, z - 0.142],
      [-0.153, 0.296, z - 0.1],
      [-0.153, 0.296, z + 0.1],
      [-0.109, 0.291, z + 0.142],
      [0.02, 0.276, z + 0.17],
    ],
    24,
  )
  const buckle = V(0.258, 0.441, z - 0.266 * Math.sign(z))
  block(steel, [buckle.x, buckle.y - 0.064, buckle.z], [0.039, 0.112, 0.014], 0.003)
  block(rubber, buckle.toArray(), [0.057, 0.062, 0.027], 0.006, 0.084)
  block(f.signal, [buckle.x, buckle.y + 0.031, buckle.z], [0.034, 0.004, 0.014], 0.001)
}

function pedalBox(g: T.Group, f: Trim) {
  const { block, line, disk } = tools(g)
  const { steel, aluminum, rug, dark, rubber } = f
  block(rug, [0.087, 0.192, 0], [1.413, 0.024, 1.542], 0.01)
  block(rug, [-0.553, 0.367, 0], [0.046, 0.374, 1.484], 0.015)
  for (const s of [-1, 1]) {
    block(rug, [-0.317, 0.206, s * 0.407], [0.419, 0.012, 0.525], 0.005)
    block(dark, [-0.475, 0.396, s * 0.736], [0.169, 0.379, 0.06], 0.025)
    block(rug, [-0.075, 0.243, s * 0.75], [1.082, 0.075, 0.057], 0.018)
    block(rubber, [-0.063, 0.274, s * 0.77], [1.039, 0.039, 0.041], 0.006)
    block(steel, [-0.074, 0.294, s * 0.771], [0.949, 0.007, 0.037], 0.003)
    block(aluminum, [-0.044, 0.297, s * 0.771], [0.502, 0.004, 0.029], 0.0015)
  }
  for (let i = -9; i <= 9; i++) block(rubber, [-0.252, 0.214, 0.406 + 0.019 * i], [0.174, 0.003, 0.005])
  for (const [x, y, z, w, h] of [
    [-0.402, 0.338, 0.505, 0.076, 0.074],
    [-0.414, 0.341, 0.39, 0.076, 0.074],
    [-0.441, 0.315, 0.271, 0.047, 0.138],
    [-0.431, 0.309, 0.637, 0.082, 0.174],
  ]) {
    line(steel, 0.012, [
      [x, y, z],
      [x - 0.027, y + 0.074, z],
      [x - 0.1, 0.565, z],
    ])
    block(rubber, [x, y, z], [0.017, h, w], 0.006, 0.322)
    block(aluminum, [x + 0.007, y + 0.002, z], [0.013, h - 0.006, w - 0.008], 0.004, 0.322)
    const n = Math.floor((w - 0.011) / 0.015),
      m = Math.floor((h - 0.006) / 0.015)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const offset = 0.015 * (j - (m - 1) * 0.5)
        disk(
          rubber,
          [x + 0.0144 - 0.316 * offset, y + 0.005 + 0.948 * offset, z + 0.015 * (i - (n - 1) * 0.5)],
          0.005,
          0.004,
          9,
        ).rotation.set(0, PI / 2, 0.322, 'ZXY')
      }
  }
}
function rear(g: T.Group, f: Trim) {
  const { block, line, ring, disk } = tools(g)
  const { aluminum, vinyl, dark, seal, steel, rug } = f
  // Cargo floor is split by the silver rear strut tower brace.
  block(rug, [1.304, 0.776, 0], [1.116, 0.046, 1.095], 0.027)
  block(dark, [0.783, 0.523, 0], [0.154, 0.683, 1.445], 0.043)
  block(rug, [1.794, 0.761, 0], [0.209, 0.334, 1.239], 0.056)
  for (const s of [1, -1]) {
    block(dark, [1.132, 0.744, 0.627 * s], [0.727, 0.344, 0.215], 0.052)
    block(rug, [1.703, 0.741, 0.585 * s], [0.419, 0.301, 0.181], 0.04)
    block(vinyl, [0.699, 0.617, 0.68 * s], [0.113, 0.575, 0.088], 0.026, -0.192)
    block(dark, [0.675, 0.439, 0.646 * s], [0.167, 0.406, 0.142], 0.026, -0.116)
    block(vinyl, [0.797, 0.723, 0.711 * s], [0.103, 0.413, 0.112], 0.041)
    block(vinyl, [0.785, 0.895, 0.704 * s], [0.104, 0.05, 0.12], 0.018)
    block(vinyl, [0.82, 0.615, 0.711 * s], [0.121, 0.573, 0.113], 0.029)
    const upright = mounted(g, 'Stowage bin', [0.714, 0.66, s * 0.401], 0.043)
    upright.rotation.y = -PI / 2
    const bin = tools(upright)
    bin.block(seal, [0, 0, 0], [0.429, 0.337, 0.022], 0.021)
    bin.block(vinyl, [0, 0, 0.011], [0.418, 0.324, 0.017], 0.018)
    bin.block(steel, [0, 0.127, 0.019], [0.079, 0.019, 0.008], 0.004)
    block(vinyl, [1.294, 0.839, 0.539 * s], [0.385, 0.207, 0.291], 0.068)
    block(steel, [1.288, 0.897, 0.517 * s], [0.256, 0.098, 0.172], 0.038)
    line(dark, 0.057, [
      [1.256, 0.903, 0.462 * s],
      [1.29, 0.823, 0.479 * s],
      [1.36, 0.64, 0.542 * s],
    ])
    line(vinyl, 0.019, [
      [0.551, 0.302, 0.657 * s],
      [0.653, 0.52, 0.692 * s],
      [0.745, 0.885, 0.699 * s],
      [0.761, 0.915, 0.694 * s],
      [0.789, 0.915, 0.702 * s],
    ])
    block(steel, [0.723, 0.863, 0.692 * s], [0.042, 0.05, 0.056], 0.009)
    block(seal, [0.728, 0.863, 0.691 * s], [0.048, 0.017, 0.048], 0.005)
  }
  const rail = (u: number, v: number) => {
    const a = 2 * PI * v,
      z = (2 * u - 1) * 0.535
    const c = Math.cos(a),
      s = Math.sin(a)
    return V(
      1.29 + 0.103 * Math.sign(c) * Math.abs(c) ** 0.55,
      0.877 + 0.047 * Math.sign(s) * Math.abs(s) ** 0.55 - 0.024 * (z / 0.535) ** 2,
      z,
    )
  }
  patch(g, 'Rear tower bar', aluminum, 47, 40, rail)
  for (const j of [0, 1])
    patch(g, 'Tower cap', steel, 36, 2, (u, v) => rail(j, 0.5 * u).lerp(rail(j, 1 - 0.5 * u), v))
  for (const u of [0.051, 0.949]) sweep(g, 'Bar joint', dark, 0.0035, (t) => rail(u, t), 46)
  disk(dark, [1.29, 0.923, 0], 0.061, 0.01, 36).rotation.x = PI / 2
  ring(aluminum, [1.29, 0.929, 0], 0.055, 0.0025, 48).rotation.x = PI / 2
  add(
    g,
    'Z tower crest',
    new T.CircleGeometry(0.054, 46),
    badge('Z tower crest', '#313237'),
    1.29,
    0.931,
    0,
  ).rotation.set(0, PI / 2, PI / 2, 'ZXY')
}
export function createCabin(body: T.Group, f: Finish) {
  const trim = cabinTrim(f)
  pedalBox(body, trim)
  rear(body, trim)
  for (const s of [-1, 1]) bucket(body, trim, s * 0.423)
  const setDisplay = dashboard(body, trim)
  setDisplay(750)
  shifter(body, trim)
  return { setDisplay, ...steering(trim) }
}
export function createDoorTrim(
  door: T.Group,
  f: Finish,
  s: number,
  doorSurface: (u: number, v: number, s: number) => T.Vector3,
) {
  const { block, disk, ring, line } = tools(door)
  const { dark, seal, chrome } = f
  const card = grain('Door upholstery', 0x2e2e31, 0.493, 76)
  const satin = finish('Door brightwork', 0xadacad, 0.56, 0.324)
  const face = (u: number, v: number) => {
    const p = doorSurface(u, v, s)
    return V(
      p.x + 0.023 * (1 - 2 * u),
      p.y - 0.029 * v,
      s * (0.772 - 0.021 * Math.sin(PI * v) + 0.005 * Math.sin(2 * u * PI)),
    )
  }
  patch(door, 'Door card', card, 37, 27, face)
  for (const e of [0, 1]) {
    patch(door, 'Card edge', dark, 29, 3, (u, v) =>
      face(e, u).lerp(
        doorSurface(e, u, s)
          .setZ(s * 0.784)
          .add(V(0.017 * (1 - 2 * e), 0, 0)),
        v,
      ),
    )
    patch(door, 'Card shell', card, 36, 4, (u, v) =>
      face(u, e).lerp(
        doorSurface(u, e, s)
          .add(V(0, -0.027 * e, 0))
          .setZ(s * (e ? 0.78 : 0.779)),
        v,
      ),
    )
  }
  patch(door, 'Door pad', dark, 35, 8, (u, v) => face(u, 0.811 + 0.189 * v).add(V(0, 0, -0.0017 * s)))
  sweep(door, 'Card piping', seal, 0.0021, (t) => face(t, 0.811).add(V(0, 0, -0.002 * s)), 36)
  const arm = (t: number, v: number) => {
    const a = PI * 2 * v
    const x = mix(-0.197, 0.562, t)
    return V(
      x,
      0.583 + 0.026 * t + 0.035 * Math.sin(a) - 0.008 * Math.sin(t * PI),
      s * (0.732 + 0.047 * Math.cos(a)),
    )
  }
  patch(door, 'Armrest', dark, 39, 19, arm)
  for (const end of [0, 1])
    patch(door, 'Armrest edge', dark, 18, 3, (u, v) => arm(end, u * 0.5).lerp(arm(end, 1 - u * 0.5), v))
  block(card, [0.327, 0.617, 0.733 * s], [0.486, 0.053, 0.091], 0.024, 0.043)
  block(seal, [-0.024, 0.617, 0.728 * s], [0.163, 0.026, 0.072], 0.011)
  for (let i = 0; i < (s === 1 ? 2 : 1); i++) {
    const z = s * (0.715 + i * 0.025)
    block(dark, [-0.056, 0.634, z], [0.048, 0.013, 0.02], 0.003, -0.094)
    block(satin, [-0.073, 0.642, z], [0.004, 0.002, 0.013])
  }
  line(dark, 0.031, [
    [-0.237, 0.743, 0.755 * s],
    [-0.213, 0.674, 0.733 * s],
    [-0.188, 0.589, 0.724 * s],
  ])
  block(satin, [-0.213, 0.658, 0.702 * s], [0.165, 0.036, 0.019], 0.007, -1.26)
  for (const x of [-0.232, -0.194])
    disk(chrome, [x, 0.658 - (x + 0.213) * 3.04, 0.692 * s], 0.005, 0.003, 12)
  block(dark, [-0.228, 0.778, 0.753 * s], [0.239, 0.079, 0.065], 0.032)
  block(satin, [-0.14, 0.777, 0.729 * s], [0.117, 0.069, 0.043], 0.021, 0.042)
  block(seal, [-0.137, 0.777, 0.708 * s], [0.075, 0.038, 0.004], 0.002)
  line(chrome, 0.008, [
    [-0.168, 0.767, 0.703 * s],
    [-0.143, 0.778, 0.699 * s],
    [-0.098, 0.782, 0.697 * s],
  ])
  disk(dark, [-0.33, 0.777, 0.739 * s], 0.053, 0.069, 32)
  ring(satin, [-0.33, 0.777, 0.702 * s], 0.046, 0.003, 36)
  disk(seal, [-0.33, 0.777, 0.704 * s], 0.044, 0.011, 32)
  for (let i = -3; i <= 3; i++) {
    const w = 0.041 * Math.sqrt(1 - (i * 0.26) ** 2)
    block(card, [-0.33, 0.777 + 0.011 * i, 0.697 * s], [2 * w, 0.005, 0.011], 0.002)
  }
  disk(dark, [-0.383, 0.416, 0.752 * s], 0.111, 0.041, 44)
  disk(seal, [-0.383, 0.416, 0.733 * s], 0.095, 0.011, 42)
  for (let j = 1; j < 12; j++) ring(card, [-0.383, 0.416, 0.728 * s], j * 0.008, 0.0017, 38)
  block(dark, [0.042, 0.394, 0.752 * s], [0.483, 0.13, 0.081], 0.029)
  block(card, [0.049, 0.402, 0.724 * s], [0.482, 0.121, 0.043], 0.018)
  block(seal, [0.037, 0.461, 0.731 * s], [0.371, 0.006, 0.036], 0.003)
}
