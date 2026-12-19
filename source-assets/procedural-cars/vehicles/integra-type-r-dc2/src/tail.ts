import * as T from 'three'
import { REAR, skin } from './body'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  patch,
  mat,
  tex,
  spline,
  smooth,
  mix,
  clamp,
  oval,
  haloTexture,
  type Finish,
  type XYZ,
} from './geometry'

function rounded(parent: T.Group, name: string, m: T.Material, p: XYZ, d: XYZ, r: number) {
  const [dx, dy, dz] = d
  const shape = new T.Shape()
  const w = dz / 2 - r,
    h = dy / 2 - r
  for (let i = 0; i < 4; i++)
    shape.absarc(i === 0 || i === 3 ? w : -w, i < 2 ? h : -h, r, i * PI * 0.5, (i + 1) * PI * 0.5, false)
  const bevel = Math.min(r * 0.29, dx * 0.2)
  const mesh = add(
    parent,
    name,
    new T.ExtrudeGeometry(shape, {
      depth: dx,
      curveSegments: 4,
      bevelSegments: 2,
      bevelThickness: bevel,
      bevelSize: bevel,
    }),
    m,
    ...p,
  )
  mesh.rotation.y = PI / 2
  mesh.position.x -= dx / 2
  return mesh
}
function mapped(map: T.Texture, metal = 0.07, rough = 0.4) {
  const m = mat(0xffffff, metal, rough)
  m.map = map
  return m
}

