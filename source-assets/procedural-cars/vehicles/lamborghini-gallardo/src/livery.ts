import * as T from 'three'
import { V, add, mix, mat, patch, sweep, PI, tex, type Finish } from './geometry'
import type { Style } from './car'
import { wind } from './canopy'
type Context = CanvasRenderingContext2D
const BLUE = '#7acbf1',
  ORANGE = '#ff5d0a',
  NAVY = '#081c39',
  BLACK = '#151820',
  LIME = '#bdff00',
  WHITE = '#fafbfa'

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
function gulf(c: Context, x: number, y: number, w: number) {
  c.save()
  c.translate(x, y)
  c.scale(w / 240, w / 240)
  for (const [i, ink] of [WHITE, NAVY, ORANGE].entries()) disc(c, ink, 0, 0, 99 - [0, 5, 11][i])
  for (const [i, ink] of [WHITE, NAVY, WHITE].entries()) {
    const r = [0, 4, 9][i]
    c.fillStyle = ink
    c.beginPath()
    c.roundRect(-120 + r, -45 + r, 240 - 2 * r, 90 - 2 * r, 35 - r)
    c.fill()
  }
  label(c, 'Gulf', 0, 0, 180, 59, '#092b55', 0, -5)
  c.restore()
}
function roundel(c: Context, x: number, y: number, r: number) {
  for (const [i, col] of [WHITE, NAVY, WHITE].entries())
    disc(c, col, x, y, r * [1, 0.977, 0.946][i])
  label(c, '6', x, y - 1, r * 1.06, r * 1.54, '#091629', 0.09)
}
function numberBox(c: Context, x: number, y: number, scale = 1) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  path(c, WHITE, 'M-173 -154H173V154H-173Z')
  block(c, BLACK, -167, -148, 334, 296)
  block(c, LIME, -166, -147, 332, 46)
  label(c, 'SUPER TROFEO', 0, -124, 273, 25, BLACK, 0.17, 3)
  label(c, '63', -5, 9, 288, 185, WHITE, 0.155, -3)
  tricolor(c, -129, 119, 258, 7)
  c.restore()
}
// Coordinates in millimeters in each elevation. Project *before* batching,
// allowing the door to carry the full painted field with it as it swings out.
function sideMap(isGulf: boolean, s: number) {
  return tex(4096, 1024, (c) => {
    c.scale(0.8, 0.8)
    block(c, isGulf ? BLUE : BLACK, 0, 0, 5120, 1280)
    c.translate(2560, 0)
    c.save()
    c.scale(s, 1)
    if (isGulf) {
      path(c, NAVY, 'M-1030 917L-305 941Q-58 947 223 903L980 797V1360H-1050Z')
      path(c, ORANGE, 'M-1016 932L-322 954Q-38 962 248 913L984 809V1134H-1016Z')
      path(c, NAVY, 'M-1016 1109H984V1240H-1016Z')
      path(c, ORANGE, 'M-1460 396H-1353L-1762 1110H-1869Z')
      path(c, NAVY, 'M-1484 396H-1468L-1877 1110H-1893ZM-1345 396H-1329L-1738 1110H-1754Z')
    } else {
      path(c, '#393e46', 'M-1340 1080L600 310H911L-675 1158H-1350Z')
      path(c, '#737579', 'M-1092 1083L845 210H915L-981 1074Z')
      path(c, LIME, 'M-909 1055L783 354L1370 284L1087 416L-569 1055Z')
      path(c, BLACK, 'M-832 1046L532 604L914 380L1210 351L-375 1081Z')
      path(c, '#30343c', 'M-812 1092L642 619L944 459L1081 464L61 1112Z')
      path(c, LIME, 'M-932 1063L215 1040L692 975L909 887L925 1037L432 1091L-920 1124Z')
      path(c, '#88af0a', 'M-922 1124L890 1066V1133H-922Z')
      for (let i = 0; i < 5; i++) {
        const x = 869 + 65 * i
        path(c, i === 4 ? LIME : '#484c56', `M${x} 571l102 -178h29l-102 178Z`)
      }
      path(c, LIME, 'M-1450 400H-1385L-1780 1101H-1891Z')
    }
    c.restore()
    if (isGulf) {
      roundel(c, -254 * s, 729, 222)
      gulf(c, -703 * s, 732, 236)
      gulf(c, 659 * s, 608, 203)
      label(c, 'GULF  RACING', -384 * s, 1022, 693, 61, NAVY, 0.18, 4)
    } else {
      numberBox(c, -270 * s, 731, 1.12)
      label(c, 'SQUADRA', -738 * s, 639, 214, 36, WHITE, 0.15)
      label(c, 'CORSE', -732 * s, 687, 205, 41, LIME, 0.15, 6)
      tricolor(c, -738 * s - 104, 721, 208, 7)
      label(c, 'V10', -723 * s, 866, 133, 52, WHITE, 0.2)
      label(c, 'SUPER TROFEO', -348 * s, 982, 686, 58, WHITE, 0.2, 6)
      label(c, 'PERTAMINA', 662 * s, 596, 314, 44, WHITE, 0.19)
      label(c, 'PIRELLI', 662 * s, 658, 185, 31, LIME, 0.17, 5)
    }
  })
}
// The bonnet has its own projection, and roof and rear deck share the same centerline.
function topMap(isGulf: boolean, part: string) {
  return tex(2048, 1536, (c) => {
    block(c, isGulf ? BLUE : BLACK, 0, 0, 2048, 1536)
    c.translate(1024, 0)
    if (isGulf) {
      block(c, NAVY, -206, 0, 412, 1536)
      block(c, ORANGE, -182, 0, 364, 1536)
      if (part === 'Bonnet') {
        roundel(c, 0, 936, 233)
        for (const sign of [-1, 1]) gulf(c, sign * 413, 785, 196)
      } else if (part === 'Roof') roundel(c, 0, 746, 336)
    } else {
      if (part === 'Bonnet') {
        for (const s of [-1, 1]) {
          c.save()
          c.scale(s, 1)
          path(c, '#545761', 'M256 1220L720 369H1001L357 1151L300 1233Z')
          path(c, LIME, 'M102 1314L648 402H804L248 1271L256 1536H150Z')
          path(c, BLACK, 'M117 1356L493 775L636 605L181 1356L204 1536H90Z')
          path(c, LIME, 'M484 680L677 329L719 289L382 880Z')
          c.restore()
        }
        numberBox(c, 0, 901, 1.24)
        label(c, 'SQUADRA CORSE', 0, 652, 503, 51, WHITE, 0.19, 2)
        tricolor(c, -166, 693, 332, 9)
      } else {
        for (const x of [-482, 424]) block(c, LIME, x, 0, 58, 1536)
        if (part === 'Roof') {
          label(c, '63', 0, 720, 678, 485, WHITE, 0.21, -2)
          tricolor(c, -285, 1011, 570, 15)
        } else label(c, 'SQUADRA CORSE', 0, 574, 630, 64, WHITE, 0.18, 5)
      }
    }
  })
}
function buildAero(car: T.Group, f: Finish) {
  const group = new T.Group()
  group.name = 'Trofeo • Rear wing'
  car.add(group)
  const lime = mat(0xb6ff00, 0.107, 0.285)
  lime.name = 'Trofeo • Lime'
  const weave = mat(0xededed, 0.33, 0.28)
  weave.name = 'Trofeo • Carbon weave'
  weave.map = tex(1024, 128, (c) => {
    block(c, '#101319', 0, 0, 1024, 128)
    for (let j = 0; j < 128; j += 4)
      for (let i = 0; i < 1024; i += 4) block(c, (i + j) % 8 ? '#21242b' : '#181b23', i, j, 4, 4)
    label(c, 'LAMBORGHINI', 512, 62, 569, 77, WHITE, 0.075, 12)
  })
  const surface = (u: number, v: number) => {
    const z = (2 * u - 1) * 0.915
    return V(
      1.874 + 0.245 * v + 0.044 * z * z,
      1.114 + 0.032 * v - 0.018 * Math.sin(v * PI) - 0.014 * z * z,
      z,
    )
  }
  patch(group, 'Airfoil', weave, 56, 9, surface)
  patch(group, 'Airfoil underside', f.dark, 56, 9, (u, v) =>
    surface(u, v).add(V(0, -0.013 - 0.009 * Math.sin(PI * v), 0)),
  )
  for (const e of [0, 1])
    patch(group, 'Gurney flap', e ? lime : f.seal, 56, 3, (u, v) =>
      surface(u, e).add(V(0, mix(-0.014, e ? 0.008 : 0, v), 0)),
    )
  for (const s of [-1, 1]) {
    const mount = add(
      group,
      'Pedestal',
      new T.BoxGeometry(0.123, 0.022, 0.069),
      f.dark,
      1.94,
      0.854,
      0.37 * s,
    )
    mount.rotation.z = -0.049
    const profile = new T.Shape()
    profile.moveTo(-0.052, 0)
    profile.lineTo(0.047, 0)
    profile.lineTo(0.133, 0.211)
    profile.lineTo(0.146, 0.248)
    profile.lineTo(-0.012, 0.248)
    profile.lineTo(0.011, 0.199)
    profile.lineTo(-0.052, 0)
    const hole = new T.Path()
    hole.moveTo(0.014, 0.067)
    hole.lineTo(0.049, 0.21)
    hole.lineTo(0.083, 0.21)
    hole.lineTo(0.027, 0.067)
    hole.closePath()
    profile.holes.push(hole)
    add(
      group,
      'Pylon',
      new T.ExtrudeGeometry(profile, {
        depth: 0.019,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelSegments: 2,
      }),
      f.dark,
      1.94,
      0.855,
      s * 0.37 - 0.0095,
    )
    const plate = new T.Shape()
    plate.moveTo(-0.143, -0.017)
    plate.lineTo(-0.102, 0.051)
    plate.lineTo(0.147, 0.099)
    plate.lineTo(0.161, -0.042)
    plate.lineTo(-0.055, -0.077)
    plate.closePath()
    add(
      group,
      'Endplate',
      new T.ExtrudeGeometry(plate, {
        depth: 0.012,
        bevelSize: 0.004,
        bevelThickness: 0.002,
        bevelSegments: 2,
      }),
      f.dark,
      2.037,
      1.1,
      s * 0.916 - 0.006,
    )
    const mark = mat(0xffffff, 0.13, 0.255)
    mark.name = 'Trofeo • Endplate'
    mark.map = tex(512, 190, (c) => {
      block(c, '#12151a', 0, 0, 512, 190)
      label(c, '63', 252, 97, 248, 144, LIME, 0.18, -6)
    })
    patch(group, 'Wing number', mark, 3, 2, (u, v) =>
      V(2.065 + s * (u - 0.5) * 0.208, 1.108 + (v - 0.5) * 0.083, 0.925 * s),
    )
    sweep(group, 'Lime trim', lime, 0.006, (u) =>
      V(1.935 + u * 0.249, 1.151 + u * 0.048, s * 0.918),
    )
    for (const x of [1.949, 2.145])
      add(
        group,
        'Wing fastener',
        new T.SphereGeometry(0.0065, 10, 6),
        f.chrome,
        x,
        1.099,
        s * 0.926,
      )
    // Slim extensions below the sills.
    add(
      group,
      'Carbon skirt',
      new T.BoxGeometry(1.75, 0.024, 0.124),
      f.dark,
      -0.009,
      0.129,
      0.892 * s,
    )
    add(
      group,
      'Skirt accent',
      new T.BoxGeometry(1.744, 0.008, 0.009),
      lime,
      -0.009,
      0.125,
      0.955 * s,
    )
  }
  const screen = new T.Group()
  screen.name = 'Race • Windshield banner'
  car.add(screen)
  const vinyl = mat(0xffffff, 0.03, 0.55)
  vinyl.name = 'Visor'
  patch(screen, 'Sunstrip', vinyl, 60, 5, (u, v) =>
    wind(2 * u - 1, 0.846 + 0.148 * v).add(V(-0.005, 0.006, 0)),
  )
  const banners = [false, true].map((isGulf) =>
    tex(1536, 195, (c) => {
      block(c, isGulf ? NAVY : '#0c0d11', 0, 0, 1536, 195)
      if (isGulf) {
        label(c, 'GULF RACING', 768, 96, 990, 101, WHITE, 0.19, 8)
        for (const x of [142, 1394]) gulf(c, x, 94, 206)
        block(c, ORANGE, 0, 176, 1536, 19)
      } else {
        label(c, 'LAMBORGHINI', 768, 94, 1052, 108, WHITE, 0.09, 11)
        for (const x of [114, 1422]) tricolor(c, x - 64, 86, 128, 22)
        block(c, LIME, 0, 176, 1536, 19)
      }
    }),
  )
  return (style: Style) => {
    group.visible = style === 'trofeo'
    screen.visible = style !== 'plain'
    vinyl.map = banners[Number(style === 'gulf')]
    vinyl.needsUpdate = true
  }
}
const FLANKS = new Set([
  'Fender',
  'Upper quarter',
  'Rolled arch',
  'Quarter',
  'Shoulder line',
  'Door',
  'Rocker',
  'Intake edge',
  'Flush handle',
  'Front arch face',
  'Arch return',
  'Side recess',
  'Front wing contour',
])
function panelName(name: string, side: number) {
  if (FLANKS.has(name)) return side > 0 ? 'Left' : 'Right'
  if (
    name === 'Bull nose' ||
    name.startsWith('Bonnet') ||
    name === 'Painted bumper lip' ||
    name.startsWith('Bumper lip •')
  )
    return 'Bonnet'
  if (
    name === 'Rear deck' ||
    name === 'Upper radius' ||
    name === 'Deck frame' ||
    name === 'Raised trailing edge' ||
    name === 'Bumper'
  )
    return 'Deck'
  if (name === 'Roof') return 'Roof'
  if (name === 'Dihedral mirror' || name === 'Mirror bridge') return 'Mirror'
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
    if (key === 'Mirror') return
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (key === 'Left' || key === 'Right') uv.setXY(i, 0.5 + (sign * p.x) / 5.12, p.y / 1.28)
      else {
        const zero = key === 'Bonnet' ? -0.81 : key === 'Roof' ? 0.89 : 2.525
        uv.setXY(i, 0.5 + p.z / 2.048, 1 - (zero - p.x) / 1.536)
      }
    }
  })
  const aero = buildAero(car, f)
  return (rgb: number, metal: number, style: Style) => {
    const street = style === 'plain',
      g = style === 'gulf'
    aero(style)
    f.paint.name = street ? 'Strada • Giallo' : g ? 'Gulf • Azzurro' : 'Trofeo • Carbonio'
    f.paint.color.setHex(street ? rgb : g ? 0x7acbf1 : 0x151820)
    f.paint.metalness = street ? metal : g ? 0.165 : 0.382
    f.paint.roughness = street ? 0.199 : g ? 0.247 : 0.365
    f.paint.clearcoat = street ? 0.65 : g ? 0.5 : 0.23
    for (const [id, paint] of coatings) {
      const title = (street ? 'Strada' : g ? 'Gulf' : 'Trofeo') + ' • ' + id
      const mapped = !street && id !== 'Mirror'
      if (mapped && !maps.has(title)) {
        maps.set(
          title,
          id === 'Left' || id === 'Right' ? sideMap(g, id === 'Left' ? 1 : -1) : topMap(g, id),
        )
      }
      paint.name = title
      paint.map = mapped ? maps.get(title)! : null
      paint.color.setHex(street ? rgb : mapped ? 0xffffff : g ? 0xff6215 : 0xb6ff00)
      paint.metalness = f.paint.metalness
      paint.roughness = f.paint.roughness
      paint.clearcoat = f.paint.clearcoat
      paint.needsUpdate = true
    }
  }
}
