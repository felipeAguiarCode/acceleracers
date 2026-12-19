import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  add,
  oval,
  patch,
  trace,
  sweep,
  tex,
  smooth,
  spline,
  mix,
  mat,
  type XYZ,
  type Finish,
} from './geometry'

const TAU = 2 * PI
const DRIVER = -0.218
const tachoAngle = (rpm: number) => 0.51 * (9 - rpm / 1000)

function material(name: string, color: number, metal = 0.1, rough = 0.53) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}
function graphic(name: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const m = new T.MeshBasicMaterial({ map: tex(w, h, draw), side: T.DoubleSide, toneMapped: false })
  m.name = name
  return m
}
function materials(f: Finish) {
  const upholstery = material('Salzburg corduroy', 0xcf1438, 0, 0.94)
  upholstery.map = tex(256, 256, (c) => {
    for (let i = 0; i < 256; i++) {
      c.fillStyle = i % 3 === 0 ? '#dcdcdc' : '#ffffff'
      c.fillRect(i, 0, 1, 256)
    }
    c.fillStyle = '#28132122'
    for (let i = 0; i < 5000; i++)
      c.fillRect((i * 251) % 256, Math.floor(125 + 121 * Math.sin(i * 31)), 1, 2)
  })
  upholstery.map.wrapS = upholstery.map.wrapT = T.RepeatWrapping
  upholstery.map.repeat.set(2, 5)
  return {
    ...f,
    upholstery,
    piping: material('Seat piping', 0x970a25, 0, 0.89),
    alloy: material('Frame tubes', 0x929da2, 0.61, 0.354),
    shell: material('Cockpit tub', 0x46505c, 0.31, 0.445),
    brass: material('Gold anodised', 0xd69f42, 0.74, 0.31),
    leather: material('Black leather', 0x171619, 0.08, 0.431),
    plate: material('Black anodised aluminium', 0x2c2b30, 0.55, 0.326),
    red: material('Ignition leads', 0xe42816, 0.12, 0.391),
    blue: material('Blue leads', 0x12629e, 0.18, 0.414),
    yellow: material('Lamp amber', 0xefab1b, 0.21, 0.285),
    green: material('Extinguisher green', 0x008356, 0.18, 0.343),
    web: material('Harness webbing', 0x1e2029, 0, 0.781),
  }
}
type Kit = ReturnType<typeof materials>

function shop(g: T.Group) {
  function block(m: T.Material, at: XYZ, d: XYZ, r = 0, tilt = 0) {
    const o = add(g, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...at)
    o.rotation.z = tilt
    return o
  }
  function ring(m: T.Material, p: XYZ, r: number, w: number, n = 36) {
    return add(g, m.name, new T.TorusGeometry(r, w, 6, n), m, ...p)
  }
  function disk(m: T.Material, p: XYZ, r: number, d: number, n = 22) {
    return add(g, m.name, new T.CylinderGeometry(r, r, d, n).rotateX(PI / 2), m, ...p)
  }
  function line(m: T.Material, r: number, ...p: XYZ[]) {
    return trace(
      g,
      m.name,
      m,
      r,
      p.map((a) => V(...a)),
      7,
      false,
      p.length === 2 ? 1 : p.length * 3,
    )
  }
  function label(m: T.Material, p: XYZ, w: number, h: number) {
    return add(g, m.name, new T.PlaneGeometry(w, h), m, ...p)
  }
  return { block, ring, disk, line, label }
}

function print(
  c: CanvasRenderingContext2D,
  string: string,
  x: number,
  y: number,
  size: number,
  colour = '#eee9dd',
) {
  c.fillStyle = colour
  c.font = 'bold ' + size + 'px Arial,sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(string, x, y)
}

