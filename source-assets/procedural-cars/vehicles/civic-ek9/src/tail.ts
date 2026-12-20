import type { Style } from './car'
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
    shape.absarc(
      i === 0 || i === 3 ? w : -w,
      i < 2 ? h : -h,
      r,
      i * PI * 0.5,
      (i + 1) * PI * 0.5,
      false,
    )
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
      c.setTransform(1.73, 0, -0.24, 1, 24, 0)
      c.font = '900 69px Arial,sans-serif'
      c.textBaseline = 'alphabetic'
      const legends = 'CIVIC'
      for (let i = 0; i < legends.length; i++) {
        const x = [7, 91, 151, 234, 287][i]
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
    'Civic Type R',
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
    for (const [i, x] of [0, 195, 550, 745].entries()) c.fillText('1999'[i], x, 0)
    c.fillRect(410, -149, 100, 25)
    c.restore()
  })
  const m = mapped(canvas, 0.088, 0.446)
  m.name = 'Shinagawa 500 • 19-99'
  m.emissiveMap = canvas
  m.emissive.setHex(0xffedcf)
  m.emissiveIntensity = 0.141
  return m
}
function teamArtwork(style: 'spoon' | 'mugen', plate: boolean) {
  const spoon = style === 'spoon'
  return tex(1024, plate ? 512 : 144, (c) => {
    if (plate) {
      c.fillStyle = spoon ? '#113a92' : '#151517'
      c.fillRect(0, 0, 1024, 512)
      c.strokeStyle = spoon ? '#fdd718' : '#d3d4d6'
      c.lineWidth = 8
      c.strokeRect(10, 10, 1004, 492)
    }
    c.setTransform(1, 0, -0.17, 1, 27, plate ? 177 : 0)
    c.fillStyle = spoon && plate ? '#ffdc04' : '#ffffff'
    c.font = '900 139px Arial,sans-serif'
    const name = spoon ? 'SPOON' : 'MUGEN'
    c.scale((spoon ? (plate ? 795 : 615) : 655) / c.measureText(name).width, 1)
    c.fillText(name, spoon && plate ? 48 : 15, 117)
    c.setTransform(1, 0, -0.17, 1, 27, plate ? 177 : 0)
    if (spoon) {
      c.font = '900 68px Arial,sans-serif'
      c.fillStyle = 'white'
      c.translate(plate ? 342 : 654, plate ? 193 : 117)
      c.scale(347 / c.measureText('SPORTS').width, 1)
      c.fillText('SPORTS', 0, 0)
    } else {
      ;['#ffffff', '#e11a14', '#ecac07'].forEach((bar, i) => {
        c.fillStyle = bar
        c.fillRect(701 + i * 92, 21, 87, 96)
      })
    }
  })
}
export function racePlate(style: 'spoon' | 'mugen') {
  const m = mapped(teamArtwork(style, true), 0.17, 0.33)
  m.name = style === 'spoon' ? 'Spoon • race plate' : 'Mugen • race plate'
  m.emissiveMap = m.map
  m.emissive.setHex(0xfffaec)
  m.emissiveIntensity = 0.125
  return m
}
// Loft each cross-section from the car centreline to the shoulder. A linear
// plate region transitions into elliptical corners, then into the glass cowl.
const SECTION = [
  [0.202, 1.93],
  [0.211, 1.947],
  [0.222, 1.959],
  [0.264, 1.972],
  [0.311, 1.984],
  [0.317, 1.982],
  [0.324, 1.978],
  [0.332, 1.984],
  [0.378, 1.997],
  [0.438, 2.006],
  [0.473, 2.011],
  [0.501, 2.008],
  [0.537, 1.994],
  [0.556, 1.975],
  [0.568, 1.956],
  [0.573, 1.936],
  [0.581, 1.938],
  [0.605, 1.95],
  [0.638, 1.953],
  [0.729, 1.946],
  [0.814, 1.935],
  [0.872, 1.922],
  [0.906, 1.912],
  [0.936, 1.89],
]
const LOW = 0.202,
  FOLD = 0.573,
  TOP = 0.936
