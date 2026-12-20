import * as T from 'three'
import {
  V,
  mat,
  add,
  sweep,
  patch,
  mix,
  clamp,
  spline,
  smooth,
  bell,
  PI,
  haloTexture,
  type Finish,
} from './geometry'
import { section } from './profile'
import type { Style } from './car'

// The outer grille edge is a single space curve, shared by the nose and bezel.
const contour = [
  [-0.12, 0.591, -0.235],
  [0, 0.596, 0],
  [0.12, 0.591, 0.235],
  [0.219, 0.579, 0.399],
  [0.292, 0.547, 0.496],
  [0.375, 0.467, 0.562],
  [0.458, 0.372, 0.619],
  [0.517, 0.309, 0.637],
  [0.562, 0.26, 0.619],
  [0.617, 0.219, 0.556],
  [0.688, 0.19, 0.445],
  [0.796, 0.174, 0.3],
  [1, 0.166, 0],
  [1.204, 0.174, -0.3],
]
const bow = (y: number, z: number) =>
  -2.402 + 0.098 * (z / 0.64) ** 2 + 0.031 * ((y - 0.409) / 0.238) ** 2
function grille(t: number) {
  const y = spline(contour, t, 1),
    z = spline(contour, t, 2)
  return V(bow(y, z), y, z)
}

