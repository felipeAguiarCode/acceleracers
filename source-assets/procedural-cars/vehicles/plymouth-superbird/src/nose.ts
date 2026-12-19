import * as T from 'three'
import { FRONT, skin } from './body'
import {
  V,
  PI,
  mix,
  clamp,
  smooth,
  bell,
  spline,
  mat,
  patch,
  sweep,
  add,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

// The first coordinate runs from the lower flange to the cowl seam. Each
// horizontal section has a different crown and rate of taper at the corners.
const SECTIONS = [
  [0.342, 0, 5.5, 0],
  [0.345, 0.071, 5.6, -0.0015],
  [0.357, 0.139, 5.8, -0.0015],
  [0.382, 0.221, 6.2, 0],
  [0.413, 0.283, 6.8, 0],
  [0.456, 0.342, 7.6, 0],
  [0.488, 0.369, 8.2, 0],
  [0.51, 0.376, 8.55, 0],
  [0.524, 0.375, 8.7, 0],
  [0.551, 0.364, 9.05, 0],
  [0.592, 0.333, 9.42, 0],
  [0.633, 0.293, 9.9, 0],
  [0.681, 0.238, 10.41, 0],
  [0.719, 0.188, 10.74, 0.0013],
  [0.756, 0.129, 11.25, 0.0058],
  [0.789, 0.063, 11.56, 0.0145],
  [0.817, 0, 11.73, 0.023],
]
const LOW = 0.342,
  HIGH = 0.817
const MASK_LOW = 0.534,
  MASK_HIGH = 0.712
const SLOT_LOW = 0.556,
  SLOT_HIGH = 0.684
const ANGLE = 1.056
const slope = (x: number) => Math.sqrt(Math.max(0, 1 - clamp(x) ** 2))
const roll = (x: number) => 1 - slope(x)
const width = (h: number) => skin(FRONT, h)
function point(z: number, h: number, s: number) {
  const k = z / width(h),
    t = spline(SECTIONS, h, 2)
  const spine = bell(z, 0, 0.038)
  const reach = spline(SECTIONS, h) * Math.sqrt(Math.max(0, 1 - Math.abs(k) ** t)) * (1 - 0.021 * k * k)
  const x = FRONT - reach - 0.006 * spine * smooth(0.49, 0.7, h) * smooth(0.817, 0.768, h)
  const y = h + spline(SECTIONS, h, 3) * (1 - k * k) + 0.01 * spine * smooth(0.634, 0.817, h)
  return V(x, y, s * z)
}
const sIn = (h: number) =>
  0.036 +
  0.018 * smooth(0.52, 0.73, h) +
  0.017 * roll(1 - (h - MASK_LOW) / 0.017) +
  0.025 * roll(1 - (MASK_HIGH - h) / 0.025)
const sOut = (h: number) =>
  0.676 +
  (0.136 * (h - MASK_LOW)) / (MASK_HIGH - MASK_LOW) -
  0.052 * roll(1 - (h - MASK_LOW) / 0.044) -
  0.026 * roll(1 - (MASK_HIGH - h) / 0.017)
const slotIn = (h: number) =>
  0.329 + 0.009 * roll(1 - (h - SLOT_LOW) / 0.012) + 0.011 * roll(1 - (SLOT_HIGH - h) / 0.012)
const slotOut = (h: number) =>
  0.71 +
  (0.015 * (h - SLOT_LOW)) / 0.13 -
  0.076 * roll(1 - (h - SLOT_LOW) / 0.09) -
  0.019 * roll(1 - (SLOT_HIGH - h) / 0.019)
const pod = (s: number, u: number, h: number) => point(mix(slotIn(h), slotOut(h), u), h, s)
const rows = (v: number) => 0.5 - 0.5 * Math.cos(PI * v)
type Edge = (v: number) => number
function color(name: string, value: number, metal = 0.2, rough = 0.42) {
  const m = mat(value, metal, rough)
  m.name = name
  return m
}
function createTrim() {
  const black = color('Satin black nose graphics', 0x15171e, 0.082, 0.536)
  const anodized = color('Lamp recesses', 0x18181c, 0.46, 0.364)
  const grille = color('Steel grille', 0x333337, 0.52, 0.36)
  const rubber = color('Nose rub strip', 0x111215, 0.048, 0.64)
  const alloy = color('Sealed beam rims', 0xedefde, 0.68, 0.225)
  const screw = color('Lamp adjusters', 0x9a9a98, 0.612, 0.34)
  return { black, anodized, grille, rubber, alloy, screw }
}
type Trim = ReturnType<typeof createTrim>
function makeShell(body: T.Group, f: Finish, d: Trim, s: number) {
  // Compute the normal from the continuous envelope. The cut-outs then
  // share tangents with the neighbouring metal panels despite different grids.
  function section(
    a: number,
    b: number,
    left: Edge,
    right: Edge,
    material: T.Material,
    n: number,
    m: number,
  ) {
    const obj = patch(
      body,
      'Front cone',
      material,
      n,
      m,
      (u, v) => {
        const h = mix(a, b, rows(v))
        const z = mix(left(h), right(h), right === width ? Math.sin(0.5 * PI * u) : u)
        return point(z, h, s)
      },
      s < 0,
    )
    const { position, normal } = obj.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const row = Math.floor(i / (n + 1))
      const h = mix(a, b, rows(row / m)),
        z = Math.abs(position.getZ(i))
      const k = clamp(z / width(h), 0, 0.999999)
      const hw = (p: number) => point(k * width(p), p, s)
      const tx = point((k + 0.000001) * width(h), h, s).sub(point((k - 0.000001) * width(h), h, s))
      const ty = hw(Math.min(HIGH, h + 0.00005)).sub(hw(Math.max(LOW, h - 0.00005)))
      const N = tx.cross(ty).normalize().multiplyScalar(s)
      normal.setXYZ(i, N.x, N.y, N.z)
    }
  }
  const zero = () => 0
  section(LOW, 0.388, zero, width, f.paint, 84, 24)
  // Leave an actual hole behind the screen and each parking lamp.
  section(0.388, 0.48, () => 0.559, width, f.paint, 45, 24)
  section(0.48, MASK_LOW, zero, width, f.paint, 84, 14)
  section(MASK_LOW, MASK_HIGH, zero, sIn, f.paint, 15, 52)
  section(MASK_LOW, MASK_HIGH, sOut, width, f.paint, 42, 58)
  section(MASK_LOW, SLOT_LOW, sIn, sOut, d.black, 70, 15)
  section(SLOT_LOW, SLOT_HIGH, sIn, slotIn, d.black, 23, 46)
  section(SLOT_LOW, SLOT_HIGH, slotOut, sOut, d.black, 16, 46)
  section(SLOT_HIGH, MASK_HIGH, sIn, sOut, d.black, 70, 17)
  section(MASK_HIGH, HIGH, zero, width, f.paint, 94, 46)
  // Backing tub, flanges and the bottom of the front extension
  const deep = (u: number, h: number) => V(-2.396, h, s * mix(0.29, 0.755, u))
  patch(body, 'Concealed lamp tub', f.seal, 3, 3, (u, v) => deep(u, mix(0.475, 0.734, v)))
  for (const i of [0, 1]) {
    patch(body, 'Tub wall', f.seal, 38, 3, (u, v) => {
      const h = mix(SLOT_LOW, SLOT_HIGH, rows(u))
      return pod(s, i, h).lerp(deep(i, mix(0.475, 0.734, u)), v)
    })
    patch(body, 'Tub lip', f.seal, 22, 5, (u, v) =>
      pod(s, u, i ? SLOT_HIGH : SLOT_LOW).lerp(deep(u, i ? 0.734 : 0.475), v),
    )
    sweep(body, 'Lamp gasket', f.seal, 0.0032, (t) => pod(s, t, i ? SLOT_HIGH : SLOT_LOW), 30)
    sweep(body, 'Lamp gasket', f.seal, 0.0032, (t) => pod(s, i, mix(SLOT_LOW, SLOT_HIGH, rows(t))), 41)
  }

  patch(body, 'Splash plate', f.dark, 30, 4, (u, v) =>
    V(FRONT + 0.008 * v, mix(0.343, 0.715, v), s * 0.701 * u),
  )
}

