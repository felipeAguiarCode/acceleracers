import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Box3, Matrix4, Quaternion, Vector3 } from 'three'

const styles = ['plain', 'teku', 'metal']
const versions = styles.flatMap((style) =>
  [false, true].map((open) => {
    const file =
      'twin-mill' + (style === 'plain' ? '' : '-' + style) + (open ? '-exposicao' : '') + '.glb'
    return { file, path: new URL('../dist/' + file, import.meta.url), style, open }
  }),
)
const near = (x, y, tolerance, label) =>
  assert.ok(Math.abs(x - y) < tolerance, label + ' • ' + x + ' ≈ ' + y)
const fingerprint = (bytes) => createHash('sha256').update(bytes).digest('hex')

function parse(path) {
  const bytes = readFileSync(path)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const end = 20 + bytes.readUInt32LE(12)
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON')
  assert.equal(end % 4, 0)
  assert.equal(bytes.readUInt32LE(end + 4), 0x004e4942)
  const gltf = JSON.parse(bytes.toString('utf8', 20, end))
  const blob = bytes.subarray(end + 8)
  assert.equal(bytes.readUInt32LE(end), blob.length)
  assert.equal(gltf.asset.version, '2.0')
  assert.equal(gltf.buffers.length, 1)
  assert.equal(gltf.buffers[0].uri, undefined)
  assert.ok(
    blob.length >= gltf.buffers[0].byteLength && blob.length - gltf.buffers[0].byteLength < 4,
  )
  const blocks = gltf.bufferViews.map((view) => {
    const start = view.byteOffset ?? 0
    assert.equal(view.buffer, 0)
    assert.ok(
      start >= 0 && view.byteLength > 0 && start + view.byteLength <= blob.length,
      'Limites do buffer',
    )
    return blob.subarray(start, start + view.byteLength)
  })
  return { gltf, blocks }
}

function checkImages({ gltf, blocks }) {
  const images = gltf.images.map((image) => {
    assert.equal(image.uri, undefined, 'Texturas incorporadas')
    const bytes = blocks[image.bufferView]
    assert.ok(bytes?.length > 30)
    if (image.mimeType === 'image/png') {
      assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a')
      assert.equal(bytes.toString('ascii', 12, 16), 'IHDR')
      for (const offset of [16, 20]) assert.ok(bytes.readUInt32BE(offset) > 0)
      assert.ok(bytes.lastIndexOf('IEND') >= bytes.length - 11)
    } else {
      assert.equal(image.mimeType, 'image/jpeg')
      assert.equal(bytes.readUInt16BE(0), 0xffd8)
      assert.ok(bytes.lastIndexOf(Buffer.from([255, 217])) >= bytes.length - 5)
    }
    return fingerprint(bytes)
  })
  const used = new Set()
  for (const material of gltf.materials) {
    assert.doesNotMatch(material.name ?? '', /power[ -]?rage/i)
    const p = material.pbrMetallicRoughness
    for (const info of [
      p?.baseColorTexture,
      p?.metallicRoughnessTexture,
      material.normalTexture,
      material.occlusionTexture,
      material.emissiveTexture,
    ]) {
      if (!info) continue
      const id = gltf.textures[info.index]?.source
      assert.ok(images[id], 'Textura referenciada pelo material')
      used.add(images[id])
    }
  }
  assert.ok(used.size >= 5, 'Texturas distintas de carroceria, acabamento e painel')
  return [...used].sort().join(',')
}

// The exporter writes an embedded binary buffer. Walk it directly to test files
// on machines without WebGL, a DOM or a native image decoder.
function slice({ gltf, blocks }, index) {
  const a = gltf.accessors[index]
  const bytes = blocks[a.bufferView]
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
  const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
    a.componentType
  ]
  const start = a.byteOffset ?? 0,
    length = Type.BYTES_PER_ELEMENT
  const stride = (gltf.bufferViews[a.bufferView].byteStride ?? length * width) / length
  assert.ok(start >= 0 && a.count > 0 && Number.isInteger(stride) && stride >= width)
  const size = (a.count - 1) * stride + width
  assert.ok(start + size * length <= bytes.length, 'Atributos dentro do bloco')
  const values = new Type(bytes.buffer, bytes.byteOffset + start, size)
  return { values, count: a.count, width, stride }
}

