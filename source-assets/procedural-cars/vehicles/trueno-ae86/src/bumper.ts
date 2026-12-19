import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  add,
  haloTexture,
  mat,
  mix,
  oval,
  patch,
  PI,
  smooth,
  spline,
  sweep,
  tex,
  V,
  type Finish,
} from './geometry'

const BROW = [
  [0, -1.968],
  [0.47, -1.964],
  [0.85, -1.946],
  [0.929, -1.916],
  [0.975, -1.858],
  [1, -1.72],
]
export function brow(u: number, s: number) {
  return V(spline(BROW, u), 0.62, s * 0.77 * u)
}

// Each section starts at the centre plane and turns back toward the front wing.
const PLAN = [
  [0, 0, 0],
  [0.39, 0.018, 0.39],
  [0.64, 0.065, 0.64],
  [0.718, 0.091, 0.718],
  [0.757, 0.129, 0.756],
  [0.79, 0.198, 0.78],
  [0.831, 0.331, 0.789],
  [0.931, 0.727, 0.791],
  [1, 1, 0.791],
]
const BROW_PATH = [
  [0, 0],
  [0.39, 0.39 / 0.791],
  [0.64, 0.64 / 0.791],
  [0.718, 0.718 / 0.791],
  [0.757, 0.94],
  [0.79, 0.962],
  [0.831, 0.975],
  [0.931, 0.989],
  [1, 1],
]
const SIDE = [
  [0.131, 0.696],
  [0.168, 0.736],
  [0.224, 0.767],
  [0.33, 0.782],
  [0.38, 0.789],
  [0.436, 0.791],
  [0.5, 0.787],
  [0.506, 0.78],
  [0.55, 0.773],
  [0.62, 0.77],
  [0.668, 0.753],
]
const PROFILE = [
  [0.131, -1.927],
  [0.139, -1.963],
  [0.15, -1.982],
  [0.167, -1.983],
  [0.179, -1.96],
  [0.195, -1.95],
  [0.258, -1.961],
  [0.311, -1.977],
  [0.333, -1.989],
  [0.348, -2.012],
  [0.359, -2.023],
  [0.378, -2.028],
  [0.433, -2.0295],
  [0.482, -2.027],
  [0.494, -2.025],
  [0.5, -2.021],
  [0.506, -2.016],
  [0.513, -2.022],
  [0.526, -2.021],
  [0.534, -2.016],
  [0.542, -2.007],
  [0.55, -1.996],
  [0.561, -1.982],
  [0.574, -1.971],
  [0.583, -1.9695],
  [0.598, -1.9685],
  [0.61, -1.9681],
  [0.62, -1.968],
]

function fascia(u: number, y: number, s: number, d = 0) {
  const x = spline(PROFILE, y)
  const wrap = spline(PLAN, u)
  const w = spline(PLAN, u, 2) / 0.791
  const p = V(mix(x, -1.72, wrap), y, s * w * spline(SIDE, y))
  if (y > 0.532) {
    const k = smooth(0.532, 0.62, y)
    // Avoid pinching the corner where the pop-up lids meet the short fascia.
    const edge = brow(spline(BROW_PATH, u), s)
    p.x = mix(p.x, edge.x + (x + 1.968) * (1 - wrap), k)
    p.z = mix(p.z, edge.z, k)
  }
  const a = (PI / 2) * smooth(0.725, 0.835, u)
  p.x += d * Math.cos(a)
  p.z -= s * d * Math.sin(a)
  return p
}

