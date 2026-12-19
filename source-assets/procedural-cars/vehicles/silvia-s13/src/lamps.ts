import * as T from 'three'
import {
  add,
  clamp,
  haloTexture,
  mat,
  mix,
  patch,
  PI,
  smooth,
  sweep,
  tex,
  V,
  type Finish,
} from './geometry'

type Lens = (u: number, v: number, s: number) => T.Vector3
type Panel = (u: number, v: number, depth?: number) => T.Vector3
const tau = PI * 2
const inner = 0.338,
  outer = 0.77
const wave = (cycles: number, t: number) => Math.cos(tau * cycles * t)

function glass(color: number, opacity: number) {
  const material = new T.MeshPhysicalMaterial({
    color,
    roughness: 0.132,
    metalness: 0.13,
    clearcoat: 1,
    clearcoatRoughness: 0.055,
    opacity,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  material.forceSinglePass = true
  return material
}

// The two outer projectors shine through clear circular sections. The yellow
// fog projector has a continuous vertical diffuser across its face.
function diffuser() {
  return tex(1240, 440, (c) => {
    c.fillStyle = '#ced4d8'
    c.fillRect(0, 0, 1240, 440)
    const gradient = c.createLinearGradient(0, 0, 0, 440)
    gradient.addColorStop(0, '#303334')
    gradient.addColorStop(0.13, '#dbe0e7')
    gradient.addColorStop(0.37, '#898f96')
    gradient.addColorStop(0.59, '#303338')
    gradient.addColorStop(0.89, '#878e8e')
    gradient.addColorStop(1, '#2c2d2f')
    c.fillStyle = gradient
    c.fillRect(0, 0, 1240, 440)
    for (let i = 0; i < 62; i++) {
      const x = i * 20
      c.fillStyle = 'rgba(21,25,30,.55)'
      c.fillRect(x, 0, 4, 440)
      c.fillStyle = 'rgba(244,252,255,.8)'
      c.fillRect(x + 5, 0, 2, 440)
      c.fillStyle = 'rgba(242,249,255,.32)'
      c.fillRect(x + 8, 0, 3, 440)
    }
    for (const { u, v, r } of lamps.slice(1)) {
      c.fillStyle = 'rgba(80,91,99,1)'
      c.beginPath()
      c.arc(((u - inner) / (outer - inner)) * 1240, (1 - v) * 440, (r / 0.131) * 440, 0, tau)
      c.fill()
    }
  })
}

function optics() {
  const lens = glass(0xe4eaed, 0.383)
  lens.map = diffuser()
  lens.emissiveMap = lens.map
  lens.emissive.setHex(0x83888f)
  const cornerLens = glass(0x898b8f, 0.258)
  const parking = mat(0x585854, 0.775, 0.199)
  parking.emissive.setHex(0xf8e1be)
  const parkingCore = parking.clone()
  parkingCore.color.multiplyScalar(6)
  parkingCore.vertexColors = true
  const grille = glass(0x8a948d, 0.31)
  const crystal = glass(0x8b9fae, 0.423)
  const amber = mat(0xff6901, 0.412, 0.211)
  amber.emissive.setHex(0xff5e02)
  const chrome = mat(0xccccbb, 0.841, 0.227)
  const yellow = mat(0xffc200, 0.287, 0.183)
  yellow.emissive.setHex(0xffbc00)
  const silver = mat(0x929598, 0.864, 0.139)
  silver.emissive.setHex(0xdfeaff)
  const graphite = mat(0x3e4041, 0.752, 0.251)
  const badge = mat(0xede7d3, 0.703, 0.164)
  const grilleBack = mat(0x676961, 0.643, 0.254)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xddeaff,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const fog = halo.clone()
  fog.color.setHex(0xffcb13)
  const materials = {
    lens,
    cornerLens,
    parking,
    parkingCore,
    grille,
    crystal,
    amber,
    chrome,
    yellow,
    silver,
    graphite,
    badge,
    grilleBack,
    halo,
    fog,
  }
  for (const [name, m] of Object.entries(materials)) m.name = 'PS13 • ' + name
  return materials
}
type Optics = ReturnType<typeof optics>

// Sculpt the six chrome letters to follow the curved centre moulding.
function lettering(g: T.Group, f: Finish, m: Optics, lens: Lens) {
  const paths = [
    [
      [0, 0],
      [0.815, 0],
      [0.994, 0.145],
      [0.975, 0.352],
      [0.319, 0.775],
      [0.985, 0.775],
      [1, 1],
      [0.154, 1],
      [0.021, 0.853],
      [0.021, 0.674],
      [0.667, 0.225],
      [0.011, 0.225],
    ],
    [
      [0, 0],
      [0.275, 0],
      [0.275, 1],
      [0, 1],
    ],
    [
      [0.012, 1],
      [0.285, 1],
      [0.285, 0.225],
      [0.96, 0.225],
      [0.955, 0],
      [0.123, 0],
      [0.012, 0.101],
    ],
    [
      [0, 1],
      [0.298, 1],
      [0.717, 0.249],
      [1.129, 1],
      [1.408, 1],
      [0.851, 0],
      [0.543, 0],
    ],
    [
      [0, 0],
      [0.275, 0],
      [0.275, 1],
      [0, 1],
    ],
    [
      [0, 0],
      [0.537, 1],
      [0.851, 1],
      [1.418, 0],
      [0.411, 0],
      [0.52, 0.227],
      [0.976, 0.227],
      [0.691, 0.759],
      [0.286, 0],
    ],
  ]
  const gap = 0.111
  const widths = paths.map((a) => Math.max(...a.map((p) => p[0])))
  widths[2] -= 0.268
  let x0 = -(widths.reduce((a, b) => a + b) + gap * 5) * 0.5
  const height = 0.0334
  paths.forEach((points, i) => {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    for (const raised of [false, true]) {
      const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.05,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelThickness: 0.013,
        bevelSize: raised ? 0.011 : 0.039,
      })
      const positions = geo.attributes.position
      for (let k = 0; k < positions.count; k++) {
        const z = (x0 + positions.getX(k)) * height * 1.235
        const v = 0.505 + ((positions.getY(k) - 0.5) * height) / 0.131
        const p = lens(Math.abs(z) / 0.843, v, Math.sign(z) || 1)
        positions.setXYZ(k, p.x - (raised ? 0.0027 : 0.0004) - positions.getZ(k) * height, p.y, p.z)
      }
      geo.computeVertexNormals()
      add(g, 'SILVIA', geo, raised ? m.badge : f.seal)
    }
    x0 += widths[i] + gap
  })
}

