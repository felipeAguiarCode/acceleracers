import * as T from 'three'
import { FRONT, skin } from './body'
import {
  V,
  PI,
  mix,
  clamp,
  smooth,
  bell,
  mat,
  patch,
  sweep,
  add,
  oval,
  tex,
  haloTexture,
  type Finish,
} from './geometry'

type Merge = (g: T.Group) => void
const AXIS = 0.644
const HINGE_X = FRONT + 0.059
function color(name: string, value: number, metal = 0.2, rough = 0.42) {
  const m = mat(value, metal, rough)
  m.name = name
  return m
}
const hardware = () => ({
  bumper: color('Charger • single loop bumper', 0xdeddd9, 0.845, 0.153),
  rubber: color('Bumper guard • rubber', 0x08080b, 0.08, 0.523),
  shell: color('Grille • inset', 0x84858a, 0.55, 0.365),
  trim: color('Grille • polished ribs', 0xd2d4d9, 0.56, 0.272),
  rib: color('Grille • vertical fins', 0x19191c, 0.29, 0.461),
  gasket: color('Headlamp • black surround', 0x0c0d10, 0.2, 0.51),
  steel: color('Headlamp • fasteners', 0x8c8b84, 0.58, 0.28),
  beading: color('Sealed beam • polished hoop', 0xefefea, 0.74, 0.21),
})
type Hardware = ReturnType<typeof hardware>