// Height and rearward reach, from the lower lip to the top of the hatch.
const SECTION = [
  [0.202, 2.121],
  [0.209, 2.146],
  [0.228, 2.16],
  [0.239, 2.165],
  [0.247, 2.17],
  [0.285, 2.181],
  [0.361, 2.194],
  [0.439, 2.204],
  [0.471, 2.207],
  [0.488, 2.205],
  [0.502, 2.198],
  [0.515, 2.185],
  [0.53, 2.153],
  [0.544, 2.131],
  [0.554, 2.121],
  [0.569, 2.116],
  [0.573, 2.114],
  [0.578, 2.117],
  [0.633, 2.123],
  [0.711, 2.124],
  [0.769, 2.121],
  [0.842, 2.116],
  [0.876, 2.109],
  [0.901, 2.096],
  [0.924, 2.074],
  [0.933, 2.054],
  [0.936, 2.032],
]
const TOP = 0.936
const HATCH_SEAM = 0.637
const Y_MIN = 0.202
const INNER = 0.184
const OVERHANG = 0.57
const crown = (z: number) => TOP + 0.016 * (1 - (z / 0.714) ** 2)
function cubic(t: number, a: number, b: number, c: number, d: number) {
  return a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t ** 2 * (1 - t) + d * t ** 3
}
// s is transverse distance from the centre until the transition to the round corner.
function endPoint(s: number, h: number, side: number, offset = 0) {
  const width = skin(REAR, h)
  const end = spline(SECTION, h)
  const turn = clamp((s - OVERHANG) / (1 - OVERHANG))
  const z =
    s <= OVERHANG ? s : cubic(turn, OVERHANG, Math.min(0.754, width - 0.051), width - 0.006, width)
  const x =
    s <= OVERHANG
      ? end - 0.013 * (s / OVERHANG) ** 2
      : cubic(turn, end - 0.013, end - 0.022, REAR + 0.62 * (end - REAR), REAR)
  const r = turn ** 1.55 * 1.52 + 0.051 * Math.min(1, s / OVERHANG)
  const heightAdjust = smooth(0.819, TOP, h) * (crown(z) - TOP)
  const arch = side < 0 ? 0.036 * smooth(0.081, 0.018, Math.abs(z - 0.437)) : 0
  const cutout = 0.014 * smooth(0.68, 0.557, s)
  const y = h + heightAdjust + (arch + cutout) * smooth(0.303, 0.202, h)
  const corner = Math.hypot(Math.max(s - 0.219, 0), Math.max(h - 0.407, 0))
  const inTag = smooth(0.042, 0.021, corner) * smooth(0.261, 0.295, h)
  const inlet = 0.601 - 0.054 * smooth(0.245, 0.307, h)
  const slot = smooth(inlet + 0.028, inlet, s) * smooth(0.231, 0.267, h) * smooth(0.316, 0.29, h)
  const depth = Math.max(slot * 0.078, inTag * Math.max(0, x - 2.128))
  const crease = smooth(0.0037, 0.0007, Math.abs(h - 0.722)) * smooth(0.181, 0.167, s)
  return V(x - depth - 0.004 * crease + offset * Math.cos(r), y, side * (z + offset * Math.sin(r)))
}
function shell(g: T.Group, f: Finish) {
  const rows = SECTION.flatMap(([a], i) => {
    const b = SECTION[i + 1]?.[0]
    if (!b) return [a]
    const n = Math.max(2, Math.ceil((b - a) / (a < 0.45 ? 0.0045 : 0.008)))
    return Array.from({ length: n }, (_, k) => mix(a, b, k / n))
  })
  for (const s of [-1, 1]) {
    patch(
      g,
      'Rear fascia and bumper',
      f.paint,
      164,
      rows.length - 1,
      (u, v) => endPoint(u, rows[Math.round(v * (rows.length - 1))], s),
      s > 0,
    )
    patch(
      g,
      'Hatch lip',
      f.paint,
      100,
      16,
      (u, v) => {
        const p = endPoint(u, TOP, s)
        const z = mix(s * 0.714 * u, p.z, v)
        return V(mix(REAR, p.x, v), crown(z), z)
      },
      s < 0,
    )
    patch(
      g,
      'Body flange',
      f.paint,
      2,
      132,
      (u, v) => {
        const h = mix(Y_MIN, 0.9355, 1 - (1 - v) ** 1.45)
        return V(REAR + 0.014 * (u - 0.5), h, s * (skin(REAR, h) - 0.0017))
      },
      s < 0,
    )
    patch(
      g,
      'Bumper underside',
      f.dark,
      142,
      10,
      (u, v) => {
        const p = endPoint(u, Y_MIN, s)
        return V(
          mix(p.x, REAR, v),
          mix(p.y, 0.202, v) - 0.007 * Math.sin(PI * v),
          mix(p.z, s * 0.756 * u, v),
        )
      },
      s > 0,
    )
    sweep(g, 'Rear bumper joint', f.seal, 0.00198, (t) => endPoint(t, 0.571, s, 0.0006), 121)
    sweep(g, 'Rear quarter joint', f.seal, 0.002, (t) =>
      endPoint(0.952 - 0.062 * t, 0.571 + 0.076 * t, s, 0.0007),
    )
    const deck = endPoint(HATCH_SEAM, TOP, s)
    sweep(g, 'Rear hatch joint', f.seal, 0.00185, (t) => V(mix(REAR, deck.x, t), crown(deck.z), deck.z))
    sweep(
      g,
      'Rear hatch joint',
      f.seal,
      0.00185,
      (t) => endPoint(HATCH_SEAM, mix(TOP, 0.797, t), s, 0.0006),
      65,
    )
    sweep(g, 'Rear hatch joint', f.seal, 0.0022, (t) => endPoint(INNER * t, 0.722, s, 0.005), 25)
    patch(g, 'Hatch release', f.seal, 23, 5, (u, v) =>
      endPoint(u * (0.051 + 0.027 * v), 0.709 + 0.013 * v, s, 0.0024),
    )
    sweep(g, 'Handle bevel', f.paint, 0.0022, (t) =>
      endPoint(0.05 + 0.026 * t, 0.707 + 0.012 * t, s, 0.001),
    )
    // Deep horizontal vent just above the valance, interrupted at the centre by the number plate.
    patch(
      g,
      'Rear valance vent',
      f.seal,
      72,
      11,
      (u, v) => {
        const w = 0.579 - 0.059 * (1 - Math.sqrt(1 - v * v))
        return V(2.143 - 0.011 * u * u, 0.27 + 0.034 * v + 0.0015 * u * u, s * w * u)
      },
      s > 0,
    )
    for (const t of [0.29, 0.475])
      rounded(g, 'Vent spacer', f.dark, [2.147, 0.285, s * t], [0.012, 0.036, 0.007], 0.001)
  }
  oval(g, 'Spare wheel tub', f.dark, V(1.742, 0.224, 0), 0.338, 0.053, 0.361, 44)
  for (const s of [1, -1]) {
    sweep(g, 'Rear control arm', f.dark, 0.021, (t) =>
      V(1.38 - 0.079 * t, 0.172 + 0.065 * t, s * (0.134 + 0.464 * t)),
    )
  }
  trace(g, 'Towing loop', f.paint, 0.007, [
    V(2.017, 0.214, -0.017),
    V(2.027, 0.17, -0.02),
    V(2.025, 0.149, 0.007),
    V(2.018, 0.204, 0.017),
  ])
}