function createOptics() {
  const amber = mat(0xec6905, 0.257, 0.23)
  amber.emissive.setHex(0xff6004)
  amber.name = 'Amber indicator'
  const clear = mat(0xe4daca, 0.585, 0.2)
  clear.emissive.setHex(0xffe8cd)
  clear.name = 'Front position light'
  const yellow = mat(0xffad05, 0.345, 0.204)
  yellow.emissive.setHex(0xffad00)
  yellow.name = 'Selective yellow lens rim'
  const lens = mat(0xffffff, 0.2, 0.19)
  lens.name = 'Selective yellow driving lamps'
  lens.emissive.setHex(0xffffff)
  lens.map = lens.emissiveMap = tex(256, 160, (c) => {
    const shade = c.createRadialGradient(128, 80, 7, 128, 80, 124)
    shade.addColorStop(0, '#ffffbe')
    shade.addColorStop(0.27, '#ffef49')
    shade.addColorStop(0.74, '#ffb100')
    shade.addColorStop(1, '#ee8100')
    c.fillStyle = shade
    c.fillRect(0, 0, 256, 160)
    for (let i = 0; i <= 256; i += 8) {
      c.fillStyle = 'rgba(117,37,0,.24)'
      c.fillRect(i, 0, 2, 160)
      c.fillStyle = 'rgba(255,255,165,.38)'
      c.fillRect(i + 3, 0, 1, 160)
    }
    for (let j = 0; j <= 160; j += 16) {
      c.fillStyle = 'rgba(184,73,5,.15)'
      c.fillRect(0, j, 256, 2)
    }
    c.lineWidth = 3
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = 'rgba(255,255,157,.36)'
      c.beginPath()
      c.ellipse(128, 80, 15 + 17 * i, 9 + 10 * i, 0, 0, PI * 2)
      c.stroke()
    }
  })
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffb422,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const slat = mat(0x1c1d20, 0.22, 0.425)
  slat.name = 'Black moulded grille'
  const shadow = mat(0x040406, 0.972, 0.94)
  shadow.name = 'Inlet shadow'
  return { amber, clear, yellow, lens, halo, slat, shadow }
}

type Optics = ReturnType<typeof createOptics>
function mountLamp(group: T.Group, f: Finish, m: Optics, s: number) {
  const z = s * 0.488
  const y = 0.222
  function box(
    name: string,
    material: T.Material,
    x: number,
    h: number,
    dx: number,
    dy: number,
    dz: number,
    r: number,
  ) {
    return add(group, name, new RoundedBoxGeometry(dx, dy, dz, 2, r), material, x, h, z)
  }
  box('Fog lamp bracket', f.dark, -1.964, 0.299, 0.05, 0.113, 0.029, 0.003)
  box('Fog lamp bracket foot', f.dark, -1.953, 0.333, 0.067, 0.011, 0.075, 0.002)
  box('Fog lamp back', f.dark, -1.975, y, 0.08, 0.125, 0.192, 0.016)
  box('Lamp housing', m.slat, -2.009, y, 0.021, 0.122, 0.192, 0.009)
  box('Lens gasket', f.seal, -2.017, y, 0.012, 0.114, 0.184, 0.005)
  box('Golden prism edge', m.yellow, -2.023, y, 0.009, 0.107, 0.177, 0.0044)
  for (const j of [-1, 1]) {
    oval(group, 'Lamp fastener', f.chrome, V(-2.005, y, z + j * 0.096), 0.005, 0.005, 0.002, 10)
  }
  patch(group, 'Fog lamp reflector', m.lens, 96, 12, (u, v) => {
    const w = 1 - 0.031 * (2 * v - 1) ** 12
    const rib = 0.00067 * Math.cos(PI * 48 * u) + 0.00045 * Math.sin(PI * 10 * v)
    return V(-2.029 + rib + 0.0007 * (2 * u - 1) ** 6, y + 0.101 * (v - 0.5), z + 0.17 * (u - 0.5) * w)
  })
  const glare = new T.Sprite(m.halo)
  glare.name = 'Halogen flare'
  glare.position.set(-2.054, y, z)
  glare.scale.set(0.615, 0.44, 1)
  group.add(glare)
}