function crest() {
  const graphicMark = graphic('Porsche crest', 256, 306, (c) => {
    c.beginPath()
    c.moveTo(7, 8)
    c.lineTo(249, 8)
    c.lineTo(241, 189)
    c.quadraticCurveTo(236, 264, 128, 301)
    c.quadraticCurveTo(20, 264, 15, 189)
    c.closePath()
    c.fillStyle = '#e0ad55'
    c.fill()
    c.clip()
    print(c, 'PORSCHE', 128, 36, 42, '#24160b')
    c.save()
    c.strokeStyle = '#573014'
    c.lineWidth = 7
    c.strokeRect(11, 65, 234, 106)
    c.fillStyle = '#311911'
    c.fillRect(125, 66, 6, 240)
    for (const [x, y] of [
      [128, 68],
      [1, 176],
    ]) {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? '#b52113' : '#1d1209'
        c.fillRect(x, y + 25 * i, 117, 25)
      }
    }
    c.restore()
    c.fillStyle = '#e4b258'
    c.beginPath()
    c.ellipse(128, 166, 48, 62, 0, 0, TAU)
    c.fill()
    c.fillStyle = '#20150a'
    c.fill(
      new Path2D(
        'M97 143L119 119L135 139L132 148L149 167L167 141L156 176L149 191L141 210H126L137 187L120 169L102 179L93 161L101 160L107 168L119 153L115 139Z',
      ),
    )
  })
  graphicMark.alphaTest = 0.4
  return graphicMark
}

function steering(k: Kit) {
  const { plate, seal, leather, alloy, brass, chrome } = k
  const column = new T.Group(),
    wheel = new T.Group()
  column.name = 'Steering_column'
  wheel.name = 'Steering_wheel'
  const rear = shop(column)
  rear.disk(plate, [0, 0, -0.108], 0.012, 0.231)
  rear.disk(seal, [0, 0, -0.088], 0.02, 0.048, 36)
  rear.disk(alloy, [0, 0, -0.057], 0.018, 0.012, 36)
  rear.disk(plate, [0, 0, -0.032], 0.024, 0.05, 36)
  column.position.set(-0.66, 0.46, DRIVER)
  column.rotation.set(0, PI / 2, 0.254, 'ZXY')
  const { disk, ring, label } = shop(wheel)
  const rim = add(
    wheel,
    'Hand-stitched rim',
    new T.TorusGeometry(0.135, 0.011, 14, 100),
    leather,
    0,
    0,
    0.014,
  )
  rim.scale.z = 1.21
  ring(seal, [0, 0, 0.023], 0.1305, 0.0011, 84)
  ring(plate, [0, 0, 0.013], 0.1248, 0.0012, 84)
  for (const a of [0.115, PI - 0.115, -PI / 2]) {
    const form = new T.Shape()
    form.moveTo(0.014, -0.02)
    form.bezierCurveTo(0.038, -0.018, 0.061, -0.012, 0.108, -0.012)
    form.lineTo(0.136, -0.015)
    form.lineTo(0.136, 0.015)
    form.lineTo(0.108, 0.012)
    form.bezierCurveTo(0.061, 0.012, 0.038, 0.018, 0.014, 0.02)
    form.closePath()
    for (const [x, r] of [
      [0.052, 0.0088],
      [0.084, 0.0076],
      [0.111, 0.0057],
    ]) {
      const aperture = new T.Path()
      aperture.absarc(x, 0, r, 0, TAU, true)
      form.holes.push(aperture)
    }
    const spoke = new T.ExtrudeGeometry(form, {
      depth: 0.003,
      bevelEnabled: true,
      bevelThickness: 0.00054,
      bevelSize: 0.00068,
      bevelSegments: 1,
      curveSegments: 14,
    })
    spoke.rotateY(-0.102)
    const bar = add(wheel, 'Drilled spoke', spoke, plate)
    bar.rotation.z = a
    oval(
      wheel,
      'Grip junction',
      leather,
      V(0.128 * Math.cos(a), 0.128 * Math.sin(a), 0.014),
      0.007,
      0.018,
      0.0095,
      20,
    ).rotation.z = a
  }
  disk(plate, [0, 0, 0.001], 0.032, 0.008, 56)
  ring(brass, [0, 0, 0.005], 0.029, 0.0014, 56)
  disk(alloy, [0, 0, 0.005], 0.022, 0.005, 48)
  disk(seal, [0, 0, 0.009], 0.02, 0.006, 44)
  ring(leather, [0, 0, 0.012], 0.0175, 0.0028)
  label(crest(), [0, 0, 0.0122], 0.018, 0.022)
  for (let j = 0; j < 6; j++) {
    const a = (TAU * j) / 6
    const x = 0.025 * Math.sin(a),
      y = 0.025 * Math.cos(a)
    disk(chrome, [x, y, 0.006], 0.003, 0.002, 12)
    disk(seal, [x, y, 0.0072], 0.00145, 0.0005, 6)
  }
  return { column, wheel }
}

