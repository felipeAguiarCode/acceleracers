import * as T from 'three'
import { sideZ, top } from './body'
import { mix, spline } from '../../../shared/geometry'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Pair = [number, number]
type Triple = [number, number, number]
type Finish = T.MeshStandardMaterial

const HALF_PI = Math.PI / 2
const TAU = Math.PI * 2

function getFinish(color: number, metalness: number, roughness: number) {
  return new T.MeshStandardMaterial({ color, metalness, roughness })
}

function getTexture(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// A small repeated tile keeps the perforations in the grille readable at a distance.
function getGrille() {
  const map = getTexture(192, 111, (c) => {
    c.fillStyle = '#030406'
    c.fillRect(0, 0, 192, 111)
    for (let row = -1; row < 4; row++) {
      for (let column = -1; column < 4; column++) {
        const cx = column * 96
        const cy = (row + (column & 1) * 0.5) * 111
        c.beginPath()
        for (let i = 0; i < 6; i++) {
          c.lineTo(cx + 64 * Math.cos((TAU * i) / 6), cy + 64 * Math.sin((TAU * i) / 6))
        }
        c.closePath()
        const gradient = c.createLinearGradient(cx, cy - 56, cx, cy + 56)
        gradient.addColorStop(0, '#677380')
        gradient.addColorStop(0.55, '#2f363e')
        gradient.addColorStop(1, '#17191f')
        c.lineWidth = 10
        c.strokeStyle = gradient
        c.stroke()
      }
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(39, 67)
  return new T.MeshStandardMaterial({ map, metalness: 0.18, roughness: 0.77 })
}

function getHalo() {
  const map = getTexture(128, 128, (c) => {
    const falloff = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    falloff.addColorStop(0, 'rgba(255,255,255,.95)')
    falloff.addColorStop(0.29, 'rgba(255,255,255,.3)')
    falloff.addColorStop(0.53, 'rgba(255,255,255,.10)')
    falloff.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = falloff
    c.fillRect(0, 0, 128, 128)
  })
  return new T.SpriteMaterial({
    map,
    color: 0xff1509,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
}

// The same outline can be milled in the rear plane or along the wing's span.
function getPart(points: Pair[], thickness: number, bevel: number) {
  const shape = new T.Shape(points.map(([a, b]) => new T.Vector2(a, b)))
  return new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    steps: 1,
  })
}

function getSymmetricOutline(half: Pair[]): Pair[] {
  const mirrored = half
    .slice()
    .reverse()
    .filter(([z]) => z !== 0)
  return [...half, ...mirrored.map(([z, y]): Pair => [-z, y])]
}

export function createTail(
  body: T.Group,
  paint: Finish,
  carbon: Finish,
  chrome: Finish,
  dark: Finish,
): (brake: boolean, lights: boolean) => void {
  const rear = new T.Group()
  rear.name = 'Zonda F • rear assembly'
  rear.userData.keep = true
  body.add(rear)
  const black = getFinish(0x030407, 0.01, 0.95)
  const smoked = getFinish(0x15121a, 0.34, 0.27)
  const titanium = getFinish(0x9d9f9e, 0.86, 0.28)
  const grille = getGrille()
  const brakeLens = getFinish(0x97050b, 0.22, 0.19)
  brakeLens.emissive.setHex(0xff0302)
  const diodes = getFinish(0xfc1610, 0.22, 0.18)
  diodes.emissive.setHex(0xff1204)
  const prism = getFinish(0x969da4, 0.62, 0.23)
  const amber = getFinish(0xbb5106, 0.34, 0.31)
  const halo = getHalo()
  const flares: T.Sprite[] = []
  const batches = new Map<T.Material, T.BufferGeometry[]>()

  function add(m: T.Material, g: T.BufferGeometry) {
    const items = batches.get(m) ?? []
    items.push(g.index ? g.toNonIndexed() : g)
    batches.set(m, items)
  }

  function face(m: Finish, x: number, back: number, border: Pair[], bevel = 0.002) {
    const outline = border.map(([z, y]): Pair => [-z, y])
    const geo = getPart(outline, x - back - bevel, bevel)
    add(m, geo.rotateY(HALF_PI).translate(back, 0, 0))
  }

  function ring(m: Finish, x: number, y: number, z: number, radius: number, width: number) {
    const g = new T.TorusGeometry(radius, width, 8, 40)
    add(m, g.rotateY(HALF_PI).translate(x, y, z))
  }

  function barrel(
    m: Finish,
    x: number,
    y: number,
    z: number,
    radius: number,
    depth: number,
    open = false,
    taper = 1,
  ) {
    const g = new T.CylinderGeometry(radius, radius * taper, depth, 40, 1, open)
    add(m, g.rotateZ(-HALF_PI).translate(x - depth / 2, y, z))
  }

  function tube(m: Finish, points: Triple[], radius: number) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(m, new T.TubeGeometry(path, points.length * 3, radius, 6, false))
  }

  // The carbon surround and painted shoulders overlap the rear bulkhead by a few mm.
  face(
    carbon,
    2.198,
    2.173,
    getSymmetricOutline([
      [0, 0.729],
      [0.815, 0.729],
      [0.88, 0.709],
      [0.924, 0.643],
      [0.965, 0.493],
      [0.925, 0.369],
      [0.874, 0.288],
      [0.827, 0.22],
      [0.798, 0.194],
      [0, 0.194],
    ]),
    0.004,
  )
  // Loft the clamshell into the opening, rolling the outer edge into the
  // quarter panels. The first row follows the same section as the body.
  function lip(material: Finish, sign: number, lower: boolean) {
    const coords: number[] = [],
      uv: number[] = [],
      idx: number[] = []
    const rows = 12,
      columns = lower ? 44 : 98
    const knee = 0.75
    const upper = [
      [0, 0, 0.694],
      [0.5, 0.49, 0.694],
      [0.65, 0.637, 0.691],
      [knee, 0.735, 0.689],
      [0.816, 0.795, 0.684],
      [0.85, 0.816, 0.675],
      [0.898, 0.834, 0.643],
      [0.955, 0.849, 0.569],
      [1, 0.854, 0.5],
    ]
    const bottom = [
      [0, 0.854, 0.5],
      [0.324, 0.847, 0.395],
      [0.496, 0.827, 0.358],
      [0.58, 0.803, 0.347],
      [0.645, 0.758, 0.343],
      [0.777, 0.694, 0.328],
      [0.9, 0.685, 0.245],
      [1, 0.68, 0.19],
    ]
    for (let j = 0; j <= rows; j++) {
      const v = j / rows
      const fraction = 1 - Math.cos(v * HALF_PI)
      const extension = 1 - (1 - v) ** 5
      for (let i = 0; i <= columns; i++) {
        const u = i / columns
        const y = lower
          ? 0.5 - 0.31 * Math.sin(u * HALF_PI)
          : u <= knee
            ? top(2.18, (0.7784 * u) / knee, 1).y
            : 0.5 + 0.323 * Math.cos(((u - knee) / (1 - knee)) * HALF_PI)
        const z = !lower && u <= knee ? (0.7784 * u) / knee : sideZ(2.18, y)
        const zEnd = spline(lower ? bottom : upper, u)
        const yEnd = spline(lower ? bottom : upper, u, 2)
        const xEnd = lower ? 2.22 - 0.012 * u : 2.223 - 0.003 * u
        coords.push(mix(2.18, xEnd, extension), mix(y, yEnd, fraction), sign * mix(z, zEnd, fraction))
        uv.push(u * (lower ? 0.526 : 1.25), v * 0.19)
        if (i && j) {
          const d = i + j * (columns + 1),
            c = d - 1,
            b = d - columns - 1,
            a = b - 1
          if (sign > 0) idx.push(a, b, c, c, b, d)
          else idx.push(a, c, b, c, d, b)
        }
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(idx)
    geometry.computeVertexNormals()
    add(material, geometry)
  }
  for (const sign of [-1, 1]) {
    lip(paint, sign, false)
    lip(carbon, sign, true)
  }
  // Rolled contours below the wing mounts meet the deck lid cuts.
  face(
    carbon,
    2.224,
    2.192,
    getSymmetricOutline([
      [0, 0.831],
      [0.142, 0.829],
      [0.118, 0.81],
      [0.109, 0.753],
      [0.096, 0.747],
      [0, 0.747],
    ]),
    0.002,
  )
  face(
    black,
    2.225,
    2.192,
    getSymmetricOutline([
      [0, 0.826],
      [0.126, 0.825],
      [0.097, 0.802],
      [0.088, 0.791],
      [0, 0.788],
    ]),
    0.001,
  )
  for (const s of [-1, 1]) {
    tube(
      dark,
      [
        [2.223, 0.693, 0.539 * s],
        [2.222, 0.748, 0.541 * s],
        [2.21, 0.82, 0.541 * s],
        [2.177, 0.825, 0.539 * s],
      ],
      0.0019,
    )
    face(
      paint,
      2.232,
      2.205,
      [
        [0.15 * s, 0.748],
        [0.165 * s, 0.773],
        [0.198 * s, 0.778],
        [0.485 * s, 0.785],
        [0.51 * s, 0.774],
        [0.523 * s, 0.755],
        [0.514 * s, 0.749],
        [0.18 * s, 0.744],
      ],
      0.003,
    )
    tube(
      dark,
      [
        [2.226, 0.743, 0.161 * s],
        [2.226, 0.744, 0.313 * s],
        [2.223, 0.751, 0.518 * s],
      ],
      0.0015,
    )
  }
  face(
    carbon,
    2.222,
    2.197,
    getSymmetricOutline([
      [0, 0.694],
      [0.533, 0.691],
      [0.576, 0.467],
      [0.621, 0.339],
      [0.285, 0.316],
      [0, 0.31],
    ]),
    0.003,
  )

  for (const side of [-1, 1]) {
    const reflect = (p: Pair[]): Pair[] => p.map(([z, y]) => [side * z, y])
    face(
      carbon,
      2.203,
      2.18,
      reflect([
        [0.674, 0.372],
        [0.761, 0.499],
        [0.916, 0.496],
        [0.897, 0.418],
        [0.861, 0.348],
        [0.837, 0.307],
        [0.799, 0.258],
        [0.768, 0.238],
        [0.689, 0.23],
      ]),
      0.005,
    )
    face(
      smoked,
      2.22,
      2.187,
      reflect([
        [0.549, 0.683],
        [0.776, 0.68],
        [0.802, 0.67],
        [0.821, 0.645],
        [0.849, 0.492],
        [0.837, 0.402],
        [0.816, 0.36],
        [0.791, 0.349],
        [0.629, 0.349],
        [0.6, 0.385],
      ]),
      0.006,
    )
    const grilleShape = reflect([
      [0.119, 0.618],
      [0.14, 0.63],
      [0.347, 0.621],
      [0.508, 0.604],
      [0.534, 0.592],
      [0.551, 0.559],
      [0.568, 0.474],
      [0.538, 0.459],
      [0.304, 0.434],
      [0.124, 0.427],
      [0.099, 0.436],
      [0.127, 0.467],
      [0.143, 0.504],
      [0.146, 0.54],
      [0.138, 0.583],
    ])
    face(black, 2.228, 2.21, grilleShape, 0.005)
    face(grille, 2.229, 2.224, grilleShape, 0)
    tube(
      dark,
      [
        [2.223, 0.69, side * 0.543],
        [2.226, 0.54, side * 0.566],
        [2.224, 0.364, side * 0.615],
        [2.21, 0.227, side * 0.67],
      ],
      0.005,
    )
    tube(
      black,
      [
        [2.221, 0.6, side * 0.538],
        [2.221, 0.598, side * 0.704],
        [2.221, 0.588, side * 0.835],
      ],
      0.002,
    )
    tube(
      black,
      [
        [2.221, 0.466, side * 0.58],
        [2.221, 0.465, side * 0.716],
        [2.221, 0.476, side * 0.844],
      ],
      0.002,
    )

    // Three recessed optical units per side, with a separate red running ring.
    for (const [i, [z, y, r]] of [
      [0.674, 0.635, 0.039],
      [0.702, 0.534, 0.056],
      [0.736, 0.412, 0.056],
    ].entries()) {
      const pos = side * z
      const lens = [amber, prism, brakeLens][i]
      barrel(black, 2.233, y, pos, r + 0.006, 0.018)
      barrel(titanium, 2.24, y, pos, r, 0.013)
      ring(chrome, 2.241, y, pos, r - 0.003, 0.0038)
      barrel(lens, 2.245, y, pos, r - 0.007, 0.01)
      const glass = new T.SphereGeometry(r - 0.007, 24, 12)
      add(lens, glass.scale(0.2, 1, 1).translate(2.244, y, pos))
      ring(i === 2 ? diodes : prism, 2.251, y, pos, r * 0.72, 0.0026)
      ring(lens, 2.253, y, pos, r * 0.49, 0.0014)
      barrel(i === 2 ? brakeLens : titanium, 2.254, y, pos, r * 0.28, 0.005)
      for (let j = 0; j < 18; j++) {
        const angle = (TAU * j) / 18
        const led = new T.SphereGeometry(0.00325, 6, 4)
        add(
          i === 2 ? diodes : prism,
          led.translate(2.252, y + Math.sin(angle) * r * 0.6, pos + Math.cos(angle) * r * 0.6),
        )
      }
      if (i === 2) {
        const sprite = new T.Sprite(halo)
        sprite.name = 'Brake halo'
        sprite.position.set(2.262, y, pos)
        rear.add(sprite)
        flares.push(sprite)
      }
    }
  }

  // Four separately bored outlets and rolled metal lips inside a single bezel.
  const mid = 0.535
  barrel(black, 2.224, mid, 0, 0.138, 0.04)
  barrel(titanium, 2.235, mid, 0, 0.13, 0.025)
  ring(chrome, 2.233, mid, 0, 0.126, 0.008)
  barrel(black, 2.236, mid, 0, 0.117, 0.018)
  ring(dark, 2.238, mid, 0, 0.115, 0.0025)
  for (const dz of [-0.043, 0.043]) {
    for (const dy of [-0.041, 0.041]) {
      const h = mid + dy
      barrel(titanium, 2.258, h, dz, 0.039, 0.024, true, 0.9)
      barrel(black, 2.256, h, dz, 0.0356, 0.016)
      ring(chrome, 2.258, h, dz, 0.0375, 0.0031)
      ring(smoked, 2.257, h, dz, 0.033, 0.0011)
    }
  }

  // Heat extractor, centre keel, lower venturi exits and vertical fences.
  face(
    black,
    2.208,
    2.179,
    getSymmetricOutline([
      [0, 0.316],
      [0.592, 0.344],
      [0.621, 0.334],
      [0.677, 0.213],
      [0.67, 0.174],
      [0, 0.172],
    ]),
    0.004,
  )
  face(
    carbon,
    2.235,
    2.177,
    getSymmetricOutline([
      [0, 0.37],
      [0.251, 0.367],
      [0.263, 0.357],
      [0.263, 0.315],
      [0, 0.309],
    ]),
    0.005,
  )
  face(
    black,
    2.236,
    2.231,
    getSymmetricOutline([
      [0, 0.362],
      [0.25, 0.361],
      [0.252, 0.323],
      [0, 0.322],
    ]),
    0.001,
  )
  face(
    carbon,
    2.246,
    2.146,
    getSymmetricOutline([
      [0, 0.29],
      [0.063, 0.283],
      [0.09, 0.26],
      [0.093, 0.209],
      [0.184, 0.119],
      [0, 0.127],
    ]),
    0.006,
  )
  for (const s of [-1, 1]) {
    face(
      carbon,
      2.219,
      2.142,
      [
        [0.134 * s, 0.214],
        [0.675 * s, 0.215],
        [0.66 * s, 0.157],
        [0.605 * s, 0.123],
        [0.202 * s, 0.115],
      ],
      0.004,
    )
    const ramp = new T.BoxGeometry(0.48, 0.018, 0.517)
    add(carbon, ramp.rotateZ(0.162).translate(1.99, 0.148, s * 0.411))
    for (const z of [0.151, 0.659]) {
      const blade = getPart(
        [
          [1.76, 0.096],
          [1.8, 0.163],
          [2.211, 0.226],
          [2.238, 0.162],
          [2.15, 0.099],
        ],
        0.009,
        0.002,
      )
      add(carbon, blade.translate(0, 0, s * z - 0.0045))
    }
    add(titanium, new T.BoxGeometry(0.01, 0.009, 0.063).translate(2.237, 0.368, s * 0.145))
  }

  // An arched aerofoil with a fine trailing edge and machined aluminium stanchions.
  const wing = getPart(
    [
      [1.907, 0.991],
      [1.926, 0.983],
      [1.997, 0.98],
      [2.083, 0.993],
      [2.12, 1.002],
      [2.117, 1.009],
      [2.038, 1.002],
      [1.95, 1.005],
      [1.918, 1.002],
    ],
    1.627,
    0.003,
  )
  const points = wing.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    const z = points.getZ(i) - 0.8135
    points.setXYZ(i, points.getX(i) + z * z * 0.067, points.getY(i) - z * z * 0.008, z)
  }
  wing.computeVertexNormals()
  add(carbon, wing)
  for (const s of [-1, 1]) {
    const cap = getPart(
      [
        [1.949, 1.001],
        [2.007, 1.006],
        [2.166, 1.011],
        [2.17, 0.998],
        [2.151, 0.95],
        [2.13, 0.941],
        [2.053, 0.947],
        [1.954, 0.973],
      ],
      0.011,
      0.003,
    )
    add(carbon, cap.translate(0, 0, s * 0.82 - 0.0055))
    const z = 0.146 * s
    add(carbon, new T.BoxGeometry(0.182, 0.023, 0.056).translate(2.028, 0.841, z))
    const bracket = getPart(
      [
        [1.943, 0.85],
        [2.106, 0.85],
        [2.069, 0.887],
        [2.039, 0.98],
        [1.963, 0.986],
        [1.973, 0.965],
        [2.019, 0.963],
        [2.044, 0.886],
        [2.019, 0.868],
        [1.943, 0.861],
      ],
      0.013,
      0.0025,
    )
    add(titanium, bracket.translate(0, 0, z - 0.0065))
    tube(
      chrome,
      [
        [1.977, 0.858, z],
        [2.03, 0.917, z],
        [2.04, 0.97, z],
      ],
      0.006,
    )
    tube(
      chrome,
      [
        [2.06, 0.855, z],
        [2.05, 0.904, z],
        [2.04, 0.974, z],
      ],
      0.006,
    )
    for (const h of [0.86, 0.97]) {
      const bolt = new T.CylinderGeometry(0.008, 0.008, 0.026, 8)
      add(chrome, bolt.rotateX(HALF_PI).translate(h < 0.92 ? 2.056 : 2.028, h, z))
    }
  }

  // The badges are baked once, and the body materials remain live for recolouring.
  const badge = getTexture(512, 128, (c) => {
    c.strokeStyle = '#ffffff'
    c.lineWidth = 8
    c.beginPath()
    c.ellipse(256, 64, 244, 50, 0, 0, TAU)
    c.stroke()
    c.fillStyle = '#ffffff'
    c.font = 'italic 900 65px sans-serif'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillText('P A G A N I', 256, 66, 365)
  })
  const script = getTexture(512, 160, (c) => {
    c.translate(9, 38)
    c.rotate(-0.115)
    c.transform(1, 0, -0.36, 1, 0, 0)
    c.fillStyle = '#fff'
    c.font = 'italic bold 132px Georgia,serif'
    c.fillText('Zonda', 50, 99, 308)
    c.font = 'italic bold 115px Georgia,serif'
    c.fillText('F', 397, 92)
    c.strokeStyle = '#fff'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(88, 90)
    c.bezierCurveTo(-90, 198, 300, 69, 503, 45)
    c.moveTo(385, 76)
    c.lineTo(500, 64)
    c.stroke()
  })
  function badgePlane(name: string, map: T.Texture, w: number, h: number, p: Triple) {
    const mark = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        color: 0xdfe2e4,
        metalness: 0.45,
        roughness: 0.29,
        map,
        transparent: true,
        depthWrite: false,
      }),
    )
    mark.position.set(...p)
    mark.rotation.y = HALF_PI
    mark.name = name
    rear.add(mark)
  }
  badgePlane('Pagani • badge', badge, 0.23, 0.038, [2.224, 0.727, 0])
  badgePlane('Zonda F • script', script, 0.219, 0.074, [2.225, 0.386, -0.45])

  const names = new Map<T.Material, string>([
    [carbon, 'Carbon • fascia, diffuser & wing'],
    [paint, 'Rear clamshell'],
    [chrome, 'Brightwork'],
    [titanium, 'Titanium • exhaust & supports'],
    [black, 'Recesses'],
    [dark, 'Trim'],
    [grille, 'Honeycomb • cooling'],
    [smoked, 'Lamp housings'],
    [diodes, 'Brake diodes'],
    [prism, 'Reverse lenses'],
    [brakeLens, 'Stop lamps'],
    [amber, 'Indicators'],
  ])
  for (const [material, parts] of batches) {
    const geo = mergeGeometries(parts)
    const mesh = new T.Mesh(geo, material)
    mesh.name = names.get(material) ?? 'Trim'
    rear.add(mesh)
    for (const g of parts) g.dispose()
  }

  function setLights(brake: boolean, lights: boolean) {
    brakeLens.emissiveIntensity = brake ? 3.6 : lights ? 0.55 : 0.018
    diodes.emissiveIntensity = brake ? 5 : lights ? 1.75 : 0.025
    halo.opacity = brake ? 1.25 : lights ? 0.44 : 0
    for (const sprite of flares) {
      sprite.visible = lights || brake
      sprite.scale.setScalar(brake ? 0.47 : 0.29)
    }
  }
  setLights(false, true)
  return setLights
}
