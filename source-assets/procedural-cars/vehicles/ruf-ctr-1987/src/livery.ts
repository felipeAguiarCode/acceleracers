import * as T from 'three'
import { type Finish, PI, clamp, tex, V, mat, patch, mix } from './geometry'
import { windshield } from './canopy'

import { FRONT, skin } from './body'
export type Style = 'plain' | 'rexy'
type Ctx = CanvasRenderingContext2D
const WHITE = '#fffdf4',
  RED = '#d51018',
  BLACK = '#060c13',
  GREEN = '#05c963',
  DARK = '#01552f',
  MID = '#01944c',
  DEEP = '#082a20',
  GUM = '#691b16'
function local(c: Ctx, x: number, y: number, draw: () => void, scale = 1, angle = 0) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.rotate(angle)
  draw()
  c.restore()
}
function text(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  color = BLACK,
  slant = 0,
  bold = 0.011,
) {
  local(c, x, y, () => {
    c.font = '900 100px Arial,sans-serif'
    const m = c.measureText(label)
    const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
    c.transform(w / m.width, 0, (-slant * h) / height, h / height, 0, 0)
    c.fillStyle = c.strokeStyle = color
    c.lineJoin = 'round'
    c.lineWidth = 100 * bold
    c.textAlign = 'center'
    const y0 = height * 0.5 - m.actualBoundingBoxDescent
    c.strokeText(label, 0, y0)
    c.fillText(label, 0, y0)
  })
}
function fill(c: Ctx, color: string, path: string) {
  c.fillStyle = color
  c.fill(new Path2D(path))
}
function bar(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function ruf(c: Ctx, x: number, y: number, w: number, color: string) {
  local(
    c,
    x,
    y,
    () => {
      c.translate(-164, -47)
      c.fillStyle = color
      c.fill(
        new Path2D(
          'M0 90L63 0H137C171 0 155 51 114 53L121 65Q120 59 128 49L163 0H197L162 50C143 78 179 78 198 48L232 0H327L311 21H250L242 33H297L282 54H225C191 103 136 107 105 77L74 50L46 90Z M94 21L84 35H108C121 35 129 21 116 21Z',
        ),
        'evenodd',
      )
    },
    w / 327,
  )
}
function stroke(c: Ctx, d: string, color: string, w: number) {
  c.strokeStyle = color
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = w
  c.stroke(new Path2D(d))
}
function spot(c: Ctx, x: number, y: number, rx: number, ry: number, angle = 0, color = MID) {
  local(
    c,
    x,
    y,
    () => {
      c.scale(rx / 100, ry / 100)
      fill(
        c,
        color,
        'M-95 -4 Q-99 -86 -41 -90 C29 -103 88 -72 96 -2 Q100 58 53 90 Q-3 112 -51 69 Q-89 45 -95 -4',
      )
    },
    1,
    angle,
  )
}
function panel77(c: Ctx, x: number, y: number, w: number) {
  local(
    c,
    x,
    y,
    () => {
      bar(c, -166, -180, 332, 360, BLACK)
      bar(c, -160, -174, 320, 348, WHITE)
      bar(c, -160, -113, 320, 231, RED)
      text(c, -43, -144, 185, 34, 'Weather', BLACK, 0.005, 0.018)
      text(c, 91, -144, 88, 34, 'Tech', RED, 0.005, 0.018)
      text(c, -4, 1, 276, 186, '77', WHITE, 0.1, 0.009)
      bar(c, -159, 118, 318, 55, BLACK)
      text(c, -94, 146, 94, 25, 'IMSA', WHITE, 0.15, 0.015)
      bar(c, -11, 123, 159, 45, RED)
      text(c, 69, 145, 141, 27, 'GTD PRO', WHITE, 0.15, 0.012)
    },
    w / 332,
  )
}
function tooth(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  lean: number,
  gold = false,
  s = 1,
) {
  local(c, x, y, () => {
    const d = 'M-44 8 C-42 -8 35 -8 44 3 Q48 37 12 90 Q4 103 -5 95 C-19 83 -49 36 -44 8Z'
    c.transform(w / 100, 0, lean / 100, h / 100, 0, 0)
    const ivory = c.createLinearGradient(-41, 0, 19, 48)
    ivory.addColorStop(0, gold ? '#ffb70a' : '#e5d9b9')
    ivory.addColorStop(0.37, gold ? '#fff15d' : '#fffef2')
    ivory.addColorStop(1, gold ? '#ffb90e' : '#fbf9e9')
    const p = new Path2D(d)
    c.fillStyle = ivory
    c.fill(p)
    stroke(c, d, BLACK, 3)
    fill(c, gold ? '#d08c00' : '#e6e1da', 'M43 9 Q41 47 3 96 Q48 47 43 9')
    if (gold) c.scale(s, 1)
    if (gold) text(c, 0, 28, 52, 18, '77', '#8d4c06', 0.07)
  })
}
// The front is wrapped in arc coordinates. The painted panels stop at the
// openings for the lenses and the cooler, keeping the geometry unobstructed.
function jaw() {
  return tex(3600, 660, (c) => {
    c.scale(1.5, 1.5)
    bar(c, 0, 0, 2400, 440, GREEN)
    c.translate(1200, 0)
    for (const s of [-1, 1])
      local(c, 0, 0, () => {
        c.scale(s, 1)
        const lid = 'M-2 25 C327 24 454 55 655 163 C819 252 941 230 1071 144'
        const base = ' Q1041 338 815 357 Q523 398 -3 386 Z'
        fill(c, BLACK, lid + base)
        stroke(c, lid, GUM, 18)
        stroke(c, lid, BLACK, 8)
        stroke(c, 'M445 391 C792 371 975 342 1049 235', DEEP, 12)
        stroke(c, 'M1002 175 Q1064 102 1110 170', GUM, 10)
        stroke(c, 'M984 166 Q1069 56 1144 189', DARK, 7)
        stroke(c, 'M1055 144 Q1112 141 1123 200', BLACK, 4)
        for (const [k, [x, y, w, h, l]] of [
          [46, 34, 98, 144, -9],
          [142, 36, 100, 147, -14],
          [240, 43, 104, 146, -14],
          [337, 57, 101, 134, -12],
          [427, 78, 88, 130, -5],
          [510, 105, 80, 76, 3],
          [589, 137, 69, 46, 7],
          [779, 226, 60, 60, 8],
          [839, 226, 57, 62, 9],
          [897, 219, 54, 63, 7],
          [953, 201, 56, 63, 4],
          [1009, 176, 61, 63, 2],
        ].entries()) {
          tooth(c, x, y, w, h, l, (k === 2 && s === 1) || (k === 4 && s === -1), s)
        }
        for (const [x, y, w, h, l] of [
          [413, 368, 111, -98, -8],
          [513, 364, 89, -64, -4],
          [600, 358, 90, -62, -3],
          [686, 350, 85, -55, 6],
          [771, 344, 84, -59, 12],
          [849, 334, 74, -41, 12],
          [917, 307, 57, -32, 17],
          [976, 269, 53, -40, 22],
        ])
          tooth(c, x, y, w, h, l)
        spot(c, 875, 36, 67, 20, -0.14)
        spot(c, 1042, 54, 36, 15, 0.42)
        for (let k = 0; k < 3; k++) stroke(c, 'M-4 16 Q257 3 453 55', DARK, 2)
      })
  })
}
function snout() {
  return tex(2052, 720, (c) => {
    c.scale(1.2, 1.2)
    bar(c, 0, 0, 1710, 600, GREEN)
    c.translate(855, 0)
    for (const s of [-1, 1])
      local(c, 0, 0, () => {
        c.scale(s, 1)
        local(c, 196, 316, () => {
          fill(c, DEEP, 'M-128 49 Q-42 -57 107 14 Q147 38 91 43 Q-55 70 -128 49')
          fill(c, BLACK, 'M-79 38 Q-14 -35 78 22 Q16 49 -79 38')
          fill(c, '#c95513', 'M-59 39Q-23 4 55 25 Q10 19 -3 42Z')
          stroke(c, 'M-142 40 Q-52 -69 112 -12', GUM, 14)
          stroke(c, 'M-144 67 Q-51 86 87 61', GUM, 9)
          stroke(c, 'M-126 -5 Q-59 -76 53 -44', DARK, 7)
        })
        spot(c, 97, 177, 55, 29, -0.44)
        spot(c, 233, 129, 22, 19, -0.66)
        spot(c, 381, 239, 36, 25, -0.03)
        stroke(c, 'M417 104 Q505 481 738 386', GUM, 16)
        stroke(c, 'M408 211 Q490 444 619 424', DARK, 8)
        stroke(c, 'M424 274 Q451 400 560 432', DARK, 5)
      })
  })
}
function bonnet() {
  return tex(1680, 1536, (c) => {
    c.scale(1.5, 1.5)
    bar(c, 0, 0, 1120, 1024, GREEN)
    c.translate(560, 0)
    for (const s of [-1, 1])
      local(c, 0, 0, () => {
        c.scale(s, 1)
        spot(c, 411, 249, 84, 43, 0.5)
        spot(c, 325, 609, 53, 90, 0.25)
        spot(c, 138, 722, 85, 40, -0.3)
        spot(c, 379, 796, 52, 31, 0.47)
        spot(c, 481, 515, 38, 26, -0.66)
        spot(c, 282, 166, 32, 32, 0.6)
        spot(c, 45, 852, 33, 23, 0.3, DARK)
      })
    panel77(c, 0, 352, 449)
    ruf(c, 0, 648, 240, WHITE)
  })
}
function flank(s: number) {
  return tex(3648, 1344, (c) => {
    bar(c, 0, 0, 3648, 1344, GREEN)
    c.translate(1824, 1344)
    c.scale(s, 1)
    const label = (x: number, y: number, draw: () => void) =>
      local(c, x, -y, () => {
        c.scale(s, 1)
        draw()
      })
    for (const [x, y, r, h, a] of [
      [-1491, 608, 49, 62, -0.32],
      [-1296, 732, 44, 35, 0.1],
      [-1010, 780, 54, 28, 0.2],
      [-861, 708, 76, 40, -0.5],
      [-744, 618, 57, 84, 0.35],
      [-651, 763, 29, 32, 0],
      [-113, 678, 62, 80, 0.52],
      [-86, 475, 31, 28, 0.08],
      [56, 399, 79, 84, -0.33],
      [228, 467, 49, 55, 0.02],
      [399, 384, 26, 18, 0.57],
      [408, 640, 62, 46, 0.28],
      [610, 690, 96, 117, 0.82],
      [663, 493, 58, 60, 1.03],
      [778, 642, 45, 52, -0.23],
      [898, 774, 36, 35, 0],
      [967, 934, 74, 51, 0.56],
      [1073, 880, 24, 19, 0],
      [1465, 687, 50, 74, -0.1],
      [1569, 542, 25, 31, 0],
      [1534, 343, 23, 31, 0],
      [1549, 777, 39, 27, -0.22],
    ])
      spot(c, x, -y, r, h, a, x === 56 || x === 228 || x === -113 || x === 663 ? DARK : MID)
    for (const [d, r] of [
      ['M-738 -259 C-826 -893 -1314 -799 -1443 -586', 0.7],
      ['M681 -189 C677 -644 986 -788 1271 -678 Q1495 -598 1510 -330', 1],
      ['M746 -376 Q740 -545 895 -655', 0.64],
      ['M718 -154 C710 -270 647 -363 554 -370', 0.88],
      ['M-746 -367 L-695 -614 Q-656 -714 -682 -756', 0.71],
    ] as const) {
      stroke(c, d, DARK, 23 * r)
      stroke(c, d, GUM, 9 * r)
    }
    // A tiny, two-fingered forelimb follows the door when it opens.
    const arm =
      'M314 -818 Q296 -767 321 -735 Q320 -686 231 -696 Q157 -714 88 -680 Q57 -651 -33 -671 Q-77 -673 -74 -620 Q-56 -598 -23 -591 Q-13 -548 19 -554 Q54 -554 73 -631 Q177 -626 217 -637 Q380 -652 364 -755'
    fill(c, GREEN, arm)
    stroke(c, arm, DARK, 27)
    stroke(c, arm, '#9e2316', 11)
    stroke(c, 'M233 -671 Q128 -692 38 -650', MID, 11)
    spot(c, 239, -752, 22, 27, 0.2)
    spot(c, 207, -776, 13, 14)
    spot(c, 277, -779, 9, 14)
    spot(c, 150, -665, 15, 11, 0.2)
    spot(c, 21, -635, 13, 13)
    for (const [x, y, r] of [
      [-58, -619, -0.08],
      [13, -568, -0.41],
    ])
      local(
        c,
        x,
        y,
        () => {
          const d = 'M-12 -18 Q-73 3 -64 83 Q-15 61 22 20 Q31 -12 -12 -18Z'
          fill(c, WHITE, d)
          fill(c, '#cebe97', 'M-63 80 Q-29 59 22 8 Q23 27 -63 80')
          stroke(c, d, GUM, 8)
          stroke(c, d, BLACK, 3)
        },
        1,
        r,
      )
    // Hind foot along the sill
    stroke(c, 'M-42 -254 Q154 -309 307 -266 Q418 -332 537 -263 Q626 -301 751 -258', DARK, 21)
    stroke(c, 'M-52 -240 Q124 -274 309 -249 Q418 -308 533 -250 Q603 -282 756 -239', GUM, 9)
    for (const [i, x] of [49, 268, 462].entries())
      local(
        c,
        x,
        -202,
        () => {
          const d = 'M-94 3 Q-38 -56 48 -23 Q104 5 116 94 L-118 94 Q-117 33 -94 3Z'
          fill(c, WHITE, d)
          fill(
            c,
            '#dbd3b8',
            'M-94 3 Q-39 -56 49 -20 Q26 -23 4 -13 Q-88 7 -99 96 L-118 96 Q-117 27 -94 3Z',
          )
          stroke(c, d, GUM, 13)
          stroke(c, d, BLACK, 5)
        },
        1 - i * 0.075,
        0.045 * i,
      )
    for (let i = 0; i < 3; i++) stroke(c, 'M' + (619 + i * 48) + ' -228 l40 121', GUM, 10)
    label(-382, 551, () => panel77(c, 0, 0, 344))
    label(-382, 334, () => {
      text(c, 0, 0, 308, 46, 'Multimatic', WHITE, 0.14, 0.026)
      fill(c, RED, 'M-140 41 Q-1 2 132 43 L166 32 L143 70 L-99 70Z')
      text(c, 4, 50, 210, 22, 'YELLOWBIRD', '#ffe65e', 0.28, 0.018)
    })
    label(-387, 175, () => {
      bar(c, -145, -25, 290, 50, WHITE)
      text(c, 0, 0, 243, 31, 'RUF  CTR', RED, 0.14, 0.026)
    })
    label(649, 417, () => {
      ruf(c, 0, 0, 140, WHITE)
      text(c, 0, 38, 113, 19, 'BITURBO', WHITE, 0.16)
    })
    label(1091, 735, () => text(c, 0, 0, 203, 33, 'REXY', WHITE, 0.16, 0.039))
  })
}
function roof() {
  return tex(1920, 1440, (c) => {
    c.scale(1.5, 1.5)
    bar(c, 0, 0, 1280, 960, GREEN)
    c.translate(640, 0)
    for (const s of [-1, 1])
      local(c, 0, 0, () => {
        c.scale(s, 1)
        spot(c, 291, 252, 75, 41, 0.36)
        spot(c, 445, 207, 31, 23, -0.06, DARK)
        spot(c, 431, 441, 54, 91, 0.4)
        spot(c, 412, 670, 74, 44, 0.24)
        spot(c, 261, 727, 32, 36, 0.69, DARK)
        spot(c, 96, 722, 32, 26, 0.53)
      })
    text(c, 4, 465, 563, 367, '77', DEEP, 0.16, 0.103)
    text(c, 0, 451, 563, 367, '77', WHITE, 0.16, 0.017)
  })
}
function banner() {
  return tex(2048, 192, (c) => {
    bar(c, 0, 0, 2048, 192, WHITE)
    for (const s of [-1, 1])
      local(c, 1024, 0, () => {
        c.scale(s, 1)
        fill(c, RED, 'M650 0L754 192H1030V0Z')
        fill(c, BLACK, 'M627 0L731 192H709L605 0Z')
        local(c, 873, 98, () => {
          c.scale(s, 1)
          text(c, 0, 0, 188, 103, '77', WHITE, 0.19, 0.02)
        })
      })
    ruf(c, 1024, 97, 529, BLACK)
  })
}
function apron() {
  return tex(2048, 652, (c) => {
    bar(c, 0, 0, 2048, 652, GREEN)
    for (const s of [-1, 1])
      local(c, 1024, 652, () => {
        c.scale(s, 1)
        spot(c, 442, -474, 70, 39, 0.22)
        spot(c, 326, -201, 43, 34, 0.22)
        spot(c, 709, -254, 48, 92, 0.25)
        spot(c, 826, -461, 54, 45, -0.23, DARK)
        stroke(c, 'M694 -187 Q760 -307 776 -520', GUM, 9)
      })
  })
}
function deck() {
  return tex(3072, 576, (c) => {
    c.scale(1.5, 1.5)
    bar(c, 0, 0, 2048, 384, GREEN)
    c.translate(1024, 0)
    for (const s of [-1, 1])
      local(c, 0, 0, () => {
        c.scale(s, 1)
        spot(c, 621, 143, 56, 40, 0.25)
        spot(c, 364, 102, 35, 18, 0.33)
        spot(c, 244, 213, 46, 25, -0.34)
        spot(c, 274, 160, 22, 13, 0.41, DARK)
        spot(c, 690, 214, 23, 26, -0.26, DARK)
      })
    local(
      c,
      0,
      194,
      () => {
        text(c, 1, 4, 326, 58, 'REXY', DEEP, 0.2, 0.148)
        text(c, 0, 0, 326, 58, 'REXY', WHITE, 0.2, 0.011)
      },
      1,
      -0.052,
    )
  })
}
const SIDES = new Set([
  'CTR flank',
  'CTR arch',
  'Arch bead',
  'Side skirt',
  'Skirt cap',
  'Lower sill',
  'Door surround',
  'Door skin',
  'Rear pillar',
  'Quarter surround',
])
const PANELS: Record<string, string> = {
  'Rear lid': 'Deck',
  'Rear deck': 'Deck',
  'CTR bumper': 'Jaw',
  'CTR bow': 'Snout',
  Bonnet: 'Bonnet',
  'Cup mirror': 'Mirror',
  'Coupe roof': 'Roof',
  'Rear apron': 'Apron',
}
const PAINTERS: Record<string, () => T.CanvasTexture> = {
  Deck: deck,
  Left: () => flank(1),
  Right: () => flank(-1),
  Visor: banner,
  Bonnet: bonnet,
  Roof: roof,
  Snout: snout,
  Jaw: jaw,
  Apron: apron,
}
export function installLivery(car: T.Group, body: T.Group, f: Finish) {
  const visor = patch(body, 'Visor', mat(0xffffff, 0.12, 0.32), 67, 8, (u, v) =>
    windshield((u * 2 - 1) * 0.941, mix(0.751, 0.926, v)).add(V(-0.003, 0.003, 0)),
  )
  visor.userData.dynamic = true
  const paints = new Map<string, T.MeshPhysicalMaterial>()
  car.updateMatrixWorld(true)
  const strips: T.Object3D[] = []
  car.traverse((o) => {
    if (['Impact strip', 'Jacking point', 'Skirt seal'].includes(o.name)) {
      o.userData.dynamic = true
      strips.push(o)
    }
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const side = SIDES.has(o.name)
    if (!side && !PANELS[o.name]) return
    const geo = o.geometry as T.BufferGeometry
    geo.computeBoundingBox()
    const s = geo.boundingBox!.getCenter(V(0, 0, 0)).applyMatrix4(o.matrixWorld).z > 0 ? 1 : -1
    const panel = side ? (s === 1 ? 'Left' : 'Right') : PANELS[o.name]
    if (!paints.has(panel)) paints.set(panel, f.paint.clone())
    o.material = paints.get(panel)!
    const pos = geo.getAttribute('position'),
      uv = geo.getAttribute('uv'),
      pt = V(0, 0, 0)
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = pt.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (side) uv.setXY(i, 0.5 + (x * s) / 3.648, y / 1.344)
      else if (panel === 'Deck') uv.setXY(i, 0.5 - z / 2.048, (y - 0.491) / 0.384)
      else if (panel === 'Snout') uv.setXY(i, 0.5 + z / 1.71, (x + 2.17) / 0.6)
      else if (panel === 'Bonnet') uv.setXY(i, 0.5 + z / 1.12, (x + 1.65) / 1.024)
      else if (panel === 'Roof') uv.setXY(i, 0.5 + z / 1.28, (x + 0.173) / 0.96)
      else if (panel === 'Apron') uv.setXY(i, 0.5 - z / 2.048, y / 0.652)
      else if (panel === 'Jaw')
        uv.setXY(
          i,
          0.5 + Math.asin(clamp(z / skin(FRONT, y, 1).z, -1, 1)) / PI,
          1 - (0.518 - y) / 0.44,
        )
    }
  })
  const maps = new Map<string, T.CanvasTexture>()
  const load = (name: string) => {
    if (!maps.has(name)) maps.set(name, PAINTERS[name]())
    return maps.get(name)!
  }
  return (color: number, metal: number, style: Style) => {
    const race = style === 'rexy'
    f.paint.color.setHex(race ? 0x05c963 : color)
    f.paint.metalness = race ? 0.112 : metal
    visor.visible = race
    for (const trim of strips) trim.visible = !race
    const m = visor.material as T.MeshStandardMaterial
    m.name = 'RUF • Windshield band'
    m.map = race ? load('Visor') : null
    m.needsUpdate = true
    for (const [name, paint] of paints) {
      paint.name = (race ? 'REXY' : 'CTR') + ' • ' + name
      paint.color.setHex(race ? (name === 'Mirror' ? 0xe70a12 : 0xffffff) : color)
      paint.metalness = f.paint.metalness
      paint.clearcoat = race ? 0.29 : 0.62
      paint.roughness = race ? 0.263 : 0.195
      const texture = race && name !== 'Mirror' ? load(name) : null
      if (texture !== paint.map) {
        paint.map = texture
        paint.needsUpdate = true
      }
    }
  }
}
