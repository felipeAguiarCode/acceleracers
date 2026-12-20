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
// Long, wavy fibres are drawn on a complete sheet so the edge and the face
// of a trim panel inherit the same stain.
function walnut(name: string) {
  const material = finish(name, 0xffefdd, 0.078, 0.36)
  material.map = tex(1024, 256, (c) => {
    const stain = c.createLinearGradient(0, 0, 0, 256)
    ;['#5d2819', '#a75d2a', '#77351c', '#a25c29', '#853f1f', '#60301a'].forEach((tone, i) =>
      stain.addColorStop(i / 5, tone),
    )
    c.fillStyle = stain
    c.fillRect(0, 0, 1024, 256)
    for (let strand = -12; strand < 270; strand += 0.66) {
      c.strokeStyle = Math.sin(strand * 7.23) > 0 ? '#33120c4f' : '#ef97382c'
      c.lineWidth = 0.7 + 0.28 * Math.cos(strand * 2.418)
      c.beginPath()
      for (let x = 0; x <= 1024; x += 4) {
        const a = (x / 1024) * PI * 2
        const knot = Math.exp(-((x - 691) ** 2 / 5541 + (strand - 125) ** 2 / 1243))
        const y =
          strand +
          2.4 * Math.sin(a + strand * 0.049) +
          1.26 * Math.sin(4 * a + strand * 0.068) +
          0.47 * Math.cos(a * 12 + strand * 1.706) +
          0.3 * Math.sin(a * 67 + strand * 0.919) +
          knot * 18 * Math.tanh((strand - 125) * 0.1)
        c.lineTo(x, y)
      }
      c.stroke()
    }
  })
  return material
}
function cabinTrim(f: Finish) {
  const vinyl = grain('Black vinyl', 0x25242a, 0.428, 52)
  const coal = grain('Charcoal bolsters', 0x373538, 0.444, 57)
  const rug = grain('Loop pile carpet', 0x27242b, 0.905, 91)
  const piping = finish('Seat welting', 0x35353b, 0.058, 0.394)
  const aluminum = finish('Brushed aluminium', 0xdddcda, 0.65, 0.288)
  const rubber = finish('Pedal rubber', 0x17171a, 0.01, 0.78)
  const steel = finish('Seat rails', 0x424349, 0.55, 0.51)
  const fascia = walnut('Rallye • walnut fascia')
  const wood = finish('Hurst walnut grip', 0xffeedc, 0.141, 0.231)
  wood.map = tex(128, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 128, 0)
    g.addColorStop(0, '#622416')
    g.addColorStop(0.49, '#c67533')
    g.addColorStop(1, '#6a2f1a')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 256)
    for (let i = -12; i < 152; i += 1.7) {
      c.beginPath()
      for (let y = 0; y < 258; y += 3)
        c.lineTo(i + 4 * Math.sin(y * 0.053 + i * 0.14) + 3 * Math.sin(y * 0.021 + i * 0.11), y)
      c.strokeStyle = i % 4.2 > 1.73 ? '#510b004d' : '#ffa5682d'
      c.stroke()
    }
  })
  return { ...f, vinyl, coal, rug, piping, aluminum, rubber, steel, fascia, wood }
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

const SWEEP = (PI * 4) / 3
const angleFromRpm = (rpm: number) => SWEEP * (0.5 - Math.min(1, Math.max(0, rpm / 8000)))
function faceArt(name: string) {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = name
  m.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2.56, 2.56)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 101)
    g.addColorStop(0, '#272625')
    g.addColorStop(0.88, '#191a1a')
    g.addColorStop(1, '#090708')
    c.fillStyle = g
    c.fillRect(-101, -101, 202, 202)
    const { print, radial, pivot } = printing(c)
    const ivory = '#f8f5e5'
    const wheat = '#ffd99a'
    if (name === 'Tachometer') {
      for (let i = 0; i <= 80; i++) {
        const a = SWEEP * (i / 80 - 0.5)
        radial(a, i % 5 === 0 ? 78 : 83, 91, i % 5 === 0 ? 2.16 : 1.34, i >= 50 ? scarlet : ivory)
        if (i % 10 === 0) print(String(i), Math.sin(a) * 71, -Math.cos(a) * 71, 11.8, ivory)
      }
      c.beginPath()
      c.arc(0, 0, 91, -PI / 2 - SWEEP / 2, -PI / 2 + SWEEP / 8)
      c.strokeStyle = ivory
      c.lineWidth = 1.4
      c.stroke()
      c.beginPath()
      c.arc(0, 0, 91, -PI / 2 + SWEEP / 8, -PI / 2 + SWEEP / 2)
      c.strokeStyle = scarlet
      c.stroke()
      print('RPM × 100', 0, 71, 10, ivory)
      // The optional in-dial clock has separate hands and a fixed display time.
      c.translate(0, 2)
      for (let i = 0; i < 60; i++) {
        const a = (PI * i) / 30
        radial(a, i % 5 === 0 ? 52 : 56, 59, i % 5 === 0 ? 1.74 : 0.8, ivory)
        if (i % 5 === 0)
          print(String(i === 0 ? 12 : i / 5), 45 * Math.sin(a), -45 * Math.cos(a), 10.5, ivory)
      }
      radial(PI * 0.33, -4, 48, 2.7, ivory)
      radial(-PI * 0.32, -7, 31, 4.3, ivory)
      c.translate(0, -2)
    } else if (name === 'Speedometer') {
      for (let i = 0; i <= 75; i++) {
        const a = SWEEP * (i / 75 - 0.5)
        radial(a, i % 5 === 0 ? 79 : 83, 90, i % 5 === 0 ? 2.5 : 1.3, wheat)
        if (i % 5 === 0) print(String(i * 2), 66 * Math.sin(a), -66 * Math.cos(a), 11.5, wheat)
      }
      c.fillStyle = '#06060a'
      c.fillRect(-36, 42, 72, 17)
      c.fillStyle = ivory
      c.fillRect(24, 42, 12, 17)
      for (let i = 0; i < 6; i++)
        print('174268'[i], -30 + i * 12, 51, 11, i === 5 ? '#26211e' : ivory)
      print('M  P  H', 0, 72, 10, wheat)
      radial(-SWEEP / 2, -7, 82, 3.3, ivory)
      pivot()
    } else {
      const [label, min, max, a] = (
        {
          Fuel: ['FUEL', 'E', 'F', 0.812],
          Temperature: ['TEMPERATURE', 'C', 'H', 0.46],
          Oil: ['OIL', 'L', 'H', 0.621],
          Alternator: ['ALT', '−', '+', 0.58],
        } as Record<string, [string, string, string, number]>
      )[name]
      print(label, 0, 29, label.length > 6 ? 14 : 18, wheat)
      c.translate(0, 48)
      c.beginPath()
      c.arc(0, 0, 98, -PI / 2 - 0.66, -PI / 2 + 0.66)
      c.strokeStyle = wheat
      c.lineWidth = 3
      c.stroke()
      for (let i = 0; i < 9; i++) radial((i - 4) * 0.16, 96, i % 2 === 0 ? 110 : 102, 2.92, wheat)
      print(min, -67, -72, 20, wheat)
      print(max, 67, -72, 20, wheat)
      radial((a - 0.5) * 1.28, -6, 103, 5, scarlet)
      pivot()
    }
  })
  return m
}