function instrumentArt(tach: boolean, pressure = false) {
  return graphic(tach ? 'Tachometer' : 'VDO instruments', 512, 512, (c) => {
    c.translate(256, 256)
    c.fillStyle = '#15161a'
    c.fillRect(-256, -256, 512, 512)
    const sweep = (a: number, r: number, w: number, h: number, color = '#f5efdc') => {
      c.save()
      c.rotate(a)
      c.fillStyle = color
      c.fillRect(-w / 2, -r, w, h)
      c.restore()
    }
    if (tach) {
      const theta = (t: number) => -tachoAngle(t * 1000)
      for (let j = 5; j <= 50; j++) {
        const a = theta(0.2 * j)
        const color = j > 42 ? '#f54529' : '#edece2'
        sweep(a, 239, j % 5 === 0 ? 9 : 5, j % 5 === 0 ? 31 : 14, color)
        if (j % 5 === 0) print(c, '' + j / 5, 174 * Math.sin(a), -174 * Math.cos(a), 52, color)
      }
      print(c, 'UPM', 0, 57, 23)
      print(c, 'x 1000', 0, 78, 20)
      print(c, 'RPM', 0, 98, 20)
      print(c, 'VDO', 178, -3, 24)
      sweep(theta(8.5), 238, 11, 44, '#f63318')
    } else {
      for (let j = 0; j <= 32; j++) {
        const a = (j - 16) * 0.11
        sweep(a, 222, j % 8 === 0 ? 10 : 5, j % 8 === 0 ? 33 : 18)
        if (j % 8 === 0)
          print(c, String(pressure ? j / 4 : 40 + j * 2.5), 156 * Math.sin(a), -156 * Math.cos(a), 44)
      }
      print(c, pressure ? 'kp/cm²' : '°C', 0, 74, 34)
      print(c, 'VDO', 0, 141, 25)
      sweep(pressure ? 0.45 : -0.16, 187, 13, 236)
      c.fillStyle = '#d0d0ce'
      c.beginPath()
      c.arc(0, 0, 17, 0, TAU)
      c.fill()
    }
  })
}

function gauges(body: T.Group, k: Kit) {
  const { plate, alloy, dark, seal, red, yellow, green } = k
  const pod = new T.Group()
  pod.position.set(-0.899, 0.509, DRIVER)
  pod.rotation.set(0, PI / 2, 0.217, 'ZXY')
  body.add(pod)
  const { block, ring, disk } = shop(pod)
  block(dark, [0, 0, -0.014], [0.341, 0.15, 0.031], 0.015)
  block(plate, [0, -0.074, -0.01], [0.352, 0.016, 0.063], 0.005)
  const roof = (u: number, v: number) => {
    const a = u * 2 - 1
    return V(0.182 * a, 0.093 - 0.011 * a ** 2 - 0.102 * a ** 10 - 0.01 * (1 - v), mix(-0.195, 0.065, v))
  }
  patch(pod, 'Gauge hood', dark, 54, 19, roof)
  sweep(pod, 'Binnacle lip', seal, 0.003, (t) => roof(t, 1))
  for (const side of [-1, 1]) {
    patch(pod, 'Gauge hood flank', dark, 13, 2, (u, v) => {
      const p = roof((side + 1) / 2, u)
      p.y -= 0.058 * v
      return p
    })
  }
  for (const [i, [x, y, r]] of [
    [0, 0, 0.061],
    [-0.124, -0.022, 0.036],
    [0.124, -0.022, 0.036],
  ].entries()) {
    disk(plate, [x, y, 0.005], r + 0.005, 0.013, 56)
    ring(alloy, [x, y, 0.011], r + 0.001, 0.0014, 62)
    ring(seal, [x, y, 0.012], r - 0.0012, 0.002, 64)
    add(
      pod,
      i ? 'Oil gauge' : 'Tachometer',
      new T.CircleGeometry(r - 0.002, 64),
      instrumentArt(!i, i === 2),
      x,
      y,
      0.0116,
    )
  }
  for (const [i, [x, y, m]] of (
    [
      [0.145, 0.028, red],
      [0.109, 0.043, yellow],
      [0.078, 0.025, green],
      [-0.084, 0.045, red],
      [-0.128, 0.035, yellow],
    ] as const
  ).entries()) {
    disk(seal, [x, y, 0.007], 0.014, 0.012)
    ring(alloy, [x, y, 0.012], 0.012, 0.001)
    oval(pod, 'Warning lamp ' + i, m, V(x, y, 0.013), 0.011, 0.011, 0.008, 16)
  }
  const pointer = new T.Shape()
  pointer.moveTo(-0.0018, -0.016)
  pointer.lineTo(0.0018, -0.016)
  pointer.lineTo(0.00057, 0.055)
  pointer.lineTo(-0.00057, 0.055)
  pointer.closePath()
  const ink = new T.MeshBasicMaterial({ color: 0xff422e, side: T.DoubleSide, toneMapped: false })
  ink.name = 'Tachometer needle'
  const needle = add(pod, ink.name, new T.ShapeGeometry(pointer), ink, 0, 0, 0.015)
  disk(seal, [0, 0, 0.016], 0.008, 0.005, 28)
  disk(alloy, [0, 0, 0.019], 0.0045, 0.002, 22)
  return (rpm: number) => {
    needle.rotation.z = tachoAngle(Math.max(0, Math.min(10000, rpm)))
  }
}

