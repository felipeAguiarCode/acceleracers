import * as T from 'three'
import {
  V,
  PI,
  add,
  clamp,
  mat,
  mix,
  oval,
  patch,
  smooth,
  spline,
  sweep,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

const BONNET = [
  [-0.32, -2.143, 0.765],
  [0, -2.154, 0.765],
  [0.32, -2.143, 0.765],
  [0.414, -2.134, 0.764],
  [0.49, -2.115, 0.774],
  [0.62, -2.075, 0.783],
  [0.72, -2.038, 0.786],
]
export function brow(z: number) {
  return V(spline(BONNET, Math.abs(z)), spline(BONNET, Math.abs(z), 2), z)
}

const EDGE = [
  [0.123, 0.863],
  [0.148, 0.867],
  [0.25, 0.86],
  [0.39, 0.866],
  [0.535, 0.85],
  [0.576, 0.85],
  [0.585, 0.837],
  [0.732, 0.826],
  [0.78, 0.804],
  [0.808, 0.76],
  [0.814, 0.72],
]
function width(y: number) {
  let i = 1
  while (i < EDGE.length - 1 && y > EDGE[i][0]) i++
  const [a, w] = EDGE[i - 1],
    [b, v] = EDGE[i]
  return mix(w, v, clamp((y - a) / (b - a)))
}

// Cross sections of the front fascia. Arc coordinate runs from the centre to the wheel.
const NOSE = [
  [0.123, -2.242],
  [0.135, -2.253],
  [0.15, -2.255],
  [0.158, -2.246],
  [0.165, -2.218],
  [0.188, -2.21],
  [0.235, -2.216],
  [0.249, -2.218],
  [0.255, -2.228],
  [0.285, -2.239],
  [0.35, -2.256],
  [0.405, -2.26],
  [0.468, -2.258],
  [0.506, -2.251],
  [0.526, -2.241],
  [0.544, -2.222],
  [0.564, -2.184],
  [0.585, -2.166],
]
const PLAN = [
  [-0.24, 0.986, -0.283],
  [0, 1, 0],
  [0.24, 0.986, 0.283],
  [0.405, 0.961, 0.477],
  [0.58, 0.926, 0.68],
  [0.714, 0.859, 0.838],
  [0.779, 0.794, 0.91],
  [0.81, 0.712, 0.943],
  [0.844, 0.574, 0.975],
  [0.894, 0.382, 0.992],
  [0.99, 0.036, 0.999],
  [1, 0, 1],
]
function shell(s: number, t: number, y: number) {
  const peak = smooth(0.34, 0.39, y) * smooth(0.406, 0.391, y) * smooth(0.408, 0.5, t)
  const x = -1.86 + (spline(NOSE, y) + 1.86) * spline(PLAN, t)
  return V(
    x - 0.005 * peak * (1 - smooth(0.82, 1, t)),
    y,
    s * (width(y) * spline(PLAN, t, 2) + 0.004 * peak * smooth(0.72, 0.88, t) * smooth(1, 0.95, t)),
  )
}
function meshTexture(core: boolean) {
  const mesh = mat(0xffffff, 0.32, 0.41)
  mesh.name = core ? 'Intercooler' : 'Expanded grille'
  mesh.map = tex(256, 128, (c) => {
    c.fillStyle = core ? '#212731' : '#040508'
    c.fillRect(0, 0, 256, 128)
    if (core)
      for (let y = 2; y < 128; y += 9) {
        c.fillStyle = '#747f8c'
        c.fillRect(0, y, 256, 2)
        c.fillStyle = '#202732'
        c.fillRect(0, y + 2, 256, 3)
      }
    c.lineWidth = 2.4
    for (let y = -1; y <= 8; y++)
      for (let x = -1; x <= 8; x++) {
        const a = x * 32 + (y % 2 ? 16 : 0),
          b = y * 16
        c.strokeStyle = '#323943'
        c.beginPath()
        c.moveTo(a - 16, b)
        c.lineTo(a, b - 16)
        c.lineTo(a + 16, b)
        c.stroke()
        c.strokeStyle = core ? '#15181d' : '#12171d'
        c.beginPath()
        c.moveTo(a - 16, b)
        c.lineTo(a, b + 16)
        c.lineTo(a + 16, b)
        c.stroke()
      }
  })
  mesh.map.wrapS = mesh.map.wrapT = T.RepeatWrapping
  mesh.map.repeat.set(core ? 2.9 : 2.6, core ? 2.3 : 1.6)
  return mesh
}

type Opening = { bottom: number; top: number; left: number; right: number; radius: number }
const INTERCOOLER = { bottom: 0.273, top: 0.469, left: 0, right: 0.382, radius: 0.022 }
const BRAKE = { bottom: 0.277, top: 0.383, left: 0.446, right: 0.749, radius: 0.015 }
const PARK = { bottom: 0.425, top: 0.509, left: 0.538, right: 0.749, radius: 0.012 }
const FLOOR = { bottom: 0.178, top: 0.236, left: 0.414, right: 0.748, radius: 0.011 }
const FLANK = { bottom: 0.268, top: 0.487, left: 0.86, right: 0.982, radius: 0.013 }
const DUCTS = [FLOOR, INTERCOOLER, BRAKE, PARK, FLANK]
function limit(o: Opening, y: number, k: number) {
  const v = clamp((y - o.bottom) / (o.top - o.bottom))
  const r = o.radius,
    d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const round = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (o === FLANK) return k ? o.right - round - 0.028 * (1 - v) : o.left + round + 0.062 * v ** 1.62
  if (o === INTERCOOLER) return k ? o.right - round - 0.012 * v : 0
  return k ? o.right - round : o.left + round - (o === BRAKE ? 0.025 * v : 0)
}

function lowerCover(body: T.Group, f: Finish, s: number) {
  const cuts = [
    0.123,
    0.158,
    0.164,
    0.249,
    0.255,
    0.393,
    0.527,
    0.544,
    0.576,
    0.585,
    ...DUCTS.flatMap((o) => [o.bottom, o.top]),
  ].sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1],
      hi = cuts[i]
    const slots = DUCTS.filter((o) => o.bottom <= lo && o.top >= hi).sort((a, b) => a.left - b.left)
    for (let j = 0; j <= slots.length; j++) {
      const span = (y: number, k: number) =>
        k ? (j === slots.length ? 1 : limit(slots[j], y, 0)) : j === 0 ? 0 : limit(slots[j - 1], y, 1)
      const mid = (lo + hi) * 0.5
      if (span(mid, 1) <= span(mid, 0)) continue
      const n = Math.ceil((span(mid, 1) - span(mid, 0)) * 88)
      const ny = Math.max(3, Math.ceil((hi - lo) * 142))
      patch(
        body,
        'Bumper skin',
        hi <= 0.164 ? f.dark : f.paint,
        n,
        ny,
        (u, v) => {
          const y = mix(lo, hi, v)
          return shell(s, mix(span(y, 0), span(y, 1), u), y)
        },
        s < 0,
      )
    }
  }
  patch(body, 'Front diffuser', f.seal, 80, 2, (u, v) =>
    shell(s, u, 0.123).lerp(V(-1.86, 0.123, s * 0.863 * u), v),
  )
  const fastener = shell(s, 0.145, 0.143)
  oval(body, 'Splitter fastener recess', f.seal, fastener, 0.003, 0.007, 0.017, 12)
  oval(body, 'Splitter fastener', f.chrome, fastener.add(V(-0.003, 0, 0)), 0.002, 0.0036, 0.006, 12)
  patch(body, 'Fender flange', f.dark, 60, 2, (u, v) => {
    const p = shell(s, 1, mix(0.123, 0.585, u))
    p.z -= s * 0.03 * v
    return p
  })
  for (const cut of DUCTS) {
    for (const y of [cut.bottom, cut.top]) {
      patch(body, 'Duct return', f.paint, 32, 1, (u, v) => {
        const t = mix(cut.left, cut.right, u)
        const p = shell(s, t, y + (v - 0.5) * 0.0017)
        p.x += 0.0014 * smooth(1, 0.8, t)
        p.z -= s * 0.0014 * smooth(0.51, 0.82, t)
        return p
      })
    }
  }
  sweep(body, 'Splitter seam', f.seal, 0.002, (t) => shell(s, t, 0.25), 78)
  sweep(body, 'Lower wing edge', f.dark, 0.002, (t) => shell(s, 1, mix(0.123, 0.585, t)), 54)
  sweep(body, 'Bumper crease', f.paint, 0.0029, (t) => shell(s, 0.417 + 0.425 * t, 0.389), 36)
}