function createSignal(body: T.Group, f: Finish, m: Optics, s: number) {
  const p = (u: number, v: number, d: number) => fascia(u, mix(0.38, 0.481, v), s, d)
  for (const [a, b, optics] of [
    [0.463, 0.637, m.amber],
    [0.642, 0.82, m.clear],
  ] as const) {
    const name = optics === m.amber ? 'Amber fluting' : 'Position light fluting'
    patch(
      body,
      name,
      optics,
      88,
      16,
      (u, v) => {
        const rib = 0.001 * Math.cos(PI * 44 * u) + 0.00082 * Math.sin(PI * 8 * v)
        const rim = 0.003 * ((u * 2 - 1) ** 8 + (v * 2 - 1) ** 8)
        return p(mix(a, b, u), 0.054 + 0.892 * v, 0.006 + rib + rim)
      },
      s < 0,
    )
    for (const v of [0.076, 0.924]) {
      sweep(body, 'Prismatic border', optics, 0.0014, (u) => p(mix(a, b, u), v, 0.004), 24)
    }
    for (const u of [a, b]) {
      sweep(body, 'Lens moulding', f.dark, 0.0021, (v) => p(u, v, 0.003), 8)
    }
    for (const k of [0.065, 0.935]) {
      const u = mix(a, b, k)
      oval(body, 'Signal fastener', f.dark, p(u, 0.5, 0.003), 0.0026, 0.0057, 0.0057, 10)
      oval(body, 'Signal screw', f.chrome, p(u, 0.5, 0.001), 0.0021, 0.0038, 0.0038, 10)
    }
  }
  sweep(body, 'Indicator partition', m.amber, 0.0021, (v) => p(0.525, 0.065 + v * 0.87, 0.003), 10)
  sweep(body, 'Lens split', f.dark, 0.0028, (v) => p(0.639, v, 0.001), 10)
}

function createSide(body: T.Group, f: Finish, m: Optics, s: number) {
  const sheet = (a: number, b: number, y0: number, y1: number, material: T.Material = f.lower) => {
    const rows = Array.from(
      new Set([
        y0,
        ...PROFILE.concat(SIDE)
          .map(([y]) => y)
          .filter((y) => y > y0 && y < y1),
        y1,
      ]),
    ).sort((i, j) => i - j)
    const spans = Math.max(2, Math.round((b - a) * 120))
    patch(
      body,
      'Front bumper',
      material,
      spans,
      rows.length - 1,
      (u, v) => fascia(mix(a, b, u), rows[Math.round(v * (rows.length - 1))], s),
      s < 0,
    )
  }
  sheet(0, 1, 0.131, 0.187)
  sheet(0.454, 1, 0.187, 0.313)
  sheet(0, 1, 0.313, 0.38)
  sheet(0.437, 0.456, 0.38, 0.481)
  sheet(0.827, 0.84, 0.38, 0.481)
  sheet(0.84, 1, 0.38, 0.436, f.paint)
  sheet(0.84, 1, 0.436, 0.5, f.dark)
  sheet(0, 0.84, 0.481, 0.5)
  sheet(0, 0.84, 0.5, 0.506, f.dark)
  sheet(0.84, 1, 0.5, 0.506, f.paint)
  sweep(body, 'Front bumper joint', f.dark, 0.0016, (v) => fascia(1, mix(0.131, 0.62, v), s, 0.001), 100)
  sheet(0, 1, 0.506, 0.62, f.paint)
  // The white bumper cap follows the lower edge of the closed lamp doors.
  patch(body, 'Air dam underside', f.seal, 96, 3, (u, v) =>
    fascia(u, 0.131, s).lerp(V(-1.72, 0.131, 0.696 * s * u), v),
  )
  for (const [y, r, material] of [
    [0.163, 0.0035, f.lower],
    [0.33, 0.002, f.dark],
    [0.503, 0.0015, f.seal],
  ] as const) {
    sweep(body, 'Fascia contour', material, r, (u) => fascia(u, y, s, -0.00045), 96)
  }
  // Deep-walled openings rather than dark planes on the paintwork.
  function pocket(a: number, b: number, lo: number, hi: number, depth: number) {
    const frame = (u: number, v: number, d: number) => fascia(mix(a, b, u), mix(lo, hi, v), s, d)
    patch(body, 'Duct backing', m.shadow, 48, 6, (u, v) => frame(u, v, depth), s < 0)
    for (const j of [0, 1]) {
      patch(body, 'Inlet shelf', m.shadow, 48, 3, (u, v) => frame(u, j, v * depth))
      sweep(body, 'Moulded return', f.lower, 0.0023, (u) => frame(u, j, 0), 48)
      if (!j && !a) continue
      patch(body, 'Duct wall', m.shadow, 7, 3, (u, v) => frame(j, u, v * depth))
      sweep(body, 'Moulded return', f.lower, 0.0021, (v) => frame(j, v, 0), 8)
    }
    return frame
  }
  const bottom = pocket(0, 0.454, 0.187, 0.313, 0.086)
  const top = pocket(0, 0.437, 0.38, 0.481, 0.059)
  pocket(0.456, 0.827, 0.38, 0.481, 0.016)
  for (const p of [bottom, top]) {
    const lower = p === bottom
    const d = lower ? 0.024 : 0.008
    for (const y of lower ? [0.25, 0.6] : [0.24, 0.51, 0.78]) {
      patch(body, 'Horizontal grille vane', m.slat, 20, 2, (u, v) => p(u, y + 0.038 * v, d + 0.022 * v))
      sweep(body, 'Front grille rib', m.slat, lower ? 0.003 : 0.0025, (u) => p(u, y, d), 20)
    }
    for (let i = 0; i < (lower ? 4 : 6); i++) {
      const u = (i + 0.5) / (lower ? 4 : 6)
      patch(body, 'Vertical fin', m.slat, 5, 2, (v, t) => p(u, v, d + 0.004 + t * 0.021))
      sweep(body, 'Front grille posts', f.dark, 0.0027, (v) => p(u, v, d + 0.003), 6)
    }
    for (let i = 0; i < 11; i++) {
      sweep(
        body,
        'Radiator fins',
        f.dark,
        0.0011,
        (u) => p(u, (i + 0.5) / 11, lower ? 0.082 : 0.055),
        11,
      )
    }
  }
  createSignal(body, f, m, s)
  mountLamp(body, f, m, s)
}

