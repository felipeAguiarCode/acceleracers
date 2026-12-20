import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, oval, patch, PI, tex, trace, V, type Finish } from './geometry'

const TAU = 2 * PI
const { sin, cos } = Math
const FLOOR = 0.454
const material = (name: string, color: number, metal = 0.12, rough = 0.43) => {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}
const box = (
  g: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  r = 0,
) =>
  add(g, m.name, r ? new RoundedBoxGeometry(a, b, c, 1, r) : new T.BoxGeometry(a, b, c), m, x, y, z)

const disk = (
  g: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  n = 28,
) => add(g, m.name, new T.CylinderGeometry(r, r, h, n), m, x, y, z)
const ring = (g: T.Group, m: T.Material, r: number, h: number, y: number) => {
  const torus = add(g, m.name, new T.TorusGeometry(r, h, 7, 80), m, 0, y)
  torus.rotation.x = -PI / 2
  return torus
}
const lathe = (g: T.Group, m: T.Material, pts: number[][], n = 84) =>
  add(
    g,
    m.name,
    new T.LatheGeometry(
      pts.map(([r, h]) => new T.Vector2(r, h)),
      n,
    ),
    m,
  )
function label(name: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const m = material(name, 0xffffff, 0, 0.42)
  m.map = tex(w, h, draw)
  return m
}

function addSpare(g: T.Group, f: Finish, steel: T.Material) {
  g.position.set(1.989, FLOOR, -0.275)
  const rubber = material('Spare • Polyglas', 0x1b1c21, 0.04, 0.61)
  const rim = material('Spare • stamped steel', 0x393c43, 0.63, 0.31)
  // Raised shoulder with block tread and a rolled rim, laid flat in the well.
  lathe(g, rubber, [
    [0.184, 0.01],
    [0.195, 0.004],
    [0.232, 0.0001],
    [0.278, 0.001],
    [0.304, 0.01],
    [0.316, 0.019],
    [0.323, 0.032],
    [0.326, 0.049],
    [0.326, 0.146],
    [0.323, 0.165],
    [0.316, 0.177],
    [0.307, 0.186],
    [0.286, 0.193],
    [0.274, 0.197],
    [0.226, 0.197],
    [0.213, 0.193],
    [0.202, 0.186],
    [0.185, 0.187],
    [0.184, 0.01],
  ])
  for (let i = 0; i < 64; i++) {
    const a = (TAU * i) / 64
    for (const s of [-1, 1]) {
      const tread = box(g, rubber, 0, 0.096 + s * 0.037, 0.328, 0.026, 0.062, 0.006)
      tread.position.set(0.328 * sin(a), 0.096 + s * 0.037, 0.328 * cos(a))
      tread.rotation.order = 'YXZ'
      tread.rotation.y = a
      tread.rotation.z = s * 0.12
    }
  }
  for (const h of [0.091, 0.101]) ring(g, rubber, 0.326, 0.004, h)
  for (const r of [0.224, 0.286]) ring(g, rubber, r, 0.0018, r < 0.23 ? 0.196 : 0.193)
  const letters = label('Spare • raised white letters', 1024, 1024, (c) => {
    c.fillStyle = '#1b1c21'
    c.fillRect(0, 0, 1024, 1024)
    c.fillStyle = '#e6dece'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.translate(512, 512)
    const write = (word: string, start: number, step: number, size: number) => {
      c.font = 'italic 900 ' + size + 'px Arial'
      for (const [i, ch] of [...word].entries()) {
        c.save()
        c.rotate(start + step * (i - 0.5 * (word.length - 1)))
        c.fillText(ch, 0, -451)
        c.restore()
      }
    }
    write('GOODYEAR', 0.18, 0.122, 66)
    write('POLYGLAS GT', PI + 0.18, 0.106, 54)
    write('F70 - 15', -PI / 2 + 0.18, 0.046, 23)
    write('TUBELESS', PI / 2 + 0.18, 0.044, 21)
  })
  const sidewall = patch(g, 'Goodyear sidewall', letters, 112, 2, (u, v) => {
    const a = u * TAU,
      r = 0.227 + 0.048 * v
    return V(-r * cos(a), 0.1975, -r * sin(a))
  })
  // Planar artwork projected onto an annulus instead of an alpha plane.
  const { position, uv: coords } = sidewall.geometry.attributes
  for (let i = 0; i < position.count; i++)
    coords.setXY(i, 0.5 - position.getZ(i) / 0.57, 0.5 - position.getX(i) / 0.57)
  lathe(g, rim, [
    [0.196, 0.006],
    [0.198, 0.012],
    [0.193, 0.017],
    [0.185, 0.023],
    [0.174, 0.062],
    [0.183, 0.159],
    [0.196, 0.178],
    [0.197, 0.188],
    [0.191, 0.189],
    [0.179, 0.176],
    [0.173, 0.168],
    [0.163, 0.094],
    [0.145, 0.072],
    [0.134, 0.076],
    [0.106, 0.105],
    [0.084, 0.11],
    [0.021, 0.111],
  ])
  ring(g, steel, 0.196, 0.0021, 0.188)
  ring(g, rim, 0.116, 0.005, 0.097)
  disk(g, f.seal, 0, 0.042, 0, 0.158, 0.015)
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5
    const slot = oval(
      g,
      'Rim opening',
      f.seal,
      V(0.14 * sin(a), 0.0796, 0.14 * cos(a)),
      0.035,
      0.004,
      0.011,
      22,
    )
    slot.rotation.y = a
    disk(g, f.seal, 0.059 * sin(a), 0.111, 0.059 * cos(a), 0.01, 0.002)
  }
  // The jack base doubles as the spare hold-down plate.
  const p = box(g, steel, 0, 0.119, 0, 0.171, 0.012, 0.118, 0.006)
  p.rotation.y = 0.3
  for (const side of [-1, 1]) {
    const lip = box(
      g,
      steel,
      0.015 * sin(0.3) * side,
      0.132,
      0.046 * side,
      0.163,
      0.027,
      0.008,
      0.002,
    )
    lip.rotation.y = 0.3
  }
  disk(g, rim, 0, 0.133, 0, 0.038, 0.018)
  disk(g, f.chrome, 0, 0.153, 0, 0.008, 0.048)
  disk(g, steel, 0, 0.149, 0, 0.018, 0.015, 6)
  for (const s of [1, -1]) {
    const ear = box(g, steel, 0.024 * s, 0.156, 0, 0.035, 0.01, 0.013, 0.004)
    ear.rotation.z = 0.37 * s
  }
  disk(g, f.seal, 0.147, 0.145, 0.097, 0.006, 0.053)
  disk(g, f.chrome, 0.147, 0.176, 0.097, 0.005, 0.009)
}

