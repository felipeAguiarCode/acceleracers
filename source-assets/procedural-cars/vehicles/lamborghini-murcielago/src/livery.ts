import * as T from 'three'
import { V, add, mix, mat, patch, sweep, PI, tex, type Finish } from './geometry'
import type { Style } from './car'

type Context = CanvasRenderingContext2D
const WHITE = '#f4f5f6',
  BLACK = '#0a0b10',
  GOLD = '#ffcc71',
  VIOLET = '#5620a8',
  INK = '#180b3c'
function path(c: Context, ink: string, d: string) {
  c.fillStyle = ink
  c.fill(new Path2D(d))
}
function block(c: Context, ink: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function disc(c: Context, ink: string, x: number, y: number, r: number) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}
function label(
  c: Context,
  t: string,
  x: number,
  y: number,
  width: number,
  height: number,
  ink: string,
  lean = 0,
  space = 0,
) {
  c.save()
  c.font = '900 100px Arial,sans-serif'
  const advance = [...t].map((l) => c.measureText(l).width + space)
  const total = advance.reduce((a, b) => a + b) - space
  c.translate(x, y)
  c.transform(1, 0, -lean, 1, 0, 0)
  c.scale(width / total, height / 70)
  c.fillStyle = ink
  let at = -total / 2
  Array.from(t, (l, i) => {
    c.fillText(l, at, 35)
    at += advance[i]
  })
  c.restore()
}
function tricolor(c: Context, x: number, y: number, width: number, h: number) {
  for (const [i, ink] of ['#06965a', WHITE, '#e62d36'].entries())
    block(c, ink, x + (i * width) / 3, y, width / 3 + 0.6, h)
}
function emblem(c: Context, x: number, y: number, w: number, h: number, ink: string) {
  c.save()
  c.translate(x, y)
  c.scale(w / 1000, h / 360)
  c.transform(1, 0, -0.52, 1, 0, 0)
  c.translate(-447, -170)
  // Linked, forward slanted initials.
  path(
    c,
    ink,
    'M-7 309L286 258L299 224L98 190Q57 184 64 152L78 83Q86 48 133 41L468 0L428 83L188 111L357 140Q422 151 410 204L399 259Q392 308 337 321L-30 355Z',
  )
  path(c, ink, 'M465 3L566 1L636 227L887 -33L1009 -42L661 329L550 344Z')
  path(c, ink, 'M75 295L272 264L12 328Z')
  c.restore()
}
function star(c: Context, x: number, y: number, r: number, ink = GOLD) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  path(
    c,
    ink,
    'M0 -1C.1 -.24 .15 -.12 .81 0C.15 .07 .085 .27 0 1C-.1 .27 -.14 .09 -.8 0C-.14 -.1 -.08 -.26 0 -1Z',
  )
  c.restore()
}
function moon(c: Context, x: number, y: number, r: number, ground: string) {
  disc(c, GOLD, x, y, r)
  disc(c, ground, x + r * 0.334, y - r * 0.236, r * 0.884)
  star(c, x + r * 0.504, y - r * 0.337, r * 0.331)
  star(c, x + 0.93 * r, y + 0.303 * r, r * 0.138, '#ffedd0')
}
function stroke(c: Context, d: string, paint: string, w: number) {
  c.lineWidth = w
  c.strokeStyle = paint
  c.stroke(new Path2D(d))
}
function sky(c: Context, x: number, y: number, w: number, h: number, count: number) {
  let seed = 93
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let j = 0; j < count; j++) {
    const x0 = x + w * random(),
      y0 = y + h * random()
    if (j % 6 === 0) star(c, x0, y0, 7 + random() * 14)
    else disc(c, j % 2 ? GOLD : '#d6afd1', x0, y0, 1.35 + random() * 2.6)
  }
}
function sideMap(sv: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    block(c, sv ? WHITE : VIOLET, 0, 0, 5120, 1280)
    c.translate(2560, 0)
    c.save()
    c.scale(s, 1)
    if (sv) {
      path(c, BLACK, 'M-955 1068L245 985L472 858L878 861L966 1155L-955 1245Z')
      path(c, '#292b2e', 'M-902 1099L214 1021L326 946L252 1048L-890 1124Z')
      path(c, BLACK, 'M-1787 1091L-1678 977L-1540 1242H-1949Z')
      path(c, BLACK, 'M1562 1266L1634 1139L1976 919L2064 1235Z')
      stroke(c, 'M-1033 1070L234 981L471 852L863 851', '#bf201e', 6)
      stroke(c, 'M-1033 1081L234 992L471 863L863 862', WHITE, 6)
      stroke(c, 'M-1033 1092L234 1003L471 874L863 873', '#07864b', 6)
    } else {
      path(c, INK, 'M-1043 1005Q-209 1005 447 793L874 628Q1534 384 2048 559V1320H-1043Z')
      path(
        c,
        '#291153',
        'M-972 1035Q-157 1017 467 828Q1272 506 2034 605L2158 643Q1239 521 448 872Q-263 1076 -1000 1055Z',
      )
      stroke(c, 'M-962 989Q-205 992 435 783Q1302 406 2013 550', GOLD, 5)
      stroke(c, 'M-962 1011Q-210 1012 448 800Q1302 429 2013 570', GOLD, 15)
      stroke(c, 'M-963 1139L252 1112L534 1051L902 992', GOLD, 10)
      stroke(c, 'M-990 1154L254 1127L540 1068L932 1011', GOLD, 3)
      for (let i = 0; i < 8; i++)
        stroke(c, `M-777 ${1051 + 8 * i}Q46 ${973 + i * 12} 661 ${739 + 32 * i}`, '#6e4395', 2)
      sky(c, 335, 495, 1427, 230, 83)
      sky(c, -889, 910, 588, 66, 24)
    }
    c.restore()
    if (sv) {
      emblem(c, 311 * s, 721, 914, 231, '#101117')
      label(c, 'SUPERVELOCE', -514 * s, 893, 452, 37, BLACK, 0.26, 10)
      tricolor(c, -514 * s - 225, 924, 451, 5)
    } else {
      const x = -335 * s
      c.save()
      c.translate(x, 710)
      for (const [r, d] of [
        [139, 2],
        [150, 4],
      ]) {
        c.beginPath()
        c.arc(0, 0, r, 0, 2 * PI)
        c.lineWidth = d
        c.strokeStyle = GOLD
        c.stroke()
      }
      for (let i = 0; i < 48; i++) {
        c.rotate(PI / 24)
        if (i % 12 === 11) star(c, 0, -148, 28, '#ffe49b')
        else block(c, GOLD, -1, -137, 2, i % 4 === 3 ? 16 : 6)
      }
      moon(c, -5, 3, 94, VIOLET)
      c.restore()
      label(c, 'MIDNIGHT', x, 909, 492, 44, '#ffda88', 0, 24)
      for (const sign of [-1, 1]) {
        star(c, x + sign * 198, 744, 26)
        star(c, x + sign * 252, 690, 12)
        star(c, x + sign * 156, 613, 13)
        star(c, x + sign * 280, 825, 10)
      }
    }
  })
}
function upperMap(id: string) {
  return tex(2048, 1536, (c) => {
    block(c, VIOLET, 0, 0, 2048, 1536)
    c.translate(1024, 0)
    const hood = id === 'Bonnet'
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      if (hood) {
        path(c, INK, 'M204 1540L510 0H540L243 1540Z')
        stroke(c, 'M204 1540L510 0', GOLD, 13)
        stroke(c, 'M244 1540L541 0', GOLD, 4)
      } else {
        block(c, INK, 355, 0, 40, 1536)
        block(c, GOLD, 351, 0, 12, 1536)
        block(c, GOLD, 393, 0, 4, 1536)
      }
      c.restore()
    }
    if (hood) {
      for (const x of [-1, 1]) {
        stroke(c, `M${x * 268} 899L${x * 96} 927L${x * 264} 938`, GOLD, 4)
        star(c, 130 * x, 884, 12)
      }
      star(c, 0, 923, 104)
      star(c, 0, 922, 64, INK)
      star(c, 0, 923, 47, '#fff2ac')
    }
    if (id === 'Roof') {
      sky(c, -315, 329, 640, 805, 76)
      moon(c, -6, 761, 168, VIOLET)
    }
  })
}

