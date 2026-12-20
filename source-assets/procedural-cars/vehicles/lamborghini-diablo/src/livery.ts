import * as T from 'three'
import { V, mat, patch, sweep, PI, tex, type Finish } from './geometry'
import type { Style } from './car'

type Context = CanvasRenderingContext2D
const WHITE = '#f4f5f6',
  BLACK = '#0a0b10',
  ORANGE = '#ff610b',
  VIOLET = '#9654db',
  SILVER = '#ece7fb'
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
function number(c: Context, x: number, y: number, r: number) {
  disc(c, BLACK, x, y, r)
  disc(c, WHITE, x, y, r * 0.945)
  label(c, '91', x - 5, y, 1.46 * r, 1.13 * r, BLACK, 0.165, -4)
}
function sideMap(jota: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    block(c, jota ? VIOLET : ORANGE, 0, 0, 5120, 1280)
    c.translate(2560, 0)
    if (jota) {
      c.save()
      c.scale(s, 1)
      path(c, '#5328a1', 'M-967 1148 L-951 1124L503 1089L946 1105L946 1142Z')
      path(c, SILVER, 'M-954 1118L566 1083L577 1090L-957 1122Z')
      c.restore()
      const x = 0.101 * s * 1000
      label(c, 'JOTA', x, 812, 217, 52, SILVER, 0.36, 4)
      tricolor(c, x - 117, 850, 214, 8)
      return
    }
    c.save()
    c.scale(s, 1)
    path(c, BLACK, 'M-986 984 L-315 884L1036 345H2030V513L750 927L543 1167L-979 1186Z')
    path(c, WHITE, 'M-970 976 L-310 865L1010 343H1152L-294 899L-970 994Z')
    path(c, '#ffae0b', 'M-971 1003L-282 910L1110 380L1162 382L-283 923L-971 1018Z')
    path(c, BLACK, 'M-1890 1140 L-1544 582L-1485 690L-1663 1170H-1890Z')
    path(c, WHITE, 'M-1890 1126L-1547 582L-1546 606L-1890 1154Z')
    path(c, '#252831', 'M30 1059L1608 459L1726 491L570 1034Z')
    // Staggered chequers follow the rear wheel arch.
    c.save()
    c.transform(1, -0.276, -0.495, 1, 480, 607)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 18; i++) {
        if ((i + j) % 2 === 0 && i + j * 2 > 3 && i < 16)
          block(c, i < 6 ? '#8b8a8c' : WHITE, i * 83, j * 62, 83.7, 62.6)
      }
    c.restore()
    c.restore()
    number(c, -317 * s, 739, 184)
    label(c, 'CORSA', 191 * s, 857, 320, 57, WHITE, 0.28, 6)
    tricolor(c, 191 * s - 172, 897, 315, 8)
    label(c, 'SANT’AGATA', -419 * s, 1051, 402, 41, WHITE, 0.24, 16)
    label(c, 'OZ', -806 * s, 795, 110, 45, BLACK, 0.28, -7)
    label(c, 'RACING', -806 * s, 833, 119, 18, BLACK, 0.23, 7)
  })
}
function upperMap(id: string) {
  return tex(2048, 1536, (c) => {
    block(c, ORANGE, 0, 0, 2048, 1536)
    c.translate(1024, 0)
    if (id === 'Roof') {
      block(c, BLACK, -670, 0, 1340, 1536)
      c.save()
      c.translate(0, 771)
      c.rotate(PI / 2)
      number(c, 0, 0, 339)
      c.restore()
      return
    }
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      path(c, BLACK, 'M12 0H226L100 1536H12Z')
      path(c, WHITE, 'M241 0H269L140 1536H116Z')
      c.restore()
    }
    if (id === 'Bonnet') {
      number(c, 0, 905, 229)
      tricolor(c, -153, 1160, 306, 19)
    }
  })
}
// A swept, painted airfoil for the road cars. The racing configuration
// uses a raised black blade, thin mounting plates and separate end fences.
function buildAero(car: T.Group, f: Finish) {
  const street = new T.Group(),
    race = new T.Group(),
    special = new T.Group()
  street.name = 'Diablo • delta wing'
  race.name = 'Corsa • competition wing'
  special.name = 'Jota • side strakes'
  car.add(street, race, special)
  const carbon = mat(0x14151b, 0.44, 0.283)
  carbon.name = 'Carbon satin'
  const satin = mat(0x242632, 0.62, 0.29)
  const scoop = new T.Group()
  scoop.name = 'Jota • twin scoops'
  scoop.userData.dynamic = true
  car.getObjectByName('V12 cover')!.add(scoop)
  for (const s of [-1, 1]) {
    // Soften the aerofoil nose and taper it gradually towards the tips.
    const foil = (sport: boolean, u: number, t: number) => {
      const k = (1 - Math.cos(t * 2 * PI)) * 0.5
      const z = s * u * (sport ? 0.967 : 0.928)
      const x =
        (sport ? 1.97 : 1.956) + (0.222 - 0.047 * u ** 3) * k + (sport ? 0.031 : 0.068) * u * u
      const y = (sport ? 1.154 : 1.039) + 0.024 * k + 0.023 * (1 - u * u)
      const depth = (sport ? 0.014 : 0.023) * (1 - 0.39 * k) * Math.sin(2 * t * PI)
      return V(x, y + depth, z)
    }
    for (const sport of [false, true]) {
      const parent = sport ? race : street,
        m = sport ? carbon : f.paint
      patch(parent, 'Airfoil', m, 44, 34, (u, v) => foil(sport, u, v), s > 0)
      patch(parent, 'Tip', m, 32, 2, (u, v) => foil(sport, 1, u).lerp(foil(sport, 1, 0.29), v))
      const support = (u: number, v: number) =>
        V(
          1.947 + (sport ? 0.105 : 0.175) * u + (sport ? 0.062 : 0.074) * v,
          0.827 + (sport ? 0.354 : 0.245) * v,
          (0.659 + 0.026 * v) * s,
        )
      for (const side of [-1, 1]) {
        const offset = (v: number) => s * side * (sport ? 0.009 : 0.019 + 0.018 * (1 - v) ** 3)
        patch(parent, 'Wing pedestal', sport ? satin : m, 13, 15, (u, v) =>
          support(u, v).add(V(0, 0, offset(v))),
        )
        for (const k of [0, 1])
          if (side === 1)
            patch(parent, 'Upright return', m, 8, 14, (u, v) =>
              support(k, v).add(V(0, 0, (2 * u - 1) * offset(v))),
            )
      }
    }
    const fence = (u: number, v: number) =>
      V(1.936 + 0.317 * u + 0.036 * v, 1.092 + 0.153 * v + 0.016 * u, s * 0.966)
    patch(race, 'Endplate', carbon, 13, 7, fence)
    sweep(race, 'Pinstripe', f.paint, 0.005, (t) => fence(t, 0.935))
    const decal = mat(0xffffff, 0.12, 0.41)
    decal.name = 'Corsa • wing badge'
    decal.map = tex(400, 224, (c) => {
      block(c, '#11131a', 0, 0, 400, 224)
      label(c, '91', 197, 112, 208, 128, WHITE, 0.17, 0)
    })
    patch(race, 'Endplate sign', decal, 4, 4, (u, v) =>
      fence(0.117 + 0.755 * (s === 1 ? u : 1 - u), 0.063 + 0.795 * v).add(V(0, 0, 0.002 * s)),
    )
    for (let i = 0; i < 2; i++) {
      // Body-coloured diagonal fins in the two lower inlets.
      const fin = (u: number, v: number) =>
        V(
          0.227 + 0.146 * i + 0.093 * u + 0.158 * v,
          0.135 + 0.252 * v,
          s * (0.944 + 0.026 * Math.sin(PI * u) + 0.005 * v),
        )
      patch(special, 'Side blade', f.paint, 11, 8, fin)
      for (const j of [0, 1])
        patch(special, 'Fin return', f.paint, 3, 7, (u, v) =>
          fin(j, v).add(V(0, 0, -s * 0.093 * u)),
        )
    }
    const intake = (u: number, v: number) => {
      const c = 0.331 + 0.025 * v
      const w = 0.141 + 0.008 * Math.sin(PI * v)
      const fade = (1 - v) ** 1.34
      return V(
        0.923 + 0.856 * v + 0.019 * u * u,
        0.899 - 0.042 * v + (0.262 - 0.039 * u ** 4) * fade,
        s * (c + w * u),
      )
    }
    patch(scoop, 'Jota • raised duct', f.paint, 31, 36, (u, v) => intake(u * 2 - 1, v))
    for (const j of [-1, 1])
      patch(scoop, 'Duct flank', f.paint, 36, 12, (u, v) => {
        const p = intake(j, u)
        return p.lerp(V(p.x, 0.849 - 0.028 * u, p.z + 0.018 * s * j), v)
      })
    patch(scoop, 'Snorkel', f.paint, 36, 7, (u, v) => intake(2 * u - 1, 0).add(V(0, -0.25 * v, 0)))
    patch(scoop, 'Jota • ram air', f.seal, 37, 6, (u, v) =>
      intake(1.72 * u - 0.86, 0).add(V(-0.003, -0.016 - 0.059 * v, 0)),
    )
    for (const h of [0, 1, 2])
      sweep(scoop, 'Ram grille', satin, 0.002, (u) =>
        intake(1.72 * u - 0.86, 0).add(V(-0.005, -0.028 - 0.019 * h, 0)),
      )
  }
  return (style: Style) => {
    street.visible = style !== 'corsa'
    race.visible = style === 'corsa'
    special.visible = scoop.visible = style === 'jota'
  }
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
    if (!uv || ['Mirror', 'Skirt'].includes(key)) return
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (key === 'Left' || key === 'Right') uv.setXY(i, 0.5 + (sign * p.x) / 5.12, p.y / 1.28)
      else {
        const zero = key === 'Bonnet' ? -0.99 : key === 'Roof' ? 0.89 : 2.525
        uv.setXY(i, 0.5 + p.z / 2.048, 1 - (zero - p.x) / 1.536)
      }
    }
  })
  const setAero = buildAero(car, f)
  return (rgb: number, metal: number, style: Style) => {
    setAero(style)
    const street = style === 'plain',
      jota = style === 'jota',
      race = style === 'corsa'
    const name = street ? 'Diablo' : jota ? 'Jota' : 'Corsa'
    const color = street ? rgb : jota ? 0x9654db : 0xff610b
    f.paint.name = name + ' • body'
    f.paint.color.setHex(color)
    f.paint.metalness = street ? metal : jota ? 0.376 : 0.201
    f.paint.roughness = street ? 0.189 : jota ? 0.205 : 0.225
    f.paint.clearcoat = street ? 0.68 : jota ? 0.854 : 0.59
    for (const [id, paint] of coatings) {
      const title = name + ' • ' + id
      const side = id === 'Left' || id === 'Right'
      const mapped = (!street && side) || (race && ['Bonnet', 'Deck', 'Roof'].includes(id))
      if (mapped && !maps.has(title))
        maps.set(title, side ? sideMap(jota, id === 'Left' ? 1 : -1) : upperMap(id))
      paint.name = title
      paint.map = mapped ? maps.get(title)! : null
      const black = race && (id === 'Mirror' || id === 'Skirt')
      paint.color.setHex(black ? 0x111216 : mapped ? 0xffffff : color)
      paint.metalness = f.paint.metalness
      paint.roughness = f.paint.roughness
      paint.clearcoat = f.paint.clearcoat
      paint.needsUpdate = true
    }
  }
}