function star(g: T.Group, f: Finish, x: number, y: number, scale: number, pitch: number) {
  const logo = new T.Group()
  logo.name = 'Dreizack'
  logo.position.set(x, y, 0)
  logo.rotation.z = -pitch
  logo.scale.setScalar(scale)
  g.add(logo)
  const satin = mat(0xf5f8ff, 0.68, 0.146)
  satin.emissive.setHex(0x272933)
  const silver = mat(0xf6f6ff, 0.388, 0.139)
  silver.emissive.setHex(0x65676b)
  const ring = add(logo, 'Polished ring', new T.TorusGeometry(0.974, 0.037, 12, 96), satin)
  ring.rotation.y = PI / 2
  const body = add(
    logo,
    'Star base',
    new T.CylinderGeometry(0.97, 0.98, 0.079, 80),
    f.dark,
    0.033,
    0,
    0,
  )
  body.rotation.z = PI / 2
  const plate = add(
    logo,
    'Star centre',
    new T.CircleGeometry(0.944, 96),
    mat(0x07080a, 0.15, 0.3),
    -0.009,
  )
  plate.rotation.y = -PI / 2
  for (let j = 0; j < 3; j++) {
    const point = (r: number, x: number, a = 0) =>
      V(x, Math.cos(a + (j * PI * 2) / 3) * r, Math.sin(a + (j * PI * 2) / 3) * r)
    for (const sign of [-1, 1]) {
      const inner = point(0.173, -0.024, (sign * PI) / 3),
        center = point(0, -0.114),
        apex = point(0.973, -0.062)
      const shoulder = point(0.193, -0.029, sign * 0.653)
      const facet = [inner, shoulder, apex]
      for (let i = 0; i < 2; i++) {
        const a = facet[i],
          b = facet[i + 1]
        patch(
          logo,
          'Forged star',
          sign === 1 ? silver : satin,
          1,
          1,
          (u, v) => a.clone().lerp(b, u).lerp(center, v),
          sign < 0,
        )
        patch(logo, 'Star edge', f.chrome, 1, 1, (u, v) =>
          a
            .clone()
            .lerp(b, u)
            .add(V(0.057 * v, 0, 0)),
        )
      }
    }
  }
}
function radiator(
  body: T.Group,
  f: Finish,
  led: T.MeshStandardMaterial,
  outer: T.MeshStandardMaterial,
) {
  const facet = mat(0x0b0d11, 0.79, 0.634)
  const mask = mat(0x07090e, 0.21, 0.63)
  const bars = mat(0x06070a, 0.84, 0.658)
  const controls = [
    [0, 0],
    [0.117, -0.002],
    [0.349, -0.002],
    [0.914, 0.014],
    [1, 0.023],
  ]
  for (const s of [1, -1]) {
    const rim = (t: number, v: number) => {
      const p = grille(t)
      p.y = 0.38 + (p.y - 0.38) * (1 - 0.091 * v)
      p.z *= s * (1 - 0.041 * v)
      p.x += spline(controls, v)
      return p
    }
    patch(body, 'Grille • chrome surround', f.chrome, 126, 10, rim, s > 0)
    sweep(body, 'Grille • rubber', f.seal, 0.0018, (u) => rim(u, 0), 103)
    sweep(body, 'Grille • rolled edge', f.chrome, 0.0021, (u) => rim(u, 0.96), 103)
    patch(
      body,
      'Grille • inner scuttle',
      bars,
      108,
      2,
      (t, v) => rim(t, 1).add(V(0.077 * v, 0, 0)),
      s > 0,
    )
    patch(
      body,
      'Grille • intake',
      mask,
      102,
      18,
      (t, v) => {
        const p = rim(t, 1)
        p.lerp(V(-2.313, 0.38, 0), v)
        p.x = bow(p.y, p.z) + 0.099
        return p
      },
      s > 0,
    )
  }
  // Six rows of separate fluted fins with a light guide at each leading edge.
  const spacing = 0.0465
  const heights = [
    [0.196, 0.315],
    [0.22, 0.482],
    [0.259, 0.56],
    [0.303, 0.599],
    [0.35, 0.581],
    [0.448, 0.536],
    [0.505, 0.482],
    [0.546, 0.401],
    [0.562, 0.329],
  ]
  for (let r = 0; r < 6; r++) {
    const y = 0.216 + r * 0.065
    const w = Math.min(spline(heights, y + 0.012), spline(heights, y - 0.012))
    for (let n = -12; n <= 12; n++) {
      const z = n * spacing
      if (Math.abs(z) + 0.006 > w) continue
      if (Math.hypot(y - 0.381, z) < 0.136) continue
      const h = r === 0 || r === 5 ? 0.032 : 0.041
      const p = (u: number, v: number, d: number) => {
        const zz = z + u,
          yy = y + v
        return V(bow(yy, zz) + d, yy, zz)
      }
      const lamp = r === 2 || r === 3 ? led : outer
      patch(
        body,
        'Matrix • segment',
        lamp,
        3,
        2,
        (u, v) => p(0.0068 * (2 * u - 1), h * (v - 0.5), 0.026 + 0.0022 * (2 * u - 1) ** 2),
        true,
      )
      for (const sign of [-1, 1]) {
        patch(
          body,
          'Matrix • fin',
          sign === 1 ? facet : bars,
          2,
          2,
          (u, v) => p(sign * (0.0068 + 0.016 * u), (h + 0.011 * u) * (v - 0.5), 0.028 + 0.064 * u),
          sign < 0,
        )
        patch(
          body,
          'Matrix • ledge',
          sign === 1 ? bars : f.seal,
          1,
          1,
          (u, v) =>
            p((2 * v - 1) * (0.0068 + 0.016 * u), sign * 0.5 * (h + 0.011 * u), 0.027 + 0.065 * u),
          sign === 1,
        )
      }
    }
  }
  star(body, f, -2.389, 0.381, 0.126, 0.026)
}

