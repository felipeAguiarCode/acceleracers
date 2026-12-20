import * as T from 'three'
import { add, oval, V, mat, mix, patch, sweep, tex, PI, haloTexture, type Finish } from './geometry'
import { noseEdge, noseSkin } from './shape'

type Point = T.Vector3
type Rail = (t: number) => Point
const line =
  (a: Point, b: Point): Rail =>
  (t) =>
    a.clone().lerp(b, t)
const asRail = (p: Point | Rail): Rail => (typeof p === 'function' ? p : () => p.clone())

// Staggered hexagons. Clip each wall in the y-z plane to the aperture before
// laying the grate on the recessed, curved radiator surface.
type YZ = [number, number]
function grille(g: T.Group, face: Point[], s: number, trim: T.Material) {
  const points: number[] = [],
    faces: number[] = []
  const cut = (vertex: YZ, a: Point, b: Point) =>
    s * (b.z - a.z) * (vertex[0] - a.y) - (b.y - a.y) * (vertex[1] - s * a.z)
  function clip(poly: YZ[]) {
    for (let i = 0; i < face.length && poly.length; i++) {
      const a = face[i],
        b = face[(i + 1) % face.length]
      const clipped: YZ[] = []
      for (let j = 0; j < poly.length; j++) {
        const p = poly[j],
          q = poly[(j + 1) % poly.length]
        const x = cut(p, a, b),
          y = cut(q, a, b)
        if (x <= 0) clipped.push(p)
        if ((x < 0 && y > 0) || (y < 0 && x > 0)) {
          const t = x / (x - y)
          clipped.push([mix(p[0], q[0], t), mix(p[1], q[1], t)])
        }
      }
      poly = clipped
    }
    if (poly.length < 3) return
    const j = points.length / 3
    for (const [y, z] of poly) points.push(depth(z) - 0.003, y, s * z)
    for (let i = 2; i < poly.length; i++) faces.push(j, j + i - 1, j + i)
  }
  const dz = 0.021,
    dy = 0.0132
  const minZ = Math.floor(Math.min(...face.map((p) => p.z * s)) / (1.5 * dz)) - 1
  const maxZ = Math.ceil(Math.max(...face.map((p) => p.z * s)) / (1.5 * dz)) + 1
  for (let i = minZ; i <= maxZ; i++) {
    const z = i * 1.5 * dz
    for (let j = 5; j < 20; j++) {
      const y = (j + (i % 2) * 0.5) * Math.sqrt(3) * dy
      const corner = (k: number, r: number): YZ => [
        y + dy * r * Math.sin((k * PI) / 3),
        z + dz * r * Math.cos((k * PI) / 3),
      ]
      for (let k = 0; k < 6; k++)
        clip([corner(k, 0.996), corner(k + 1, 0.996), corner(k + 1, 0.872), corner(k, 0.872)])
    }
  }
  if (!points.length) return
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  add(g, 'Lattice • intake', geo, trim)
}

