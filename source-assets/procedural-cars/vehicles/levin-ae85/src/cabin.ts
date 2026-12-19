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

// RHD early analogue cluster. 0° points up, clockwise positive on the canvas.
// The 3D needle uses the same division function as the dial artwork.
const sweepAngle = 4.12
const MAX_RPM = 8000
const REDLINE = 6200
const meterOffset = (0.398 * 57) / 409.6
function gauges() {
  const m = new T.MeshBasicMaterial({ toneMapped: false })
  m.name = 'Tachometer'
  m.map = tex(2048, 640, (c) => {
    c.fillStyle = '#18191c'
    c.fillRect(0, 0, 2048, 640)
    const { print, radial, pivot } = printing(c)
    c.translate(1024, 320)
    c.scale(5, 5)
    const ivory = '#f4efdd'
    const needle = '#ffe2a5'
    for (const side of [-1, 1]) {
      const tach = side > 0
      const divisions = tach ? MAX_RPM / 100 : 90
      c.save()
      c.translate(side * 57, 0)
      c.fillStyle = '#101013'
      c.beginPath()
      c.arc(0, 0, 54, 0, 2 * PI)
      c.fill()
      for (let k = 0; k <= divisions; k++) {
        const a = sweepAngle * (k / divisions - 0.5)
        const major = k % 10 === 0
        const hue = tach && k * 100 >= REDLINE ? scarlet : ivory
        radial(a, major ? 43 : k % 5 === 0 ? 45 : 48, 51, major ? 1.85 : k % 5 === 0 ? 0.96 : 0.47, hue)
        if (major) {
          c.save()
          c.translate(36.3 * Math.sin(a), -36.3 * Math.cos(a))
          c.scale(1.063, 0.91)
          print(String(tach ? k / 10 : k * 2), 0, 0, tach ? 8.6 : 7.44, ivory)
          c.restore()
        }
      }
      if (tach) {
        c.strokeStyle = scarlet
        c.lineWidth = 3.1
        c.beginPath()
        c.arc(0, 0, 44.9, sweepAngle * (REDLINE / MAX_RPM - 0.5) - PI / 2, sweepAngle / 2 - PI / 2)
        c.stroke()
        print('×1000 r/min', 0, 17, 5.7)
        print('DENSO', 0, 31, 4.5, '#a49981')
        c.fillStyle = '#7e5934'
        c.fillRect(-8.5, 38, 17, 1)
      } else {
        for (const [i, seq] of ['038085', '0513'].entries()) {
          for (const [k, t] of [...seq].entries()) {
            const x = 6.55 * (k - (seq.length - 1) / 2)
            const y = i === 0 ? -16 : 17
            const inv = i === 1 && k === 3
            c.fillStyle = inv ? '#dcd4c2' : '#010103'
            c.fillRect(x - 3.1, y - 4.4, 6.2, 8.8)
            print(t, x, y, 7.3, inv ? '#19191a' : '#d8d6cd')
          }
        }
        print('km/h', 0, 30, 6.1)
        print('RESET', 37, 41, 3.8)
        radial(-sweepAngle / 2, -4, 49, 1.74, needle)
      }
      c.scale(0.62, 0.62)
      pivot()
      c.restore()
      c.save()
      c.translate(side * 152, 0)
      c.scale(0.813, 1)
      for (const [i, t] of (tach ? ['OIL', 'TEMP'] : ['FUEL', 'VOLT']).entries()) {
        c.save()
        c.translate(50 * i - 25, 40)
        c.fillStyle = '#111215'
        c.fillRect(-24.4, -36, 48.8, 44)
        for (let k = 0; k < 11; k++)
          radial(
            (k - 5) * 0.126,
            k % 5 ? 27 : 24,
            29,
            k % 5 ? 0.62 : 1.65,
            k === (tach ? 10 : 0) ? scarlet : ivory,
          )
        print(t, 0, -14, 5.2)
        print(t === 'FUEL' ? 'E' : t === 'TEMP' ? 'C' : t === 'VOLT' ? '8' : 'L', -20, -23, 6)
        print(t === 'FUEL' ? 'F' : t === 'TEMP' ? 'H' : t === 'VOLT' ? '16' : 'H', 20, -23, 6)
        radial(t === 'FUEL' ? 0.34 : t === 'OIL' ? -0.18 : 0.12, 0, 27, 1.45, needle)
        c.scale(0.43, 0.43)
        pivot()
        c.restore()
      }
      for (const [i, t] of (tach ? ['(!)', 'CHARGE', 'BRAKE'] : ['BELT', 'OIL', 'DOOR']).entries()) {
        const x = (i - 1) * 33
        c.fillStyle = '#101013'
        c.fillRect(x - 16, -15, 32, 13)
        print(t, x, -8.4, 5.5, '#955042')
      }
      c.save()
      c.scale(side, 1)
      c.fillStyle = '#508166'
      c.beginPath()
      c.moveTo(-22, -38)
      c.lineTo(-12, -31)
      c.lineTo(-22, -24)
      c.lineTo(-22, -29)
      c.lineTo(-33, -29)
      c.lineTo(-33, -33)
      c.lineTo(-22, -33)
      c.closePath()
      c.fill()
      c.restore()
      c.restore()
    }
  })
  return m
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
function weave() {
  const t = tex(512, 512, (c) => {
    const twill = [
      '#62758c',
      '#647991',
      '#8191a3',
      '#64768b',
      '#586e87',
      '#4a637f',
      '#3c526f',
      '#3b5069',
      '#4d6580',
      '#647893',
      '#97a9bb',
      '#617594',
      '#6f859d',
      '#536d86',
      '#435774',
      '#456087',
    ]
    let k = 85
    for (let y = 0; y < 256; y++) {
      c.fillStyle = twill[(y >> 2) % twill.length]
      c.fillRect(0, 2 * y, 512, 2)
      if (y % 64 === 3 || y % 64 === 6 || y % 64 === 8) {
        c.fillStyle = y % 64 === 3 ? '#dae1dd' : '#b4bec4'
        c.fillRect(0, 2 * y, 512, 2)
      }
      for (let x = 0; x < 128; x++) {
        k = (k * 16807) % 2147483647
        c.fillStyle = k % 3 ? '#07122252' : '#e2e8f039'
        c.fillRect(4 * x + (y % 2) * 2, 2 * y, 2, 2)
      }
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
// Fine grain is generated only once and shared between the wheel and dashboard.
function vinylGrain() {
  const map = tex(256, 256, (c) => {
    let state = 83
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        state = (state * 48271) % 2147483647
        const v = 200 + (state % 56)
        c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
        c.fillRect(x, y, 1, 1)
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(2, 2)
  return map
}

function getTrim(f: Finish) {
  const vinyl = mat(0x263447, 0.043, 0.49)
  vinyl.name = 'Dash vinyl'
  vinyl.map = vinylGrain()
  const steel = mat(0x424957, 0.242, 0.435)
  steel.name = 'Gunmetal fascia'
  const metal = mat(0xa7adb4, 0.655, 0.334)
  metal.name = 'Satin alloy'
  const suede = mat(0x374f6d, 0.019, 0.904)
  suede.name = 'Navy velour'
  const cloth = mat(0xffffff, 0.015, 0.87)
  cloth.name = 'Blue striped jacquard'

  cloth.map = weave()
  cloth.map.repeat.set(1, 1.6)
  const red = mat(0xc42126, 0.055, 0.52)
  red.name = 'Belt latch'
  const carpet = mat(0x1c2531, 0.026, 0.903)
  carpet.name = 'Carpet'
  const slate = mat(0x66717d, 0.03, 0.61)
  slate.name = 'Mist grey vinyl'
  return { ...f, slate, vinyl, steel, metal, suede, cloth, red, carpet, marks: gauges() }
}
type Trim = ReturnType<typeof getTrim>

const SEAT = [
  [0, -0.084, 0.22, 0.181, 0],
  [0.047, -0.107, 0.264, 0.213, 0.002],
  [0.09, -0.084, 0.305, 0.228, 0.009],
  [0.15, -0.02, 0.321, 0.23, 0.023],
  [0.269, 0.099, 0.303, 0.232, 0.045],
  [0.365, 0.193, 0.277, 0.23, 0.051],
  [0.46, 0.289, 0.269, 0.224, 0.032],
  [0.52, 0.342, 0.296, 0.217, 0.059],
  [0.59, 0.35, 0.366, 0.22, 0.09],
  [0.67, 0.36, 0.446, 0.219, 0.077],
  [0.77, 0.384, 0.546, 0.21, 0.075],
  [0.87, 0.414, 0.644, 0.199, 0.076],
  [0.98, 0.443, 0.748, 0.172, 0.062],
  [1.078, 0.459, 0.845, 0.173, 0.04],
  [1.102, 0.469, 0.865, 0.164, 0.032],
  [1.158, 0.48, 0.921, 0.138, 0.027],
  [1.247, 0.499, 1.01, 0.13, 0.014],
  [1.284, 0.512, 1.043, 0.112, 0.007],
  [1.305, 0.532, 1.055, 0.086, 0.002],
]
function bucket(g: T.Group, f: Trim, z: number) {
  const { cloth, suede, vinyl, seal, dark } = f
  const { block, disk, ring } = tools(g)
  const end = 1.305
  const face = (t: number, k: number, back = false) => {
    const x = spline(SEAT, t),
      y = spline(SEAT, t, 2),
      w = spline(SEAT, t, 3)
    const dx = spline(SEAT, t + 0.002) - spline(SEAT, t - 0.002)
    const dy = spline(SEAT, t + 0.002, 2) - spline(SEAT, t - 0.002, 2)
    const d = Math.hypot(dx, dy),
      a = Math.abs(k)
    const roll = spline(SEAT, t, 4) * 0.6 * (smooth(0.577, 0.885, a) - 0.378 * smooth(0.883, 1, a))
    const cross = (1 - smooth(0.601, 0.721, a)) * smooth(0.042, 0.105, t) * (1 - smooth(1.066, 1.157, t))
    const ribs =
      cross * (0.017 - 0.003 * Math.cos((t * PI) / 0.247) ** 14 - 0.004 * Math.cos(k * 4.5 * PI) ** 12)
    const depth = back ? -0.061 + 0.011 * a : roll + ribs
    const blend = Math.max(smooth(1.241, end, t), 1 - smooth(0.04, 0.11, t))
    return V(x - depth * mix(dy / d, 1, blend), y + depth * mix(dx / d, 0, blend), z + k * w)
  }
  const band = 0.675
  // The SR high-back seats have an integral upper cushion.
  const crown = 1.078
  patch(g, 'Patterned cloth', cloth, 34, 112, (u, v) => face(v * crown, (2 * u - 1) * band))
  patch(g, 'Head cushion', suede, 22, 24, (u, v) => face(mix(crown, end, v), (2 * u - 1) * band))
  sweep(g, 'Crown seam', vinyl, 0.0015, (u) => face(crown, (u * 2 - 1) * band), 28)
  for (const i of [-2, -1, 0, 1, 2])
    sweep(g, 'Upholstery seam', suede, 0.00064, (u) => face(0.052 + (crown - 0.052) * u, i / 4.5), 86)
  patch(g, 'Seat shell', suede, 12, 66, (u, v) => face(v * end, 2 * u - 1, true), true)
  for (const t of [0.247, 0.494, 0.741])
    sweep(g, 'Pleat', suede, 0.00071, (u) => face(t, (u * 2 - 1) * band), 16)
  for (const s of [-1, 1]) {
    patch(g, 'Side bolster', suede, 9, 111, (u, v) => face(end * v, s * mix(band, 1, u)), s < 0)
    sweep(g, 'Welt', vinyl, 0.00166, (t) => face(end * t, s * band), 76)
    sweep(g, 'Stitching', cloth, 0.0014, (t) => face(0.068 + 1.025 * t, s * 0.961), 76)
    patch(g, 'Seat side', suede, 5, 111, (u, v) =>
      face(end * v, s)
        .lerp(face(end * v, s, true), u)
        .add(V(0, 0, 0.009 * s * Math.sin(PI * u))),
    )
    const cap = s < 0 ? 0 : end
    patch(g, 'Binding', suede, 25, 3, (u, v) => face(cap, 2 * u - 1).lerp(face(cap, 2 * u - 1, true), v))
    block(dark, [0.114, 0.207, z + s * 0.163], [0.472, 0.049, 0.031], 0.005)
    block(dark, [0.247, 0.256, z + s * 0.216], [0.231, 0.073, 0.034], 0.014)
    disk(vinyl, [0.164, 0.258, z + s * 0.234], 0.032, 0.024)
    ring(dark, [0.164, 0.258, z + s * 0.247], 0.023, 0.003, 22)
    disk(vinyl, [0.328, 0.287, z + s * 0.215], 0.058, 0.027)
    block(vinyl, [0.311, 0.289, z + s * 0.235], [0.103, 0.021, 0.017], 0.006, 0.371)
  }
  block(seal, [0.118, 0.226, z], [0.421, 0.071, 0.392], 0.024)
  for (const side of [-1, 1]) {
    const release = block(vinyl, [0.455, 0.751, z + side * 0.173], [0.063, 0.035, 0.024], 0.007, -0.17)
    release.name = 'Backrest release'
    block(dark, [0.451, 0.749, z + side * 0.185], [0.044, 0.013, 0.008], 0.003, -0.17)
  }
}

function steering(f: Trim) {
  const { vinyl, dark, steel, seal } = f
  const wheel = new T.Group()
  const column = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const { disk, line } = tools(column)
  const { ring } = tools(wheel)
  disk(seal, [0, 0, -0.135], 0.057, 0.272, 32)
  for (let j = 0; j < 6; j++) disk(vinyl, [0, 0, -0.093 + j * 0.007], 0.058, 0.005)

  // OE two-spoke urethane wheel with a one-piece shield and separate horn pads.
  const elastomer = mat(0x171b22, 0.024, 0.564)
  elastomer.name = 'Two-spoke urethane'
  const spoke = mat(0x4a4d56, 0.047, 0.59)
  spoke.name = 'Horn pad'
  spoke.map = vinyl.map
  elastomer.map = vinyl.map
  const hub = tools(wheel)
  const radius = 0.175
  add(wheel, 'Moulded rim', new T.TorusGeometry(radius, 0.013, 20, 112), elastomer, 0, 0, 0.021)
  ring(dark, [0, 0, 0.02], radius - 0.0127, 0.00082, 112)
  for (let i = 0; i < 36; i++) {
    const a = (PI * i) / 18
    const grip = oval(
      wheel,
      'Grip',
      elastomer,
      V(radius * Math.sin(a), radius * Math.cos(a), 0.01),
      0.012,
      0.008,
      0.005,
      10,
    )
    grip.rotation.z = -a
  }
  hub.disk(dark, [0, 0, -0.013], 0.052, 0.045, 48)
  const shield = new T.Shape()
  shield.moveTo(-0.044, 0.044)
  shield.quadraticCurveTo(0, 0.045, 0.044, 0.044)
  shield.quadraticCurveTo(0.05, 0.044, 0.053, 0.04)
  shield.lineTo(0.165, -0.06)
  shield.lineTo(0.134, -0.112)
  shield.lineTo(0.068, -0.048)
  shield.quadraticCurveTo(0.062, -0.043, 0.053, -0.043)
  shield.lineTo(-0.053, -0.043)
  shield.quadraticCurveTo(-0.062, -0.043, -0.068, -0.048)
  shield.lineTo(-0.134, -0.112)
  shield.lineTo(-0.165, -0.06)
  shield.lineTo(-0.053, 0.04)
  shield.quadraticCurveTo(-0.05, 0.044, -0.044, 0.044)
  shield.closePath()
  const mould = (material: T.Material, z: number, depth: number, b: number) => {
    const geometry = new T.ExtrudeGeometry(shield, {
      depth,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 4,
      curveSegments: 7,
    })
    const p = geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) / 0.165
      p.setZ(i, p.getZ(i) + t * t * 0.003)
    }
    geometry.computeVertexNormals()
    add(wheel, 'Two-spoke shield', geometry, material, 0, 0, z)
  }
  mould(elastomer, -0.001, 0.018, 0.0042)
  mould(spoke, 0.022, 0.006, 0.0036)
  for (const s of [-1, 1]) {
    const a = s * -0.73
    const x = s * 0.105,
      y = -0.046
    hub.block(seal, [x, y, 0.0335], [0.065, 0.034, 0.004], 0.0025, a)
    hub.block(steel, [x, y, 0.0361], [0.061, 0.03, 0.003], 0.002, a)
    hub.block(elastomer, [x, y, 0.0378], [0.057, 0.026, 0.003], 0.002, a)
    const note = legend(wheel, 'Horn icon', [0.014, 0.009], [x, y, 0.0397], (c) => {
      c.lineWidth = 18
      c.strokeStyle = '#c9c6bb'
      c.beginPath()
      c.moveTo(107, 134)
      c.lineTo(88, 99)
      c.lineTo(217, 99)
      c.lineTo(319, 37)
      c.lineTo(319, 219)
      c.lineTo(217, 163)
      c.lineTo(88, 163)
      c.closePath()
      c.stroke()
      c.beginPath()
      c.arc(302, 128, 76, -0.77, 0.77)
      c.stroke()
      c.beginPath()
      c.arc(302, 128, 122, -0.66, 0.66)
      c.stroke()
    })
    note.material.alphaTest = 0.35
    note.rotation.z = a
  }
  hub.block(f.metal, [0, 0.003, 0.032], [0.046, 0.063, 0.003], 0.003)
  hub.block(dark, [0, 0.003, 0.034], [0.042, 0.059, 0.003], 0.002)
  const nameplate = legend(wheel, 'Toyota steering emblem', [0.037, 0.051], [0, 0.003, 0.0357], (c) => {
    const { print } = printing(c)
    c.scale(2.75, 1)
    const gradient = c.createLinearGradient(0, 0, 180, 256)
    gradient.addColorStop(0, '#626976')
    gradient.addColorStop(0.39, '#1b2029')
    gradient.addColorStop(1, '#080d13')
    c.fillStyle = gradient
    c.fillRect(0, 0, 188, 256)
    c.fillStyle = '#ddcba9'
    c.fillRect(14, 83, 158, 3)
    c.fillRect(14, 171, 158, 3)
    print('COROLLA', 93, 109, 27, '#efe1c4')
    print('LEVIN', 93, 147, 36, '#f8f5df')
  })
  nameplate.name = 'Steering emblem'
  for (const s of [-1, 1]) {
    line(
      dark,
      0.007,
      [
        [s * 0.033, 0.015, -0.11],
        [s * 0.168, 0.049, -0.076],
      ],
      1,
    )
    line(
      vinyl,
      0.014,
      [
        [s * 0.121, 0.043, -0.084],
        [s * 0.182, 0.053, -0.072],
      ],
      1,
    )
    const cap = tools(column)
    const barrel = cap.disk(vinyl, [s * 0.181, 0.053, -0.072], 0.014, 0.007)
    barrel.rotation.y = s * PI * 0.438
    barrel.rotation.x = -0.161
    const lever = legend(
      column,
      s > 0 ? 'Headlights' : 'Wipers',
      [0.044, 0.015],
      [s * 0.153, 0.048, -0.062],
      (c) => {
        const { print } = printing(c)
        print(s > 0 ? '◁  ↔  ▷' : 'INT   LOW', 255, 68, 77)
        print(s > 0 ? 'OFF     ON' : 'OFF   HIGH', 255, 181, 72)
      },
    )
    ;(lever.material as T.MeshBasicMaterial).alphaTest = 0.25
    lever.rotation.set(0, -s * 0.199, s * 0.16, 'ZXY')
    for (const a of [-0.738]) {
      const seam = new T.Group()
      seam.rotation.z = s > 0 ? a : PI - a
      wheel.add(seam)
      tools(seam).ring(steel, [radius, 0, 0.021], 0.013, 0.00077, 16).rotation.x = PI / 2
    }
  }
  return { column, wheel }
}
function louver(g: T.Group, f: Trim, x: number, y: number, z: number, w: number, h: number) {
  const { block } = tools(g)
  block(f.vinyl, [x, y, z], [w + 0.012, h + 0.012, 0.022], 0.009)
  block(f.seal, [x, y, z + 0.01], [w, h, 0.014], 0.006)
  const n = Math.floor(h / 0.009)
  for (let i = 1; i < n; i++)
    block(f.vinyl, [x, y + h * (i / n - 0.5), z + 0.019], [w - 0.006, 0.0036, 0.009])
  for (const s of [-1, 1]) block(f.dark, [x + s * 0.29 * w, y, z + 0.016], [0.002, h, 0.008])
  block(f.steel, [x, y, z + 0.025], [0.017, 0.006, 0.007], 0.002)
}

function pointer(g: T.Group, name: string, x: number, y: number, z: number, size: number) {
  // A unique material prevents the batcher from welding this pointer to the dial.
  const m = new T.MeshBasicMaterial({ color: 0xffd68d, toneMapped: false, side: T.DoubleSide })
  m.name = name
  const needle = new T.Shape()
  needle.moveTo(-0.035 * size, -0.12 * size)
  needle.lineTo(0.035 * size, -0.12 * size)
  needle.lineTo(0.015 * size, 0.88 * size)
  needle.lineTo(-0.015 * size, 0.88 * size)
  needle.closePath()
  return add(g, name, new T.ShapeGeometry(needle), m, x, y, z)
}

function instrumentPanel(g: T.Group, f: Trim) {
  const { vinyl, seal, dark, marks, metal, steel } = f
  const pod = new T.Group()
  pod.name = 'Main instruments'

  pod.position.set(-0.337, 0.653, -0.35)
  pod.rotation.set(0, PI / 2, 0.171, 'ZXY')
  g.add(pod)
  const { block, ring, disk } = tools(pod)
  // Boxy binnacle and vertical switch wings of the zenki instrument panel.
  block(vinyl, [0, 0, -0.122], [0.513, 0.205, 0.233], 0.015)
  block(dark, [0, 0.004, -0.012], [0.425, 0.147, 0.027], 0.009)
  block(seal, [0, 0.004, -0.006], [0.408, 0.135, 0.015], 0.004)
  block(vinyl, [0, 0.092, -0.048], [0.504, 0.032, 0.218], 0.014)
  block(dark, [0, 0.075, 0.02], [0.415, 0.008, 0.075], 0.004)
  block(vinyl, [0, -0.123, -0.014], [0.493, 0.125, 0.139], 0.013)
  block(f.slate, [0, -0.152, -0.01], [0.495, 0.089, 0.156], 0.013)
  block(dark, [0, -0.064, 0.03], [0.411, 0.012, 0.075], 0.004)
  for (const j of [-1, 1]) {
    block(vinyl, [j * 0.234, -0.005, 0.006], [0.077, 0.201, 0.092], 0.016)
    block(steel, [j * 0.234, 0.001, 0.048], [0.075, 0.181, 0.017], 0.009)
    for (const sign of [-1, 1]) {
      const x = j * 0.234,
        y = sign * 0.043
      disk(seal, [x, y, 0.059], 0.033, 0.012, 36)
      ring(metal, [x, y, 0.065], 0.033, 0.0017)
      if (sign < 0) {
        disk(vinyl, [x, y, 0.067], 0.025, 0.026, 30)
        for (let i = 0; i < 16; i++) {
          const a = (i * PI) / 8
          block(
            dark,
            [x + 0.024 * Math.cos(a), y + 0.024 * Math.sin(a), 0.072],
            [0.003, 0.003, 0.013],
            0.001,
            a,
          )
        }
        disk(dark, [x, y, 0.081], 0.023, 0.005, 30)
        block(vinyl, [x, y, 0.085], [0.019, 0.045, 0.011], 0.003)
        block(metal, [x, y + 0.018, 0.091], [0.0021, 0.008, 0.002], 0.001)
        const dial = legend(
          pod,
          j < 0 ? 'Wiper legend' : 'Light legend',
          [0.058, 0.012],
          [x, y + 0.03, 0.081],
          (c) => {
            c.scale(1, 2.4)
            printing(c).print('OFF', 256, 53, 73)
          },
        )
        dial.material.alphaTest = 0.25
        const cap = legend(
          pod,
          j < 0 ? 'Wiper switch' : 'Light switch',
          [0.026, 0.013],
          [x, y - 0.003, 0.092],
          (c) => {
            const { print } = printing(c)
            c.scale(1, 1.16)
            print(j < 0 ? 'WIPER' : 'LIGHT', 256, 111, 119)
          },
        )
        ;(cap.material as T.MeshBasicMaterial).alphaTest = 0.4
      } else {
        // Round eyeball vents above the rotary wiper and light switches.
        ring(dark, [x, y, 0.07], 0.027, 0.004, 32)
        ring(steel, [x, y, 0.073], 0.022, 0.0025, 32)
        disk(seal, [x, y, 0.073], 0.021, 0.003, 32)
        for (const k of [-1, 0, 1]) {
          const blade = block(
            vinyl,
            [x + 0.01 * k, y, 0.077],
            [0.005, k === 0 ? 0.042 : 0.035, 0.006],
            0.002,
          )
          blade.rotation.y = j * 0.53
        }
        ring(dark, [x, y, 0.077], 0.018, 0.0018, 32)
        block(dark, [x, y, 0.08], [0.008, 0.024, 0.004], 0.0019)
      }
    }
    for (let i = 0; i < 3; i++) {
      const x = j * (0.17 + 0.031 * i)
      block(seal, [x, -0.127, 0.073], [0.027, 0.043, 0.016], 0.004)
      block(i === 0 && j === -1 ? f.red : vinyl, [x, -0.125, 0.084], [0.021, 0.037, 0.011], 0.004, 0.068)
      block(steel, [x, -0.119, 0.09], [0.009, 0.002, 0.001])
    }
  }
  disk(vinyl, [-0.0195, -0.0358, 0.013], 0.0029, 0.022)
  disk(dark, [-0.0195, -0.0358, 0.026], 0.0041, 0.005)
  add(pod, 'Meter panel', new T.PlaneGeometry(0.398, 0.124), marks, 0, 0.004, 0.002)
  const needle = pointer(pod, 'Tachometer needle', meterOffset, 0.004, 0.006, 0.0536)
  disk(vinyl, [meterOffset, 0.004, 0.007], 0.0058, 0.003)
  disk(vinyl, [-meterOffset, 0.004, 0.007], 0.0058, 0.003)
  disk(dark, [0.133, -0.111, 0.061], 0.024, 0.016)
  ring(metal, [0.133, -0.111, 0.071], 0.017, 0.002)
  disk(steel, [0.133, -0.111, 0.072], 0.016, 0.008)
  block(seal, [0.133, -0.111, 0.077], [0.019, 0.003, 0.004], 0.001, 0.65)
  return (rpm: number) => {
    needle.rotation.z = sweepAngle * (0.5 - Math.min(MAX_RPM, Math.max(0, rpm)) / MAX_RPM)
  }
}

function dashboard(g: T.Group, f: Trim) {
  const { vinyl, dark, seal, steel, slate } = f
  const { block } = tools(g)
  block(vinyl, [-0.516, 0.633, 0], [0.3, 0.204, 1.307], 0.026)
  block(slate, [-0.473, 0.523, 0], [0.304, 0.177, 1.292], 0.022)
  block(vinyl, [-0.51, 0.698, 0.28], [0.312, 0.121, 0.755], 0.023)
  block(vinyl, [-0.559, 0.694, -0.247], [0.196, 0.114, 0.815], 0.021)
  for (const j of [-1, 1]) {
    block(vinyl, [-0.591, 0.73, j * 0.316], [0.125, 0.06, 0.557], 0.018)
    block(seal, [-0.585, 0.761, j * 0.316], [0.032, 0.005, 0.416], 0.002)
    for (let k = -1; k <= 1; k++)
      block(vinyl, [-0.585 + k * 0.008, 0.764, j * 0.316], [0.004, 0.005, 0.414], 0.002)
  }
  const ga = new T.Group()
  g.add(ga)
  ga.position.set(-0.32, 0.599, 0.377)
  ga.rotation.set(0, PI / 2, 0.118, 'ZXY')
  const { block: pad, disk } = tools(ga)
  pad(vinyl, [0, 0.075, -0.046], [0.557, 0.145, 0.126], 0.023)
  pad(seal, [0, 0, 0.013], [0.55, 0.008, 0.016], 0.002)
  pad(steel, [0, 0.004, 0.019], [0.55, 0.0024, 0.005], 0.001)
  pad(seal, [0.026, -0.079, -0.04], [0.447, 0.143, 0.144], 0.016)
  pad(slate, [0.026, -0.079, -0.034], [0.439, 0.135, 0.141], 0.011)
  pad(dark, [0.018, -0.041, 0.04], [0.094, 0.033, 0.021], 0.008)
  pad(vinyl, [0.018, -0.044, 0.05], [0.078, 0.021, 0.01], 0.004)
  disk(steel, [0.089, -0.045, 0.039], 0.011, 0.005)
  pad(seal, [0.089, -0.045, 0.042], [0.002, 0.011, 0.003])
  louver(ga, f, -0.206, 0.07, 0.022, 0.079, 0.059)
  const badge = legend(ga, 'Levin plaque', [0.143, 0.024], [0.099, 0.043, 0.018], (c) => {
    c.fillStyle = '#222125'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 2.48)
    c.transform(1, 0, -0.22, 1, 17, 0)
    const { print } = printing(c)
    print('L E V I N', 249, 51, 71)
    c.fillStyle = '#b53333'
    c.fillRect(18, 95, 476, 6)
  })
  badge.name = 'Glove compartment insignia'
  pad(slate, [-0.241, -0.079, 0.002], [0.059, 0.13, 0.071], 0.007)
  const speaker = legend(ga, 'Dash speaker', [0.042, 0.094], [-0.242, -0.079, 0.038], (c) => {
    c.fillStyle = '#141a23'
    c.scale(4.45, 1)
    for (let row = 0; row < 20; row++) {
      for (let col = 0; col < 9; col++) {
        c.beginPath()
        c.arc(6 + 12 * col + (row % 2) * 6, 9 + 12.4 * row, 3.7, 0, 2 * PI)
        c.fill()
      }
    }
  })
  speaker.material.alphaTest = 0.3
  const vent = new T.Group()
  g.add(vent)
  vent.position.set(-0.327, 0.629, -0.627)
  vent.rotation.set(0, PI / 2 + 0.096, 0.109, 'ZXY')
  tools(vent).block(vinyl, [0, 0, -0.047], [0.061, 0.171, 0.109], 0.015)
  louver(vent, f, 0.003, 0, 0.013, 0.045, 0.092)
  return instrumentPanel(g, f)
}

function centreStack(g: T.Group, f: Trim) {
  const { vinyl, steel, seal, dark, metal } = f
  const a = new T.Group()
  a.position.set(-0.301, 0.611, 0.023)
  a.rotation.set(0, PI / 2 + 0.059, 0.21, 'ZXY')
  g.add(a)
  const { block, ring, disk } = tools(a)
  block(vinyl, [0, -0.023, -0.077], [0.25, 0.301, 0.149], 0.011)
  block(vinyl, [0, 0.055, -0.084], [0.247, 0.154, 0.165], 0.039)
  for (const j of [-1, 1]) louver(a, f, j * 0.057, 0.059, 0.004, 0.103, 0.064)
  block(metal, [0, 0.058, 0.015], [0.004, 0.044, 0.005], 0.002)
  block(seal, [0, -0.111, -0.017], [0.248, 0.246, 0.044], 0.018)
  block(steel, [0, -0.113, -0.023], [0.244, 0.249, 0.06], 0.018)
  block(dark, [0, 0.108, 0.001], [0.112, 0.029, 0.019], 0.005)
  legend(a, 'VFD clock', [0.097, 0.022], [0, 0.108, 0.011], (c) => {
    c.fillStyle = '#0f171b'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.96)
    const { print } = printing(c)
    print('  8:15', 212, 65, 111, '#8ee0c4')
    print('H  M', 449, 68, 32)
  })
  // Analogue climate levers, cassette deck and storage pocket.
  block(dark, [0, -0.041, 0.007], [0.193, 0.072, 0.019], 0.008)
  const climate = legend(a, 'Climate controls', [0.184, 0.061], [0, -0.041, 0.018], (c) => {
    const { print } = printing(c)
    c.fillStyle = '#15161b'
    c.fillRect(0, 0, 512, 256)
    // Mechanical tracks for the heater, fan and vent selection.
    for (const [row, labels] of [
      'VENT   B/L   FOOT   HEAT   DEF',
      'COLD                 HOT',
      'OFF   1   2   3   4   HI',
    ].entries()) {
      const y = 14 + row * 78
      print(labels, 172, y + 12, 19)
      c.fillStyle = '#000408'
      c.fillRect(20, y + 31, 307, 28)
      c.fillStyle = '#737980'
      c.fillRect(20, y + 57, 307, 3)
      if (row === 1) {
        c.fillStyle = '#52b2ed'
        c.fillRect(74, y + 5, 103, 12)
        c.fillStyle = '#ff5b3b'
        c.fillRect(177, y + 5, 98, 12)
      }
      for (let j = 0; j < 15; j++) {
        c.fillStyle = '#b8bfcc'
        c.fillRect(35 + 20 * j, y + 25, 2, 5)
      }
    }
    print('FRESH    REC', 422, 37, 18)
    c.fillStyle = '#040509'
    c.fillRect(355, 64, 140, 27)
    c.fillStyle = '#474e58'
    c.fillRect(360, 136, 126, 82)
    c.fillStyle = '#4fb2db'
    c.fillRect(360, 136, 126, 9)
    print('A/C', 425, 184, 28)
  })
  climate.name = 'Ventilation'
  for (const [i, x] of [-0.076, -0.016, -0.057, 0.048].entries()) {
    const y = -0.0242 - (i === 3 ? 0.005 : i * 0.0185)
    block(vinyl, [x, y, 0.024], [0.013, 0.011, 0.016], 0.002)
    block(steel, [x, y, 0.033], [0.012, 0.011, 0.004], 0.0018)
    block(metal, [x, y, 0.035], [0.0018, 0.008, 0.001])
  }
  block(seal, [0, -0.137, 0.009], [0.212, 0.116, 0.022], 0.008)
  block(vinyl, [0, -0.107, 0.019], [0.204, 0.053, 0.009], 0.004)
  block(dark, [0, -0.107, 0.025], [0.198, 0.048, 0.008], 0.003)
  block(seal, [0, -0.165, 0.02], [0.191, 0.046, 0.009], 0.004)
  block(steel, [0, -0.184, 0.023], [0.195, 0.005, 0.012], 0.002)
  block(dark, [-0.01, -0.162, 0.025], [0.15, 0.031, 0.008], 0.003)
  block(seal, [-0.01, -0.159, 0.03], [0.127, 0.008, 0.003], 0.001)
  block(vinyl, [0.078, -0.161, 0.03], [0.018, 0.024, 0.014], 0.002)
  block(metal, [0.078, -0.161, 0.038], [0.009, 0.002, 0.001])
  const tape = legend(a, 'Tape deck', [0.087, 0.01], [-0.011, -0.17, 0.03], (c) => {
    c.scale(1, 3.8)
    printing(c).print('AUTO   REVERSE', 256, 34, 53, '#b3bdc1')
  })
  tape.material.alphaTest = 0.4
  legend(a, 'FM cassette', [0.131, 0.026], [0, -0.099, 0.03], (c) => {
    c.fillStyle = '#0b0f13'
    c.fillRect(0, 0, 512, 256)
    c.scale(1, 1.36)
    const { print } = printing(c)
    print('TOYOTA', 102, 94, 48)
    print('FM  85.0  ST', 351, 94, 48, '#acc8b6')
  })
  for (const j of [-1, 1]) {
    disk(steel, [j * 0.082, -0.106, 0.035], 0.014, 0.016)
    ring(metal, [j * 0.082, -0.106, 0.042], 0.011, 0.00079)
    block(metal, [j * 0.082, -0.098, 0.044], [0.0017, 0.005, 0.002])
  }
  for (let i = -3; i <= 3; i++) {
    block(steel, [i * 0.0185, -0.12, 0.032], [0.016, 0.011, 0.008], 0.002)
    block(metal, [i * 0.0185, -0.12, 0.036], [0.005, 0.0014, 0.002])
  }
  block(vinyl, [0, -0.211, -0.041], [0.251, 0.034, 0.128], 0.011)
}
function consoleTrim(g: T.Group, f: Trim) {
  const { vinyl, dark, metal, chrome, steel, seal } = f
  const { block, line } = tools(g)
  block(dark, [0.174, 0.274, 0], [1.197, 0.172, 0.224], 0.039)
  block(f.slate, [0.089, 0.367, 0], [0.829, 0.116, 0.221], 0.022)
  block(steel, [-0.031, 0.426, 0], [0.324, 0.033, 0.212], 0.016)
  block(vinyl, [-0.029, 0.441, 0], [0.317, 0.009, 0.202], 0.004)

  const lever = new T.Group()
  g.add(lever)
  lever.position.set(-0.036, 0.45, 0.022)
  lever.rotation.x = -PI / 2
  lever.scale.z = 0.83
  const { ring, disk } = tools(lever)
  tools(lever).block(dark, [0, 0, 0], [0.154, 0.154, 0.017], 0.008)
  tools(lever).block(seal, [0, 0, 0.006], [0.141, 0.141, 0.009], 0.004)
  const gaiter = mat(0x20252f, 0.021, 0.568)
  gaiter.name = 'Accordion boot'
  const bellows = [
    [0, 0.066],
    [0.004, 0.068],
    [0.011, 0.067],
    [0.018, 0.049],
    [0.025, 0.064],
    [0.031, 0.064],
    [0.039, 0.047],
    [0.045, 0.061],
    [0.053, 0.06],
    [0.059, 0.043],
    [0.064, 0.057],
    [0.072, 0.057],
    [0.079, 0.052],
    [0.087, 0.029],
    [0.099, 0.022],
    [0.115, 0.017],
  ]
  patch(lever, 'Shift gaiter', gaiter, 52, 54, (u, v) => {
    const a = u * PI * 2
    const r = spline(bellows, 0.115 * v)
    const rounded = (x: number) => Math.sign(x) * Math.abs(x) ** mix(0.255, 1, smooth(0.63, 0.88, v))
    return V(rounded(Math.cos(a)) * r, rounded(Math.sin(a)) * r, 0.115 * v)
  })
  disk(seal, [0, 0, 0.116], 0.018, 0.039)
  ring(chrome, [0, 0, 0.114], 0.019, 0.002, 28)
  oval(lever, 'Five speed gear lever', vinyl, V(0, 0, 0.159), 0.028, 0.028, 0.039, 26)
  disk(seal, [0, 0, 0.193], 0.018, 0.01)
  ring(steel, [0, 0, 0.197], 0.017, 0.0017, 34)

  const shift = legend(lever, '5MT shift pattern', [0.025, 0.025], [0, 0, 0.2007], (c) => {
    c.scale(2, 1)
    const { print } = printing(c)
    for (const [i, t] of ['1', '3', '5', '2', '4', 'R'].entries())
      print(t, 55 + (i % 3) * 73, i > 2 ? 210 : 46, 43)
    c.fillStyle = silver
    for (const x of [55, 128, 201]) c.fillRect(x - 3, 78, 6, 101)
    c.fillRect(55, 125, 146, 6)
  })
  shift.rotation.z = PI / 2
  ;(shift.material as T.MeshBasicMaterial).alphaTest = 0.35

  const plate = tools(g)
  block(dark, [0.163, 0.441, -0.034], [0.112, 0.019, 0.109], 0.008)
  block(vinyl, [0.163, 0.451, -0.034], [0.101, 0.012, 0.101], 0.005)
  block(seal, [0.154, 0.442, 0.068], [0.112, 0.018, 0.051], 0.008)
  plate.disk(steel, [0.132, 0.454, 0.068], 0.021, 0.01).rotation.x = PI / 2
  plate.disk(dark, [0.132, 0.468, 0.068], 0.014, 0.029).rotation.x = PI / 2
  plate.ring(metal, [0.132, 0.48, 0.068], 0.013, 0.0017, 22).rotation.x = PI / 2
  block(vinyl, [0.191, 0.452, 0.068], [0.031, 0.011, 0.028], 0.004)
  block(metal, [0.19, 0.459, 0.069], [0.003, 0.002, 0.018])
  block(dark, [0.35, 0.432, 0], [0.271, 0.065, 0.198], 0.021)
  block(f.slate, [0.349, 0.461, 0], [0.268, 0.059, 0.202], 0.023)
  for (const s of [-1, 1])
    line(
      steel,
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
    [0.085, 0.453, -0.127],
    [0.037, 0.462, -0.122],
  ])
  line(
    vinyl,
    0.019,
    [
      [0.037, 0.462, -0.122],
      [-0.072, 0.514, -0.115],
    ],
    1,
  )
  line(
    steel,
    0.0016,
    [
      [0.039, 0.477, -0.132],
      [-0.068, 0.529, -0.127],
    ],
    1,
  )
  line(
    chrome,
    0.008,
    [
      [-0.072, 0.514, -0.115],
      [-0.093, 0.522, -0.114],
    ],
    1,
  )
}

function rearBench(body: T.Group, f: Trim) {
  const g = new T.Group()
  body.add(g)
  g.scale.set(1.063, 0.925, 0.97)
  g.position.set(0.06, -0.024, 0)
  const { cloth, suede, dark, vinyl, seal, carpet, red } = f
  const { block } = tools(g)
  block(carpet, [0.834, 0.326, 0], [0.377, 0.148, 1.181], 0.026)
  block(suede, [0.852, 0.424, 0], [0.417, 0.091, 1.105], 0.037, -0.095)
  block(vinyl, [1.026, 0.685, 0], [0.122, 0.455, 1.081], 0.023, -0.17)
  block(cloth, [0.95, 0.656, 0], [0.136, 0.464, 0.208], 0.039, -0.23)
  for (const side of [-1, 1]) {
    const z = 0.312 * side
    block(cloth, [0.793, 0.448, z], [0.359, 0.103, 0.447], 0.045, -0.112)
    block(cloth, [0.944, 0.683, z], [0.131, 0.475, 0.464], 0.047, -0.226)
    block(suede, [0.956, 0.931, z], [0.14, 0.101, 0.334], 0.041, -0.205)
    const cushion = (u: number, v: number) =>
      V(0.646 + 0.233 * v, 0.521 - 0.027 * v + 0.006 * Math.sin(PI * 4 * v) ** 2, z + 0.31 * (u - 0.5))
    const back = (u: number, v: number) =>
      V(0.821 + 0.09 * v - 0.007 * Math.sin(PI * 5 * v) ** 2, 0.494 + 0.366 * v, z + 0.31 * (u - 0.5))
    patch(g, 'Rear cushion', cloth, 5, 33, cushion)
    patch(g, 'Rear backrest', cloth, 5, 33, back)
    for (const k of [0, 1]) {
      patch(g, 'Binding', suede, 33, 2, (u, v) => cushion(k, u).add(V(0, -0.031 * v, 0)))
      patch(g, 'Binding', suede, 4, 1, (u, v) => cushion(u, k).add(V(0, -v * 0.042, 0)))
      patch(g, 'Binding', suede, 4, 1, (u, v) => back(u, k).add(V(v * 0.032, 0, 0)))
      patch(g, 'Binding', suede, 33, 2, (u, v) => back(k, u).add(V(0.027 * v, 0, 0)))
      sweep(g, 'Piping', dark, 0.002, (u) => back(k, u), 32)
      sweep(g, 'Piping', dark, 0.002, (u) => cushion(k, u), 32)
    }
    block(seal, [0.772, 0.517, z - 0.167 * side], [0.046, 0.053, 0.036], 0.007)
    block(red, [0.772, 0.542, z - 0.167 * side], [0.038, 0.009, 0.027], 0.003)
    block(vinyl, [0.926, 0.676, side * 0.548], [0.237, 0.449, 0.059], 0.017)
    block(dark, [0.944, 0.91, side * 0.586], [0.286, 0.037, 0.184], 0.015)
  }
}

export function createCabin(body: T.Group, f: Finish) {
  const trim = getTrim(f)
  const { carpet, red, dark, seal, steel } = trim
  const { block, line } = tools(body)

  const seats = new T.Group()
  seats.position.set(0.064, 0.049, 0)
  body.add(seats)
  block(carpet, [0.089, 0.208, 0], [1.505, 0.019, 1.326])
  block(carpet, [1.087, 0.208, 0], [0.399, 0.019, 1.114])
  block(carpet, [1.285, 0.513, 0], [0.026, 0.621, 1.145])

  block(carpet, [-0.654, 0.469, 0], [0.035, 0.503, 1.316], 0.014)
  for (const s of [-1, 1]) {
    const z = (a: number) => s * a
    block(dark, [-0.022, 0.24, z(0.65)], [1.277, 0.044, 0.031], 0.013)
    block(seal, [-0.345, 0.223, z(0.35)], [0.42, 0.011, 0.464], 0.005)
    block(carpet, [-0.344, 0.231, z(0.35)], [0.408, 0.006, 0.452], 0.003)
    bucket(seats, trim, z(0.35))
    block(trim.vinyl, [0.72, 0.547, z(0.64)], [0.3, 0.598, 0.073], 0.029)
    block(trim.vinyl, [1.031, 0.768, z(0.64)], [0.394, 0.19, 0.073], 0.035)
    block(trim.suede, [0.838, 0.64, z(0.604)], [0.461, 0.173, 0.035], 0.022)
    block(trim.vinyl, [-0.548, 0.476, z(0.647)], [0.256, 0.518, 0.019], 0.008)
    block(dark, [0.802, 0.833, z(0.635)], [0.424, 0.019, 0.084], 0.008)

    patch(body, 'Belt', seal, 2, 18, (u, v) =>
      V(
        0.729 - 0.31 * v ** 1.85,
        0.846 - 0.605 * v,
        z(0.634 + 0.049 * (u - 0.5) + 0.034 * Math.sin(PI * v)),
      ),
    )
    block(dark, [0.74, 0.846, z(0.62)], [0.059, 0.055, 0.154], 0.012)
    block(steel, [0.707, 0.84, z(0.622)], [0.009, 0.014, 0.078], 0.003)
    block(dark, [0.425, 0.264, z(0.647)], [0.058, 0.087, 0.078], 0.008)
    block(steel, [0.281, 0.394, z(0.129)], [0.031, 0.115, 0.019], 0.003, -0.3)
    block(dark, [0.298, 0.453, z(0.129)], [0.044, 0.062, 0.028], 0.006, -0.3)
    block(red, [0.308, 0.485, z(0.129)], [0.034, 0.01, 0.023], 0.003, -0.3)
  }
  for (const k of [-1, 0, 1]) {
    const z = -0.35 + k * 0.094,
      gas = k === -1
    const height = gas ? 0.111 : 0.072,
      width = gas ? 0.045 : 0.06
    line(dark, 0.008, [
      [-0.43, 0.309, z],
      [-0.48, 0.409, z],
      [-0.431, 0.541, z],
    ])
    block(dark, [-0.424, 0.308, z], [0.015, height, width], 0.005, 0.235)
    for (const i of gas ? [-3, -2, -1, 0, 1, 2, 3] : [-2, -1, 0, 1, 2])
      block(
        steel,
        [-0.416 - i * 0.00345, 0.309 + i * 0.014, z],
        [0.004, 0.004, width - 0.01],
        0.002,
        0.235,
      )
  }
  block(dark, [-0.459, 0.298, -0.18], [0.027, 0.145, 0.063], 0.011, 0.36)
  for (let i = -4; i <= 4; i++)
    block(trim.vinyl, [-0.446 - i * 0.005, 0.301 + i * 0.013, -0.18], [0.005, 0.006, 0.059], 0.002, 0.36)
  // Ribbed heel pad set into the driver's carpet.
  block(dark, [-0.255, 0.235, -0.356], [0.169, 0.005, 0.297], 0.002)
  for (let j = 0; j < 21; j++)
    block(carpet, [-0.327 + j * 0.0072, 0.238, -0.356], [0.004, 0.003, 0.278], 0.001)
  rearBench(body, trim)

  const setRpm = dashboard(body, trim)
  const controls = steering(trim)

  centreStack(body, trim)
  consoleTrim(body, trim)
  setRpm(800)
  return { setDisplay: setRpm, ...controls }
}

export function createDoorTrim(door: T.Group, f: Finish, s: number) {
  const parent = new T.Group()
  door.add(parent)
  parent.position.set(0.004, -0.018, -s * 0.033)
  parent.scale.set(0.974, 1.036, 1)
  const slate = mat(0x66717d, 0.03, 0.61)
  slate.name = 'Door cladding'
  const { seal, dark, chrome } = f
  const { block, line, disk, ring } = tools(parent)
  const vinyl = mat(0x263447, 0.025, 0.49)
  vinyl.name = 'Door upholstery'
  const cloth = mat(0xffffff, 0.01, 0.845)
  cloth.map = weave()
  cloth.map.repeat.set(3, 0.5)
  cloth.name = 'Door insert'
  const red = mat(0xcd2321, 0.06, 0.49)
  red.emissive.setHex(0x6a0301)
  red.name = 'Door reflector'
  const z = (q: number) => q * s

  // Vinyl returns between the card and the steel door skin.
  // A small reveal remains around the perimeter of the door.
  const lining = [
    [0, -0.616, 0.407],
    [0.022, -0.651, 0.448],
    [0.091, -0.661, 0.459],
    [0.4, -0.663, 0.479],
    [0.738, -0.658, 0.506],
    [1, -0.646, 0.528],
  ]
  const inner = (u: number, v: number) => {
    const x = mix(spline(lining, v), spline(lining, v, 2), u)
    return V(x, mix(0.219, 0.822 + 0.04 * u, v), z(0.727 - 0.017 * v ** 4))
  }
  patch(door, 'Interior shell', vinyl, 22, 36, inner, s > 0)
  for (const k of [0, 1]) {
    patch(door, 'Painted door lip', f.paint, 34, 2, (u, v) =>
      inner(k, u).add(V((k ? -1 : 1) * v * 0.009, 0, z(v * 0.023))),
    )
    patch(door, 'Inner door return', dark, 30, 2, (u, v) =>
      inner(u, k).add(V(0, 0.005 * v, z(0.012 * v))),
    )
  }
  // Latch and screw heads on the rear edge of the door.
  const latch = new T.Group()
  door.add(latch)
  latch.position.copy(inner(1, 0.53)).add(V(-0.013, 0, 0))
  latch.rotation.set(0, PI / 2, -0.073, 'ZXY')
  const hardware = tools(latch)
  hardware.block(dark, [-s * 0.018, 0, 0.009], [0.042, 0.067, 0.014], 0.005)
  hardware.block(seal, [-s * 0.018, 0, 0.017], [0.039, 0.021, 0.009], 0.003)
  hardware.block(chrome, [-s * 0.018, 0.003, 0.022], [0.017, 0.006, 0.005], 0.002, -0.21)
  for (const i of [-1, 1]) {
    hardware.disk(chrome, [-s * 0.018, i * 0.023, 0.017], 0.004, 0.003, 12)
    hardware.disk(seal, [-s * 0.018, i * 0.023, 0.019], 0.002, 0.002, 6)
  }
  const card = (u: number, v: number, depth = 0.748) => {
    const curve = Math.sin(v * PI)
    return V(
      mix(-0.601 - 0.045 * v - 0.035 * curve, 0.431 + 0.089 * v + 0.007 * curve, u),
      mix(0.259, 0.791 + 0.045 * u, v),
      z(depth),
    )
  }
  patch(parent, 'Door card', slate, 16, 32, card, s > 0)
  patch(parent, 'Backing', dark, 16, 32, (u, v) => card(u, v, 0.768), s < 0)
  for (const k of [0, 1]) {
    patch(parent, 'Binding', slate, 32, 1, (u, v) => card(k, u, 0.748 + 0.02 * v))
    patch(parent, 'Binding', slate, 16, 1, (u, v) => card(u, k, 0.748 + 0.02 * v))
  }
  block(vinyl, [-0.061, 0.779, z(0.742)], [1.176, 0.082, 0.047], 0.014, 0.035)
  block(dark, [-0.061, 0.817, z(0.733)], [1.172, 0.013, 0.022], 0.005, 0.035)
  block(dark, [0.37, 0.837, z(0.726)], [0.036, 0.01, 0.018], 0.004, 0.035)
  const pin = disk(dark, [0.37, 0.849, z(0.725)], 0.0046, 0.027, 12)
  pin.rotation.x = -PI / 2
  block(vinyl, [0.37, 0.865, z(0.725)], [0.021, 0.011, 0.012], 0.004)
  const insert = (u: number, v: number) => {
    const x = mix(
      -0.404 + 0.013 * (1 - v) ** 4 + 0.016 * v ** 5,
      0.447 - 0.014 * (1 - v) ** 5 - 0.012 * v ** 5,
      u,
    )
    return V(x, 0.497 + 0.242 * v + 0.032 * u, z(0.735 - 0.009 * Math.sin(v * PI) * Math.sin(u * PI)))
  }
  patch(parent, 'Tweed inlay', cloth, 40, 25, insert, s > 0)
  for (const k of [0, 1])
    for (const edge of [(t: number) => insert(t, k), (t: number) => insert(k, t)]) {
      sweep(parent, 'Piping', dark, 0.0028, edge, 33)
      patch(parent, 'Inset edge', cloth, 32, 1, (u, v) => edge(u).add(V(0, 0, z(v * 0.014))))
    }
  block(vinyl, [0.011, 0.494, z(0.726)], [0.793, 0.097, 0.047], 0.012, 0.032)
  block(dark, [-0.056, 0.537, z(0.721)], [0.469, 0.035, 0.037], 0.016, 0.032)
  block(seal, [-0.007, 0.543, z(0.711)], [0.171, 0.022, 0.018], 0.009, 0.032)
  block(vinyl, [0.003, 0.532, z(0.712)], [0.138, 0.014, 0.02], 0.006, 0.032)
  // Crank and door pull are below the glass track, visible from the cabin.
  const crank = mat(0x272f37, 0.056, 0.41)
  crank.name = 'Window crank'
  disk(dark, [-0.412, 0.578, z(0.724)], 0.037, 0.021, 32)
  ring(slate, [-0.412, 0.578, z(0.716)], 0.03, 0.003, 36)
  disk(crank, [-0.412, 0.578, z(0.703)], 0.022, 0.024, 28)
  block(crank, [-0.384, 0.548, z(0.696)], [0.095, 0.031, 0.022], 0.009, -0.819)
  disk(vinyl, [-0.355, 0.517, z(0.692)], 0.018, 0.012, 24)
  disk(dark, [-0.355, 0.517, z(0.681)], 0.011, 0.02, 24)
  disk(crank, [-0.355, 0.517, z(0.672)], 0.017, 0.013, 24)
  ring(vinyl, [-0.355, 0.517, z(0.666)], 0.013, 0.0022, 24)
  disk(dark, [-0.412, 0.578, z(0.684)], 0.012, 0.006, 24)
  block(chrome, [-0.412, 0.578, z(0.68)], [0.002, 0.014, 0.002], 0.001, -0.819)
  block(dark, [-0.232, 0.665, z(0.724)], [0.18, 0.079, 0.036], 0.017, 0.041)
  block(seal, [-0.232, 0.665, z(0.709)], [0.162, 0.061, 0.011], 0.005, 0.041)
  block(vinyl, [-0.213, 0.666, z(0.708)], [0.098, 0.019, 0.012], 0.006, -0.07)
  block(vinyl, [-0.172, 0.666, z(0.709)], [0.023, 0.044, 0.014], 0.006, 0.021)
  block(red, [-0.292, 0.668, z(0.707)], [0.011, 0.027, 0.01], 0.004)
  block(dark, [-0.024, 0.375, z(0.727)], [0.714, 0.099, 0.041], 0.019, 0.029)
  block(vinyl, [-0.02, 0.36, z(0.719)], [0.71, 0.076, 0.029], 0.012, 0.029)
  line(
    dark,
    0.002,
    [
      [-0.356, 0.391, z(0.704)],
      [0.317, 0.411, z(0.704)],
    ],
    1,
  )
  block(red, [0.389, 0.372, z(0.738)], [0.079, 0.031, 0.013], 0.006)
  disk(dark, [-0.512, 0.422, z(0.736)], 0.096, 0.027, 44)
  ring(vinyl, [-0.512, 0.422, z(0.721)], 0.092, 0.006, 44)
  disk(seal, [-0.512, 0.422, z(0.72)], 0.085, 0.009, 44)
  for (let j = -14; j <= 14; j++) {
    const h = j * 0.0058
    block(vinyl, [-0.512, 0.422 + h, z(0.714)], [2 * Math.sqrt(0.085 ** 2 - h * h), 0.003, 0.003])
  }
}
