import { skin } from './body'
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

// The leading edge sweeps over the projector before joining the fender.
const BONNET = [
  [-0.18, -2.155, 0.681],
  [0, -2.175, 0.679],
  [0.165, -2.161, 0.68],
  [0.205, -2.146, 0.683],
  [0.341, -2.123, 0.677],
  [0.415, -2.11, 0.675],
  [0.476, -2.097, 0.697],
  [0.595, -2.065, 0.723],
  [0.676, -2.03, 0.738],
  [0.72, -1.997, 0.748],
]
export function brow(z: number) {
  return V(spline(BONNET, Math.abs(z)), spline(BONNET, Math.abs(z), 2), z)
}
const EDGE = [
  [0.123, 0.856],
  [0.143, 0.864],
  [0.21, 0.855],
  [0.256, 0.853],
  [0.34, 0.854],
  [0.425, 0.852],
  [0.484, 0.849],
  [0.517, 0.84],
  [0.526, 0.838],
  [0.554, 0.842],
  [0.669, 0.832],
  [0.719, 0.814],
  [0.751, 0.779],
  [0.765, 0.72],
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
  [0.123, -2.207],
  [0.13, -2.229],
  [0.146, -2.235],
  [0.154, -2.226],
  [0.165, -2.208],
  [0.177, -2.212],
  [0.187, -2.21],
  [0.231, -2.197],
  [0.32, -2.186],
  [0.374, -2.196],
  [0.413, -2.207],
  [0.439, -2.204],
  [0.445, -2.201],
]
const PLAN = [
  [-0.23, 0.977, -0.27],
  [0, 1, 0],
  [0.23, 0.977, 0.27],
  [0.4, 0.9, 0.469],
  [0.58, 0.832, 0.676],
  [0.716, 0.746, 0.832],
  [0.774, 0.713, 0.9],
  [0.822, 0.608, 0.949],
  [0.861, 0.49, 0.976],
  [0.9, 0.363, 0.991],
  [0.989, 0.041, 0.999],
  [1, 0, 1],
]
function shell(s: number, t: number, y: number) {
  const cut =
    smooth(0.16, 0.184, y) * smooth(0.433, 0.34, y) * smooth(0.39, 0.5, t) * smooth(0.86, 0.714, t)
  const x = -1.86 + (spline(NOSE, y) + 1.86) * spline(PLAN, t) + 0.021 * cut
  return V(x, y, s * width(y) * spline(PLAN, t, 2))
}
function meshTexture(core: boolean) {
  const mesh = mat(0xffffff, 0.32, 0.41)
  mesh.name = core ? 'Radiator' : 'Hawkeye grille'
  mesh.map = tex(256, 128, (c) => {
    c.fillStyle = core ? '#212731' : '#040508'
    c.fillRect(0, 0, 256, 128)
    if (core)
      for (let y = 2; y < 128; y += 9) {
        c.fillStyle = '#30343a'
        c.fillRect(0, y, 256, 2)
        c.fillStyle = '#202732'
        c.fillRect(0, y + 2, 256, 3)
      }
    c.lineWidth = 2.4
    for (let y = -1; y <= 8; y++)
      for (let x = -1; x <= 8; x++) {
        const a = x * 32 + (y % 2 ? 16 : 0),
          b = y * 16
        c.strokeStyle = '#4c555f'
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
  mesh.map.repeat.set(core ? 3.45 : 1.6, core ? 2.8 : 1.62)
  return mesh
}

type Opening = { bottom: number; top: number; left: number; right: number; radius: number }

const CORE = { bottom: 0.196, top: 0.383, left: 0, right: 0.455, radius: 0.019 }
const BRAKE = { bottom: 0.192, top: 0.425, left: 0.498, right: 0.779, radius: 0.039 }
const DUCTS = [BRAKE, CORE]
function limit(o: Opening, y: number, k: number) {
  const t = clamp((y - o.bottom) / (o.top - o.bottom))
  const r = o.radius,
    d = Math.max(0, r - Math.min(y - o.bottom, o.top - y))
  const round = r - Math.sqrt(Math.max(0, r * r - d * d))
  if (o === CORE) return k ? o.right - round - 0.031 * t : 0
  return k ? o.right - round - 0.018 * (1 - t) - 0.005 * t : o.left + round + 0.026 * (1 - t)
}
function lowerCover(body: T.Group, f: Finish, s: number) {
  const cuts = [...NOSE.map(([y]) => y), ...DUCTS.flatMap((o) => [o.bottom, o.top])].sort(
    (a, b) => a - b,
  )
  for (let i = 1; i < cuts.length; i++) {
    const lo = cuts[i - 1],
      hi = cuts[i]
    const slots = DUCTS.filter((o) => o.bottom <= lo && o.top >= hi).sort((a, b) => a.left - b.left)
    for (let j = 0; j <= slots.length; j++) {
      const span = (y: number, k: number) =>
        k
          ? j === slots.length
            ? 1
            : limit(slots[j], y, 0)
          : j === 0
            ? 0
            : limit(slots[j - 1], y, 1)
      const mid = (lo + hi) * 0.5
      if (span(mid, 1) <= span(mid, 0)) continue
      const n = Math.ceil((span(mid, 1) - span(mid, 0)) * 88)
      const ny = Math.max(3, Math.ceil((hi - lo) * 142))
      patch(
        body,
        'Bumper skin',
        hi <= 0.165 ? f.dark : f.paint,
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

  sweep(body, 'Splitter seam', f.seal, 0.0025, (t) => shell(s, t, 0.165), 80)
  sweep(body, 'Bumper part line', f.seal, 0.0016, (t) => shell(s, t, 0.445), 80)
  const skirt = (u: number, v: number) => {
    const x = mix(-1.86, -1.637, u)
    const y = mix(0.122, 0.165 + 0.004 * u, v)
    const bulk = 0.002 + 0.005 * smooth(0.02, 0.25, u)
    return V(x, y, s * (skin(x, y) + bulk))
  }
  patch(body, 'Side splitter', f.dark, 32, 32, skirt, s < 0)
  patch(body, 'Splitter base', f.seal, 32, 3, (u, v) => skirt(u, 0).add(V(0, 0, -0.09 * v * s)))
  patch(body, 'Splitter cap', f.dark, 26, 3, (u, v) => skirt(u, 1).add(V(0, 0, -0.011 * s * v)))
  patch(body, 'Splitter end', f.dark, 26, 3, (u, v) => skirt(1, u).add(V(0, 0, -0.036 * s * v)))
  sweep(body, 'Splitter edge', f.seal, 0.0027, (t) => skirt(t, 1), 28)
  sweep(body, 'Wing return', f.dark, 0.002, (t) => shell(s, 1, mix(0.171, 0.445, t)), 40)
}
function lowerVents(body: T.Group, f: Finish, s: number, mesh: T.Material, core: T.Material) {
  for (const o of DUCTS) {
    const point = (u: number, v: number, d = 0) => {
      const y = mix(o.bottom, o.top, v)
      const p = shell(s, mix(limit(o, y, 0), limit(o, y, 1), u), y)
      if (o === CORE) return p.lerp(V(-2.083, mix(0.194, 0.387, v), s * 0.436 * u), d)
      p.x += d * 0.061
      p.z += d * (1 - 2 * u) * 0.007 * s
      p.y += d * (1 - 2 * v) * 0.004
      return p
    }
    const edge = f.paint

    const material = edge
    for (const k of [0, 1]) {
      const row = (u: number, d: number) => point(u, k, d),
        col = (v: number, d: number) => point(k, v, d)
      const draw = [row]
      if (k || o.left > 0) draw.push(col)
      for (const arc of draw) {
        patch(body, 'Intake wall', material, 36, 4, (u, v) => arc(u, 0.32 * v))
        patch(body, 'Intake throat', f.seal, 36, 4, (u, v) => arc(u, 0.32 + 0.68 * v))
        sweep(body, 'Duct roll', material, 0.0038, (t) => arc(t, 0), 40)
      }
    }
    patch(body, 'Duct mesh', o === CORE ? core : mesh, 33, 18, (u, v) => point(u, v, 1), s < 0)
    if (o === BRAKE) {
      // Removable colour-coded fog lamp blank and a separate brake duct below it.
      const panel = (u: number, v: number) => {
        const a = 0.329 - 0.035 * u + 0.02 * Math.sin(PI * u)
        const p = point(u, mix(a, 1, v), 0.098)
        p.x -= 0.011 * Math.sin(PI * u) * Math.sin(PI * v)
        return p
      }
      patch(body, 'Fog lamp cover', f.paint, 42, 41, panel, s < 0)
      for (const k of [0, 1]) {
        sweep(body, 'Lamp joint', f.seal, 0.0024, (t) => panel(t, k))
        sweep(body, 'Lamp joint', f.seal, 0.0024, (t) => panel(k, t))
        patch(body, 'Cover edge', f.dark, 44, 4, (u, v) => panel(u, k).add(V(0.022 * v, 0, 0)))
      }
      sweep(body, 'Brake vane', f.paint, 0.006, (t) => point(t, 0.154, 0.094))
      const decal = stiMark(false)
      patch(body, 'Fog lamp STI lettering', decal, 30, 8, (u, v) =>
        panel(0.5 + s * (u - 0.5) * 0.628, 0.351 + v * 0.256).add(V(-0.0018, 0, 0.001 * s)),
      )
    }
    if (o === CORE) {
      for (let j = 0; j < 15; j++) {
        const p = point(0.5, (j + 0.5) / 15, 0.96)
        add(
          body,
          'Heat exchanger fin',
          new T.BoxGeometry(0.003, 0.003, 0.427),
          f.dark,
          p.x,
          p.y,
          p.z,
        )
      }
    }
  }
}

// Three upper apertures share one continuous bowed fascia. The centre curves
// down into the bumper, while the smaller outer openings sit under the hood.
function upper(s: number, u: number, v: number) {
  const base = shell(s, u, 0.445)
  const lip =
    u < 0.72 ? brow(u * s) : brow(0.72 * s).lerp(V(-1.86, 0.765, 0.72 * s), (u - 0.72) / 0.28)
  const lift = smooth(0.491, 0.899, u) * smooth(1, 0.927, u)
  const w = v + 0.245 * lift * Math.sin(PI * v)
  const p = base.clone().lerp(lip, w)
  p.x -= 0.009 * Math.sin(PI * w) * smooth(1, 0.725, u)
  if (u > 0.72) {
    const r = (width(mix(0.445, 0.765, w)) - 0.72) / (width(0.445) - 0.72)
    p.z += s * (r - (1 - w)) * (Math.abs(base.z) - 0.72) * smooth(0.72, 0.81, u)
  }
  return p
}
const LIGHT_BASE = 0.267,
  LIGHT_TOP = 0.974
const arc = (v: number) => clamp((v - LIGHT_BASE) / (LIGHT_TOP - LIGHT_BASE))
const lightStart = (v: number) => {
  const t = arc(v)
  return 0.381 + 0.035 * t + 0.097 * (1 - t) ** 19 + 0.017 * t ** 10
}
const lightEnd = (v: number) => {
  const t = arc(v)
  return 0.905 - 0.207 * (1 - t) ** 2 - 0.054 * (1 - t) ** 11 - 0.092 * t ** 7 - 0.084 * t ** 23
}
const SHIELD = {
  bottom: 0.069,
  top: 0.971,
  left: (_v: number) => 0,
  right: (v: number) => 0.105 + 0.086 * v - 0.035 * (1 - v) ** 5 - 0.016 * v ** 18,
}
const WING = {
  bottom: 0.456,
  top: 0.971,
  left: (v: number) => 0.198 + 0.015 * v + 0.021 * (1 - v) ** 12 + 0.007 * v ** 12,
  right: (v: number) => 0.342 + 0.056 * v - 0.062 * (1 - v) ** 11 - 0.007 * v ** 17,
}
const OPTIC = {
  bottom: LIGHT_BASE,
  top: LIGHT_TOP,
  left: (v: number) => lightStart(mix(LIGHT_BASE, LIGHT_TOP, v)),
  right: (v: number) => lightEnd(mix(LIGHT_BASE, LIGHT_TOP, v)),
}
function grille(body: T.Group, f: Finish, s: number, mesh: T.MeshStandardMaterial) {
  const zones = [SHIELD, WING, OPTIC]
  const cuts = [0, ...zones.flatMap((o) => [o.bottom, o.top]), 1].sort((a, b) => a - b)
  for (let k = 1; k < cuts.length; k++) {
    const low = cuts[k - 1],
      high = cuts[k]
    if (low === high) continue
    const openings = zones.filter((o) => o.bottom <= low && o.top >= high)
    for (let j = 0; j <= openings.length; j++) {
      const section = (i: number, v: number, end: boolean) => {
        const a = openings[i]
        if (!a) return end ? 0 : 1
        return (end ? a.right : a.left)((v - a.bottom) / (a.top - a.bottom))
      }
      const mid = (low + high) * 0.5
      const span = section(j, mid, false) - section(j - 1, mid, true)
      if (span < 0.00001) continue
      patch(
        body,
        'Upper valance',
        f.paint,
        Math.ceil(span * 122) + 5,
        Math.ceil((high - low) * 87) + 3,
        (u, t) => {
          const v = mix(low, high, t)
          return upper(s, mix(section(j - 1, v, true), section(j, v, false), u), v)
        },
        s < 0,
      )
    }
  }
  for (const o of [SHIELD, WING]) {
    const slot = (u: number, v: number, d: number) => {
      const p = upper(s, mix(o.left(v), o.right(v), u), mix(o.bottom, o.top, v))
      p.x += d * (o === WING ? 0.043 : 0.055)
      p.y += (0.5 - v) * 0.013 * d
      p.z += s * (o === WING ? 0.5 - u : -u) * 0.008 * d
      return p
    }
    for (const j of [0, 1]) {
      const edges = [(u: number, d: number) => slot(u, j, d)]
      if (j || o === WING) edges.push((v, d) => slot(j, v, d))
      for (const edge of edges) {
        patch(body, 'Intake return', f.dark, 38, 5, edge)
        sweep(body, 'Grille bead', f.seal, 0.0047, (t) => edge(t, 0.046), 49)
        sweep(body, 'Painted grille rim', f.paint, 0.0029, (t) => edge(t, 0), 49)
      }
    }
    const grid = mesh.clone()
    grid.map = (mesh as T.MeshStandardMaterial).map!.clone()
    grid.map!.needsUpdate = true
    grid.map!.repeat.set(o === WING ? 1.42 : 1.16, o === WING ? 1.32 : 2.21)
    patch(body, 'Expanded grille', grid, 38, 34, (u, v) => slot(u, v, 1), s < 0)
    for (const u of [0.261, 0.73]) {
      const a = slot(u, 0.71, 0.95)
      add(body, 'Mesh stay', new T.BoxGeometry(0.003, 0.102, 0.005), f.seal, a.x, a.y - 0.02, a.z)
    }
    if (o === WING && s === 1) {
      const location = slot(0.51, 0.535, 0.27)
      const plate = add(
        body,
        'Cherry red STI badge',
        new T.PlaneGeometry(0.106, 0.038).rotateY(-PI / 2),
        stiMark(true),
        location.x,
        location.y,
        location.z,
      )
      plate.rotation.y = 0.185
    }
  }
  const bridge = (u: number, v: number) =>
    upper(s, u * 0.419, 0.985)
      .lerp(V(-2.006, 0.671, s * u * 0.414), v)
      .add(V(0, -0.016 - 0.009 * Math.sin(v * PI), 0))
  patch(body, 'Cooling panel', f.dark, 56, 18, bridge, s < 0)
  sweep(body, 'Bonnet seal', f.seal, 0.0054, (u) => bridge(u, 0.11))
  for (const u of [0.11, 0.44, 0.88]) {
    const p = bridge(u, 0.605)
    oval(body, 'Fastener', f.seal, p, 0.009, 0.004, 0.009, 16)
    oval(body, 'Clip', f.chrome, p.add(V(0, 0.004, 0)), 0.004, 0.0018, 0.004, 12)
  }
}
function stiMark(red: boolean) {
  const mark = mat(0xffffff, 0.21, 0.33)
  mark.name = red ? 'STI • grille badge' : 'STI • fog covers'
  mark.map = tex(512, 176, (c) => {
    c.fillStyle = red ? '#ff1546' : '#f4f6ff'
    c.lineWidth = 9
    c.lineJoin = 'round'
    c.strokeStyle = red ? '#0c0f18' : '#0b102262'
    const chars = new Path2D(
      'M480 6H420L404 30H75C4 30 5 111 64 111H156C168 111 168 122 155 122H15V157H167C229 157 228 76 165 76H71C59 76 61 65 74 65H237V157H295V65H353L287 157H367L434 65H451Z',
    )
    c.stroke(chars)
    c.fill(chars)
    c.fillStyle = red ? '#560222' : '#253048'
    c.fill(
      new Path2D(
        'M15 137H161C195 137 194 94 161 94H73C35 94 40 46 73 46H420L431 30H438L423 51H72C44 51 44 89 73 89H161C206 89 205 142 161 142H15ZM262 50H267V157H262ZM321 157L395 49H400L328 157Z',
      ),
    )
  })
  mark.alphaTest = 0.35
  mark.emissiveMap = mark.map
  mark.emissive.setHex(0xffffff)
  mark.emissiveIntensity = 0.34
  return mark
}
function emblem(body: T.Group, f: Finish) {
  const mark = mat(0xffffff, 0.41, 0.15)
  mark.name = 'Subaru • six stars'
  mark.map = tex(640, 328, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 328)
    sky.addColorStop(0, '#67b2ff')
    sky.addColorStop(0.31, '#094ed6')
    sky.addColorStop(0.63, '#001650')
    sky.addColorStop(1, '#095aff')
    c.fillStyle = sky
    c.fillRect(0, 0, 640, 328)
    const chrome = c.createLinearGradient(0, 70, 0, 280)
    chrome.addColorStop(0, '#ffffff')
    chrome.addColorStop(0.51, '#d9eeff')
    chrome.addColorStop(1, '#a2bde2')
    c.fillStyle = chrome
    for (const [x, y, r] of [
      [207, 122, 149],
      [418, 83, 57],
      [518, 144, 69],
      [371, 179, 57],
      [475, 226, 60],
      [216, 232, 72],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(r / 100, r / 100)
      c.fill(new Path2D('M-102 0Q-10 -1 0 -65Q10 -1 102 0Q10 3 0 65Q-7 3 -102 0'))
      c.restore()
    }
  })
  mark.emissive.setHex(0xffffff)
  mark.emissiveMap = mark.map
  mark.emissiveIntensity = 0.27
  const y = 0.583
  const point = (u: number, v: number) =>
    V(-2.213 - 0.006 * (1 - u * u - v * v), y + 0.04 * v, 0.079 * u)
  add(body, 'Subaru mount', new T.BoxGeometry(0.048, 0.052, 0.091), f.dark, -2.179, y)
  oval(body, 'Star rim', f.chrome, V(-2.2, y, 0), 0.017, 0.045, 0.084)
  sweep(
    body,
    'Chrome surround',
    f.chrome,
    0.0042,
    (u) => point(Math.cos(2 * PI * u), Math.sin(2 * PI * u)),
    72,
  )
  const m = patch(
    body,
    'Subaru',
    mark,
    84,
    18,
    (u, v) => point(v * Math.cos(2 * PI * u), v * Math.sin(2 * PI * u)),
    true,
  )
  const pos = m.geometry.getAttribute('position'),
    uv = m.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + pos.getZ(i) / 0.158, 0.5 + (pos.getY(i) - y) / 0.08)
}

function fluted(name: string) {
  const m = mat(0xffffff, 0.29, 0.22)
  m.name = name
  m.map = tex(256, 128, (c) => {
    const g = c.createRadialGradient(128, 65, 2, 128, 65, 150)
    g.addColorStop(0, '#f5fdff')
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
    color: 0x9aabc3,
    metalness: 0.31,
    roughness: 0.105,
    clearcoat: 0.69,
    clearcoatRoughness: 0.09,
    transparent: true,
    opacity: 0.181,
    side: T.DoubleSide,
    depthWrite: false,
  })
  cover.forceSinglePass = true
  cover.name = 'Headlamp cover'
  const high = mat(0xe2eaf6, 0.64, 0.218)
  high.name = 'High beam reflector'
  high.emissive.setHex(0x252b36)
  const bulb = mat(0xe2edff, 0.47, 0.139)
  bulb.emissive.setHex(0xe0eeff)
  bulb.name = 'Projector bulb'
  const lens = mat(0x475775, 0.58, 0.135)
  lens.name = 'Projector lens'
  lens.emissive.setHex(0xb4d5ff)
  const halo = new T.SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    color: 0xdaebff,
  })
  const signal = fluted('Hawkeye • turn signal')
  signal.color.setHex(0xff9838)
  signal.emissive.setHex(0xff8b30)
  const reflector = fluted('Position reflector')
  reflector.color.setHex(0xadb7c7)
  const prism = fluted('Main beam diffuser')
  prism.transparent = true
  prism.opacity = 0.255
  prism.depthWrite = false
  prism.emissive.setHex(0xfffad7)
  const full = mat(0xeaf4ff, 0.4, 0.23)
  full.emissive.setHex(0xfff5e0)
  full.name = 'High beam lamp'
  const highGlow = halo.clone()
  highGlow.color.setHex(0xfff7d1)
  const position = mat(0xece8d8, 0.28, 0.17)
  position.emissive.setHex(0xffebc8)
  position.name = 'Sidelight'
  return { cover, high, bulb, lens, halo, signal, reflector, prism, full, highGlow, position }
}

function headlamp(body: T.Group, f: Finish, s: number, m: ReturnType<typeof optics>) {
  const split = (v: number) => 0.648 + 0.066 * arc(v) - 0.039 * (1 - arc(v)) ** 2
  const sheet = (a: number, v: number, d: number) => {
    const p = upper(s, a, v)
    const side = smooth(0.68, 0.895, a)
    p.x += d * (1 - 0.81 * side)
    p.z -= s * d * side
    return p
  }
  // Separate the wraparound side lights from the twin beam headlamp.
  function unit(turn: boolean) {
    const surface = (u: number, v: number, d = 0) => {
      const t = mix(LIGHT_BASE, LIGHT_TOP, v)
      const a = turn ? mix(split(t), lightEnd(t), u) : mix(lightStart(t), split(t), u)
      return sheet(a, t, d - 0.004 * Math.sin(PI * v))
    }
    const depth = turn ? 0.038 : 0.117
    patch(body, 'Light cavity', m.high, 42, 21, (u, v) => surface(u, v, depth), s < 0)
    for (const k of [0, 1]) {
      const h = (t: number, d: number) => surface(t, k, d)
      const w = (t: number, d: number) => surface(k, t, d)
      for (const edge of [h, w]) {
        patch(body, 'Headlight shroud', m.high, 40, 3, (u, v) => edge(u, v * depth))
        const cut = edge === w && k === (turn ? 0 : 1)
        sweep(
          body,
          'Headlamp seal',
          cut ? m.high : f.seal,
          cut ? 0.002 : 0.004,
          (t) => edge(t, 0),
          40,
        )
        sweep(body, 'Chrome finisher', m.high, 0.002, (t) => edge(t, 0.009), 40)
      }
    }
    patch(body, turn ? 'Corner lens' : 'Main lens', m.cover, 44, 32, (u, v) => surface(u, v), s < 0)
    if (turn) {
      patch(body, 'Corner reflector', m.reflector, 24, 20, (u, v) => surface(u, v, 0.009), s < 0)
      const blink = (u: number, v: number) => surface(0.335 + u * 0.57, 0.222 + 0.585 * v, 0.0034)
      patch(body, 'Amber turn lens', m.signal, 31, 22, blink, s < 0)
      for (const t of [0.116, 0.248, 0.391, 0.528, 0.657, 0.796, 0.918])
        sweep(body, 'Indicator prism', m.high, 0.0013, (u) => blink(u, t), 32)
      oval(body, 'Marker lamp', m.position, surface(0.16, 0.482, 0.005), 0.006, 0.013, 0.009, 18)
      return
    }
    patch(
      body,
      'Beam optics',
      m.prism,
      30,
      19,
      (u, v) => surface(0.041 + 0.368 * u, 0.135 + 0.744 * v, 0.012),
      s < 0,
    )
    patch(
      body,
      'Lamp reflector',
      m.high,
      26,
      18,
      (u, v) => surface(0.897 + 0.092 * u, 0.093 + 0.822 * v, 0.037),
      s < 0,
    )
    // Fine mould lines and horizontal flutes on the lower half of the lens.
    for (const t of [0.12, 0.156, 0.191, 0.22, 0.86])
      sweep(body, 'Cover rib', m.high, 0.00065, (u) => surface(u, t, 0.006), 37)
    for (const u of [0.432, 0.957])
      sweep(body, 'Light separator', f.chrome, 0.0018, (t) => surface(u, t, 0.032), 23)
  }
  unit(true)
  unit(false)
  // Round outboard dipped projector and inboard high beam with a prismatic lens.
  for (const projector of [true, false]) {
    const g = new T.Group()
    g.name = projector ? 'Ellipsoid projector' : 'Halogen reflector'
    const a = projector ? 0.588 : 0.463
    g.position.copy(sheet(a, projector ? 0.565 : 0.619, 0.038))
    g.rotation.set(0, s * (projector ? 0.339 : 0.193), -0.351, 'YXZ')
    body.add(g)
    const section = (t: number, r: number, x: number) => {
      const p = (n: number) => Math.sign(n) * Math.abs(n) ** (projector ? 1 : 0.563)
      return V(
        x,
        r * 0.058 * p(Math.cos(t * 2 * PI)),
        r * (projector ? 0.059 : 0.056) * p(Math.sin(t * 2 * PI)),
      )
    }
    patch(g, 'Reflector bowl', m.high, 52, 13, (u, v) =>
      section(u, 0.11 + 0.89 * v, 0.043 * (1 - v * v)),
    )
    sweep(g, 'Lamp surround', f.seal, 0.005, (t) => section(t, 1.05, 0.001), 56)
    sweep(g, 'Reflector bezel', f.chrome, 0.003, (t) => section(t, 1, 0), 56)
    if (projector) {
      add(
        g,
        'Projector barrel',
        new T.CylinderGeometry(0.042, 0.043, 0.035, 38).rotateZ(PI / 2),
        f.dark,
        0.015,
      )
      add(
        g,
        'Lens retainer',
        new T.TorusGeometry(0.04, 0.003, 8, 44).rotateY(PI / 2),
        f.chrome,
        -0.004,
      )
      oval(g, 'Convex lens', m.lens, V(-0.005, 0, 0), 0.015, 0.034, 0.034, 32)
      oval(g, 'Low beam', m.bulb, V(-0.018, 0, 0), 0.003, 0.013, 0.013, 26)
    } else {
      for (let i = 0; i < 24; i++) {
        sweep(
          g,
          'Reflector rib',
          m.high,
          0.001,
          (t) => section(i / 24, 0.27 + 0.72 * t, 0.043 * (1 - (0.245 + 0.755 * t) ** 2) - 0.002),
          8,
        )
      }
      oval(g, 'Reflector cap', m.high, V(0.015, 0, 0), 0.014, 0.017, 0.017, 24)
      oval(g, 'Full beam', m.full, V(0.002, 0, 0), 0.006, 0.012, 0.012, 18)
    }
    const glow = new T.Sprite(projector ? m.halo : m.highGlow)
    glow.position.set(-0.051, 0, 0)
    glow.scale.setScalar(projector ? 0.412 : 0.502)
    g.add(glow)
  }
}
function frontRegistration(body: T.Group, f: Finish) {
  const bracket = add(
    body,
    'Number plate bracket',
    new T.BoxGeometry(0.026, 0.1, 0.408),
    f.dark,
    -2.213,
    0.406,
  )
  const m = mat(0xffffff, 0.11, 0.34)
  m.name = 'WRX STI • front plate'
  m.map = tex(1024, 256, (c) => {
    c.fillStyle = '#0b0e18'
    c.fillRect(0, 0, 1024, 256)
    c.lineWidth = 6
    c.strokeStyle = '#737e93'
    c.strokeRect(6, 6, 1012, 244)
    c.fillStyle = '#eff6ff'
    c.font = 'italic 900 166px Arial,sans-serif'
    c.fillText('WRX', 92, 186, 443)
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xffffff)
  m.emissiveIntensity = 0.244
  add(bracket, 'WRX registration', new T.PlaneGeometry(0.404, 0.098).rotateY(-PI / 2), m, -0.014)
  add(
    bracket,
    'STI plate',
    new T.PlaneGeometry(0.149, 0.055).rotateY(-PI / 2),
    stiMark(true),
    -0.015,
    0,
    0.099,
  )
  for (const s of [-1, 1]) {
    const z = s * 0.186
    add(
      bracket,
      'Plate screw',
      new T.CylinderGeometry(0.004, 0.004, 0.004, 14).rotateZ(PI / 2),
      f.chrome,
      -0.016,
      0.028,
      z,
    )
    add(bracket, 'Bracket support', new T.BoxGeometry(0.059, 0.04, 0.04), f.seal, 0.029, 0.021, z)
  }
}
export function createBumper(body: T.Group, f: Finish) {
  const mesh = meshTexture(false),
    core = meshTexture(true),
    m = optics()
  for (const s of [-1, 1]) {
    lowerCover(body, f, s)
    lowerVents(body, f, s, mesh, core)
    grille(body, f, s, mesh)
    headlamp(body, f, s, m)
  }
  frontRegistration(body, f)
  emblem(body, f)
  return (low: boolean, high = false, fog = false) => {
    m.bulb.emissiveIntensity = low ? 3.15 : 0.019
    m.lens.emissiveIntensity = low ? 1.59 : 0
    m.halo.opacity = low ? 0.723 : 0
    m.full.emissiveIntensity = high ? 3.81 : 0
    m.prism.emissiveIntensity = high ? 1.93 : 0
    m.highGlow.opacity = high ? 0.883 : 0
    m.signal.emissiveIntensity = fog ? 0.34 : 0.025
    m.position.emissiveIntensity = low || high || fog ? 2.81 : 0
    m.reflector.emissive.setHex(low || high || fog ? 0xffdda9 : 0x20232a)
  }
}