const depth = (z: number) => -2.188 + 0.317 * z * z
function jaw(
  g: T.Group,
  f: Finish,
  s: number,
  frame: T.Material,
  grilleTrim: T.Material,
  core: T.Material,
) {
  const pt = (x: number, y: number, z: number) => V(x, y, z * s)
  const ribbon = (
    name: string,
    m: T.Material,
    a: Rail | Point,
    b: Rail | Point,
    nx = 14,
    ny = 2,
    bend = 0,
  ) =>
    patch(
      g,
      name,
      m,
      nx,
      ny,
      (u, v) => {
        const p = asRail(a)(u).lerp(asRail(b)(u), v)
        p.x -= Math.sin(PI * v) * Math.sin(PI * u) * bend
        return p
      },
      s < 0,
    )
  const quad = (name: string, m: T.Material, a: Point, b: Point, c: Point, d: Point, bend = 0) =>
    ribbon(name, m, line(a, b), line(d, c), 12, bend ? 8 : 2, bend)
  const edge = (z: number) => noseEdge(s * z)
  const border = (z: number) => edge(z).add(V(0.006, -0.031, 0))
  const spans = [0, 0.35, 0.802]
  for (let i = 1; i < spans.length; i++) {
    const z = (u: number) => mix(spans[i - 1], spans[i], u)
    patch(
      g,
      'Painted bumper lip',
      f.paint,
      36,
      6,
      (u, v) =>
        edge(z(u))
          .lerp(border(z(u)), v)
          .add(V(-0.004 * Math.sin(v * PI), 0, 0)),
      s < 0,
    )
  }
  const C = border(0),
    D = border(0.35),
    A = border(0.802),
    B = pt(-2.047, 0.305, 0.891),
    E = pt(-2.105, 0.202, 0.839),
    F = pt(-2.252, 0.18, 0.557),
    G = pt(-2.248, 0.305, 0.318),
    H = pt(-2.272, 0.302, 0),
    I = pt(-2.272, 0.282, 0),
    J = pt(-2.25, 0.285, 0.314),
    K = pt(-2.226, 0.175, 0.497),
    L = pt(-2.243, 0.179, 0)
  // One shallow upper slot and the two larger side coolers share a black return.
  function throat(outline: Point[], upper?: Rail) {
    const center = outline.reduce((a, b) => a.add(b), V(0, 0, 0)).multiplyScalar(1 / outline.length)
    for (let i = 0; i < outline.length; i++) {
      const rail = i === 0 && upper ? upper : line(outline[i], outline[(i + 1) % outline.length])
      const recessed = (t: number) => {
        const p = rail(t)
        p.x = depth(p.z)
        return p
      }
      if (Math.abs(rail(0).z) + Math.abs(rail(1).z) > 0.0001)
        ribbon('Intake • reveal', frame, rail, recessed, 32, 1)
      patch(g, 'Intake • shadow', core, 24, 4, (u, v) => {
        const p = recessed(u).lerp(center, v)
        p.x = depth(p.z)
        return p
      })
    }
    grille(g, outline, s, grilleTrim)
  }
  throat([C, D, G, H], (u) => border(0.35 * u))
  throat([D, A, B, E, F, G], (u) => border(mix(0.35, 0.802, u)))
  throat([I, J, K, L])
  quad('Grille • cross member', frame, H, G, J, I)
  // Side return. Boundaries coincide with the front wing at x = -1.818.
  const outerMid = pt(-1.818, 0.338, 0.94),
    outerBase = pt(-1.818, 0.133, 0.91)
  const upperTurn = edge(0.883)
  const upperEnd = pt(-1.976, 0.397, 0.921)
  const lowerEnd = pt(-1.978, 0.249, 0.919)
  const endPoint = pt(-2.121, 0.155, 0.852)
  const outerTip = pt(-2.267, 0.133, 0.56)
  const leftSide = (u: number) => edge(mix(0.802, 0.883, u))
  const rightSide = (u: number) => edge(mix(0.883, 0.93, u))
  patch(
    g,
    'Upper bumper corner',
    f.paint,
    32,
    12,
    (u, v) => {
      const p = leftSide(u).lerp(line(A, upperEnd)(u), v)
      p.x -= Math.sin(PI * v) * (0.004 + 0.002 * u) * (1 - u)
      return p
    },
    s < 0,
  )
  ribbon('Front wing contour', f.paint, rightSide, line(upperEnd, outerMid), 40, 12, 0.006)
  quad('Side recess', f.paint, A, upperEnd, lowerEnd, B, 0.006)
  quad('Front arch face', f.paint, upperEnd, outerMid, outerBase, lowerEnd, 0.003)
  quad('Lower bumper corner', f.paint, B, lowerEnd, endPoint, E)
  ribbon('Arch return', f.paint, line(lowerEnd, endPoint), outerBase)
  const finTop = pt(-2.294, 0.308, 0.31)
  const finBottom = pt(-2.292, 0.282, 0.31)
  const finPeak = pt(-2.294, 0.15, 0.552)
  const finToe = pt(-2.29, 0.133, 0.56)
  quad('Intake blade • painted edge', f.paint, finTop, finPeak, finToe, finBottom)
  quad('Intake blade • upper face', f.paint, G, F, finPeak, finTop)
  quad('Intake blade • lower face', f.paint, J, K, finToe, finBottom)
  quad('Intake blade • tip', f.paint, G, J, finBottom, finTop)
  quad('Side grille shelf', f.paint, F, E, endPoint, outerTip)
  quad('Grille shelf • return', f.paint, F, outerTip, finToe, finPeak)
  const low0 = pt(-2.333, 0.143, 0)
  const low1 = pt(-2.295, 0.146, 0.522)
  const low2 = pt(-2.293, 0.158, 0.522)
  const front = (t: number) => pt(-2.334 + 0.041 * t * t, 0.161 - 0.003 * t * t, 0.522 * t)
  const bottom = (t: number) => pt(-2.333 + 0.038 * t * t, 0.143 + 0.003 * t * t, 0.522 * t)
  ribbon('Bumper lip • cap', f.paint, line(L, K), front, 28, 4)
  ribbon('Bumper lip • edge', f.paint, front, bottom, 28, 4)
  quad('Bumper lip • return', f.paint, low2, K, finToe, low1)
  const splitter = (t: number) => bottom(t).add(V(0.001, -0.006, 0))
  ribbon('Splitter • front rim', f.dark, bottom, splitter, 28)
  ribbon(
    'Splitter • lower panel',
    f.dark,
    splitter,
    line(low0.clone().add(V(0.001, -0.006, 0)), low1.clone().add(V(0.001, -0.006, 0))),
    28,
  )
  sweep(g, 'Bumper lip • rolled edge', f.paint, 0.0013, front, 28)
  const floor = pt(-1.818, 0.133, 0)
  for (const [a, b] of [
    [low0, low1],
    [low1, finToe],
    [finToe, outerTip],
    [outerTip, endPoint],
    [endPoint, outerBase],
  ]) {
    const drop = V(0.001, -0.006, 0)
    const l = a.clone().add(drop),
      r = b.clone().add(drop)
    if (a !== low0) quad('Splitter • edge', f.dark, a, b, r, l)
    ribbon('Splitter • floor', f.dark, line(l, r), floor)
  }
  // Recessed proximity sensor and fine trim on the point of each intake.
  for (const [c, n] of [
    [edge(0.324).add(V(0, -0.015, 0)), V(-1, 0, s * 0.21)],
    [A.clone().lerp(upperEnd, 0.254).lerp(upperTurn, 0.21), V(-0.85, 0.22, s * 0.56)],
  ]) {
    if (Math.abs(c.z) > 0.7) c.addScaledVector(n, 0.004)
    n.normalize()
    const o = add(g, 'Ultrasonic sensor', new T.CylinderGeometry(0.009, 0.009, 0.006, 22), f.paint)
    o.position.copy(c).addScaledVector(n, 0.002)
    o.quaternion.setFromUnitVectors(V(0, 1, 0), n)
    const ring = add(g, 'Ultrasonic gasket', new T.TorusGeometry(0.009, 0.00089, 5, 22), f.seal)
    ring.position.copy(c).addScaledVector(n, 0.005)
    ring.quaternion.setFromUnitVectors(V(0, 0, 1), n)
  }
  // A subtle radius catches the key light along otherwise very sharp folds.
  for (const [a, b] of [
    [finTop, finPeak],
    [finPeak, finToe],
    [A, B],
    [B, E],
    [E, F],
  ]) {
    sweep(g, 'Edge radius', f.paint, 0.002, line(a, b), 16)
  }
}
function badge(g: T.Group) {
  const logo = mat(0xffffff, 0.32, 0.262)
  logo.name = 'Lamborghini • shield'
  logo.map = tex(512, 576, (c) => {
    const shape = new Path2D('M13 75Q256 -40 499 75Q509 403 256 559Q3 403 13 75Z')
    const gold = c.createLinearGradient(0, 0, 376, 522)
    for (const [i, col] of [
      [0, '#9f6c23'],
      [0.171, '#f6d267'],
      [0.303, '#fff4b5'],
      [0.734, '#be7d20'],
      [1, '#fff2a8'],
    ] as const)
      gold.addColorStop(i, col)
    c.lineWidth = 20
    c.strokeStyle = '#101015'
    c.stroke(shape)
    c.fillStyle = '#100e10'
    c.fill(shape)
    c.strokeStyle = gold
    c.lineWidth = 14
    c.stroke(shape)
    c.font = '900 50px Arial,sans-serif'
    c.textAlign = 'center'
    c.fillStyle = gold
    const word = 'LAMBORGHINI'
    for (let i = 0; i < word.length; i++) {
      c.save()
      c.translate(256, 713)
      c.rotate(0.059 * (i - 5))
      c.fillText(word[i], 0, -596)
      c.restore()
    }
    // Raging bull, drawn from the silhouette and separate engraved sections.
    const bull = new Path2D(
      'M88 227Q117 173 185 211L247 208Q312 164 339 196L375 222Q403 199 415 165Q415 208 392 231Q424 234 435 220Q425 244 404 254L409 276L395 309L354 283L333 288L311 315L333 341L375 325L370 346L323 366L278 324L263 386L223 417L215 398L237 381L247 309L225 289L188 287L165 315L151 348L160 389L144 391L127 348L141 312L106 321L80 292L119 282L111 261L123 240Q127 223 99 229Q68 246 108 306Q133 339 112 355Q111 368 119 379Q89 374 96 353Q101 333 82 308Q55 267 88 227Z',
    )
    c.fill(bull)
    c.strokeStyle = '#281b0d'
    c.lineWidth = 8
    c.stroke(
      new Path2D(
        'M111 261Q165 192 183 242Q207 246 199 275 M202 224L249 217Q218 242 243 259 M243 301Q222 258 279 240L269 193 M313 196Q278 229 336 266L314 306 M351 231L350 270L384 288 M227 269L176 282L145 312',
      ),
    )
    c.fillStyle = '#100e0e'
    c.fill(new Path2D('M371 251L393 254L383 263Z'))
  })
  logo.alphaTest = 0.5
  const point = (u: number, v: number) =>
    noseSkin(-2.251 + v * 0.096, (u - 0.5) * 0.082).add(V(-0.002, 0.003, 0))
  patch(g, 'Hood badge', logo, 48, 39, point)
}