// Period squared lettering, drawn into a texture so the badge survives a GLB export.
function emblem(body: T.Group, f: Finish) {
  add(
    body,
    'Grille nameplate',
    new RoundedBoxGeometry(0.009, 0.058, 0.235, 2, 0.003),
    f.dark,
    -2.022,
    0.431,
    0,
  )
  const ink = mat(0xffffff, 0.09, 0.34)
  ink.name = 'TRUENO grille badge'
  ink.map = ink.emissiveMap = tex(512, 128, (c) => {
    c.fillStyle = '#0d0e12'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#fffcf7'
    c.transform(1, 0, -0.0625, 1, 28, 18)
    const fill = (x: number, y: number, w: number, h: number) => c.fillRect(x, y, w, h)
    fill(0, 0, 69, 20)
    fill(23, 0, 23, 92)
    c.translate(78, 0)
    fill(0, 0, 21, 92)
    fill(0, 0, 67, 20)
    fill(0, 38, 67, 18)
    fill(47, 0, 20, 54)
    c.beginPath()
    c.moveTo(24, 51)
    c.lineTo(49, 51)
    c.lineTo(71, 92)
    c.lineTo(46, 92)
    c.fill()
    c.translate(80, 0)
    fill(0, 0, 21, 92)
    fill(46, 0, 21, 92)
    fill(0, 72, 67, 20)
    c.translate(79, 0)
    fill(0, 0, 21, 92)
    fill(0, 0, 65, 20)
    fill(0, 37, 59, 18)
    fill(0, 72, 65, 20)
    c.translate(76, 0)
    fill(0, 0, 20, 92)
    fill(49, 0, 20, 92)
    c.beginPath()
    c.moveTo(8, 0)
    c.lineTo(24, 0)
    c.lineTo(62, 92)
    c.lineTo(46, 92)
    c.fill()
    c.translate(81, 0)
    fill(0, 0, 21, 92)
    fill(48, 0, 21, 92)
    fill(0, 0, 69, 20)
    fill(0, 72, 69, 20)
  })
  ink.emissive.setHex(0xffffff)
  ink.emissiveIntensity = 0.165
  patch(body, 'TRUENO', ink, 1, 1, (u, v) => V(-2.027, 0.431 + 0.057 * (v - 0.5), 0.234 * (u - 0.5)))
}

export function createBumper(body: T.Group, f: Finish) {
  const m = createOptics()
  for (const s of [-1, 1]) createSide(body, f, m, s)
  emblem(body, f)
  const set = (on: boolean) => {
    m.amber.emissiveIntensity = on ? 0.224 : 0.023
    m.clear.emissiveIntensity = on ? 0.53 : 0.008
    m.yellow.emissiveIntensity = on ? 1.32 : 0.053
    m.lens.emissiveIntensity = on ? 2.41 : 0.02
    m.halo.opacity = on ? 0.982 : 0
  }
  set(false)
  return set
}
