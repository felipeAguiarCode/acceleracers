import * as T from 'three'
import { V, mat, mix, smooth, patch, sweep, tex, PI, haloTexture, type Finish } from './geometry'
import { noseEdge, noseSkin } from './shape'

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
    noseSkin(-2.353 + v * 0.105, (u - 0.5) * 0.078).add(V(-0.002, 0.003, 0))
  patch(g, 'Hood badge', logo, 48, 39, point)
}

function optics() {
  const core = new T.MeshBasicMaterial({ color: 0x06070a, side: T.DoubleSide })
  core.name = 'Radiator core • shadow'
  const black = mat(0x0e1014, 0.22, 0.41)
  const graphite = mat(0x363d44, 0.54, 0.32)
  const amber = mat(0xfa831b, 0.15, 0.26)
  amber.name = 'Amber turn signal'
  const amberRib = mat(0xb6460d, 0.16, 0.24)
  const prism = mat(0xe7ebf0, 0.28, 0.19)
  const trim = mat(0x848992, 0.33, 0.22)
  const lamp = (name: string, color: number, source: number) => {
    const m = mat(color, 0.29, 0.21)
    m.name = name
    m.emissive.setHex(source)
    m.emissiveIntensity = 0
    return m
  }
  const high = lamp('High beam', 0xaab9cb, 0xfff2dc)
  const dip = lamp('Low beam', 0xc4c8ce, 0xffedce)
  const park = lamp('Sidelights', 0xe5ebf3, 0xffdbc3)
  const fog = lamp('Driving lights', 0x919eaa, 0xffedd0)
  return {
    core,
    black,
    graphite,
    amber,
    amberRib,
    prism,
    trim,
    dip,
    high,
    park,
    fog,
    halo: haloTexture(),
  }
}

type Optics = ReturnType<typeof optics>
type Panel = (u: number, v: number, depth?: number) => T.Vector3
function profile(g: T.Group, name: string, m: T.Material, panel: Panel, width: number, d = 0) {
  for (const i of [0, 1]) {
    sweep(g, name, m, width, (t) => panel(i, t, d), 16)
    sweep(g, name, m, width, (t) => panel(t, i, d), 26)
  }
}

// The indicator straddles the nose crease. Below it a separate black
// recess wraps around two fluted, rectangular driving lamps.
function signals(g: T.Group, f: Finish, s: number, o: Optics) {
  const upper: Panel = (u, v, d = 0) => {
    const z = 0.518 + 0.313 * u + 0.006 * v
    const p = noseEdge(s * z)
    const d1 = smooth(0.34, 1.21, v)
    const x = p.x - 0.011 + d1 * (0.077 - 0.018 * u)
    const y = noseSkin(Math.max(p.x, x), s * z).y
    const lift = mix(-0.052 - 0.003 * u, 0.006, smooth(-0.125, 0.595, v))
    return V(x - d, y + lift + 0.6 * d, s * (z + 0.3 * d))
  }
  patch(g, 'Indicator • socket', f.seal, 32, 18, upper)
  profile(g, 'Indicator • surround', f.seal, upper, 0.003)
  for (const k of [0, 1]) {
    patch(g, 'Indicator • side return', f.seal, 12, 3, (u, v) => upper(k, u, -0.019 * v))
    patch(g, 'Indicator • bevel', f.seal, 25, 3, (u, v) => upper(u, k, -0.019 * v))
  }
  const insert = (a: number, b: number, clear: boolean) => {
    const point: Panel = (u, v, d = 0) => upper(mix(a, b, u), 0.067 + 0.86 * v, 0.004 + d)
    patch(g, 'Front indicator', clear ? o.park : o.amber, 20, 12, point)
    const count = clear ? 22 : 28
    for (let j = 0; j < count; j++)
      patch(g, 'Lens prism', clear ? o.trim : o.amberRib, 1, 8, (u, v) =>
        point((j + 0.31 + u * 0.33) / count, 0.02 + 0.96 * v, 0.001),
      )
    for (let j = 1; j < 4; j++)
      sweep(
        g,
        'Pressed glass',
        clear ? o.prism : o.amber,
        0.00095,
        (t) => point(t, j / 4, 0.0013),
        15,
      )
    profile(g, 'Lens rim', clear ? o.trim : o.amberRib, point, 0.0014)
  }
  insert(0.014, 0.459, true)
  insert(0.477, 0.985, false)
}