function trim(
  g: T.Group,
  f: Finish,
  m: Optics,
  p: Panel,
  a: number,
  b: number,
  s: number,
  deep: number,
) {
  const skin = (u: number, v: number, d: number) => p(mix(a, b, u), v, d)
  patch(g, 'Rear housing', f.dark, 36, 6, (u, v) => skin(u, v, deep), s < 0)
  for (const edge of [0, 1]) {
    patch(g, 'Upper and lower returns', f.seal, 38, 1, (u, v) => skin(u, edge, deep * v), edge === 1)
    sweep(g, 'Lamp seal', f.seal, 0.005, (u) => skin(u, edge, 0.001), 36)
    sweep(g, 'Glass edge', m.graphite, 0.00162, (u) => skin(u, mix(0.045, 0.955, edge), -0.0002), 36)
    if ((a === 0 && edge === 0) || (b === inner && edge === 1) || (a === outer && edge === 0)) continue
    patch(g, 'Lamp partition', f.seal, 10, 1, (u, v) => skin(edge, u, deep * v), edge === 0)
    sweep(g, 'Vertical trim', f.dark, 0.0045, (v) => skin(edge, v, 0.001), 12)
  }
}

function grille(g: T.Group, m: Optics, lens: Lens) {
  // Fluted silver backing and a smoked, slightly convex acrylic face.
  const p: Panel = (u, v, d = 0) =>
    lens(inner * Math.abs(2 * u - 1), v, u < 0.5 ? -1 : 1).add(V(d, 0, 0))
  patch(g, 'Silver ribs', m.grilleBack, 480, 8, (u, v) =>
    p(u, v, 0.008 + 0.00121 * wave(120, u) + 0.0034 * (2 * v - 1) ** 2),
  )
  patch(g, 'Grille lens', m.grille, 60, 8, p)
  for (const v of [0.071, 0.929])
    sweep(g, 'Bright surround', m.chrome, 0.00131, (u) => p(u, v, 0.00072), 56)
}

