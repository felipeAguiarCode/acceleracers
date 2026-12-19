import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, patch, sweep, tex, V, haloTexture, PI, mix, smooth, type Finish } from './geometry'

export function plateMaterial() {
  const plate = mat(0xfffefb, 0.15, 0.35)
  plate.name = 'Stuttgart · S PU 930'
  plate.map = tex(1536, 320, (c) => {
    c.fillStyle = '#f8f7ed'
    c.fillRect(0, 0, 1536, 320)
    c.lineWidth = 13
    c.strokeStyle = c.fillStyle = '#0e0f10'
    c.beginPath()
    c.roundRect(10, 10, 1516, 300, 26)
    c.stroke()
    c.font = 'bold 282px Arial,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const [i, letter] of [...'SPU930'].entries()) {
      c.fillText(letter, [160, 556, 732, 965, 1145, 1329][i], 179, 158)
    }
    for (const y of [92, 230]) {
      c.fillStyle = y === 92 ? '#b9c0a2' : '#efebe0'
      c.lineWidth = 5
      c.beginPath()
      c.arc(355, y, 53, 0, 2 * PI)
      c.fill()
      c.stroke()
      c.beginPath()
      c.arc(355, y, 39, 0, 2 * PI)
      c.lineWidth = 2
      c.stroke()
    }
    c.fillStyle = '#b73727'
    c.beginPath()
    c.arc(355, 230, 26, 0, 2 * PI)
    c.fill()
    c.fillStyle = '#141415'
    c.font = 'bold 48px sans-serif'
    c.fillText('88', 355, 95)
  })
  return plate
}

function reflexLettering() {
  const badge = mat(0x0b0807, 0.14, 0.24)
  badge.name = 'Reflector lettering'
  badge.map = tex(2048, 256, (c) => {
    const paths = [
      'M1 84V8H106Q126 8 126 32T106 56H23V84ZM23 24V40H101Q106 40 106 32T101 24Z',
      'M25 8H103Q128 8 128 32V60Q128 84 103 84H25Q1 84 1 60V32Q1 8 25 8ZM30 24Q23 24 23 32V60Q23 68 30 68H99Q106 68 106 60V32Q106 24 99 24Z',
      'M1 84V8H106Q127 8 127 29Q127 49 114 49Q126 51 126 64V84H104V65Q104 57 94 57H23V84ZM23 24V41H100Q106 41 106 32T100 24Z',
      'M126 8V24H29Q23 24 23 31Q23 38 29 38H106Q127 38 127 61Q127 84 106 84H1V68H99Q105 68 105 61Q105 54 99 54H22Q1 54 1 31Q1 8 22 8Z',
      'M126 8V24H33Q23 24 23 34V58Q23 68 33 68H126V84H24Q1 84 1 60V32Q1 8 24 8Z',
      'M1 8H23V38H104V8H126V84H104V54H23V84H1Z',
      'M1 8H126V24H23V38H126V54H23V68H126V84H1Z',
    ]
    c.scale(2048 / 992, 256 / 92)
    c.fillStyle = '#fff'
    paths.forEach((d) => {
      c.fill(new Path2D(d), 'evenodd')
      c.translate(144, 0)
    })
  })
  badge.alphaTest = 0.38
  return badge
}

function optic(name: string, color: number, light: number, cols: number) {
  const m = mat(color, 0.21, 0.245)
  m.name = name
  m.emissive.setHex(light)
  m.emissiveIntensity = 0.14
  m.map = m.emissiveMap = tex(cols * 8, 128, (c) => {
    const w = cols * 8
    const wash = c.createLinearGradient(0, 0, 0, 128)
    wash.addColorStop(0, '#8b8b8b')
    wash.addColorStop(0.12, '#dedede')
    wash.addColorStop(0.58, '#fafafa')
    wash.addColorStop(1, '#898989')
    c.fillStyle = wash
    c.fillRect(0, 0, w, 128)
    for (let i = 0; i < w; i += 8) {
      c.fillStyle = 'rgba(255,255,255,.6)'
      c.fillRect(i, 0, 1.5, 128)
      c.fillStyle = 'rgba(0,0,0,.34)'
      c.fillRect(i + 3, 0, 2, 128)
    }
    for (let i = 0; i < 128; i += 7) {
      c.fillStyle = 'rgba(255,255,255,.3)'
      c.fillRect(0, i, w, 1)
      c.fillStyle = 'rgba(0,0,0,.43)'
      c.fillRect(0, i + 1, w, 1.35)
    }
  })
  return m
}