// Each hoop runs clockwise along half of the bumper, from the top seam under
// the bonnet to the flange where the lower apron bolts onto the bumper.
function contour(t: number, width: number, top: number, base: number, r: number, reach: number) {
  let y = 0,
    z = 0
  if (t <= 1) {
    z = t * (width - r)
    y = top
  } else if (t < 2) {
    const a = ((t - 1) * PI) / 2
    z = width - r + r * Math.sin(a)
    y = top - r + r * Math.cos(a)
  } else if (t <= 3) {
    z = width
    y = mix(top - r, base + r, t - 2)
  } else if (t < 4) {
    const a = ((t - 3) * PI) / 2
    z = width - r + r * Math.cos(a)
    y = base + r - r * Math.sin(a)
  } else {
    z = (5 - t) * (width - r)
    y = base
  }
  const d = z / width
  const lower = smooth(0.585, 0.475, y)
  const step = (1 - smooth(0.169, 0.185, z)) * smooth(0.488, 0.45, y)
  const k = smooth(0.681, 0.823, y)
  const turn = 0.041 * d * d + 0.021 * Math.pow(d, 12)
  return V(
    FRONT - reach + turn + 0.002 * step,
    y - 0.018 * d * d * k + 0.012 * d * d * lower + 0.02 * step,
    z,
  )
}
const jaw = (t: number) => contour(t, 0.916, 0.812, 0.455, 0.079, 0.066)
const valanceTop = (u: number) => jaw(5 - u)
function bumper(body: T.Group, f: Finish, h: Hardware, s: number) {
  const rows = [
    [0.916, 0.812, 0.455, 0.079, 0.066],
    [0.922, 0.825, 0.45, 0.068, 0.082],
    [0.922, 0.828, 0.448, 0.066, 0.097],
    [0.921, 0.828, 0.448, 0.064, 0.102],
    [0.919, 0.826, 0.449, 0.062, 0.108],
    [0.912, 0.821, 0.453, 0.06, 0.116],
    [0.906, 0.814, 0.462, 0.059, 0.123],
    [0.891, 0.794, 0.491, 0.052, 0.131],
    [0.884, 0.783, 0.509, 0.048, 0.1315],
    [0.881, 0.778, 0.517, 0.047, 0.129],
    [0.879, 0.775, 0.522, 0.045, 0.122],
    [0.879, 0.776, 0.523, 0.044, 0.111],
    [0.879, 0.776, 0.523, 0.044, 0.1],
    [0.878, 0.775, 0.524, 0.044, 0.098],
    [0.873, 0.767, 0.529, 0.043, 0.099],
    [0.86, 0.755, 0.536, 0.039, 0.072],
    [0.85, 0.751, 0.541, 0.034, 0.061],
    [0.845, 0.749, 0.543, 0.032, 0.058],
    [0.839, 0.746, 0.546, 0.031, 0.054],
  ] as const
  const ring = (t: number, i: number) => {
    const [w, y, b, r, x] = rows[i]
    const p = contour(t, w, y, b, r, x)
    p.x -= (i < 13 ? 0.0075 : 0) * smooth(0.604, 0.484, p.y)
    return p.setZ(s * p.z)
  }
  // The sheet steel at the leading seam is narrower at the crown than at the belt.
  const skinEdge = (t: number) => {
    if (t <= 1) {
      const z = t * 0.816
      return V(FRONT, 0.817 + 0.023 * (1 - t * t) + 0.01 * bell(z, 0, 0.038), s * z)
    }
    const y =
      t < 2
        ? 0.817 - 0.087 * (t - 1) ** 2
        : t < 3
          ? mix(0.73, 0.525, t - 2)
          : mix(0.525, 0.457, t - 3)
    return V(FRONT, y, s * skin(FRONT, y))
  }
  for (let section = 0; section < 5; section++) {
    const n = section === 0 ? 92 : section === 4 ? 116 : 22
    if (section !== 4) {
      patch(
        body,
        'Leading edge',
        f.paint,
        n,
        7,
        (u, v) => skinEdge(section + u).lerp(ring(section + u, 0), v),
        s > 0,
      )
      sweep(body, 'Bumper gasket', f.seal, 0.004, (t) => ring(section + t, 0), n)
    }
    for (const [a, b, m] of [
      [0, 1, h.rubber],
      [1, 12, h.bumper],
      [12, 13, f.seal],
      [13, 17, h.shell],
      [17, 18, h.rib],
    ] as const)
      patch(
        body,
        'Chrome loop',
        m,
        n,
        b - a,
        (u, v) => ring(section + u, a + Math.round(v * (b - a))),
        s > 0,
      )
    sweep(body, 'Opening outline', h.steel, 0.00265, (t) => ring(section + t, 11), n)
    patch(
      body,
      'Bumper reveal',
      h.gasket,
      n,
      4,
      (u, v) => {
        const p = ring(section + u, 18)
        return p.add(V(0.131 * v, 0, 0))
      },
      s > 0,
    )
  }
}
const gridX = (z: number) => FRONT - 0.055 + 0.034 * z * z
const grillePoint = (z: number, y: number, dx = 0) => V(gridX(z) + dx, y, z)
function sections(panel: T.Group, h: Hardware, s: number, door: boolean) {
  const inside = door ? 0.441 : 0.001
  const outside = door ? 0.831 : 0.428
  const face = (u: number, v: number, dx = 0) =>
    grillePoint(s * mix(inside, outside, u), mix(0.553, 0.736, v), dx)
  patch(panel, 'Grille shadow', h.gasket, 34, 4, (u, v) => face(u, v, door ? 0.006 : 0.032), s < 0)
  for (const b of [0, 1]) {
    patch(panel, 'Grille flange', h.rib, 18, 2, (u, v) => face(u, b, mix(0.006, -0.004, v)))
    patch(panel, 'Grille flange', h.rib, 18, 2, (u, v) => face(b, u, mix(0.006, -0.004, v)))
  }
  // Thin vertical blades allow the radiator screen to be seen through the centre.
  const count = door ? 23 : 25
  for (let i = 0; i <= count; i++) {
    const z = s * mix(inside, outside, i / count)
    const fin = add(
      panel,
      'Grille rib',
      new T.BoxGeometry(door ? 0.012 : 0.023, 0.181, 0.0025),
      h.rib,
      gridX(z) + (door ? 0.001 : 0.004),
      AXIS,
      z,
    )
    fin.rotation.y = -z * 0.052
  }
  for (const y of [0.596, 0.693, AXIS]) {
    sweep(
      panel,
      'Grille spine',
      h.rib,
      0.0018,
      (t) => grillePoint(s * mix(inside, outside, t), y, -0.002),
      17,
    )
  }
  // Twin small chrome outlines form one visual line right across both shutters.
  for (const side of [1, -1]) {
    const moulding = (t: number) => {
      const a = side === 1 ? t : 5 - t
      const p = contour(a, 0.826, AXIS + 0.084, AXIS + 0.008, 0.021, 0)
      const y = AXIS + side * (p.y - AXIS)
      return grillePoint(s * p.z, y, -0.009)
    }
    const a = door ? inside / (0.826 - 0.021) : 0
    const b = door ? 1 : outside / (0.826 - 0.021)
    for (const flank of [0, 1]) {
      sweep(
        panel,
        'Bright grille trim',
        h.trim,
        0.0033,
        (t) => {
          const u = mix(a, b, t)
          return moulding(flank ? 5 - u : u)
        },
        22,
      )
    }
    if (door) sweep(panel, 'Bright grille return', h.trim, 0.0033, (t) => moulding(1 + 3 * t), 31)
  }
}

