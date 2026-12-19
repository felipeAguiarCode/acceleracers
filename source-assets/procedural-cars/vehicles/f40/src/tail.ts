import * as T from 'three'
import { hood } from './body'
import { add, haloTexture, mat, mix, oval, patch, PI, tex, V, type Finish } from './geometry'

type Point = [number, number]
const halfPi = PI / 2

function bilateral(half: Point[]): Point[] {
  const other = half
    .slice()
    .reverse()
    .filter(([z]) => z !== 0)
  return [...half, ...other.map(([z, y]): Point => [-z, y])]
}

function polygon(points: Point[]) {
  return new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
}

function rounded(w: number, h: number, radius: number, y: number, z = 0): Point[] {
  const points: Point[] = []
  for (let k = 0; k < 4; k++) {
    const x0 = z + (k === 0 || k === 3 ? 1 : -1) * (w / 2 - radius)
    const y0 = y + (k < 2 ? 1 : -1) * (h / 2 - radius)
    for (let j = 0; j <= 5; j++) {
      const a = (k + j / 5) * halfPi
      points.push([x0 + radius * Math.cos(a), y0 + radius * Math.sin(a)])
    }
  }
  return points
}

function solid(shape: T.Shape, length: number, edge: number) {
  return new T.ExtrudeGeometry(shape, {
    depth: length,
    steps: 1,
    bevelEnabled: edge > 0,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 4,
    curveSegments: 5,
  })
}

// Raked uprights follow the rear clamshell. The embossed letters share that rake.
function wing(root: T.Group, f: Finish) {
  const { paint, seal } = f
  const outerZ = (y: number) => 0.942 - (y - 0.8) * 0.192
  const support = polygon([
    [1.571, 0.779],
    [1.573, 0.799],
    [1.613, 0.815],
    [1.651, 0.841],
    [1.687, 0.877],
    [1.726, 0.935],
    [1.807, 1.072],
    [1.828, 1.097],
    [1.851, 1.108],
    [2.089, 1.108],
    [2.108, 1.099],
    [2.114, 1.083],
    [2.124, 1.055],
    [2.134, 1.019],
    [2.141, 0.988],
    [2.147, 0.956],
    [2.151, 0.93],
    [2.153, 0.912],
    [2.154, 0.897],
    [2.155, 0.881],
    [2.155, 0.792],
    [2.136, 0.77],
  ])
  const glyphs = [
    polygon([
      [0, 0],
      [0.013, 0.07],
      [0.084, 0.07],
      [0.082, 0.058],
      [0.028, 0.058],
      [0.025, 0.043],
      [0.067, 0.043],
      [0.065, 0.031],
      [0.023, 0.031],
      [0.017, 0],
    ]),
    polygon([
      [0.075, 0.028],
      [0.124, 0.07],
      [0.148, 0.07],
      [0.14, 0.029],
      [0.154, 0.029],
      [0.152, 0.017],
      [0.138, 0.017],
      [0.135, 0],
      [0.118, 0],
      [0.121, 0.017],
      [0.073, 0.017],
    ]),
    polygon([
      [0.156, 0.012],
      [0.164, 0.055],
      [0.178, 0.07],
      [0.227, 0.07],
      [0.237, 0.057],
      [0.229, 0.013],
      [0.214, 0],
      [0.166, 0],
    ]),
  ]
  glyphs[1].holes.push(
    polygon([
      [0.1, 0.029],
      [0.129, 0.055],
      [0.124, 0.029],
    ]),
  )
  glyphs[2].holes.push(
    polygon([
      [0.175, 0.018],
      [0.18, 0.05],
      [0.187, 0.057],
      [0.212, 0.057],
      [0.218, 0.051],
      [0.212, 0.019],
      [0.205, 0.013],
      [0.18, 0.013],
    ]),
  )

  for (const s of [-1, 1]) {
    const g = solid(support, 0.036, 0.006)
    const coords = g.getAttribute('position')
    for (let i = 0; i < coords.count; i++) {
      const inner = s > 0 ? coords.getZ(i) - 0.042 : -0.006 - coords.getZ(i)
      coords.setZ(i, s * (outerZ(coords.getY(i)) + inner))
    }
    g.computeVertexNormals()
    add(root, 'Integrated rear wing • upright', g, paint)
    for (const glyph of glyphs) {
      const relief = solid(glyph, 0.003, 0.0008)
      const p = relief.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const y = 0.854 + p.getY(i)
        const x = 1.955 + s * (p.getX(i) - 0.118)
        p.setXYZ(i, x, y, s * (outerZ(y) + p.getZ(i) - 0.0003))
      }
      relief.computeVertexNormals()
      add(root, 'F40 • moulded relief', relief, paint)
    }
    for (const x of [1.865, 1.98, 2.073]) {
      oval(root, 'Wing fastener', seal, V(x, 1.1149, s * 0.861), 0.0058, 0.0015, 0.0058, 10)
    }
  }

  // Slightly swept inverted airfoil, with a flat closing edge.
  const section = polygon([
    [1.825, 1.098],
    [1.83, 1.091],
    [1.85, 1.084],
    [1.89, 1.079],
    [1.951, 1.079],
    [2.008, 1.085],
    [2.065, 1.096],
    [2.112, 1.104],
    [2.112, 1.112],
    [2.044, 1.109],
    [1.96, 1.108],
    [1.887, 1.112],
    [1.841, 1.11],
  ])
  const blade = solid(section, 1.739, 0.0025)
  const p = blade.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) - 0.8695
    const centre = 1 - (z / 0.87) ** 2
    p.setXYZ(i, p.getX(i) + 0.038 * centre, p.getY(i) + 0.0015 * centre, z)
  }
  blade.computeVertexNormals()
  add(root, 'F40 • rear wing blade', blade, paint)
}