function buildWing(car: T.Group, f: Finish) {
  const wing = new T.Group()
  wing.name = 'SV • Rear wing'
  car.add(wing)
  const carbon = mat(0x16181e, 0.43, 0.286)
  carbon.name = 'SV • Woven carbon'
  const polished = mat(0x33363a, 0.72, 0.202)
  polished.name = 'SV • Satin aluminium'
  const surface = (u: number, v: number) => {
    const z = (2 * u - 1) * 0.907
    const h = Math.abs(z) / 0.907
    return V(
      2.008 + 0.077 * h ** 1.3 + 0.232 * v,
      1.059 + 0.031 * v - 0.019 * Math.sin(v * PI) + 0.025 * h ** 3,
      z,
    )
  }
  patch(wing, 'Airfoil', carbon, 64, 12, surface)
  patch(
    wing,
    'Lower blade',
    f.dark,
    64,
    12,
    (u, v) => surface(u, v).add(V(0, -0.016 - 0.013 * Math.sin(v * PI), 0)),
    true,
  )
  for (const e of [0, 1]) {
    patch(wing, 'Carbon lip', carbon, 64, 4, (u, v) =>
      surface(u, e).add(V(0, mix(-0.016, 0.006 * e, v), 0)),
    )
    sweep(wing, 'Blade radius', polished, 0.0032, (u) => surface(u, e).add(V(0, 0.006 * e, 0)))
  }
  for (const s of [-1, 1]) {
    const leg = new T.Shape()
    leg.moveTo(-0.046, 0)
    leg.lineTo(0.047, 0)
    leg.lineTo(0.189, 0.222)
    leg.lineTo(0.122, 0.212)
    leg.lineTo(-0.026, 0.192)
    leg.lineTo(-0.013, 0.162)
    leg.lineTo(0.011, 0.133)
    leg.closePath()
    const hole = new T.Path()
    hole.moveTo(0.017, 0.045)
    hole.lineTo(0.052, 0.151)
    hole.lineTo(0.104, 0.161)
    hole.lineTo(0.031, 0.045)
    hole.closePath()
    leg.holes.push(hole)
    add(
      wing,
      'Upright',
      new T.ExtrudeGeometry(leg, {
        depth: 0.031,
        bevelSize: 0.002,
        bevelThickness: 0.003,
        bevelSegments: 3,
      }),
      carbon,
      2.052,
      0.849,
      0.397 * s - 0.0155,
    )
    add(wing, 'Mount', new T.BoxGeometry(0.112, 0.022, 0.087), carbon, 2.052, 0.848, 0.397 * s)
    for (const z of [-0.032, 0.032])
      for (const x of [-0.041, 0.041])
        add(
          wing,
          'Mount bolt',
          new T.CylinderGeometry(0.005, 0.005, 0.004, 6),
          f.chrome,
          2.052 + x,
          0.86,
          0.397 * s + z,
        )
    const plate = new T.Shape()
    plate.moveTo(-0.118, -0.034)
    plate.lineTo(-0.146, 0.002)
    plate.lineTo(-0.11, 0.027)
    plate.lineTo(0.119, 0.078)
    plate.lineTo(0.149, 0.077)
    plate.lineTo(0.124, -0.064)
    plate.lineTo(0.048, -0.072)
    plate.closePath()
    add(
      wing,
      'Endplate',
      new T.ExtrudeGeometry(plate, {
        depth: 0.013,
        bevelThickness: 0.003,
        bevelSize: 0.004,
        bevelSegments: 3,
      }),
      carbon,
      2.2,
      1.074,
      0.907 * s - 0.0065,
    )
    const watermark = mat(0xeeeeee, 0.225, 0.335)
    watermark.name = 'SV • End plates'
    watermark.map = tex(540, 232, (c) => {
      block(c, '#101115', 0, 0, 540, 232)
      emblem(c, 260, 117, 435, 151, WHITE)
    })
    patch(wing, 'SV engraving', watermark, 6, 3, (u, v) =>
      V(2.227 + s * (u - 0.5) * 0.154, 1.07 + 0.068 * (v - 0.5), s * 0.918),
    )
    add(
      wing,
      'Carbon skirt',
      new T.BoxGeometry(1.88, 0.021, 0.155),
      carbon,
      -0.005,
      0.119,
      0.903 * s,
    )
    const aft = (u: number, v: number) =>
      V(mix(0.675, 0.91, u) + 0.061 * v, 0.126 + 0.082 * u * v, 0.985 * s)
    patch(wing, 'Side blade', carbon, 10, 6, aft)
  }
  return wing
}
const SIDES = new Set([
  'Rolled arch',
  'Fender',
  'Upper quarter',
  'Deep sill',
  'Door',
  'Shoulder line',
  'Quarter',
  'Intake flange',
  'Intake return',
  'Wing • vertical bevel',
  'Wing • lower edge',
  'Wing • side facet',
  'Wing • turn-under',
  'Wing • curve',
  'Wing • outer edge',
])
function panelName(name: string, sign: number) {
  if (SIDES.has(name)) return sign > 0 ? 'Left' : 'Right'
  if (name.startsWith('Bonnet') || name === 'Bull nose' || name.startsWith('Nose •'))
    return 'Bonnet'
  if (name === 'Roof') return 'Roof'
  if (['Rear deck', 'Wing lip', 'Upper transom', 'Deck frame'].includes(name)) return 'Deck'
  if (name === 'Mirror bridge' || name === 'Dihedral mirror') return 'Mirror'
  if (name.startsWith('Splitter •') || name === 'Sill') return 'Skirt'
  if (name.startsWith('VACS ')) return 'Scoop'
  return ''
}
export function installLivery(car: T.Group, f: Finish) {
  const coatings = new Map<string, T.MeshPhysicalMaterial>()
  const maps = new Map<string, T.Texture>()
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const pos = o.geometry.getAttribute('position'),
      uv = o.geometry.getAttribute('uv')
    const p = V(0, 0, 0)
    new T.Box3().setFromBufferAttribute(pos).getCenter(p).applyMatrix4(o.matrixWorld)
    const sign = p.z < 0 ? -1 : 1
    const key = panelName(o.name, sign)
    if (!key) return
    if (!coatings.has(key)) coatings.set(key, f.paint.clone())
    o.material = coatings.get(key)!
    if (!uv || ['Scoop', 'Mirror', 'Skirt'].includes(key)) return
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (key === 'Left' || key === 'Right') uv.setXY(i, 0.5 + (sign * p.x) / 5.12, p.y / 1.28)
      else {
        const zero = key === 'Bonnet' ? -0.99 : key === 'Roof' ? 0.89 : 2.525
        uv.setXY(i, 0.5 + p.z / 2.048, 1 - (zero - p.x) / 1.536)
      }
    }
  })
  const aero = buildWing(car, f)
  return (rgb: number, metal: number, style: Style) => {
    const street = style === 'plain',
      sv = style === 'sv',
      night = style === 'midnight'
    aero.visible = sv
    const paintColor = street ? rgb : sv ? 0xf4f5f6 : 0x5620a8
    f.paint.name = street ? 'Strada • Giallo' : sv ? 'SV • Bianco' : 'Midnight • Viola'
    f.paint.color.setHex(paintColor)
    f.paint.metalness = street ? metal : sv ? 0.225 : 0.46
    f.paint.roughness = street ? 0.197 : sv ? 0.257 : 0.179
    f.paint.clearcoat = street ? 0.65 : sv ? 0.384 : 0.748
    for (const [id, paint] of coatings) {
      const title = (street ? 'Strada' : sv ? 'SV' : 'Midnight') + ' • ' + id
      const side = id === 'Left' || id === 'Right'
      const mapped = (!street && side) || (night && ['Bonnet', 'Deck', 'Roof'].includes(id))
      if (mapped && !maps.has(title)) {
        maps.set(title, side ? sideMap(sv, id === 'Left' ? 1 : -1) : upperMap(id))
      }
      paint.name = title
      paint.map = mapped ? maps.get(title)! : null
      const black = id === 'Mirror' || (id === 'Skirt' && !street) || (id === 'Scoop' && sv)
      const gold = id === 'Mirror' && night
      paint.color.setHex(gold ? 0xe9ac46 : black ? 0x101116 : mapped ? 0xffffff : paintColor)
      paint.metalness = gold ? 0.81 : f.paint.metalness
      paint.roughness = f.paint.roughness
      paint.clearcoat = f.paint.clearcoat
      paint.needsUpdate = true
    }
  }
}
