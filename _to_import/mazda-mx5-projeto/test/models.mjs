import { Matrix4, Vector3, Quaternion, Box3 } from 'three'
import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'

function load(title, suffix) {
  const bytes = readFileSync(new URL('../dist/mazda-mx5-na' + suffix + '.glb', import.meta.url))
  const jsonEnd = 20 + bytes.readUInt32LE(12)
  const data = JSON.parse(bytes.toString('utf8', 20, jsonEnd))
  const node = (name) => {
    const found = data.nodes.find((n) => n.name === name)
    assert.ok(found, title + ' • ' + name)
    return found
  }
  const hasNode = (name) => data.nodes.some((n) => n.name === name)
  const hasMaterial = (name) => data.materials.some((m) => m.name === name)
  return { title, bytes, data, node, hasNode, hasMaterial, bin: jsonEnd + 8 }
}

const original = load('Normal', '')
const gulf = load('Gulf', '-gulf')
const arcade = load('PAC-MAN', '-pacman')
const display = load('Exposição', '-exposicao')

const hubs = {
  FL: [-1.133, 0.289, 0.705],
  FR: [-1.133, 0.289, -0.705],
  RL: [1.133, 0.289, 0.714],
  RR: [1.133, 0.289, -0.714],
}
const hinges = {
  Trunk: [2, 1.238],
  Engine: [2, -1.161],
  Door_L: [1, -1.096],
  Door_R: [1, 1.096],
}

function close(actual, expected, label, tolerance = 1e-5) {
  assert.ok(Math.abs(actual - expected) < tolerance, label + ' • ' + actual + ' ≠ ' + expected)
}

// Read the native, potentially interleaved, float accessor without assuming
// that the first vector starts at the beginning of a binary buffer view.
function floats(model, index, type) {
  const { data, bytes, bin } = model
  const a = data.accessors[index]
  assert.equal(a.componentType, 5126)
  assert.equal(a.type, type)
  const view = data.bufferViews[a.bufferView]
  const start = bin + (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
  const width = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type]
  const stride = view.byteStride ?? 4 * width
  assert.ok(a.count > 0)
  assert.ok((a.byteOffset ?? 0) + stride * (a.count - 1) + 4 * width <= view.byteLength)
  const result = new Float32Array(a.count * width)
  for (let i = 0; i < a.count; i++)
    for (let j = 0; j < width; j++)
      result[i * width + j] = bytes.readFloatLE(start + i * stride + j * 4)
  return result
}

// Transform the actual tread vertices, including wheel rotation and steering.
// An axis-aligned local box gives false ground intersections after rotation.
function tyreBounds(model) {
  const { data } = model
  const tyres = new Map()
  function visit(i, parent, corner) {
    const n = data.nodes[i]
    if (n.name?.startsWith('Wheel_')) corner = n.name.slice(6)
    const local = new Matrix4()
      .compose(
        new Vector3(...(n.translation ?? [0, 0, 0])),
        new Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
        new Vector3(...(n.scale ?? [1, 1, 1])),
      )
      .premultiply(parent)
    if (corner && n.mesh !== undefined) {
      for (const prim of data.meshes[n.mesh].primitives) {
        if (data.materials[prim.material].name !== 'Rubber') continue
        const positions = floats(model, prim.attributes.POSITION, 'VEC3')
        const bounds = tyres.get(corner) ?? new Box3()
        const p = new Vector3()
        for (let j = 0; j < positions.length; j += 3)
          bounds.expandByPoint(p.fromArray(positions, j).applyMatrix4(local))
        tyres.set(corner, bounds)
      }
    }
    for (const child of n.children ?? []) visit(child, local, corner)
  }
  for (const idx of data.scenes[data.scene ?? 0].nodes) visit(idx, new Matrix4())
  return tyres
}