function cluster(dash: T.Group, f: Trim) {
  const { block, disk, ring } = tools(dash)
  const { chrome, dark, vinyl, aluminum, seal, fascia } = f
  const left = -0.346
  block(aluminum, [left, 0, -0.012], [0.785, 0.174, 0.029], 0.012)
  block(fascia, [left, 0, -0.007], [0.781, 0.168, 0.031], 0.01)
  function dial(name: string, x: number, y: number, r: number) {
    const d = r > 0.034 ? 0.012 : 0.009
    disk(dark, [x, y, 0.011], r + 0.007, 0.011, 48)
    disk(seal, [x, y, 0.013], r + 0.001, 0.009, 48)
    ring(aluminum, [x, y, 0.017], r + 0.003, 0.0027, 48)
    ring(chrome, [x, y, 0.017], r + 0.006, 0.0014, 48)
    ring(dark, [x, y, 0.019], r, 0.0017, 48)
    add(dash, name, new T.CircleGeometry(r, 60), faceArt(name), x, y, 0.018)
    if (r > 0.034) disk(seal, [x, y, 0.022], d / 2, 0.004, 20)
  }
  const tx = -0.518
  dial('Tachometer', tx, 0.002, 0.054)
  dial('Speedometer', -0.378, 0.002, 0.054)
  for (const [i, name] of ['Fuel', 'Temperature', 'Oil', 'Alternator'].entries())
    dial(name, -0.265 + 0.077 * i, 0.032, 0.028)
  const needleMaterial = new T.MeshBasicMaterial({ color: 0xff6537, toneMapped: false })
  needleMaterial.name = 'Tachometer needle'
  const shape = new T.Shape()
  shape.moveTo(-0.00152, -0.013)
  shape.lineTo(0.00152, -0.013)
  shape.lineTo(0.00062, 0.051)
  shape.lineTo(-0.00062, 0.051)
  shape.closePath()
  const needle = add(
    dash,
    needleMaterial.name,
    new T.ShapeGeometry(shape),
    needleMaterial,
    tx,
    0.002,
    0.0247,
  )
  needle.userData.dynamic = true
  disk(vinyl, [tx, 0.002, 0.025], 0.006, 0.004)
  disk(chrome, [tx, 0.002, 0.028], 0.0021, 0.002)
  for (const x of [-0.616, -0.45, -0.299, 0.012]) {
    disk(chrome, [x, 0.068, 0.01], 0.0053, 0.003, 20)
    disk(seal, [x, 0.068, 0.012], 0.0032, 0.003, 16)
  }
  const red = finish('Brake warning', 0x971813, 0.12, 0.22)
  block(aluminum, [-0.699, -0.036, 0.012], [0.04, 0.05, 0.006], 0.002)
  block(red, [-0.699, -0.036, 0.017], [0.032, 0.042, 0.008], 0.003)
  for (const [x, y, label] of [
    [-0.697, 0.033, 'LIGHTS'],
    [-0.653, 0.033, 'DIMMER'],
    [-0.11, -0.034, 'WIPER'],
    [-0.032, -0.034, 'WASH'],
  ] as const) {
    block(aluminum, [x, y, 0.009], [0.036, 0.044, 0.011], 0.002)
    block(seal, [x, y, 0.015], [0.033, 0.041, 0.009], 0.002)
    block(chrome, [x, y, 0.022], [0.021, 0.023, 0.014], 0.002).rotation.x = -0.386
    block(f.steel, [x, y, 0.029], [0.015, 0.015, 0.006], 0.001).rotation.x = -0.386
    legend(dash, label, [0.035, 0.011], [x, y - 0.026, 0.01], (c) =>
      printing(c).print(label, 256, 128, 133, '#dac49f'),
    )
  }
  return (rpm: number) => {
    needle.rotation.z = angleFromRpm(rpm)
  }
}
function radio(g: T.Group, f: Trim) {
  const { block, ring, disk } = tools(g)
  const { dark, vinyl, chrome, aluminum, seal } = f
  block(f.fascia, [0.174, 0.004, -0.021], [0.255, 0.134, 0.043], 0.016)
  block(aluminum, [0.165, 0.009, 0.002], [0.225, 0.071, 0.006], 0.002)
  block(dark, [0.165, 0.009, 0.006], [0.219, 0.065, 0.006], 0.002)
  for (const x of [0.086, 0.244]) {
    disk(chrome, [x, 0.012, 0.015], 0.021, 0.022, 32)
    disk(vinyl, [x, 0.012, 0.021], 0.019, 0.019, 32)
    ring(aluminum, [x, 0.012, 0.03], 0.015, 0.001, 28)
    disk(seal, [x, 0.012, 0.03], 0.013, 0.002, 22)
  }
  block(f.steel, [0.165, 0.016, 0.01], [0.122, 0.037, 0.005], 0.001)
  legend(g, 'AM radio', [0.114, 0.027], [0.165, 0.016, 0.014], (c) => {
    c.fillStyle = '#201d18'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    for (let i = 0; i < 6; i++)
      print(['5', '7', '9', '11', '13', '16'][i], 54 + 80 * i, 115, 73, '#ebca87')
    c.fillStyle = '#e8e0bc'
    c.fillRect(19, 173, 476, 7)
    c.fillStyle = '#ea4118'
    c.fillRect(109, 26, 9, 182)
  })
  for (let i = 0; i < 5; i++)
    block(f.steel, [0.118 + 0.0235 * i, -0.011, 0.017], [0.021, 0.011, 0.018], 0.001)
  block(chrome, [0.165, 0.062, 0.006], [0.208, 0.023, 0.01], 0.001)
  block(seal, [0.165, 0.062, 0.012], [0.203, 0.018, 0.006])
  legend(g, 'Climate levers', [0.19, 0.015], [0.165, 0.062, 0.016], (c) =>
    printing(c).print('HEAT                DEF                  FAN', 256, 130, 75, '#f8debf'),
  )
  for (const x of [0.078, 0.237]) block(aluminum, [x, 0.063, 0.024], [0.023, 0.014, 0.028], 0.002)
}
function dashboard(g: T.Group, f: Trim) {
  const { block } = tools(g)
  const { vinyl, seal, dark, chrome, rubber } = f
  block(vinyl, [-0.595, 0.728, 0], [0.304, 0.276, 1.58], 0.046)
  block(seal, [-0.687, 0.538, 0], [0.078, 0.557, 1.54], 0.025)
  block(dark, [-0.55, 0.628, 0], [0.22, 0.135, 1.57], 0.032)
  // The leading roll of the pad makes a sun shade across the entire binnacle.
  const pad = (u: number, v: number) => {
    const a = PI * (1.22 * v - 0.55)
    const z = 2 * u - 1
    return V(
      -0.411 + 0.047 * Math.cos(a) - 0.033 * z ** 4,
      0.909 + 0.035 * Math.sin(a) - 0.012 * z ** 4,
      z * 0.795,
    )
  }
  patch(g, 'Dash brow', vinyl, 56, 22, pad)
  patch(g, 'Dash pad', vinyl, 56, 12, (u, v) =>
    pad(u, 1).lerp(V(-0.778 + 0.173 * (2 * u - 1) ** 2, 0.925, (2 * u - 1) * 0.795), v),
  )
  patch(g, 'Brow underside', seal, 36, 3, (u, v) => pad(u, 0).add(V(-v * 0.079, 0, 0)))
  for (const end of [0, 1]) {
    const q = end * 2 - 1
    patch(g, 'Dash end cap', vinyl, 24, 6, (u, v) =>
      pad(end, u).lerp(V(-0.446, 0.908, q * 0.795), v),
    )
    patch(g, 'Dash pad return', vinyl, 20, 4, (u, v) =>
      pad(end, 1)
        .lerp(V(-0.605, 0.925, q * 0.795), u)
        .add(V(0, -0.09 * v, 0)),
    )
    block(dark, [-0.535, 0.839, q * 0.77], [0.191, 0.1, 0.041], 0.012)
  }
  block(vinyl, [-0.543, 0.936, 0], [0.13, 0.011, 0.136], 0.005)
  for (let i = -8; i < 9; i++) block(rubber, [-0.543, 0.942, i * 0.006], [0.116, 0.003, 0.003])
  for (const s of [-1, 1]) block(seal, [-0.612, 0.932, s * 0.466], [0.028, 0.011, 0.264], 0.002)
  const fascia = mounted(g, 'Dashboard', [-0.428, 0.791, 0], 0.155)
  const setDisplay = cluster(fascia, f)
  radio(fascia, f)
  const fa = tools(fascia)
  fa.block(dark, [0.517, 0.003, -0.012], [0.478, 0.14, 0.044], 0.018)
  fa.block(f.fascia, [0.518, 0.002, 0.003], [0.457, 0.127, 0.045], 0.019)
  fa.block(chrome, [0.514, -0.003, 0.029], [0.451, 0.003, 0.003])
  fa.disk(chrome, [0.532, -0.002, 0.033], 0.016, 0.015, 32)
  fa.disk(dark, [0.532, -0.002, 0.044], 0.011, 0.008)
  fa.block(chrome, [0.532, -0.002, 0.048], [0.012, 0.002, 0.002])
  fa.block(seal, [0.456, -0.13, -0.006], [0.507, 0.083, 0.011], 0.004)
  fa.block(vinyl, [0.456, -0.13, 0.001], [0.495, 0.079, 0.013], 0.006)
  for (let i = 0; i < 3; i++)
    fa.block(rubber, [0.377, -0.111 - i * 0.003, 0.01], [0.067, 0.002, 0.005])
  legend(fascia, 'Charger • glovebox script', [0.129, 0.03], [0.643, 0.029, 0.027], (c) => {
    c.clearRect(0, 0, 512, 256)
    c.scale(1, 1.65)
    c.font = 'italic bold 117px Georgia,serif'
    c.fillStyle = '#231914'
    c.fillText('Charger', 12, 117, 388)
    c.fillStyle = '#f9ead0'
    c.fillText('Charger', 8, 109, 388)
    c.fillRect(10, 118, 390, 4)
    c.font = 'italic 900 85px Arial'
    c.fillStyle = '#360a08'
    c.fillText('R/T', 411, 112, 98)
    c.fillStyle = '#ff3829'
    c.fillText('R/T', 409, 104, 98)
  }).material.alphaTest = 0.35

  return setDisplay
}