// Fluted Koito optics. Each twin-bulb red lens carries a separate light map.
function optics(name: string, kind: 'stop' | 'clear' | 'amber') {
  const red = kind === 'stop',
    amber = kind === 'amber',
    w = red ? 1280 : 320,
    h = 264
  const centers = red ? [385, 750] : [160]
  const image = tex(w, h, (c) => {
    c.fillStyle = red ? '#85000c' : amber ? '#b43500' : '#c6c0bd'
    c.fillRect(0, 0, w, h)
    for (const x of centers) {
      c.save()
      c.translate(x, h * 0.49)
      c.scale(red ? 1.52 : 1, 1)
      const radial = c.createRadialGradient(0, 0, 1, 0, 0, 158)
      const colors = red
        ? ['#ffaea2', '#e92a2e', '#a30815', '#b31321', '#640007', '#870114']
        : amber
          ? ['#ffcf76', '#f98900', '#e36100', '#bd3601', '#9b2200', '#661103']
          : ['#ffffff', '#e0e2e4', '#bcbec3', '#c3c1c5', '#7e7273', '#443639']
      colors.forEach((color, i) => radial.addColorStop([0, 0.24, 0.48, 0.68, 0.84, 1][i], color))
      c.fillStyle = radial
      c.beginPath()
      c.arc(0, 0, 158, 0, PI * 2)
      c.fill()
      c.lineWidth = 2
      for (let r = 5; r < 125; r += 4) {
        c.strokeStyle = r % 8 === 1 ? '#ffffff2d' : '#09001724'
        c.beginPath()
        c.arc(0, 0, r, 0, 2 * PI)
        c.stroke()
      }
      c.restore()
    }
    const shade = c.createLinearGradient(0, 0, 0, h)
    for (const [point, color] of [
      [0, '#080300ee'],
      [0.086, '#1606143e'],
      [0.125, '#ffffff3f'],
      [0.28, '#12040415'],
      [0.71, '#0e00083d'],
      [0.876, '#ffedea28'],
      [0.94, '#16000064'],
      [1, '#110708de'],
    ] as const)
      shade.addColorStop(point, color)
    c.fillStyle = shade
    c.fillRect(0, 0, w, h)
    for (let x = 2; x <= w; x += red ? 6 : 9) {
      c.fillStyle = red ? '#2110164b' : '#130c1258'
      c.fillRect(x, 0, 2, h)
      c.fillStyle = red ? '#ffab9940' : '#fffff055'
      c.fillRect(x + 2, 0, 1.4, h)
    }
    for (let y = 2; y <= h; y += red ? 8 : 18) {
      c.fillStyle = '#00000037'
      c.fillRect(0, y, w, 1.7)
      c.fillStyle = '#ffffff27'
      c.fillRect(0, y + 2, w, 1.4)
    }
    if (red) {
      c.fillStyle = '#76010290'
      c.fillRect(674, 61, 143, 137)
      for (let y = 72; y < 196; y += 7) {
        c.fillStyle = '#ff9b9152'
        c.fillRect(676, y, 138, 2)
      }
    }
  })
  const material = mapped(image, 0.155, 0.224)
  material.name = name
  if (!red) {
    material.emissiveMap = image
    material.emissive.setHex(amber ? 0x816757 : 0x747474)
  }
  if (red) {
    material.emissiveMap = tex(w, h, (c) => {
      c.fillStyle = '#110000'
      c.fillRect(0, 0, w, h)
      for (const x of centers) {
        const g = c.createRadialGradient(x, 124, 12, x, 124, 157)
        g.addColorStop(0, '#ffaa6e')
        g.addColorStop(0.18, '#ff7048')
        g.addColorStop(0.5, '#f51905')
        g.addColorStop(0.79, '#c30002ae')
        g.addColorStop(1, '#a4010300')
        c.fillStyle = g
        c.fillRect(x - 157, 0, 314, h)
      }
      c.fillStyle = '#3702004f'
      for (let y = 5; y < h; y += 15) c.fillRect(0, y, w, 3)
    })
    material.emissive.setHex(0xff4f25)
  }
  return material
}
const bevel = (q: number) => 1 - Math.sqrt(Math.max(0, 1 - clamp(q) ** 2))
function tailLights(root: T.Group, f: Finish) {
  const ruby = optics('DC2 tail lamps', 'stop')
  const clear = optics('Reverse lamps', 'clear')
  const amber = optics('Rear indicators', 'amber')
  const seal = mat(0x270509, 0.232, 0.301)
  seal.name = 'Tail lamp seal'
  const flare = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1408,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const s of [1, -1]) {
    const bounds = (v: number) => {
      const inner = INNER + 0.052 * bevel((v - 0.51) / 0.49) + 0.043 * bevel(1 - v / 0.38)
      const outer = 0.927 - 0.043 * v - 0.193 * bevel((v - 0.26) / 0.74) - 0.014 * bevel(1 - v / 0.064)
      return [inner, outer]
    }
    const lens = (u: number, v: number, d = 0) => {
      const [inner, outer] = bounds(v)
      const h = mix(0.651 - 0.008 * u, 0.786 + 0.024 * Math.sin(PI * u * 0.678), v)
      const p = endPoint(
        mix(inner, outer, u),
        h,
        s,
        0.0082 + d + 0.005 * Math.sin(PI * u) * Math.sin(PI * v),
      )
      return p
    }
    const rows = (u: number) => 0.5 * (1 - Math.cos(PI * u))
    const cluster = patch(root, 'Swept tail lamp', ruby, 96, 38, (u, v) => lens(u, rows(v)), s > 0)
    const uv = cluster.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, rows(uv.getY(i)))
    for (const e of [0, 1]) {
      patch(root, 'Dark lamp housing', seal, 70, 3, (u, v) => lens(u, e, mix(-0.011, 0.0006, v)))
      patch(root, 'Dark lamp housing', seal, 47, 3, (u, v) => lens(e, rows(u), mix(-0.011, 0.0006, v)))
      sweep(root, 'Rear lamp rim', f.seal, 0.0035, (u) => lens(u, e, -0.0027), 86)
      sweep(root, 'Rear lamp rim', f.seal, 0.0035, (u) => lens(e, rows(u), -0.0027), 67)
      sweep(root, 'Rear lamp edge', seal, 0.0021, (u) => lens(u, e), 72)
      sweep(root, 'Rear lamp edge', seal, 0.0021, (u) => lens(e, rows(u)), 67)
    }
    for (const isTurn of [false, true]) {
      const face = (u: number, v: number, d = 0) => {
        const q = 2 * v - 1
        const inset = bevel((Math.abs(q) - 0.228) / 0.772)

        const t = (isTurn ? 0.495 : 0.485) + q * (isTurn ? 0.353 : 0.315)
        const [inner, outer] = bounds(t)
        const a =
          ((isTurn ? 0.71 : 0.28) + (u - 0.5) * (isTurn ? 0.181 : 0.13) * (1 - 0.59 * inset) - inner) /
          (outer - inner)
        return lens(a, t, 0.0031 + d - 0.0013 * ((2 * u - 1) ** 2 + q * q))
      }
      patch(
        root,
        isTurn ? 'Amber corner' : 'Reversing light',
        isTurn ? amber : clear,
        29,
        23,
        (u, v) => face(u, v),
        s > 0,
      )
      for (const e of [0, 1]) {
        sweep(root, 'Lamp divider', seal, 0.0012, (u) => face(u, e), 20)
        sweep(root, 'Lamp divider', seal, 0.0012, (u) => face(e, rows(u)), 33)
      }
    }
    for (const u of [0.302, 0.586]) {
      const halo = new T.Sprite(flare)
      halo.position.copy(lens(u, 0.51, 0.019))
      halo.scale.set(0.222, 0.184, 1)
      root.add(halo)
    }
  }
  return (brake: boolean, on: boolean) => {
    ruby.emissiveIntensity = brake ? 3.56 : on ? 1.07 : 0.013
    flare.opacity = brake ? 0.63 : on ? 0.174 : 0
  }
}