// Hand-drawn enamel and die-cast scripts on two separate pieces of the grille.
function emblem(parent: T.Group, rt: boolean) {
  const m = color(rt ? 'R/T • front enamel' : 'Charger • grille script', 0xffffff, 0.28, 0.284)
  m.alphaTest = 0.37
  m.map = tex(rt ? 560 : 1060, 260, (c) => {
    const path = (d: string, fill: boolean = false) => {
      const p = new Path2D(d)
      c.lineCap = 'round'
      c.lineJoin = 'round'
      for (const [w, col] of [
        [38, '#090b0f'],
        [27, '#7e8285'],
        [19, '#fffdf7'],
        [11, '#d5ddec'],
      ] as const) {
        c.strokeStyle = col
        c.lineWidth = w
        c.stroke(p)
      }
      if (fill) {
        c.fillStyle = '#fa170d'
        c.fill(p)
      }
    }
    if (rt) {
      path(
        'M36 127L115 41H246Q320 43 260 94L225 97L241 127H176L158 98H130L104 127Z M160 81L182 57H219L197 81Z',
        true,
      )
      path('M332 220L390 155H337L361 130H517L492 155H447L389 220Z', true)
      path('M185 222L394 37')
    } else {
      c.setTransform(1, 0, -0.26, 1, 48, 0)
      path(
        'M130 124Q360 119 330 77Q297 32 153 56Q35 75 22 138Q7 190 147 186Q286 183 363 117L414 60L325 177Q440 61 421 121L396 161Q387 196 465 124Q517 74 527 116Q506 79 464 126Q407 211 503 151L536 106Q492 213 584 109L561 166L614 108L652 112L621 139Q672 98 726 116Q675 92 639 151Q617 192 692 153L733 107L667 202Q627 245 589 214Q650 176 788 124Q855 81 802 151L747 158Q754 100 823 111Q869 114 823 151Q752 203 893 110L872 162L932 104L976 108L943 156L1020 154',
      )
    }
  })
  const w = rt ? 0.09 : 0.139,
    z = rt ? 0.493 : 0.351
  patch(parent, m.name, m, 17, 7, (u, v) =>
    grillePoint(z + (u - 0.5) * w, 0.616 + (v - 0.5) * (rt ? 0.043 : 0.038), -0.013),
  )
}