const lamps = [
  { u: 0.414, r: 0.0413, v: 0.465 },
  { u: 0.542, r: 0.0463, v: 0.48 },
  { u: 0.67, r: 0.0472, v: 0.5 },
]
function projector(g: T.Group, f: Finish, m: Optics, p: Panel, i: number, s: number) {
  const { u, r, v } = lamps[i]
  const yellow = i === 0
  const ring = (a: number, rr: number, d: number) =>
    p(u + (Math.cos(a * tau) * rr * r) / 0.843, v + (Math.sin(a * tau) * rr * r) / 0.131, d)
  function shell(
    name: string,
    material: T.Material,
    n: number,
    profile: (t: number) => [number, number],
  ) {
    patch(g, name, material, 48, n, (a, t) => ring(a, ...profile(t)), s > 0)
  }
  shell('Projector barrel', m.graphite, 4, (t) => [1.127 + 0.068 * t, 0.021 + t * 0.051])
  shell('Flanged collar', f.seal, 4, (t) => [1.133 - 0.12 * t, 0.021 - 0.009 * t])
  shell('Bright rim', m.chrome, 5, (t) => [1.029 - 0.117 * t, 0.013 - 0.003 * Math.sin(PI * t)])
  shell('Housing', m.graphite, 4, (t) => [0.925 - 0.046 * t, 0.012 + t * 0.013])
  shell('Reflector', yellow ? m.yellow : m.silver, 11, (t) => [
    0.881 * t + 0.001,
    0.025 + 0.025 * (1 - t * t),
  ])
  shell('Convex projector glass', m.crystal, 12, (t) => [
    0.88 * t + 0.001,
    0.007 + 0.017 * (1 - Math.sqrt(1 - 0.979 * t * t)),
  ])
  // Fine concentric compression rings behind the glass.
  shell('Inner compression ring', f.chrome, 3, (t) => [
    0.872 - 0.026 * t,
    0.022 - 0.002 * Math.sin(PI * t),
  ])
  const bloom = new T.Sprite(yellow ? m.fog : m.halo)
  bloom.name = 'Projector glow'
  bloom.position.copy(p(u, v, -0.009))
  bloom.scale.setScalar(r * 4.75)
  g.add(bloom)
}

function headlights(g: T.Group, f: Finish, m: Optics, p: Panel, s: number) {
  lamps.forEach((_, i) => projector(g, f, m, p, i, s))
  // Two plain circular windows are moulded into the fluted outer cover.
  const relief = (u: number, v: number) => {
    let k = 1
    for (const l of lamps.slice(1)) {
      const q = Math.hypot((u - l.u) * 0.843, (v - l.v) * 0.131) / l.r
      k = Math.min(k, smooth(0.953, 1.073, q))
    }
    return k
  }
  patch(
    g,
    'Stamped glass flutes',
    m.lens,
    248,
    20,
    (u, v) => {
      const t = mix(inner, outer, u)
      return p(t, v, 0.00139 * wave(62, u) * relief(t, v))
    },
    s < 0,
  )
  for (const { u, r, v } of lamps.slice(1))
    sweep(
      g,
      'Optical window',
      m.chrome,
      0.000625,
      (t) => p(u + (Math.cos(tau * t) * r) / 0.843, v + (Math.sin(tau * t) * r) / 0.131, 0.0004),
      50,
    )
  for (const v of [0.059, 0.941])
    sweep(g, 'Lens lip', m.chrome, 0.00129, (t) => p(mix(inner, outer, t), v, 0.0005), 34)
}