function buckets(g: T.Group, k: Kit) {
  const { piping, upholstery, seal, alloy, web, brass, dark, red } = k
  // Section through the continuous shell from the front thigh roll to the shoulders.
  const arc = [
    [0, -0.547, 0.249, 0.161, 0.044],
    [0.055, -0.501, 0.253, 0.165, 0.061],
    [0.231, -0.352, 0.202, 0.165, 0.077],
    [0.38, -0.216, 0.182, 0.161, 0.081],
    [0.45, -0.157, 0.192, 0.159, 0.093],
    [0.532, -0.104, 0.231, 0.156, 0.111],
    [0.676, -0.039, 0.35, 0.154, 0.081],
    [0.843, 0.053, 0.491, 0.162, 0.062],
    [0.944, 0.109, 0.562, 0.168, 0.038],
    [1, 0.142, 0.601, 0.157, 0.026],
  ]
  function section(t: number, u: number, driver: boolean, offset = 0) {
    const width = spline(arc, t, 3)
    const d = Math.abs(u)
    const rise = smooth(0.662, 0.997, d)
    const pad = spline(arc, t, 4) * rise + 0.007 * d * d
    const flute =
      0.0045 * (0.5 + 0.5 * Math.cos((18 * t + 0.355) * TAU)) ** 3 * (1 - smooth(0.629, 0.839, d))
    const angle = smooth(0.322, 0.667, t) * 1.016
    const z = driver ? DRIVER + 0.001 : 0.194
    const a = pad + offset - flute
    return V(
      spline(arc, t) + a * Math.sin(angle) * -0.97,
      (spline(arc, t, 2) + Math.cos(angle) * a) * (driver ? 1 : 0.86) + (driver ? 0 : 0.025),
      z + width * u * (driver ? 1 : 0.94),
    )
  }
  const text = graphic('Period harness labels', 256, 128, (c) => {
    c.fillStyle = '#ebbb43'
    c.fillRect(0, 0, 256, 128)
    print(c, 'RACE', 128, 57, 66, '#211912')
    print(c, 'COMPETITION', 128, 101, 24, '#211912')
  })
  for (const driver of [true, false]) {
    patch(g, 'Bucket cushion', upholstery, 133, 28, (u, v) => section(u, 2 * v - 1, driver), true)
    patch(g, 'Bucket moulding', dark, 34, 17, (u, v) => section(u, 2 * v - 1, driver, -0.026))
    for (const i of [0, 1]) {
      const s = 2 * i - 1
      sweep(g, 'Bolster piping', piping, 0.0037, (t) => section(t, 0.795 * s, driver, 0.0018), 44)
      sweep(g, 'Seat welt', upholstery, 0.008, (t) => section(t, s, driver), 62)
      patch(g, 'Seat wing', piping, 43, 5, (u, v) => section(u, s, driver, -0.026 * v))
      patch(g, 'Rolled cushion end', piping, 26, 5, (u, v) => section(i, 2 * u - 1, driver, -0.026 * v))
    }
  }
  const { disk, block, ring } = shop(g)
  const buckle = section(0.433, 0, true, 0.024)
  const buckleDisk = (m: T.Material, r: number, d: number, y: number) => {
    disk(m, [buckle.x, buckle.y + y, buckle.z], r, d, 24).rotation.set(-PI / 2, 0, -0.334, 'ZXY')
  }
  for (const s of [-1, 1]) {
    function shoulder(u: number, v: number) {
      const center = s * mix(0.118, 0.455, smooth(0, 0.624, u))
      return section(mix(0.434, 0.995, u), center + 0.145 * (2 * v - 1), true, 0.011 + 0.006 * (1 - u))
    }
    patch(g, 'Shoulder harness', web, 61, 4, shoulder, true)
    for (const v of [0.02, 0.98]) sweep(g, 'Webbing edge', seal, 0.0014, (t) => shoulder(t, v), 39)
    const mount = shoulder(0.845, 0.5)
    block(alloy, mount.toArray(), [0.007, 0.027, 0.056], 0.002, -0.68)
    block(web, [mount.x - 0.005, mount.y + 0.003, mount.z], [0.007, 0.012, 0.044], 0.001, -0.68)
    patch(g, 'Belt label', text, 5, 2, (u, v) =>
      shoulder(0.617 + v * 0.067, 1 - u).add(V(-0.002, 0.002, 0)),
    )
    const a = shoulder(1, 0.5)
    block(brass, a.toArray(), [0.04, 0.008, 0.052], 0.003)
    const lap = (u: number, v: number) => section(mix(0.375, 0.452, v), s * 0.98 * u, true, 0.014)
    patch(g, 'Lap belt', web, 28, 5, lap, s === -1)
    const clip = lap(0.562, 0.5)
    block(alloy, clip.toArray(), [0.077, 0.008, 0.026], 0.002, -0.133)
    block(web, [clip.x, clip.y + 0.004, clip.z], [0.058, 0.005, 0.012])
  }
  buckleDisk(alloy, 0.035, 0.01, 0)
  buckleDisk(seal, 0.029, 0.01, 0.009)
  buckleDisk(brass, 0.019, 0.005, 0.016)
  block(red, [buckle.x - 0.009, buckle.y + 0.023, buckle.z], [0.034, 0.011, 0.015], 0.004, -0.332)
  ring(brass, [0.17, 0.379, 0.35], 0.017, 0.003).rotation.y = PI / 2
  block(dark, [0.16, 0.655, DRIVER], [0.044, 0.125, 0.185], 0.02, -0.145)
  block(web, [0.138, 0.651, DRIVER], [0.031, 0.107, 0.166], 0.014, -0.145)
}

