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
      else uv.setXY(i, 0.5 + p.z / 1.536, 1 - ((key === 'Roof' ? 1.111 : -0.665) - p.x) / 1.536)
    }
  })

  function apply(rgb: number, metal: number, style: Style) {
    const stock = style === 'plain',
      nismo = style === 'nismo'
    const name = stock ? 'BCNR33' : nismo ? '400R' : 'Pennzoil'
    const base = stock ? rgb : nismo ? 0xde1522 : 0xffcd0a
    const paint = f.paint
    paint.color.setHex(base)
    paint.name = name + ' • body'
    paint.metalness = stock ? metal : nismo ? 0.25 : 0.136
    paint.roughness = stock ? 0.216 : nismo ? 0.231 : 0.284
    paint.clearcoat = stock ? 0.523 : nismo ? 0.487 : 0.38
    // A thin pearl layer shifts from violet to burgundy at grazing angles.
    paint.iridescence = stock && rgb === 0x48235e ? 0.232 : 0
    paint.iridescenceIOR = 1.34
    paint.iridescenceThicknessRange = [295, 375]
    paint.needsUpdate = true
    strip.visible = !stock
    if (!stock && !texture.has(name)) texture.set(name, stripGraphic(nismo))
    vinyl.map = stock ? null : texture.get(name)!
    vinyl.needsUpdate = true
    for (const [key, m] of layers) {
      const id = name + ' • ' + key
      const side = key === 'Left' || key === 'Right'
      const vinylPaint = !stock && (side || !nismo)
      if (vinylPaint && !texture.has(id))
        texture.set(
          id,
          side ? sideGraphic(nismo, key === 'Left' ? 1 : -1) : upperGraphic(key === 'Roof'),
        )
      m.copy(paint)
      m.name = id
      m.map = vinylPaint ? texture.get(id)! : null
      m.color.setHex(vinylPaint ? 0xffffff : base)
      if (vinylPaint && !side) {
        m.roughness = 0.318
        m.clearcoat = 0.163
        m.metalness = 0.107
      }
      m.needsUpdate = true
    }
  }
  return { apply }
}