for (const model of [original, gulf, arcade, display]) {
  const { title, bytes, data, bin, node, hasNode, hasMaterial } = model
  const racing = model === gulf || model === arcade
  test(title + ' • GLB 2.0 sem dependências externas', () => {
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
    assert.equal(bytes.readUInt32LE(4), 2)
    assert.equal(bytes.readUInt32LE(8), bytes.length)
    assert.equal(bytes.toString('ascii', 16, 20), 'JSON')
    assert.equal(bytes.toString('ascii', bin - 4, bin), 'BIN\0')
    assert.equal(bin + bytes.readUInt32LE(bin - 8), bytes.length)
    assert.equal(data.asset.version, '2.0')
    assert.equal(data.buffers.length, 1)
    assert.ok(!data.buffers[0].uri)
    assert.ok(data.buffers[0].byteLength <= bytes.length - bin)
    assert.ok(data.images.length > 0)
    for (const image of data.images) {
      assert.ok(!image.uri && Number.isInteger(image.bufferView))
      const view = data.bufferViews[image.bufferView]
      assert.ok(view.byteLength > 0)
      assert.ok((view.byteOffset ?? 0) + view.byteLength <= data.buffers[0].byteLength)
    }
  })

  test(title + ' • eixos, bitolas, rodas independentes e pinças fixas', () => {
    for (const [corner, position] of Object.entries(hubs)) {
      const pivot = node('Hub_' + corner)
      const wheel = node('Wheel_' + corner)
      assert.deepEqual(pivot.translation, position)
      const wheelIndex = data.nodes.indexOf(wheel)
      assert.ok(pivot.children.includes(wheelIndex))
      const fixed = pivot.children.filter((i) => i !== wheelIndex)
      assert.ok(
        fixed.some((i) => {
          const mesh = data.meshes[data.nodes[i].mesh]
          return mesh?.primitives.some(
            (p) => data.materials[p.material].name === 'NA6 • sliding caliper',
          )
        }),
        corner,
      )
      assert.ok(fixed.every((i) => !wheel.children.includes(i)))
      const rim = node((racing ? 'Race_' : 'OEM_') + corner)
      assert.ok(wheel.children.includes(data.nodes.indexOf(rim)))
      assert.ok(!hasNode((racing ? 'OEM_' : 'Race_') + corner))
    }
    for (const [axle, track] of [
      ['F', 1.41],
      ['R', 1.428],
    ]) {
      const z = (s) => node('Hub_' + axle + s).translation[2]
      close(z('L') - z('R'), track, axle)
    }
  })

  test(title + ' • os quatro pneus tocam o chão e têm a seção prevista', () => {
    const tyres = tyreBounds(model)
    assert.equal(tyres.size, 4)
    for (const [corner, b] of tyres) {
      const [inches, width, profile] = racing ? [15, 0.195, 0.5] : [14, 0.185, 0.6]
      const diameter = inches * 0.0254 + 2 * width * profile
      close(b.min.y, 0, corner, 0.0005)
      // The sport tyre is fitted to the same 289 mm hub height. Both
      // sidewall diameters are within 2 mm of the nominal size.
      close(b.max.y, 0.578, corner, 0.0005)
      close(b.max.y - b.min.y, diameter, corner, 0.002)
      // Check the unsteered section in the wheel's own frame.
      const tyre = node((racing ? 'Race_' : 'OEM_') + corner)
        .children.flatMap((i) => data.meshes[data.nodes[i].mesh]?.primitives ?? [])
        .find((p) => data.materials[p.material].name === 'Rubber')
      const section = data.accessors[tyre.attributes.POSITION]
      close(section.max[2] - section.min[2], width, corner, 0.0006)
    }
  })

  test(title + ' • rodas de 14 ou 15 polegadas e discos de 235 e 231 mm', () => {
    assert.equal(hasMaterial('Mazda • 14-inch Daisy'), !racing)
    assert.equal(hasMaterial('Mazda • wordmark'), !racing)
    assert.equal(hasMaterial('Eight spoke • gunmetal'), racing)
    assert.equal(hasMaterial('Eight spoke • red enamel'), racing)
    assert.equal(hasMaterial('Sport • white sidewall type'), racing)
    assert.equal(hasMaterial('Raised tyre markings'), !racing)
    for (const corner of Object.keys(hubs)) {
      const wheel = node('Wheel_' + corner)
      const disk = wheel.children
        .flatMap((i) => data.meshes[data.nodes[i].mesh]?.primitives ?? [])
        .find((p) => data.materials[p.material].name === 'NA6 • brake discs')
      assert.ok(disk, corner)
      const xyz = floats(model, disk.attributes.POSITION, 'VEC3')
      let radius = 0
      for (let j = 0; j < xyz.length; j += 3)
        radius = Math.max(radius, Math.hypot(xyz[j], xyz[j + 1]))
      close(radius * 2, corner.startsWith('F') ? 0.235 : 0.231, corner)
    }
  })

  test(title + ' • a pintura corresponde à versão exportada', () => {
    const expected = racing ? title : 'NA'
    for (const label of ['NA', 'Gulf', 'PAC-MAN'])
      assert.equal(hasMaterial(label + ' • Bonnet'), label === expected, label)
    const paint = data.materials.find((m) => m.name === expected + ' • Bonnet')
    const texture = paint.pbrMetallicRoughness.baseColorTexture
    if (racing) {
      assert.ok(texture, title)
      assert.ok(data.images[data.textures[texture.index].source], title)
    } else assert.equal(texture, undefined)
  })
}