function corner(g: T.Group, m: Optics, p: Panel, s: number) {
  const split = (v: number) => 0.893 + 0.038 * v
  for (const amber of [false, true]) {
    const cycles = amber ? 16 : 28
    const point = (u: number, v: number, d: number) =>
      p(amber ? mix(split(v), 1, u) : mix(outer, split(v), u), v, d)
    patch(
      g,
      amber ? 'Amber side reflector' : 'Parking reflector',
      amber ? m.amber : m.parking,
      4 * cycles,
      12,
      (u, v) =>
        point(u, v, 0.009 + 0.00144 * wave(cycles, u) + 0.0017 * wave(3, v) + 0.003 * (2 * v - 1) ** 2),
      s < 0,
    )
    if (!amber) {
      const insert = patch(
        g,
        'Parking light ribs',
        m.parkingCore,
        52,
        14,
        (u, v) => {
          const w = 1 - 0.191 * (2 * v - 1) ** 6
          return point(
            0.51 + 0.627 * w * (u - 0.5),
            0.153 + 0.694 * v,
            0.004 + 0.00131 * wave(13, u) - 0.00184 * (2 * v - 1) ** 2 + 0.00044 * wave(3, v),
          )
        },
        s < 0,
      )
      const colors = []
      for (let y = 0; y <= 14; y++)
        for (let x = 0; x <= 52; x++) {
          const falloff = Math.hypot((x - 26) / 27, (y - 7) / 7)
          const strength = (1 + (1 - smooth(0.211, 1.21, falloff)) * (4 + wave(7, y / 14))) / 6
          colors.push(strength, strength, strength)
        }
      insert.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    }
    for (const y of [0.122, 0.878])
      sweep(g, 'Corner prism', amber ? m.amber : m.graphite, 0.00119, (t) => point(t, y, 0.005), 32)
  }
  sweep(g, 'Reflector partition', m.graphite, 0.00213, (v) => p(split(v), v, 0.002), 10)
  patch(
    g,
    'Corner lens',
    m.cornerLens,
    176,
    9,
    (u, v) => p(mix(outer, 1, u), v, 0.00101 * wave(44, u)),
    s < 0,
  )
}

export function createLamps(g: T.Group, f: Finish, lens: Lens) {
  const m = optics()
  for (const s of [-1, 1]) {
    const side = new T.Group()
    side.name = s > 0 ? 'Headlamp L' : 'Headlamp R'
    g.add(side)
    const p: Panel = (u, v, d = 0) => {
      const pt = lens(u, v, s)
      // Keep each corner reflector behind the locally curved lens.
      if (u <= outer) return pt.add(V(d, 0, 0))
      const dv = lens(clamp(u + 0.0008), v, s).sub(lens(clamp(u - 0.0008), v, s))
      const dir = V(s * dv.z, 0, -s * dv.x).normalize()
      return pt.addScaledVector(dir, d)
    }
    trim(side, f, m, p, 0, inner, s, 0.02)
    trim(side, f, m, p, inner, outer, s, 0.073)
    trim(side, f, m, p, outer, 1, s, 0.023)
    headlights(side, f, m, p, s)
    corner(side, m, p, s)
  }
  grille(g, m, lens)
  lettering(g, f, m, lens)
  const set = (lit: boolean) => {
    m.silver.emissiveIntensity = lit ? 1.77 : 0
    m.yellow.emissiveIntensity = lit ? 1.07 : 0.069
    m.amber.emissiveIntensity = lit ? 0.327 : 0.033
    m.parking.emissiveIntensity = lit ? 0.137 : 0
    m.parkingCore.emissiveIntensity = lit ? 0.431 : 0.017
    m.halo.opacity = lit ? 0.868 : 0
    m.fog.opacity = lit ? 0.631 : 0
  }
  set(false)
  return set
}
