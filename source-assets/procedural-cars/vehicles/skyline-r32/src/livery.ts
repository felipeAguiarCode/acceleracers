import * as T from 'three'
import type { Style } from './car'
import { windshield } from './canopy'
import { patch, V, type Finish } from './geometry'
import { sideGraphic, upperGraphic, stripGraphic } from './graphics'

const SIDE = new Set([
  'Quarter panel',
  'Door skin',
  'Overfender',
  'Door surround',
  'Lower sill',
  'Sill moulding',
  'Waistline',
  'Bumper skin',
  'Rear bumper',
  'Taillight panel',
  'Tail corner',
])
const panel = (name: string, z: number) => {
  if (SIDE.has(name)) return z >= 0 ? 'Left' : 'Right'
  if (name === 'Coupe roof') return 'Roof'
  if (name === 'Hood panel') return 'Hood'
  return ''
}

export function installLivery(car: T.Group, f: Finish) {
  const layers = new Map<string, T.MeshPhysicalMaterial>()
  const texture = new Map<string, T.Texture>()
  const strip = new T.Group()
  strip.name = 'Sun strip'
  const vinyl = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.39, side: T.DoubleSide })
  vinyl.name = 'Screen print'
  patch(strip, 'Windscreen strip', vinyl, 72, 6, (u, v) =>
    windshield(1.89 * (u - 0.5), 0.787 + 0.145 * v).add(V(-0.005, 0.004, 0)),
  )
  car.add(strip)
  car.updateMatrixWorld(true)
  const p = V(0, 0, 0)
  // Project in body coordinates, then retain the UVs when the panels open.
  car.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const positions = o.geometry.getAttribute('position')
    const uv = o.geometry.getAttribute('uv')
    if (!uv) return
    new T.Box3().setFromBufferAttribute(positions).getCenter(p).applyMatrix4(o.matrixWorld)
    const key = panel(o.name, p.z)
    if (!key) return
    if (!layers.has(key)) layers.set(key, f.paint.clone())
    o.material = layers.get(key)!
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld)
      if (key === 'Left' || key === 'Right')
        uv.setXY(i, 0.5 + ((key === 'Left' ? 1 : -1) * p.x) / 5.12, p.y / 1.28)
      else uv.setXY(i, 0.5 + p.z / 1.536, 1 - ((key === 'Roof' ? 1.076 : -0.636) - p.x) / 1.536)
    }
  })
  let glow = false,
    lit = false
  const illuminate = (on: boolean) => {
    lit = on
    for (const m of layers.values()) {
      m.emissive.setHex(glow ? 0x52ccff : 0)
      m.emissiveIntensity = glow ? (lit ? 0.98 : 0.125) : 1
    }
  }
  function apply(rgb: number, metal: number, style: Style) {
    const stock = style === 'plain',
      atomic = style === 'godzilla'
    const name = stock ? 'BNR32' : atomic ? 'Godzilla' : 'Calsonic'
    f.paint.color.setHex(stock ? rgb : atomic ? 0x0b192a : 0x0850c9)
    f.paint.name = name + ' • body'
    f.paint.metalness = stock ? metal : atomic ? 0.365 : 0.209
    f.paint.roughness = stock ? 0.212 : atomic ? 0.237 : 0.249
    f.paint.clearcoat = stock ? 0.561 : atomic ? 0.71 : 0.507
    strip.visible = !stock
    if (!stock && !texture.has(name)) texture.set(name, stripGraphic(atomic))
    vinyl.map = stock ? null : texture.get(name)!
    vinyl.needsUpdate = true
    for (const [key, m] of layers) {
      const id = name + ' • ' + key
      if (!stock && !texture.has(id))
        texture.set(
          id,
          key === 'Left' || key === 'Right'
            ? sideGraphic(atomic, key === 'Left' ? 1 : -1)
            : upperGraphic(atomic, key === 'Roof'),
        )
      m.name = id
      m.map = stock ? null : texture.get(id)!
      m.emissiveMap = atomic ? m.map : null
      m.color.setHex(stock ? rgb : 0xffffff)
      m.clearcoat = f.paint.clearcoat
      m.roughness = f.paint.roughness
      m.metalness = f.paint.metalness
      if (!stock && (key === 'Roof' || key === 'Hood')) {
        m.roughness = atomic ? 0.374 : 0.308
        m.clearcoat = atomic ? 0.101 : 0.216
        m.metalness = atomic ? 0.144 : 0.172
      }
      m.needsUpdate = true
    }
    glow = atomic
    illuminate(lit)
  }
  return { apply, illuminate }
}
