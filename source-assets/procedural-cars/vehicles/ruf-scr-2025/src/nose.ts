import * as T from 'three'
import {
  V,
  PI,
  smooth,
  clamp,
  mix,
  spline,
  patch,
  sweep,
  mat,
  tex,
  haloTexture,
  type Finish,
} from './geometry'
import { skin, topY, frontEdge, frontRidge } from './body'

const cut = -1.605,
  split = 0.526,
  c = Math.PI / 2
const profile = [
  [0.128, -2.049],
  [0.135, -2.058],
  [0.147, -2.055],
  [0.155, -2.059],
  [0.164, -2.061],
  [0.217, -2.067],
  [0.302, -2.077],
  [0.336, -2.081],
  [0.34, -2.079],
  [0.346, -2.088],
  [0.373, -2.093],
  [0.43, -2.098],
  [0.474, -2.097],
  [0.489, -2.091],
  [0.498, -2.081],
  [0.508, -2.054],
  [0.513, -2.046],
  [0.52, -2.037],
  [0.526, -2.032],
]
const bodyName = 'SCR bumper',
  topName = 'SCR bow'
const face = (q: number, y: number, s: number, d = 0) => {
  const outer = skin(cut, y, s)
  const x = spline(profile, y)
  const angle = q * c
  const a = (1 - Math.cos(angle)) ** 1.33
  return V(
    mix(x, cut, a) + d * Math.cos(angle),
    y,
    outer.z * Math.sin(angle) - s * d * Math.sin(angle),
  )
}
function bonnet(u: number, v: number, s: number) {
  const q = Math.asin(0.445 / skin(cut, split, 1).z) / c
  const start = face(q * u, split, s)
  const edge = frontEdge(s * u)
  return start.lerp(edge, v).add(V(0, -(0.026 - 0.001 * u * u) * v * (1 - v), 0))
}
function logo(lens = false) {
  const m = mat(lens ? 0x131517 : 0xb7bcc7, 0.69, 0.24)
  m.name = 'RUF mark'
  m.map = tex(1024, 320, (ctx) => {
    ctx.fillStyle = '#ffffff'
    ctx.scale(3, 3)
    ctx.translate(5, 4)
    if (typeof Path2D !== 'undefined')
      ctx.fill(
        new Path2D(
          'M0 90L63 0H137C171 0 155 51 114 53L121 65Q120 59 128 49L163 0H197L162 50C143 78 179 78 198 48L232 0H327L311 21H250L242 33H297L282 54H225C191 103 136 107 105 77L74 50L46 90Z M94 21L84 35H108C121 35 129 21 116 21Z',
        ),
        'evenodd',
      )
    else ctx.fillText('RUF', 4, 90, 322)
  })
  m.alphaTest = 0.45
  return m
}
// Separate, inset air intakes and marker light strips follow the bumper curvature.
function valance(body: T.Group, f: Finish, s: number, signal: T.Material, recess: T.Material) {
  const mirror = s < 0
  const panel = (q0: number, q1: number, y0: number, y1: number, m: T.Material = f.paint) => {
    patch(
      body,
      bodyName,
      m,
      Math.max(4, Math.round((q1 - q0) * 84)),
      Math.max(2, Math.round((y1 - y0) * 212)),
      (u, v) => face(mix(q0, q1, u), mix(y0, y1, v), s),
      mirror,
    )
  }
  const a = 0.347,
    b = 0.394,
    e = 0.688,
    l = 0.456,
    r = 0.846
  panel(0, 1, 0.128, 0.147, f.dark)
  panel(0, 1, 0.147, 0.162)
  panel(0, a, 0.162, 0.168)
  panel(a, b, 0.162, 0.338)
  panel(e, 1, 0.162, 0.338)
  panel(0, a, 0.314, 0.338)
  panel(0, 1, 0.338, 0.342, f.seal)
  panel(0, 1, 0.342, 0.397)
  panel(0, l, 0.397, 0.452)
  panel(r, 1, 0.397, 0.452)
  panel(0, 1, 0.452, 0.513)
  panel(0, 1, 0.513, split, f.dark)
  patch(body, 'Lower lip floor', recess, 56, 2, (u, v) =>
    face(u, 0.128, s).lerp(V(cut, 0.128, skin(cut, 0.128, s).z * u), v),
  )
  const insert = (
    left: number,
    right: number,
    low: number,
    high: number,
    corner: number,
    central: boolean,
    drl = false,
  ) => {
    const radius = corner
    function edge(i: number, t: number, k: number) {
      const width = (right - left) * 1.07,
        h = high - low
      const px = (i < 2 ? t : i - 2) * width,
        py = (i < 2 ? i : t) * h
      const cx = clamp(px, central ? 0 : radius, width - radius),
        cy = clamp(py, radius, h - radius)
      const dx = px - cx,
        dy = py - cy
      const shrink = 1 - Math.min(1, k) * (1 - radius / Math.hypot(dx, dy))
      const inset = Math.max(0, k - 1)
      const radial = drl ? 0.003 : central ? 0.009 : 0.016
      const xx = cx + dx * shrink - (central ? px / width : (2 * px) / width - 1) * radial * inset
      const yy = cy + dy * shrink - ((2 * py) / h - 1) * radial * inset
      const depth = drl ? -0.003 * k : k < 1 ? 0 : (k - 1) ** 1.65 * (central ? 0.026 : 0.05)
      return face(left + xx / 1.07, low + yy, s, depth)
    }
    for (const i of [0, 1, 2, 3]) {
      if (central && i === 2) continue
      const n = i < 2 ? 46 : 22
      patch(body, bodyName, f.paint, n, 2, (t, v) => edge(i, t, v))
      patch(body, bodyName, drl ? f.dark : f.paint, n, 6, (t, v) => edge(i, t, 1 + v))
      sweep(
        body,
        'Intake bead',
        drl ? f.seal : f.paint,
        drl ? 0.002 : 0.0012,
        (t) => edge(i, t, 1),
        n,
      )
    }
    // Use both rounded side edges so the back of the recess meets its
    // perimeter all the way around, even at oblique viewing angles.
    const fill = (u: number, v: number) => {
      const p = edge(0, u, 2).lerp(edge(1, u, 2), v)
      for (const i of [0, 1]) {
        if (i === 0 && central) continue
        const chord = edge(0, i, 2).lerp(edge(1, i, 2), v)
        p.addScaledVector(edge(i + 2, v, 2).sub(chord), (i ? u : 1 - u) ** 10)
      }
      return p
    }
    patch(
      body,
      drl ? 'Daytime running light' : 'Inset grille',
      drl ? signal : recess,
      46,
      22,
      fill,
      mirror,
    )
    if (drl) {
      for (const y of [0.407, 0.442])
        sweep(
          body,
          'Light guide',
          f.chrome,
          0.0012,
          (t) => face(mix(left + 0.006, right - 0.006, t), y, s, -0.007),
          35,
        )
    }
  }
  insert(0, a, 0.168, 0.314, 0.026, true)
  insert(b, e, 0.162, 0.338, 0.05, false)
  insert(l, r, 0.397, 0.452, 0.009, false, true)
  for (let i = 0; i < 9; i++) {
    const y = 0.184 + 0.01445 * i
    patch(
      body,
      'Radiator louvre',
      f.dark,
      31,
      4,
      (u, v) => face(u * (a - 0.004), y + 0.006 * v, s, 0.018 - 0.004 * Math.sin(PI * v)),
      mirror,
    )
    sweep(body, 'Louvre glint', f.dark, 0.0018, (t) => face(t * (a - 0.004), y + 0.005, s, 0.015), 25)
  }
  for (let i = 0; i < 12; i++) {
    const y = 0.192 + 0.0108 * i
    patch(
      body,
      'Oil cooler',
      f.dark,
      22,
      1,
      (u, v) => face(mix(b + 0.027, e - 0.027, u), y + 0.002 * v, s, 0.046),
      mirror,
    )
  }
}
const point = (s: number, z: number, h: number, d: number) =>
  V(-1.865 + 0.367 * h - 0.933 * d + 0.079 * z, 0.673 + h * 0.933 + d * 0.367, s * (0.639 + z))
