import * as T from 'three'
import {
  PI,
  V,
  mix,
  bell,
  smooth,
  spline,
  patch,
  mat,
  sweep,
  trace,
  oval,
  haloTexture,
  type Finish,
} from './geometry'
import { facets, group } from './surfaces'
import { noseEdge } from './profile'
import type { Style } from './car'

const lipContour = [
  [0, -2.464, 0.088],
  [0.118, -2.46, 0.088],
  [0.353, -2.438, 0.085],
  [0.41, -2.435, 0.083],
  [0.474, -2.443, 0.082],
  [0.556, -2.436, 0.081],
  [0.725, -2.419, 0.08],
  [0.875, -2.381, 0.079],
  [0.966, -2.352, 0.081],
  [1.02, -2.321, 0.087],
  [1.064, -2.291, 0.09],
  [1.087, -2.251, 0.091],
]
function deck(z: number, t: number, s: number) {
  const edge = smooth(0.729, 0.99, z)
  const wave = smooth(0.626, 0.793, z) * (1 - smooth(0.843, 0.991, z))
  const basic = mix(spline(lipContour, z, 2), 0.109 + 0.018 * wave, t)
  const support = 0.074 * wave * smooth(0.123, 0.431, t) * (1 - 0.5 * smooth(0.57, 1, t))
  const crest = 0.014 * Math.sin(PI * t) + 0.012 * bell(z, 0.27, 0.337) * Math.sin(2 * PI * t)
  return V(mix(spline(lipContour, z), -1.819 - 0.043 * edge, t), basic + support + crest, s * z)
}

function frontMaterials() {
  const steel = mat(0x898e99, 0.86, 0.218)
  steel.name = 'Titanium • splitter stays'
  const lip = mat(0xf69b10, 0.34, 0.218)
  lip.name = 'McLaren • air dam'
  const stay = steel.clone()
  stay.name = 'McLaren • tie rod'
  const lens = mat(0xe9f6ff, 0.095, 0.138)
  lens.name = 'McLaren • LED'
  lens.emissive.setHex(0xe9f4ff)
  const strip = mat(0xeef4ff, 0.19, 0.19)
  strip.emissive.setHex(0xd5e7ff)
  strip.name = 'McLaren • DRL'
  const spine = mat(0x315fc7, 0.302, 0.183)
  spine.emissive.setHex(0x255aff)
  spine.name = 'McLaren • electro-blue'
  const cove = mat(0x12141a, 0.364, 0.242)
  cove.name = 'McLaren • underwing'
  const bloom = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.04,
    color: 0xeaf3ff,
    blending: T.AdditiveBlending,
  })
  return { steel, lip, stay, lens, strip, spine, cove, bloom }
}
type Materials = ReturnType<typeof frontMaterials>