function lowerVents(
  body: T.Group,
  f: Finish,
  s: number,
  mesh: T.Material,
  core: T.Material,
  park: T.Material,
) {
  for (const o of DUCTS) {
    const isSide = o === FLANK
    const point = (u: number, v: number, d: number) => {
      const y = mix(o.bottom, o.top, v)
      const p = shell(s, mix(limit(o, y, 0), limit(o, y, 1), u), y)
      if (isSide) {
        p.z -= s * 0.042 * d
        p.x += 0.003 * d
      } else if (o === INTERCOOLER) {
        p.lerp(V(-2.117, mix(0.285, 0.454, v), s * 0.352 * u), d)
      } else {
        const deep = o === PARK ? 0.056 : 0.077
        p.x += deep * d
        p.y += 0.007 * (1 - v * 2) * d
        p.z += s * 0.011 * (1 - u * 2) * d
      }
      return p
    }
    const lining = (mat: T.Material, a: number, b: number) => {
      for (const k of [0, 1]) {
        patch(body, 'Intake wall', mat, 28, 2, (u, v) => point(u, k, mix(a, b, v)))
        if (o.left > 0 || k === 1)
          patch(body, 'Intake cheek', mat, 26, 2, (u, v) => point(k, u, mix(a, b, v)))
      }
    }
    const depth = isSide ? 0.38 : o === PARK ? 0.7 : 0.43
    lining(f.paint, 0, depth)
    lining(f.seal, depth, 1)
    patch(
      body,
      'Duct screen',
      o === INTERCOOLER ? core : isSide ? f.seal : mesh,
      26,
      14,
      (u, v) => point(u, v, 1),
      s < 0,
    )
    if (o === PARK) {
      const glass = (u: number, v: number) =>
        point(0.446 + 0.528 * u, 0.061 + 0.878 * v, 0.13 - 0.063 * Math.sin(v * PI))
      patch(body, 'Turn housing', f.seal, 14, 12, (u, v) => point(0.416 + 0.584 * u, v, 0.16))
      patch(body, 'Clear indicator', park, 20, 14, glass, s < 0)
      for (const edge of [0, 1]) {
        sweep(body, 'Signal rim', f.chrome, 0.0015, (t) => glass(t, edge), 18)
        sweep(body, 'Signal rim', f.chrome, 0.0015, (t) => glass(edge, t), 12)
      }
      patch(body, 'Light divider', f.paint, 12, 3, (u, v) => point(0.407, u, v))
    }
    if (o === FLOOR) {
      patch(body, 'Brake air blade', f.dark, 4, 4, (u, v) => point(0.52, u, 0.11 + 0.89 * v))
      sweep(body, 'Divider edge', f.paint, 0.002, (t) => point(0.52, t, 0.11), 12)
    }
  }
}