function steering(f: Trim) {
  const column = new T.Group(),
    wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { vinyl, dark, seal, chrome, aluminum } = f
  const c = tools(column)
  const grip = walnut('R/T • wood steering rim')
  const horn = grain('Horn pad', 0x262426, 0.455, 103)
  c.disk(dark, [0, 0, -0.176], 0.039, 0.292, 36)
  c.disk(vinyl, [0, 0, -0.092], 0.05, 0.091, 34)
  c.disk(seal, [0, 0, -0.078], 0.053, 0.007, 34)
  c.disk(f.steel, [0, 0, -0.041], 0.04, 0.016, 30)
  c.ring(vinyl, [0, 0, -0.034], 0.046, 0.003, 36)
  c.line(chrome, 0.0048, [
    [-0.036, 0.003, -0.084],
    [-0.09, 0.015, -0.071],
    [-0.154, 0.019, -0.069],
  ])
  c.line(dark, 0.0068, [
    [-0.132, 0.017, -0.07],
    [-0.166, 0.022, -0.067],
  ])
  const lock = c.disk(chrome, [0.048, 0.021, -0.082], 0.016, 0.027)
  lock.rotation.y = 0.982
  c.disk(dark, [0.066, 0.02, -0.071], 0.012, 0.01).rotation.y = 0.982
  c.block(chrome, [0.071, 0.024, -0.065], [0.002, 0.014, 0.003])
  const stock = new T.Group()
  stock.name = 'Charger • three spoke wheel'
  wheel.add(stock)
  const { disk, ring, line } = tools(stock)
  ring(grip, [0, 0, -0.019], 0.183, 0.0102, 118)
  for (let i = 0; i < 29; i++) {
    const a = (i * PI * 2) / 29
    oval(
      stock,
      'Wheel grip',
      f.wood,
      V(0.183 * Math.cos(a), 0.183 * Math.sin(a), -0.024),
      0.009,
      0.009,
      0.0077,
      10,
    )
  }
  for (const a of [0, 1, 2, 3]) {
    const t = PI * 0.5 * a + 0.274
    const thin = ring(
      f.steel,
      [0.183 * Math.cos(t), 0.183 * Math.sin(t), -0.019],
      0.0102,
      0.00055,
      22,
    )
    thin.quaternion.setFromUnitVectors(V(0, 0, 1), V(-Math.sin(t), Math.cos(t), 0))
  }
  line(
    aluminum,
    0.0026,
    Array.from({ length: 46 }, (_, i) => {
      const a = PI - 0.222 + ((PI + 0.444) * i) / 45
      return [0.127 * Math.cos(a), 0.127 * Math.sin(a), 0.0005] as XYZ
    }),
    72,
  )
  for (const angle of [PI - 0.238, 0.238, -PI / 2]) {
    const radial = (r: number, w: number, z: number) =>
      V(r * Math.cos(angle) - w * Math.sin(angle), r * Math.sin(angle) + w * Math.cos(angle), z)
    const a = radial(0.119, 0, -0.004)
    const b = radial(0.179, 0, -0.019)
    add(
      stock,
      'Spoke',
      new RoundedBoxGeometry(0.07, 0.018, 0.009, 1, 0.002),
      aluminum,
      ...a.clone().lerp(b, 0.52).toArray(),
    ).rotation.set(0, 0.221, angle, 'ZYX')
    const edge = (t: number, s: number, d = 0) => {
      const r = 0.023 + 0.11 * t
      return radial(r, s * (0.012 + 0.023 * (1 - t) ** 2 - d), 0.019 - 0.012 * t)
    }
    patch(stock, 'Horn pad spoke', horn, 24, 10, (u, v) =>
      edge(u, 2 * v - 1).add(V(0, 0, 0.0026 * Math.sin(PI * v))),
    )
    for (const side of [-1, 1]) {
      patch(stock, 'Spoke side', dark, 20, 5, (u, v) => edge(u, side).add(V(0, 0, -0.016 * v)))
      sweep(stock, 'Horn pad bead', seal, 0.0017, (t) => edge(t, side, 0.001), 22)
      sweep(stock, 'Horn pad relief', grip, 0.0009, (t) => edge(t, side, 0.003), 22)
    }
    patch(stock, 'Spoke return', dark, 9, 3, (u, v) => edge(1, 2 * u - 1).add(V(0, 0, -0.016 * v)))
    patch(stock, 'Spoke underside', vinyl, 12, 4, (u, v) => edge(u, 2 * v - 1).add(V(0, 0, -0.016)))
  }
  disk(horn, [0, 0, 0.009], 0.041, 0.022, 40)
  disk(seal, [0, 0, 0.019], 0.0197, 0.004, 40)
  ring(aluminum, [0, 0, 0.022], 0.017, 0.0015, 44)
  const button = new T.MeshBasicMaterial({ toneMapped: false })
  button.name = 'Dodge • Fratzog'
  button.map = tex(256, 256, (c) => {
    c.translate(128, 128)
    c.fillStyle = '#171313'
    c.fillRect(-128, -128, 256, 256)
    c.strokeStyle = '#f6e0b5'
    c.lineWidth = 3.8
    c.beginPath()
    c.arc(0, 0, 118, 0, 2 * PI)
    c.stroke()
    c.save()
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.moveTo(-2, -100)
      c.lineTo(-13, -17)
      c.lineTo(-88, 48)
      c.lineTo(-41, -11)
      c.closePath()
      c.strokeStyle = '#f3dda9'
      c.lineWidth = 2.4
      c.fillStyle = '#ff4123'
      c.fill()
      c.stroke()
      c.rotate((PI * 2) / 3)
    }
    c.restore()
    printing(c).print('D O D G E', 0, 76, 26, '#fff2ce')
  })
  add(stock, button.name, new T.CircleGeometry(0.0167, 42), button, 0, 0, 0.023)
  const sport = dragWheel(f)
  wheel.add(sport)
  return { column, wheel, stock, sport }
}