function splitter(root: T.Group, f: Finish, m: Materials, s: number) {
  // Two skins follow the same aerodynamic section. The stiffener dips and
  // rolls up again ahead of each front wheel, keeping the centre clear.
  const floor = (u: number, t: number) => deck(1.087 * u, t, s)
  const underside = (u: number, t: number) => {
    const p = floor(u, t)
    p.x += 0.004 * (1 - t)
    p.y = mix(spline(lipContour, u * 1.087, 2) - 0.014, 0.077, t)
    return p
  }
  patch(root, 'Splitter • crown', m.cove, 85, 25, floor, s < 0)
  patch(root, 'Splitter • floor', f.carbon, 85, 6, underside, s > 0)
  for (const t of [0, 1]) {
    patch(root, 'Splitter • return', f.carbon, 85, 2, (u, v) =>
      floor(u, t).lerp(underside(u, t), v),
    )
  }
  patch(root, 'Splitter • cheek', f.carbon, 22, 2, (t, v) => floor(1, t).lerp(underside(1, t), v))
  const band = (u: number, v: number) => {
    const z = u * 1.087
    const width = mix(0.123, 0.28, smooth(0.664, 1.063, z)) - 0.018 * bell(z, 0.453, 0.08)
    return deck(z, v * width, s).add(V(-0.001 + v * 0.001, 0.0023, 0))
  }
  patch(root, 'Splitter • ribbon', m.lip, 96, 9, band, s < 0)
  sweep(root, 'Carbon edging', f.carbon, 0.0024, (t) => band(t, 0).add(V(0.001, -0.002, 0)), 94)
  sweep(root, 'Splitter • reveal', m.steel, 0.00155, (t) => band(t, 1), 94)

  // The service hatch is inset into the horizontal face of the tunnel.
  const loop = [
    [0, 0.132, 0.626],
    [0.144, 0.143, 0.352],
    [0.19, 0.164, 0.315],
    [0.51, 0.518, 0.338],
    [0.587, 0.564, 0.406],
    [0.752, 0.622, 0.645],
    [0.78, 0.601, 0.702],
    [0.946, 0.153, 0.721],
    [1, 0.132, 0.626],
  ]
  const path = (u: number) => deck(spline(loop, u, 1), spline(loop, u, 2), s).add(V(0, 0.002, 0))
  sweep(root, 'Flap • cutline', f.seal, 0.00214, path, 74)
  sweep(root, 'Flap • bevel', m.steel, 0.00091, (t) => path(t).add(V(-0.002, 0.001, 0)), 61)
  for (const [z, t] of [
    [0.224, 0.239],
    [0.615, 0.473],
    [0.187, 0.755],
  ]) {
    const p = deck(z, t, s)
    oval(root, 'Quick release', m.steel, p, 0.011, 0.006, 0.008, 9)
    oval(root, 'Socket', f.dark, p.add(V(0, 0.005, 0)), 0.005, 0.0017, 0.003, 8)
  }
  for (const z of [0.358, 0.653]) {
    patch(root, 'Tunnel • vertical keel', f.carbon, 16, 2, (u, v) => {
      const p = underside(z / 1.087, 0.29 + 0.71 * u)
      return p.add(V(0, -0.027 * Math.sin(PI * u * 0.808) * v, s * u * 0.07))
    })
  }
}

function splitterFence(root: T.Group, f: Finish, m: Materials, s: number) {
  const joint = (u: number, v: number) => {
    const crown = V(-2.167, 0.14 - 0.026 * u + 0.015 * Math.sin(u * PI), s * (0.981 + 0.046 * u))
    const toe = deck(0.996 + 0.046 * u, 0.315, s)
    return crown.lerp(toe, v).add(V(-0.013 * Math.sin(v * PI), -0.002 * v, 0))
  }
  patch(root, 'Pod • landing', f.paint, 18, 5, joint)
  sweep(root, 'Pod • inlay', f.orange, 0.003, (t) => joint(0, t), 10)
  patch(root, 'Pod • foot', m.cove, 12, 5, (u, v) =>
    joint(1, v).lerp(V(-2.009, 0.108, s * 1.088), u),
  )
  const heights = [
    [0, 0.074],
    [0.077, 0.136],
    [0.202, 0.188],
    [0.437, 0.211],
    [0.796, 0.243],
    [0.865, 0.241],
    [1, 0.074],
  ]
  const contour = (u: number, v: number) => {
    const y = mix(0.066, spline(heights, u), v)
    const z = 1.087 + 0.026 * smooth(0, 0.59, u) + 0.005 * v
    return V(-2.276 + 0.491 * u, y, s * z)
  }
  const outside = (u: number, v: number) => contour(u, v).add(V(0, 0, s * 0.007))
  patch(root, 'Fence • inner', f.carbon, 39, 5, contour)
  patch(root, 'Fence • outer', f.carbon, 39, 5, outside, s < 0)
  patch(root, 'Fence • rim', f.dark, 39, 2, (u, v) => outside(u, 1).lerp(contour(u, 1), v))
  patch(root, 'Fence • flange', f.carbon, 39, 2, (u, v) =>
    outside(u, 0)
      .lerp(contour(u, 0), v)
      .add(V(0, 0, -s * 0.063 * v)),
  )
  sweep(root, 'Fence • titanium cap', m.steel, 0.0023, (u) => outside(u, 1), 39)
  // Silver flashes are laid directly on the cambered face of the fence.
  for (const [x, w] of [
    [0.124, 0.12],
    [0.276, 0.062],
    [0.376, 0.031],
  ]) {
    patch(root, 'Side fence • flashes', m.steel, 5, 8, (u, v) =>
      outside(x + w * u + 0.19 * v, 0.08 + 0.751 * v).add(V(0, 0, s * 0.00185)),
    )
  }
}

