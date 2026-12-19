import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, oval, patch, PI, tex, V, type Finish } from './geometry'

function mount(parent: T.Group, name: string, base: T.Vector3, side = 1) {
  const g = new T.Group()
  g.name = name
  g.position.copy(base)
  if (side < 0) g.rotation.y = PI
  parent.add(g)
  return g
}

function disk(parent: T.Group, m: T.Material, radius: number, depth: number, z: number) {
  const o = add(parent, 'Disc', new T.CylinderGeometry(radius, radius, depth, 32), m, 0, 0, z)
  o.rotation.x = PI / 2
  return o
}

function ring(parent: T.Group, m: T.Material, radius: number, wire: number, z: number) {
  return add(parent, 'Bezel', new T.TorusGeometry(radius, wire, 8, 36), m, 0, 0, z)
}

export function addMirror(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Wing mirror', base)
  oval(g, 'Rubber foot', f.seal, V(0, -0.002, 0), 0.039, 0.012, 0.021, 20)
  // The pedestal sweeps outboard to keep the driver's sightline clear of the wing.
  patch(
    g,
    'Tapered pedestal',
    f.dark,
    24,
    10,
    (u, v) => {
      const a = u * 2 * PI
      const w = 1 - v
      return V(
        0.044 * v + (0.016 + 0.016 * w * w) * Math.cos(a),
        mix(-0.009, 0.092, v),
        s * 0.069 * v + (0.011 + 0.008 * w * w) * Math.sin(a),
      )
    },
    true,
  )
  const head = mount(g, 'Torpedo housing', V(0.05, 0.098, s * 0.072))
  head.rotation.order = 'YXZ'
  head.rotation.y = PI / 2 + s * 0.21
  head.rotation.x = -0.104
  // The rolled lip meets a slightly convex reflector.
  const profile = [
    [0.001, -0.063],
    [0.009, -0.061],
    [0.016, -0.056],
    [0.023, -0.047],
    [0.031, -0.031],
    [0.04, -0.015],
    [0.047, 0.001],
    [0.051, 0.014],
    [0.052, 0.024],
    [0.051, 0.027],
    [0.047, 0.028],
    [0.045, 0.022],
    [0.001, 0.022],
  ]
  const lathe = new T.LatheGeometry(
    profile.map(([r, z]) => new T.Vector2(r, z)),
    38,
  )
  add(head, 'Satin mirror shell', lathe.rotateX(PI / 2), f.dark)
  ring(head, f.seal, 0.046, 0.0029, 0.027)
  ring(head, f.chrome, 0.045, 0.0008, 0.029)
  oval(head, 'Convex mirror', f.chrome, V(0, 0, 0.024), 0.045, 0.045, 0.006, 28)
}

export function addHandle(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Door pull', base, s)
  const box = (m: T.Material, w: number, h: number, d: number, r: number, y: number, z: number) =>
    add(g, 'Pull', new RoundedBoxGeometry(w, h, d, 2, r), m, 0, y, z)
  box(f.seal, 0.164, 0.036, 0.016, 0.008, -0.002, 0.0005)
  box(f.dark, 0.141, 0.021, 0.015, 0.007, -0.008, 0.006)
  box(f.chrome, 0.159, 0.024, 0.022, 0.009, 0.004, 0.008).rotation.x = -0.29
  box(f.chrome, 0.154, 0.006, 0.018, 0.003, -0.005, 0.017)
  const lock = mount(g, 'Lock mechanism', V(0.049 * s, -0.065, 0.001))
  disk(lock, f.seal, 0.015, 0.013, 0)
  disk(lock, f.chrome, 0.013, 0.009, 0.006)
  ring(lock, f.chrome, 0.011, 0.0017, 0.0105)
  add(lock, 'Key slot', new T.BoxGeometry(0.0029, 0.012, 0.0016), f.dark, 0, 0, 0.011)
}

const amber = mat(0xff7103, 0.26, 0.23)
amber.name = 'Amber indicator'
amber.emissive.setHex(0x6a1d00)
const amberRib = mat(0xff9911, 0.17, 0.3)
amberRib.name = 'Lens flutes'