// Shared perimeter with the engine lid and quarter panels. v advances upwards.
function centre(z: number, v: number, depth = 0) {
  const q = (z / 0.533) ** 2
  return V(2.106 - 0.029 * q + 0.008 * (1 - v) + depth, mix(0.48, 0.629 - 0.016 * q, v), z)
}
function corner(s: number, u: number, v: number, depth = 0) {
  const a = (u * PI) / 2,
    sn = Math.sin(a),
    cs = Math.cos(a)
  const xOuter = mix(1.826, 1.855, v),
    zOuter = mix(0.808, 0.786, v)
  const start = centre(0.533, v)
  return V(
    mix(xOuter, start.x, cs) - 0.029 * sn * cs + depth * cs,
    mix(start.y, mix(0.48, 0.607, v), sn),
    s * (mix(0.533, zOuter, sn) + depth * sn),
  )
}

function lamps(root: T.Group, f: Finish) {
  const red = optic('Stop lamps', 0xdc1009, 0xff0902, 16)
  const amber = optic('Amber indicators', 0xff8105, 0xff6104, 32)
  const white = optic('Reverse lamps', 0xede6d8, 0xffefd9, 8)
  const prism = optic('Ruby reflex strip', 0xbd0805, 0xe90802, 128)
  const fog = optic('Rear fog lens', 0x9b0506, 0xbf0502, 16)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1607,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  })
  const halos: T.Sprite[] = []
  patch(root, 'Garnish seal', f.seal, 64, 2, (u, v) => centre(0.533 * (1 - 2 * u), v))
  patch(root, 'Full-width reflector', prism, 64, 10, (u, v) =>
    centre(0.524 * (1 - 2 * u), mix(0.077, 0.943, v), 0.0035),
  )
  patch(root, 'PORSCHE', reflexLettering(), 48, 4, (u, v) =>
    centre(0.424 * (1 - 2 * u), mix(0.247, 0.772, v), 0.0055),
  )
  for (const s of [-1, 1]) {
    patch(root, 'Lamp frame', f.seal, 38, 4, (u, v) => corner(s, u, v), s > 0)
    patch(
      root,
      'Fog lamp insert',
      fog,
      10,
      4,
      (u, v) => centre(s * mix(0.432, 0.52, u), mix(0.092, 0.929, v), 0.0047),
      s > 0,
    )
    for (const [start, end, lens] of [
      [0.016, 0.205, red],
      [0.211, 0.296, white],
      [0.301, 0.978, amber],
    ] as const) {
      patch(
        root,
        lens.name,
        lens,
        28,
        10,
        (u, v) => {
          const p = mix(start, end, u)
          return corner(s, p, mix(0.084, 0.942, v), 0.003 + 0.004 * (1 - (2 * v - 1) ** 4))
        },
        s > 0,
      )
    }
    for (const edge of [0.01, 0.98]) {
      const p = corner(s, edge, 0.52, 0.007)
      add(root, 'Lens fastening', new T.SphereGeometry(0.0035, 8, 6), f.chrome, p.x, p.y, p.z)
    }
    const sprite = new T.Sprite(glow)
    sprite.position.copy(corner(s, 0.108, 0.51, 0.026))
    root.add(sprite)
    halos.push(sprite)
  }
  return (brake: boolean, on: boolean) => {
    red.emissiveIntensity = brake ? 5.3 : on ? 1.5 : 0.045
    prism.emissiveIntensity = on ? 0.37 : 0.075
    fog.emissiveIntensity = on ? 0.52 : 0.06
    glow.opacity = brake ? 1.44 : on ? 0.63 : 0
    for (const h of halos) {
      h.visible = brake || on
      h.scale.setScalar(brake ? 0.415 : 0.217)
    }
  }
}

// The bumper has a flatter radius than the lamps and wraps into eight bellows.
function edge(s: number, t: number, y: number, out = 0) {
  if (t <= 1) return V(2.157 - 0.026 * t * t + out, y, s * 0.533 * t)
  const a = (t - 1) * PI * 0.5
  return V(
    1.969 + (0.162 + out) * Math.cos(a) - 0.028 * Math.sin(a) * Math.cos(a),
    y,
    s * (0.533 + (0.279 + out) * Math.sin(a)),
  )
}
function bottom(s: number, t: number) {
  if (t <= 1) return V(2.024 - 0.025 * t * t, 0.216, s * t * 0.533)
  const a = (t - 1) * PI * 0.5
  return V(
    1.919 + 0.08 * Math.cos(a) - 0.018 * Math.sin(a) * Math.cos(a),
    0.216,
    s * (0.533 + 0.226 * Math.sin(a)),
  )
}

