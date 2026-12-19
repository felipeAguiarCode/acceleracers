import * as T from 'three'
import {
  PI,
  V,
  add,
  clamp,
  haloTexture,
  mat,
  mix,
  oval,
  patch,
  sweep,
  trace,
  type Finish,
} from './geometry'

type Lens = (u: number, v: number, side: number) => T.Vector3
type Shell = (u: number, v: number) => T.Vector3
const TAU = 2 * PI

function optics() {
  const bucket = mat(0x101010, 0.03, 0.72)
  bucket.name = 'Lamp bucket'
  const rim = mat(0xe1daca, 0.793, 0.258)
  rim.name = 'Lamp retaining rings'
  const reflector = mat(0xb2b0a5, 0.856, 0.21)
  reflector.name = 'Silver parabolic reflector'
  reflector.emissive.setHex(0xffe5ae)
  const thread = mat(0x67655b, 0.692, 0.291)
  thread.name = 'Fasteners'
  const filament = mat(0xffe7ad, 0.24, 0.198)
  filament.name = 'Halogen filament'
  filament.emissive.setHex(0xffefbc)
  const prism = mat(0xf2e9d3, 0.516, 0.194)
  prism.name = 'Lens prisms'
  prism.emissive.setHex(0xffeec8)
  const lampGlass = new T.MeshPhysicalMaterial({
    color: 0xd1d8d2,
    metalness: 0.082,
    roughness: 0.104,
    transparent: true,
    opacity: 0.298,
    depthWrite: false,
    side: T.DoubleSide,
    clearcoat: 1,
    clearcoatRoughness: 0.081,
    emissive: 0xffe9c9,
  })
  lampGlass.name = 'Fluted glass'
  lampGlass.forceSinglePass = true
  const fairing = new T.MeshPhysicalMaterial({
    color: 0xaabaac,
    metalness: 0.156,
    roughness: 0.137,
    transparent: true,
    opacity: 0.132,
    depthWrite: false,
    side: T.DoubleSide,
    clearcoat: 1,
    clearcoatRoughness: 0.082,
  })
  fairing.name = 'Perspex headlamp cover'
  fairing.forceSinglePass = true
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffe4bc,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  return { bucket, rim, reflector, thread, filament, prism, lampGlass, fairing, halo }
}
type Optics = ReturnType<typeof optics>

// A sealed, recessed bucket is formed directly from the boundary of the cutout.
function nacelle(g: T.Group, f: Finish, m: Optics, skin: Shell, s: number) {
  const bottom = (u: number, v: number) => skin(u, v).add(V(0.014, -0.118, 0))
  // Each end tapers to a single point. Share its normal across coincident vertices.
  function cap(name: string, material: T.Material, surface: Shell) {
    const nx = 22,
      ny = 80
    const mesh = patch(g, name, material, nx, ny, surface, s < 0)
    const n = mesh.geometry.attributes.normal
    for (const offset of [0, (nx + 1) * ny]) {
      const normal = V(0, 0, 0)
      for (let i = 0; i <= nx; i++) normal.add(V(0, 0, 0).fromBufferAttribute(n, i + offset))
      normal.normalize()
      for (let i = 0; i <= nx; i++) n.setXYZ(i + offset, normal.x, normal.y, normal.z)
    }
  }
  cap('Lamp recess', m.bucket, bottom)
  for (const i of [0, 1]) {
    patch(g, 'Recess wall', m.bucket, 80, 4, (u, v) => skin(i, u).lerp(bottom(i, u), v), i === 0)
  }
  // Cosine spacing gives the return a continuously rounded nose.
  const edge = (t: number) => {
    const phi = TAU * t
    return skin(t <= 0.5 ? 0 : 1, (1 - Math.cos(phi)) * 0.5)
  }
  const loop = Array.from({ length: 144 }, (_, k) => edge(k / 144))
  trace(g, 'Rubber seal', f.seal, 0.0055, loop, 7, true, 144)
  trace(
    g,
    'Bright bead',
    m.rim,
    0.0039,
    loop.map((p) => p.clone().add(V(-0.0018, 0.002, 0))),
    8,
    true,
    144,
  )
  const yAxis = V(0, 1, 0)
  for (let i = 0; i < 14; i++) {
    const t = (i + 0.28) / 14,
      center = edge(t)
    const v = clamp((1 - Math.cos(t * TAU)) / 2, 0.01, 0.99)
    const u = t < 0.5 ? 0 : 1
    const n = skin(0.84, v)
      .sub(skin(0.16, v))
      .cross(skin(u, v + 0.006).sub(skin(u, v - 0.006)))
      .normalize()
      .multiplyScalar(s)
    const rot = new T.Quaternion().setFromUnitVectors(yAxis, n)
    const retainer = center.clone().addScaledVector(n, 0.0057)
    add(
      g,
      'Dzus fastener',
      new T.CylinderGeometry(0.0034, 0.0036, 0.0026, 10),
      m.thread,
      ...retainer.toArray(),
    ).quaternion.copy(rot)
    const screw = retainer.addScaledVector(n, 0.00131)
    add(
      g,
      'Fastener slot',
      new T.BoxGeometry(0.0049, 0.00053, 0.00092),
      f.seal,
      ...screw.toArray(),
    ).quaternion.copy(rot)
  }
  cap('Perspex', m.fairing, (u, v) => skin(u, v).add(V(-0.00038, 0.0008, 0)))
}