function addJack(g: T.Group, f: Finish, steel: T.Material) {
  const blue = material('Bumper jack • enamel', 0x466174, 0.53, 0.32)
  const canvas = material('Tools • canvas', 0x29343c, 0.04, 0.89)
  box(g, steel, 2.096, 0.031, 0.467, 0.837, 0.031, 0.034, 0.003)
  for (let i = 0; i < 38; i++) box(g, f.dark, 1.71 + i * 0.021, 0.0468, 0.467, 0.009, 0.002, 0.021)
  box(g, blue, 2.198, 0.059, 0.467, 0.156, 0.107, 0.088, 0.008)
  box(g, blue, 2.198, 0.078, 0.395, 0.117, 0.068, 0.08, 0.009)
  box(g, blue, 2.194, 0.081, 0.347, 0.129, 0.092, 0.021, 0.004)
  for (const x of [2.153, 2.242]) {
    disk(g, f.chrome, x, 0.114, 0.467, 0.01, 0.008, 6)
    disk(g, f.chrome, x, 0.113, 0.383, 0.006, 0.008, 6)
  }
  const crank = disk(g, steel, 2.16, 0.119, 0.462, 0.013, 0.111)
  crank.rotation.z = PI / 2 - 0.41
  const socket = disk(g, f.dark, 2.21, 0.14, 0.462, 0.009, 0.006)
  socket.rotation.z = PI / 2 - 0.41
  for (const x of [1.846, 2.424]) {
    box(g, f.seal, x, 0.008, 0.467, 0.04, 0.016, 0.098, 0.003)
    trace(g, 'Mast clip', f.chrome, 0.003, [
      V(x, 0.008, 0.428),
      V(x, 0.049, 0.442),
      V(x, 0.052, 0.489),
      V(x, 0.008, 0.511),
    ])
  }
  // Soft tool roll with two straps and fold-over flap.
  box(g, canvas, 2.174, 0.044, 0.17, 0.522, 0.089, 0.147, 0.031)
  box(g, canvas, 2.174, 0.085, 0.166, 0.513, 0.018, 0.122, 0.008)
  for (const x of [2.025, 2.323]) {
    box(g, f.seal, x, 0.051, 0.17, 0.032, 0.098, 0.157, 0.01)
    box(g, steel, x, 0.101, 0.17, 0.026, 0.005, 0.031, 0.002)
    box(g, canvas, x, 0.104, 0.17, 0.016, 0.002, 0.021)
  }
  const patchMat = label('Tools • Mopar', 512, 192, (c) => {
    c.fillStyle = '#182c54'
    c.fillRect(0, 0, 512, 192)
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'italic 900 105px Arial'
    c.fillText('MOPAR', 256, 110)
    c.font = 'bold 42px Arial'
    c.fillText('CHRYSLER PARTS', 256, 164)
  })
  patch(g, 'Woven label', patchMat, 1, 1, (u, v) => V(2.244 - 0.14 * u, 0.0943, 0.14 + 0.056 * v))
  trace(
    g,
    'Lug wrench',
    steel,
    0.009,
    [
      V(1.839, 0.016, 0.314),
      V(2.337, 0.016, 0.314),
      V(2.41, 0.017, 0.316),
      V(2.447, 0.018, 0.346),
      V(2.45, 0.018, 0.389),
    ],
    12,
  )
  const end = disk(g, f.chrome, 2.45, 0.018, 0.394, 0.016, 0.042, 8)
  end.rotation.x = PI / 2
}