function electrical(g: T.Group, k: Kit) {
  const { alloy, brass, chrome, shell, seal, plate, web, green, yellow, red, blue } = k
  const panel = new T.Group()
  panel.position.set(-0.867, 0.452, 0.216)
  panel.rotation.set(0, PI / 2, 0.11, 'ZXY')
  g.add(panel)
  const { block, line, disk, ring, label } = shop(panel)
  const printMat = graphic('Switch legends', 1024, 256, (c) => {
    c.fillStyle = '#17171c'
    c.fillRect(0, 0, 1024, 256)
    const text = ['ZÜNDUNG  H', 'ZÜNDUNG  V', 'LICHT', 'PUMPE', 'RES.', 'BENZIN', 'ÖL', 'LÜFTER']
    text.forEach((s, i) => print(c, s, 76 + (i % 4) * 131, i < 4 ? 31 : 151, 19))
    print(c, 'WISCHER', 666, 65, 23)
    print(c, 'START', 893, 65, 23)
  })
  block(plate, [0, 0, -0.031], [0.402, 0.109, 0.062], 0.008)
  label(printMat, [0, 0, 0.001], 0.398, 0.1)
  for (let i = 0; i < 8; i++) {
    const x = -0.169 + 0.051 * (i % 4),
      y = i < 4 ? 0.015 : -0.032
    disk(chrome, [x, y, 0.004], 0.011, 0.006, 6)
    disk(plate, [x, y, 0.009], 0.0079, 0.004)
    const head: XYZ = [x, y + (i === 5 ? -0.009 : 0.009), 0.03]
    line(alloy, 0.0037, [x, y, 0.008], head)
    oval(panel, 'Toggle', seal, V(...head), 0.0052, 0.005, 0.0059, 12)
  }
  for (const x of [0.06, 0.148]) {
    const m = x > 0.08 ? red : web
    disk(chrome, [x, -0.004, 0.005], 0.021, 0.009, 24)
    disk(m, [x, -0.004, 0.018], 0.017, 0.021, 32)
    ring(plate, [x, -0.004, 0.014], 0.018, 0.00175, 32)
    if (x < 0.08) {
      for (let j = 0; j < 13; j++) {
        const a = (j * TAU) / 13
        disk(plate, [x + 0.017 * Math.cos(a), -0.004 + 0.017 * Math.sin(a), 0.019], 0.0017, 0.016, 7)
      }
      block(alloy, [x, 0.006, 0.029], [0.002, 0.011, 0.002])
    }
  }
  // Bare fuse rack and coloured leads mounted on a separate vertical aluminium plate.
  block(shell, [0.005, -0.192, -0.115], [0.231, 0.239, 0.011])
  for (const i of [-1, 1]) {
    disk(alloy, [i * 0.094, -0.096, -0.104], 0.005, 0.007, 6)
    block(plate, [i * 0.049, -0.122, -0.092], [0.069, 0.044, 0.036], 0.004)
    block(web, [i * 0.049, -0.122, -0.072], [0.052, 0.03, 0.008], 0.001)
  }
  block(seal, [0.005, -0.224, -0.098], [0.192, 0.037, 0.036], 0.004)
  for (let j = 0; j < 10; j++) {
    const x = -0.071 + 0.0175 * j
    const jacket = [red, yellow, blue, seal][j % 4]
    line(
      jacket,
      0.0029,
      [x, -0.222, -0.09],
      [x, -0.184, -0.089],
      [x * 0.75, -0.163, -0.085],
      [x * 0.55 + (j < 5 ? -0.022 : 0.022), -0.132, -0.089],
    )
    line(
      jacket,
      0.0027,
      [x, -0.228, -0.092],
      [x, -0.261, -0.093],
      [0.026 + 0.006 * j, -0.283, -0.102],
      [0.111, -0.295 + j * 0.0028, -0.147],
    )
    disk(brass, [x, -0.224, -0.077], 0.005, 0.008, 8)
    block(alloy, [x, -0.197, -0.084], [0.008, 0.016, 0.011])
  }
  for (let i = 0; i < 3; i++) {
    line(
      seal,
      0.005,
      [-0.153, -0.045, -0.051],
      [-0.122, -0.094, -0.081],
      [-0.116 + i * 0.01, -0.16, -0.072],
      [-0.1 + i * 0.012, -0.211, -0.086],
    )
  }
  const cut = graphic('Isolation symbol', 128, 128, (c) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, 128, 128)
    c.strokeStyle = '#fd2b18'
    c.lineWidth = 10
    c.beginPath()
    c.arc(64, 64, 58, 0, TAU)
    c.stroke()
    print(c, 'E', 64, 66, 85, '#dc1e0c')
  })
  label(cut, [-0.17, -0.111, -0.061], 0.041, 0.041)
  disk(red, [-0.17, -0.081, -0.045], 0.006, 0.069)
  block(red, [-0.17, -0.081, -0.009], [0.012, 0.042, 0.011], 0.004, -0.36)
  const tag = graphic('Fire system label', 128, 256, (c) => {
    c.fillStyle = '#e9dfca'
    c.fillRect(0, 0, 128, 256)
    print(c, 'Feuerlösch', 64, 31, 21, '#191719')
    print(c, 'SYSTEM', 64, 51, 22, '#262424')
    print(c, '2,5 kg', 64, 110, 34, '#a52d0c')
    for (let i = 0; i < 9; i++) {
      c.fillStyle = '#403634'
      c.fillRect(14, 165 + 7 * i, 100, 3)
    }
  })
  const p = shop(g)
  p.line(green, 0.044, [-0.948, 0.17, 0.033], [-0.947, 0.361, 0.033])
  oval(g, 'Extinguisher', green, V(-0.948, 0.35, 0.033), 0.044, 0.039, 0.044, 20)
  p.block(brass, [-0.948, 0.391, 0.033], [0.026, 0.038, 0.024], 0.002)
  p.label(tag, [-0.903, 0.262, 0.033], 0.047, 0.091).rotation.y = PI / 2
  for (const y of [0.194, 0.326]) p.ring(alloy, [-0.948, y, 0.033], 0.044, 0.004).rotation.x = PI / 2
}