// Rounded parking indicators with turned ribs, amber prism, chromed ring and
// the two fasteners at either side of the lens.
function turnSignal(
  body: T.Group,
  f: Finish,
  h: Hardware,
  s: number,
  lens: T.MeshStandardMaterial,
) {
  const lamp = new T.Group()
  lamp.name = s > 0 ? 'Front signal L' : 'Front signal R'
  lamp.position.set(FRONT - 0.06, 0.373, 0.705 * s)
  lamp.rotation.y = s * 0.081
  body.add(lamp)
  const disc = (m: T.Material, r: number, x: number) => {
    const part = add(lamp, 'Signal recess', new T.CylinderGeometry(r, r, 0.017, 54), m, x, 0, 0)
    part.rotation.z = PI / 2
  }
  const ring = (m: T.Material, r: number, w: number, x: number) => {
    const part = add(lamp, 'Signal • rim', new T.TorusGeometry(r, w, 7, 42), m, x, 0, 0)
    part.rotation.y = PI / 2
  }
  disc(f.paint, 0.079, 0.006)
  const backing = add(
    lamp,
    'Signal shroud',
    new T.CylinderGeometry(0.079, 0.072, 0.067, 52),
    f.paint,
    0.043,
    0,
    0,
  )
  backing.rotation.z = -PI / 2
  ring(f.paint, 0.071, 0.01, 0.003)
  disc(h.gasket, 0.066, 0.001)
  ring(h.bumper, 0.061, 0.0041, -0.009)
  disc(h.steel, 0.056, -0.003)
  oval(lamp, 'Amber indicator', lens, V(-0.012, 0, 0), 0.013, 0.049, 0.052, 36)
  for (const r of [0.014, 0.022, 0.03, 0.038, 0.044]) {
    ring(lens, r, 0.0016, -0.013 - 0.012 * Math.sqrt(1 - (r / 0.05) ** 2))
  }
  const centre = color('Indicator • bulb', 0xffac27, 0.26, 0.18)
  centre.emissive.setHex(0xa55300)
  oval(lamp, 'Amber bulb', centre, V(-0.022, 0, 0), 0.006, 0.012, 0.012, 20)
  for (const sign of [-1, 1]) {
    oval(lamp, 'Marker screw', f.chrome, V(-0.015, 0, sign * 0.054), 0.0038, 0.005, 0.005, 10)
  }
}
function apron(body: T.Group, guards: T.Group, f: Finish, h: Hardware, s: number) {
  const edge = (t: number) => {
    const p = valanceTop(t)
    p.x -= 0.0075
    return p.setZ(s * p.z)
  }
  const chin = (u: number, v: number) => {
    const z = u * 0.837
    const t = smooth(0.532, 0.596, z)
    const drop = 0.012 * smooth(0.777, 0.852, z)
    const x = FRONT - 0.068 - 0.032 * (1 - u * u) + v * 0.037
    const p = V(x, 0.389 - 0.088 * v + drop + 0.018 * smooth(0.77, 0.837, z), z * s)
    p.x += 0.021 * u ** 4
    return p.lerp(edge(u), t * (1 - v))
  }
  patch(body, 'Front valance', f.paint, 127, 20, chin, s > 0)
  patch(
    body,
    'Lower valance return',
    f.paint,
    88,
    4,
    (u, v) => chin(u, 1).add(V(0.163 * v, -0.012 * Math.sin(v * PI), 0)),
    s < 0,
  )
  patch(
    body,
    'Apron corner',
    f.paint,
    37,
    31,
    (u, v) => {
      const y = mix(0.457, 0.342, v)
      const p = V(FRONT, y, s * skin(FRONT, y))
      const q = chin(1, v)
      return q.lerp(p, u).add(V(-0.017 * Math.sin(u * PI) * v, 0, 0.008 * s * Math.sin(u * PI) * v))
    },
    s > 0,
  )
  const inlet = (u: number, v: number) => {
    const p = edge(u),
      q = chin(u, 0)
    return q.lerp(p, v)
  }
  patch(body, 'Air intake • lower seam', h.gasket, 53, 3, (u, v) =>
    inlet(0.71 * u, 0).add(V(0.119 * v, -0.008 * v, 0)),
  )
  patch(body, 'Air intake • under bumper', h.gasket, 53, 3, (u, v) =>
    inlet(0.71 * u, 1).add(V(0.119 * v, -0.008 * v, 0)),
  )
  patch(body, 'Air intake • screen', f.seal, 75, 5, (u, v) =>
    inlet(0.714 * u, v).add(V(0.047, -0.004, 0)),
  )
  for (let i = 1; i < 20; i++)
    sweep(body, 'Inlet fin', h.rib, 0.003, (t) => inlet((0.647 * i) / 20, t).add(V(0.024, 0, 0)), 6)
  for (const a of [0, 1])
    sweep(body, 'Inlet return', a ? h.rubber : f.paint, 0.0045, (t) => inlet(0.715 * t, a), 62)
  // Chrome bumper guards and rubber insert, deleted from the drag version.
  const guardShape = (u: number, v: number) => {
    const angle = u * 2 * PI
    const t = Math.sin(v * PI) ** 0.24
    const k = Math.cos(angle),
      l = Math.sin(angle)
    return V(
      FRONT - 0.106 - 0.014 * v + 0.029 * t * Math.sign(k) * Math.sqrt(Math.abs(k)),
      0.302 + 0.199 * v,
      s * (0.237 + 0.014 * t * Math.sign(l) * Math.sqrt(Math.abs(l))),
    )
  }
  patch(guards, 'Bumper guard', h.bumper, 30, 19, guardShape)
  sweep(
    guards,
    'Rubber impact strip',
    h.rubber,
    0.007,
    (t) => guardShape(0.5, 0.095 + 0.774 * t),
    29,
  )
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

function createOptics() {
  const low = sealedBeam(true),
    high = sealedBeam(false)
  const lens = color('Amber parking lamps', 0xd56812, 0.19, 0.257)
  lens.emissive.setHex(0xff6704)
  lens.map = tex(70, 46, (c) => {
    c.fillStyle = '#ffc575'
    c.fillRect(0, 0, 70, 46)
    for (let i = 0; i < 70; i += 3)
      for (let j = 0; j < 46; j += 3) {
        c.fillStyle = '#fffeddfa'
        c.fillRect(i, j, 2, 2)
        c.fillStyle = '#624735ab'
        c.fillRect(i, j, 1, 1)
      }
  })
  const falloff = haloTexture()
  const glow = (light: number) =>
    new T.SpriteMaterial({
      map: falloff,
      color: light,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  const lowSprite = glow(0xffe4b5),
    highSprite = glow(0xffedcf)
  return {
    low,
    high,
    lens,
    lowSprite,
    highSprite,
    power: (dim: boolean, bright: boolean, park: boolean, opening: number) => {
      const a = dim || bright ? smooth(0.25, 0.95, opening) : 0
      const b = bright ? smooth(0.25, 0.95, opening) : 0
      low.emissiveIntensity = 0.022 + 3.15 * a
      high.emissiveIntensity = 0.016 + 3.5 * b
      lens.emissiveIntensity = dim || bright || park ? 1.6 : 0.138
      lowSprite.opacity = 0.38 * a
      highSprite.opacity = 0.45 * b
    },
  }
}
type Optics = ReturnType<typeof createOptics>
function headlamps(body: T.Group, car: T.Group, f: Finish, h: Hardware, o: Optics, s: number) {
  const lensX = FRONT - 0.016
  const backingX = lensX + 0.021
  const y = AXIS - 0.002
  // The opening has a separate metal bucket and independently powered sealed
  // beams. The lenses stay fixed when the headlamp door rotates up and back.
  add(
    body,
    'Headlight backplate',
    new T.BoxGeometry(0.015, 0.229, 0.852),
    h.gasket,
    backingX,
    y,
    s * 0.426,
  )
  for (const side of [-1, 1]) {
    const z = s * (0.642 + 0.086 * side)
    const ring = (m: T.Material, r: number, w: number, x: number) => {
      const torus = add(body, 'Headlight rim', new T.TorusGeometry(r, w, 8, 56), m, x, y, z)
      torus.rotation.y = -PI / 2
    }
    const lens = side === 1 ? o.low : o.high
    const base = add(
      body,
      'Beam adjuster',
      new T.CylinderGeometry(0.08, 0.081, 0.019, 46),
      h.rib,
      lensX + 0.011,
      y,
      z,
    )
    base.rotation.z = PI / 2
    const dome = patch(body, 'Sealed beam', lens, 54, 12, (u, v) => {
      const a = 2 * PI * u
      return V(
        lensX - 0.013 * (1 - v * v),
        y + 0.0683 * v * Math.sin(a),
        z + 0.0683 * v * Math.cos(a),
      )
    })
    const { position, uv } = dome.geometry.attributes
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, 0.5 + (position.getZ(i) - z) / 0.137, 0.5 + (position.getY(i) - y) / 0.137)
    ring(h.beading, 0.0696, 0.0032, lensX)
    ring(f.seal, 0.0734, 0.0017, lensX + 0.001)
    ring(h.steel, 0.0756, 0.0016, lensX + 0.003)
    for (let i = 0; i < 3; i++) {
      const a = (2 * PI * i) / 3 + PI / 2
      oval(
        body,
        'Lamp adjuster screw',
        f.chrome,
        V(lensX, y + 0.077 * Math.sin(a), z + 0.077 * Math.cos(a)),
        0.003,
        0.004,
        0.004,
        10,
      )
    }
    const lamp = new T.Sprite(side === 1 ? o.lowSprite : o.highSprite)
    lamp.position.set(FRONT - 0.069, y, z)
    const size = side === 1 ? 0.413 : 0.425
    lamp.scale.set(size, size, 1)
    lamp.name = 'Light flare'
    car.add(lamp)
  }
}

function makeDoor(car: T.Group, h: Hardware, s: number, merge: Merge) {
  const hinge = new T.Group()
  hinge.name = s > 0 ? 'Headlamp_L' : 'Headlamp_R'
  hinge.position.set(HINGE_X, AXIS, s * 0.638)
  const mask = new T.Group()
  mask.name = 'Retractable grille panel'
  sections(mask, h, s, true)
  if (s > 0) emblem(mask, true)
  merge(mask)
  mask.position.copy(hinge.position).negate()
  hinge.add(mask)
  car.add(hinge)
  return hinge
}

export function createNose(body: T.Group, car: T.Group, f: Finish, merge: Merge) {
  const h = hardware(),
    o = createOptics()
  const guards = new T.Group()
  guards.name = 'Chrome bumper guards'
  const doors = [1, -1].map((s) => {
    bumper(body, f, h, s)
    apron(body, guards, f, h, s)
    turnSignal(body, f, h, s, o.lens)
    sections(body, h, s, false)
    headlamps(body, car, f, h, o, s)
    return makeDoor(car, h, s, merge)
  })
  emblem(body, false)
  merge(guards)
  car.add(guards)
  let open = 0,
    movie = false,
    low = false,
    high = false,
    fog = false
  function refresh() {
    o.power(low, high, fog, movie ? 1 : open)
  }
  const popUp = (t: number) => {
    open = clamp(t)
    for (const hinge of doors) {
      hinge.rotation.z = -PI * 0.5 * open
      hinge.position.y = AXIS + 0.033 * open
    }
    refresh()
  }
  const frontLights = (on: boolean, bright = false, park = false) => {
    low = on
    high = bright
    fog = park
    refresh()
  }
  const setMovie = (on: boolean) => {
    movie = on
    guards.visible = !movie
    for (const door of doors) door.visible = !movie
    h.shell.color.setHex(on ? 0x070709 : 0x84858a)
    h.trim.color.setHex(on ? 0x121317 : 0xd2d4d9)
    h.trim.metalness = on ? 0.14 : 0.56
    h.trim.roughness = on ? 0.56 : 0.272
    refresh()
  }
  popUp(0)
  setMovie(false)
  return { popUp, frontLights, setMovie }
}