const JOIN = -2.028
const CORNER = 0.62
const sectionMap = [
  [0, 0],
  [0.12, 0.118],
  [0.219, 0.223],
  [0.292, 0.321],
  [0.375, 0.445],
  [0.458, 0.529],
  [0.517, 0.627],
  [0.562, 0.746],
  [0.594, 0.818],
  [0.62, 0.9],
]
const lipMap = [
  [0.62, -2.028, 0.105, 0.965],
  [0.644, -2.125, 0.105, 0.949],
  [0.678, -2.236, 0.116, 0.898],
  [0.711, -2.292, 0.136, 0.811],
  [0.742, -2.297, 0.146, 0.715],
  [0.781, -2.285, 0.151, 0.615],
  [0.837, -2.276, 0.151, 0.44],
  [1, -2.288, 0.143, 0],
  [1.163, -2.276, 0.151, -0.44],
]
function hem(t: number) {
  const p = V(spline(lipMap, t, 1), spline(lipMap, t, 2), spline(lipMap, t, 3))
  const correction = section(JOIN, 0.9, 1).sub(V(-2.028, 0.105, 0.965))
  return p.addScaledVector(correction, 1 - smooth(0.62, 0.705, t))
}
// Loft the chrome aperture into the two wheel shoulders. The last tangent
// follows the fender so the long studio highlights flow across the join.
function nose(t: number, u: number) {
  const a = grille(t)
  const q = spline(sectionMap, t)
  const b = t <= CORNER ? section(JOIN, q, 1) : hem(t)
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z
  const side = smooth(0.227, 0.444, t)
  const lip = smooth(0.535, 0.732, t)
  const length = dx * (1 - 0.6 * lip)
  const end = section(JOIN + 0.001, q, 1)
    .sub(section(JOIN, q, 1))
    .multiplyScalar(length * 1000)
  end.y = clamp(end.y, -0.08, 0.355)
  end.z = clamp(end.z, -0.06, 0.165)
  end.lerp(V(0.016, -0.061, 0.153), smooth(0.615, 0.669, t))
  end.lerp(V(-0.162, -0.04, 0.083), smooth(0.65, 0.756, t))
  end.lerp(V(-0.172, -0.01, 0), smooth(0.762, 0.99, t))
  const tang = V(
    dx * (0.987 - side * 0.538) + lip * 0.064,
    mix(dy * 1.557, dy * 0.92, side) -
      0.044 * bell(t, 0.492, 0.072) +
      0.061 * bell(t, 0.613, 0.075),
    dz * mix(1.1, 1.512, side) + 0.064 * bell(t, 0.485, 0.108),
  )
  const p = a
    .lerp(b, u * u * (3 - 2 * u))
    .addScaledVector(tang, u * (1 - u) ** 2)
    .addScaledVector(end, -(1 - u) * u * u)
  p.y += bell(t, 0.348, 0.115) * 0.031 * u * (1 - u) ** 2
  p.z -= 0.036 * bell(t, 0.564, 0.046) * Math.sin(PI * u) ** 2
  return p
}
function splitter(t: number, v: number) {
  const p = hem(t)
  const seam = section(JOIN, mix(0.9, 1, v), 1).sub(section(JOIN, 0.9, 1))
  const taper = smooth(0.668, 0.82, t)
  const depth = mix(0.009, 0.018, taper)
  const edge = V(
    -0.146 * smooth(0.729, 0.939, t) - 0.0015,
    -0.026 * taper - 0.004 * v,
    0.005 * (1 - taper),
  )
  edge.x = mix(edge.x, -2.411 + 0.066 * (p.z / 0.648) ** 2 - p.x, taper)
  const next = V(
    edge.x * smooth(0, 0.5, v),
    edge.y * smooth(0, 0.53, v) - depth * smooth(0.497, 1, v),
    edge.z * v,
  )
  return p.add(seam.lerp(next, smooth(0.62, 0.71, t)))
}