function geometry(model) {
  const { gltf } = model
  const positions = new Map(),
    normals = new Set()
  return gltf.meshes.map((mesh) => {
    const bounds = new Box3()
    let triangles = 0
    const materials = new Set()
    for (const p of mesh.primitives) {
      const attrs = p.attributes
      assert.equal(p.mode ?? 4, 4)
      assert.ok(gltf.materials[p.material])
      materials.add(p.material)
      if (!positions.has(attrs.POSITION)) {
        const v = slice(model, attrs.POSITION)
        assert.equal(v.width, 3)
        const box = new Box3(),
          point = new Vector3()
        for (let i = 0; i < v.count; i++) box.expandByPoint(point.fromArray(v.values, i * v.stride))
        assert.ok(
          [...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite),
          'Vértices finitos',
        )
        positions.set(attrs.POSITION, { box, count: v.count })
      }
      const { box, count } = positions.get(attrs.POSITION)
      bounds.union(box)
      if (!normals.has(attrs.NORMAL)) {
        const n = slice(model, attrs.NORMAL)
        assert.equal(n.width, 3)
        assert.equal(n.count, count)
        for (let i = 0; i < n.count; i++) {
          const j = i * n.stride
          const sq = n.values[j] ** 2 + n.values[j + 1] ** 2 + n.values[j + 2] ** 2
          if (!(Math.abs(sq - 1) < 0.003)) assert.fail('Normal inválida em ' + mesh.name)
        }
        normals.add(attrs.NORMAL)
      }
      if (p.indices === undefined) {
        assert.equal(count % 3, 0)
        triangles += count / 3
      } else {
        const index = slice(model, p.indices)
        assert.equal(index.width, 1)
        assert.equal(index.count % 3, 0)
        for (let i = 0; i < index.count; i++)
          if (index.values[i * index.stride] >= count) assert.fail('Índice fora da malha')
        triangles += index.count / 3
      }
    }
    return { bounds, triangles, materials }
  })
}

function tree(model) {
  const meshes = geometry(model)
  const { gltf } = model
  const seen = new Set(),
    names = new Map()
  const used = new Set()
  function visit(index, parent) {
    assert.ok(!seen.has(index), 'Nó duplicado ou ciclo')
    seen.add(index)
    const node = gltf.nodes[index]
    const local = node.matrix
      ? new Matrix4().fromArray(node.matrix)
      : new Matrix4().compose(
          new Vector3(...(node.translation ?? [0, 0, 0])),
          new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
          new Vector3(...(node.scale ?? [1, 1, 1])),
        )
    const world = parent.clone().multiply(local)
    assert.ok(world.elements.every(Number.isFinite), 'Transformação finita')
    const bounds = new Box3()
    let triangles = 0
    if (node.mesh !== undefined) {
      const mesh = meshes[node.mesh]
      bounds.copy(mesh.bounds).applyMatrix4(world)
      triangles += mesh.triangles
      for (const id of mesh.materials) used.add(id)
    }
    for (const c of node.children ?? []) {
      const child = visit(c, world)
      bounds.union(child.bounds)
      triangles += child.triangles
    }
    const part = {
      bounds,
      triangles,
      position: new Vector3().setFromMatrixPosition(world),
      rotation: new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(local)),
    }
    if (node.name) names.set(node.name, part)
    return part
  }
  const bounds = new Box3()
  let triangles = 0
  for (const id of gltf.scenes[gltf.scene ?? 0].nodes) {
    const branch = visit(id, new Matrix4())
    bounds.union(branch.bounds)
    triangles += branch.triangles
  }
  const colors = [...used].map(
    (id) => gltf.materials[id].pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1],
  )
  const palette = [
    ...new Set(
      colors.map((v) =>
        v
          .slice(0, 3)
          .map((c) => c.toFixed(4))
          .join('/'),
      ),
    ),
  ]
    .sort()
    .join(',')
  return { names, bounds, triangles, palette }
}