function auxiliary(g: T.Group, f: Finish, p: Panel, o: Optics) {
  patch(g, 'Driving lamp well', f.seal, 23, 4, p)
  profile(g, 'Driving lamp weather seal', f.seal, p, 0.004)
  for (let i = 0; i < 2; i++) {
    const lens: Panel = (u, v, d = 0) =>
      p(0.041 + i * 0.468 + 0.446 * u, 0.109 + 0.775 * v, d + 0.0045 + 0.002 * Math.sin(PI * u))
    patch(g, 'Driving lights • reflector', o.fog, 22, 8, lens)
    for (let j = 0; j < 18; j++) {
      patch(g, 'Auxiliary • vertical prisms', j % 3 ? o.trim : o.prism, 2, 5, (u, v) =>
        lens((j + 0.3 * u) / 18, 0.02 + 0.96 * v, 0.0015),
      )
    }
    for (const v of [0.24, 0.48, 0.68, 0.86])
      sweep(g, 'Auxiliary • stepped lens', o.prism, 0.0009, (u) => lens(u, v, 0.0019), 14)
    sweep(g, 'Reflector', f.chrome, 0.002, (u) => lens(0.05 + 0.9 * u, 0.025, 0.001), 14)
    profile(g, 'Auxiliary • chrome frame', f.chrome, lens, 0.002)
  }
}