function fascias(body: T.Group, f: Finish, petrol: T.Group, red: T.Group) {
  for (const s of [-1, 1]) {
    const side = (p: T.Vector3) => p.multiply(V(1, 1, s))
    const panel = patch(body, 'Front apron', f.paint, 200, 54, (u, v) => side(nose(u, v)), s < 0)
    const position = panel.geometry.getAttribute('position'),
      normal = panel.geometry.getAttribute('normal')
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getX(i) - JOIN) < 0.000001) {
        const t = (i % 201) / 200
        const q = spline(sectionMap, t)
        const g = section(JOIN, q + 0.0001, s).sub(section(JOIN, q - 0.0001, s))
        const h = section(JOIN + 0.0001, q, s).sub(section(JOIN, q, s))
        const n = g.cross(h).normalize().multiplyScalar(s)
        normal.setXYZ(i, n.x, n.y, n.z)
      }
      if (Math.abs(position.getZ(i)) < 0.00001) {
        const n = new T.Vector3().fromBufferAttribute(normal, i)
        n.z = 0
        n.normalize()
        normal.setXYZ(i, n.x, n.y, 0)
      }
    }
    patch(
      body,
      'Nose • backing',
      f.paint,
      102,
      2,
      (t, u) => {
        const p = section(JOIN, mix(0, 0.9, t), s)
        p.x += 0.012 * (u - 0.5)
        p.y -= 0.0031 * (1 - smooth(0.415, 0.59, t))
        p.z -= 0.0031 * s * smooth(0.415, 0.595, t)
        return p
      },
      s < 0,
    )
    patch(
      body,
      'Splitter • carbon',
      f.carbon,
      98,
      14,
      (u, v) => side(splitter(mix(0.62, 1, u), v)),
      s < 0,
    )
    patch(
      body,
      'Bellypan',
      f.seal,
      87,
      4,
      (u, v) => {
        const p = splitter(mix(0.62, 1, u), 1)
        return side(p.lerp(V(JOIN, 0.094, p.z), v))
      },
      s < 0,
    )
    patch(
      body,
      'Separator • pinstripe',
      f.accent,
      65,
      3,
      (u, v) => {
        const p = splitter(0.62 + u * 0.147, 0.059 + 0.195 * v * (1 - smooth(0.55, 1, u)))
        p.x -= 0.0011 * u
        p.z += 0.0016 * (1 - u)
        return side(p)
      },
      s < 0,
    )
    for (const [owner, extension, upturn] of [
      [petrol, 0.077, 0.048],
      [red, 0.026, 0.013],
    ] as const) {
      const edge = (u: number, v: number) => {
        const t = 0.62 + 0.38 * u
        const p = splitter(t, 0.966)
        const g = 1 - smooth(0.621, 0.71, t)
        p.x -= v * extension * (1 - g)
        p.z += v * extension * 0.801 * (1 - smooth(0.68, 0.812, t))
        p.y += upturn * g * v * v - 0.008 - 0.005 * v * u
        return side(p)
      }
      patch(owner, 'AMG aero • blade', f.carbon, 86, 5, edge, s < 0)
      sweep(owner, 'AMG aero • contour', f.accent, 0.0046, (u) => edge(u, 1), 85)
      patch(
        owner,
        'AMG aero • return',
        f.dark,
        86,
        2,
        (u, v) => edge(u, 1 - v).add(V(0, -0.006, 0)),
        s < 0,
      )
    }
    for (let j = 0; j < 2; j++) {
      const blade = (u: number, v: number) => {
        const p = nose(0.534 + 0.034 * j - 0.004 * u, 0.315 + 0.649 * u)
        const d = 0.063 * Math.sin(u * PI) ** 0.55 * v
        return side(p.add(V(-d * (1 - u), d * 0.31, d)))
      }
      patch(petrol, 'Twin dive plane', f.carbon, 41, 8, blade, s > 0)
      sweep(petrol, 'Twin dive plane • edge', f.accent, 0.0028, (t) => blade(t, 1))
    }
  }
  const base = nose(0, 0.138)
  const tangent = nose(0, 0.14).sub(base)
  const tilt = PI / 2 - Math.atan2(tangent.y, tangent.x)
  star(body, f, base.x - 0.0015, base.y + 0.004, 0.032, tilt)
}

// Project each piece of the headlamp onto the compound shoulder from a
// diagonal datum. This keeps the thin light guides flush with the outer lens.
function project(d: number, y: number) {
  const k = (d + 1.675) / 0.563
  let t = mix(0.35, 0.45, k) + (0.568 + 0.058 * k - y) * 0.386
  let u = mix(0.164, 0.936, k)
  for (let i = 0; i < 6; i++) {
    const p = nose(t, u)
    const a = d - p.x - p.z,
      b = y - p.y
    if (Math.abs(a) + Math.abs(b) < 0.000002) break
    const g = nose(t + 0.0001, u)
      .sub(p)
      .multiplyScalar(10000)
    const h = nose(t, u + 0.0001)
      .sub(p)
      .multiplyScalar(10000)
    const det = (g.x + g.z) * h.y - (h.x + h.z) * g.y
    t = clamp(t + (a * h.y - (h.x + h.z) * b) / det, 0.29, 0.515)
    u = clamp(u + ((g.x + g.z) * b - a * g.y) / det, 0.01, 0.999)
  }
  return nose(t, u)
}
const shape = [
  [0, -1.68, 0.557, -1.677, 0.551],
  [0.028, -1.67, 0.56, -1.633, 0.507],
  [0.076, -1.643, 0.562, -1.591, 0.496],
  [0.26, -1.529, 0.579, -1.488, 0.497],
  [0.46, -1.41, 0.598, -1.397, 0.508],
  [0.526, -1.372, 0.604, -1.365, 0.524],
  [0.658, -1.295, 0.614, -1.304, 0.567],
  [0.794, -1.216, 0.623, -1.245, 0.588],
  [0.933, -1.135, 0.633, -1.151, 0.606],
  [0.985, -1.111, 0.635, -1.127, 0.612],
  [1, -1.107, 0.631, -1.107, 0.627],
]
function lampSurface(s: number) {
  const cache = new Map<number, T.Vector3>()
  return (u: number, v: number, e = 0) => {
    const d = mix(spline(shape, u, 3), spline(shape, u, 1), v)
    const y = mix(spline(shape, u, 4), spline(shape, u, 2), v)
    const key = 65537 * Math.round(65536 * u) + Math.round(65536 * v)
    let p = cache.get(key)
    if (!p) {
      p = project(d, y)
      cache.set(key, p)
    }
    const point = p.clone().add(V(-e, e * 0.27, e))
    point.z *= s
    return point
  }
}

