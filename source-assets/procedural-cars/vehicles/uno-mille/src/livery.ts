import * as T from 'three'
import { tex, V, type Finish } from './geometry'
import type { Style } from './car'

const YELLOW = '#ffca05',
  RED = '#dc101c',
  INK = '#101722',
  NAVY = '#082a60',
  BLUE = '#0068df',
  WHITE = '#ffffff'
type Ctx = CanvasRenderingContext2D
function label(
  c: Ctx,
  t: string,
  x: number,
  y: number,
  h: number,
  w: number,
  ink: string,
  italic = true,
) {
  c.save()
  c.font = (italic ? 'italic ' : '') + '1000 ' + h + 'px Arial, sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.translate(x, y)
  c.scale(w / c.measureText(t).width, 1)
  c.fillStyle = c.strokeStyle = ink
  c.lineWidth = h * 0.013
  c.lineJoin = 'round'
  c.strokeText(t, 0, 0)
  c.fillText(t, 0, 0)
  c.restore()
}
function mark(c: Ctx, fiber: boolean, x: number, y: number, scale: number) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  if (fiber) {
    c.fillStyle = c.strokeStyle = NAVY
    c.lineWidth = 14
    c.lineCap = 'round'
    for (const r of [33, 59, 85]) {
      c.beginPath()
      c.arc(-192, 36, r, PI * 1.244, PI * 1.755)
      c.stroke()
    }
    c.beginPath()
    c.arc(-192, 36, 13, 0, PI * 2)
    c.fill()
    label(c, 'GIRO', 49, -9, 135, 352, NAVY)
    label(c, 'F I B R A', 51, 68, 37, 322, BLUE)
  } else {
    c.save()
    c.translate(-191, -10)
    c.transform(1, 0, -0.18, 1, 0, 0)
    c.fillStyle = WHITE
    c.fillRect(-53, -18, 106, 36)
    c.fillRect(-18, -53, 36, 106)
    c.restore()
    label(c, 'RESGATE', 64, -7, 109, 376, WHITE)
    label(c, 'A P O I O   D E   P I S T A', 56, 60, 27, 365, WHITE)
  }
  c.restore()
}
const PI = Math.PI
function side(fiber: boolean, s: number) {
  return tex(2560, 640, (c) => {
    // Full-length projection, flipped before painting the stripes only.
    c.scale(1.25, 1.25)
    c.translate(1024, 0)
    c.fillStyle = fiber ? YELLOW : RED
    c.fillRect(-1024, 0, 2048, 512)
    c.save()
    c.scale(s, 1)
    if (fiber) {
      const lane = (color: string, d: number, h: number) => {
        c.fillStyle = color
        c.beginPath()
        c.moveTo(-1040, 266 + d)
        c.bezierCurveTo(-510, 232 + d, 170, 467 + d, 598, 167 + d)
        c.bezierCurveTo(742, 68 + d, 810, 57 + d, 1030, 84 + d)
        c.lineTo(1030, h)
        c.lineTo(-1040, h)
        c.fill()
      }
      lane(BLUE, -14, 528)
      lane(WHITE, 2, 528)
      lane(NAVY, 10, 528)
      for (let j = 0; j < 3; j++) {
        c.strokeStyle = j === 1 ? WHITE : '#00b7fe'
        c.lineWidth = 5
        c.beginPath()
        c.moveTo(-965, 343 + j * 12)
        c.bezierCurveTo(-428, 275 + j * 16, 90, 476 + j * 10, 427 + j * 31, 286 + j * 4)
        c.stroke()
        c.fillStyle = c.strokeStyle
        c.beginPath()
        c.arc(427 + j * 31, 286 + j * 4, 7, 0, 2 * PI)
        c.fill()
      }
    } else {
      c.fillStyle = INK
      c.beginPath()
      c.moveTo(-990, 240)
      c.lineTo(187, 259)
      c.lineTo(613, 32)
      c.lineTo(960, 32)
      c.lineTo(960, 512)
      c.lineTo(-990, 512)
      c.fill()
      c.fillStyle = WHITE
      c.beginPath()
      c.moveTo(-990, 306)
      c.lineTo(170, 306)
      c.lineTo(667, 41)
      c.lineTo(900, 41)
      c.lineTo(900, 143)
      c.lineTo(413, 407)
      c.lineTo(-990, 407)
      c.fill()
      c.save()
      c.translate(169, 306)
      c.rotate(-0.49)
      c.fillStyle = INK
      for (let i = 0; i < 20; i++)
        for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) c.fillRect(39 * i, 39 * j, 39.3, 39.3)
      c.restore()
      c.fillStyle = INK
      for (let i = 0; i < 22; i++)
        for (let j = 0; j < 3; j++)
          if ((i + j) % 2 === 0) c.fillRect(169 - 35 * (i + 1), 306 + j * 35, 35.1, 35.2)
      c.fillStyle = RED
      c.fillRect(-990, 409, 1980, 103)
    }
    c.restore()
    mark(c, fiber, -12 * s, 179, 0.884)
    if (fiber) {
      label(c, 'I N S T A L A Ç Ã O', -12 * s, 264, 20, 259, NAVY)
      label(c, '100%', s * 542, 119, 40, 119, NAVY)
      label(c, 'F I B R A', s * 542, 150, 18, 115, NAVY)
    }
    const num = fiber ? '07' : '01',
      r = s * 398
    c.fillStyle = WHITE
    c.beginPath()
    c.arc(r, 139, 54, 0, 2 * PI)
    c.fill()
    c.lineWidth = 4
    c.strokeStyle = fiber ? NAVY : INK
    c.stroke()
    label(c, num, r, 143, 76, 79, fiber ? NAVY : INK)
    label(c, fiber ? 'TELECOM' : 'EQUIPE', s * -493, 155, 29, 133, fiber ? NAVY : WHITE)
    if (!fiber) label(c, 'R A C E   •   S E R V I C E', 0, 282, 18, 238, WHITE)
  })
}
function hood(fiber: boolean) {
  return tex(1024, 1024, (c) => {
    c.fillStyle = fiber ? YELLOW : RED
    c.fillRect(0, 0, 1024, 1024)
    for (const s of [1, -1]) {
      c.save()
      c.translate(512, 0)
      c.scale(s, 1)
      for (const [offset, color] of [
        [0, fiber ? NAVY : WHITE],
        [42, fiber ? BLUE : INK],
      ] as const) {
        c.fillStyle = color
        c.beginPath()
        c.moveTo(351 + offset, 0)
        c.lineTo(389 + offset, 0)
        c.lineTo(284 + offset, 1024)
        c.lineTo(265 + offset, 1024)
        c.fill()
      }
      c.restore()
    }
    mark(c, fiber, 512, 543, 1.15)
  })
}
export function installLivery(car: T.Group, f: Finish) {
  const layers = new Map<string, T.MeshPhysicalMaterial>()
  const maps = new Map<string, T.Texture>()
  car.updateMatrixWorld(true)
  const p = V(0, 0, 0)
  car.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material !== f.paint ||
      !['Mille side', 'Hood skin'].includes(o.name)
    )
      return
    const hoodPanel = o.name === 'Hood skin'
    const { position, uv } = o.geometry.attributes
    p.fromBufferAttribute(position, 0).applyMatrix4(o.matrixWorld)
    const s = p.z >= 0 ? 1 : -1
    const key = hoodPanel ? 'Hood' : s > 0 ? 'Left' : 'Right'
    if (!layers.has(key)) layers.set(key, f.paint.clone())
    o.material = layers.get(key)!
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
      if (hoodPanel) uv.setXY(i, 0.5 + p.z / 1.536, (p.x + 1.981) / 1.536)
      else uv.setXY(i, 0.5 + (s * p.x) / 4, p.y)
    }
  })
  return (rgb: number, metal: number, style: Style) => {
    const stock = style === 'plain',
      fiber = style === 'fiber'
    const paint = f.paint
    paint.name = (stock ? 'Mille' : fiber ? 'Giro Fibra' : 'Resgate') + ' • body'
    paint.color.set(stock ? rgb : fiber ? YELLOW : RED)
    paint.roughness = 0.28
    paint.metalness = stock ? metal : 0.117
    for (const [key, m] of layers) {
      const id = paint.name + ' • ' + key
      m.copy(paint)
      m.name = id
      if (!stock) {
        if (!maps.has(id))
          maps.set(id, key === 'Hood' ? hood(fiber) : side(fiber, key === 'Left' ? 1 : -1))
        m.map = maps.get(id)!
        m.color.setHex(0xffffff)
      }
      m.needsUpdate = true
    }
  }
}