// The outboard upper boundary is a straight line on the edge of the bonnet.
// All the metal outside that line is part of the wing wrapped around the lens.
function upper(s: number, u: number, v: number) {
  const base = shell(s, u, 0.585)
  const lip = u <= 0.72 ? brow(s * u) : brow(0.72 * s).lerp(V(-1.86, 0.814, 0.72 * s), (u - 0.72) / 0.28)
  const p = base.clone().lerp(lip, v)
  const sculpt = smooth(0.37, 0.426, u) * smooth(0.721, 0.448, u)
  p.y += sculpt * (0.011 * (1 - v) - 0.016 * v) * smooth(1, 0.968, v) * smooth(0, 0.092, v)
  if (u > 0.72) {
    const side = (width(mix(0.585, 0.814, v)) - 0.72) / 0.117
    const correction = side - (1 - v)
    p.z += s * correction * (Math.abs(base.z) - 0.72) * smooth(0.72, 0.78, u)
  }
  p.x += 0.006 * Math.sin(PI * v) * smooth(0.69, 0.895, u) * smooth(1, 0.93, u)
  return p
}

const lightStart = (v: number) => 0.403 + 0.026 * v
const lightEnd = (v: number) => 0.869 + 0.017 * v - 0.141 * v ** 9 - 0.023 * smooth(0.17, 0.089, v)
const grilleEnd = (v: number) =>
  0.365 + 0.016 * v - 0.014 * (1 - smooth(0, 0.09, Math.min(v - 0.12, 0.85 - v)))
