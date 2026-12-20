import * as T from 'three'
import type { Style } from './car'
import { mix, smooth, V, type Finish } from './geometry'
import { createWrap, MID, SILVER, WHITE } from './graphics'

// Project the atlas once in the closed pose. Door, hood and boot pivots then
// carry their own portions of the wrap, including the rolled panel edges.
function getRegion(name: string, p: T.Vector3) {
  if (/^(Hood skin|Hood edge|Front fender crown)$/.test(name)) return 'bonnet'
  if (name === 'Hood nose') return 'grille'
  if (/^(Front headlight apron|Front bumper|Bumper moulding)$/.test(name)) return 'nose'
  if (/^(Roof|Front frame|Rear window frame)$/.test(name)) {
    if (p.y > 1.1) return 'roof'
    return name === 'Rear window frame' ? 'tail' : 'bonnet'
  }
  if (/mirror|handle|jamb|door step|pull lever|A pillar|front roof post|drip channel/i.test(name))
    return ''
  if (/^(Trunk|Deck|Tail|Rear bumper|Boot|Rear valance|Rear panel)/.test(name)) return 'tail'
  return Math.abs(p.z) > 0.545 ? 'side' : ''
}
function project(o: T.Mesh, paint: T.MeshPhysicalMaterial) {
  const g = o.geometry as T.BufferGeometry
  const position = g.attributes.position
  const p = V(0, 0, 0)
  g.computeBoundingBox()
  g.boundingBox!.getCenter(p).applyMatrix4(o.matrixWorld)
  const region = getRegion(o.name, p)
  if (!region) return
  const side = p.z >= 0 ? 1 : -1
  const uv = new T.Float32BufferAttribute(new Float32Array(2 * position.count), 2)
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
    const { x, y, z } = p,
      a = Math.abs(z)
    let u = 0,
      v = 0
    if (region === 'bonnet') {
      u = 1.04 + z
      v = 2.15 - x
    } else if (region === 'grille') {
      u = 3.64 + z
      v = 4.7 + 0.182 * y
    } else if (region === 'nose') {
      const turn = 0.108 * smooth(-2.2, -1.89, x) * smooth(0.804, 0.92, a)
      u = 1.04 + z + Math.sign(z) * turn
      v = 5.2 - y
    } else if (region === 'roof') {
      u = 3.64 + z
      v = 4.76 - 0.257 * x
    } else {
      // Unroll the back corners into the same coordinates on both islands.
      // Taper to a straight projection over the central licence plate recess.
      const r = smooth(1.43, 2.08, x)
      const distance = mix(
        x + (0.934 - a) * r,
        MID - a,
        smooth(0.814, 0.486, a) * smooth(1.36, 1.53, x),
      )
      const rise = 0.282 * smooth(0.797, 0.891, y) * r * Math.max(0, 0.935 - a)
      if (region === 'tail') {
        u = 3.64 + Math.sign(z) * (distance - MID)
        v = 4.2 - y - rise
      } else {
        u = 2.35 + distance
        v = (side === 1 ? 1.4 : 2.8) - y - rise
      }
    }
    uv.setXY(i, u / 5.2, 1 - v / 5.2)
  }
  g.setAttribute('uv', uv)
  o.material = paint
}
export function installLivery(car: T.Group, f: Finish) {
  const paint = f.paint
  const wrap = paint.clone()
  wrap.name = 'Body panels'
  const maps = new Map<Style, T.Texture>()
  car.updateMatrixWorld(true)
  car.traverse((o) => {
    if (o instanceof T.Mesh && o.material === paint) project(o, wrap)
  })
  return (rgb: number, metal: number, style: Style) => {
    const plain = style === 'plain',
      race = style === 'motorsport'
    paint.color.set(plain ? rgb : race ? WHITE : SILVER)
    paint.metalness = plain ? metal : race ? 0.135 : 0.424
    paint.roughness = race ? 0.273 : plain ? 0.222 : 0.206
    paint.clearcoat = race ? 0.356 : 0.536
    paint.clearcoatRoughness = race ? 0.192 : 0.14
    paint.specularIntensity = race ? 0.6 : 0.811
    paint.name = plain ? 'M3 GTR • road' : race ? 'M3 GTR • ALMS' : 'M3 GTR • silver'
    const ao = wrap.vertexColors
    wrap.copy(paint)
    wrap.vertexColors = ao
    wrap.name = plain ? 'Road • panels' : race ? 'ALMS • 42' : 'Welt • wrap'
    if (!plain) {
      if (!maps.has(style)) maps.set(style, createWrap(race))
      wrap.map = maps.get(style)!
      wrap.color.setHex(0xffffff)
    }
    wrap.needsUpdate = true
  }
}