function gearshift(g: T.Group, k: Kit) {
  const wood = material('Laminated birch', 0xffffff, 0.1, 0.296)
  wood.map = tex(256, 256, (c) => {
    for (let y = 0; y < 256; y++) {
      c.fillStyle = ['#de8e47', '#97491e', '#d58431', '#a35b20'][Math.floor(y / 16) % 4]
      c.fillRect(0, y, 256, 1)
      c.fillStyle = '#54170441'
      c.fillRect(0, y, 256, y % 16 === 0 ? 1 : 0)
    }
  })
  const { line, block, disk } = shop(g)
  const { plate, alloy, seal, chrome } = k
  block(seal, [-0.461, 0.2, -0.431], [0.167, 0.068, 0.057], 0.008)
  block(plate, [-0.458, 0.231, -0.431], [0.156, 0.016, 0.052], 0.004)
  block(seal, [-0.458, 0.239, -0.431], [0.124, 0.003, 0.017], 0.001)
  line(plate, 0.009, [-0.502, 0.218, -0.423], [0.17, 0.18, -0.425])
  line(chrome, 0.0062, [-0.442, 0.233, -0.433], [-0.447, 0.404, -0.415])
  line(alloy, 0.011, [-0.442, 0.231, -0.432], [-0.443, 0.266, -0.43])
  line(plate, 0.0088, [-0.447, 0.389, -0.416], [-0.447, 0.408, -0.414])
  oval(g, 'Wood shift knob', wood, V(-0.447, 0.422, -0.414), 0.021, 0.021, 0.021, 32)
  for (const sign of [1, -1]) {
    disk(chrome, [-0.456 + sign * 0.061, 0.242, -0.416], 0.004, 0.005, 6).rotation.x = PI / 2
  }
}