function grillePanel(g: T.Group, f: Finish, d: Trim, s: number) {
  const h0 = 0.388,
    h1 = 0.48
  const hot = (z: number, v: number, dx = 0) => {
    const p = point(z, mix(h0, h1, v), s)
    return p.add(V(dx, 0, 0))
  }
  const reflect = color('Amber parking bulb', 0xd3751a, 0.217, 0.298)
  reflect.emissive.setHex(0x742401)
  const lens = color('Prismatic marker lens', 0x84858a, 0.467, 0.281)
  const micro = tex(240, 95, (c) => {
    const base = c.createRadialGradient(103, 50, 2, 111, 53, 97)
    base.addColorStop(0, '#ffce94')
    base.addColorStop(0.34, '#df863d')
    base.addColorStop(0.73, '#9e9180')
    base.addColorStop(1, '#7e848c')
    c.fillStyle = base
    c.fillRect(0, 0, 240, 95)
    for (let x = 1; x < 240; x += 8)
      for (let y = 1; y < 95; y += 8) {
        c.fillStyle = '#0c13175f'
        c.fillRect(x, y, 7, 6)
        c.fillStyle = '#fffeda88'
        c.fillRect(x + 1, y + 1, 4, 2)
        c.fillStyle = '#fffdd87f'
        c.fillRect(x + 1, y + 3, 1, 3)
      }
  })
  lens.map = micro
  lens.color.setHex(0xffffff)
  lens.emissiveMap = micro
  lens.emissive.setHex(0x9b590a)
  const field = (u: number, v: number, depth: number) => hot(0.296 * u, v, depth)
  patch(g, 'Air inlet', f.seal, 34, 8, (u, v) => hot(0.561 * u, v, 0.074))
  for (const i of [0, 1]) {
    patch(g, 'Grille return', d.anodized, 26, 3, (u, v) => field(u, i, 0.055 * v))
    patch(g, 'Air scoop edge', f.paint, 39, 4, (u, v) => hot(0.559 * u, i, mix(0.003, -0.0035, v)))
    sweep(g, 'Grille border', d.rubber, 0.004, (t) => field(t, i, 0.001), 22)
  }
  patch(g, 'Inlet endwall', d.anodized, 21, 3, (u, v) => field(1, u, 0.055 * v))
  patch(g, 'Grille frame', f.paint, 10, 17, (u, v) =>
    hot(mix(0.296, 0.345, u), v, -0.002 - 0.004 * Math.sin(2 * PI * u) ** 2),
  )
  for (const z of [0.296, 0.31, 0.334])
    sweep(g, 'Radiator surround', z === 0.296 ? f.seal : d.anodized, 0.002, (t) => hot(z, t, -0.003), 13)
  // Widely spaced horizontal slats backed by a much finer vertical mesh.
  for (let i = 0; i <= 39; i++)
    sweep(
      g,
      'Grille fins',
      d.grille,
      0.0016,
      (t) => field(i / 39, t, 0.016 + 0.002 * Math.sin(t * PI)),
      7,
    )
  for (let i = 1; i < 9; i++)
    sweep(g, 'Grille wire', d.grille, 0.0012, (t) => field(t, i / 9, 0.013), 14)
  const turn = (u: number, v: number, dx = 0) => {
    const z = mix(0.345, 0.559 - 0.067 * roll(1 - v / 0.75) - 0.012 * roll(1 - (1 - v) / 0.14), u)
    return hot(z, v, dx)
  }
  patch(g, 'Blunt corner', f.paint, 8, 26, (u, v) => turn(1, rows(v)).lerp(hot(0.559, rows(v)), u))
  patch(g, 'Signal surround', d.rubber, 18, 33, (u, v) => turn(u, rows(v)))
  for (const i of [0, 1]) {
    sweep(g, 'Turn lamp bezel', f.seal, 0.0045, (t) => turn(i, rows(t), -0.003), 23)
    sweep(g, 'Turn lamp bezel', f.seal, 0.0045, (t) => turn(t, i, -0.003), 22)
  }
  const bulb = (u: number, v: number) =>
    turn(
      mix(0.129, 0.888, u),
      mix(0.199, 0.827, v),
      -0.005 - 0.004 * Math.sin(PI * u) * Math.sin(PI * v),
    )
  patch(g, 'Indicator', lens, 21, 14, bulb)
  patch(g, 'Amber reflector', reflect, 7, 7, (u, v) => turn(0.17 + 0.66 * u, 0.116 + 0.062 * v, -0.002))
  for (const i of [0, 1]) {
    sweep(g, 'Lens moulding', d.anodized, 0.0028, (t) => bulb(i, t), 19)
    sweep(g, 'Lens moulding', d.anodized, 0.0028, (t) => bulb(t, i), 16)
    oval(g, 'Screw', d.screw, turn(i ? 0.939 : 0.062, 0.55, -0.006), 0.0037, 0.006, 0.005, 10)
  }
  // Stock rubber bumper strip on the leading edge. Return at both ends.
  const bumper = (u: number, v: number) => {
    const a = 2 * PI * v
    const z = 0.564 * u
    const p = point(z, 0.497, s)
    p.x -= 0.005 + 0.009 * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.45
    p.y += 0.0126 * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.52
    return p
  }
  patch(g, 'Rubber strip', d.rubber, 28, 25, bumper)
  patch(g, 'Rubber end', d.rubber, 25, 2, (u, v) => bumper(1, u).lerp(point(0.564, 0.497, s), v))
  oval(g, 'Fastener', d.screw, bumper(0.965, 0), 0.0015, 0.004, 0.004, 12)
  return (on: boolean) => {
    lens.emissiveIntensity = on ? 1.08 : 0.049
    reflect.emissiveIntensity = on ? 0.75 : 0.05
  }
}

