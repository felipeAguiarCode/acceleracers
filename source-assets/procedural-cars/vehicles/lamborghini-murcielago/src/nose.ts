import * as T from 'three'
import { add, oval, V, mat, mix, patch, sweep, tex, PI, haloTexture, type Finish } from './geometry'
import { noseEdge, noseSkin, hoodWidth } from './shape'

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
  const dz = 0.0143,
    dy = 0.0083
  const minZ = Math.floor(Math.min(...face.map((p) => p.z * s)) / (1.5 * dz)) - 1
  const maxZ = Math.ceil(Math.max(...face.map((p) => p.z * s)) / (1.5 * dz)) + 1
  for (let i = minZ; i <= maxZ; i++) {
    const z = i * 1.5 * dz
    for (let j = 5; j < 31; j++) {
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

const depth = (z: number) => -2.218 + 0.266 * z * z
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

  const rib =
    (a: number, b: number): Rail =>
    (t) =>
      edge(mix(a, b, t))
  // A broad, uninterrupted centre valance distinguishes the LP 640. The
  // two deep corner ducts flare outwards below the parting line.
  const shoulder0 = pt(-2.394, 0.361, 0),
    shoulder1 = pt(-2.359, 0.362, 0.447),
    shoulder2 = pt(-2.283, 0.383, 0.793)
  const brow = (u: number) => line(shoulder0, shoulder1)(u).add(V(-0.007 * Math.sin(PI * u), 0, 0))
  const outerBrow = (u: number) =>
    line(shoulder1, shoulder2)(u).add(V(-0.008 * Math.sin(PI * u), -0.001 * Math.sin(PI * u), 0))
  ribbon('Nose • prow', f.paint, rib(0, 0.447), brow, 52, 8, 0.004)
  ribbon('Nose • brow', f.paint, rib(0.447, 0.793), outerBrow, 46, 9, 0.003)
  const a = pt(-2.346, 0.339, 0.427)
  const b = pt(-2.263, 0.375, 0.787)
  const c = pt(-2.114, 0.181, 0.905)
  const d = pt(-2.182, 0.159, 0.805)
  const e = pt(-2.269, 0.153, 0.419)
  const j = pt(-2.287, 0.173, 0.336)
  const mid = pt(-2.381, 0.342, 0)
  const keel = pt(-2.329, 0.176, 0)
  const pinch = pt(-2.296, 0.162, 0)
  const low = (u: number) => line(mid, a)(u).add(V(-0.008 * Math.sin(PI * u), 0, 0))
  const fold = (u: number) => line(keel, j)(u).add(V(-0.015 * Math.sin(PI * u), 0, 0))
  ribbon('Nose • bevel', f.paint, brow, low, 42, 6, 0.004)
  ribbon('Nose • chin', f.paint, low, fold, 44, 12, 0.008)
  ribbon('Nose • valance', f.paint, fold, line(pinch, e), 44, 8)
  ribbon('Duct • arch', f.paint, outerBrow, line(a, b), 38, 7, 0.002)
  // Pronounced body-colour chin with an upturn at the central relief.
  const lip = [
    pt(-2.382, 0.162, 0),
    pt(-2.341, 0.159, 0.331),
    pt(-2.329, 0.13, 0.417),
    pt(-2.192, 0.131, 0.806),
    c,
  ]
  const underside = [
    pt(-2.382, 0.145, 0),
    pt(-2.341, 0.14, 0.331),
    pt(-2.327, 0.111, 0.417),
    pt(-2.183, 0.112, 0.806),
    pt(-2.107, 0.148, 0.907),
  ]
  const front = [pinch, line(pinch, e)(0.825), e, d, c]
  const floor = pt(-1.89, 0.122, 0)
  for (let i = 0; i < 4; i++) {
    const r = line(lip[i], lip[i + 1])
    ribbon('Splitter • lip', f.paint, line(front[i], front[i + 1]), r, 26, 4)
    ribbon('Splitter • face', f.paint, r, line(underside[i], underside[i + 1]), 28, 5, 0.003)
    ribbon('Splitter • lower tray', frame, line(underside[i], underside[i + 1]), floor)
    sweep(g, 'Splitter • radius', f.paint, 0.0028, r, 25)
  }

  // Continuous outer cheek, tangential to the front arch at -1.89.
  const radius = pt(-2.153, 0.424, 0.925)
  const chamfer = pt(-2.141, 0.368, 0.936)
  const archMid = pt(-1.89, 0.341, 0.982)
  const archBase = pt(-1.89, 0.122, 0.947)
  const heel = pt(-2.048, 0.13, 0.931)
  ribbon('Wing • frontal facet', f.paint, rib(0.793, 0.89), line(shoulder2, radius), 36, 8, 0.004)
  ribbon('Wing • side facet', f.paint, rib(0.89, 0.969), line(radius, archMid), 56, 19, 0.003)
  quad('Wing • vertical bevel', f.paint, shoulder2, radius, chamfer, b, 0.007)
  quad('Wing • lower edge', f.paint, b, chamfer, heel, c, 0.009)
  ribbon('Wing • outer edge', f.paint, line(radius, chamfer), archMid)
  quad('Wing • curve', f.paint, chamfer, archMid, archBase, heel, 0.004)
  ribbon('Wing • turn-under', f.paint, line(c, underside[4]), heel)
  ribbon('Wing • lower tray', f.dark, line(underside[4], heel), floor)
  ribbon('Wing • lower tray', f.dark, line(heel, archBase), floor)
  sweep(g, 'Bumper seam', f.seal, 0.0016, line(radius, archMid), 38)
  sweep(g, 'Intake profile', f.paint, 0.0035, line(b, c), 30)
  sweep(g, 'Intake profile', f.paint, 0.0033, line(a, j), 30)
  const boundary = [a, b, c, d, e, j]
  const center = pt(-2.1, 0.25, 0.617)
  for (let i = 0; i < boundary.length; i++) {
    const rail = line(boundary[i], boundary[(i + 1) % boundary.length])
    const inner = (t: number) => {
      const p = rail(t)
      p.x = depth(p.z)
      return p
    }
    const halfway = (t: number) => rail(t).lerp(inner(t), i === 4 || i === 5 ? 0.32 : 0.12)
    ribbon('Intake • leading radius', f.paint, rail, halfway, 30, 4)
    ribbon('Intake • throat', frame, halfway, inner, 30, 4)
    patch(g, 'Intake • backing', core, 32, 8, (u, v) => {
      const p = inner(u).lerp(center, v)
      p.x = depth(p.z)
      return p
    })
  }
  grille(g, boundary, s, grilleTrim)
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
    noseSkin(-2.177 + v * 0.115, (u - 0.5) * 0.078).add(V(-0.002, 0.003, 0))
  patch(g, 'Hood badge', logo, 48, 39, point)
}

function optics() {
  const drl = mat(0xc6dcf7, 0.18, 0.12),
    dip = mat(0x183055, 0.66, 0.109),
    high = mat(0x27334b, 0.68, 0.13)
  drl.name = 'Lamp • sidelights'
  drl.emissive.set(0xf2f9ff)
  dip.name = 'Bi-xenon • low beam'
  dip.emissive.set(0xdbeaff)
  high.name = 'Bi-xenon • high beam'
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
  // The short black extension on the bumper is deliberately separate from
  // the housing above the shut line, leaving the service flap clear.
  const at = (u: number, v: number, h = 0) => {
    const xInner = mix(-2.245, -1.876, v)
    const xOuter = mix(-2.196, -1.822, v)
    const x = mix(xInner, xOuter, u) - 0.036 * Math.sin(PI * u) * v ** 3
    const z = mix(
      hoodWidth(xInner) + 0.008 + Math.min(0, xInner + 2.186) * 0.35,
      0.653 + 0.236 * v - 0.005 * Math.sin(PI * v),
      u,
    )
    const p = noseSkin(x, z * s)
    p.y += Math.sin(PI * v) * Math.sin(PI * u) * 0.014
    return p.add(V(-0.331 * h, h, 0.095 * h * s))
  }
  const border = [
    (t: number, d: number) => at(t, 0, d),
    (t: number, d: number) => at(0, t, d),
    (t: number, d: number) => at(t, 1, d),
    (t: number, d: number) => at(1, t, d),
  ]
  for (const curve of border) {
    patch(g, 'Optic • housing wall', opt.black, 40, 3, (u, v) => curve(u, -0.001 + 0.011 * v))
    sweep(g, 'Optic • gasket', f.seal, 0.0031, (u) => curve(u, 0.006), 40)
  }
  patch(g, 'Optic • background', opt.black, 33, 41, (u, v) => at(u, v, 0.006))
  patch(g, 'Optic • black leading edge', f.seal, 28, 5, (u, v) => at(u, 0.133 * v, 0.01))
  patch(g, 'Optic • clear lens', opt.glass, 37, 47, (u, v) =>
    at(u, v, 0.011 + 0.026 * Math.sin(u * PI) * Math.sin(v * PI)),
  )
  sweep(
    g,
    'Optic • reflector lip',
    opt.graphite,
    0.0032,
    (t) => at(0.013 + 0.976 * t, 0.132, 0.01),
    26,
  )
  sweep(g, 'Optic • top seal', opt.graphite, 0.0025, (t) => at(0.03 + 0.938 * t, 0.975, 0.01), 26)
  sweep(
    g,
    'Optic • corner fillet',
    opt.graphite,
    0.002,
    (t) => at(0.979, 0.17 + 0.791 * t, 0.009),
    20,
  )
  const glows: T.Sprite[] = []
  for (const main of [false, true]) {
    const u0 = main ? 0.671 : 0.297
    const v0 = main ? 0.562 : 0.427
    const rx = main ? 0.181 : 0.147
    const ry = main ? 0.207 : 0.169
    // The canted flange sits beneath the single curved lens. Account for
    // taper of the housing before constructing the concentric rings.
    const ringAt = (a: number, r: number, h: number) => {
      const delta = ry * r * Math.sin(a)
      return at(u0 + rx * r * Math.cos(a) - 0.516 * delta, v0 + delta - 0.023 * r * Math.cos(a), h)
    }
    const ring = (mat: T.Material, r: number, w: number, d: number) =>
      sweep(g, 'Projector • trim', mat, w, (t) => ringAt(2 * PI * t, r, d), 48)
    function disc(mat: T.Material, inner: number, outer: number, lift: (t: number) => number) {
      patch(g, 'Projection lens', mat, 48, 7, (u, v) =>
        ringAt(2 * PI * u, mix(inner, outer, v), lift(v)),
      )
    }
    disc(opt.graphite, 0.84, 1.204, (t) => 0.018 - 0.011 * t)
    ring(f.seal, 1.18, 0.0038, 0.009)
    disc(f.chrome, 0.728, 0.989, (t) => 0.021 - 0.003 * t)
    ring(f.chrome, 1.012, 0.002, 0.019)
    ring(f.seal, 0.726, 0.003, 0.021)
    disc(main ? opt.dip : opt.high, 0, 0.712, (t) => 0.019 + 0.009 * Math.sqrt(1 - t * t))
    for (let i = 0; i < 24; i++) {
      const angle = (i * 2 * PI) / 24
      oval(g, 'Optic • knurl', opt.graphite, ringAt(angle, 0.858, 0.02), 0.0025, 0.0016, 0.0017, 8)
    }
    sweep(
      g,
      'Lens crescent',
      f.chrome,
      0.0014,
      (t) => ringAt((0.22 + 0.523 * t) * PI, 0.593, 0.025),
      22,
    )
    oval(g, 'Lens catchlight', opt.drl, ringAt(1.196, 0.379, 0.028), 0.004, 0.003, 0.005, 12)
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: opt.halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.position.copy(ringAt(0, 0, 0.046))
    glow.scale.setScalar(main ? 0.592 : 0.494)
    car.add(glow)
    glows.push(glow)
  }
  // A smoked amber strip underneath a ribbed glass cover, and a tiny
  // outboard position light. Neither is a modern Y-shaped light guide.
  const amber = mat(0xd46b0c, 0.458, 0.24)
  amber.name = 'Headlight • amber indicator'
  const shade = mat(0x79320c, 0.32, 0.2)
  shade.name = 'Indicator • amber prism'
  patch(g, 'Indicator • cowl', opt.graphite, 26, 9, (u, v) =>
    at(0.068 + 0.301 * u, 0.765 + 0.13 * v + 0.032 * u, 0.01 + 0.005 * Math.sin(PI * u)),
  )
  for (let i = 0; i < 18; i++)
    patch(g, 'Indicator • ribbing', i % 2 ? amber : shade, 3, 7, (u, v) => {
      const t = (i + u) / 18
      return at(0.085 + 0.245 * t, 0.788 + 0.081 * v + 0.028 * t, 0.014 + 0.002 * Math.sin(PI * u))
    })
  sweep(g, 'Marker • socket', opt.graphite, 0.0112, (t) => at(0.872, 0.192 + 0.179 * t, 0.009), 20)
  sweep(g, 'Marker • bar', opt.drl, 0.0053, (t) => at(0.874, 0.206 + 0.147 * t, 0.014), 14)
  return glows
}
export function createNose(body: T.Group, car: T.Group, f: Finish, luggagePanel?: T.Group) {
  const opt = optics()
  const trim = mat(0x41464f, 0.46, 0.431)
  trim.name = 'Hexagonal honeycomb • front'
  const frame = mat(0x090c11, 0.83, 0.69)
  frame.envMapIntensity = 0.15
  const core = new T.MeshBasicMaterial({ color: 0x06070a, side: T.DoubleSide })
  core.name = 'Radiator core • shadow'
  const glows = [-1, 1].map((s) => {
    jaw(body, f, s, frame, trim, core)
    return headlight(body, car, f, s, opt)
  })
  badge(luggagePanel ?? (car.getObjectByName('Luggage cover') as T.Group) ?? body)
  function frontLights(low: boolean, high: boolean, parking: boolean) {
    opt.drl.emissiveIntensity = parking ? 2.65 : low || high ? 1.96 : 0.087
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
