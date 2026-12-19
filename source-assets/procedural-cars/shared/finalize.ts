import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'

// Partes que precisam manter a própria transformação (conjuntos traseiros já
// combinados, faróis escamoteáveis, portas) recebem userData.keep = true.
const kept = (o: T.Object3D, root: T.Object3D) => {
  for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.keep) return true
  return false
}

// Combina apenas as peças fixas, por material. Pivôs de roda, lentes, sprites,
// vidros e grupos marcados com keep mantêm suas transformações.
export function reduceBatches(body: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>()
  body.updateMatrixWorld(true)
  body.traverse((o) => {
    if (!(o instanceof T.Mesh) || o.material.transparent || o.children.length) return
    if (kept(o, body)) return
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
        g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
      g.applyMatrix4(o.matrixWorld)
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

// Dá nome a todo material e corrige normais nulas nas pontas colapsadas das faixas paramétricas.
export function finalize(car: T.Group) {
  car.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const material = o.material as T.Material
    if (!material.name) material.name = o.name || 'Trim'
    const a = o.geometry.getAttribute('normal')
    const n = new T.Vector3()
    for (let i = 0; i < a.count; i++) {
      n.fromBufferAttribute(a, i)
      if (n.lengthSq() < 1e-9) {
        if (i > 0) n.fromBufferAttribute(a, i - 1)
        if (n.lengthSq() < 1e-9) n.set(0, 1, 0)
        n.normalize()
        a.setXYZ(i, n.x, n.y, n.z)
      }
    }
  })
}

// Soma os triângulos de todas as malhas visíveis, contando cada instância.
export function countTriangles(root: T.Object3D) {
  let total = 0
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.visible) return
    const g = o.geometry as T.BufferGeometry
    total += (g.index ? g.index.count : g.attributes.position.count) / 3
  })
  return total
}