function cutout(texture: T.Texture, name: string) {
  const m = mapped(texture, 0.193, 0.273)
  m.name = name
  m.alphaTest = 0.29
  m.transparent = true
  m.emissiveMap = texture
  m.emissive.setHex(0x686868)
  return m
}
export function redH() {
  return cutout(
    tex(496, 400, (c) => {
      const silver = c.createLinearGradient(0, 0, 0, 400)
      for (const [t, color] of [
        [0, '#e8edf2'],
        [0.17, '#fafafa'],
        [0.5, '#bbbaba'],
        [0.58, '#616979'],
        [0.69, '#f4f6fa'],
        [1, '#b6b9bf'],
      ] as const)
        silver.addColorStop(t, color)
      const enamel = c.createLinearGradient(0, 0, 0, 400)
      enamel.addColorStop(0, '#88030b')
      enamel.addColorStop(0.47, '#da040d')
      enamel.addColorStop(1, '#85010a')
      const rim = new Path2D(
        'M248 14Q416 14 448 28C485 43 488 85 480 189S463 344 440 364Q414 386 248 386Q82 386 56 364C33 344 24 293 16 189S11 43 48 28Q80 14 248 14Z',
      )
      c.fillStyle = enamel
      c.fill(rim)
      c.strokeStyle = '#120813'
      c.lineWidth = 26
      c.stroke(rim)
      c.strokeStyle = silver
      c.lineWidth = 20
      c.stroke(rim)
      const crest = new Path2D(
        'M82 23L130 23L159 157Q166 188 198 188L298 188Q330 188 337 157L366 23L414 23L396 376L329 379L319 290Q316 256 277 255L219 255Q180 256 177 290L167 379L100 376Z',
      )
      c.strokeStyle = '#36131a'
      c.lineWidth = 6
      c.stroke(crest)
      c.fillStyle = silver
      c.fill(crest)
      c.strokeStyle = '#ffffffa6'
      c.lineWidth = 3
      c.stroke(crest)
    }),
    'Honda • red H',
  )
}
export function typeR() {
  return cutout(
    tex(1088, 320, (c) => {
      c.lineJoin = 'round'
      // Outline lettering keeps the italic marque legible on light and dark paint.
      const mark = (path: string, fill: string) => {
        const p = new Path2D(path)
        c.strokeStyle = '#eceeed'
        c.lineWidth = 20
        c.stroke(p)
        c.strokeStyle = '#080808'
        c.lineWidth = 12
        c.stroke(p)
        c.fillStyle = fill
        c.fill(p, 'evenodd')
      }
      const R =
        'M660 30L913 13Q1042 6 1033 77Q1028 130 872 147L1071 273L953 304L775 161L750 161L706 279L618 279L680 106L779 100Q930 90 923 64Q917 55 791 65L756 96L704 93Z'
      mark(R, '#d60a1c')
      mark('M18 144H167V177H111V236H69V177H18Z', 'white')
      mark('M174 144H225L252 175L285 144H331L275 204V236H229V203Z', 'white')
      mark(
        'M338 144H443Q480 144 480 180Q480 212 443 212H381V236H338ZM381 171V186H428Q439 186 439 178Q439 171 428 171Z',
        'white',
      )
      mark('M493 144H625V168H536V179H617V201H536V212H625V236H493Z', 'white')
      c.setTransform(1.6, 0, -0.17, 1, 30, 0)
      c.font = '900 69px Arial,sans-serif'
      c.textBaseline = 'alphabetic'
      const legends = 'INTEGRA'
      for (let i = 0; i < legends.length; i++) {
        const x = [7, 43, 102, 162, 221, 285, 348][i]
        c.lineWidth = 10
        c.strokeStyle = '#efefef'
        c.strokeText(legends[i], x, 116)
        c.lineWidth = 4
        c.strokeStyle = '#0c0d11'
        c.strokeText(legends[i], x, 116)
        c.fillStyle = '#101014'
        c.fillText(legends[i], x, 116)
      }
    }),
    'Integra Type R',
  )
}