// Surface along the bumper. Its uppermost edge meets the hood surround,
// and its last vertical section coincides with the front fender section.
function bumper(body: T.Group, f: Finish, s: number, o: Optics) {
  const at = (w: number, h: number, d = 0) => {
    const edge = noseEdge(w * s)
    const k = smooth(0.82, 0.969, w),
      taper = smooth(0.89, 0.969, w)
    const arc = Math.sin((PI * (h - 0.12)) / 0.305)
    const step = 0.013 * smooth(0.382, 0.353, h) - 0.001
    const base = mix(0.122, 0.18, smooth(0.308, 0.17, w))
    const y = mix(h, base, smooth(0.188, 0.121, h) * smooth(0.35, 0.1, w) * 0.27)
    const z = mix(
      w,
      w + (h > 0.341 ? (0.013 * (0.532 - h)) / 0.191 : 0.013 - (0.035 * (0.341 - h)) / 0.219),
      taper,
    )
    const shift =
      0.049 * smooth(0.244, 0.146, h) +
      0.037 * smooth(0.185, 0.152, h) -
      0.047 * smooth(0.151, 0.12, h)
    const bulge = step + 0.011 * arc
    const x = edge.x + (shift - bulge) * (1 - k)
    return V(x - d * (1 - k), y, s * (z + k * d))
  }
  // The top return meets the hood above the flasher strip.
  const line = (u: number) => at(0.969 * u, 0.376)
  for (const [a, b] of [
    [0, 0.52],
    [0.52, 0.83],
    [0.83, 0.935],
    [0.935, 0.965],
    [0.965, 0.969],
  ]) {
    patch(
      body,
      'Fascia • upper lip',
      f.paint,
      34,
      8,
      (u, v) => {
        const w = mix(a, b, u)
        return noseEdge(w * s).lerp(at(w, 0.376), v)
      },
      s > 0,
    )
    const strip = (label: string, lo: number, hi: number, m: T.Material = f.paint) => {
      patch(body, label, m, 30, 6, (u, v) => at(mix(a, b, u), mix(lo, hi, v)), s < 0)
    }
    strip('Bumper • rubbing strip', 0.367, 0.376, f.seal)
    strip('Bumper • upper roll', 0.318, 0.367)
  }
  sweep(body, 'Bumper seam', f.seal, 0.0035, line, 90)
  signals(body, f, s, o)

  const throatWidth = (v: number) => 0.423 - 0.08 * v - 0.008 * Math.sin(PI * v)
  const main: Panel = (u, v, d = 0) => {
    const w = throatWidth(v) * u
    const y = mix(0.175 - 0.01 * u, 0.303 + 0.004 * u, v)
    return at(w, y, d)
  }
  const socket: Panel = (u, v, d = 0) =>
    at(mix(0.511, 0.845, u) + 0.005 * (1 - v), 0.192 + 0.008 * u + 0.112 * v, d)
  const fill = (a: (u: number) => T.Vector3, b: (u: number) => T.Vector3, n = 40) => {
    patch(body, 'Apron', f.paint, n, 7, (u, v) => a(u).lerp(b(u), v), s < 0)
  }
  fill(
    (u) => main(u, 1),
    (u) => at(throatWidth(1) * u, 0.318),
  )
  fill(
    (u) => main(u, 0),
    (u) => at(throatWidth(0) * u, 0.122),
  )
  for (const edge of [0, 1]) {
    const y = edge ? 0.318 : 0.122
    fill(
      (u) => main(1, edge).lerp(socket(0, edge), u),
      (u) => at(mix(throatWidth(edge), 0.511 + 0.005 * (1 - edge), u), y),
      20,
    )
    fill(
      (u) => socket(u, edge),
      (u) => at(mix(0.511, 0.845, u) + 0.005 * (1 - edge), y),
    )
    fill(
      (u) => at(mix(0.845 + 0.005 * (1 - edge), 0.969, u), socket(1, edge).y),
      (u) => at(mix(0.845 + 0.005 * (1 - edge), 0.969, u), y),
      52,
    )
  }
  patch(
    body,
    'Apron • outer curve',
    f.paint,
    66,
    10,
    (u, v) => at(mix(0.85 - 0.005 * v, 0.969, u), 0.2 + 0.112 * v),
    s < 0,
  )
  patch(
    body,
    'Apron • buttress',
    f.paint,
    24,
    17,
    (u, v) => {
      const p = main(1, v),
        q = socket(0, v)
      return at(mix(p.z * s, q.z * s, u), mix(p.y, q.y, u))
    },
    s < 0,
  )
  auxiliary(body, f, socket, o)
  const inside = (u: number, v: number) => {
    const p = main(u, v)
    return V(-2.204 + 0.06 * u * u, p.y, p.z)
  }
  for (let i = 0; i < 3; i++) {
    const rim = (x: number, b: Panel) => (i === 2 ? b(1, x) : b(x, i))
    const duct = (u: number, v: number) => rim(u, main).lerp(rim(u, inside), v)
    patch(body, 'Duct • lip', f.paint, 32, 4, (u, v) => duct(u, 0.096 * v))
    patch(body, 'Duct • throat', o.black, 32, 5, (u, v) => duct(u, 0.096 + 0.904 * v))
    sweep(body, 'Duct • rolled edge', f.paint, 0.003, (u) => rim(u, main), 32)
  }
  patch(body, 'Radiator', o.core, 36, 5, inside)
  for (let j = 0; j < 6; j++)
    sweep(
      body,
      'Radiator • fins',
      o.graphite,
      0.0017,
      (u) => inside(u, (j + 0.5) / 6).add(V(-0.003, 0, 0)),
      26,
    )
  for (let j = 0; j < 22; j++)
    sweep(
      body,
      'Radiator • fins',
      o.graphite,
      0.0012,
      (v) => inside((j + 0.5) / 22, v).add(V(-0.003, 0, 0)),
      10,
    )
  for (let j = 0; j < 2; j++) {
    const rib = (t: number) => main(t, (j + 0.95) / 3).lerp(inside(t, (j + 0.95) / 3), 0.36)
    patch(body, 'Intake • slat', o.black, 21, 3, (u, v) => rib(u).add(V(0.035 * v, 0.005 * v, 0)))
    sweep(body, 'Intake • leading edge', o.graphite, 0.003, rib, 32)
  }
  patch(body, 'Front tray', f.seal, 96, 4, (u, v) =>
    at(u * 0.969, 0.122).lerp(V(-1.89, 0.122, 0.947 * u * s), v),
  )
  sweep(body, 'Lower valance', f.paint, 0.004, (u) => at(u * 0.969, 0.126), 90)
}
const LIFT = 0.55