function addTank(g: T.Group, f: Finish, steel: T.Material) {
  const satin = material('Nitrous • silver cylinder', 0xc5cbd2, 0.72, 0.265)
  const gold = material('Nitrous • brass', 0xefaf43, 0.73, 0.228)
  const anodized = material('Nitrous • anodised blue', 0x1552be, 0.56, 0.238)
  const red = material('Nitrous • valve', 0xd6180d, 0.42, 0.312)
  const x = 2.039,
    y = 0.112
  const tank = lathe(g, satin, [
    [0.001, 0.102],
    [0.061, 0.102],
    [0.077, 0.107],
    [0.084, 0.12],
    [0.085, 0.136],
    [0.085, 0.472],
    [0.083, 0.497],
    [0.072, 0.519],
    [0.052, 0.536],
    [0.031, 0.543],
    [0.023, 0.547],
    [0.022, 0.566],
    [0.002, 0.566],
  ])
  tank.rotation.x = PI / 2
  tank.position.set(x, y, 0)
  for (const z of [0.166, 0.466]) {
    box(g, f.dark, x, 0.011, z, 0.244, 0.022, 0.036, 0.005)
    for (const s of [-1, 1]) disk(g, steel, x + 0.105 * s, 0.025, z, 0.009, 0.009, 6)
    for (const [r, width, m] of [
      [0.089, 0.036, f.dark],
      [0.092, 0.024, steel],
    ] as const) {
      patch(g, 'Bottle strap', m, 56, 1, (u, v) => {
        const a = (u - 0.5) * 4.604
        return V(x + r * sin(a), y + r * cos(a), z + width * (v - 0.5))
      })
    }
    box(g, steel, x, 0.033, z, 0.138, 0.035, 0.026, 0.006)
    box(g, f.dark, x, 0.205, z, 0.033, 0.011, 0.026, 0.002)
    disk(g, f.chrome, x, 0.214, z, 0.008, 0.009, 6)
  }
  const graphic = label('Nitrous • racing label', 768, 480, (c) => {
    c.fillStyle = '#12409a'
    c.fillRect(0, 0, 768, 480)
    c.fillStyle = '#ed5312'
    c.fillRect(0, 0, 768, 48)
    c.fillStyle = '#fff'
    c.fillRect(0, 56, 768, 9)
    c.textAlign = 'center'
    c.font = 'italic 900 262px Arial'
    c.fillText('NOS', 384, 300)
    c.font = 'italic bold 42px Arial'
    c.fillText('NITROUS OXIDE SYSTEMS', 384, 367)
    c.fillStyle = '#f06511'
    c.fillRect(0, 401, 768, 55)
    c.fillStyle = 'white'
    c.font = 'bold 31px Arial'
    c.fillText('RACING  •  10 LB', 384, 442)
  })
  patch(g, 'Cylinder graphics', graphic, 1, 38, (u, v) => {
    const a = (0.5 - v) * 1.82
    return V(x + 0.0854 * sin(a), y + 0.0854 * cos(a), 0.438 - 0.244 * u)
  })
  box(g, gold, x, y, 0.579, 0.042, 0.038, 0.061, 0.005)
  disk(g, gold, x, 0.143, 0.585, 0.011, 0.034, 6)
  disk(g, red, x, 0.164, 0.585, 0.025, 0.01)
  for (let j = 0; j < 7; j++) {
    const a = (TAU * j) / 7
    disk(g, red, x + 0.021 * sin(a), 0.164, 0.585 + 0.021 * cos(a), 0.008, 0.012, 12)
  }
  disk(g, steel, x, 0.172, 0.585, 0.006, 0.005, 6)
  for (const s of [-1, 1]) {
    const valve = disk(g, s === 1 ? red : anodized, x + s * 0.032, y, 0.579, 0.015, 0.03, 6)
    valve.rotation.z = PI / 2
  }
  disk(g, f.seal, 1.69, 0.005, 0.423, 0.021, 0.01)
  const pressure = label('Nitrous • gauge', 192, 192, (c) => {
    c.fillStyle = '#101117'
    c.fillRect(0, 0, 192, 192)
    c.translate(96, 96)
    for (let i = 0; i <= 24; i++) {
      const a = PI * (-0.72 + (1.44 * i) / 24)
      c.save()
      c.rotate(a)
      c.fillStyle = i < 17 ? 'white' : '#f94824'
      c.fillRect(-2, -82, 4, i % 4 === 0 ? 22 : 12)
      c.restore()
    }
    c.textAlign = 'center'
    c.fillStyle = 'white'
    c.font = 'bold 27px Arial'
    c.fillText('PSI', 0, 58)
    c.rotate(0.39)
    c.fillStyle = '#ff531c'
    c.fillRect(-4, -62, 8, 80)
  })
  disk(g, gold, x + 0.057, 0.117, 0.579, 0.009, 0.03)
  disk(g, f.chrome, x + 0.057, 0.136, 0.579, 0.026, 0.012)
  const gauge = add(
    g,
    'Bottle gauge',
    new T.CircleGeometry(0.023, 32),
    pressure,
    x + 0.057,
    0.1425,
    0.579,
  )
  gauge.rotation.order = 'YXZ'
  gauge.rotation.x = -PI / 2
  gauge.rotation.y = PI / 2
  trace(
    g,
    'Braided line',
    steel,
    0.006,
    [
      V(x - 0.039, y, 0.579),
      V(x - 0.074, y, 0.579),
      V(x - 0.121, 0.088, 0.565),
      V(x - 0.159, 0.03, 0.418),
      V(1.786, 0.025, 0.382),
      V(1.703, 0.027, 0.419),
      V(1.69, 0.008, 0.423),
    ],
    10,
  )
}