function bumper(root: T.Group, f: Finish, s: number) {
  const rubber = mat(0x181a1d, 0.08, 0.51)
  rubber.name = 'Impact rubber'
  const connect = (
    name: string,
    m: T.Material,
    a: (t: number) => T.Vector3,
    b: (t: number) => T.Vector3,
    n = 68,
  ) => {
    patch(root, name, m, n, 1, (u, v) => a(u * 2).lerp(b(u * 2), v), s > 0)
  }
  connect(
    'Lamp shelf',
    f.dark,
    (t) => edge(s, t, 0.48, -0.043),
    (t) => (t <= 1 ? centre(s * t * 0.533, 0) : corner(s, t - 1, 0)),
  )
  const profile = [
    [0.48, -0.043],
    [0.476, -0.021],
    [0.47, -0.008],
    [0.46, -0.002],
    [0.447, 0],
    [0.336, 0],
    [0.322, -0.002],
    [0.313, -0.008],
    [0.307, -0.023],
    [0.304, -0.05],
    [0.304, -0.078],
  ]
  function point(i: number, t: number) {
    const [y, d] = profile[i]
    return edge(s, t, y, d)
  }
  for (let i = 1; i < profile.length; i++) {
    connect(
      'Impact bumper',
      f.paint,
      (t) => point(i, t),
      (t) => point(i - 1, t),
    )
    patch(root, 'Bumper return', f.dark, 1, 1, (u, v) =>
      point(i, 2)
        .lerp(point(i - 1, 2), v)
        .lerp(V(1.96, 0.394, s * 0.72), u),
    )
  }
  const black = [
    [0.427, -0.002],
    [0.424, 0.006],
    [0.419, 0.011],
    [0.413, 0.014],
    [0.372, 0.014],
    [0.361, 0.011],
    [0.357, -0.002],
  ]
  for (let i = 1; i < black.length; i++) {
    const p = (t: number, j: number) => edge(s, 0.805 + 1.195 * t, black[j][0], black[j][1])
    patch(root, 'Bumper trim', rubber, 44, 1, (u, v) => p(u, i).lerp(p(u, i - 1), v), s > 0)
  }
  // Corrugated rubber ends wrap the angled edges of the impact beam.
  const bellows = (u: number, v: number) => {
    const x = mix(1.826, 1.971, u)
    const ridge = (0.5 - 0.5 * Math.cos(PI * 16 * u)) ** 0.45
    return V(
      x,
      mix(0.303, 0.48, v),
      s * (0.814 + 0.004 * (1 - u) + 0.012 * ridge - 0.008 * (2 * v - 1) ** 8),
    )
  }
  patch(root, 'Impact bellows', rubber, 128, 12, bellows, s < 0)
  for (const v of [0, 1]) {
    patch(root, 'Bellows return', f.dark, 128, 1, (u, j) =>
      bellows(u, v).lerp(V(mix(1.826, 1.971, u), mix(0.303, 0.48, v), s * 0.724), j),
    )
  }
  for (const u of [0, 1]) {
    patch(root, 'Bellows cap', f.dark, 1, 10, (j, v) =>
      bellows(u, v).lerp(V(mix(1.826, 1.971, u), mix(0.303, 0.48, v), s * 0.724), j),
    )
  }
  const side = (u: number, v: number) => {
    const y = mix(0.216, 0.48, v)
    const z = mix(0.794, 0.849, v)
    return V(
      mix(mix(1.65, 1.635, v), 1.826, u),
      y,
      s * mix(z, 0.786 + 0.022 * smooth(0.216, 0.344, y), u) + 0.003 * Math.sin(u * PI),
    )
  }
  patch(root, 'Wing extension', f.paint, 16, 20, side, s < 0)
  sweep(root, 'Wing seam', f.dark, 0.0026, (t) => side(t, 1), 18)
  const join = (u: number, v: number) => {
    const y = mix(0.216, 0.304, v)
    const p = side(1, (y - 0.216) / 0.264)
    const q = bottom(s, 2).lerp(edge(s, 2, 0.304, -0.026), v)
    return p.lerp(q, u)
  }
  patch(root, 'Apron corner', f.paint, 10, 10, join, s < 0)
  connect(
    'Apron fold',
    f.dark,
    (t) => edge(s, t, 0.304, -0.076),
    (t) => edge(s, t, 0.304, -0.026),
  )
  const skirt = (u: number, v: number) => {
    const t = 2 * u
    const p = bottom(s, t)
    const cut = s > 0 ? 0.765 * smooth(0.507, 0.55, p.z) * smooth(0.712, 0.676, p.z) : 0
    return p.lerp(edge(s, t, 0.304, -0.026), mix(cut, 1, v))
  }
  patch(root, 'Painted valance', f.paint, 124, 6, skirt, s > 0)
  patch(root, 'Undertray lip', f.dark, 124, 1, (u, v) => skirt(u, 0).add(V(-0.154 * v, 0.006 * v, 0)))
  patch(root, 'Wheel arch return', f.dark, 16, 1, (u, v) =>
    side(u, 0).add(V(0, 0.012 * v, -s * 0.14 * v)),
  )
  patch(root, 'Valance return', f.dark, 10, 1, (u, v) => join(u, 0).add(V(0, 0.012 * v, -s * 0.14 * v)))
}

