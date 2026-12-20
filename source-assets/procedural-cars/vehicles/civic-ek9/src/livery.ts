import * as T from 'three'
import type { Style } from './car'
import { windshield } from './canopy'
import { patch, V, type Finish } from './geometry'
import { sideGraphic, upperGraphic, stripGraphic, bumperGraphic } from './graphics'

const SIDE = new Set([
  'EK9 monocoque',
  'Door skin',
  'Overfender',
  'Sill',
  'Sill ridge',
  'Rub strip',
  'Track skirt',
  'Rolled lip',
  'Inner flange',
  'Door flange',
  'Rocker underside',
  'Handle pocket',
  'Door pull',
  'Fuel filler lid',
  'Front wing',
  'Cowl side',
  'Fender flange',
])
const NOSE = new Set([
  'Outer nose corner',
  'Type R chin spoiler',
  'Moulded intake edge',
  'Corner return',
  'Front bumper',
  'Grille lower bezel',
  'Grille upper bezel',
  'Grille shoulder',
  'Bevel',
  'Bevel end',
])
const BOOT = new Set(['Rear bumper', 'Bumper ridge'])
const MIRROR = new Set(['Aero mirror', 'Mirror foot', 'Mirror arm', 'Mirror lip'])
const HOOD = new Set(['Hood skin', 'Side hem', 'Hood return', 'Hood leading edge'])
function getPanel(name: string, z: number) {
  if (SIDE.has(name)) return z >= 0 ? 'Left' : 'Right'
  if (NOSE.has(name)) return 'Nose'
  if (BOOT.has(name)) return 'Rear'
  if (HOOD.has(name)) return 'Hood'
  if (MIRROR.has(name)) return 'Mirror'
  if (name === 'Civic roof') return 'Roof'
  return ''
}

export function installLivery(car: T.Group, f: Finish) {
  const layers = new Map<string, T.MeshPhysicalMaterial>()
  const texture = new Map<string, T.Texture>()
  const badges: T.Object3D[] = []
  const strip = new T.Group()
  strip.name = 'Sun strip'
  const vinyl = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.39, side: T.DoubleSide })
  vinyl.name = 'Screen print'
  patch(strip, 'Windscreen strip', vinyl, 78, 8, (u, v) =>
    windshield(1.89 * (u - 0.5), 0.815 + 0.123 * v).add(V(-0.005, 0.004, 0)),
  )
  car.add(strip)
  car.updateMatrixWorld(true)
  const p = V(0, 0, 0)
  // The projection is baked into each piece in its closed position before moving the hinges.
  car.traverse((o) => {
    if (o.name === 'Type R side decal') {
      o.userData.dynamic = true
      badges.push(o)
    }
    if (!(o instanceof T.Mesh) || o.material !== f.paint) return
    const positions = o.geometry.getAttribute('position')
    const uv = o.geometry.getAttribute('uv')
    if (!uv) return
    new T.Box3().setFromBufferAttribute(positions).getCenter(p).applyMatrix4(o.matrixWorld)
    const key = getPanel(o.name, p.z)
    if (!key) return
    if (!layers.has(key)) layers.set(key, f.paint.clone())
    o.material = layers.get(key)!
    if (key === 'Mirror') return
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(o.matrixWorld)
      if (key === 'Left' || key === 'Right')
        uv.setXY(i, 0.5 + ((key === 'Left' ? 1 : -1) * p.x) / 5.12, p.y / 1.28)
      else if (key === 'Nose' || key === 'Rear')
        uv.setXY(i, 0.5 + ((key === 'Nose' ? 1 : -1) * p.z) / 2.048, p.y / 0.768)
      else uv.setXY(i, 0.5 + p.z / 1.536, 1 - ((key === 'Roof' ? 1.262 : -0.701) - p.x) / 1.536)
    }
  })

  function apply(rgb: number, metal: number, style: Style) {
    const stock = style === 'plain'
    const spoon = style === 'spoon'
    const name = stock ? 'EK9' : spoon ? 'Spoon' : 'Mugen'
    const base = stock ? rgb : spoon ? 0xffdb00 : 0xf9f9f6
    const paint = f.paint
    paint.name = name + ' • body'
    paint.color.setHex(base)
    paint.metalness = stock ? metal : spoon ? 0.164 : 0.155
    paint.roughness = stock ? 0.208 : 0.235
    paint.clearcoat = stock ? 0.532 : 0.443
    paint.clearcoatRoughness = 0.172
    paint.needsUpdate = true
    badges.forEach((b) => (b.visible = stock))
    strip.visible = !stock
    if (!stock && !texture.has(name)) texture.set(name, stripGraphic(spoon))
    vinyl.map = stock ? null : texture.get(name)!
    vinyl.needsUpdate = true
    for (const [key, m] of layers) {
      const id = name + ' • ' + key
      const side = key === 'Left' || key === 'Right'
      const useMap = !stock && key !== 'Mirror'
      if (useMap && !texture.has(id)) {
        const decal = side
          ? sideGraphic(spoon, key === 'Left' ? 1 : -1)
          : key === 'Nose' || key === 'Rear'
            ? bumperGraphic(key === 'Rear', spoon)
            : upperGraphic(key === 'Roof', spoon)
        texture.set(id, decal)
      }
      m.copy(paint)
      m.name = id
      m.map = useMap ? texture.get(id)! : null
      m.color.setHex(useMap ? 0xffffff : stock ? base : spoon ? 0x111319 : 0xd5081e)
      if (key === 'Hood' && spoon) {
        m.roughness = 0.319
        m.clearcoat = 0.335
        m.metalness = 0.235
      }
      m.needsUpdate = true
    }
  }
  return { apply }
}