export function addRepeater(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Wing indicator', base, s)
  function layer(m: T.Material, w: number, h: number, r: number, z: number) {
    const x = w / 2 - r,
      y = h / 2 - r,
      profile = new T.Shape()
    profile.moveTo(-x, -y - r)
    profile.absarc(x, -y, r, -PI / 2, 0, false)
    profile.absarc(x, y, r, 0, PI / 2, false)
    profile.absarc(-x, y, r, PI / 2, PI, false)
    profile.absarc(-x, -y, r, PI, PI * 1.5, false)
    profile.closePath()
    const geo = new T.ExtrudeGeometry(profile, {
      depth: 0.009,
      bevelSize: 0.0017,
      bevelThickness: 0.0015,
      bevelSegments: 2,
      curveSegments: 4,
    })
    add(g, 'Marker lamp', geo, m, 0, 0, z)
  }
  layer(f.seal, 0.111, 0.054, 0.012, -0.008)
  layer(f.chrome, 0.106, 0.05, 0.011, -0.003)
  layer(amber, 0.088, 0.041, 0.009, 0.003)
  for (let i = -9; i <= 9; i++) {
    add(g, 'Prismatic ribs', new T.BoxGeometry(0.00145, 0.032, 0.001), amberRib, i * 0.0042, 0, 0.0139)
  }
  for (const x of [-0.049, 0.049]) {
    oval(g, 'Fastener', f.dark, V(x, 0, 0.0076), 0.002, 0.002, 0.0008, 10)
  }
}

export function addPillarBadge(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Z pillar medallion', base, s)
  disk(g, f.seal, 0.031, 0.012, -0.002)
  disk(g, f.chrome, 0.029, 0.005, 0.004)
  disk(g, f.dark, 0.025, 0.004, 0.006)
  ring(g, f.chrome, 0.027, 0.002, 0.007)
  const bar = (w: number, y: number, angle: number) => {
    const o = add(g, 'Z insignia', new T.BoxGeometry(w, 0.0039, 0.0026), f.chrome, 0, y, 0.009)
    o.rotation.z = angle
  }
  bar(0.029, 0.012, 0)
  bar(0.035, 0, 0.747)
  bar(0.029, -0.012, 0)
  bar(0.015, 0, 0)
}

// Continuous hand-lettered strokes for a small chrome casting. The same UVs
// work on either wing because the whole plaque is rotated with its normal.
function createScriptMaterial() {
  const m = mat(0xffffff, 0.38, 0.25)
  m.name = 'Fairlady Z script'
  m.alphaTest = 0.36
  m.map = tex(1024, 192, (c) => {
    c.scale(1024 / 560, 192 / 90)
    const p = new Path2D(
      [
        // F
        'M10 46 C15 19 144 8 152 17 C161 25 103 31 56 28',
        'M114 21 Q86 27 48 61 C2 94 5 64 38 56 Q76 43 136 41',
        // a
        'M133 39 C116 31 73 61 93 62 Q110 63 139 38',
        'M141 38 C102 74 142 61 169 40',
        // i, r
        'M174 38 Q122 83 191 45 M183 30 L188 26',
        'M184 49 Q210 31 205 39 L176 61 Q205 35 231 38 C209 53 219 56 248 37',
        // l, a
        'M240 42 Q302 4 282 21 C253 40 207 82 266 48',
        'M301 38 C284 30 235 62 258 62 Q275 62 305 38',
        'M307 38 C269 75 303 59 328 42',
        // d, y
        'M355 39 C336 31 291 64 312 62 Q327 62 354 40 L380 18',
        'M384 17 C354 42 314 80 379 42',
        'M388 37 C335 82 394 52 416 38 C387 66 353 90 349 78 C346 69 396 53 442 45',
        // Z
        'M443 32 C464 25 506 23 548 24 Q477 40 424 56 Q484 49 539 52 M470 39 L504 39',
      ].join(' '),
    )
    const bevel = c.createLinearGradient(0, 15, 0, 66)
    bevel.addColorStop(0, '#fff')
    bevel.addColorStop(0.38, '#afb6c8')
    bevel.addColorStop(0.57, '#fff')
    bevel.addColorStop(0.68, '#919cb1')
    bevel.addColorStop(0.9, '#fff')
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.lineWidth = 13
    c.strokeStyle = '#080a0f'
    c.stroke(p)
    c.lineWidth = 6
    c.strokeStyle = bevel
    c.stroke(p)
  })
  return m
}

let script: T.MeshStandardMaterial | undefined

export function addScript(parent: T.Group, _f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Fairlady Z', base, s)
  script ??= createScriptMaterial()
  add(g, 'Chrome lettering', new T.PlaneGeometry(0.28, 0.045), script, 0, 0, 0.004)
}