function addToolbox(g: T.Group, f: Finish, steel: T.Material) {
  const red = material('Tools • scarlet enamel', 0xc0250d, 0.34, 0.273)
  const x = 2.386,
    z = 0.338
  box(g, red, x, 0.062, z, 0.197, 0.124, 0.431, 0.012)
  box(g, f.seal, x, 0.124, z, 0.198, 0.009, 0.432, 0.004)
  box(g, red, x, 0.149, z, 0.2, 0.044, 0.435, 0.009)
  box(g, red, x, 0.172, z, 0.164, 0.015, 0.395, 0.007)
  for (const s of [-1, 1]) {
    const at = z + s * 0.151
    box(g, steel, x + 0.101, 0.124, at, 0.009, 0.069, 0.031, 0.002)
    box(g, f.dark, x + 0.106, 0.123, at, 0.005, 0.043, 0.02, 0.002)
    box(g, f.chrome, x + 0.11, 0.121, at, 0.007, 0.035, 0.017, 0.002)
    box(g, steel, x, 0.182, z + s * 0.081, 0.058, 0.006, 0.031, 0.002)
  }
  trace(
    g,
    'Handle',
    steel,
    0.006,
    [
      V(x, 0.182, z - 0.081),
      V(x, 0.226, z - 0.076),
      V(x, 0.231, z - 0.046),
      V(x, 0.231, z + 0.046),
      V(x, 0.226, z + 0.076),
      V(x, 0.182, z + 0.081),
    ],
    10,
  )
  const grip = disk(g, f.seal, x, 0.231, z, 0.011, 0.127)
  grip.rotation.x = PI / 2
  const badge = label('Tools • garage badge', 512, 160, (c) => {
    c.fillStyle = '#f5eee3'
    c.fillRect(0, 0, 512, 160)
    c.fillStyle = '#151720'
    c.fillRect(8, 8, 496, 144)
    c.fillStyle = '#fff9eb'
    c.textAlign = 'center'
    c.font = 'italic 900 76px Arial'
    c.fillText('TORETTO', 256, 86)
    c.font = 'bold 37px Arial'
    c.fillText('LOS ANGELES', 256, 135)
  })
  patch(g, 'Workshop decal', badge, 1, 1, (u, v) =>
    V(x + 0.099, 0.042 + 0.052 * v, z + 0.081 - 0.162 * u),
  )
}