function projector(
  body: T.Group,
  f: Finish,
  s: number,
  strip: T.MeshStandardMaterial,
  main: T.MeshStandardMaterial,
  guide: T.MeshStandardMaterial,
  glow: T.SpriteMaterial,
) {
  const surface = lampSurface(s)
  const horizontal = (v: number, d: number) => (u: number) => surface(u, v, d)
  const dark = mat(0x06080e, 0.79, 0.2)
  const inner = mat(0x171921, 0.82, 0.255)
  const lens = new T.MeshPhysicalMaterial({
    color: 0x768193,
    transparent: true,
    opacity: 0.128,
    roughness: 0.108,
    metalness: 0.28,
    side: T.DoubleSide,
    depthWrite: false,
  })
  patch(body, 'Headlight • rubber seal', f.seal, 74, 9, (u, v) => surface(u, v, 0.0015), s < 0)
  patch(
    body,
    'Headlight • bezel',
    f.chrome,
    74,
    8,
    (u, v) => surface(0.008 + 0.979 * u, 0.031 + 0.94 * v, 0.0021),
    s < 0,
  )
  patch(
    body,
    'Headlight • inlay',
    dark,
    74,
    10,
    (u, v) => surface(0.012 + 0.972 * u, 0.05 + 0.902 * v, 0.0028),
    s < 0,
  )
  // Pearl light guide around the top of the lamp.
  patch(
    body,
    'Headlight • running light',
    strip,
    72,
    5,
    (u, v) => surface(0.019 + 0.965 * u, mix(0.75 + 0.054 * u, 0.913, v), 0.00365),
    s < 0,
  )
  patch(
    body,
    'Headlight • lower guide',
    strip,
    62,
    3,
    (u, v) => surface(0.013 + 0.718 * u, mix(0.09, 0.146, v), 0.00365),
    s < 0,
  )
  patch(
    body,
    'Headlight • prismatic corner',
    strip,
    23,
    5,
    (u, v) => surface(mix(0.017, 0.092 + 0.012 * v, u), 0.092 + 0.727 * v, 0.00375),
    s < 0,
  )
  patch(
    body,
    'Dynamic Light System',
    inner,
    45,
    3,
    (u, v) => surface(0.123 + 0.535 * u, 0.212 + 0.48 * v, 0.0032),
    s < 0,
  )
  // Blue projector and two polished reflector blades.
  patch(
    body,
    'Headlight • optic',
    main,
    34,
    6,
    (u, v) =>
      surface(0.252 + 0.208 * u, 0.683 - 0.228 * Math.sin(u * PI) ** 0.43 * (1 - v), 0.0047),
    s < 0,
  )
  patch(
    body,
    'Headlight • optic lower',
    f.chrome,
    31,
    5,
    (u, v) =>
      surface(0.244 + 0.232 * u, 0.714 - 0.209 * Math.sin(u * PI) ** 0.5 * (1 - v), 0.00415),
    s < 0,
  )
  patch(
    body,
    'Headlight • light pipe',
    guide,
    53,
    4,
    (u, v) => surface(0.237 + 0.209 * u, 0.279 + 0.064 * (u - 0.44) ** 2 + 0.075 * v, 0.0048),
    s < 0,
  )
  patch(
    body,
    'Headlight • upper pipe',
    guide,
    50,
    4,
    (u, v) =>
      surface(
        0.469 + 0.434 * u,
        0.356 + 0.098 * v + 0.183 * smooth(0.028, 0.323, u) - 0.146 * smooth(0.55, 1, u),
        0.0046,
      ),
    s < 0,
  )
  for (const [a, b] of [
    [0.124, 0.276],
    [0.526, 0.417],
  ]) {
    sweep(
      body,
      'Headlight • blade',
      f.chrome,
      0.00213,
      (w) => surface(mix(a, b, w), 0.152 + w * 0.508, 0.0053),
      24,
    )
  }
  for (const v of [0, 1]) sweep(body, 'Headlight • rim', f.dark, 0.00135, horizontal(v, 0.0016), 77)
  for (let j = 0; j < 8; j++) {
    const u = 0.549 + j * 0.036
    sweep(
      body,
      'Headlight • facet',
      f.chrome,
      0.00063,
      (t) => surface(u + 0.023 * t, 0.213 + 0.195 * t, 0.00395),
      9,
    )
  }
  patch(
    body,
    'Ultraclear lens',
    lens,
    72,
    9,
    (u, v) =>
      surface(
        0.007 + 0.982 * u,
        0.031 + 0.946 * v,
        0.006 + 0.0041 * Math.sin(PI * u) * Math.sin(PI * v),
      ),
    s < 0,
  )
  const halo = new T.Sprite(glow)
  halo.name = 'Headlight glow'
  halo.position.copy(surface(0.365, 0.595, 0.03))
  halo.scale.setScalar(0.396)
  body.add(halo)
  return halo
}