// Build the light bucket beneath its closed lid. The front face and glass
// have a compensating rake so the reflectors point forward at full travel.
function popup(body: T.Group, car: T.Group, f: Finish, s: number, o: Optics) {
  const pivot = new T.Group()
  pivot.name = s > 0 ? 'Popup_L' : 'Popup_R'
  car.add(pivot)
  const lid: Panel = (u, v, d = 0) => {
    const x = mix(-2.218 + 0.029 * u, -1.925, v)
    const z = mix(0.512 + 0.06 * v, 0.833 + 0.033 * v, u)
    return noseSkin(x, s * z).add(V(-0.43 * d, d, 0))
  }
  pivot.position.copy(lid(0.5, 1))
  const local: Panel = (u, v, d = 0) => lid(u, v, d).sub(pivot.position)
  patch(body, 'Headlamp well', f.seal, 35, 20, (u, v) => lid(u, v, 0.002), s < 0)
  profile(body, 'Lamp • perimeter', f.seal, lid, 0.0032, 0.003)
  patch(
    pivot,
    'Popup • bonnet panel',
    f.paint,
    35,
    28,
    (u, v) => local(0.008 + 0.984 * u, 0.011 + 0.978 * v, 0.005),
    s < 0,
  )
  patch(pivot, 'Popup • undertray', f.seal, 35, 25, (u, v) => local(u, v, -0.004), s > 0)
  for (let k = 0; k < 2; k++) {
    const strip: Panel = (u, v, d = 0) =>
      local(0.008 + 0.984 * u, k ? 0.989 : 0.011, d + 0.005 - 0.009 * v)
    patch(pivot, 'Lamp • folded lid', f.paint, 33, 3, strip)
    sweep(pivot, 'Lamp • folded ridge', f.paint, 0.0015, (u) => strip(u, 0.2), 28)
  }
  const axis = V(0, 0, 1)
  const lift = (p: T.Vector3) => p.applyAxisAngle(axis, -LIFT)
  const lower = (p: T.Vector3) => p.applyAxisAngle(axis, LIFT)
  const center = lift(local(0.5, 0.012))
  const front: Panel = (u, v, d = 0) => {
    const p = lift(local(u, 0.012))
    const y = mix(center.y - 0.178, p.y - 0.001, v)
    return lower(V(p.x + 0.017 * (1 - v) - d, y, p.z))
  }
  patch(pivot, 'Popup • mask', o.black, 35, 12, front, s < 0)
  for (const k of [0, 1]) {
    const flank = (u: number, v: number) => {
      const p = local(k, 0.012 + 0.979 * u)
      return p.add(
        front(k, 1 - v)
          .sub(front(k, 1))
          .multiplyScalar(1 - u * 0.72),
      )
    }
    patch(pivot, 'Popup • side skirt', o.black, 24, 6, flank)
    sweep(pivot, 'Lamp • outer seal', f.seal, 0.002, (u) => flank(u, 0), 24)
    sweep(pivot, 'Lamp • mask ridge', o.graphite, 0.002, (u) => front(k, u), 15)
    patch(pivot, 'Lamp • body edge', f.paint, 30, 3, (u, v) =>
      local(k ? 0.992 : 0.008, 0.011 + 0.978 * u, 0.005 - 0.012 * v),
    )
    for (let j = 0; j < 3; j++)
      sweep(
        pivot,
        'Lamp • return rib',
        o.graphite,
        0.00155,
        (u) => flank(0.09 + 0.5 * u, 0.115 + 0.086 * j),
        14,
      )
  }
  // Paired circular halogen bowls with fluted glass, metal bezels and rubber retainers.
  const flares: T.Sprite[] = []
  for (let j = 0; j < 2; j++) {
    const main = j === 1
    const u0 = main ? 0.738 : 0.262
    const lampCenter = lift(front(u0, 0.555))
    lampCenter.y = center.y - 0.082
    const at = (a: number, r: number, d: number) => {
      const y = r * Math.sin(a)
      const z = r * Math.cos(a)
      return lower(lampCenter.clone().add(V(-d - 0.079 * y + 0.12 * z, y, s * z)))
    }
    const ring = (m: T.Material, r: number, width: number, d: number) =>
      sweep(pivot, 'Lamp • retaining ring', m, width, (t) => at(t * PI * 2, r, d), 44)
    const disc = (m: T.Material, a: number, b: number, near: number, far: number) =>
      patch(pivot, 'Lamp • reflector bowl', m, 48, 6, (u, v) =>
        at(u * PI * 2, mix(a, b, v), mix(near, far, v)),
      )
    disc(o.graphite, 0.058, 0.073, 0.017, 0.001)
    ring(f.seal, 0.071, 0.003, 0.005)
    ring(f.chrome, 0.064, 0.002, 0.017)
    ring(f.seal, 0.06, 0.003, 0.017)
    disc(main ? o.dip : o.high, 0, 0.059, 0.026, 0.018)
    ring(o.prism, 0.052, 0.001, 0.02)
    for (let i = -7; i <= 7; i++) {
      const x = i * 0.0073
      const h = Math.sqrt(0.057 * 0.057 - x * x)
      sweep(
        pivot,
        'Lamp • glass fluting',
        i % 2 ? o.trim : o.prism,
        0.00077,
        (t) => {
          const y = h * (2 * t - 1)
          const r = Math.hypot(x, y)
          return at(Math.atan2(y, x), r, 0.0265 - (0.008 * r) / 0.059)
        },
        14,
      )
    }
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: o.halo,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: main ? 0.81 : 0.94,
        color: 0xfff1d8,
      }),
    )
    halo.position.copy(at(0, 0, 0.043))
    halo.scale.setScalar(main ? 0.495 : 0.4)
    halo.name = 'Beam • glow'
    pivot.add(halo)
    flares.push(halo)
  }
  return { pivot, flares }
}
export function createNose(body: T.Group, car: T.Group, f: Finish, _luggagePanel?: T.Group) {
  const o = optics()
  badge(body)
  const pairs = [1, -1].map((s) => {
    bumper(body, f, s, o)
    return popup(body, car, f, s, o)
  })
  function openLamps(t: number) {
    for (const { pivot } of pairs) pivot.rotation.z = -LIFT * t
  }
  function frontLights(low: boolean, high: boolean, parking: boolean) {
    o.park.emissiveIntensity = parking ? 2.14 : low || high ? 1.28 : 0.037
    o.fog.emissiveIntensity = parking ? 1.52 : high ? 2.08 : 0.024
    o.high.emissiveIntensity = high ? 5.34 : 0.026
    o.dip.emissiveIntensity = low || high ? 4.91 : 0.043
    for (const {
      flares: [beam, dip],
    } of pairs) {
      beam.visible = high
      dip.visible = low || high
    }
  }
  frontLights(false, false, false)
  return { openLamps, frontLights }
}