function inspect(version) {
  const model = parse(version.path)
  const images = checkImages(model)
  const label = { plain: 'Candy Red', teku: 'Teku', metal: 'Metal Maniacs' }[version.style]
  const paint = model.gltf.materials.find((m) => m.name === label)?.pbrMetallicRoughness
  assert.ok(paint, 'Acabamento ' + label)
  const [r, g, b] = paint.baseColorFactor ?? [1, 1, 1, 1]
  if (version.style === 'plain') assert.ok(r > g * 2 && r > b * 2, 'Vermelho clássico')
  if (version.style === 'teku') assert.ok(Math.min(r, g, b) > 0.65, 'Branco Teku')
  if (version.style === 'metal') assert.ok(Math.max(r, g, b) < 0.23, 'Grafite Metal Maniacs')
  const { names, bounds, triangles, palette } = tree(model)
  const size = bounds.getSize(new Vector3())
  assert.ok(
    size.x > 4 && size.x < 6.7 && size.z > 1.95 && size.z < 3.5,
    'Comprimento e largura plausíveis em metros',
  )
  assert.ok(size.y > 1.02 && size.y < (version.open ? 3.5 : 1.96), 'Altura em metros')
  near(bounds.min.y, 0, 0.04, 'Contato com o piso')
  assert.ok(triangles > 20000, 'Conjunto detalhado')
  const get = (name) => {
    const part = names.get(name)
    assert.ok(part && part.triangles > 0, name + ' contém geometria')
    return part
  }
  const axles = get('Axles_' + version.style)
  for (const s of styles) if (s !== version.style) assert.ok(!names.has('Axles_' + s))
  for (const name of ['FL', 'FR', 'RL', 'RR']) {
    const wheel = get('Wheel_' + name)
    const hub = get('Hub_' + name)
    const front = name.startsWith('F')
    near(hub.position.x, front ? -1.46 : 1.63, 0.1, 'Posição do eixo')
    near(hub.position.z, name.endsWith('L') ? 0.91 : -0.91, 0.1, 'Bitola')
    near(wheel.bounds.min.y, 0, 0.025, 'Pneu no piso')
    near(wheel.bounds.max.y, front ? 0.734 : 0.926, 0.035, 'Diâmetro do pneu')
  }
  const lid = get('Canopy')
  const expected = new Quaternion().setFromAxisAngle(
    new Vector3(0, 0, 1),
    version.open ? -0.758 : 0,
  )
  near(lid.rotation.angleTo(expected), 0, 0.012, 'Rotação da cobertura')
  const left = get('Throttle_L'),
    right = get('Throttle_R')
  assert.ok(left.position.z > 0.15 && right.position.z < -0.15, 'Admissões em lados distintos')
  near(left.rotation.angleTo(right.rotation), 0, 0.02, 'Borboletas sincronizadas')
  return {
    images,
    palette,
    triangles,
    wheelTriangles: axles.triangles,
    lidY: lid.bounds.max.y,
    spoilerY: get('Spoiler').position.y,
    throttle: left.rotation,
  }
}

const all = versions.every((v) => existsSync(v.path))
if (!all) {
  test('Modelos GLB • extraia o conjunto completo na pasta dist', { skip: true }, () => {})
} else {
  const results = new Map()
  for (const v of versions) {
    test(v.file + ' • geometria, materiais, texturas, pivôs e contato com o solo', () => {
      results.set(v.file, inspect(v))
    })
  }
  for (const style of styles) {
    test(style + ' • curso da cobertura, aerofólio e admissão dupla', () => {
      const [closed, open] = versions
        .filter((v) => v.style === style)
        .map((v) => results.get(v.file))
      assert.ok(closed && open, 'Ambas as poses devem passar nas verificações individuais')
      assert.ok(open.lidY > closed.lidY + 0.35, 'Abertura da cabine')
      near(open.spoilerY - closed.spoilerY, 0.137, 0.005, 'Elevação do aerofólio')
      assert.ok(open.throttle.angleTo(closed.throttle) > 0.3, 'Abertura das borboletas')
      assert.equal(open.wheelTriangles, closed.wheelTriangles)
      near(closed.throttle.angleTo(new Quaternion()), 0, 0.12, 'Posição inicial')
      const fraction = open.triangles / closed.triangles
      assert.ok(fraction > 0.9 && fraction < 1.1, 'Mesma carroceria nas duas poses')
    })
  }
  test('Três pinturas, grafismos e conjuntos de rodas distintos', () => {
    const cars = versions.filter((v) => !v.open).map((v) => results.get(v.file))
    for (const key of ['palette', 'images', 'wheelTriangles']) {
      assert.equal(new Set(cars.map((car) => car[key])).size, 3, key)
    }
  })
}