const circle = (s: number, a: number, r: number, d: number) =>
  point(s, Math.cos(a) * r, Math.sin(a) * r * 1.065, d)
function wing(body: T.Group, f: Finish, s: number) {
  const q = Math.asin(0.445 / skin(cut, split, 1).z) / c

  // Unroll the boundary around the circular headlight aperture and fair
  // the intermediate rings to blend the shoulder into the side panels.
  const n = 184,
    rings = 30
  const edge = (i: number) => {
    if (i < 48) return face(mix(q, 1, i / 48), split, s)
    if (i < 112) return skin(cut, mix(split, 0.813, 1 - (1 - (i - 48) / 64) ** 1.8), s)
    if (i < 151) return frontRidge(s, (151 - i) / 39)
    return bonnet(1, (n - i) / 33, s)
  }
  const surface = Array.from({ length: n }, (_, i) => {
    const end = edge(i)
    const a =
      i < 48
        ? mix(-2.48, -0.674, i / 48)
        : i < 112
          ? mix(-0.674, 1.56, (i - 48) / 64)
          : i < 151
            ? mix(1.56, 3, (i - 112) / 39)
            : mix(3, 2 * PI - 2.48, (i - 151) / 33)
    const p = circle(s, a, 0.129, 0)
    const mid = circle(s, a, 0.173, -0.076)
    if (i >= 48 && i <= 151) {
      mid.x = mix(p.x, end.x, 0.46)
      mid.y = mix(p.y, end.y, 0.59) + 0.011
      mid.z = mix(p.z, end.z, 0.695) + Math.cos(a) * s * 0.018
    }
    if (i < 48) {
      mid.y = mix(split, p.y, 0.32)
      mid.z = mix(p.z, end.z, 0.72)
      mid.x = mix(end.x, p.x, 0.32) - 0.023
    }
    if (i >= 151) {
      mid.x = mix(end.x, p.x, 0.3)
      mid.z = mix(end.z, p.z, 0.39)
      mid.y = mix(end.y, p.y, 0.53)
    }
    return Array.from({ length: rings + 1 }, (_, j) => {
      const v = j / rings
      return p
        .clone()
        .multiplyScalar((1 - v) ** 2)
        .addScaledVector(mid, 2 * (1 - v) * v)
        .addScaledVector(end, v * v)
    })
  })
  const wingMesh = patch(
    body,
    topName,
    f.paint,
    n,
    rings,
    (u, v) => {
      const i = Math.round(u * n) % n,
        j = Math.round(v * rings)
      const w = 1 + 64 * v * (1 - v)
      const p = V(0, 0, 0)
      let total = 0
      for (let k = -Math.floor(w); k <= Math.floor(w); k++) {
        const weight = 1 + Math.cos((PI * k) / w)
        p.addScaledVector(surface[(n + i + k) % n][j], weight)
        total += weight
      }
      return p.divideScalar(total)
    },
    s > 0,
  )
  // Match surface normals at the longitudinal join without changing the
  // panel outline. The shoulder and side have separate parameterizations.
  const normal = wingMesh.geometry.attributes.normal
  const p0 = V(0, 0, 0)
  for (let i = 48; i <= 151; i++) {
    const end = edge(i)
    const tangent = edge(Math.max(i - 0.05, 48))
      .sub(edge(Math.min(151, i + 0.05)))
      .normalize()
    const next =
      i < 112
        ? skin(
            cut + 0.003,
            end.y + ((topY(cut + 0.003) - 0.813) * (end.y - split)) / (0.813 - split),
            s,
          )
        : end
            .clone()
            .add(
              V(
                0.003,
                0.003 * mix(0.19, 0.313, 1 - Math.cos((PI * 0.5 * (i - 112)) / 39)),
                s * 0.003 * mix(0.016, 0.134, (i - 112) / 39),
              ),
            )
    const target = tangent.cross(next.sub(end)).normalize()
    for (let j = rings - 9; j <= rings; j++) {
      const index = i + j * (n + 1)
      p0.fromBufferAttribute(normal, index)
      if (p0.dot(target) < 0) target.negate()
      p0.lerp(target, smooth(rings - 9, rings, j)).normalize()
      normal.setXYZ(index, p0.x, p0.y, p0.z)
    }
  }
  patch(body, topName, f.paint, 44, 20, (u, v) => bonnet(u, v, s), s < 0)
  sweep(body, 'Luggage lid shutline', f.seal, 0.0024, (t) => bonnet(1, t, s), 34)
}
function projector(
  body: T.Group,
  car: T.Group,
  f: Finish,
  s: number,
  head: T.Material,
  drl: T.Material,
  mark: T.Material,
  sprites: T.Sprite[],
  halo: T.Texture,
) {
  const metal = mat(0x999fa7, 0.69, 0.25),
    silver = mat(0xd7d8d8, 0.61, 0.23)
  const ring = (r: number, depth: number, w: number, m: T.Material) => {
    sweep(body, 'Projector surround', m, w, (t) => circle(s, t * PI * 2, r, depth), 68)
  }
  const bowl = (r: number, R: number, d: number, D: number, k: number, m: T.Material) => {
    patch(
      body,
      'Headlight',
      m,
      74,
      k === 0 ? 2 : 10,
      (u, v) => circle(s, u * 2 * PI, mix(r, R, v), mix(d, D, v) + k * v * (1 - v)),
      s > 0,
    )
  }
  ring(0.129, 0.001, 0.0048, f.seal)
  ring(0.124, 0.001, 0.0045, f.dark)
  ring(0.121, 0.002, 0.0023, f.chrome)
  bowl(0.111, 0.122, 0.002, 0, 0, drl)
  bowl(0.104, 0.111, -0.005, 0.002, 0, silver)
  bowl(0.045, 0.104, -0.019, -0.005, -0.023, metal)
  bowl(0, 0.056, -0.028, -0.014, 0, f.dark)
  ring(0.053, -0.009, 0.0051, f.dark)
  bowl(0.049, 0.055, -0.008, -0.019, 0, f.dark)
  bowl(0.04, 0.05, 0.002, -0.008, 0.012, f.chrome)
  bowl(0, 0.042, 0.022, 0.001, 0.027, head)
  ring(0.043, 0.001, 0.0022, f.dark)
  ring(0.039, 0.006, 0.0016, metal)
  // Ribbed horizontal mask behind the optical unit.
  for (const i of [-1, 1]) {
    patch(body, 'Projector mask', f.dark, 17, 9, (u, v) =>
      point(s, i * (0.048 + u * 0.047), 0.024 * (2 * v - 1), -0.005),
    )
    for (let j = -2; j <= 2; j++) {
      sweep(
        body,
        'Projector fins',
        silver,
        0.0014,
        (t) => point(s, i * (0.047 + 0.049 * t), j * 0.008, -0.002),
        10,
      )
    }
  }
  for (const j of [-1, 1]) {
    patch(body, 'Upper and lower light guides', drl, 27, 7, (u, v) => {
      const y = j * (0.077 + v * 0.028)
      const w = Math.sqrt(0.104 ** 2 - (y / 1.065) ** 2)
      return point(s, (2 * u - 1) * w, y, -0.002)
    })
  }
  patch(body, 'RUF lamp signature', mark, 6, 3, (u, v) =>
    point(s, s * (u - 0.5) * 0.034, -0.097 + 0.015 * v, 0.0001),
  )
  const glass = mat(0xa9bcd7, 0.28, 0.106)
  glass.transparent = true
  glass.opacity = 0.127
  glass.depthWrite = false
  bowl(0, 0.12, 0.033, 0.003, 0.04, glass)
  const sp = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xe7f5ff,
      opacity: 0.5,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  sp.position.copy(point(s, 0, 0, 0.082))
  sp.scale.setScalar(0.567)
  sp.visible = false
  car.add(sp)
  sprites.push(sp)
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const drl = mat(0xdbdee2, 0.25, 0.29),
    head = mat(0x1b3046, 0.78, 0.148),
    signal = mat(0xbec1c4, 0.22, 0.24)
  signal.name = 'SCR • bumper lights'
  head.name = 'SCR • projectors'
  drl.name = 'SCR • running lights'
  signal.map = tex(1024, 96, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 96)
    for (const [x, col] of [
      [0, '#4e5256'],
      [0.31, '#fbfefa'],
      [0.6, '#dcdcdc'],
      [0.81, '#9fabb2'],
      [1, '#e6e9ee'],
    ] as const)
      g.addColorStop(x, col)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1024, 96)
    for (let x = 0; x < 1024; x += 7) {
      ctx.fillStyle = '#ffffff7a'
      ctx.fillRect(x, 0, 2, 96)
      ctx.fillStyle = '#11182033'
      ctx.fillRect(x + 3, 0, 1, 96)
    }
  })
  const recess = mat(0x020205, 0.02, 0.86)
  recess.envMapIntensity = 0.05
  head.emissive.set(0xe1efff)
  drl.emissive.set(0xdfeeff)
  signal.emissive.set(0xfff5d3)
  const mark = logo(true),
    halo = haloTexture(),
    sprites: T.Sprite[] = []
  for (const s of [-1, 1]) {
    valance(body, f, s, signal, recess)
    wing(body, f, s)
    projector(body, car, f, s, head, drl, mark, sprites, halo)
  }
  for (const [m, w, h, y] of [
    [mark, 0.161, 0.096, 0.0014],
    [logo(), 0.155, 0.089, 0.0026],
  ] as const) {
    patch(body, 'Bonnet emblem', m, 16, 4, (u, v) =>
      bonnet(Math.abs(u - 0.5) * w, 0.249 + h * (v - 0.5), u < 0.5 ? -1 : 1).add(V(0, y, 0)),
    )
  }
  function frontLights(low: boolean, high: boolean, day: boolean) {
    head.emissiveIntensity = high ? 11 : low ? 5 : 0.04
    drl.emissiveIntensity = low || high || day ? 1.75 : 0.07
    signal.emissiveIntensity = day ? 1.58 : 0.048
    for (const sp of sprites) {
      sp.visible = low || high
      sp.material.opacity = high ? 0.84 : 0.52
    }
  }
  frontLights(false, false, false)
  return { frontLights }
}