// Staggered round holes with a partially open background reveal the mufflers.
function meshFinish() {
  const map = tex(256, 256, (c) => {
    c.fillStyle = '#35383d'
    c.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 17; j++)
      for (let i = 0; i < 17; i++) {
        const x = i * 16 - (j % 2) * 8,
          y = j * 16
        c.beginPath()
        c.arc(x, y, 6.55, 0, PI * 2)
        c.fillStyle = 'rgba(0,0,0,.83)'
        c.fill()
        c.globalCompositeOperation = 'destination-out'
        c.fillStyle = 'rgba(0,0,0,.3)'
        c.fill()
        c.globalCompositeOperation = 'source-over'
      }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(8.6, 1.37)
  const m = new T.MeshStandardMaterial({
    map,
    metalness: 0.46,
    roughness: 0.44,
    transparent: true,
    depthWrite: false,
  })
  m.name = 'Rear perforated grille'
  return m
}

export function createTail(body: T.Group, f: Finish): (brake: boolean, lights: boolean) => void {
  const root = new T.Group()
  root.name = 'F40 • rear assembly'
  body.add(root)
  const { paint, dark, seal, chrome, carbon } = f
  const alloy = mat(0x414244, 0.75, 0.46)
  const cavity = mat(0x020305, 0.01, 0.97)
  const ruby = mat(0x7e0306, 0.26, 0.21)
  const red = mat(0x990909, 0.25, 0.24)
  const honey = mat(0xcb5201, 0.33, 0.24)
  const clear = mat(0xb8b4a1, 0.4, 0.35)
  const reflector = mat(0x660209, 0.34, 0.24)
  const blackRubber = mat(0x0c0b0b, 0.03, 0.52)
  ruby.emissive.setHex(0xfe0701)
  red.emissive.setHex(0xff1705)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1409,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const flares: T.Sprite[] = []

  function panel(
    name: string,
    m: T.Material,
    back: number,
    front: number,
    border: Point[],
    edge = 0.002,
    hole?: Point[],
  ) {
    const profile = polygon(border)
    if (hole) profile.holes.push(polygon(hole))
    const g = solid(profile, front - back - edge, edge)
    g.rotateY(halfPi)
    return add(root, name, g, m, back)
  }
  function disc(
    name: string,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    depth: number,
    open = false,
  ) {
    const g = new T.CylinderGeometry(r, r, depth, 44, 1, open)
    add(root, name, g.rotateZ(-halfPi), m, x - depth / 2, y, z)
  }
  function ring(m: T.Material, x: number, y: number, z: number, r: number, wire: number) {
    const g = new T.TorusGeometry(r, wire, 6, 44)
    add(root, 'Concentric detail', g.rotateY(halfPi), m, x, y, z)
  }

  wing(root, f)
  const opening = rounded(1.792, 0.285, 0.044, 0.61)
  panel(
    'Rear clamshell • perimeter',
    paint,
    2.087,
    2.158,
    bilateral([
      [0, 0.806],
      [0.882, 0.806],
      [0.905, 0.802],
      [0.925, 0.789],
      [0.939, 0.767],
      [0.943, 0.703],
      [0.946, 0.449],
      [0, 0.449],
    ]),
    0.009,
    opening,
  )
  panel('Tail aperture • shade', cavity, 2.089, 2.099, rounded(1.82, 0.303, 0.044, 0.61), 0.001)
  for (const s of [-1, 1]) {
    oval(root, 'Heat shield', alloy, V(2.1, 0.637, 0.405 * s), 0.023, 0.125, 0.248, 24)
    const joint = new T.CylinderGeometry(0.03, 0.03, 0.28, 16)
    add(root, 'Silencer connection', joint.rotateX(halfPi), alloy, 2.098, 0.556, s * 0.302)
  }
  const screen = new T.PlaneGeometry(1.805, 0.295)
  add(root, 'Rear screen', screen.rotateY(halfPi), meshFinish(), 2.131, 0.61, 0)

  for (const s of [-1, 1]) {
    for (const turn of [false, true]) {
      const z = (turn ? 0.773 : 0.575) * s,
        y = 0.611
      const m = turn ? honey : ruby
      disc('Light barrel', seal, 2.157, y, z, 0.097, 0.059)
      ring(blackRubber, 2.154, y, z, 0.092, 0.007)
      disc('Prismatic lens', m, 2.168, y, z, 0.084, 0.018)
      oval(root, 'Lens dome', m, V(2.166, y, z), 0.012, 0.083, 0.083, 32)
      for (let i = 0; i < 5; i++) {
        const r = 0.079 - i * 0.0065
        const x = 2.166 + 0.012 * Math.sqrt(1 - (r / 0.083) ** 2)
        ring(turn ? honey : i % 2 ? red : ruby, x, y, z, r, 0.0019)
      }
      disc(turn ? 'Reverse lens' : 'Stop lamp', turn ? clear : red, 2.178, y, z, 0.037, 0.008)
      ring(turn ? clear : ruby, 2.178, y, z, 0.038, 0.0028)
      for (let i = 0; i < 3; i++) ring(turn ? clear : red, 2.178, y, z, 0.01 + i * 0.009, 0.0015)
      if (!turn) {
        const lamp = new T.Sprite(glow)
        lamp.name = 'Red stop-lamp halo'
        lamp.position.set(2.189, y, z)
        root.add(lamp)
        flares.push(lamp)
      }
    }
    // Thin extractor slots behind the engine glazing.
    for (let i = 0; i < 3; i++) {
      const x = 1.909 + i * 0.081
      const lo = [0.496, 0.224, 0.067][i],
        hi = 0.834
      patch(
        root,
        'Rear deck • extractor',
        seal,
        5,
        21,
        (u, v) => {
          const z = mix(lo, hi, v)
          const deck = hood(x + 0.025 * (u - 0.5), s * z, 0.0016)
          deck.y = Math.max(deck.y, 0.816)
          return deck
        },
        s > 0,
      )
    }
    panel('Quarter latch', dark, 2.136, 2.171, rounded(0.025, 0.144, 0.003, 0.47, s * 0.922), 0.001)
    for (const y of [0.447, 0.514]) disc('Latch rivet', chrome, 2.172, y, s * 0.922, 0.0045, 0.003)
  }
  const lip = solid(
    polygon([
      [1.863, 0.816],
      [1.903, 0.838],
      [2.006, 0.839],
      [2.016, 0.83],
      [2.024, 0.814],
    ]),
    0.32,
    0.002,
  )
  add(root, 'Centre intake cover', lip, paint, 0, 0, -0.16)
  add(root, 'Centre duct', new T.BoxGeometry(0.004, 0.015, 0.302), dark, 2.014, 0.825, 0)
  panel('Plate bracket', dark, 2.121, 2.161, rounded(0.51, 0.151, 0.008, 0.61), 0.003)
  panel('Plate insert', blackRubber, 2.161, 2.164, rounded(0.493, 0.134, 0.005, 0.61), 0.001)
  for (const s of [-1, 1]) {
    disc('Plate fixing', alloy, 2.168, 0.61, s * 0.163, 0.0065, 0.005)
    disc('Socket', seal, 2.169, 0.61, s * 0.163, 0.003, 0.003)
  }
  const plate = mat(0xeeefed, 0.24, 0.36)
  plate.name = 'F40 plate lettering'
  plate.map = tex(1024, 232, (c) => {
    c.fillStyle = '#101215'
    c.fillRect(0, 0, 1024, 232)
    c.save()
    c.transform(1, 0, -0.23, 1, 169, 0)
    c.fillStyle = '#eceae4'
    c.fillRect(42, 42, 258, 33)
    c.fillRect(42, 42, 43, 154)
    c.fillRect(70, 107, 144, 28)
    c.fillRect(397, 42, 43, 154)
    c.fillRect(247, 127, 237, 29)
    c.beginPath()
    c.moveTo(247, 128)
    c.lineTo(363, 42)
    c.lineTo(420, 42)
    c.lineTo(302, 130)
    c.fill()
    c.beginPath()
    c.roundRect(505, 42, 241, 154, 42)
    c.roundRect(554, 73, 143, 92, 12)
    c.fill('evenodd')
    c.restore()
  })
  add(
    root,
    'F40 display plate',
    new T.PlaneGeometry(0.345, 0.085).rotateY(halfPi),
    plate,
    2.1655,
    0.61,
    0,
  )
  const script = tex(768, 128, (c) => {
    c.fillStyle = '#ffffff'
    c.font = '900 127px Georgia,serif'
    c.textAlign = 'center'
    c.fillText('F e r r a r i', 384, 114, 752)
    c.fillRect(33, 30, 620, 10)
  })
  const logo = mat(0xfbf9f3, 0.41, 0.28)
  logo.map = script
  logo.transparent = true
  logo.depthWrite = false
  add(
    root,
    'Ferrari • brightwork',
    new T.PlaneGeometry(0.234, 0.046).rotateY(halfPi),
    logo,
    2.1595,
    0.784,
    0,
  )

  panel('Black belt trim', blackRubber, 2.082, 2.175, rounded(1.909, 0.028, 0.006, 0.426), 0.002)
  for (const s of [-1, 1]) {
    add(
      root,
      'Belt return',
      new T.BoxGeometry(0.094, 0.029, 0.005),
      blackRubber,
      2.128,
      0.426,
      s * 0.954,
    )
  }
  const port = rounded(0.316, 0.105, 0.05, 0.302)
  panel(
    'Bumper • venturi reveal',
    paint,
    2.086,
    2.165,
    bilateral([
      [0, 0.403],
      [0.941, 0.403],
      [0.942, 0.348],
      [0.93, 0.237],
      [0.917, 0.229],
      [0.671, 0.229],
      [0.652, 0.238],
      [0.635, 0.294],
      [0.624, 0.306],
      [0.219, 0.306],
      [0.202, 0.294],
      [0.178, 0.247],
      [0.157, 0.229],
      [0, 0.229],
    ]),
    0.008,
    port,
  )
  // The tunnels blend into the belly pan at their forward edge.
  const underside = mat(0x21191a, 0.06, 0.65)
  for (const s of [-1, 1]) {
    const duct = (u: number, v: number) => {
      const x = mix(1.673, 2.158, u)
      const y = mix(0.139, 0.305, u ** 1.45)
      const z = mix(0.149 + 0.058 * u, 0.53 + 0.116 * u, v)
      return V(x, y - 0.017 * (2 * v - 1) ** 8, s * z)
    }
    patch(root, 'Diffuser • tunnel', paint, 16, 16, duct, s > 0)
    for (const end of [0, 1]) {
      patch(
        root,
        'Diffuser • strake',
        paint,
        16,
        3,
        (u, t) => {
          const v = duct(u, end)
          v.y = mix(v.y, 0.133 + 0.096 * u, t)
          v.z += s * (end ? 0.014 : -0.022) * t
          return v
        },
        (end === 1) === s > 0,
      )
    }
    patch(
      root,
      'Centre exhaust pan',
      paint,
      22,
      6,
      (u, v) => V(1.67 + 0.49 * u, 0.136 + 0.092 * u, s * v * (0.15 + 0.046 * u)),
      s < 0,
    )
    patch(
      root,
      'Wheelwell return',
      underside,
      18,
      3,
      (u, v) => {
        const x = 1.673 + 0.485 * u
        const upper = 0.143 + 0.082 * Math.sin(Math.min(1, u * 1.15) * halfPi)
        return V(x, mix(0.132 + 0.096 * u, upper, v), s * (0.544 + 0.116 * u))
      },
      s < 0,
    )
    patch(
      root,
      'Sill closure',
      carbon,
      24,
      5,
      (u, v) => {
        const x = 1.673 + 0.485 * u
        const y = 0.143 + 0.082 * Math.sin(Math.min(1, u * 1.15) * halfPi)
        return V(x, y, s * mix(0.544 + 0.116 * u, 0.898, v))
      },
      s < 0,
    )
    patch(
      root,
      'Diffuser return',
      underside,
      5,
      14,
      (u, v) => {
        const d = duct(0, v)
        return V(d.x, d.y + 0.109 * u, d.z)
      },
      s < 0,
    )
    panel('Reflector seal', seal, 2.151, 2.167, rounded(0.147, 0.066, 0.007, 0.323, s * 0.764))
    panel(
      'Rear reflector',
      reflector,
      2.166,
      2.171,
      rounded(0.125, 0.048, 0.004, 0.323, s * 0.764),
      0.001,
    )
  }
  panel('Three outlet recess', cavity, 2.083, 2.142, rounded(0.335, 0.124, 0.054, 0.302))
  panel(
    'Heat shield rim',
    alloy,
    2.126,
    2.166,
    rounded(0.32, 0.108, 0.05, 0.302),
    0.0008,
    rounded(0.307, 0.097, 0.045, 0.302),
  )
  for (const n of [-1, 0, 1]) {
    const r = n === 0 ? 0.034 : 0.042,
      z = n * 0.092
    disc('Exhaust sleeve', alloy, 2.177, 0.302, z, r, 0.069, true)
    disc('Exhaust bore', cavity, 2.17, 0.302, z, r - 0.002, 0.05)
    ring(chrome, 2.178, 0.302, z, r - 0.001, 0.0021)
    ring(blackRubber, 2.17, 0.302, z, r - 0.006, 0.001)
  }

  function setLights(brake: boolean, lights: boolean) {
    ruby.emissiveIntensity = brake ? 1.93 : lights ? 0.24 : 0.01
    red.emissiveIntensity = brake ? 3.73 : lights ? 0.62 : 0.025
    glow.opacity = brake ? 1.35 : lights ? 0.48 : 0
    for (const flare of flares) {
      flare.visible = lights || brake
      flare.scale.setScalar(brake ? 0.57 : 0.38)
    }
  }
  setLights(false, true)
  return setLights
}