test('Os dois faróis escamoteáveis têm articulações independentes', () => {
  for (const model of [original, gulf, arcade, display]) {
    const left = model.node('Popup_L')
    const right = model.node('Popup_R')
    assert.notDeepEqual(left.children, right.children)
    for (const lamp of [left, right]) {
      assert.ok(lamp.children.length >= 3)
      const q = new Quaternion(...(lamp.rotation ?? [0, 0, 0, 1]))
      close(q.length(), 1, model.title)
      close(q.x, 0, model.title)
      close(q.y, 0, model.title)
      close(2 * Math.atan2(q.z, q.w), -0.92, model.title)
    }
  }
})

test('Acabamentos do MX-5, motor B6-ZE e porta-malas', () => {
  for (const part of [
    'B6-ZE • cam cover',
    'B6-ZE • ignition leads',
    'NA • exhaust heat shield',
    'NA • air inlet',
    'NA • luggage carpet',
    'NA • saddle duffel',
    'Tinted windscreen',
    'Black canvas',
    'NA • 8000 RPM scale',
    'NA • oil pressure',
    'Nardi • polished walnut',
    'NA • graphite cloth',
    'Miata • headlamp bucket',
    'Sealed beam protective glass',
  ])
    assert.ok(original.hasMaterial(part), part)
  for (const name of ['Tachometer_needle', 'Oil_pressure_needle', 'Soft top'])
    assert.ok(original.hasNode(name), name)
})

test('O volante à esquerda gira sobre a coluna', () => {
  const column = original.node('Steering_column')
  const wheel = original.node('Steering_wheel')
  assert.deepEqual(column.translation, [0.005, 0.681, 0.338])
  assert.ok(column.children.includes(original.data.nodes.indexOf(wheel)))
  assert.ok(wheel.children.length >= 3)
})

test('Posição de exposição das portas, do capô dianteiro e da tampa do porta-malas', () => {
  for (const [name, [axis, angle]] of Object.entries(hinges)) {
    const rest = original.node(name)
    assert.ok(rest.children.length > 0, name)
    const opened = display.node(name)
    const expected = [0, 0, 0, Math.cos(angle / 2)]
    expected[axis] = Math.sin(angle / 2)
    for (let i = 0; i < 4; i++) {
      close((rest.rotation ?? [0, 0, 0, 1])[i], i === 3 ? 1 : 0, name)
      close(opened.rotation[i], expected[i], name)
    }
  }
})

test('Exposição com dezoito canais e ciclo contínuo de oito segundos', () => {
  const { data } = display
  assert.equal(data.animations.length, 1)
  const clip = data.animations[0]
  assert.equal(clip.name, 'MX-5 • NA')
  assert.equal(clip.channels.length, 18)
  const expected = new Set(Object.keys(hinges).map((name) => name + '.rotation'))
  expected.add('Popup_L.rotation')
  expected.add('Popup_R.rotation')
  for (const location of ['Front', 'Rear']) {
    for (const side of ['L', 'R']) {
      expected.add(location + 'Stay_' + side + '.rotation')
      expected.add(location + 'Ram_' + side + '.translation')
      expected.add(location + 'Ram_' + side + '.scale')
    }
  }
  for (const channel of clip.channels) {
    const name = data.nodes[channel.target.node].name
    const path = channel.target.path
    const key = name + '.' + path
    assert.ok(expected.delete(key), key)
    const sampler = clip.samplers[channel.sampler]
    const times = floats(display, sampler.input, 'SCALAR')
    const values = floats(display, sampler.output, path === 'rotation' ? 'VEC4' : 'VEC3')
    const width = path === 'rotation' ? 4 : 3
    assert.equal(values.length, times.length * width)
    assert.equal(times[0], 0)
    assert.ok(
      times.every((t, i) => !i || t > times[i - 1]),
      key,
    )
    assert.equal(times.at(-1), 8)
    assert.ok(values.every(Number.isFinite), key)
    if (path === 'rotation') {
      const q = new Quaternion()
      for (let i = 0; i < values.length; i += 4) close(q.fromArray(values, i).length(), 1, key)
    }
    assert.deepEqual(values.slice(0, width), values.slice(-width), key)
    assert.ok(
      values.some((v, i) => Math.abs(v - values[i % width]) > 0.002),
      key,
    )
    if (hinges[name]) {
      const [axis, angle] = hinges[name]
      const goal = Math.sin(angle / 2)
      assert.ok(
        values.some((v, i) => i % 4 === axis && Math.abs(v - goal) < 1e-5),
        key,
      )
    }
  }
  assert.equal(expected.size, 0)
})