const seam = (y: number) => 0.545 + 0.025 * smooth(0.565, 0.905, y) + 0.009 * smooth(0.6, 0.574, y)
function sample(q: number, h: number, s: number, d = 0) {
  const zmax = skin(REAR, h)
  const k = clamp((q - 0.55) / 0.45),
    angle = (k * PI) / 2
  const x0 = spline(SECTION, h)
  const convex = 0.019 * ((q < 0.55 ? q : 0.55) / 0.55) ** 2
  const z = q <= 0.55 ? q : 0.55 + (zmax - 0.55) * Math.sin(angle)
  const z2 = clamp(z / 0.714)
  const edge = smooth(0.82, 0.936, h)
  const arc = REAR + 0.152 * Math.sqrt(Math.max(0, 1 - z2 * z2))
  const taper = (z - 0.55) * smooth(0.55, 0.66, z)
  const x = REAR + (x0 - REAR - convex - 0.075 * taper) * Math.cos(angle)
  const y = h + 0.012 * (1 - z2 * z2) * edge
  const recess = z - 0.326 - 0.118 * (h - 0.72)
  const radius = Math.hypot(Math.max(0, recess + 0.047), Math.max(0, Math.abs(h - 0.734) - 0.068))
  const pocket = smooth(0.049, 0.024, radius)
  const panel = mix(x, arc, edge ** 4)
  const shell = mix(panel, 1.873, pocket)
  const arch = 0.033 * smooth(0.344, 0.201, h) * smooth(0.612, 0.495, z)
  const pipe =
    s < 0 ? 0.039 * smooth(0.274, 0.202, h) * smooth(0.083, 0.04, Math.abs(z - 0.439)) : 0
  return V(shell + d * Math.cos(angle), y + arch + pipe, (z + d * Math.sin(angle)) * s)
}

function panels(body: T.Group, lid: T.Group, f: Finish) {
  for (const s of [-1, 1]) {
    patch(body, 'Rear bumper', f.paint, 130, 100, (u, v) => sample(u, mix(LOW, FOLD, v), s), s > 0)
    sweep(body, 'EK9 bumper shutline', f.seal, 0.0026, (u) => sample(u, FOLD, s, 0.0009), 104)
    patch(
      body,
      'Bumper underside',
      f.dark,
      98,
      3,
      (u, v) => {
        const p = sample(u, LOW, s)
        return p.lerp(V(REAR, 0.202, s * 0.756 * u), v)
      },
      s > 0,
    )
    patch(
      body,
      'Bumper ridge',
      f.paint,
      112,
      7,
      (u, v) => {
        const p = sample(u, FOLD, s)
        return V(mix(p.x, REAR, v), p.y - 0.007 * v, p.z)
      },
      s < 0,
    )
    patch(
      body,
      'Tail corner',
      f.paint,
      64,
      86,
      (u, v) => {
        const h = mix(FOLD, TOP, v)
        return sample(mix(seam(h), 1, u), h, s)
      },
      s > 0,
    )
    patch(
      lid,
      'Tailgate',
      f.paint,
      143,
      93,
      (u, v) => {
        const h = mix(FOLD, TOP, v)
        return sample(u * seam(h), h, s)
      },
      s > 0,
    )
    const joint = (v: number) => {
      const y = mix(FOLD, TOP, v)
      return sample(seam(y), y, s)
    }
    sweep(lid, 'Hatch perimeter', f.seal, 0.0029, joint, 62)
    patch(lid, 'Hatch return', f.paint, 48, 4, (u, v) =>
      joint(u).add(V(-0.045 * v, 0, -s * v * 0.02)),
    )
    patch(lid, 'Tailgate fold', f.paint, 65, 6, (u, v) => {
      const p = sample(seam(FOLD) * u, FOLD, s)
      return p.add(V(-0.073 * v, 0.009 * v, -0.025 * v * s * u))
    })
    patch(body, 'Inner post', f.paint, 48, 8, (u, v) => {
      const p = joint(u)
      return p.add(V(-0.004, 0, 0.005 * s)).lerp(V(REAR, p.y, s * 0.57), v)
    })
    patch(body, 'Weatherstrip backing', f.dark, 48, 8, (u, v) => {
      const p = joint(u)
      return V(REAR - 0.017 * v, p.y, s * (0.57 - 0.049 * v))
    })
    sweep(body, 'Jamb seal', f.seal, 0.013, (t) => V(REAR, mix(FOLD, TOP, t), s * 0.555))
    patch(body, 'Quarter joint', f.paint, 68, 4, (u, v) => {
      const h = mix(LOW, TOP, u)
      return V(REAR + 0.01 * v - 0.005, h, s * (skin(REAR, h) - 0.002))
    })
  }
  rounded(lid, 'Inner trim', f.dark, [1.841, 0.747, 0], [0.043, 0.32, 1.044], 0.029)
  rounded(lid, 'Tailgate handle', f.seal, [1.813, 0.655, -0.301], [0.016, 0.059, 0.146], 0.016)
  rounded(lid, 'Finger pull', f.dark, [1.806, 0.661, -0.301], [0.018, 0.017, 0.117], 0.005)
  for (const s of [-1, 1])
    for (const j of [-1, 1]) {
      add(
        lid,
        'Inner trim fixing',
        new T.CylinderGeometry(0.006, 0.006, 0.012, 14),
        f.seal,
        1.817,
        0.75 + j * 0.129,
        s * 0.46,
      ).rotation.z = PI / 2
    }
  rounded(body, 'Cargo sill', f.dark, [1.822, 0.517, 0], [0.167, 0.11, 1.114], 0.021)
  sweep(body, 'Threshold', f.seal, 0.009, (t) => V(1.791, 0.573, (t - 0.5) * 1.093))
  for (let i = -11; i <= 11; i++) {
    sweep(body, 'Sill rib', f.seal, 0.0023, (t) => V(1.819 + 0.06 * t, 0.573, 0.044 * i), 4)
  }
  rounded(lid, 'Latch mechanism', f.dark, [1.867, 0.588, 0], [0.044, 0.034, 0.081], 0.007)
  rounded(body, 'Catch', f.chrome, [1.86, 0.576, 0], [0.014, 0.009, 0.038], 0.004)
}