export function numberPlate() {
  const canvas = tex(990, 495, (c) => {
    c.fillStyle = '#f6f5ec'
    c.fillRect(0, 0, 990, 495)
    c.strokeStyle = '#c0c0bd'
    c.lineWidth = 5
    c.strokeRect(8, 8, 974, 479)
    c.fillStyle = c.strokeStyle = '#144331'
    c.lineWidth = 10
    c.stroke(
      new Path2D(
        'M287 40h61v35h-61ZM263 91h44v45h-44ZM324 91h44v45h-44ZM399 32Q405 108 386 135M437 38V126M478 32V141',
      ),
    )
    c.font = 'bold 137px Arial,sans-serif'
    c.fillText('500', 519, 138)
    c.lineWidth = 16
    c.stroke(
      new Path2D(
        'M43 297Q112 285 165 285M115 249L118 338C118 372 78 364 78 335C78 306 120 306 120 350Q120 393 79 411',
      ),
    )
    c.save()
    c.translate(178, 437)
    c.scale(0.78, 1.07)
    c.font = 'bold 337px Arial,sans-serif'
    for (const [i, x] of [0, 195, 550, 745].entries()) c.fillText('1998'[i], x, 0)
    c.fillRect(410, -149, 100, 25)
    c.restore()
  })
  const m = mapped(canvas, 0.088, 0.446)
  m.name = 'Shinagawa 500 • 19-98'
  m.emissiveMap = canvas
  m.emissive.setHex(0xffedcf)
  m.emissiveIntensity = 0.141
  return m
}
function plate(g: T.Group, f: Finish) {
  const sign = numberPlate()
  rounded(g, 'Recessed tag frame', f.dark, [2.14, 0.352, 0], [0.014, 0.17, 0.335], 0.008)
  rounded(g, 'Number plate rim', f.chrome, [2.15, 0.352, 0], [0.008, 0.166, 0.33], 0.006)
  patch(g, 'Licence plate', sign, 6, 6, (u, v) => V(2.156, 0.352 + 0.163 * (v - 0.5), (0.5 - u) * 0.329))
  for (const s of [1, -1]) {
    rounded(g, 'Plate lamp', f.dark, [2.147, 0.432, 0.181 * s], [0.028, 0.012, 0.048], 0.003)
    rounded(g, 'Tag light', f.chrome, [2.151, 0.425, 0.181 * s], [0.017, 0.004, 0.034], 0.0016)
    rounded(g, 'Plate support', f.paint, [2.146, 0.269, 0.132 * s], [0.032, 0.017, 0.022], 0.003)
    const z = s * 0.105
    if (s > 0)
      add(
        g,
        'Registration seal',
        new T.CylinderGeometry(0.011, 0.011, 0.006, 26),
        f.chrome,
        2.159,
        0.405,
        z,
      ).rotation.z = PI / 2
    add(
      g,
      'Plate bolt',
      new T.CylinderGeometry(0.006, 0.006, 0.007, 12),
      f.chrome,
      2.161,
      0.405,
      z,
    ).rotation.z = PI / 2
    add(g, 'Bolt recess', new T.BoxGeometry(0.001, 0.0013, 0.007), f.dark, 2.165, 0.405, z).rotation.x =
      0.32
  }
  return (on: boolean) => {
    sign.emissiveIntensity = on ? 0.335 : 0.02
  }
}
function badges(g: T.Group, f: Finish) {
  const H = redH()
  patch(g, 'Rear Honda emblem', H, 28, 18, (u, v) => {
    const z = 0.081 * (0.5 - u)
    const p = endPoint(Math.abs(z), 0.82 + 0.066 * (v - 0.5), z < 0 ? -1 : 1, 0.0031)
    p.x += 0.0028 * Math.sin(PI * u) * Math.sin(PI * v)
    return p
  })
  const mark = typeR()
  patch(g, 'Rear Type R decal', mark, 48, 13, (u, v) =>
    endPoint(0.501 + 0.169 * u, 0.582 + 0.049 * v, -1, 0.0021),
  )
  const lock = endPoint(0.133, 0.668, -1, 0.0005)
  for (const [r, metal, x] of [
    [0.017, f.dark, 0.001],
    [0.013, f.chrome, 0.003],
    [0.008, mat(0x9a9996, 0.55, 0.34), 0.004],
  ] as const) {
    add(
      g,
      'Hatch lock',
      new T.CylinderGeometry(r, r, 0.005, 32),
      metal,
      lock.x + x,
      lock.y,
      lock.z,
    ).rotation.z = PI / 2
  }
  add(g, 'Key slot', new T.BoxGeometry(0.001, 0.0105, 0.0025), f.seal, lock.x + 0.0066, lock.y, lock.z)
  const stamp = cutout(
    tex(1104, 146, (c) => {
      c.setTransform(1.8, 0, -0.2, 1, 15, 0)
      c.font = '900 126px Arial,sans-serif'
      c.lineWidth = 3
      const name = 'INTEGRA'
      const light = c.createLinearGradient(0, 9, 0, 120)
      light.addColorStop(0, '#fafafa')
      light.addColorStop(0.44, '#888991')
      light.addColorStop(0.58, '#b9bcc0')
      light.addColorStop(0.95, '#d7d7da')
      c.fillStyle = light
      c.strokeStyle = '#ffffff'
      c.strokeText(name, 1, 123, 600)
      c.strokeStyle = '#404044'
      c.strokeText(name, 0, 119, 600)
      c.fillText(name, 0, 119, 600)
    }),
    'Integra • bumper lettering',
  )
  patch(g, 'Stamped INTEGRA script', stamp, 48, 13, (u, v) =>
    endPoint(0.432 + 0.24 * u, 0.43 + 0.032 * v, -1, 0.0022),
  )
}