function contact(g: T.Group, x: number, z: number, length: number, width: number, round = false) {
  const shadow = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
  shadow.name = 'Trunk • contact shade'
  shadow.map = tex(192, 192, (c) => {
    const data = c.createImageData(192, 192)
    const e = round ? 2 : 5
    for (let i = 0; i < 192 * 192; i++) {
      const u = Math.abs(((i % 192) - 95.5) / 96)
      const v = Math.abs((Math.floor(i / 192) - 95.5) / 96)
      const radius = (u ** e + v ** e) ** (1 / e)
      data.data[4 * i + 3] = 198 * Math.min(1, Math.max(0, 1 - radius) * 3.25) ** 2
    }
    c.putImageData(data, 0, 0)
  })
  patch(g, shadow.name, shadow, 1, 1, (u, v) =>
    V(x + length * (v - 0.5), 0.0007, z + width * (u - 0.5)),
  )
}

export function createCargo(body: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const steel = material('Tools • galvanised steel', 0x939fa7, 0.66, 0.302)
  const spare = new T.Group(),
    normal = new T.Group(),
    film = new T.Group()
  spare.name = 'Spare wheel'
  normal.name = 'Jack and tools'
  film.name = 'Garage kit'
  addSpare(spare, f, steel)
  addJack(normal, f, steel)
  addTank(film, f, steel)
  addToolbox(film, f, steel)
  contact(spare, 0, 0, 0.714, 0.714, true)
  contact(normal, 2.174, 0.17, 0.617, 0.225)
  contact(normal, 2.097, 0.464, 0.948, 0.166)
  contact(film, 2.386, 0.338, 0.289, 0.556)
  contact(film, 2.039, 0.345, 0.294, 0.574)
  normal.position.y = FLOOR + 0.0005
  film.position.y = FLOOR
  for (const g of [spare, normal, film]) {
    merge(g)
    g.userData.dynamic = true
    body.add(g)
  }
  const setMovie = (movie: boolean) => {
    normal.visible = !movie
    film.visible = movie
  }
  setMovie(false)
  return setMovie
}
