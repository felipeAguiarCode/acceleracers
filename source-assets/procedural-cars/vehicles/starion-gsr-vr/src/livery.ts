import * as T from 'three'
import { type Finish, tex, V, mat, mix, patch } from './geometry'
import { windshield } from './canopy'
import { AXIAL } from './body'

export type Style = 'plain' | 'race'
type Ctx = CanvasRenderingContext2D
const RED = '#ee1324',
  BLUE = '#101e53',
  WHITE = '#ffffff',
  BLACK = '#090b12'
function poly(c: Ctx, color: string, ...points: number[]) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}
function text(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  color = BLACK,
  oblique = 0,
  heavy = 0.01,
) {
  c.save()
  c.translate(x, y)
  c.font = '900 100px Arial, sans-serif'
  const metrics = c.measureText(label)
  const H = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
  c.transform(w / metrics.width, 0, (-oblique * h) / H, h / H, 0, 0)
  c.fillStyle = c.strokeStyle = color
  c.lineJoin = 'round'
  c.lineWidth = heavy * 100
  c.textAlign = 'center'
  const y0 = H * 0.5 - metrics.actualBoundingBoxDescent
  c.strokeText(label, 0, y0)
  c.fillText(label, 0, y0)
  c.restore()
}
function stp(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 200, r / 200)
  for (const [k, color] of [
    [1.066, WHITE],
    [1.025, BLUE],
    [0.988, WHITE],
    [0.935, RED],
  ] as const) {
    c.beginPath()
    c.ellipse(0, 0, 200 * k, 125 * k, 0, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  text(c, 0, 0, 301, 126, 'STP', WHITE, 0.191, 0.041)
  c.restore()
}
function diamonds(c: Ctx, x: number, y: number, r: number, color = RED) {
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 3; i++) {
    poly(c, color, 0, 0, -r * 0.285, -r * 0.5, 0, -r, r * 0.285, -r * 0.5)
    c.rotate((2 * Math.PI) / 3)
  }
  c.restore()
}
// Artwork coordinates use millimetres on the body. Mirror the bands only,
// then restore the local text direction on the passenger side.
function sideMap(s: number) {
  return tex(3840, 1440, (c) => {
    c.fillStyle = WHITE
    c.fillRect(0, 0, 3840, 1440)
    c.translate(1920, 1440)
    c.scale(s, 1)
    poly(c, BLUE, 329, -1440, 914, -1440, 1327, -339, 1123, -100, 754, -100, 646, -463, 300, -883)
    poly(
      c,
      RED,
      657,
      -1440,
      1236,
      -1440,
      1293,
      -855,
      1468,
      -825,
      1581,
      -765,
      1322,
      -648,
      1015,
      -449,
      880,
      -691,
      688,
      -880,
    )
    poly(c, RED, 1008, -682, 1468, -825, 1581, -765, 1203, -667)
    poly(c, BLUE, -846, -191, 883, -191, 883, -113, -846, -113)
    poly(c, RED, -846, -220, 746, -220, 758, -204, -846, -204)
    poly(c, BLUE, -1765, -530, -1765, -920, -745, -977, -711, -697, -1324, -670)
    poly(c, RED, -1426, -786, -1507, -930, -710, -961, -661, -710, -1138, -688)
    const local = (x: number, y: number, draw: () => void) => {
      c.save()
      c.translate(x, -y)
      c.scale(s, 1)
      draw()
      c.restore()
    }
    local(124, 535, () => stp(c, 0, 0, 216))
    local(-346, 535, () => text(c, 0, 0, 244, 295, '5', BLACK, 0.055, 0.021))
    local(-340, 738, () => {
      c.fillStyle = BLACK
      c.fillRect(-134, -29, 268, 58)
      text(c, 0, 0, 227, 29, 'YOKOHAMA', WHITE, 0.07, 0.02)
    })
    local(-30, 279, () => {
      text(c, -211, 0, 194, 43, 'OIL', BLACK, 0.114, 0.014)
      text(c, 90, 0, 371, 43, 'TREATMENT', BLACK, 0.114, 0.014)
    })
    local(-743, 458, () => {
      diamonds(c, 0, 0, 47)
      text(c, 0, 53, 153, 22, 'MITSUBISHI')
      text(c, 0, 84, 99, 20, 'MOTORS')
      text(c, 0, 141, 144, 33, 'NGK', RED, 0.039, 0.023)
      text(c, 0, 191, 136, 28, 'KYB', BLACK, 0.084, 0.03)
    })
    local(-988, 752, () => text(c, 0, 0, 233, 41, 'ADVAN', WHITE, 0.15, 0.022))
    local(1585, 624, () => {
      text(c, 0, 0, 254, 50, 'RALLIART', BLACK, 0.1, 0.025)
      text(c, 0, 61, 192, 28, 'J A P A N', RED, 0.01, 0.022)
    })
    local(1674, 421, () => stp(c, 0, 0, 80))
  })
}
function hoodMap() {
  return tex(1740, 1620, (c) => {
    c.scale(1.5, 1.5)
    c.fillStyle = WHITE
    c.fillRect(0, 0, 1160, 1080)
    stp(c, 580, 704, 388)
    text(c, 580, 283, 242, 254, '5', BLACK, 0.064, 0.02)
  })
}
function roofMap() {
  return tex(1560, 1200, (c) => {
    c.fillStyle = BLUE
    c.fillRect(0, 0, 1560, 1200)
    c.fillStyle = RED
    c.fillRect(0, 0, 1560, 275)
    c.fillStyle = WHITE
    c.fillRect(0, 282, 1560, 12)
    c.beginPath()
    c.arc(780, 694, 371, 0, Math.PI * 2)
    c.fill()
    text(c, 780, 695, 348, 451, '5', BLACK, 0.045, 0.02)
  })
}
function visorMaterial() {
  const m = mat(0xffffff, 0.032, 0.32)
  m.name = 'Mitsubishi • sunstrip'
  m.map = tex(1536, 192, (c) => {
    c.fillStyle = RED
    c.fillRect(0, 0, 1536, 192)
    poly(c, BLUE, 0, 0, 208, 0, 137, 192, 0, 192)
    poly(c, BLUE, 1536, 0, 1536, 192, 1328, 192, 1399, 0)
    diamonds(c, 93, 108, 57, WHITE)
    stp(c, 1448, 98, 68)
    text(c, 766, 97, 952, 103, 'MITSUBISHI', WHITE, 0.147, 0.029)
  })
  return m
}