// The two reflectors sit at different depths, staggered across each fender.
// All radial profiles are defined in the local optical frame of each lamp.
function projector(g: T.Group, f: Finish, m: Optics, skin: Shell, s: number, large: boolean) {
  const r = large ? 0.079 : 0.061
  const v0 = large ? 0.657 : 0.361
  const c = skin(large ? 0.645 : 0.342, v0)
  const mid = skin(0.5, v0)
  const slope = skin(0.5, v0 + 0.05).sub(skin(0.5, v0 - 0.05))
  const pitch = clamp(Math.atan2(slope.y, slope.x), 0.27, 0.82)
  const angle = clamp(0.579 + pitch * 0.656, 0.75, 1.025)
  const vertical = V(Math.cos(angle), Math.sin(angle), 0)
  const recess = V(Math.sin(angle), -Math.cos(angle), 0)
  c.x = mid.x + 0.006
  c.y -= 0.046
  const point = (height: number, side: number, d: number) =>
    c
      .clone()
      .addScaledVector(vertical, r * height)
      .addScaledVector(recess, r * d)
      .add(V(0, 0, s * r * side))
  const ring = (u: number, radius: number, d: number) =>
    point(radius * Math.cos(u * TAU), radius * Math.sin(u * TAU), d)
  const circle = (name: string, material: T.Material, rad: number, d: number, width: number, n = 52) => {
    const points = Array.from({ length: n }, (_, k) => ring(k / n, rad, d))
    trace(g, name, material, r * width, points, 7, true, n)
  }
  patch(
    g,
    'Lamp bowl',
    f.seal,
    52,
    7,
    (u, v) => ring(u, 1.031 - 0.185 * v * v, 0.021 + 0.452 * v),
    s < 0,
  )
  circle('Mounting ring', m.thread, 1.013, 0.044, 0.038)
  circle('Bezel', m.rim, 0.987, -0.006, 0.043)
  circle('Rubber compression ring', f.seal, 0.924, -0.002, 0.016)
  circle('Lens lip', f.chrome, 0.896, -0.011, 0.012)
  // Pressed silver reflector with a small central aperture for the bulb.
  patch(
    g,
    'Faceted reflector',
    m.reflector,
    84,
    11,
    (u, v) => {
      const radius = mix(0.138, 0.944, v)
      return ring(u, radius, 0.009 + 0.427 * (1 - radius ** 2) + 0.006 * radius * Math.sin(TAU * 21 * u))
    },
    s < 0,
  )
  for (let i = 0; i < 17; i++)
    sweep(
      g,
      'Radial flute',
      f.chrome,
      0.00061,
      (t) => {
        const radius = mix(0.23, 0.913, t)
        return ring(i / 17, radius, 0.423 * (1 - radius ** 2))
      },
      7,
    )
  circle('Lamp socket', m.thread, 0.151, 0.391, 0.026, 26)
  oval(g, 'Bulb', m.filament, point(0, 0, 0.278), r * 0.129, r * 0.149, r * 0.129, 16)
  for (const sign of [-1, 1])
    sweep(
      g,
      'Filament support',
      m.thread,
      0.00124,
      (t) => point(0.034 - 0.071 * t, sign * (0.117 - 0.065 * t), 0.365 - 0.218 * t),
      7,
    )
  sweep(
    g,
    'Tungsten coil',
    m.filament,
    0.00172,
    (t) =>
      point(
        -0.028 + 0.018 * Math.cos(12 * PI * t),
        mix(-0.073, 0.073, t),
        0.154 + 0.018 * Math.sin(12 * PI * t),
      ),
    28,
  )
  const lens = (a: number, b: number) => point(a, b, -0.014 - 0.132 * (1 - (a * a + b * b)))
  patch(
    g,
    'Optical glass',
    m.lampGlass,
    60,
    11,
    (u, v) => {
      const radius = 0.931 * Math.max(0.0001, v)
      return lens(radius * Math.cos(TAU * u), radius * Math.sin(TAU * u))
    },
    s < 0,
  )
  // Diffuser ribs run in groups, with a neutral belt over the filament.
  for (let i = -11; i <= 11; i++) {
    const b = i * 0.078
    const extent = Math.sqrt(0.904 ** 2 - b * b)
    for (const j of [-1, 1]) {
      const inset = Math.abs(i) > 7 ? 0.046 : 0.183
      patch(
        g,
        'Diffuser',
        m.prism,
        2,
        8,
        (u, v) => {
          const a = j * mix(inset, extent, v)
          return lens(a, b + (u - 0.5) * 0.021).addScaledVector(
            recess,
            0.0005 + 0.0013 * Math.abs(u - 0.5),
          )
        },
        s * j < 0,
      )
    }
  }
  for (const j of [-1, 1]) {
    sweep(g, 'Mould line', m.rim, 0.00049, (u) => lens(0.174 * j, mix(-0.561, 0.561, u)), 16)
  }
  for (let j = 0; j < 4; j++) {
    const a = (j + (large ? 0.47 : 0.012)) / 4
    const base = ring(a, 1.063, 0.057)
    oval(g, 'Adjustment ear', m.thread, base, 0.006, 0.006, 0.006, 10)
    const screw = ring(a, 1.063, -0.003)
    oval(g, 'Adjustment screw', m.rim, screw, 0.0036, 0.0036, 0.0036, 10)
  }
  const bloom = new T.Sprite(m.halo)
  bloom.name = 'Halogen glow'
  bloom.position.copy(point(0, 0, -0.262))
  bloom.scale.setScalar(r * 4.6)
  g.add(bloom)
}
export function createLamps(body: T.Group, f: Finish, lens: Lens) {
  const materials = optics()
  for (const s of [-1, 1]) {
    const skin = (u: number, v: number) => lens(u, v, s)
    const group = new T.Group()
    group.name = s > 0 ? 'Headlights_L' : 'Headlights_R'
    body.add(group)
    nacelle(group, f, materials, skin, s)
    projector(group, f, materials, skin, s, true)
    projector(group, f, materials, skin, s, false)
  }
  const lights = (on: boolean) => {
    materials.reflector.emissiveIntensity = on ? 0.946 : 0.021
    materials.filament.emissiveIntensity = on ? 5.75 : 0.101
    materials.prism.emissiveIntensity = on ? 0.42 : 0.011
    materials.lampGlass.emissiveIntensity = on ? 0.805 : 0
    materials.halo.opacity = on ? 0.905 : 0
  }
  lights(true)
  return lights
}