function tub(g: T.Group, k: Kit) {
  const { alloy, shell, plate, web, seal, dark, red, brass } = k
  const { block, disk, line } = shop(g)
  block(shell, [-0.628, 0.128, 0], [1.646, 0.01, 0.938])
  block(shell, [0.193, 0.371, 0], [0.014, 0.5, 0.935])
  block(dark, [-1.447, 0.331, 0], [0.015, 0.414, 0.928])
  block(web, [-1.065, 0.409, 0.008], [0.418, 0.026, 0.921], 0.01)
  block(plate, [-0.843, 0.416, DRIVER], [0.027, 0.031, 0.462], 0.012)
  patch(g, 'Dash scuttle', web, 29, 26, (u, v) => {
    const s = u * 2 - 1
    const x = mix(-0.856, -1.365 + 0.303 * s ** 2, v)
    return V(x, mix(0.415 + 0.08 * smooth(-0.095, 0.028, s), 0.544, v) + 0.005 * s * s, 0.47 * s)
  })
  line(seal, 0.008, [-0.86, 0.425, -0.448], [-0.86, 0.426, -0.2], [-0.86, 0.428, -0.015])
  for (const s of [-1, 1]) {
    const z = s * 0.466
    block(shell, [-0.625, 0.304, z], [1.624, 0.364, 0.012])
    patch(g, 'Side tub', shell, 16, 6, (u, v) => {
      const x = mix(-1.3, -0.733, u)
      return V(x, 0.477 + 0.094 * v, 0.466 * s)
    })
    line(plate, 0.011, [-1.28, 0.538, z], [-0.75, 0.575, z])
    block(plate, [-0.559, 0.372, 0.455 * s], [0.032, 0.033, 0.02], 0.004)
    block(shell, [-0.308, 0.466, 0.489 * s], [0.878, 0.049, 0.061], 0.012)
    block(plate, [-0.31, 0.478, 0.477 * s], [0.744, 0.029, 0.034], 0.01)
    for (let n = 0; n < 9; n++) disk(alloy, [-0.716 + 0.1 * n, 0.456, z - s * 0.0075], 0.003, 0.003, 8)
    line(alloy, 0.012, [-1.43, 0.141, z * 0.932], [0.17, 0.141, z * 0.932])
    line(alloy, 0.013, [-1.438, 0.439, z * 0.955], [-0.81, 0.441, z * 0.955])
    line(alloy, 0.012, [-0.812, 0.441, z * 0.955], [-0.528, 0.146, z * 0.932])
    line(alloy, 0.012, [-1.416, 0.149, z * 0.913], [-0.812, 0.441, z * 0.955])
    line(plate, 0.01, [0.179, 0.142, z * 0.933], [0.179, 0.59, z * 0.913])
    line(
      alloy,
      0.016,
      [0.168, 0.584, z * 0.936],
      [0.168, 0.738, z * 0.836],
      [0.168, 0.788, z * 0.666],
      [0.168, 0.789, 0],
    )
    line(seal, 0.014, [0.168, 0.778, z * 0.725], [0.148, 0.535, z * 0.931], [0.133, 0.465, z * 0.938])
    line(alloy, 0.015, [0.173, 0.157, z * 0.883], [0.177, 0.617, 0])
    for (let i = 0; i < 3; i++)
      line(
        i === 1 ? plate : alloy,
        0.005,
        [-0.827, 0.345 + 0.012 * i, z * 0.966],
        [-0.561, 0.167 + 0.012 * i, z * 0.953],
        [-0.117, 0.16 + 0.015 * i, z * 0.934],
        [0.17, 0.17 + 0.014 * i, z * 0.943],
      )
  }
  line(alloy, 0.012, [-0.906, 0.432, -0.457], [-0.906, 0.432, 0.457])
  line(alloy, 0.013, [-0.911, 0.423, -0.059], [-0.7, 0.151, -0.035])
  line(
    shell,
    0.018,
    [-0.704, 0.149, -0.034],
    [-0.561, 0.146, -0.016],
    [-0.022, 0.148, -0.012],
    [0.167, 0.191, 0.015],
  )
  line(
    seal,
    0.007,
    [-1.102, 0.212, -0.036],
    [-0.66, 0.17, 0.015],
    [-0.003, 0.17, 0.016],
    [0.162, 0.261, 0.024],
  )
  line(
    red,
    0.0035,
    [-1.088, 0.225, -0.032],
    [-0.682, 0.183, 0.011],
    [-0.22, 0.178, 0.014],
    [0.155, 0.281, 0.024],
  )
  block(alloy, [-1.078, 0.144, -0.226], [0.369, 0.016, 0.321], 0.006)
  for (let i = 0; i < 14; i++) block(plate, [-1.106 + 0.012 * i, 0.152, -0.222], [0.002, 0.003, 0.237])
  for (let j = -1; j < 2; j++) {
    const z = DRIVER + 0.096 * j
    const h = j < 0 ? 0.115 : 0.067
    block(shell, [-1.251, 0.203, z], [0.03, 0.119, 0.027], 0.005, -0.136)
    disk(brass, [-1.235, 0.158, z], 0.022, 0.041)
    block(plate, [-1.223, 0.248, z], [0.014, h + 0.006, 0.063], 0.003, -0.236)
    block(alloy, [-1.216, 0.249, z], [0.015, h, 0.056], 0.003, -0.236)
    for (let i = -1; i < 2; i++)
      for (const side of [-1, 1]) {
        disk(
          seal,
          [-1.207 - 0.004 * i, 0.252 + 0.017 * i, z + side * 0.014],
          0.005,
          0.003,
          10,
        ).rotation.y = PI / 2
      }
    line(alloy, 0.006, [-1.458, 0.234, z], [-1.239, 0.248, z])
  }
  // Reserve shutoff at the foot of the instrument hood.
  line(alloy, 0.005, [-0.922, 0.474, 0.018], [-0.922, 0.515, 0.018])
  line(red, 0.005, [-0.922, 0.514, 0.018], [-0.941, 0.524, 0.018])
  for (const s of [-1, 1]) {
    const z = 0.426 * s
    line(
      seal,
      0.012,
      [-1.163, 0.332, z],
      [-0.947, 0.428, z * 0.94],
      [-0.692, 0.445, z * 0.98],
      [-0.551, 0.38, z * 1.093],
    )
    line(
      red,
      0.004,
      [-1.192, 0.317, z],
      [-0.932, 0.412, z * 0.95],
      [-0.703, 0.428, z * 0.981],
      [-0.557, 0.378, z * 1.091],
    )
  }
}

export function createCabin(body: T.Group, finish: Finish) {
  const k = materials(finish)
  const controls = steering(k)
  const setDisplay = gauges(body, k)
  setDisplay(1200)
  tub(body, k)
  buckets(body, k)
  gearshift(body, k)
  electrical(body, k)
  return { ...controls, setDisplay }
}