export function installLivery(car: T.Group, body: T.Group, f: Finish) {
  const visor = patch(body, 'Sunstrip', visorMaterial(), 62, 10, (u, v) =>
    windshield((u * 2 - 1) * 0.943, mix(0.789, 0.936, v)).add(V(-0.003, 0.003, 0)),
  )
  visor.userData.dynamic = true
  const skins = new Map<
    string,
    { paint: T.MeshPhysicalMaterial; make: () => T.Texture; texture?: T.Texture }
  >()
  const sidePanels = new Set([
    AXIAL,
    'Arch lip',
    'Side rub strip',
    'Sail panel',
    'Quarter ledge',
    'Pillar ridge',
  ])
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const side = sidePanels.has(o.name),
      wing = o.name === 'Front wing',
      hood = o.name === 'Power dome',
      roof = o.name === 'Two-door roof'
    if (!side && !wing && !hood && !roof) return
    const geo = o.geometry as T.BufferGeometry
    geo.computeBoundingBox()
    const s = geo.boundingBox!.getCenter(new T.Vector3()).applyMatrix4(o.matrixWorld).z > 0 ? 1 : -1
    const key = side ? 'Flank ' + s : wing ? 'Front wing' : hood ? 'Hood' : 'Roof'
    if (!skins.has(key)) {
      const paint = f.paint.clone()
      paint.name = 'Starion • ' + key
      const make = side
        ? () => sideMap(s)
        : roof
          ? roofMap
          : hood
            ? hoodMap
            : () =>
                tex(1152, 256, (c) => {
                  c.fillStyle = RED
                  c.fillRect(0, 0, 1152, 256)
                  poly(c, BLUE, 0, 0, 322, 0, 345, 256, 0, 256)
                  poly(c, WHITE, 990, 0, 1152, 0, 1152, 256, 1031, 256)
                })
      skins.set(key, { paint, make })
    }
    o.material = skins.get(key)!.paint
    const pos = geo.getAttribute('position'),
      uv = geo.getAttribute('uv'),
      p = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      const { x, y, z } = p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (side) uv.setXY(i, 0.5 + (x * s) / 3.84, y / 1.44)
      else if (hood) uv.setXY(i, 0.5 + z / 1.16, (x + 1.75) / 1.08)
      else if (wing) uv.setXY(i, (x + 1.732) / 1.12, (Math.abs(z) - 0.552) / 0.208)
      else uv.setXY(i, 0.5 + z / 1.25, (x + 0.06) / 0.95)
    }
  })
  return (color: number, metal: number, race: boolean) => {
    f.paint.color.setHex(race ? 0xffffff : color)
    f.paint.metalness = race ? 0.133 : metal
    visor.visible = race
    for (const [name, skin] of skins) {
      const m = skin.paint
      m.color.copy(f.paint.color)
      m.metalness = f.paint.metalness
      m.name = (race ? 'STP 5 • ' : 'Starion • ') + name
      const map = race ? (skin.texture ??= skin.make()) : null
      if (m.map !== map) {
        m.map = map
        m.needsUpdate = true
      }
    }
  }
}