function dragWheel(f: Trim) {
  const wheel = new T.Group()
  wheel.name = 'Toretto • sport wheel'
  const { ring, disk } = tools(wheel)
  const leather = grain('Toretto • wheel leather', 0x242327, 0.391, 54)
  const alloy = finish('Toretto • drilled spokes', 0xcacbd0, 0.712, 0.29)
  ring(leather, [0, 0, -0.019], 0.161, 0.0156, 96)
  ring(f.dark, [0, 0, -0.008], 0.1508, 0.0016, 80)
  for (const angle of [PI - 0.069, 0.069, -PI / 2]) {
    const spoke = new T.Shape()
    spoke.moveTo(0.018, -0.026)
    spoke.bezierCurveTo(0.051, -0.018, 0.129, -0.016, 0.16, -0.022)
    spoke.lineTo(0.16, 0.022)
    spoke.bezierCurveTo(0.129, 0.016, 0.051, 0.018, 0.018, 0.026)
    spoke.closePath()
    for (const [x, r] of [
      [0.061, 0.0126],
      [0.097, 0.0108],
      [0.127, 0.0083],
    ]) {
      const hole = new T.Path()
      hole.absarc(x, 0, r, 0, PI * 2, true)
      spoke.holes.push(hole)
    }
    const section = new T.ExtrudeGeometry(spoke, {
      depth: 0.0036,
      curveSegments: 16,
      bevelSize: 0.00085,
      bevelThickness: 0.00085,
      bevelSegments: 1,
    })
    const mount = add(wheel, 'Slotted spoke', section, alloy, 0, 0, 0.007)
    mount.rotation.set(0, 0.176, angle, 'ZYX')
    for (const q of [-1, 1]) {
      const t = angle + 0.16 * q
      ring(
        f.steel,
        [0.161 * Math.cos(t), 0.161 * Math.sin(t), -0.019],
        0.0157,
        0.0012,
        22,
      ).quaternion.setFromUnitVectors(V(0, 0, 1), V(-Math.sin(t), Math.cos(t), 0))
    }
  }
  disk(f.seal, [0, 0, -0.018], 0.046, 0.04, 40)
  disk(f.chrome, [0, 0, 0.002], 0.046, 0.009, 48)
  disk(f.vinyl, [0, 0, 0.007], 0.039, 0.014, 48)
  disk(alloy, [0, 0, 0.011], 0.034, 0.01, 48)
  disk(f.seal, [0, 0, 0.015], 0.023, 0.012, 48)
  ring(f.chrome, [0, 0, 0.021], 0.022, 0.0018, 40)
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    disk(f.dark, [0.029 * Math.sin(a), 0.029 * Math.cos(a), 0.017], 0.0034, 0.002, 16)
    disk(f.chrome, [0.029 * Math.sin(a), 0.029 * Math.cos(a), 0.018], 0.0025, 0.002, 6)
  }
  const badge = legend(wheel, 'Toretto • steering emblem', [0.033, 0.019], [0, 0, 0.0212], (c) => {
    c.font = 'italic 900 198px Arial'
    c.fillStyle = '#edeceb'
    c.fillText('R/T', 57, 196, 402)
    c.fillStyle = '#ed371f'
    c.fillRect(51, 219, 410, 12)
  })
  badge.material.alphaTest = 0.46
  return wheel
}