const tip = [
  [0, -2.385, 0.089, 0.014],
  [0.086, -2.324, 0.135, 0.009],
  [0.259, -2.256, 0.21, 0.008],
  [0.394, -2.242, 0.251, 0.008],
  [0.796, -2.253, 0.417, 0.012],
  [0.904, -2.24, 0.449, 0.012],
  [1, -2.223, 0.47, 0.01],
]
function pillar(root: T.Group, f: Finish, m: Materials) {
  const leading = (t: number, s: number) =>
    V(spline(tip, t, 1), spline(tip, t, 2), s * spline(tip, t, 3))
  for (const s of [-1, 1]) {
    const foil = (t: number, v: number) => {
      const back = V(-1.903, 0.098 + 0.327 * t, s * (0.092 + 0.087 * t))
      const p = leading(t, s).lerp(back, v)
      p.z += s * (0.011 + 0.019 * bell(t, 0.035, 0.177)) * Math.sin(v * PI)
      return p
    }
    patch(root, 'Central air divider', m.cove, 40, 16, foil, s > 0)
    sweep(root, 'Spine • hem', f.carbon, 0.0028, (u) => leading(u, s), 41)
    const fillet = (u: number, v: number) => {
      const a = foil(0.144 * v * v, u)
      const b = deck(0.051 + 0.124 * u, 0.136 + 0.771 * u, s).add(V(0, 0.002, 0))
      return a.lerp(b, (1 - v) ** 2)
    }
    patch(root, 'Divider • root', f.carbon, 18, 6, fillet)
    const line = (u: number, v: number) => {
      const p = leading(u, s)
      p.z *= v
      p.x -= 0.009 * (1 - v * v)
      return p
    }
    patch(root, 'Electroluminescent spine', m.spine, 48, 6, line)
  }
  sweep(root, 'Blue centreline', m.spine, 0.0028, (t) => leading(t, 0).add(V(-0.009, 0, 0)), 42)
  const hook = mat(0xc2081d, 0.391, 0.203)
  hook.name = 'McLaren • recovery eye'
  const { beam } = facets(root, 1)
  beam(f.dark, [-2.062, 0.312, 0.213], [-2.162, 0.312, 0.213], 0.021, 0.012)
  trace(
    root,
    'Recovery eye',
    hook,
    0.0076,
    Array.from({ length: 20 }, (_, i) =>
      V(-2.159, 0.312 + 0.045 * Math.sin(PI * i * 0.1), 0.213 + 0.045 * Math.cos(PI * i * 0.1)),
    ),
    8,
    true,
  )
}