function guards(root: T.Group, f: Finish, s: number) {
  const block = mat(0x151619, 0.065, 0.48)
  block.name = 'Euro bumper guard'
  const outline = new T.Shape()
  outline.moveTo(2.107, 0.473)
  outline.lineTo(2.235, 0.463)
  outline.quadraticCurveTo(2.255, 0.462, 2.255, 0.438)
  outline.lineTo(2.25, 0.352)
  outline.quadraticCurveTo(2.246, 0.305, 2.182, 0.256)
  outline.lineTo(2.133, 0.224)
  outline.lineTo(2.01, 0.224)
  outline.lineTo(2.046, 0.302)
  outline.lineTo(2.122, 0.32)
  outline.closePath()
  const guard = new T.ExtrudeGeometry(outline, {
    depth: 0.093,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelThickness: 0.009,
    bevelSize: 0.009,
  })
  add(root, 'Euro overrider', guard, block, -0.008, 0, s * 0.426 - 0.0465)
  add(
    root,
    'Number plate light',
    new RoundedBoxGeometry(0.035, 0.032, 0.016, 2, 0.005),
    f.dark,
    2.187,
    0.381,
    s * 0.369,
  )
  const inset = mat(0xe9dbc0, 0.27, 0.29)
  inset.emissive.setHex(0x8a7b52)
  add(
    root,
    'Light lens',
    new RoundedBoxGeometry(0.015, 0.019, 0.006, 2, 0.002),
    inset,
    2.18,
    0.381,
    s * 0.36,
  )
  const amberRed = mat(0xb80704, 0.23, 0.21)
  amberRed.emissive.setHex(0x4e0601)
  const p = (u: number, v: number, depth: number) =>
    edge(s, mix(1.073, 1.297, u), mix(0.365, 0.414, v), depth)
  patch(root, 'Rear reflector seat', f.seal, 16, 2, (u, v) => p(u, v, 0.016), s > 0)
  patch(
    root,
    'Bumper reflector',
    amberRed,
    16,
    4,
    (u, v) => p(0.09 + 0.82 * u, 0.12 + 0.76 * v, 0.017),
    s > 0,
  )
}

function pipes(root: T.Group, f: Finish) {
  const steel = mat(0x3f4349, 0.81, 0.35)
  const black = mat(0x020203, 0.015, 0.96)
  add(root, 'Silencer', new RoundedBoxGeometry(0.28, 0.161, 1.226, 3, 0.075), steel, 1.866, 0.274, 0)
  add(
    root,
    'Lower engine tray',
    new RoundedBoxGeometry(0.45, 0.115, 0.98, 3, 0.035),
    f.dark,
    1.702,
    0.266,
    0,
  )
  for (const z of [0.574, 0.651]) {
    const pipe = (name: string, m: T.Material, r: number, d: number, x: number, open = true) => {
      add(
        root,
        name,
        new T.CylinderGeometry(r, r, d, 36, 1, open).rotateZ(-PI / 2),
        m,
        x - d * 0.5,
        0.225,
        z,
      )
    }
    pipe('Chromed tailpipe', f.chrome, 0.035, 0.369, 2.219)
    pipe('Bore', black, 0.032, 0.174, 2.219)
    pipe('Baffle', black, 0.032, 0.006, 2.06, false)
    add(
      root,
      'Rolled pipe edge',
      new T.TorusGeometry(0.0335, 0.0019, 8, 32).rotateY(PI / 2),
      f.chrome,
      2.219,
      0.225,
      z,
    )
  }
}

export function createTail(parent: T.Group, f: Finish) {
  const root = new T.Group()
  root.name = '930 · Rear bumper and reflector'
  parent.add(root)
  for (const s of [-1, 1]) {
    bumper(root, f, s)
    guards(root, f, s)
  }
  pipes(root, f)
  add(root, 'Plate holder', new RoundedBoxGeometry(0.024, 0.124, 0.536, 2, 0.008), f.dark, 2.16, 0.39, 0)
  add(
    root,
    'Stuttgart plate',
    new T.PlaneGeometry(0.52, 0.11).rotateY(PI / 2),
    plateMaterial(),
    2.173,
    0.39,
    0,
  )
  const light = lamps(root, f)
  light(false, true)
  return light
}
