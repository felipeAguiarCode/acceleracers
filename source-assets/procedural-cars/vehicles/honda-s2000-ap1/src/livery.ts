import * as T from 'three'
import { type Finish, PI, tex, V, mat, patch, mix } from './geometry'
import { windshield } from './canopy'

export type Style = 'plain' | 'gulf' | 'spoon'
type Race = Exclude<Style, 'plain'>
type Ctx = CanvasRenderingContext2D
const WHITE = '#fffefa',
  RED = '#e50d25',
  SPOON_BLUE = '#0754c7',
  GOLD = '#ffbf05',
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
function spoon(c: Ctx, x: number, y: number, width: number, ink = WHITE) {
  local(
    c,
    x,
    y,
    () => {
      const s =
        'M-240 37 L-180 37 Q-180 60 -142 52 Q-116 45 -132 31 Q-138 24 -184 19 Q-222 16 -211 -14 Q-186 -80 -73 -68 Q-12 -64 -27 -30 L-86 -30 Q-81 -44 -117 -40 Q-145 -35 -138 -25 Q-132 -19 -91 -18 Q-34 -15 -57 27 Q-85 82 -190 82 Q-260 81 -240 37'
      c.save()
      c.translate(-201, -4)
      c.scale(1.11, 1.12)
      c.lineJoin = 'round'
      c.lineWidth = 7
      c.strokeStyle = NAVY
      c.stroke(new Path2D(s))
      fill(c, ink, s)
      c.restore()
      text(c, 112, -31, 686, 86, 'POON', NAVY, 0.52, 0.163)
      text(c, 112, -31, 686, 86, 'POON', ink, 0.52, 0.021)
      bar(c, -190, 22, 596, 4, ink)
      text(c, 77, 62, 550, 39, 'S P O R T S', NAVY, 0.46, 0.127)
      text(c, 77, 62, 550, 39, 'S P O R T S', ink, 0.46, 0.009)
    },
    width / 990,
    -0.016,
  )
}
function rigid(c: Ctx, x: number, y: number, width: number, color: string) {
  local(
    c,
    x,
    y,
    () => {
      c.strokeStyle = color
      c.lineWidth = 13
      c.lineCap = 'square'
      c.lineJoin = 'round'
      for (const d of [
        'M-162 -30 V1 M-116 -32 V3 Q-116 26 -146 32',
        'M-64 -31l20 7 M-70 -7l18 7 M-69 32 Q-20 26 -11 -8',
        'M-20 -37v7 M-6 -35v7 M14 -13H79L73 30H57 M48 -35Q46 13 15 32',
        'M116 -32H165 M108 -11H172 Q163 28 123 32',
      ])
        c.stroke(new Path2D(d))
    },
    width / 348,
  )
}
function bib(c: Ctx, x: number, y: number, w: number) {
  local(
    c,
    x,
    y,
    () => {
      bar(c, -162, -182, 324, 364, BLACK)
      bar(c, -158, -178, 316, 356, WHITE)
      text(c, -44, -154, 188, 25, 'SUPER TAIKYU', BLACK, 0.17, 0.024)
      bar(c, 51, -177, 106, 47, RED)
      text(c, 102, -154, 89, 31, 'ST4', WHITE, 0.18, 0.01)
      bar(c, -158, -131, 316, 6, NAVY)
      text(c, -9, -24, 246, 171, '95', BLACK, 0.205, 0.032)
      bar(c, -158, 86, 316, 49, BLACK)
      fill(c, RED, 'M-127 92 L-106 111 L-126 131 L-104 131 L-83 111 L-104 92Z')
      text(c, 28, 111, 201, 22, 'YOKOHAMA', WHITE, 0, 0.018)
      text(c, 0, 155, 247, 18, 'ENDURANCE SERIES', NAVY, 0.065)
    },
    w / 324,
  )
}
function sideTexture(style: Race, s: number) {
  return tex(4000, 1280, (c) => {
    const oil = style === 'gulf'
    bar(c, 0, 0, 4000, 1280, oil ? BLUE : SPOON_BLUE)
    c.translate(2000, 1280)
    c.scale(s, 1)
    const label = (x: number, y: number, draw: () => void) =>
      local(c, x, -y, () => {
        c.scale(s, 1)
        draw()
      })
    if (oil) {
      bar(c, -857, -381, 1714, 192, NAVY)
      bar(c, -857, -366, 1714, 134, ORANGE)
      bar(c, -857, -222, 1714, 6, WHITE)
      for (const a of [1, -1])
        local(c, 1200 * a, -316, () => {
          for (const [r, color] of [
            [387, NAVY],
            [376, ORANGE],
            [346, BLUE],
          ] as const)
            disc(c, r, color)
        })
      label(200, 554, () => roundel(c, 0, 0, 236))
      label(-473, 473, () => gulf(c, 0, 0, 93))
      label(607, 548, () => {
        text(c, 0, -8, 274, 46, 'HONDA', NAVY, 0, 0.009)
        text(c, 0, 48, 237, 33, 'RACING', NAVY, 0.27, 0.027)
      })
      label(611, 295, () => text(c, 0, 0, 311, 52, 'VTEC', WHITE, 0.29, 0.022))
      label(-288, 292, () => text(c, 0, 0, 579, 52, 'S2000', WHITE, 0.303, 0.017))
    } else {
      // Number 95's rising colour break follows the beltline past both arches.
      c.save()
      c.transform(1, -0.05, 0, 1, 0, -713)
      bar(c, -2000, -565, 4000, 566, GOLD)
      bar(c, -2000, -6, 4000, 8, WHITE)
      bar(c, -2000, 2, 4000, 3, NAVY)
      c.restore()
      bar(c, -860, -258, 1720, 12, NAVY)
      bar(c, -860, -148, 1720, 14, NAVY)
      label(-486, 465, () => bib(c, 0, 0, 315))
      label(198, 516, () => spoon(c, 0, 0, 997))
      label(-423, 199, () => text(c, 0, 0, 293, 33, 'YOKOHAMA', WHITE, 0.09, 0.019))
      label(-100, 199, () => text(c, 0, 0, 213, 40, 'WinmaX', WHITE, 0.125, 0.018))
      label(185, 196, () => text(c, 0, 0, 174, 50, 'DRL', WHITE, 0.038, 0.02))
      label(467, 198, () => {
        text(c, 0, 0, 211, 49, 'ADVAN', WHITE, 0.166, 0.019)
        fill(c, '#ed1529', 'M-30 -23L-5 -23L-34 24L-58 24Z')
      })
      label(684, 196, () => text(c, 0, 0, 116, 44, 'KYB', WHITE, 0.15, 0.02))
      label(664, 373, () => text(c, 0, 0, 120, 32, 'NGK', WHITE, 0.13, 0.015))
      label(1040, 724, () => text(c, 0, 0, 198, 48, 'ST4', WHITE, 0.15, 0.028))
    }
  })
}
function stripe(c: Ctx, h: number) {
  bar(c, -960, 0, 1920, h, BLUE)
  bar(c, -182, 0, 364, h, NAVY)
  bar(c, -168, 0, 336, h, ORANGE)
}
function bonnet(style: Race) {
  return tex(2010, 1950, (c) => {
    c.scale(1.5, 1.5)
    c.translate(670, 0)
    if (style === 'gulf') {
      stripe(c, 1300)
      roundel(c, 0, 541, 343)
      gulf(c, 0, 1042, 120)
    } else {
      bar(c, -670, 0, 1340, 1300, GOLD)
      bar(c, -295, 272, 590, 518, WHITE)
      text(c, -10, 513, 463, 341, '95', BLACK, 0.192, 0.031)
      text(c, 0, 733, 324, 51, 'ST4', NAVY, 0.174, 0.018)
      spoon(c, 0, 984, 756)
      for (const s of [-1, 1]) {
        text(c, s * 420, 257, 175, 42, 'FORGED', NAVY, 0.23, 0.025)
        bar(c, s * 420 - 87, 292, 174, 11, RED)
      }
    }
  })
}
function trunk(style: Race) {
  return tex(1920, 1280, (c) => {
    c.scale(1.28, 1.28)
    c.translate(750, 0)
    if (style === 'gulf') {
      stripe(c, 1000)
      roundel(c, 0, 458, 192)
    } else {
      bar(c, -750, 0, 1500, 1000, GOLD)
      spoon(c, 0, 496, 657)
      rigid(c, 0, 696, 265, NAVY)
    }
  })
}
function fascia(style: Race, front: boolean) {
  return tex(2880, 1440, (c) => {
    // The projected vertical datum is the join between the two paint colours.
    c.scale(1.5, 1.5)
    c.translate(960, 0)
    if (style === 'gulf') {
      stripe(c, 960)
      return
    }
    bar(c, -960, 0, 1920, 960, SPOON_BLUE)
    bar(c, -960, 0, 1920, 321, GOLD)
    bar(c, -960, 314, 1920, 8, WHITE)
    bar(c, -960, 322, 1920, 3, NAVY)
    if (front) {
      rigid(c, 0, 406, 372, WHITE)
      for (const s of [-1, 1]) {
        text(c, 577 * s, 479, 184, 41, 'NISSIN', WHITE, 0.16, 0.018)
        text(c, 589 * s, 699, 133, 33, 'KYB', WHITE, 0.18, 0.039)
      }
    } else {
      text(c, -436, 723, 161, 91, '95', WHITE, 0.16, 0.013)
      text(c, 430, 715, 209, 37, 'ADVAN', WHITE, 0.16, 0.021)
    }
  })
}
function windshieldStrip(style: Race) {
  return tex(2048, 163, (c) => {
    bar(c, 0, 0, 2048, 163, style === 'gulf' ? NAVY : '#117a43')
    if (style === 'gulf') {
      bar(c, 0, 149, 2048, 14, ORANGE)
      for (const x of [196, 1852]) gulf(c, x, 71, 66)
      text(c, 1024, 76, 863, 92, 'HONDA', WHITE, 0.02, 0.023)
    } else {
      for (const x of [196, 1852]) text(c, x, 81, 206, 97, '95', WHITE, 0.21, 0.021)
      text(c, 1024, 84, 1154, 95, 'SUPER  TAIKYU', WHITE, 0.2, 0.017)
      bar(c, 0, 148, 2048, 15, GOLD)
    }
  })
}
const SIDES = new Set([
  'AP1 flank',
  'AP1 arch',
  'Arch bead',
  'Door surround',
  'Lower sill',
  'Door skin',
  'Body skirt',
  'Rocker shoulder',
  'Skirt end',
])
const PANELS: Record<string, string> = {
  'AP1 bow': 'Nose',
  'AP1 bumper': 'Nose',
  Bonnet: 'Bonnet',
  'Deck bridge': 'Tail',
  'Boot lid': 'Trunk',
  'Rear lid': 'Trunk',
  'Rear deck': 'Tail',
  'Tail panel': 'Tail',
  'Tail wings': 'Tail',
  'Rear apron': 'Tail',
  'Cup mirror': 'Mirror',
  'Mirror stalk': 'Mirror',
}
const DRAW: Record<string, (style: Race) => T.CanvasTexture> = {
  Visor: windshieldStrip,
  Left: (a) => sideTexture(a, 1),
  Right: (a) => sideTexture(a, -1),
  Nose: (a) => fascia(a, true),
  Tail: (a) => fascia(a, false),
  Trunk: trunk,
  Bonnet: bonnet,
}
export function installLivery(car: T.Group, body: T.Group, f: Finish) {
  const visor = patch(body, 'Visor', mat(0xffffff, 0.03, 0.39), 61, 7, (u, v) =>
    windshield((u * 2 - 1) * 0.934, mix(0.801, 0.94, v)).add(V(-0.003, 0.003, 0)),
  )
  visor.userData.dynamic = true
  const paints = new Map<string, T.MeshPhysicalMaterial>()
  const badges: T.Object3D[] = []
  let fabric: T.MeshStandardMaterial | undefined
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (o.name === 'S2000 badge') {
      o.userData.dynamic = true
      badges.push(o)
    }
    if (o.material.name === 'Black canvas') fabric = o.material
    if (o.material !== f.paint) return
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
      if (side) uv.setXY(i, 0.5 + (x * s) / 4, y / 1.28)
      else if (name === 'Bonnet') uv.setXY(i, 0.5 + z / 1.34, (x + 1.649) / 1.3)
      else if (name === 'Trunk') uv.setXY(i, 0.5 - z / 1.5, 2.134 - x)
      else {
        const front = name === 'Nose'
        const datum = front ? 0.63425 + 0.16 * (x + 1.575) : 0.793 - 0.114 * (x - 1.6)
        uv.setXY(i, 0.5 + (front ? z : -z) / 1.92, 1 - (0.32 + datum - y) / 0.96)
      }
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
    f.paint.color.setHex(style === 'gulf' ? 0x8accef : style === 'spoon' ? 0xffbf05 : rgb)
    f.paint.metalness = race ? 0.124 : metal
    for (const b of badges) b.visible = !race
    if (fabric) {
      fabric.name = style === 'spoon' ? 'Spoon • gold canopy' : 'Black canvas'
      fabric.color.setHex(style === 'spoon' ? 0xffbf05 : 0x181a20)
      fabric.roughness = style === 'spoon' ? 0.31 : 0.84
      fabric.metalness = style === 'spoon' ? 0.146 : 0.026
    }
    visor.visible = race
    const m = visor.material as T.MeshStandardMaterial
    m.name = 'Windscreen banner'
    m.map = race ? load('Visor', style) : null
    m.needsUpdate = true
    for (const [name, paint] of paints) {
      paint.name = (style === 'gulf' ? 'Gulf' : style === 'spoon' ? 'Spoon' : 'AP1') + ' • ' + name
      paint.color.setHex(
        race ? (name === 'Mirror' ? (style === 'gulf' ? 0xff6108 : 0xffbf05) : 0xffffff) : rgb,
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