function badges(lid: T.Group, f: Finish) {
  const h = redH(),
    mark = typeR()
  patch(lid, 'Tailgate emblem', h, 32, 17, (u, v) => {
    const z = 0.086 * (0.5 - u)
    return sample(
      Math.abs(z),
      0.892 + 0.066 * (v - 0.5),
      z > 0 ? 1 : -1,
      0.0039 + 0.003 * Math.sin(u * PI) * Math.sin(v * PI),
    )
  })
  patch(lid, 'Rear Type R decal', mark, 45, 17, (u, v) =>
    sample(0.341 + 0.158 * u, 0.615 + 0.049 * v, -1, 0.0022),
  )
  const lock = sample(0.249, 0.742, -1, 0.001)
  for (const [r, m, x] of [
    [0.014, f.dark, 0.001],
    [0.012, f.chrome, 0.003],
    [0.0085, f.seal, 0.004],
  ] as const) {
    add(
      lid,
      'Hatch lock',
      new T.CylinderGeometry(r, r, 0.005, 36),
      m,
      lock.x + x,
      lock.y,
      lock.z,
    ).rotation.z = PI / 2
  }
  add(
    lid,
    'Key slot',
    new T.BoxGeometry(0.001, 0.009, 0.003),
    f.chrome,
    lock.x + 0.0067,
    lock.y,
    lock.z,
  )
  rounded(lid, 'Hatch release', f.seal, [1.89, 0.831, 0], [0.033, 0.016, 0.16], 0.006)
}