export function createFront(body: T.Group, f: Finish) {
  const trim = (name: string) => {
    const g = new T.Group()
    g.name = name
    g.userData.dynamic = true
    body.add(g)
    return g
  }
  const race = trim('AMG track pack')
  const tour = trim('AMG grand touring')
  const led = mat(0xf7fbff, 0.21, 0.172)
  const outer = mat(0x888e96, 0.51, 0.232)
  const strip = mat(0xe5edff, 0.26, 0.132)
  const main = mat(0x426eab, 0.634, 0.159)
  const guide = mat(0xd31c0d, 0.57, 0.166)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  })
  radiator(body, f, led, outer)
  fascias(body, f, race, tour)
  const halos = [-1, 1].map((s) => projector(body, f, s, strip, main, guide, glow))
  let mode: Style = 'plain'
  let state: [boolean, boolean, boolean] = [false, false, false]
  function setStyle(style: Style) {
    mode = style
    race.visible = mode === 'petrol'
    tour.visible = mode === 'red'
    lights(state[0], false, state[1], state[2])
  }
  function lights(low: boolean, _brake = false, high = false, park = false) {
    state = [low, high, park]
    const on = low || high
    const beam = mode === 'petrol' ? 0xd1ffff : mode === 'red' ? 0xffefcd : 0xddeaff
    const signal = mode === 'petrol' ? 0x00f6cc : mode === 'red' ? 0xffbb58 : 0xed1908
    strip.emissive.setHex(beam)
    main.emissive.setHex(beam)
    guide.color.setHex(signal)
    guide.emissive.setHex(signal)
    guide.emissiveIntensity = on ? 1.35 : park ? 1.68 : 0.302
    strip.emissiveIntensity = on ? 3.74 : park ? 2.077 : 0.316
    main.emissiveIntensity = high ? 9.5 : low ? 6.1 : 0.047
    led.emissive.setHex(mode === 'petrol' ? signal : beam)
    led.emissiveIntensity = on ? 3.36 : park ? 2.69 : 1.842
    outer.emissive.copy(led.emissive)
    outer.emissiveIntensity = high ? 3.8 : low ? 1.92 : park ? 1.56 : 0.72
    glow.color.setHex(beam)
    glow.opacity = high ? 0.954 : low ? 0.683 : park ? 0.161 : 0
    for (const sprite of halos) sprite.visible = on || park
  }
  setStyle('plain')
  return { setStyle, lights }
}