function exhaust(g: T.Group, f: Finish) {
  const stainless = mat(0x8b908d, 0.81, 0.306)
  const skin = mat(0x61605e, 0.72, 0.433)
  const carbon = mat(0x050404, 0.015, 0.93)
  skin.name = 'Silencer shell'
  stainless.name = 'Stainless exhaust tip'
  carbon.name = 'Exhaust bore'
  const pipe = (m: T.Material, r: number, x: number, x1: number, y: number, z: number, open = false) => {
    const part = add(
      g,
      'Exhaust',
      new T.CylinderGeometry(r, r, x1 - x, 40, 1, open),
      m,
      (x + x1) * 0.5,
      y,
      z,
    )
    part.rotation.z = PI / 2
    return part
  }
  const z = -0.437
  trace(g, 'Exhaust pipe', skin, 0.027, [
    V(1.29, 0.207, -0.082),
    V(1.453, 0.221, -0.13),
    V(1.554, 0.214, -0.348),
    V(1.679, 0.207, z),
  ])
  const can = pipe(skin, 0.071, 1.629, 2.004, 0.197, z)
  can.scale.z = 1.62
  for (const x of [1.636, 1.714, 1.944, 1.999]) {
    const band = pipe(stainless, 0.073, x - 0.004, x + 0.004, 0.197, z)
    band.scale.z = 1.624
  }
  pipe(stainless, 0.046, 2.001, 2.202, 0.184, z, true)
  pipe(carbon, 0.0424, 2, 2.202, 0.184, z, true)
  pipe(carbon, 0.0424, 2.001, 2.015, 0.184, z)
  add(
    g,
    'Rolled tip rim',
    new T.TorusGeometry(0.0441, 0.0023, 11, 48),
    f.chrome,
    2.202,
    0.184,
    z,
  ).rotation.y = PI / 2
  trace(g, 'Muffler bracket', skin, 0.006, [
    V(1.957, 0.289, -0.594),
    V(1.955, 0.187, -0.579),
    V(1.956, 0.19, -0.529),
  ])
}
export function createTail(body: T.Group, f: Finish) {
  shell(body, f)
  badges(body, f)
  exhaust(body, f)
  const illuminate = plate(body, f)
  const power = tailLights(body, f)
  return (brake: boolean, on: boolean) => {
    power(brake, on)
    illuminate(on)
  }
}