function shifter(g: T.Group, f: Trim) {
  const { dark, aluminum, chrome, rubber, wood, seal } = f
  const { block, disk, line } = tools(g)
  const ovalRing = (t: number, y: number, s: number, w: number) =>
    V(0.017 + s * Math.cos(2 * PI * t), y, 0.046 + w * Math.sin(2 * PI * t))
  block(f.rug, [0.133, 0.272, 0.019], [0.626, 0.135, 0.334], 0.057)
  block(aluminum, [0.017, 0.336, 0.046], [0.224, 0.014, 0.187], 0.007)
  block(seal, [0.017, 0.343, 0.046], [0.212, 0.012, 0.174], 0.006)
  // Accordion gaiter gets smaller on each step toward the stem.
  const radii = [
    [0, 0.097, 0.079],
    [0.008, 0.099, 0.081],
    [0.016, 0.069, 0.058],
    [0.023, 0.083, 0.069],
    [0.031, 0.057, 0.047],
    [0.038, 0.065, 0.055],
    [0.047, 0.045, 0.035],
    [0.053, 0.051, 0.043],
    [0.063, 0.032, 0.029],
    [0.071, 0.036, 0.031],
    [0.079, 0.021, 0.018],
    [0.088, 0.018, 0.016],
  ]
  patch(g, 'Shift boot', rubber, 54, 51, (u, v) =>
    ovalRing(u, 0.345 + v * 0.088, spline(radii, v * 0.088), spline(radii, v * 0.088, 2)),
  )
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      disk(chrome, [0.017 + s * 0.1, 0.344, 0.046 + t * 0.081], 0.004, 0.005, 12).rotation.x =
        PI / 2
  const centreline = [
    [0.401, 0.017, 0.046, 0.013],
    [0.443, 0.017, 0.048, 0.012],
    [0.485, 0.004, 0.057, 0.011],
    [0.512, -0.044, 0.063, 0.011],
    [0.539, -0.073, 0.075, 0.012],
    [0.566, -0.079, 0.082, 0.013],
    [0.597, -0.078, 0.084, 0.011],
    [0.634, -0.07, 0.086, 0.011],
    [0.659, -0.066, 0.089, 0.017],
    [0.679, -0.072, 0.089, 0.022],
    [0.691, -0.08, 0.089, 0.014],
  ]
  const axis = (y: number) => V(spline(centreline, y), y, spline(centreline, y, 2))
  const handle = (t: number, r: number) =>
    axis(0.401 + 0.29 * r).add(
      V(
        Math.cos(t * 2 * PI) * spline(centreline, 0.401 + 0.29 * r, 3),
        0,
        0.006 * Math.sin(2 * PI * t),
      ),
    )
  patch(g, 'Pistol grip stalk', chrome, 40, 48, handle)
  const slabs = [
    [0.561, -0.064, 0.011, 0.014],
    [0.572, -0.074, 0.018, 0.018],
    [0.595, -0.08, 0.018, 0.019],
    [0.63, -0.075, 0.021, 0.019],
    [0.662, -0.064, 0.025, 0.021],
    [0.678, -0.07, 0.03, 0.02],
    [0.686, -0.078, 0.023, 0.015],
  ]
  for (const s of [-1, 1]) {
    const grip = (t: number, v: number) => {
      const y = 0.561 + 0.125 * v
      const x =
        spline(slabs, y) + Math.cos(t * PI) * (spline(slabs, y, 2) + 0.002 * Math.cos(v * PI * 8))
      const z = s * (0.005 + spline(slabs, y, 3) * Math.sin(t * PI) ** 0.49)
      return V(x, y, spline(centreline, y, 2) + z)
    }
    patch(g, 'Walnut scale', wood, 16, 45, grip)
    for (const t of [0, 1]) sweep(g, 'Grip edge', chrome, 0.0032, (u) => grip(t, u), 31)
    for (const t of [0.124, 0.44, 0.83]) {
      const p = grip(0.501, t)
      disk(chrome, [p.x, p.y, p.z], 0.0032, 0.003, 17)
    }
  }
  const cap = mounted(g, 'Hurst knob', [-0.073, 0.686, 0.089], 1.186)
  const cr = tools(cap)
  cr.disk(aluminum, [0, 0, 0], 0.021, 0.013, 34)
  const top = legend(cap, '4-speed pattern', [0.029, 0.026], [0, 0, 0.007], (c) => {
    c.fillStyle = '#171412'
    c.fillRect(0, 0, 512, 256)
    const { print } = printing(c)
    for (const [i, key] of ['R', '1', '3'].entries()) print(key, 108 + i * 141, 41, 66)
    print('2', 249, 210, 66)
    print('4', 390, 210, 66)
    c.fillStyle = '#fcf7ca'
    c.fillRect(104, 125, 291, 7)
    for (let i = 0; i < 3; i++) c.fillRect(104 + 141 * i, 76, 9, i === 0 ? 55 : 102)
  })
  top.renderOrder = 1
  cr.ring(chrome, [0, 0, 0.009], 0.02, 0.002, 32)
  line(dark, 0.0033, [
    [0.015, 0.402, 0.038],
    [0.01, 0.425, 0.039],
    [0.011, 0.429, 0.056],
  ])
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
    [0.406, 0.378, 0.477, 0.139, 0.206],
    [0.423, 0.322, 0.497, 0.159, 0.238],
    [0.458, 0.31, 0.515, 0.17, 0.257],
    [0.527, 0.316, 0.535, 0.177, 0.261],
    [0.677, 0.36, 0.576, 0.179, 0.252],
    [0.832, 0.414, 0.604, 0.177, 0.231],
    [0.949, 0.457, 0.625, 0.162, 0.214],
    [1.024, 0.472, 0.642, 0.15, 0.207],
    [1.112, 0.504, 0.64, 0.142, 0.184],
    [1.147, 0.526, 0.626, 0.127, 0.172],
    [1.166, 0.551, 0.603, 0.117, 0.147],
    [1.172, 0.567, 0.589, 0.096, 0.114],
  ]
  const section = (u: number, v: number) => {
    const y = mix(0.406, 1.172, v)
    const w = spline(back, y, 4)
    const a = 2 * PI * u
    const sn = Math.sin(a),
      cs = Math.cos(a)
    const p = Math.sign(sn) * Math.abs(sn) ** 0.54
    const t = 0.5 + 0.5 * Math.sign(cs) * Math.abs(cs) ** 0.53
    const b = spline(back, y),
      d = spline(back, y, 2)
    const hug = 0.032 * smooth(0.45, 0.542, y) * smooth(1.04, 0.937, y) * (1 - t)
    return V(mix(b, d, t) - hug * p * p, y, z + w * p)
  }
  patch(g, 'Seat back', vinyl, 52, 39, section)
  for (const j of [0, 1])
    patch(g, 'Foam cap', vinyl, 21, 4, (u, v) =>
      section(0.5 * u, j).lerp(section(1 - 0.5 * u, j), v),
    )
  // Pleats are raised toward the seated occupant.
  const face = (u: number, v: number) => {
    const a = u * 2 - 1,
      y = 0.445 + 0.576 * v,
      p = spline(back, y, 3)
    const curve = 0.005 + 0.018 * smooth(0.97, 0.75, y) * a * a
    const depth = 0.0049 * Math.abs(Math.sin(u * 6 * PI)) ** 0.6 + 0.006 * Math.sin(PI * v)
    return V(spline(back, y) - curve - depth, y, z + p * a)
  }
  patch(g, 'Ribbed backrest', vinyl, 48, 21, face)
  edgeBinding(g, piping, face, 0.0023)
  for (let i = 1; i < 6; i++) sweep(g, 'Seat stitch', rubber, 0.0012, (v) => face(i / 6, v), 19)
  for (const side of [-1, 1]) {
    const shoulder = (u: number, v: number) => {
      const y = 0.445 + 0.576 * v,
        a = side === 1 ? 1 : 0
      const angle = side === 1 ? 0.319 : 0.681
      const p = face(a, v).lerp(section(angle, (y - 0.406) / 0.766), u)
      return p.add(
        V(-0.026 * Math.sin(PI * u) * Math.sin(PI * v), 0, 0.006 * side * Math.sin(PI * u)),
      )
    }
    patch(g, 'Bucket bolster', vinyl, 12, 23, shoulder)
    sweep(g, 'Edge cord', piping, 0.003, (t) => shoulder(1, t), 24)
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
    const y =
      spline(cushion, x, 2) + 0.003 + 0.009 * a * a + 0.005 * Math.abs(Math.sin(PI * 6 * u)) ** 0.5
    return V(x, y, z + spline(cushion, x, 3) * a)
  }
  patch(g, 'Ribbed squab', vinyl, 48, 18, pad)
  edgeBinding(g, piping, pad, 0.0024)
  for (let i = 1; i < 6; i++) sweep(g, 'Stitch', rubber, 0.0015, (t) => pad(i / 6, t), 16)
  for (const s of [-1, 1]) {
    const side = (u: number, v: number) => {
      const p = pad(s > 0 ? 1 : 0, v)
      return p
        .lerp(base(s > 0 ? 0.166 : 0.834, (p.x + 0.099) / 0.557), u)
        .add(V(0, 0.03 * Math.sin(PI * u) * Math.sin(PI * v), 0))
    }
    patch(g, 'Cushion bolster', vinyl, 12, 17, side)
    for (const v of [0, 1]) {
      patch(g, 'Pad binding', vinyl, 11, 2, (u, t) => side(u, v).add(V(0, -0.051 * t, 0)))
      if (s === 1) {
        patch(g, 'Pleat return', vinyl, 22, 2, (u, t) => pad(u, v).add(V(0, -0.031 * t, 0)))
        patch(g, 'Backrest return', vinyl, 24, 2, (u, t) => face(u, v).add(V(0.072 * t, 0, 0)))
      }
      patch(g, 'Shoulder return', vinyl, 12, 2, (u, t) => {
        const y = 0.445 + 0.576 * v
        const b = face(s > 0 ? 1 : 0, v).lerp(
          section(s > 0 ? 0.319 : 0.681, (y - 0.406) / 0.766),
          u,
        )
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
    for (const x of [0.018, 0.351])
      block(steel, [x, 0.297, z + s * 0.178], [0.066, 0.078, 0.044], 0.009)
    line(steel, 0.016, [
      [0.211, 0.306, z + s * 0.248],
      [0.322, 0.329, z + s * 0.248],
      [0.416, 0.369, z + s * 0.248],
      [0.46, 0.484, z + s * 0.248],
    ])
    disk(chrome, [0.39, 0.389, z + s * 0.253], 0.018, 0.031)
    disk(dark, [0.39, 0.389, z + s * 0.27], 0.013, 0.006)
    disk(chrome, [0.444, 0.467, z + s * 0.249], 0.008, 0.037)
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
  const buckle = V(0.258, 0.441, z - 0.294 * Math.sign(z))
  block(steel, [buckle.x, buckle.y - 0.064, buckle.z], [0.039, 0.112, 0.014], 0.003)
  block(rubber, buckle.toArray(), [0.057, 0.062, 0.027], 0.006, 0.084)
  block(steel, [buckle.x, buckle.y + 0.031, buckle.z], [0.034, 0.004, 0.014], 0.001)
}

function rear(g: T.Group, f: Trim) {
  const { block, disk } = tools(g)
  const { vinyl, rug, piping, chrome, steel, dark } = f
  block(rug, [0.933, 0.307, 0], [0.443, 0.148, 1.429], 0.028)
  block(vinyl, [0.927, 0.403, 0], [0.51, 0.123, 1.414], 0.042, -0.11)
  block(vinyl, [1.128, 0.662, 0], [0.144, 0.507, 1.357], 0.042, -0.226)
  for (const side of [-1, 1]) {
    const z = side * 0.385
    const face = (u: number, v: number) => {
      const y = 0.456 + 0.431 * v
      return V(
        0.994 + 0.101 * v - 0.013 * Math.sin(PI * v) - 0.011 * Math.abs(Math.sin(u * PI * 7)),
        y,
        z + 0.492 * (u - 0.5),
      )
    }
    const base = (u: number, v: number) =>
      V(
        0.72 + 0.335 * v,
        0.496 - 0.039 * v + 0.01 * Math.abs(Math.sin(u * PI * 7)),
        z + 0.492 * (u - 0.5),
      )
    patch(g, 'Rear squab', vinyl, 49, 10, base)
    patch(g, 'Rear cushion', vinyl, 49, 11, face)
    for (const fn of [base, face]) {
      edgeBinding(g, piping, fn, 0.0026)
      for (const t of [0, 1]) {
        const loop = (u: number, v: number) =>
          fn(u, t).add(fn === face ? V(v * 0.041, 0, 0) : V(0, -0.047 * v, 0))
        patch(g, 'Rear binding', vinyl, 32, 2, loop)
      }
    }
    block(dark, [0.835, 0.625, 0.778 * side], [0.607, 0.574, 0.096], 0.038)
    block(vinyl, [0.825, 0.565, 0.723 * side], [0.459, 0.085, 0.086], 0.026)
    block(chrome, [0.752, 0.508, 0.692 * side], [0.195, 0.012, 0.023], 0.004)
    disk(steel, [0.654, 0.703, 0.722 * side], 0.025, 0.061)
  }
}

function pedalBox(g: T.Group, f: Trim, manual: T.Group) {
  const { block, disk } = tools(g)
  const { steel, rug, dark, rubber, chrome } = f
  for (const s of [-1, 1]) {
    block(rug, [-0.127, 0.261, s * 0.77], [1.269, 0.102, 0.061], 0.017)
    block(rubber, [-0.127, 0.296, s * 0.805], [1.278, 0.054, 0.029], 0.006)
    block(rubber, [-0.554, 0.442, s * 0.764], [0.237, 0.413, 0.066], 0.018)
    block(steel, [-0.119, 0.306, s * 0.795], [1.198, 0.008, 0.048], 0.003)
  }
  block(rug, [0.201, 0.211, 0], [1.792, 0.035, 1.608], 0.017)
  block(rug, [-0.601, 0.428, 0], [0.057, 0.451, 1.517], 0.015)
  block(rug, [-0.323, 0.231, 0.414], [0.471, 0.015, 0.536], 0.006)
  block(rug, [-0.323, 0.231, -0.414], [0.471, 0.015, 0.536], 0.006)
  for (let i = -9; i <= 9; i++)
    block(rubber, [-0.251, 0.24, 0.417 + 0.021 * i], [0.183, 0.003, 0.005])
  for (const [x, y, z, w, h] of [
    [-0.446, 0.334, 0.523, 0.105, 0.069],
    [-0.451, 0.339, 0.396, 0.105, 0.069],
    [-0.471, 0.316, 0.269, 0.049, 0.162],
    [-0.521, 0.385, 0.652, 0.067, 0.044],
  ]) {
    const pedal = tools(z === 0.523 ? manual : g)
    pedal.line(steel, 0.012, [
      [x, y, z],
      [x - 0.018, y + 0.077, z],
      [x - 0.105, 0.565, z],
    ])
    pedal.block(chrome, [x, y, z], [0.014, h, w], 0.005, 0.32)
    pedal.block(rubber, [x + 0.006, y + 0.002, z], [0.012, h - 0.008, w - 0.009], 0.004, 0.32)
    const n = Math.floor((w - 0.012) / 0.009)
    for (let i = 0; i < n; i++)
      pedal.block(
        dark,
        [x + 0.012, y + 0.004, z + 0.009 * (i - (n - 1) / 2)],
        [0.0037, h - 0.013, 0.003],
        0.001,
        0.32,
      )
  }
  disk(chrome, [-0.575, 0.4, 0.678], 0.019, 0.005).rotation.y = PI / 2
  block(steel, [-0.512, 0.486, 0.662], [0.14, 0.009, 0.007])
  block(dark, [-0.439, 0.486, 0.662], [0.021, 0.019, 0.059], 0.005)
}
export function createCabin(body: T.Group, f: Finish, merge?: (assembly: T.Group) => void) {
  const trim = cabinTrim(f)
  const factory = new T.Group()
  const drag = new T.Group()
  factory.name = 'R/T • 4-speed console'
  drag.name = 'Toretto • cockpit'
  body.add(factory, drag)
  pedalBox(body, trim, factory)
  rear(body, trim)
  for (const s of [-1, 1]) bucket(body, trim, s * 0.408)
  const setFactoryRpm = dashboard(body, trim)
  shifter(factory, trim)
  consoleTrim(factory, trim)
  dragShifter(drag, trim)
  rollCage(drag, trim)
  pendant(drag)
  const setDragRpm = dragTach(drag, trim)
  const { column, wheel, stock, sport } = steering(trim)
  for (const assembly of [factory, drag, stock, sport]) {
    merge?.(assembly)
    assembly.userData.dynamic = true
  }
  function setMovie(on: boolean) {
    factory.visible = stock.visible = !on
    drag.visible = sport.visible = on
  }
  function setDisplay(rpm: number) {
    setFactoryRpm(rpm)
    setDragRpm(rpm)
  }
  setDisplay(850)
  setMovie(false)
  return { setDisplay, column, wheel, setMovie }
}

export function createDoorTrim(
  door: T.Group,
  f: Finish,
  s: number,
  doorSurface: (u: number, v: number, s: number) => T.Vector3,
) {
  const { block, line, ring, disk } = tools(door)
  const { chrome, dark, seal } = f
  const card = finish('Door upholstery', 0x212127, 0.046, 0.43)
  const bright = finish('Door brightwork', 0xc4c1bc, 0.68, 0.301)
  const face = (u: number, v: number) => {
    const p = doorSurface(u, v, s)
    return V(p.x + 0.018 * (1 - 2 * u), p.y - 0.015 * v, s * (0.825 - 0.019 * Math.sin(PI * v)))
  }
  patch(door, 'Door card', card, 42, 28, face)
  for (const edge of [0, 1]) {
    patch(door, 'Card edge', dark, 30, 3, (u, v) =>
      face(edge, u).lerp(
        doorSurface(edge, u, s)
          .setZ(s * 0.839)
          .add(V(0.017 * (1 - 2 * edge), 0, 0)),
        v,
      ),
    )
    patch(door, 'Card shell', card, 36, 3, (u, v) =>
      face(u, edge).lerp(doorSurface(u, edge, s).setZ(s * 0.841), v),
    )
  }
  patch(door, 'Satin trim', dark, 41, 7, (u, v) =>
    face(u, 0.777 + 0.223 * v).add(V(0, 0, -s * 0.0019)),
  )
  sweep(
    door,
    'Upper chrome strip',
    chrome,
    0.004,
    (t) => face(t, 0.777).add(V(0, 0, -s * 0.005)),
    34,
  )
  const wood = walnut('R/T • door veneer')
  patch(door, 'Walnut stripe', wood, 35, 6, (u, v) =>
    face(0.055 + 0.88 * u, 0.796 + 0.068 * v).add(V(0, 0, -s * 0.004)),
  )
  for (const t of [0.795, 0.864])
    sweep(
      door,
      'Inlay edge',
      bright,
      0.0018,
      (u) => face(0.055 + 0.88 * u, t).add(V(0, 0, -s * 0.005)),
      35,
    )
  const inset = (t: number, d = 0) => {
    const x = Math.cos(2 * PI * t),
      y = Math.sin(2 * PI * t)
    return face(
      0.5 + 0.431 * Math.sign(x) * Math.abs(x) ** 0.195,
      0.476 + 0.203 * Math.sign(y) * Math.abs(y) ** 0.195,
    ).add(V(0, 0, -s * (d + 0.003)))
  }
  sweep(door, 'Card brightwork', bright, 0.004, (t) => inset(t), 94)
  for (let i = 0; i < 11; i++)
    sweep(
      door,
      'Card rib',
      dark,
      0.002,
      (t) => face(0.096 + i * 0.019, 0.292 + 0.366 * t).add(V(0, 0, -s * 0.002)),
      12,
    )
  block(chrome, [0.019, 0.593, s * 0.793], [0.419, 0.11, 0.032], 0.012)
  block(card, [0.019, 0.594, s * 0.775], [0.397, 0.094, 0.045], 0.018)
  block(dark, [0.028, 0.618, s * 0.733], [0.359, 0.076, 0.083], 0.019)
  block(card, [0.028, 0.639, s * 0.729], [0.355, 0.048, 0.092], 0.022)
  block(bright, [-0.146, 0.607, 0.703 * s], [0.04, 0.052, 0.012], 0.004)
  block(seal, [-0.149, 0.608, 0.696 * s], [0.031, 0.034, 0.01], 0.004)
  line(chrome, 0.007, [
    [-0.148, 0.627, 0.69 * s],
    [-0.127, 0.616, 0.679 * s],
    [-0.071, 0.616, 0.679 * s],
  ])
  const z = 0.797 * s
  ring(chrome, [-0.474, 0.62, z], 0.027, 0.002)
  disk(dark, [-0.474, 0.62, 0.793 * s], 0.024, 0.023)
  disk(bright, [-0.474, 0.62, 0.778 * s], 0.018, 0.017)
  line(chrome, 0.009, [
    [-0.474, 0.62, 0.768 * s],
    [-0.46, 0.628, 0.747 * s],
    [-0.395, 0.656, 0.742 * s],
  ])
  disk(dark, [-0.394, 0.656, 0.727 * s], 0.016, 0.033)
  disk(chrome, [-0.394, 0.656, 0.714 * s], 0.009, 0.008)
  disk(chrome, [-0.531, 0.853, 0.808 * s], 0.023, 0.026)
  line(bright, 0.0055, [
    [-0.531, 0.853, 0.808 * s],
    [-0.507, 0.851, 0.774 * s],
    [-0.466, 0.866, 0.767 * s],
  ])
  disk(dark, [-0.464, 0.866, 0.762 * s], 0.012, 0.019)
  add(
    door,
    'Door lock',
    new T.CylinderGeometry(0.004, 0.004, 0.051, 10),
    chrome,
    0.46,
    0.95,
    s * 0.841,
  )
  oval(door, 'Door lock cap', dark, V(0.46, 0.972, s * 0.841), 0.0072, 0.007, 0.0072, 12)
}

function consoleTrim(g: T.Group, f: Trim) {
  const { block, disk } = tools(g)
  block(f.vinyl, [0.039, 0.277, 0.024], [0.834, 0.112, 0.247], 0.022)
  block(f.chrome, [0.041, 0.333, 0.024], [0.816, 0.015, 0.243], 0.006)
  const panel = walnut('R/T • console veneer')
  block(panel, [0.041, 0.341, 0.024], [0.797, 0.005, 0.234], 0.002)
  block(f.aluminum, [0.017, 0.306, 0.046], [0.224, 0.066, 0.186], 0.006)
  block(f.aluminum, [0.017, 0.343, 0.046], [0.224, 0.006, 0.189], 0.003)
  block(f.seal, [0.017, 0.346, 0.046], [0.207, 0.006, 0.171], 0.002)
  block(f.aluminum, [0.19, 0.345, 0.014], [0.073, 0.007, 0.147], 0.004)
  block(f.steel, [0.19, 0.348, 0.014], [0.065, 0.006, 0.138], 0.003)
  block(f.chrome, [0.159, 0.353, 0.014], [0.007, 0.006, 0.092], 0.001)
  block(f.dark, [0.324, 0.346, 0.009], [0.155, 0.009, 0.193], 0.004)
  block(f.vinyl, [0.324, 0.355, 0.009], [0.15, 0.024, 0.189], 0.008)
  for (const z of [-0.081, 0.1]) {
    for (const x of [-0.333, -0.131, 0.421])
      disk(f.chrome, [x, 0.343, z], 0.004, 0.003, 15).rotation.x = PI / 2
  }
  const script = mounted(g, 'Console R/T', [-0.213, 0.344, 0.024], PI / 2)
  legend(script, 'R/T • console badge', [0.095, 0.031], [0, 0, 0], (c) => {
    c.fillStyle = '#121318'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#fff2dc'
    c.font = 'bold italic 146px Arial'
    c.fillText('DODGE', 25, 177, 274)
    c.fillStyle = '#ff462e'
    c.font = '900 italic 219px Arial'
    c.fillText('R/T', 313, 204, 175)
  })
}
function dragShifter(g: T.Group, f: Trim) {
  const { block, disk, line } = tools(g)
  const satin = finish('Toretto • gated selector', 0xb9bec5, 0.72, 0.281)
  block(f.rug, [0.104, 0.26, 0.009], [0.76, 0.099, 0.266], 0.042)
  block(f.vinyl, [0.023, 0.334, 0.019], [0.314, 0.123, 0.15], 0.014)
  block(satin, [0.023, 0.392, 0.019], [0.307, 0.018, 0.145], 0.008)
  block(f.seal, [0.026, 0.401, 0.018], [0.229, 0.006, 0.059], 0.002)
  block(f.dark, [0.017, 0.403, 0.016], [0.218, 0.003, 0.02], 0.001)
  for (const s of [-1, 1]) {
    for (const x of [-0.11, 0.16])
      disk(f.chrome, [x, 0.402, 0.019 + s * 0.059], 0.006, 0.004, 6).rotation.x = PI / 2
    block(f.chrome, [0.018, 0.405, 0.019 + s * 0.021], [0.206, 0.006, 0.004], 0.001)
  }
  block(satin, [-0.015, 0.487, 0.018], [0.019, 0.196, 0.011], 0.003, 0.163)
  line(f.chrome, 0.005, [
    [0.01, 0.461, 0.018],
    [0.004, 0.524, 0.018],
    [-0.014, 0.562, 0.018],
  ])
  block(f.vinyl, [-0.032, 0.582, 0.018], [0.039, 0.034, 0.124], 0.015, 0.163)
  block(satin, [-0.032, 0.594, 0.018], [0.039, 0.012, 0.119], 0.005, 0.163)
  const red = finish('Toretto • shifter button', 0xcd1c13, 0.3, 0.25)
  disk(f.steel, [-0.022, 0.582, 0.077], 0.011, 0.012, 24)
  disk(red, [-0.022, 0.582, 0.084], 0.008, 0.009, 24)
  const panel = mounted(g, 'Gate positions', [0.032, 0.402, 0.065], PI / 2)
  const indicator = new T.MeshBasicMaterial({ toneMapped: false })
  indicator.name = 'Toretto • shift indicator'
  add(panel, indicator.name, new T.PlaneGeometry(0.025, 0.2), indicator)
  indicator.map = tex(64, 512, (c) => {
    c.fillStyle = '#171920'
    c.fillRect(0, 0, 64, 512)
    for (const [i, s] of [...'PRND21'].entries()) {
      c.fillStyle = i === 0 ? '#ff5422' : '#f4ecd9'
      c.font = 'bold 53px Arial'
      c.fillText(s, 13, 61 + i * 80)
    }
  })
  const tag = mounted(g, 'Drag transmission', [0.18, 0.352, 0.019], 0)
  legend(tag, 'Toretto • shifter badge', [0.077, 0.028], [0, 0, 0], (c) => {
    c.fillStyle = '#fffcf5'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#be1f14'
    c.font = 'italic 900 209px Arial'
    c.fillText('B&M', 27, 203, 456)
  })
}

function rollCage(g: T.Group, f: Trim) {
  const { line, block } = tools(g)
  const tubing = finish('Toretto • roll cage', 0xc2c5cd, 0.81, 0.299)
  const pad = grain('Toretto • roll cage padding', 0x212228, 0.75, 62)
  const loop: XYZ[] = [
    [0.668, 0.242, 0.712],
    [0.71, 0.752, 0.681],
    [0.74, 1.014, 0.65],
    [0.744, 1.142, 0.614],
    [0.748, 1.216, 0.581],
    [0.748, 1.247, 0.531],
    [0.75, 1.263, 0.391],
    [0.75, 1.27, 0.12],
  ]
  const rail = (s: number): XYZ[] => loop.map(([x, y, z]) => [x, y, s * z])
  line(tubing, 0.022, rail(1).concat(rail(-1).reverse()), 91)
  line(tubing, 0.017, [
    [0.726, 0.818, 0.668],
    [0.726, 0.818, -0.668],
  ])
  line(tubing, 0.019, [
    [0.717, 0.584, -0.695],
    [0.749, 1.19, 0.615],
  ])
  for (const s of [-1, 1]) {
    block(f.steel, [0.671, 0.245, 0.712 * s], [0.126, 0.024, 0.09], 0.008)
    line(
      tubing,
      0.021,
      [
        [0.745, 1.23, 0.594 * s],
        [0.32, 1.252, 0.609 * s],
        [-0.092, 1.232, 0.611 * s],
        [-0.177, 1.203, 0.633 * s],
        [-0.361, 1.045, 0.699 * s],
        [-0.471, 0.927, 0.738 * s],
      ],
      45,
    )
    line(tubing, 0.02, [
      [0.747, 1.215, 0.572 * s],
      [1.012, 1.076, 0.508 * s],
      [1.331, 0.89, 0.43 * s],
    ])
    line(
      pad,
      0.026,
      [
        [0.611, 1.24, 0.599 * s],
        [0.337, 1.252, 0.609 * s],
        [0.029, 1.242, 0.608 * s],
      ],
      24,
    )
    for (const x of [0.07, 0.556])
      line(
        f.steel,
        0.027,
        [
          [x, 1.244, 0.605 * s],
          [x + 0.014, 1.244, 0.605 * s],
        ],
        2,
      )
    line(
      pad,
      0.026,
      [
        [0.741, 1.012, 0.651 * s],
        [0.744, 1.14, 0.617 * s],
        [0.747, 1.189, 0.594 * s],
      ],
      18,
    )
  }
  line(
    tubing,
    0.018,
    [
      [-0.123, 1.224, 0.615],
      [-0.153, 1.249, 0.285],
      [-0.16, 1.263, 0],
      [-0.153, 1.249, -0.285],
      [-0.123, 1.224, -0.615],
    ],
    42,
  )
}
function pendant(g: T.Group) {
  // The chain hooks around the mirror support, then hangs clear of the dash.
  const silver = finish('Toretto • silver chain', 0xd2d7dd, 0.86, 0.214)
  const cross = finish('Toretto • cross pendant', 0xe0e2ec, 0.72, 0.2)
  const facets = finish('Toretto • pendant inlay', 0xfeffff, 0.264, 0.16)
  facets.emissive.setHex(0x4e4942)
  const { line } = tools(g)
  for (const s of [-1, 1]) {
    const pts: XYZ[] = [
      [-0.278, 1.257, 0.002 * s],
      [-0.295, 1.246, 0.025 * s],
      [-0.292, 1.207, 0.026 * s],
      [-0.267, 1.155, 0.017 * s],
      [-0.251, 1.087, 0.003 * s],
    ]
    line(silver, 0.00135, pts, 21)
    const curve = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
    for (let j = 0; j < 30; j++) {
      const point = curve.getPointAt(j / 30)
      oval(g, 'Chain bead', silver, point, 0.0019, 0.0027, 0.0019, 8)
    }
  }
  const piece = mounted(g, 'Silver cross', [-0.251, 1.081, 0], 0)
  piece.rotation.y = 1.332
  const { block, ring, disk } = tools(piece)
  ring(silver, [0, 0, 0], 0.005, 0.00164, 22)
  block(cross, [0, -0.043, 0], [0.011, 0.08, 0.006], 0.002)
  for (const s of [-1, 1]) block(cross, [s * 0.016, -0.028, 0], [0.023, 0.011, 0.006], 0.002)
  for (const s of [-1, 1]) {
    block(facets, [0, -0.044, s * 0.00294], [0.0054, 0.072, 0.0011], 0.0004)
    block(facets, [0, -0.028, s * 0.00313], [0.047, 0.0054, 0.0011], 0.0004)
    for (const [x, y] of [
      [0, -0.028],
      [0, -0.077],
      [0, -0.009],
      [0.022, -0.028],
      [-0.022, -0.028],
    ]) {
      disk(cross, [x, y, s * 0.0037], 0.005, 0.0019, 10)
      disk(facets, [x, y, s * 0.0049], 0.003, 0.0014, 8)
    }
  }
}

function dragTach(g: T.Group, f: Trim) {
  const { block, line } = tools(g)
  const shell = finish('Toretto • tach housing', 0x33353a, 0.46, 0.271)
  const dial = mounted(g, 'Drag tach', [-0.433, 1.02, 0.197], 0.092)
  dial.rotation.y = 1.342
  const { disk, ring } = tools(dial)
  block(f.vinyl, [-0.451, 0.944, 0.191], [0.092, 0.013, 0.113], 0.004)
  block(f.chrome, [-0.45, 0.954, 0.191], [0.065, 0.021, 0.061], 0.004)
  line(f.seal, 0.004, [
    [-0.489, 1.01, 0.184],
    [-0.512, 0.997, 0.166],
    [-0.532, 0.935, 0.164],
  ])
  disk(shell, [0, 0, -0.014], 0.062, 0.082, 60)
  disk(f.steel, [0, 0, -0.05], 0.056, 0.025, 60)
  disk(f.vinyl, [0, 0, -0.017], 0.064, 0.015, 60)
  disk(f.chrome, [0, 0, 0.021], 0.067, 0.018, 72)
  disk(f.steel, [0, 0, 0.029], 0.063, 0.006, 72)
  ring(f.aluminum, [0, 0, 0.033], 0.061, 0.0033, 70)
  ring(f.seal, [0, 0, 0.034], 0.057, 0.0014, 70)
  const face = new T.MeshBasicMaterial({ toneMapped: false })
  face.name = 'Toretto • 10k tachometer'
  const sweep = PI * 1.49
  face.map = tex(512, 512, (c) => {
    c.translate(256, 256)
    c.scale(2.56, 2.56)
    const grad = c.createRadialGradient(0, 0, 10, 0, 0, 100)
    grad.addColorStop(0, '#fdf8e9')
    grad.addColorStop(0.89, '#d4d6d6')
    grad.addColorStop(1, '#484c51')
    c.fillStyle = grad
    c.fillRect(-100, -100, 200, 200)
    const { print, radial } = printing(c)
    for (let i = 0; i <= 100; i++) {
      const a = sweep * (i / 100 - 0.5)
      const color = i >= 64 ? '#c22b16' : '#171c23'
      radial(a, i % 10 === 0 ? 74 : i % 5 === 0 ? 79 : 84, 90, i % 10 === 0 ? 3.1 : 1.15, color)
      if (i % 10 === 0) print(String(i / 10), 60 * Math.sin(a), -60 * Math.cos(a), 17, color)
    }
    print('SPORT', 0, 33, 11, '#252831')
    print('COMP', 0, 44, 11, '#c01a04')
    print('RPM × 1000', 0, 68, 8.4, '#161c21')
    c.beginPath()
    c.arc(0, 0, 92, -PI / 2 + 0.14 * sweep, -PI / 2 + 0.5 * sweep)
    c.lineWidth = 3
    c.strokeStyle = '#cf1f0e'
    c.stroke()
  })
  add(dial, face.name, new T.CircleGeometry(0.057, 64), face, 0, 0, 0.0331)
  const red = new T.MeshBasicMaterial({ color: 0xea2309, toneMapped: false })
  red.name = 'Toretto • shift needle'
  const needle = add(
    dial,
    'Drag_needle',
    new T.BoxGeometry(0.0024, 0.062, 0.0015).translate(0, 0.019, 0),
    red,
    0,
    0,
    0.035,
  )
  needle.userData.dynamic = true
  disk(f.seal, [0, 0, 0.036], 0.008, 0.005, 32)
  disk(f.chrome, [0, 0, 0.038], 0.004, 0.003, 32)
  const lamp = finish('Toretto • shift light', 0xff6a0b, 0.22, 0.24)
  lamp.emissive.setHex(0xff9b1a)
  disk(f.steel, [0.063, 0.042, -0.005], 0.019, 0.065, 32)
  disk(f.seal, [0.063, 0.042, 0.023], 0.02, 0.008, 36)
  disk(lamp, [0.063, 0.042, 0.028], 0.015, 0.004, 36)
  ring(f.chrome, [0.063, 0.042, 0.03], 0.015, 0.001, 36)
  return (rpm: number) => {
    needle.rotation.z = sweep * (0.5 - rpm / 10000)
    lamp.emissiveIntensity = rpm >= 5900 ? 3.1 : 0.018
  }
}
