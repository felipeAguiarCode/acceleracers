import { bakeOcclusion, bakeWheelOcclusion } from './occlusion'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBody } from './body'
import { createPower } from './power'
import { createTail } from './tail'
import { createWheels } from './wheels'
import { createFront } from './front'
import { createCabin } from './cabin'
import { createFinish } from './geometry'

export type Style = 'plain' | 'heritage' | 'krypto'

export function buildL750R() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Peugeot L750R HYbrid Vision Gran Turismo'
  body.name = 'Body'
  car.add(body)
  const f = createFinish()
  const side = createBody(body, car, f)
  const cabin = createCabin(body, f)

  const front = createFront(body, f)
  const tail = createTail(body, car, f)
  const engine = createPower(body, f)

  const { openCockpit, openEngine, openFront, setScreen } = side
  const { raiseSpoiler, setVane } = tail
  car.updateMatrixWorld(true)
  reduceBatches(body)
  const controls = car.getObjectByName('Peugeot • steering')
  if (controls instanceof T.Group) {
    controls.userData.dynamic = false
    reduceBatches(controls)
    controls.userData.dynamic = true
  }
  for (const name of ['Canopy', 'FrontCover', 'RearCover', 'ActiveSpoiler']) {
    const group = car.getObjectByName(name)
    if (group instanceof T.Group) reduceBatches(group)
  }
  const setup = (name: Style) => {
    const root = new T.Group()
    root.name = 'Axles_' + name
    return { root, ...createWheels(root, name) }
  }
  const sets = new Map<Style, ReturnType<typeof setup>>()
  let wheels = setup('plain')
  sets.set('plain', wheels)
  car.add(wheels.root)
  let rack = 0
  function steer(value: number) {
    rack = T.MathUtils.clamp(value, -1, 1)
    const angle = 0.111 * rack
    cabin.steer(angle * 6.8)
    const curve = Math.tan(angle) / 2.94
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.94 * curve, 1 - hub.position.z * curve)
  }
  function setWheels(style: Style) {
    let chosen = sets.get(style)
    if (!chosen) {
      chosen = setup(style)
      sets.set(style, chosen)
      chosen.root.traverse(fixNormals)
      bakeWheelOcclusion(chosen.root)
    }
    if (chosen === wheels) return
    car.remove(wheels.root)
    wheels = chosen
    car.add(wheels.root)
    steer(rack)
  }
  function fixNormals(o: T.Object3D) {
    if (!(o instanceof T.Mesh)) return
    const material = o.material as T.Material
    if (!material.name) material.name = o.name || 'Trim'
    // Collapsed ends of parametric strips can have coincident vertices.
    const a = o.geometry.getAttribute('normal')
    const n = new T.Vector3()
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i)
      if (Math.abs(n.lengthSq() - 1) > 1e-6) {
        if (n.lengthSq() < 1e-9 && i > 0) n.fromBufferAttribute(a, i - 1)
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        a.setXYZ(i, n.x, n.y, n.z)
      }
    }
  }
  car.traverse(fixNormals)
  function lights(low: boolean, brake = false, high = false, park = false) {
    front.lights(low, brake, high, park)

    tail.lights(low, brake, high, park)
  }
  function setPaint(rgb: number, metal: number, style: Style) {
    const heritage = style === 'heritage',
      krypto = style === 'krypto'
    f.paint.color.setHex(heritage ? 0xf5f5f3 : krypto ? 0x24272c : rgb)
    f.paint.metalness = heritage ? 0.55 : krypto ? 0.394 : metal
    f.paint.roughness = heritage ? 0.19 : krypto ? 0.246 : 0.27
    f.paint.clearcoat = heritage ? 0.725 : 0.581
    f.paint.clearcoatRoughness = heritage ? 0.087 : 0.122
    f.paint.name = { plain: 'Prata Sport', heritage: 'Heritage', krypto: 'Krypto' }[style]
    f.accent.color.setHex(heritage ? 0x004dba : krypto ? 0x101116 : 0x0d1a49)
    f.accent.name = { plain: 'Titanium', heritage: 'Azul-marinho', krypto: 'Anthracite' }[style]
    f.accent.metalness = heritage ? 0.75 : krypto ? 0.23 : 0.395
    f.orange.color.setHex(heritage ? 0xed1021 : krypto ? 0xd3ff00 : 0xe10a23)
    for (const part of [side, front, tail, engine, cabin]) part.setStyle(style)
  }
  openCockpit(0)
  openEngine(0)
  openFront(0)
  raiseSpoiler(0)
  setPaint(0xb5bec9, 0.71, 'plain')
  lights(false)
  bakeOcclusion(car)
  return {
    car,
    body,
    lights,
    steer,
    setRPM: cabin.setRPM,
    setPaint,
    setWheels,
    setVane,
    setScreen,
    openCockpit,
    openEngine,
    openFront,
    raiseSpoiler,
  }
}

// Merge fixed parts only. Wheel pivots, lenses, sprites and glass retain their transforms.
function reduceBatches(body: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>()
  body.updateWorldMatrix(true, true)
  const inverse = body.matrixWorld.clone().invert()
  body.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o.material.transparent ||
      o.geometry.attributes.color ||
      o.children.length ||
      o.name === 'Tachometer needle'
    )
      return
    for (let node: T.Object3D | null = o; node; node = node.parent) {
      if (node.userData.dynamic) return
    }
    const current = groups.get(o.material) ?? []
    current.push(o)
    groups.set(o.material, current)
  })
  for (const [material, items] of groups) {
    if (items.length < 2) continue
    const parts = items.map((o) => {
      const g = o.geometry.clone() as T.BufferGeometry
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
      if (!g.attributes.uv)
        g.setAttribute(
          'uv',
          new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
        )
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      return g
    })
    const merged = mergeGeometries(parts)
    if (merged) {
      const obj = new T.Mesh(merged, material)
      obj.name = material.name || items[0].name
      body.add(obj)
      items.forEach((o) => {
        o.removeFromParent()
        o.geometry.dispose()
      })
    }
    parts.forEach((g) => g.dispose())
  }
  const empty: T.Group[] = []
  body.traverse((o) => {
    if (o instanceof T.Group && !o.children.length) empty.push(o)
  })
  empty.forEach((o) => o.removeFromParent())
}