function plate(lid: T.Group, f: Finish) {
  const signs = { plain: numberPlate(), spoon: racePlate('spoon'), mugen: racePlate('mugen') }
  rounded(lid, 'Licence mount', f.dark, [1.881, 0.725, 0], [0.013, 0.17, 0.335], 0.008)
  rounded(lid, 'Metal plate edge', f.chrome, [1.889, 0.725, 0], [0.006, 0.166, 0.33], 0.005)
  const label = patch(lid, 'Shinagawa', signs.plain, 8, 4, (u, v) =>
    V(1.8955, 0.725 + 0.163 * (v - 0.5), (0.5 - u) * 0.328),
  )
  label.userData.dynamic = true
  for (const s of [-1, 1]) {
    const z = s * 0.105
    rounded(lid, 'Tag lamp', f.dark, [1.893, 0.831, 0.112 * s], [0.042, 0.023, 0.051], 0.004)
    rounded(lid, 'Tag lamp lens', f.chrome, [1.896, 0.818, 0.112 * s], [0.031, 0.004, 0.042], 0.002)
    add(
      lid,
      'Plate rivet',
      new T.CylinderGeometry(s > 0 ? 0.01 : 0.006, s > 0 ? 0.01 : 0.006, 0.009, 22),
      f.chrome,
      1.897,
      0.78,
      z,
    ).rotation.z = PI / 2
    add(lid, 'Bolt recess', new T.BoxGeometry(0.001, 0.008, 0.002), f.dark, 1.902, 0.78, z)
  }
  return {
    setStyle(style: Style) {
      label.material = signs[style]
    },
    light(on: boolean) {
      for (const m of Object.values(signs)) m.emissiveIntensity = on ? 0.39 : 0.12
    },
  }
}
// The fluting, internal reflectors and brake-light mask share the same UV layout.
function tailLens(emission: boolean) {
  return tex(840, 800, (c) => {
    c.fillStyle = emission ? 'black' : '#8f0010'
    c.fillRect(0, 0, 840, 800)
    const bulb = (x: number, y: number, r: number, tones: string[]) => {
      const glow = c.createRadialGradient(x, y, 0, x, y, r)
      tones.forEach((tone, i) => glow.addColorStop(i / (tones.length - 1), tone))
      c.fillStyle = glow
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    c.save()
    c.beginPath()
    c.rect(0, 0, 840, 446)
    c.clip()
    for (const x of [186, 550]) {
      bulb(
        x,
        269,
        344,
        emission
          ? ['white', '#ffffe7', '#b2a6a4', '#777777', '#00000000']
          : ['#ff2c13', '#ee0312', '#cd0020', '#b5000a', '#68051100'],
      )
      if (!emission) {
        for (let i = 0; i < 13; i++) {
          c.strokeStyle = i % 2 ? '#ff5c4d49' : '#5b001f37'
          c.lineWidth = 5
          c.beginPath()
          c.arc(x, 269, 40 + i * 12, 0, 2 * PI)
          c.stroke()
        }
      }
    }
    c.restore()
    if (emission) {
      c.fillStyle = '#444444'
      c.fillRect(26, 625, 790, 153)
      return
    }
    const silver = c.createLinearGradient(0, 451, 0, 609)
    ;['#787783', '#f7f7f1', '#d4c5b6', '#6f7a8d', '#b9bcba', '#ece9e1', '#7c7981'].forEach((t, i) =>
      silver.addColorStop(i / 6, t),
    )
    c.fillStyle = silver
    c.fillRect(20, 451, 812, 158)
    for (const [x, center] of [
      [109, '#f7fcfe'],
      [328, '#ffa845'],
      [594, '#f5cf9a'],
    ] as const) {
      bulb(x, 531, 76, ['#fefae6', center, '#dfd3cd', '#7e78887c', '#cac4be00'])
    }
    c.fillStyle = '#5e5562'
    c.fillRect(201, 451, 7, 158)
    c.fillStyle = '#d3091c'
    c.fillRect(28, 629, 785, 134)
    for (let i = 0; i < 840; i += 9) {
      c.fillStyle = '#ffffff38'
      c.fillRect(i, 0, 1.8, 800)
      c.fillStyle = '#06031834'
      c.fillRect(i + 4, 0, 1.5, 800)
      for (let j = 631; j <= 757; j += 10) {
        c.fillStyle = '#ff877274'
        c.fillRect(i, j, 5, 4)
      }
    }
    for (let i = 0; i < 800; i += 15) {
      c.fillStyle = '#1d051531'
      c.fillRect(0, i, 840, 3)
      c.fillStyle = '#fff8df38'
      c.fillRect(0, i + 3, 840, 2)
    }
    c.lineWidth = 28
    c.strokeStyle = '#470317c7'
    c.strokeRect(0, 0, 840, 800)
    c.lineWidth = 4
    c.strokeStyle = '#ffccbc6f'
    c.strokeRect(16, 16, 808, 768)
  })
}
function lamps(g: T.Group, f: Finish) {
  const lens = mapped(tailLens(false), 0.123, 0.231)
  lens.name = 'EK9 • rear optics'
  lens.emissive.setHex(0xff291c)
  lens.emissiveMap = tailLens(true)
  const glow = new T.SpriteMaterial({
    map: haloTexture(),
    color: 0xff1c10,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const rim = mat(0x4a0110, 0.16, 0.284)
  for (const s of [-1, 1]) {
    const shell = (u: number, v: number, d = 0) => {
      const r = 0.012 * smooth(0.06, 0, v) ** 2 + 0.018 * smooth(0.94, 1, v) ** 2
      const h = mix(0.607, 0.933, v)
      const end = 0.948 + 0.014 * Math.sin(v * PI) - 0.207 * v ** 4.9 - r
      const q = mix(seam(h) + 0.007 + r, end, u)
      return sample(q, h, s, 0.009 + 0.005 * Math.sin(PI * u) * Math.sin(PI * v) + d)
    }
    patch(g, 'Tail lens', lens, 51, 63, shell, s > 0)
    for (const a of [0, 1]) {
      for (const edge of [
        (t: number, d: number) => shell(a, t, d),
        (t: number, d: number) => shell(t, a, d),
      ]) {
        patch(g, 'Ruby rim', rim, 62, 3, (u, v) => edge(u, -0.012 * v))
        sweep(g, 'Lamp gasket', f.seal, 0.0036, (t) => edge(t, -0.0063), 60)
      }
    }
    const sprite = new T.Sprite(glow)
    sprite.name = 'Brake glow'
    sprite.position.copy(shell(0.3, 0.669, 0.02))
    sprite.scale.set(0.408, 0.381, 1)
    g.add(sprite)
  }
  return (brake: boolean, lit: boolean) => {
    glow.opacity = brake ? 0.713 : lit ? 0.061 : 0
    lens.emissiveIntensity = brake ? 4.1 : lit ? 0.734 : 0.081
  }
}
function exhaust(g: T.Group, f: Finish) {
  const stainless = mat(0x8b908d, 0.81, 0.306)
  const skin = mat(0x61605e, 0.72, 0.433)
  const carbon = mat(0x050404, 0.015, 0.93)
  skin.name = 'Silencer shell'
  stainless.name = 'Stainless exhaust tip'
  carbon.name = 'Exhaust bore'
  const pipe = (
    m: T.Material,
    r: number,
    x: number,
    x1: number,
    y: number,
    z: number,
    open = false,
  ) => {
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
  const can = pipe(skin, 0.071, 1.629, 1.851, 0.197, z)
  can.scale.z = 1.62
  for (const x of [1.636, 1.714, 1.795, 1.847]) {
    const band = pipe(stainless, 0.073, x - 0.004, x + 0.004, 0.197, z)
    band.scale.z = 1.624
  }
  pipe(stainless, 0.046, 1.85, 2.008, 0.184, z, true)
  pipe(carbon, 0.0424, 1.85, 2.008, 0.184, z, true)
  pipe(carbon, 0.0424, 1.85, 1.875, 0.184, z)
  add(
    g,
    'Rolled tip rim',
    new T.TorusGeometry(0.0441, 0.0023, 11, 48),
    f.chrome,
    2.008,
    0.184,
    z,
  ).rotation.y = PI / 2
  trace(g, 'Muffler bracket', skin, 0.006, [
    V(1.8, 0.289, -0.594),
    V(1.8, 0.187, -0.579),
    V(1.8, 0.19, -0.529),
  ])
}
export function createTail(body: T.Group, lid: T.Group, f: Finish) {
  panels(body, lid, f)
  badges(lid, f)
  const tag = plate(lid, f)
  const power = lamps(body, f)
  exhaust(body, f)
  const tow = mat(0x292b2c, 0.5, 0.465)
  add(body, 'Towing eye', new T.TorusGeometry(0.021, 0.0066, 8, 28), tow, 1.9, 0.181, 0)
  trace(body, 'Towing eye bracket', tow, 0.0067, [
    V(1.831, 0.226, 0),
    V(1.867, 0.206, 0),
    V(1.895, 0.201, 0),
  ])
  return {
    lights(brake: boolean, lit: boolean) {
      power(brake, lit)
      tag.light(lit)
    },
    setStyle(style: Style) {
      tag.setStyle(style)
    },
  }
}

// The solid stock and Spoon aerofoils share the crown of the hatch. The track
// blade sits independently on twin struts, with separate carbon endplates.
export function createWing(wing: T.Group, f: Finish) {
  const carbon = mapped(
    tex(512, 512, (c) => {
      c.fillStyle = '#17191b'
      c.fillRect(0, 0, 512, 512)
      for (let y = 0; y < 512; y += 8)
        for (let x = 0; x < 512; x += 8) {
          const bright = (x + y) % 32 <= 10
          c.fillStyle = bright ? '#313439' : '#1e2227'
          c.fillRect(x, y, 7, 7)
          c.fillStyle = '#101316'
          c.fillRect(x, y, bright ? 1 : 7, bright ? 7 : 1)
        }
    }),
    0.42,
    0.26,
  )
  carbon.name = 'EK9 • carbon twill'
  carbon.map!.wrapS = carbon.map!.wrapT = T.RepeatWrapping
  carbon.map!.repeat.set(5, 1.5)
  const red = mat(0xc41218, 0.22, 0.273)
  const lamp = mat(0x761022, 0.145, 0.18)
  lamp.name = 'EK9 • high stop'
  lamp.emissive.setHex(0xff2614)
  lamp.emissiveIntensity = 0
  const groups = { plain: new T.Group(), spoon: new T.Group(), mugen: new T.Group() }
  for (const style of ['plain', 'spoon', 'mugen'] as const) {
    const g = groups[style]
    wing.add(g)
    g.userData.dynamic = true
    g.name = 'Hatch spoiler • ' + style
    g.visible = style === 'plain'
    const track = style === 'mugen',
      duck = style === 'spoon'
    const m = style === 'plain' ? f.paint : carbon
    const deck = (u: number, v: number, t: number) => {
      const k = 2 * u - 1
      const bulge = Math.sin(v * PI)
      const z = k * (track ? 0.691 : mix(0.61, duck ? 0.633 : 0.598, v) + 0.003 * bulge)
      const crown = 0.048 * (0.57 * k * k + 0.43 * k ** 8)
      const x = track
        ? 1.297 + v * 0.244
        : mix(1.129 + 0.024 * k * k, (duck ? 1.508 : 1.447) - 0.04 * k * k, v)
      const thick = track ? 0.019 + 0.017 * bulge : mix(0.018, 0.032, v) + 0.022 * bulge
      const y = track
        ? 1.376 + 0.05 * v ** 2 + 0.009 * bulge - 0.012 * k * k
        : 1.312 -
          crown +
          (duck ? -0.029 * bulge + 0.058 * v ** 4 : 0.018 * bulge + 0.029 * v) -
          0.019 * k ** 10 * v
      return V(x + 0.003 * Math.sin(PI * t) * (v * 2 - 1), y - (1 - t) * thick, z)
    }
    for (const a of [0, 1]) {
      patch(g, 'Aerofoil', m, 74, 31, (u, v) => deck(u, v, a), !a)
      patch(g, 'Spoiler lip', m, 74, 9, (u, v) => deck(u, a, v), !!a)
      patch(g, 'Blade cap', m, 33, 9, (u, v) => deck(a, u, v), !a)
    }
    if (!track) {
      for (const s of [-1, 1]) {
        const foot = (u: number, v: number, t: number) => {
          const k = 0.5 + 0.17 * u + 0.069 * v + 0.015 * Math.sin(v * PI)
          const p = deck(0.5 + 0.5 * s * k, v, 0.37)
          return p.lerp(
            V(
              1.145 + 0.157 * v,
              1.287 - 0.025 * u - 0.074 * v,
              s * (0.317 + 0.113 * u + 0.029 * v),
            ),
            1 - t,
          )
        }
        for (const a of [0, 1]) {
          patch(g, 'Wing support', m, 18, 13, (u, v) => foot(a, u, v))
          patch(g, 'Pillar edge', m, 18, 13, (u, v) => foot(u, a, v))
          patch(g, 'Stanchion', m, 14, 14, (u, v) => foot(u, v, a))
        }
      }
    } else {
      for (const s of [-1, 1]) {
        const strut = new T.Shape()
        strut.moveTo(1.15, 1.275)
        strut.lineTo(1.292, 1.22)
        strut.lineTo(1.463, 1.373)
        strut.lineTo(1.383, 1.383)
        strut.closePath()
        add(
          g,
          'Wing standard',
          new T.ExtrudeGeometry(strut, {
            depth: 0.013,
            bevelThickness: 0.003,
            bevelSize: 0.003,
            bevelSegments: 2,
          }),
          carbon,
          0,
          0,
          s * 0.417 - 0.0065,
        )
        const flank = new T.Shape()
        flank.moveTo(1.284, 1.41)
        flank.quadraticCurveTo(1.356, 1.411, 1.562, 1.471)
        flank.lineTo(1.546, 1.336)
        flank.lineTo(1.412, 1.325)
        flank.lineTo(1.303, 1.348)
        flank.closePath()
        add(
          g,
          'Wing fence',
          new T.ExtrudeGeometry(flank, {
            depth: 0.009,
            bevelThickness: 0.002,
            bevelSize: 0.002,
            bevelSegments: 2,
          }),
          carbon,
          0,
          0,
          s * 0.692 - 0.0045,
        )
        trace(g, 'Red endplate accent', red, 0.004, [
          V(1.292, 1.4, 0.699 * s),
          V(1.381, 1.413, 0.699 * s),
          V(1.559, 1.46, 0.699 * s),
        ])
        for (const x of [1.343, 1.439, 1.504]) {
          add(
            g,
            'Blade rivet',
            new T.CylinderGeometry(0.004, 0.004, 0.007, 15),
            f.chrome,
            x,
            1.363 + 0.037 * ((x - 1.304) / 0.225) ** 2,
            s * 0.699,
          ).rotation.x = PI / 2
        }
      }
    }
    const lip = (u: number, t: number, d: number) =>
      deck(0.5 + 0.301 * (0.5 - u), 1, t).add(V(d, 0, 0))
    if (style !== 'plain') {
      const lettering = cutout(teamArtwork(style, false), style + ' • spoiler graphic')
      patch(g, 'Wing lettering', lettering, 38, 4, (u, v) => lip(u, 0.034 + 0.935 * v, 0.0018))
    }
    const under = (u: number, v: number, d: number) => {
      const p = lip(u, 0, d)
      return p.add(V(-0.025, 0.006 - 0.024 * v, 0))
    }
    patch(g, 'CHMSL bezel', f.dark, 40, 8, (u, v) => under(u, v, 0.001))
    patch(g, 'CHMSL', lamp, 40, 8, (u, v) => under(0.02 + 0.96 * u, 0.247 + 0.657 * v, 0.003))
    for (const a of [0, 1]) {
      patch(g, 'CHMSL housing', f.dark, 40, 5, (u, v) => under(u, a, -0.028 * v))
      patch(g, 'CHMSL backing', f.dark, 40, 5, (u, v) => under(u, v, -0.028 * a))
      patch(g, 'CHMSL end', f.dark, 9, 4, (u, v) => under(a, u, -0.028 * v))
    }
  }
  return {
    setStyle(style: Style) {
      for (const [key, g] of Object.entries(groups)) g.visible = key === style
    },
    highStop(brake: boolean) {
      lamp.emissiveIntensity = brake ? 4.6 : 0.061
    },
  }
}