function grille(body: T.Group, f: Finish, s: number, mesh: T.Material) {
  function panel(
    lo: number,
    hi: number,
    left: (v: number) => number,
    right: (v: number) => number,
    w: number,
    h: number,
  ) {
    patch(
      body,
      'Upper nose',
      f.paint,
      w,
      h,
      (u, v) => {
        const t = mix(lo, hi, v)
        return upper(s, mix(left(t), right(t), u), t)
      },
      s < 0,
    )
  }
  panel(0, 0.12, () => 0, lightStart, 46, 6)
  panel(0.12, 0.85, grilleEnd, lightStart, 8, 30)
  panel(0.85, 1, () => 0, lightStart, 46, 8)
  panel(0, 0.089, lightStart, () => 1, 64, 4)
  panel(0.089, 0.968, lightEnd, () => 1, 32, 40)
  panel(0.968, 1, lightStart, () => 1, 62, 7)
  patch(body, 'Light upper lip', f.dark, 46, 2, (u, v) => {
    const p = upper(s, 0.48 + 0.52 * u, 1)
    p.y -= v * 0.018
    return p
  })
  sweep(body, 'Fender joint', f.seal, 0.0024, (t) => upper(s, 0.398 + 0.602 * t, 0), 74)
  sweep(body, 'Bonnet join', f.seal, 0.0028, (t) => brow(s * 0.72 * t), 58)
  const slot = (u: number, v: number, d: number) => {
    const t = mix(0.12, 0.85, v)
    const p = upper(s, u * grilleEnd(t), t)
    return p.lerp(V(-2.099, mix(0.598, 0.735, v), s * 0.359 * u), d)
  }
  for (const j of [0, 1]) {
    patch(body, 'Grille sill', f.paint, 32, 4, (u, v) => slot(u, j, v))
    sweep(body, 'Radiused edge', f.paint, 0.003, (t) => slot(t, j, 0), 32)
  }
  patch(body, 'Grille flange', f.paint, 30, 4, (u, v) => slot(1, u, v))
  sweep(body, 'Radiused edge', f.paint, 0.003, (t) => slot(1, t, 0), 34)
  patch(body, 'Rhombus grille', mesh, 14, 8, (u, v) => slot(u, v, 1), s < 0)
}

