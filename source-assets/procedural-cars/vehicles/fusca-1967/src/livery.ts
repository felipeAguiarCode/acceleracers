import * as T from 'three'
import { V, tex, type Finish } from './geometry'
import type { Style } from './car'

type Ctx = CanvasRenderingContext2D
const IVORY = '#eee8d7',
  BLACK = '#101114',
  COPPER = '#be905c'
function number(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  c.fillStyle = '#131311'
  c.beginPath()
  c.arc(0, 0, 1, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = '#fffef8'
  c.beginPath()
  c.arc(0, 0, 0.955, 0, 2 * Math.PI)
  c.fill()
  c.scale(0.86, 1)
  c.font = 'bold 100px Arial, sans-serif'
  c.textBaseline = 'alphabetic'
  c.textAlign = 'center'
  c.scale(0.0154, 0.015)
  c.fillStyle = '#101010'
  c.fillText('53', 0, 34)
  c.restore()
}
function graphics(side: boolean, black: boolean, flip: boolean) {
  return tex(1536, 1536, (c) => {
    c.scale(1024, 1024)
    c.fillStyle = black ? BLACK : IVORY
    c.fillRect(0, 0, 1.5, 1.5)
    c.translate(0.75, 0.75)
    if (black) {
      c.fillStyle = COPPER
      if (side) {
        c.fillRect(-0.75, 0.213, 1.5, 0.004)
        c.fillRect(-0.75, 0.271, 1.5, 0.006)
        c.fillStyle = '#383632'
        c.fillRect(-0.75, 0.223, 1.5, 0.039)
        c.fillStyle = BLACK
        c.fillRect(-0.213, 0.218, 0.426, 0.052)
        c.save()
        c.scale(0.00075, 0.00075)
        c.fillStyle = COPPER
        c.textAlign = 'center'
        c.font = 'bold 47px Arial, sans-serif'
        c.fillText('B L A C K   E D I T I O N', 0, 343)
        c.restore()
      } else {
        c.fillStyle = '#27262a'
        c.fillRect(-0.099, -0.75, 0.198, 1.5)
        c.fillStyle = COPPER
        for (const i of [-1, 1]) c.fillRect(0.109 * i - 0.002, -0.75, 0.004, 1.5)
      }
    } else {
      if (!side) {
        c.fillStyle = '#fcfcf8'
        c.fillRect(-0.112, -0.75, 0.224, 1.5)
        c.fillStyle = flip ? '#193765' : '#b31c24'
        c.fillRect(-0.112, -0.75, 0.078, 1.5)
        c.fillStyle = flip ? '#b31c24' : '#193765'
        c.fillRect(0.034, -0.75, 0.078, 1.5)
      }
      number(c, 0, 0, side ? 0.209 : flip ? 0.109 : 0.209)
    }
  })
}
function band(black: boolean) {
  return tex(768, 64, (c) => {
    c.fillStyle = black ? BLACK : IVORY
    c.fillRect(0, 0, 768, 64)
    c.translate(384, 0)
    c.scale(768 / 1.5, 1)
    if (black) {
      c.fillStyle = '#27262a'
      c.fillRect(-0.099, 0, 0.198, 64)
      c.fillStyle = COPPER
      for (const s of [-1, 1]) c.fillRect(0.109 * s - 0.002, 0, 0.004, 64)
    } else {
      c.fillStyle = '#fcfcf8'
      c.fillRect(-0.112, 0, 0.224, 64)
      c.fillStyle = '#b31c24'
      c.fillRect(-0.112, 0, 0.078, 64)
      c.fillStyle = '#193765'
      c.fillRect(0.034, 0, 0.078, 64)
    }
  })
}
export function installLivery(car: T.Group, f: Finish) {
  const layers = new Map<string, T.MeshPhysicalMaterial>(),
    maps = new Map<string, T.Texture>()
  const p = V(0, 0, 0)
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (
      !['Bonnet skin', 'Deck skin', 'Door skin', 'Roof enamel', 'A post', 'Rear quarter'].includes(
        o.name,
      )
    )
      return
    const { position, uv } = o.geometry.attributes
    p.fromBufferAttribute(position, 0).applyMatrix4(o.matrixWorld)
    const s = p.z >= 0 ? 1 : -1
    const key =
      o.name === 'Door skin'
        ? 'Side'
        : o.name === 'A post' || o.name === 'Rear quarter'
          ? 'Side trim'
          : o.name
    if (!layers.has(key)) layers.set(key, o.material.clone())
    o.material = layers.get(key)!
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
      if (key === 'Side' || key === 'Side trim')
        uv.setXY(i, 0.5 + (s * (p.x + 0.124)) / 1.5, 0.5 + (p.y - 0.574) / 1.5)
      else if (key === 'Bonnet skin')
        uv.setXY(i, 0.5 + p.z / 1.5, 0.5 + (p.x + 0.515 * p.y + 0.963) / 1.638)
      else if (key === 'Deck skin')
        uv.setXY(i, 0.5 - p.z / 1.5, 0.5 + ((1.737 - p.x) * 0.64 + (p.y - 0.82) * 0.82) / 1.5)
      else uv.setXY(i, 0.5 + p.z / 1.5, p.x)
    }
  })
  return (rgb: number, metal: number, style: Style) => {
    const plain = style === 'plain',
      black = style === 'black'
    const paint = f.paint
    paint.color.set(plain ? rgb : black ? BLACK : IVORY)
    paint.metalness = plain ? metal : black ? 0.275 : 0.068
    paint.roughness = black ? 0.282 : plain ? 0.214 : 0.298
    paint.clearcoat = black ? 0.45 : plain ? 0.586 : 0.18
    paint.clearcoatRoughness = black ? 0.212 : plain ? 0.126 : 0.224
    paint.specularIntensity = black ? 0.79 : plain ? 0.812 : 0.49
    paint.name = plain ? 'Beetle • body' : black ? 'Black Edition • body' : 'Ivory • body'
    for (const [key, m] of layers) {
      const vertexColors = m.vertexColors
      m.copy(paint)
      m.vertexColors = vertexColors
      const id = style + ' • ' + key
      m.name = id

      if (!plain && (key !== 'Side trim' || black)) {
        if (!maps.has(id)) {
          const t =
            key === 'Roof enamel'
              ? band(black)
              : graphics(key === 'Side' || key === 'Side trim', black, key === 'Deck skin')
          maps.set(id, t)
        }
        m.map = maps.get(id)!
        m.color.setHex(0xffffff)
      }
      m.needsUpdate = true
    }
  }
}