function lowerWing(root: T.Group, f: Finish, m: Materials, s: number) {
  const wrap = (t: number) => 0.031 + 0.044 * smooth(0.403, 0.966, t)
  const seam = (t: number, v: number) => {
    const p = noseEdge(t, s)
    p.x += 0.022 * v * v - 0.0037 * Math.sin(v * PI)
    p.y -= wrap(t) * v
    return p
  }
  patch(root, 'Nose • rolled seam', m.cove, 68, 6, seam, s < 0)
  sweep(root, 'Nose • lower gasket', f.seal, 0.002, (u) => seam(u, 0.974), 56)
  const underside = (u: number, v: number) => {
    const p = seam(u, 1)
    const end = V(-2.084 + 0.247 * smooth(0.66, 1, u), 0.445 + 0.026 * u * u, s * 0.76 * u)
    return p.lerp(end, v).add(V(0, 0.005 * Math.sin(v * PI), 0))
  }
  patch(root, 'Nose • pressure face', f.carbon, 56, 14, underside, s > 0)
  patch(root, 'Nose • curling edge', m.cove, 21, 4, (u, v) => seam(1, u).lerp(underside(1, v), v))
  // Tie rod eyes are fixed to the curved edge and not the moving access hatch.
  const { beam } = facets(root, 1)
  const a = deck(0.482, 0.054, s).add(V(0, 0.002, 0))
  const b = seam(0.378, 0.77)
  beam(m.stay, a.toArray(), b.toArray(), 0.006, 0.0052)
  for (const [p, q] of [
    [a, b],
    [b, a],
  ]) {
    const upper = p.clone().lerp(q, 0.068)
    beam(m.steel, p.toArray(), upper.toArray(), 0.011, 0.0066)
    oval(root, 'Clevis', m.cove, p, 0.014, 0.009, 0.012, 10)
    oval(root, 'Pin', m.steel, p.clone().add(V(0, 0.005, 0.009 * s)), 0.004, 0.003, 0.003, 8)
  }
  // A short throat carries cooling flow over the axle.
  const opening = (u: number, v: number) => {
    const p = underside(u, 1)
    return p
      .lerp(V(-2.087 + 0.251 * smooth(0.66, 1, u), 0.094 + 0.004 * u * u, s * u * 0.728), v)
      .add(V(0.009 * Math.sin(v * PI), 0, 0))
  }
  patch(root, 'Cooling duct • screen', f.seal, 32, 6, opening)
  patch(root, 'Cooling duct • corner', f.dark, 13, 4, (u, v) =>
    opening(1, u).lerp(V(-1.796, 0.398 - 0.269 * u, s * 0.784), v),
  )
  for (let i = 0; i < 4; i++) {
    const vane = (u: number, v: number) =>
      opening(0.168 + 0.759 * u, 0.222 + 0.16 * i).add(V(-0.042 * v, 0.012 * v, 0))
    patch(root, 'Cooling duct • guide', f.dark, 20, 2, vane)
    sweep(root, 'Guide • lip', m.cove, 0.0027, (t) => vane(t, 1), 21)
  }
}

function lamps(root: T.Group, f: Finish, m: Materials, s: number) {
  // The lamp protrudes slightly from the leading edge, projecting an
  // almond-shaped lens against the darker scarf joint of the nose.
  const max = (u: number) => Math.sin(PI * u) ** 0.648
  const shield = (u: number, v: number) => {
    const a = max(u)
    const p = noseEdge(mix(0.564, 0.997, u), s)
    p.x -= 0.004 + 0.042 * a * (1 - v) + 0.017 * a * Math.sin(v * PI)
    p.y -= 0.001 + (0.008 + 0.049 * a) * v
    return p
  }
  patch(root, 'Headlight • casing', m.cove, 48, 9, shield, s < 0)
  patch(root, 'Headlight • brow', f.dark, 48, 4, (u, v) =>
    shield(u, 0).lerp(noseEdge(mix(0.564, 0.997, u), s), v),
  )
  patch(root, 'Headlight • fairing', m.cove, 48, 4, (u, v) =>
    shield(u, 1).lerp(noseEdge(mix(0.564, 0.997, u), s).add(V(0.054, -0.05, 0)), v),
  )
  const blade = (u: number, v: number) => {
    const k = 0.042 + 0.91 * u
    const width = 0.038 + max(u) * 0.404
    return shield(k, 0.172 + width * v).add(V(-0.0026 - 0.005 * Math.sin(v * PI), 0.001, 0))
  }
  patch(root, 'Light guide', m.lens, 46, 8, blade, s < 0)
  sweep(root, 'LED • arc', m.strip, 0.00356, (u) => blade(u, 0), 41)
  sweep(root, 'Bezel • top', m.steel, 0.00194, (u) => shield(u, 0), 42)
  sweep(root, 'Bezel • lower', f.chrome, 0.00135, (u) => shield(u, 0.914), 42)
  patch(root, 'Lamp • recess', f.seal, 32, 4, (u, v) =>
    shield(0.102 + 0.763 * u, 0.633 + 0.224 * v).add(V(-0.0019, 0, 0)),
  )
  for (let i = 0; i < 12; i++) {
    const p = shield(0.158 + 0.056 * i, 0.742).add(V(-0.0027, 0, 0))
    oval(root, 'Optical cell', m.strip, p, 0.0041, 0.0026, 0.0045, 8)
  }
  const glow = new T.Sprite(m.bloom)
  glow.name = 'Forward bloom'
  glow.position.copy(blade(0.523, 0.472)).add(V(-0.035, 0, 0))
  glow.scale.set(0.505, 0.196, 1)
  root.add(glow)
}