function spoiler(g: T.Group, f: Finish, s: number) {
  const skirt = (u: number, v: number) => {
    const z = u * (0.652 - 0.038 * v - 0.04 * roll((v - 0.42) / 0.58))
    return V(-2.431 - 0.055 * (1 - u * u) - 0.034 * v, 0.383 - 0.113 * v + 0.022 * u * u, s * z)
  }
  patch(g, 'Front chin', f.paint, 43, 22, skirt, s > 0)
  sweep(g, 'Front undertray edge', f.paint, 0.006, (t) => skirt(t, 1), 47)
  sweep(g, 'Side lip', f.paint, 0.004, (t) => skirt(1, t), 19)
  patch(g, 'Chin mount', f.seal, 42, 2, (u, v) => skirt(u, 0).add(V(-0.117 * v, 0, 0)))
}

// The lens flutes and relief follow the Fresnel bands of a round sealed beam.
// A drawn transmission pattern avoids hundreds of tiny transparent air gaps.
function sealedBeam(outer: boolean) {
  const lens = color(outer ? 'Low beam flutes' : 'High beam flutes', 0xffffff, 0.221, 0.237)
  const image = tex(384, 384, (c) => {
    c.translate(192, 192)
    const metal = c.createRadialGradient(-8, -37, 11, 0, 0, 195)
    const rows = [
      [0, '#fffff2'],
      [0.133, '#e7e0d5'],
      [0.246, '#626777'],
      [0.416, '#a5a398'],
      [0.7, '#eee6d4'],
      [0.88, '#7c828b'],
      [1, '#313446'],
    ] as const
    for (const [v, ink] of rows) metal.addColorStop(v, ink)
    c.fillStyle = metal
    c.fillRect(-192, -192, 384, 384)
    c.save()
    c.rotate(0.054)
    for (const y of [-119, -72, -28, 16, 57, 102, 145]) {
      const highlight = c.createLinearGradient(0, y - 16, 0, y + 18)
      highlight.addColorStop(0, '#a1947d55')
      highlight.addColorStop(0.48, '#ffe9b91d')
      highlight.addColorStop(0.74, '#fffddaab')
      highlight.addColorStop(1, '#061019a6')
      c.fillStyle = highlight
      c.fillRect(-182, y - 16, 364, 34)
    }
    c.restore()
    const bands = [-192, -89, -23, 33, 94, 192]
    for (let j = 1; j < bands.length; j++) {
      const start = bands[j - 1],
        stop = bands[j]
      const size = [0, 11, 7, 17, 7, 10][j]
      for (let x = -192; x < 192; x += size) {
        const flute = c.createLinearGradient(x, 0, x + size, 0)
        flute.addColorStop(0, '#23213196')
        flute.addColorStop(0.41, '#1215200b')
        flute.addColorStop(0.66, '#ffffefcc')
        flute.addColorStop(0.83, '#ffffff16')
        flute.addColorStop(1, '#43445288')
        c.fillStyle = flute
        c.fillRect(x, start, size, stop - start)
      }
      c.fillStyle = '#1713209d'
      c.fillRect(-192, stop, 384, 1.5)
    }
    c.strokeStyle = '#eccfaec9'
    c.lineWidth = 2
    for (const r of [32, 45, 157, 168, 173]) {
      c.beginPath()
      c.arc(0, 0, r, 0, PI * 2)
      c.stroke()
    }
    c.fillStyle = '#34292595'
    c.fillRect(-70, 58, 140, 30)
    c.font = 'bold 18px sans-serif'
    c.textAlign = 'center'
    c.fillStyle = '#fffde0'
    c.fillText('SEALED BEAM', 0, 80)
    c.fillStyle = '#fffdf1c7'
    for (const a of [0, (PI * 2) / 3, (PI * 4) / 3]) {
      c.beginPath()
      c.arc(Math.sin(a) * 146, -Math.cos(a) * 146, 7, 0, 2 * PI)
      c.fill()
    }
  })
  lens.map = image
  lens.emissiveMap = image
  lens.emissive.setHex(outer ? 0xffe4ae : 0xffcf83)
  lens.emissiveIntensity = 0.022
  return lens
}
function badgeArt() {
  const m = color('Superbird • 426 medallion', 0xffffff, 0.036, 0.46)
  m.map = tex(384, 384, (c) => {
    c.translate(192, 192)
    c.fillStyle = '#15171e'
    c.beginPath()
    c.arc(0, 0, 191, 0, 2 * PI)
    c.fill()
    c.lineWidth = 4
    c.strokeStyle = '#d2cbbb'
    for (const r of [187, 135]) {
      c.beginPath()
      c.arc(0, 0, r, 0, PI * 2)
      c.stroke()
    }
    c.textAlign = 'center'
    c.font = 'bold 34px sans-serif'
    c.fillStyle = '#fff8ed'
    const circular = (label: string, step: number, direction: number) => {
      for (let i = 0; i < label.length; i++) {
        c.save()
        c.rotate((i - (label.length - 1) / 2) * step * direction)
        c.fillText(label[i], 0, 10 - 162 * direction)
        c.restore()
      }
    }
    circular('SUPERBIRD', 0.251, 1)
    circular('PLYMOUTH', 0.263, -1)
    c.fillStyle = '#ffad28'
    for (const s of [1, -1]) {
      c.beginPath()
      c.arc(161 * s, 0, 11, 0, 2 * PI)
      c.fill()
    }
    c.save()
    c.transform(1, 0, -0.18, 1, 0, 0)
    c.font = 'italic 900 115px sans-serif'
    c.fillStyle = '#ffaf19'
    c.fillText('426', 0, 32, 214)
    c.fillStyle = '#fff8ed'
    c.font = 'bold 33px sans-serif'
    c.fillText('H E M I', 0, 82, 120)
    for (let i = 0; i < 2; i++)
      for (let j = -4; j < 4; j++) {
        c.fillStyle = (j + i) % 2 ? '#fff4cc' : '#e13623'
        c.fillRect(j * 18, -93 + i * 14, 18, 14)
      }
    c.restore()
  })
  m.transparent = true
  m.alphaTest = 0.55
  return m
}
function createOptics() {
  const low = sealedBeam(true)
  const high = sealedBeam(false)
  const light = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xffe6bd,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  })
  const wash = new T.SpriteMaterial({
    map: light.map,
    color: 0xffde9d,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  })
  const power = (on: boolean, open: number) => {
    const k = on ? smooth(0.38, 0.996, open) : 0
    low.emissiveIntensity = mix(0.02, 2.05, k)
    high.emissiveIntensity = mix(0.013, 0.238, k)
    light.opacity = k * 0.738
    wash.opacity = k * 0.166
  }
  return { low, high, light, wash, power }
}
type Optics = ReturnType<typeof createOptics>
function lamps(g: T.Group, f: Finish, d: Trim, o: Optics, s: number) {
  const center = 0.519
  const lensX = -2.744
  const lensY = 0.636
  const outline = (u: number, v: number) => {
    const angle = 2 * PI * u
    const k = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.38
    const l = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.45
    return V(-2.734 + 0.123 * v, 0.637 + (0.081 - 0.037 * v) * l, s * (center + (0.178 - 0.008 * v) * k))
  }
  patch(g, 'Headlight nacelle', f.paint, 82, 8, outline)
  patch(g, 'Headlight mounting plate', f.paint, 82, 5, (u, v) =>
    outline(u, 0).lerp(V(-2.734, lensY, center * s), v),
  )
  for (const i of [-1, 1]) {
    const z = (center + i * 0.083) * s
    const ring = (name: string, m: T.Material, r: number, w: number, x: number) => {
      const torus = add(g, name, new T.TorusGeometry(r, w, 7, 52), m, x, lensY, z)
      torus.rotation.y = -PI / 2
    }
    const base = add(
      g,
      'Beam adjuster',
      new T.CylinderGeometry(0.0807, 0.076, 0.017, 42),
      d.anodized,
      -2.735,
      lensY,
      z,
    )
    base.rotation.z = PI * 0.5
    for (let j = 0; j < 3; j++) {
      const a = PI * (0.5 + (2 * j) / 3)
      const p = V(-2.744, lensY + 0.074 * Math.sin(a), z + 0.074 * Math.cos(a))
      oval(g, 'Phillips head', d.screw, p, 0.0039, 0.006, 0.006, 10)
    }
    const lens = i === 1 ? o.low : o.high
    const mesh = patch(g, 'Sealed beam', lens, 52, 13, (u, v) => {
      const a = u * PI * 2
      return V(
        lensX - 0.009 * (1 - v * v),
        lensY + 0.0688 * v * Math.sin(a),
        z + 0.0688 * v * Math.cos(a),
      )
    })
    const { position, uv } = mesh.geometry.attributes
    for (let j = 0; j < position.count; j++)
      uv.setXY(j, 0.5 + (position.getZ(j) - z) / 0.138, 0.5 + (position.getY(j) - lensY) / 0.138)
    ring('Chrome retaining ring', d.alloy, 0.0693, 0.0032, lensX)
    ring('Seal', d.rubber, 0.0734, 0.0019, lensX + 0.001)
    ring('Beam lip', f.chrome, 0.0748, 0.0015, lensX + 0.003)
    const glow = new T.Sprite(i === 1 ? o.light : o.wash)
    const size = i === 1 ? 0.35 : 0.224
    glow.position.set(lensX - 0.018, lensY, z)
    glow.scale.set(size, size, 1)
    g.add(glow)
  }
}
type Merge = (g: T.Group) => void
function makePod(car: T.Group, f: Finish, d: Trim, o: Optics, s: number, merge: Merge) {
  const hinge = new T.Group()
  hinge.name = s > 0 ? 'Headlamp_L' : 'Headlamp_R'
  hinge.position.set(-2.594, 0.684, 0.519 * s)
  car.add(hinge)
  // Store the shell in the closed pose and the lamps in the deployed pose.
  // One rigid rotation drives both, including the metal sides and glow sprites.
  const lid = new T.Group()
  lid.name = 'Headlamp door'
  const surface = (u: number, v: number) => {
    const h = mix(SLOT_LOW + 0.0024, SLOT_HIGH - 0.0024, v)
    return pod(s, mix(0.006, 0.994, u), h).add(
      V(0.0003 - 0.0015 * Math.sin(u * PI) * Math.sin(v * PI), 0, 0),
    )
  }
  patch(lid, 'Headlight shutter', d.black, 43, 26, (u, v) => surface(u, rows(v)), s < 0)
  patch(
    lid,
    'Headlight inner skin',
    d.anodized,
    33,
    20,
    (u, v) => surface(u, rows(v)).add(V(0.007, -0.002, 0)),
    s > 0,
  )
  for (const i of [0, 1]) {
    for (const edge of [(u: number) => surface(u, i), (u: number) => surface(i, rows(u))]) {
      patch(lid, 'Door edge', d.anodized, 44, 3, (u, v) => edge(u).add(V(0.007 * v, -0.002 * v, 0)))
      sweep(lid, 'Door pressing', f.seal, 0.00162, edge, 46)
    }
  }
  if (s > 0) {
    const mark = badgeArt()
    patch(lid, '426 roundel', mark, 24, 26, (u, v) =>
      surface(0.701 + 0.277 * (u - 0.5), 0.525 + 0.587 * (v - 0.5)).add(V(-0.0013, 0.0009, 0)),
    )
  }
  merge(lid)
  lid.position.copy(hinge.position).negate()
  hinge.add(lid)
  const rotation = new T.Group(),
    basket = new T.Group()
  rotation.name = 'Headlamp carrier'
  rotation.rotation.z = ANGLE
  basket.name = 'Twin headlight basket'
  lamps(basket, f, d, o, s)
  merge(basket)
  basket.position.copy(hinge.position).negate()
  rotation.add(basket)
  hinge.add(rotation)
  return (t: number) => {
    hinge.rotation.z = -ANGLE * t
  }
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: Merge) {
  const trim = createTrim(),
    optics = createOptics()
  const actuators = [1, -1].map((s) => {
    makeShell(body, f, trim, s)
    spoiler(body, f, s)
    const markers = grillePanel(body, f, trim, s)
    const move = makePod(car, f, trim, optics, s, merge)
    return { markers, move }
  })
  let open = 0,
    lit = false
  const popUp = (t: number) => {
    open = clamp(t)
    actuators.forEach(({ move }) => move(open))
    optics.power(lit, open)
  }
  const frontLights = (on: boolean) => {
    lit = on
    actuators.forEach(({ markers }) => markers(on))
    optics.power(lit, open)
  }
  popUp(0)
  frontLights(false)
  return { popUp, frontLights }
}