// End plate profiles in height, front x, rear x, inner z, outer z.
// The pylon curves inwards towards the swept aerofoil.
const PYLON = [
  [0.929, 1.748, 1.977, 0.594, 0.666],
  [0.938, 1.706, 1.99, 0.579, 0.682],
  [0.943, 1.701, 1.993, 0.578, 0.686],
  [0.949, 1.709, 1.995, 0.582, 0.688],
  [0.96, 1.73, 1.999, 0.588, 0.688],
  [0.988, 1.764, 2.009, 0.601, 0.681],
  [1.023, 1.797, 2.02, 0.592, 0.665],
  [1.064, 1.835, 2.032, 0.573, 0.644],
  [1.089, 1.861, 2.037, 0.551, 0.628],
]
function mount(h: number, t: number, s: number) {
  const start = spline(PYLON, h),
    end = spline(PYLON, h, 2)
  const inner = spline(PYLON, h, 3),
    outer = spline(PYLON, h, 4)
  const ease = (q: number, k: number) => Math.sign(q) * Math.abs(q) ** k
  const z = (inner + outer) * 0.5 + (outer - inner) * 0.5 * ease(Math.sin(t), 0.663)
  const x = (start + end) * 0.5 + (end - start) * 0.5 * ease(Math.cos(t), 0.601)
  return V(x, h, s * z)
}
const CHORD = [
  [0, 0, 0],
  [0.018, 0.009, 0.004],
  [0.051, 0.046, 0.007],
  [0.149, 0.234, 0.01],
  [0.359, 0.71, 0.012],
  [0.483, 0.969, 0.012],
  [0.51, 0.999, 0.009],
  [0.536, 1, 0.003],
  [0.566, 0.976, -0.002],
  [0.749, 0.577, -0.011],
  [0.88, 0.199, -0.011],
  [0.955, 0.033, -0.007],
  [1, 0, 0],
]
function blade(t: number, z: number) {
  const r = Math.abs(z) / 0.601
  const q = spline(CHORD, t)
  return V(
    1.869 + 0.194 * q - 0.016 * r * r,
    1.124 + 0.015 * q + 0.006 * (1 - r * r) + spline(CHORD, t, 2),
    z,
  )
}
// Build one skin so the two bends meet the aerofoil with continuous normals.
function wingPoint(u: number, v: number) {
  const s = v < 0 ? -1 : 1,
    t = Math.abs(v)
  const a = PI * (1 - 2 * u)
  const h = 1.07
  const z = 0.471
  if (t <= 0.374) return blade(u, (z * v) / 0.374)
  if (t >= 0.626) return mount(mix(h, 0.929, (t - 0.626) / 0.374), a, s)
  const b = blade(u, z * s),
    p = mount(h, a, s)
  const top = 0.5 + 0.5 * Math.sin(a)
  const c = b
    .clone()
    .sub(blade(u, (z - 0.001) * s))
    .multiplyScalar(53 + 31 * top)
    .add(b)
  const d = p
    .clone()
    .sub(mount(h - 0.001, a, s))
    .multiplyScalar(28 + 17 * top)
    .add(p)
  const f = (t - 0.374) / 0.252
  return V(cubic(f, b.x, c.x, d.x, p.x), cubic(f, b.y, c.y, d.y, p.y), cubic(f, b.z, c.z, d.z, p.z))
}
export function createWing(wing: T.Group, f: Finish) {
  patch(wing, 'Type R aerofoil', f.paint, 84, 184, (u, v) => wingPoint(u, 2 * v - 1))
  for (const s of [-1, 1]) {
    patch(wing, 'Support cap', f.paint, 42, 2, (u, v) =>
      mount(0.929, PI * u, s).lerp(mount(0.929, PI * (2 - u), s), v),
    )
    sweep(
      wing,
      'Wing gasket',
      f.dark,
      0.0014,
      (t) => {
        const p = mount(0.939, 2 * PI * t, s)
        p.y = crown(p.z)
        return p
      },
      84,
    )
  }
}