function emblem(body: T.Group) {
  const mark = mat(0xffffff, 0.24, 0.3)
  mark.name = 'GT-R grille badge'
  mark.map = tex(512, 448, (c) => {
    c.lineJoin = 'round'
    c.lineCap = 'butt'
    const chrome = c.createLinearGradient(0, 64, 0, 375)
    for (const [k, color] of ['#fbfcff', '#afb6c3', '#f8fdff', '#a1a9b3', '#fcfdff'].entries())
      chrome.addColorStop(k / 4, color)
    const gt = new Path2D(
      'M245 36H79Q30 36 30 94Q30 152 91 152H245V83H142V109H180V122H113Q92 122 92 94Q92 67 111 67H245ZM254 36H482V68H395V152H332V68H254Z',
    )
    const r = new Path2D(
      'M60 188H335Q446 188 446 246Q446 295 361 303L438 375L474 387V405H361L257 312H167V377L198 387V405H52V387L83 377V218L60 205Z M166 227V274H312Q353 274 353 249Q353 227 312 227Z',
    )
    c.strokeStyle = '#030408'
    c.lineWidth = 32
    c.stroke(gt)
    c.stroke(r)
    c.fillStyle = chrome
    c.fill(gt)
    c.strokeStyle = chrome
    c.lineWidth = 20
    c.stroke(r)
    c.fillStyle = '#ec0923'
    c.fill(r, 'evenodd')
  })
  mark.alphaTest = 0.35
  mark.emissiveMap = mark.map
  mark.emissive.setHex(0xffffff)
  mark.emissiveIntensity = 0.22
  add(body, 'GT-R emblem', new T.PlaneGeometry(0.093, 0.081).rotateY(-PI / 2), mark, -2.113, 0.67)
}

function fluted(name: string) {
  const m = mat(0xffffff, 0.29, 0.22)
  m.name = name
  m.map = tex(256, 128, (c) => {
    const g = c.createRadialGradient(128, 65, 2, 128, 65, 150)
    g.addColorStop(0, name === 'Crystal turn signal' ? '#ffdab0' : '#f5fdff')
    g.addColorStop(0.48, '#c8cbd2')
    g.addColorStop(1, '#697483')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 128)
    for (let x = 0; x < 256; x += 8) {
      c.fillStyle = '#3037476d'
      c.fillRect(x, 0, 2, 128)
      c.fillStyle = '#ffffffad'
      c.fillRect(x + 2, 0, 2, 128)
    }
    for (let y = 0; y < 128; y += 11) {
      c.fillStyle = '#46454b63'
      c.fillRect(0, y, 256, 2)
      c.fillStyle = '#ffffff66'
      c.fillRect(0, y + 2, 256, 1)
    }
  })
  m.emissiveMap = m.map
  return m
}

function optics() {
  const cover = new T.MeshPhysicalMaterial({
    color: 0x34485c,
    metalness: 0.31,
    roughness: 0.105,
    clearcoat: 0.69,
    clearcoatRoughness: 0.09,
    transparent: true,
    opacity: 0.215,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const high = mat(0xc6d6e1, 0.77, 0.205)
  high.name = 'High beam reflector'
  const bulb = mat(0xe2edff, 0.47, 0.139)
  bulb.emissive.setHex(0xe0eeff)
  bulb.name = 'Projector bulb'
  const lens = mat(0x687b96, 0.58, 0.135)
  lens.name = 'Xenon lens'
  lens.emissive.setHex(0xb4d5ff)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xdaebff,
  })
  const signal = fluted('Crystal turn signal')
  signal.emissive.setHex(0xffc885)
  const reflector = fluted('Corner reflector')
  return { cover, high, bulb, lens, halo, signal, reflector }
}