function optics() {
  const drl = mat(0xc6dcf7, 0.18, 0.12),
    dip = mat(0x183055, 0.66, 0.109),
    high = mat(0x27334b, 0.68, 0.13)
  drl.name = 'Double Y • daytime running lights'
  drl.emissive.set(0xf2f9ff)
  dip.name = 'LED • low beam'
  dip.emissive.set(0xdbeaff)
  high.name = 'LED • high beam'
  high.emissive.set(0xf7faff)
  const black = mat(0x07080a, 0.26, 0.348),
    graphite = mat(0x2d3035, 0.57, 0.243)
  const glass = mat(0x7589a3, 0.203, 0.116)
  glass.name = 'Polycarbonate • optical window'
  glass.transparent = true
  glass.opacity = 0.079
  glass.depthWrite = false
  return { drl, dip, high, black, graphite, glass, halo: haloTexture() }
}

function headlight(g: T.Group, car: T.Group, f: Finish, s: number, opt: ReturnType<typeof optics>) {
  // The lens uses the actual fender surface as its parameterisation so the
  // black perimeter follows the ridge and the DRLs project cleanly onto it.
  function at(u: number, v: number, d = 0) {
    const a = mix(-2.087, -1.955, u) - 0.026 * Math.sin(PI * u)
    const z = mix(0.595, 0.821, u)
    const x = mix(-2.022, -1.599, u) - 0.019 * Math.sin(PI * u)
    const q = mix(0.513, 0.867, u) + 0.004 * Math.sin(PI * u)
    return noseSkin(mix(a, x, v), s * mix(z, q, v)).add(V(-d * 0.34, d, d * s * 0.099))
  }
  const rails = [
    (u: number, d: number) => at(u, 0, d),
    (u: number, d: number) => at(u, 1, d),
    (u: number, d: number) => at(0, u, d),
    (u: number, d: number) => at(1, u, d),
  ]
  for (const rail of rails) {
    sweep(g, 'Headlamp seal', f.seal, 0.0037, (t) => rail(t, 0.005), 32)
    patch(g, 'Headlamp • wall', opt.black, 32, 1, (u, v) => rail(u, mix(-0.0006, 0.01, v)))
  }
  patch(g, 'Headlamp • backing', opt.black, 40, 12, (u, v) => at(u, v, 0.0058))
  patch(g, 'Headlamp lens', opt.glass, 36, 18, (u, v) =>
    at(u, v, 0.01 + 0.012 * Math.sin(PI * u) * Math.sin(PI * v)),
  )
  sweep(
    g,
    'Lamp • reflection band',
    opt.graphite,
    0.0029,
    (t) => at(0.95 * t + 0.025, 0.07, 0.009),
    24,
  )
  const glows: T.Sprite[] = []
  for (const i of [0, 1]) {
    const center = i ? 0.682 : 0.296
    const vCenter = i ? 0.689 : 0.696
    const rx = i ? 0.089 : 0.087
    const ry = i ? 0.151 : 0.16
    const p = (a: number, t: number, d: number) =>
      at(center + rx * t * Math.cos(a), vCenter + ry * t * Math.sin(a) - 0.093 * t * Math.cos(a), d)
    const ring = (m: T.Material, r: number, rad: number, d: number) =>
      sweep(g, 'Lens • bezel', m, rad, (t) => p(t * 2 * PI, r, d), 36)
    function disk(m: T.Material, r0: number, r1: number, depth: (r: number) => number) {
      patch(g, 'Bi-LED reflector', m, 38, 9, (u, v) => {
        const r = mix(r0, r1, v)
        return p(u * 2 * PI, r, depth(r))
      })
    }
    disk(opt.graphite, 0.76, 1.17, (r) => 0.008 + 0.009 * (1.17 - r))
    ring(f.chrome, 0.91, 0.0025, 0.014)
    ring(f.seal, 0.775, 0.0018, 0.014)
    disk(i ? opt.dip : opt.high, 0, 0.77, (r) => 0.014 + 0.006 * Math.sqrt(1 - (r / 0.77) ** 2))
    sweep(
      g,
      'Projector highlight',
      f.chrome,
      0.00098,
      (t) => p(PI * (0.26 + t * 0.28), 0.625, 0.0185),
      16,
    )
    const uv = (k: number, t: number, d: number) => {
      const joint = center - 0.052
      const u =
        k === 0
          ? mix(center - (i ? 0.094 : 0.113), joint, t)
          : mix(joint, center + (k < 0 ? -0.135 : 0.133), t)
      const v = k === 0 ? mix(0.079, 0.309, t) : mix(0.309, 0.889, t)
      return at(u, v, d)
    }
    for (const k of [0, -1, 1]) {
      sweep(g, 'Y • graphite guide', opt.graphite, 0.0132, (t) => uv(k, t, 0.007), 19)
      sweep(g, 'Y • light guide', opt.drl, 0.0104, (t) => uv(k, t, 0.012), 19)
      oval(
        g,
        'Light guide • cap',
        opt.drl,
        uv(k, k === 0 ? 0 : 1, 0.012),
        0.0101,
        0.0101,
        0.0101,
        12,
      )
      if (k === 0) oval(g, 'Y • elbow', opt.drl, uv(k, 1, 0.012), 0.0103, 0.0103, 0.0103, 12)
    }
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: opt.halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.copy(p(0, 0, 0.027))
    glow.scale.setScalar(i ? 0.44 : 0.56)
    car.add(glow)
    glows.push(glow)
  }
  // Outboard reflector is faceted under the smoked crystal.
  for (let i = 0; i < 12; i++) {
    const lo = i / 12,
      hi = (i + 1) / 12
    patch(g, 'Optical prism', opt.graphite, 3, 2, (u, v) => {
      const t = mix(lo, hi, v)
      return at(mix(0.731 + 0.127 * t, 0.958, u), mix(0.098, 0.923, t), 0.007 + 0.004 * v)
    })
  }
  const outer = (t: number) => at(0.879 + 0.048 * t, 0.099 + t * 0.739, 0.012)
  sweep(g, 'Outer light guide', opt.drl, 0.0084, outer, 16)
  for (const t of [0, 1]) oval(g, 'Guide • tip', opt.drl, outer(t), 0.008, 0.008, 0.008, 12)
  for (let i = 0; i < 6; i++) {
    const l = 0.027 + 0.022 * i
    sweep(
      g,
      'Prismatic reflector • inner face',
      opt.graphite,
      0.0012,
      (t) => at(l, 0.2 + 0.46 * t, 0.0071),
      11,
    )
  }
  sweep(g, 'Dark chrome • lens', opt.graphite, 0.0025, (t) => at(0.959, t, 0.01), 16)
  // Body-coloured headlamp washer with a fine graphite perimeter.
  const washer = [
    [-2.079, 0.655],
    [-2.046, 0.713],
    [-2.08, 0.735],
    [-2.115, 0.682],
  ]
  for (let i = 0; i < washer.length; i++) {
    const [x, z] = washer[i],
      [x1, z1] = washer[(i + 1) % washer.length]
    sweep(
      g,
      'Headlamp washer',
      opt.graphite,
      0.00087,
      (t) => noseSkin(mix(x, x1, t), s * mix(z, z1, t)).add(V(0, 0.0008, 0)),
      10,
    )
  }
  return glows
}
export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const opt = optics()
  const trim = mat(0x23272e, 0.48, 0.455)
  trim.name = 'Hexagonal honeycomb • front'
  const frame = mat(0x090c11, 0.83, 0.69)
  frame.envMapIntensity = 0.15
  const core = new T.MeshBasicMaterial({ color: 0x06070a, side: T.DoubleSide })
  core.name = 'Radiator core • shadow'
  const glows = [-1, 1].map((s) => {
    jaw(body, f, s, frame, trim, core)
    return headlight(body, car, f, s, opt)
  })
  badge(body)
  function frontLights(low: boolean, high: boolean, parking: boolean) {
    opt.drl.emissiveIntensity = parking ? 2.65 : low || high ? 1.96 : 3.247
    opt.dip.emissiveIntensity = low || high ? 4.75 : 0.063
    opt.high.emissiveIntensity = high ? 5.84 : 0.041
    for (const [h, l] of glows) {
      h.visible = high
      l.visible = low || high
      h.material.opacity = 0.836
      l.material.opacity = 0.694
    }
  }
  frontLights(false, false, false)
  return { frontLights }
}
