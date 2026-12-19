import * as T from 'three'
import { type Finish, PI, tex, V, mat, patch, mix } from './geometry'
import { windshield } from './canopy'

export type Style = 'plain' | 'gulf' | 'castrol'
type Race = Exclude<Style, 'plain'>
type Ctx = CanvasRenderingContext2D
const WHITE = '#fffefa',
  RED = '#e50d25',
  GREEN = '#00703d',
  MINT = '#00aa61',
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
function castrol(c: Ctx, x: number, y: number, width: number, angle = 0) {
  local(
    c,
    x,
    y,
    () => {
      local(c, -318, 0, () => {
        disc(c, 99, WHITE)
        disc(c, 91, GREEN)
        fill(c, WHITE, 'M-86 30 Q-30 -35 92 -45 L93 -18 Q-6 -8 -55 80 Z')
        fill(c, RED, 'M-63 65 C-69 -40 12 -63 83 -37 C48 -123 -100 -93 -90 12 Q-87 43 -63 65')
        fill(c, MINT, 'M-26 78 Q66 108 87 -7 Q8 -6 -26 78')
      })
      text(c, 98, 0, 583, 127, 'Castrol', WHITE, 0.225, 0.119)
      text(c, 98, 0, 583, 127, 'Castrol', RED, 0.225, 0.026)
    },
    width / 832,
    angle,
  )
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
function six(c: Ctx, x: number, y: number, r: number) {
  local(
    c,
    x,
    y,
    () => {
      disc(c, 105, NAVY)
      disc(c, 101, WHITE)
      text(c, 0, 1, 108, 151, '6', BLACK, 0.037, 0.019)
    },
    r / 100,
  )
}
function thirtySix(c: Ctx, x: number, y: number, w: number) {
  local(
    c,
    x,
    y,
    () => {
      bar(c, -139, -140, 278, 280, BLACK)
      bar(c, -135, -96, 270, 232, WHITE)
      text(c, 0, -119, 207, 28, 'MICHELIN', WHITE, 0.146, 0.01)
      text(c, 0, 18, 234, 171, '36', BLACK, 0.081, 0.023)
    },
    w / 278,
  )
}
function flank(s: number, style: Race) {
  return tex(3648, 1344, (c) => {
    bar(c, 0, 0, 3648, 1344, style === 'gulf' ? BLUE : WHITE)
    c.translate(1824, 1344)
    c.scale(s, 1)
    const label = (x: number, y: number, draw: () => void) =>
      local(c, x, -y, () => {
        c.scale(s, 1)
        draw()
      })
    if (style === 'gulf') {
      for (const [y, color] of [
        [312, NAVY],
        [298, ORANGE],
        [156, NAVY],
      ] as const)
        bar(c, -854, -y, 1720, y - 105, color)
      fill(c, NAVY, 'M416 -143Q631 -199 705 -380 Q813 -644 1056 -689 L915 -275 L760 -120Z')
      fill(c, ORANGE, 'M393 -161Q638 -192 721 -376 Q835 -645 1095 -686 L895 -230 L723 -154Z')
      label(-104, 551, () => six(c, 0, 0, 213))
      label(776, 685, () => gulf(c, 0, 0, 118))
      label(-61, 230, () => ruf(c, 0, 0, 357, NAVY))
      label(1579, 648, () => {
        text(c, 0, 0, 218, 44, 'Heuer', NAVY, 0.016, 0.026)
        text(c, 0, 61, 167, 32, 'BILSTEIN', NAVY, 0.12)
      })
    } else {
      fill(
        c,
        GREEN,
        'M-848 -162 L-839 -688 Q-793 -603 -639 -471 Q-414 -272 -57 -280 Q431 -248 704 -589 Q895 -833 1381 -968 Q1473 -989 1613 -1068 L1414 -703 Q898 -604 876 -144 L834 -83 L-849 -79Z',
      )
      fill(
        c,
        MINT,
        'M-431 -303 Q68 -132 499 -393 Q759 -562 840 -682 Q643 -366 321 -252 Q29 -159 -431 -303',
      )
      fill(
        c,
        WHITE,
        'M-800 -456 Q-434 -121 58 -188 Q432 -225 724 -473 Q858 -590 985 -629 L840 -192 L-859 -116 Z',
      )
      fill(
        c,
        RED,
        'M-802 -406 Q-527 -125 -99 -172 Q414 -196 746 -449 Q898 -582 1080 -621 L876 -90 L-899 -77 Z',
      )
      fill(c, RED, 'M-1600 -826 Q-1201 -598 -655 -704 Q-1004 -664 -1301 -898 L-1580 -914Z')
      fill(c, GREEN, 'M-1603 -902 L-1505 -896 Q-1177 -724 -665 -728 Q-1124 -643 -1603 -902')
      fill(c, RED, 'M318 -908 Q562 -684 844 -885 L1200 -1361 L461 -1417Z')
      fill(c, GREEN, 'M1067 -711 Q1455 -839 1728 -528 Q1627 -748 1498 -828 L1264 -839Z')
      fill(c, RED, 'M1481 -801 Q1699 -636 1721 -444 Q1760 -741 1481 -801')
      label(-444, 586, () => thirtySix(c, 0, 0, 282))
      label(131, 559, () => castrol(c, 0, 0, 754, -0.108 * s))
      label(1271, 784, () => ruf(c, 0, 0, 282, WHITE))
      label(1641, 403, () => text(c, 0, 0, 143, 39, 'BBS', BLACK, 0.08, 0.026))
    }
    label(-732, 457, () => {
      const ink = style === 'gulf' ? NAVY : BLACK
      if (style === 'castrol') bar(c, -72, -26, 144, 134, WHITE)
      text(c, 0, 0, 132, 26, 'BOSCH', ink, 0.016, 0.02)
      text(c, 0, 46, 126, 24, 'MAHLE', ink, 0.114)
      text(c, 0, 87, 115, 22, 'NGK', ink, 0.03, 0.02)
    })
    label(-1212, 774, () => {
      if (style === 'gulf') text(c, 0, 0, 308, 46, 'MICHELIN', NAVY, 0.17, 0.02)
    })
  })
}
// X for the longitudinal panels, Z for the lateral location within the stripes.
function stripes(c: Ctx, style: Race, w: number, h: number) {
  bar(c, -w / 2, 0, w, h, style === 'gulf' ? BLUE : WHITE)
  if (style === 'gulf') {
    for (const [half, color] of [
      [202, NAVY],
      [189, ORANGE],
    ] as const)
      bar(c, -half, 0, 2 * half, h, color)
  } else {
    bar(c, -84, 0, 106, h, GREEN)
    bar(c, 36, 0, 48, h, RED)
  }
}
function bonnetMap(style: Race) {
  return tex(1800, 1536, (c) => {
    c.scale(1.5, 1.5)
    c.translate(600, 0)
    if (style === 'gulf') {
      stripes(c, style, 1200, 1024)
      six(c, 0, 475, 287)
      gulf(c, -332, 801, 97)
    } else {
      bar(c, -600, 0, 1200, 1024, WHITE)
      fill(c, GREEN, 'M-603 0 H482 Q-355 71 -523 546 L-616 786Z')
      fill(c, RED, 'M-575 0 L-440 0 Q-350 243 591 111 L600 170 Q-159 369 -545 107Z')
      fill(c, GREEN, 'M-559 938 Q-336 610 588 825 L599 885 Q-119 703 -434 979Z')
      fill(c, RED, 'M-446 983 Q-352 674 591 607 L568 702 Q-120 723 -381 983Z')
      castrol(c, 0, 445, 896, -0.11)
      text(c, 0, 613, 461, 53, 'MOTOR OIL', GREEN, 0.192, 0.019)
    }
  })
}
function roofMap(style: Race) {
  return tex(1620, 1530, (c) => {
    c.scale(1.2, 1.2)
    c.translate(675, 0)
    stripes(c, style, 1350, 1275)
    if (style === 'gulf') six(c, 0, 671, 266)
    else {
      bar(c, -675, 0, 1350, 1275, WHITE)
      fill(c, GREEN, 'M-675 -10 L310 -10 Q-737 398 -120 1256 L-674 1256Z')
      fill(c, RED, 'M676 1280 L-370 1280 Q726 910 254 -45 L676 -29Z')
      fill(c, WHITE, 'M555 1280 Q232 1027 -332 1035 L-236 921 Q287 941 672 1130Z')
      text(c, -6, 643, 503, 379, '36', BLACK, 0.09, 0.031)
    }
  })
}
function bandMap(style: Race) {
  return tex(1920, 96, (c) => {
    c.translate(960, 0)
    stripes(c, style, 1920, 96)
  })
}
function bannerMap(style: Race) {
  return tex(1536, 168, (c) => {
    bar(c, 0, 0, 1536, 168, style === 'gulf' ? NAVY : GREEN)
    if (style === 'gulf') {
      bar(c, 0, 154, 1536, 14, ORANGE)
      gulf(c, 144, 79, 64)
      gulf(c, 1392, 79, 64)
      ruf(c, 768, 80, 367, WHITE)
    } else {
      bar(c, 0, 151, 1536, 17, RED)
      ruf(c, 151, 77, 197, WHITE)
      ruf(c, 1385, 77, 197, WHITE)
      bar(c, 415, 0, 706, 151, WHITE)
      castrol(c, 768, 76, 560)
    }
  })
}
function getMap(panel: string, style: Race) {
  if (panel === 'Bonnet') return bonnetMap(style)
  if (panel === 'Roof') return roofMap(style)
  if (panel === 'Left' || panel === 'Right') return flank(panel === 'Left' ? 1 : -1, style)
  if (panel === 'Visor') return bannerMap(style)
  return bandMap(style)
}
const SIDES = new Set([
  'SCR flank',
  'SCR arch',
  'Arch bead',
  'Side skirt',
  'Skirt cap',
  'Lower sill',
  'Door surround',
  'Door skin',
  'Rear pillar',
  'Quarter surround',
])
const BAND = new Set([
  'SCR bumper',
  'SCR bow',
  'Cowl',
  'Front frame',
  'Rear window frame',
  'Engine lid',
  'Ducktail',
  'Ducktail lip',
  'Ducktail back',
  'Rear lid',
  'Rear reflector panel',
  'Rear apron',
  'Intake bead',
])
export function installLivery(car: T.Group, body: T.Group, f: Finish) {
  const visor = patch(body, 'Visor', mat(0xffffff, 0.12, 0.32), 67, 8, (u, v) =>
    windshield((u * 2 - 1) * 0.941, mix(0.751, 0.926, v)).add(V(-0.003, 0.003, 0)),
  )
  visor.userData.dynamic = true
  const paints = new Map<string, T.MeshPhysicalMaterial>()
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const side = SIDES.has(o.name)
    const roof = o.name === 'Coupe roof',
      hood = o.name === 'Bonnet'
    if (!side && !roof && !hood && !BAND.has(o.name)) return
    const geo = o.geometry as T.BufferGeometry
    geo.computeBoundingBox()
    const s = geo.boundingBox!.getCenter(new T.Vector3()).applyMatrix4(o.matrixWorld).z > 0 ? 1 : -1
    const interrupted = ['Cowl', 'Front frame', 'Rear window frame', 'SCR bow'].includes(o.name)
    const panel = interrupted
      ? 'Stripe trim'
      : side
        ? s === 1
          ? 'Left'
          : 'Right'
        : roof
          ? 'Roof'
          : hood
            ? 'Bonnet'
            : 'Stripe'
    if (!paints.has(panel)) {
      const m = f.paint.clone()
      m.name = panel
      paints.set(panel, m)
    }
    o.material = paints.get(panel)!
    const pos = geo.getAttribute('position'),
      uv = geo.getAttribute('uv'),
      pt = V(0, 0, 0)
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = pt.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (side) uv.setXY(i, 0.5 + (x * s) / 3.648, y / 1.344)
      else if (hood) uv.setXY(i, 0.5 + z / 1.2, (x + 1.65) / 1.024)
      else if (roof) uv.setXY(i, 0.5 + z / 1.35, (x + 0.31) / 1.275)
      else uv.setXY(i, 0.5 + z / 1.92, 0.5)
    }
  })
  const maps = new Map<string, T.CanvasTexture>()
  const load = (id: string, style: Race) => {
    if (id === 'Stripe trim') id = 'Stripe'
    const key = style + id
    if (!maps.has(key)) maps.set(key, getMap(id, style))
    return maps.get(key)!
  }
  return (color: number, metal: number, style: Style) => {
    const race = style !== 'plain'
    f.paint.color.setHex(style === 'gulf' ? 0x8accef : style === 'castrol' ? 0xfffefa : color)
    f.paint.metalness = race ? 0.112 : metal
    visor.visible = race
    const m = visor.material as T.MeshStandardMaterial
    m.name = 'RUF • Windshield band'
    m.map = race ? load('Visor', style) : null
    m.needsUpdate = true
    for (const [name, paint] of paints) {
      paint.name =
        (style === 'gulf' ? 'Gulf' : style === 'castrol' ? 'Castrol' : 'SCR') + ' • ' + name
      paint.color.setHex(race ? 0xffffff : color)
      paint.metalness = f.paint.metalness
      paint.clearcoat = race ? 0.29 : 0.62
      paint.roughness = race ? 0.263 : 0.195
      const tex = race && !(style === 'castrol' && name === 'Stripe trim') ? load(name, style) : null
      if (race && !tex) paint.color.copy(f.paint.color)
      if (tex !== paint.map) {
        paint.map = tex
        paint.needsUpdate = true
      }
    }
  }
}