function headlamp(body: T.Group, f: Finish, s: number, m: ReturnType<typeof optics>) {
  const surface = (u: number, v: number, d = 0) => {
    const t = mix(0.089, 0.968, v)
    const a = mix(lightStart(t), lightEnd(t), u)
    const p = upper(s, a, t)
    const k = smooth(0.666, 0.89, a)
    p.x += d * (1 - 0.46 * k) - 0.005 * Math.sin(PI * v)
    p.z -= s * d * k * 0.51
    return p
  }
  patch(body, 'Light cavity', f.dark, 42, 32, (u, v) => surface(u, v, 0.112), s < 0)
  for (const k of [0, 1]) {
    const h = (t: number, d: number) => surface(t, k, d)
    const w = (t: number, d: number) => surface(k, t, d)
    for (const e of [h, w]) {
      patch(body, 'Headlight shroud', f.seal, 40, 4, (u, v) => e(u, 0.113 * v))
      sweep(body, 'Headlight gasket', f.seal, 0.005, (t) => e(t, 0), 46)
      sweep(body, 'Inner silver lining', m.high, 0.0023, (t) => e(t, 0.009), 46)
    }
  }
  patch(body, 'Headlamp cover', m.cover, 44, 40, (u, v) => surface(u, v), s < 0)
  for (const inner of [true, false]) {
    const assembly = new T.Group()
    assembly.name = inner ? 'HID projector' : 'Main beam'
    body.add(assembly)
    const anchor = upper(s, inner ? 0.496 : 0.645, 0.523)
    assembly.position.copy(anchor).add(V(inner ? 0.037 : 0.041, 0, -s * 0.004))
    assembly.rotation.set(0, s * (inner ? 0.204 : 0.321), -0.174, 'YXZ')
    const radius = inner ? 0.059 : 0.066
    const depth = inner ? 0.043 : 0.05
    const ring = (t: number, scale: number, x: number) => {
      const a = t * PI * 2
      const power = (n: number) => Math.sign(n) * Math.abs(n) ** (inner ? 0.81 : 0.67)
      return V(
        x,
        radius * scale * power(Math.cos(a)),
        (inner ? 0.065 : 0.078) * scale * power(Math.sin(a)),
      )
    }
    patch(assembly, 'Parabolic reflector', inner ? m.high : f.chrome, 56, 11, (u, v) =>
      ring(u, 0.11 + 0.89 * v, depth * (1 - v * v)),
    )
    sweep(assembly, 'Beam bezel', m.high, 0.004, (t) => ring(t, 1, 0), 56)
    sweep(assembly, 'Dark surround', f.dark, 0.003, (t) => ring(t, 1.08, 0.002), 56)
    if (inner) {
      add(
        assembly,
        'Projector housing',
        new T.CylinderGeometry(0.042, 0.043, 0.032, 40).rotateZ(PI / 2),
        f.dark,
        0.014,
      )
      add(
        assembly,
        'Xenon ring',
        new T.TorusGeometry(0.039, 0.0038, 8, 44).rotateY(PI / 2),
        f.chrome,
        -0.003,
      )
      oval(assembly, 'Projector lens', m.lens, V(-0.004, 0, 0), 0.016, 0.036, 0.036, 28)
      oval(assembly, 'HID core', m.bulb, V(-0.018, 0, 0), 0.0025, 0.015, 0.015, 20)
      const glow = new T.Sprite(m.halo)
      glow.position.set(-0.061, 0, 0)
      glow.scale.set(0.415, 0.415, 1)
      assembly.add(glow)
    } else {
      for (let i = 0; i < 24; i++) {
        const t = i / 24
        sweep(
          assembly,
          'Reflector facets',
          m.high,
          0.0014,
          (v) => ring(t, 0.27 + 0.7 * v, depth * (1 - (0.18 + 0.8 * v) ** 2) - 0.003),
          9,
        )
      }
      oval(assembly, 'Halogen cap', m.high, V(0.016, 0, 0), 0.016, 0.02, 0.02, 20)
      oval(assembly, 'Filament', m.bulb, V(0.004, 0, 0), 0.006, 0.011, 0.011, 16)
    }
  }
  patch(
    body,
    'Corner lamp',
    m.reflector,
    15,
    20,
    (u, v) => surface(0.814 + 0.173 * u, 0.054 + 0.88 * v, 0.026),
    s < 0,
  )
  sweep(body, 'Corner strip', f.chrome, 0.004, (v) => surface(0.812, v, 0.022), 24)
}

export function createBumper(body: T.Group, f: Finish) {
  const mesh = meshTexture(false),
    cooler = meshTexture(true),
    m = optics()
  for (const s of [-1, 1]) {
    lowerCover(body, f, s)
    lowerVents(body, f, s, mesh, cooler, m.signal)
    grille(body, f, s, mesh)
    headlamp(body, f, s, m)
  }
  emblem(body)
  return (on: boolean) => {
    m.bulb.emissiveIntensity = on ? 2.86 : 0.04
    m.lens.emissiveIntensity = on ? 1.18 : 0
    m.halo.opacity = on ? 0.59 : 0
    m.signal.emissiveIntensity = on ? 0.29 : 0.02
  }
}