function options(plain: T.Group, gulf: T.Group, noir: T.Group, f: Finish, m: Materials, s: number) {
  // The stock splitter has one curved fence, the blue car a second foil,
  // and the black one two overlapping outboard dive planes.
  const fin = (u: number, v: number) => {
    const p = deck(0.804 + 0.16 * u, 0.168 + 0.708 * u, s)
    return p.add(V(-0.024 * v, 0.09 * Math.sin(PI * u) * v, -s * 0.02 * v))
  }
  patch(plain, 'Flow fence', f.carbon, 27, 5, fin)
  sweep(plain, 'Flow fence • cap', m.steel, 0.0023, (u) => fin(u, 1), 26)
  const blade = (u: number, v: number) => {
    const z = 0.025 + 0.98 * u
    const p = deck(z, 0.017 + 0.102 * v, s)
    return p.add(V(-0.076 + 0.028 * v, 0.008 + 0.019 * v + 0.007 * u * u, 0))
  }
  patch(gulf, 'Gulf • front wing', f.accent, 48, 6, blade, s < 0)
  sweep(gulf, 'Gulf • tipped leading edge', f.orange, 0.0044, (u) => blade(u, 0), 48)
  const { beam } = facets(gulf, 1)
  for (const t of [0.059, 0.456, 0.912])
    beam(f.dark, blade(t, 0.899).toArray(), deck(0.025 + 0.98 * t, 0.142, s).toArray(), 0.009)
  for (const k of [0, 1]) {
    const flap = (u: number, v: number) => {
      const z = 0.83 + 0.19 * v + 0.051 * u
      const p = deck(z, 0.076 + 0.741 * u, s)
      p.y = 0.111 + 0.057 * k + 0.067 * u + 0.021 * v
      p.x += 0.072 * k
      return p
    }
    patch(noir, 'Noir • dive plane', f.carbon, 22, 6, flap, s < 0)
    sweep(noir, 'Noir • tracer', f.orange, 0.0035, (t) => flap(t, 1), 20)
    patch(noir, 'Noir • strake', m.cove, 18, 3, (u, v) =>
      flap(u, 1).lerp(deck(1.085, 0.186 + 0.718 * u, s), v),
    )
  }
}

export function createFront(body: T.Group, f: Finish) {
  const root = group(body, 'McLaren • nose')
  const plain = group(root, 'Performance • splitter', true)
  const gulf = group(root, 'Gulf • blade', true)
  const noir = group(root, 'Noir • canards', true)
  const m = frontMaterials()
  for (const s of [-1, 1]) {
    splitter(root, f, m, s)
    splitterFence(root, f, m, s)
    lamps(root, f, m, s)
    lowerWing(root, f, m, s)
    options(plain, gulf, noir, f, m, s)
  }
  pillar(root, f, m)
  function setStyle(style: Style) {
    plain.visible = style === 'plain'
    gulf.visible = style === 'gulf'
    noir.visible = style === 'noir'
    m.lip.color.copy(style === 'noir' ? f.accent.color : f.orange.color)
    m.stay.color.copy(style === 'noir' ? f.orange.color : m.steel.color)
    m.stay.metalness = style === 'noir' ? 0.24 : 0.86
    m.strip.emissive.setHex(style === 'noir' ? 0xb9d8ff : 0xe9f3ff)
  }
  function lights(low: boolean, _brake = false, high = false, park = false) {
    m.lens.emissiveIntensity = high ? 10.4 : low ? 4.78 : park ? 0.765 : 0.443
    m.strip.emissiveIntensity = high ? 6.03 : low ? 3.78 : park ? 1.723 : 0.412
    m.spine.emissiveIntensity = low || high ? 1.75 : park ? 1.22 : 0.326
    m.bloom.opacity = high ? 1.14 : low ? 0.82 : park ? 0.277 : 0.047
  }
  setStyle('plain')
  lights(false)
  return { setStyle, lights }
}
