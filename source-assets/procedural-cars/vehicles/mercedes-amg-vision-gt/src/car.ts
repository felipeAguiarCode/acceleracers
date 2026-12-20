import { bakeOcclusion, bakeWheelOcclusion } from './occlusion'

export type Style = 'plain' | 'petrol' | 'red'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createBody } from './body'
import { createEngine } from './engine'

import { createTail } from './tail'

import { createWheels } from './wheels'
import { createFront } from './front'

import { createCabin } from './cabin'

import { createFinish } from './geometry'

export function buildVision() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Mercedes-AMG Vision GT'
  body.name = 'Body'
  car.add(body)
  const f = createFinish()
  const side = createBody(body, car, f)
  const cabin = createCabin(body, f)

  const front = createFront(body, f)
  const tail = createTail(body, car, f)
  const engine = createEngine(body, f)

  const { openCockpit, openEngine, openDriver, setScreen } = side
  const { raiseSpoiler, setVane } = tail
  car.updateMatrixWorld(true)
  reduceBatches(body)
  for (const name of ['Door_L', 'Door_R', 'Hood', 'ActiveSpoiler']) {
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
    const angle = 0.187 * rack
    cabin.steer(angle * 6.8)
    const curve = Math.tan(angle) / 2.903
    for (const hub of wheels.front)
      hub.rotation.y = Math.atan2(2.903 * curve, 1 - hub.position.z * curve)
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
    const petrol = style === 'petrol',
      red = style === 'red'
    f.paint.color.setHex(petrol ? 0x151d26 : red ? 0xb51126 : rgb)
    f.paint.metalness = petrol ? 0.604 : red ? 0.458 : metal
    f.paint.roughness = petrol ? 0.25 : red ? 0.18 : 0.222
    f.paint.clearcoat = red ? 0.73 : 0.588
    f.paint.clearcoatRoughness = red ? 0.088 : 0.129
    f.paint.name = { plain: 'Iridium', petrol: 'Apex', red: 'Rubin' }[style]
    f.accent.color.setHex(petrol ? 0x00dac5 : red ? 0xdfac65 : 0xb91216)
    f.accent.metalness = petrol ? 0.29 : red ? 0.764 : 0.457
    f.accent.name = { plain: 'Signal red', petrol: 'Turquoise', red: 'Champagne' }[style]
    f.orange.color.setHex(red ? 0xb42513 : petrol ? 0x02cabe : 0xffc600)
    for (const part of [side, front, tail, engine, cabin]) part.setStyle(style)
  }
  openCockpit(0)
  openEngine(0)
  raiseSpoiler(0)
  setPaint(0xb8bcc6, 0.758, 'plain')
  lights(false)
  bakeOcclusion(car)
  return {
    car,
    body,
    lights,
    steer,
    setPaint,
    setWheels,
    setVane,
    setScreen,
    openCockpit,
    openEngine,
    openDriver,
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
