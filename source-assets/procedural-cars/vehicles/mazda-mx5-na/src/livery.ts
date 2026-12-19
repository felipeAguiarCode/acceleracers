import * as T from 'three'
import { type Finish, PI, tex, V, mat, patch, mix } from './geometry'
import { windshield } from './canopy'

export type Style = 'plain' | 'gulf' | 'pacman'
type Race = Exclude<Style, 'plain'>
type Ctx = CanvasRenderingContext2D
const WHITE = '#fffefa',
  RED = '#e50d25',
  INK = '#091035',
  GOLD = '#ffcf0b',
  RAIL = '#1c60ff',
  BLACK = '#0c1017'
const BLUE = '#8accef',
  NAVY = '#082755',
  ORANGE = '#ff6108'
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
function disc(c: Ctx, r: number, color: string) {
  c.beginPath()
  c.arc(0, 0, r, 0, 2 * PI)
  c.fillStyle = color
  c.fill()
}
function fill(c: Ctx, color: string, path: string) {
  c.fillStyle = color
  c.fill(new Path2D(path))
}
function bar(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function gulf(c: Ctx, x: number, y: number, r: number) {
  local(
    c,
    x,
    y,
    () => {
      disc(c, 106, WHITE)
      disc(c, 101, NAVY)
      disc(c, 94, ORANGE)
      for (const [k, color] of [
        [1, NAVY],
        [0.96, WHITE],
      ] as const) {
        local(
          c,
          0,
          0,
          () => {
            c.beginPath()
            c.roundRect(-121, -42, 242, 84, 37)
            c.fillStyle = color
            c.fill()
          },
          k,
        )
      }
      text(c, 0, 0, 161, 64, 'Gulf', NAVY, 0.025, 0.025)
    },
    r / 100,
  )
}
function roundel(c: Ctx, x: number, y: number, r: number) {
  local(
    c,
    x,
    y,
    () => {
      disc(c, 106, NAVY)
      disc(c, 102, WHITE)
      text(c, 0, -1, 121, 156, '6', '#10141b', 0.095, 0.028)
    },
    r / 100,
  )
}
function cherries(c: Ctx, x: number, y: number, size: number) {
  const rows = [
    '..........gggggg.',
    '.......ggggggy...',
    '......gg....y....',
    '.....g.....y.....',
    '....y......y.....',
    '...y.......y.....',
    '.rrryr......y....',
    'rrrrrrr...rryrr..',
    'rwwrrrrr.rrrrrrr.',
    'rwrrrrrd.rrwwrrrr',
    'rrrrrrrd.rrwrrrrd',
    '.rrrrrd..rrrrrrrd',
    '..dddd....rrrrrd.',
    '...........dddd..',
  ]
  const palette: Record<string, string> = {
    g: '#68ed69',
    y: '#f7ac28',
    r: '#ff2046',
    d: '#aa0026',
    w: WHITE,
  }
  local(
    c,
    x,
    y,
    () => {
      rows.forEach((row, i) =>
        [...row].forEach((symbol, j) => {
          if (symbol !== '.') bar(c, j - 8.5, i - 7, 1.01, 1.01, palette[symbol])
        }),
      )
    },
    size / 17,
  )
}
// A hand-drawn, non-playable pattern. Each run uses two parallel blue rails.
function maze(c: Ctx, x: number, y: number, w: number, h: number, step: number) {
  local(c, x, y, () => {
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    for (let j = 0; j < h / step; j++)
      for (let i = 0; i < w / step; i++) {
        const k = (13 * i + j * 7 + i * j) % 11
        if (k === 1 || k === 7) continue
        local(c, (i + 0.5) * step, (j + 0.5) * step, () => {
          disc(c, k === 4 ? step * 0.087 : step * 0.036, k === 4 ? '#fff2b7' : '#ffdeaa')
        })
      }
    const line = (d: string) => {
      c.lineJoin = c.lineCap = 'round'
      for (const [width, color] of [
        [0.232, RAIL],
        [0.105, INK],
      ] as const) {
        c.lineWidth = width
        c.strokeStyle = color
        c.stroke(new Path2D(d))
      }
    }
    c.scale(step, step)
    for (let j = -1; j < h / step; j += 5)
      for (let i = -2; i < w / step; i += 7) {
        local(c, i, j, () => {
          line(
            'M0 0 H1 Q2 0 2 1 V2 H4 V0 H6 M0 1 H1 V3 H3 V4 M0 3 V4 H2 M4 3 H5 V1 H6 Q7 1 7 2 V4 H6 V3 M4 4 H5',
          )
        })
      }
  })
}
function wordmark(c: Ctx, x: number, y: number, width: number) {
  local(
    c,
    x,
    y,
    () => {
      text(c, 0, 10, 580, 97, 'PAC-MAN', INK, 0.14, 0.23)
      text(c, 0, 9, 580, 97, 'PAC-MAN', '#f12622', 0.14, 0.156)
      text(c, 0, 0, 580, 97, 'PAC-MAN', BLACK, 0.14, 0.103)
      text(c, 0, -1, 580, 97, 'PAC-MAN', GOLD, 0.14, 0.012)
    },
    width / 580,
  )
}
function racingNo(c: Ctx, x: number, y: number, size: number) {
  local(
    c,
    x,
    y,
    () => {
      text(c, 0, 11, 246, 183, '80', INK, 0.205, 0.224)
      text(c, 0, 7, 246, 183, '80', '#ff392f', 0.205, 0.139)
      text(c, 0, 0, 246, 183, '80', INK, 0.205, 0.08)
      text(c, 0, 0, 246, 183, '80', WHITE, 0.205, 0.016)
    },
    size / 246,
  )
}
function sideTexture(style: Race, s: number) {
  return tex(3480, 1100, (c) => {
    const oil = style === 'gulf'
    bar(c, 0, 0, 3480, 1100, oil ? BLUE : INK)
    c.translate(1740, 1100)
    c.scale(s, 1)
    const label = (x: number, y: number, draw: () => void) =>
      local(c, x, -y, () => {
        c.scale(s, 1)
        draw()
      })
    if (oil) {
      bar(c, -819, -361, 1638, 142, NAVY)
      bar(c, -819, -347, 1638, 106, ORANGE)
      bar(c, -819, -239, 1638, 4, WHITE)
      for (const a of [1, -1]) {
        local(c, a * 1133, -289, () => {
          c.scale(a, 1)
          for (const [r, color] of [
            [362, NAVY],
            [347, ORANGE],
            [326, BLUE],
          ] as const)
            disc(c, r, color)
        })
      }
      label(148, 515, () => roundel(c, 0, 0, 231))
      label(-277, 557, () => gulf(c, 0, 0, 83))
      label(577, 491, () => {
        text(c, 0, 0, 244, 41, 'mazda', NAVY, 0.02, 0.014)
        text(c, 0, 51, 185, 34, 'MX-5', NAVY, 0.21, 0.023)
      })
      label(-564, 464, () => {
        text(c, 0, -25, 184, 31, 'DUNLOP', NAVY, 0.123, 0.02)
        text(c, 0, 19, 142, 31, 'NGK', RED, 0.1, 0.04)
      })
      label(-408, 296, () => text(c, 0, 0, 465, 47, 'MAZDASPEED', WHITE, 0.26, 0.022))
      label(578, 296, () => text(c, 0, 0, 202, 48, 'NA  1.6', NAVY, 0.18, 0.016))
    } else {
      maze(c, -1468, -786, 3000, 603, 72)
      fill(c, GOLD, 'M-822 -341 L-487 -318 H508 L861 -397 L855 -174 H-824Z')
      fill(c, RED, 'M-822 -331 L-480 -305 H509 L861 -386 L861 -370 L507 -292 H-475 L-822 -318Z')
      fill(c, GOLD, 'M-485 -629 L346 -629 L458 -503 H-561Z')
      label(53, 567, () => wordmark(c, 0, 0, 674))
      label(536, 455, () => racingNo(c, 0, 0, 258))
      label(-573, 505, () => cherries(c, 0, 0, 171))
      label(-565, 280, () => text(c, 0, 0, 250, 43, 'MX-5', INK, 0.25, 0.028))
      label(300, 268, () => text(c, 0, 0, 646, 33, 'MAZDASPEED', INK, 0.24, 0.019))
      label(-1085, 681, () => text(c, 0, 0, 184, 45, '1UP', GOLD, 0, 0.017))
      label(1081, 722, () => text(c, 0, 0, 289, 37, 'HIGH SCORE', GOLD, 0.07, 0.014))
      label(-28, 389, () => {
        bar(c, -294, -39, 588, 78, INK)
        for (let j = 0; j < 11; j++)
          local(c, -265 + 53 * j, 0, () => disc(c, j === 0 || j === 10 ? 18 : 9, WHITE))
      })
    }
  })
}
function backbone(c: Ctx, style: Race, h: number) {
  if (style === 'gulf') {
    bar(c, -960, 0, 1920, h, BLUE)
    bar(c, -183, 0, 366, h, NAVY)
    bar(c, -163, 0, 326, h, ORANGE)
  } else {
    bar(c, -960, 0, 1920, h, INK)
    for (const s of [1, -1])
      local(c, 0, 0, () => {
        c.scale(s, 1)
        bar(c, 136, 0, 48, h, GOLD)
        bar(c, 195, 0, 11, h, RED)
        for (let j = 24; j < h; j += 64) local(c, 0, j, () => disc(c, 10, WHITE))
      })
  }
}
function bonnet(style: Race) {
  return tex(1800, 1800, (c) => {
    c.scale(1.5, 1.5)
    c.translate(600, 0)
    backbone(c, style, 1200)
    if (style === 'gulf') {
      roundel(c, 0, 471, 313)
      gulf(c, 0, 931, 100)
    } else {
      maze(c, -535, 66, 1070, 1059, 79)
      fill(c, GOLD, 'M-482 63 H-228 L-364 1110 H-478Z M482 63 H228 L364 1110 H478Z')
      for (const s of [1, -1])
        local(c, 0, 0, () => {
          c.scale(s, 1)
          fill(c, RED, 'M198 64H214L352 1104H337Z')
        })
      racingNo(c, -10, 391, 428)
      wordmark(c, 0, 728, 755)
      cherries(c, 0, 931, 168)
    }
  })
}
function spine(style: Race) {
  return tex(1920, 672, (c) => {
    c.translate(960, 0)
    backbone(c, style, 672)
    if (style === 'pacman')
      for (const s of [1, -1])
        local(c, 0, 0, () => {
          c.scale(s, 1)
          for (let i = 0; i < 4; i++)
            bar(c, 247 + i * 55, 0, 25, 672, ['#00e5f8', '#ff8cd9', '#ff3936', '#ffb410'][i])
        })
  })
}
function trunk(style: Race) {
  return tex(2030, 1440, (c) => {
    c.scale(1.4, 1.4)
    c.translate(725, 0)
    backbone(c, style, 1028)
    if (style === 'gulf') roundel(c, 0, 373, 181)
    else {
      maze(c, -494, 52, 988, 628, 77)
      wordmark(c, 0, 316, 673)
      text(c, 0, 465, 336, 49, 'PLAYER 1', GOLD, 0.05, 0.017)
    }
  })
}
function windshieldStrip(style: Race) {
  return tex(2048, 163, (c) => {
    bar(c, 0, 0, 2048, 163, style === 'gulf' ? NAVY : INK)
    if (style === 'gulf') {
      bar(c, 0, 145, 2048, 18, ORANGE)
      for (const x of [191, 1857]) gulf(c, x, 73, 65)
      text(c, 1024, 75, 1097, 83, 'MAZDASPEED', WHITE, 0.24, 0.019)
    } else {
      bar(c, 0, 149, 2048, 14, GOLD)
      for (const x of [175, 1873]) cherries(c, x, 74, 131)
      wordmark(c, 1024, 72, 624)
      for (const s of [1, -1])
        for (let k = 0; k < 5; k++) local(c, 1024 + s * (420 + 74 * k), 72, () => disc(c, 11, WHITE))
    }
  })
}
const SIDES = new Set([
  'NA flank',
  'NA arch',
  'Arch bead',
  'Door surround',
  'Lower sill',
  'Door skin',
])
const PANELS: Record<string, string> = {
  'NA bow': 'Stripe',
  'NA eyelid': 'Stripe',
  'NA bumper': 'Stripe',
  Bonnet: 'Bonnet',
  'Deck bridge': 'Stripe',
  'Boot lid': 'Trunk',
  'Rear lid': 'Trunk',
  'Rear deck': 'Stripe',
  'Tail panel': 'Stripe',
  'Rear apron': 'Stripe',
  'Cup mirror': 'Mirror',
  'Mirror stalk': 'Mirror',
}
const DRAW: Record<string, (style: Race) => T.CanvasTexture> = {
  Visor: windshieldStrip,
  Left: (a) => sideTexture(a, 1),
  Right: (a) => sideTexture(a, -1),
  Stripe: spine,
  Trunk: trunk,
  Bonnet: bonnet,
}
export function installLivery(car: T.Group, body: T.Group, f: Finish) {
  const visor = patch(body, 'Visor', mat(0xffffff, 0.03, 0.39), 61, 7, (u, v) =>
    windshield((u * 2 - 1) * 0.933, mix(0.789, 0.939, v)).add(V(-0.003, 0.003, 0)),
  )
  visor.userData.dynamic = true
  const paints = new Map<string, T.MeshPhysicalMaterial>()
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const side = SIDES.has(o.name)
    if (!side && !PANELS[o.name]) return
    const geo = o.geometry as T.BufferGeometry
    geo.computeBoundingBox()
    const s = geo.boundingBox!.getCenter(V(0, 0, 0)).applyMatrix4(o.matrixWorld).z > 0 ? 1 : -1
    const name = side ? (s === 1 ? 'Left' : 'Right') : PANELS[o.name]
    if (!paints.has(name)) paints.set(name, f.paint.clone())
    o.material = paints.get(name)!
    const pos = geo.getAttribute('position'),
      uv = geo.getAttribute('uv'),
      p = V(0, 0, 0)
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (side) uv.setXY(i, 0.5 + (x * s) / 3.48, y / 1.1)
      else if (name === 'Bonnet') uv.setXY(i, 0.5 + z / 1.2, (x + 1.58) / 1.2)
      else if (name === 'Trunk') uv.setXY(i, 0.5 - z / 1.45, (2.077 - x) / 1.028)
      else uv.setXY(i, 0.5 + z / 1.92, y / 0.675)
    }
  })
  const maps = new Map<string, T.CanvasTexture>()
  function load(name: string, style: Race) {
    const key = style + name
    if (!maps.has(key)) maps.set(key, DRAW[name](style))
    return maps.get(key)!
  }
  return (rgb: number, metal: number, style: Style) => {
    const race = style !== 'plain'
    f.paint.color.setHex(style === 'gulf' ? 0x8accef : style === 'pacman' ? 0x091035 : rgb)
    f.paint.metalness = race ? 0.12 : metal
    visor.visible = race
    const m = visor.material as T.MeshStandardMaterial
    m.name = 'Windscreen banner'
    m.map = race ? load('Visor', style) : null
    m.needsUpdate = true
    for (const [name, paint] of paints) {
      paint.name = (style === 'gulf' ? 'Gulf' : style === 'pacman' ? 'PAC-MAN' : 'NA') + ' • ' + name
      paint.color.setHex(
        race ? (name === 'Mirror' ? (style === 'gulf' ? 0xff6108 : 0xffcf0b) : 0xffffff) : rgb,
      )
      paint.metalness = f.paint.metalness
      paint.clearcoat = race ? 0.32 : 0.61
      paint.roughness = race ? 0.25 : 0.2
      const map = race && name !== 'Mirror' ? load(name, style) : null
      if (map !== paint.map) {
        paint.map = map
        paint.needsUpdate = true
      }
    }
  }
}
