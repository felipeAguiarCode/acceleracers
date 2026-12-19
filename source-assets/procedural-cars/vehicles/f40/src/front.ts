import * as T from 'three'
import { BELT_THICKNESS, TIP, belt, bottom, flank, hood, outer } from './body'
import { add, clamp, Finish, haloTexture, mat, mix, patch, PI, smooth, sweep, tex, V } from './geometry'

type UV = (u: number, v: number) => T.Vector3

function createBumper(root: T.Group, f: Finish) {
  const { seal, paint, grille, dark } = f
  const y0 = bottom(TIP),
    y1 = belt(TIP) - BELT_THICKNESS
  const edge = (y: number) => flank(TIP, y, 1)
  const project = (z: number, y: number) => {
    const a = z / edge(y).z
    const p = hood(TIP, z)
    return V(p.x - 0.005 * Math.sin(PI * clamp((y - y0) / (y1 - y0))) * (1 - a * a), y, z)
  }
  const lower = new T.Shape()
  const path = (z: number, y: number) => new T.Vector2(z, y)
  const tunnel = paint.clone()
  tunnel.name = 'Intake enamel'
  tunnel.color = paint.color
  tunnel.roughness = 0.47
  tunnel.clearcoat = 0.08
  tunnel.map = tex(8, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#292929')
    g.addColorStop(0.69, '#878787')
    g.addColorStop(1, '#e9e9e9')
    c.fillStyle = g
    c.fillRect(0, 0, 8, 128)
  })
  const loops: T.Vector2[][] = []
  const intake = (cx: number, w: number, h: number, mid: number, rx: number, ry: number) => {
    const outline: T.Vector2[] = []
    for (let k = 0; k < 4; k++)
      for (let j = 0; j <= 10; j++) {
        const a = ((k + j / 10) * PI) / 2
        const x = (k === 1 || k === 2 ? -1 : 1) * (w / 2 - rx) + rx * Math.cos(a)
        const y = (k < 2 ? 1 : -1) * (h / 2 - ry) + ry * Math.sin(a)
        outline.push(path(cx + x * (1 + 0.42 * y), mid + y))
      }
    loops.push(outline)
    lower.holes.push(new T.Path(outline))
  }
  const rim: T.Vector2[] = []
  for (let j = -54; j <= 54; j++) rim.push(path((j / 54) * edge(y0).z, y0))
  for (let j = 54; j >= -54; j--) rim.push(path((j / 54) * edge(y1).z, y1))
  lower.setFromPoints(rim)
  intake(0, 1.017, 0.119, 0.242, 0.075, 0.048)
  for (const s of [-1, 1]) intake(0.69 * s, 0.206, 0.132, 0.235, 0.041, 0.034)
  const field = new T.ShapeGeometry(lower)
  const coords = field.getAttribute('position')
  for (let i = 0; i < coords.count; i++)
    coords.setXYZ(i, ...project(coords.getX(i), coords.getY(i)).toArray())
  field.computeVertexNormals()
  const normals = field.getAttribute('normal')
  for (let i = 0; i < normals.count; i++) {
    const z = coords.getZ(i)
    const tangent = (project(z + 0.001, 0.2).x - project(z - 0.001, 0.2).x) / 0.002
    normals.setXYZ(i, ...V(-1, -0.02, tangent).normalize().toArray())
  }
  add(root, 'Front bumper', field, paint)
  for (const [index, ring] of loops.entries()) {
    const mid = index === 0 ? 0 : index === 1 ? -0.69 : 0.69
    const at = (i: number, v: number) => {
      const pt = ring[i % ring.length]
      const a = pt.x - mid,
        b = pt.y - 0.239
      const p = project(pt.x - 0.067 * a * v, pt.y - 0.135 * b * v)
      p.x += 0.075 * v
      p.z -= index ? mid * 0.045 * v : 0
      return p
    }
    patch(root, 'Intake returns', tunnel, ring.length, 8, (u, v) => at(Math.round(u * ring.length), v))
    sweep(root, 'Intake fillet', paint, 0.0038, (t) => at(Math.round(t * ring.length), 0), ring.length)
    const plate = new T.ShapeGeometry(new T.Shape(ring))
    const pos = plate.getAttribute('position')
    const uv = plate.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const r = ring.findIndex(
        (q) => Math.abs(q.x - pos.getX(i)) < 1e-6 && Math.abs(q.y - pos.getY(i)) < 1e-6,
      )
      uv.setXY(i, pos.getX(i) * 1.07, pos.getY(i) * 7.5)
      pos.setXYZ(i, ...at(r, 1).toArray())
    }
    plate.computeVertexNormals()
    add(root, 'Brake duct mesh', plate, grille)
  }
  const mid = belt(TIP)
  const strip = (u: number, v: number) => {
    const y = mid + BELT_THICKNESS * (2 * v - 1)
    const p = project((2 * u - 1) * edge(y).z, y)
    p.x -= 0.002 + 0.005 * Math.sin(v * PI)
    return p
  }
  patch(root, 'Impact band', seal, 112, 7, strip)
  patch(root, 'Nose crease', paint, 132, 8, (u, v) => {
    const z = 2 * u - 1
    const p = strip(u, 1).lerp(hood(TIP, z * outer(TIP)), v)
    p.x -= 0.007 * Math.sin(v * PI)
    return p
  })
  const lip = (u: number, v: number) => {
    const p = project((2 * u - 1) * edge(y0).z, y0)
    p.x -= 0.039 * (1 - v)
    p.y += 0.022 * v - 0.018
    p.z *= 1 + 0.015 * (1 - v)
    return p
  }
  patch(root, 'Splitter', dark, 118, 5, lip)
  sweep(root, 'Splitter lip', seal, 0.006, (t) => lip(t, 0), 108)
  patch(root, 'Belly', seal, 98, 1, (u, v) =>
    lip(u, 0).lerp(V(-1.58, y0 - 0.009, (2 * u - 1) * 0.906), v),
  )
  for (const s of [-1, 1]) {
    patch(
      root,
      'Splitter end',
      dark,
      38,
      6,
      (u, v) => {
        const x = mix(TIP, -1.58, u)
        const p = flank(x, bottom(x), s)
        p.add(V(-0.039 * (1 - v), 0.022 * v - 0.018 + 0.01 * u, s * 0.0124 * (1 - v)))
        return p
      },
      s < 0,
    )
  }
}
function reflector(name: string, colour: number) {
  const m = mat(0xeeeeed, 0.63, 0.22)
  m.name = name
  m.map = tex(256, 140, (c) => {
    const g = c.createRadialGradient(115, 72, 4, 115, 72, 118)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.28, '#b9b7a9')
    g.addColorStop(0.6, '#55585a')
    g.addColorStop(0.84, '#c8c6bb')
    g.addColorStop(1, '#282b2f')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 140)
    for (let i = 0; i < 256; i += 9) {
      c.fillStyle = 'rgba(0,0,0,.5)'
      c.fillRect(i, 0, 1.9, 140)
      c.fillStyle = 'rgba(255,255,255,.72)'
      c.fillRect(i + 3, 0, 2.1, 140)
    }
    for (let j = 0; j < 140; j += 23) {
      c.fillStyle = 'rgba(24,27,32,.44)'
      c.fillRect(0, j, 256, 2)
    }
  })
  m.emissiveMap = m.map
  m.emissive.setHex(colour)
  return m
}
function border(root: T.Object3D, m: T.Material, r: number, fn: UV) {
  for (const k of [0, 1]) {
    sweep(root, 'Housing trim', m, r, (t) => fn(t, k), 22)
    sweep(root, 'Housing trim', m, r, (t) => fn(k, t), 22)
  }
}

export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const { seal, paint, dark, chrome } = f
  createBumper(body, f)
  const fixed = reflector('Driving lights', 0xffdda0)
  const main = reflector('Halogen', 0xffedca)
  const amber = reflector('Indicators', 0xf66c04)
  amber.color.setHex(0xd55802)
  amber.emissiveIntensity = 0.33
  const cover = f.glass.clone()
  cover.name = 'Headlamp cover'
  cover.opacity = 0.234
  cover.clearcoat = 0.52
  cover.color.setHex(0x374852)
  cover.roughness = 0.127
  const pivots: T.Group[] = []
  const glows: T.Sprite[] = []
  const bulbs: T.Sprite[] = []
  const halo = haloTexture()
  const addLight = (root: T.Group, p: T.Vector3, diameter: number, arr: T.Sprite[]) => {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xffd9a0,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    glow.position.copy(p)
    glow.scale.setScalar(diameter)
    arr.push(glow)
    root.add(glow)
  }
  for (const s of [-1, 1]) {
    const deck = (x: number, z: number, h = 0) => hood(x, s * z, h)
    const pocket = (a: number, b: number, depth: number) => {
      const side = (u: number, v: number, h = 0) => deck(mix(a, b, u), mix(0.52, 0.798, v), h)
      patch(body, 'Light well', seal, 19, 16, (u, v) => side(u, v, -depth), s > 0)
      for (const k of [0, 1]) {
        patch(body, 'Lamp frame', dark, 22, 2, (u, v) => side(u, k, -depth * v))
        patch(body, 'Lamp frame', seal, 22, 2, (u, v) => side(k, u, -depth * v))
      }
      return side
    }
    // The auxiliary headlamps and indicators remain under the flush glazing.
    const lens = pocket(-2.092, -1.856, 0.126)
    border(body, seal, 0.006, lens)
    patch(body, 'Fixed lens', cover, 20, 18, lens, s > 0)
    const lamp = (u: number, v: number) => {
      const p = deck(-1.962, mix(0.533, 0.781, u))
      p.x += 0.031 * v
      p.y += -0.075 + 0.078 * v
      return p
    }
    patch(body, 'Auxiliary reflector housing', dark, 18, 9, lamp, s < 0)
    for (const [a, b, m] of [
      [0.025, 0.619, fixed],
      [0.647, 0.975, amber],
    ] as const) {
      const light = (u: number, v: number) =>
        lamp(mix(a, b, u), mix(0.062, 0.95, v)).add(V(-0.006, 0, 0))
      patch(body, 'Light lens', m, 20, 7, light, s < 0)
      border(body, chrome, 0.0025, light)
    }
    addLight(body, lamp(0.31, 0.52).add(V(-0.027, 0, 0)), 0.343, glows)
    // A real transverse pivot raises the painted lid, buckets and optic as one assembly.
    const upper = pocket(-1.817, -1.567, 0.212)
    const pivot = new T.Group()
    pivot.position.copy(upper(1, 0.5))
    pivot.name = 'PopUp_' + (s === 1 ? 'L' : 'R')
    pivots.push(pivot)
    car.add(pivot)
    const local = (p: T.Vector3) => p.sub(pivot.position)
    const lid = (u: number, v: number) =>
      local(upper(mix(0.012, 0.991, u), mix(0.009, 0.991, v), 0.0015))
    patch(pivot, 'Pop-up cover', paint, 24, 18, lid, s > 0)
    border(body, seal, 0.0029, upper)
    const face = (u: number, v: number) => lid(0, u).add(V(0.08 * (1 - v), -0.126 * (1 - v), 0))
    for (const k of [0, 1])
      patch(pivot, 'Lamp side', paint, 20, 3, (u, v) => lid(u, k).lerp(face(k, 0).lerp(lid(1, k), u), v))
    patch(pivot, 'Lower bevel', dark, 20, 2, (u, v) => face(u, 0).lerp(lid(1, u), v))
    patch(pivot, 'Headlight bezel', paint, 22, 12, face, s < 0)
    const surround = (u: number, v: number) =>
      face(0.049 + 0.902 * u, 0.069 + 0.794 * v).add(V(-0.002, -0.002, 0))
    const light = (u: number, v: number) =>
      surround(0.044 + 0.912 * u, 0.075 + 0.85 * v).add(V(-0.003, -0.002, 0))
    patch(pivot, 'Halogen trim', seal, 24, 8, surround, s < 0)
    patch(pivot, 'Main reflector', main, 20, 8, light, s < 0)
    border(pivot, chrome, 0.002, light)
    border(pivot, seal, 0.0024, surround)
    addLight(pivot, light(0.5, 0.47).add(V(-0.028, -0.019, 0)), 0.55, bulbs)
    // Twin NACA ducts and the two characteristic raised lines on the bonnet.
    const duct = (t: number, v: number) => {
      const x = mix(-1.592, -1.344, t)
      const w = 0.007 + 0.05 * smooth(0.08, 0.95, t)
      return deck(x, 0.292 + (2 * v - 1) * w, 0.003)
    }
    const ductInterior = paint.clone()
    ductInterior.name = 'Duct liner'
    ductInterior.color = paint.color
    ductInterior.map = tex(128, 16, (c) => {
      const g = c.createLinearGradient(0, 0, 128, 0)
      g.addColorStop(0, '#e5e5e5')
      g.addColorStop(1, '#373737')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 16)
    })
    ductInterior.roughness = 0.76
    ductInterior.clearcoat = 0
    patch(body, 'Bonnet inlet', ductInterior, 24, 9, duct, s > 0)
    patch(
      body,
      'Bonnet intake shadow',
      mat(0x020204, 0.01, 0.975),
      8,
      9,
      (u, v) => duct(0.803 + 0.196 * u, v).add(V(0, 0.002, 0)),
      s > 0,
    )
    for (const k of [0, 1]) sweep(body, 'NACA rim', paint, 0.0037, (t) => duct(t, k), 24)
    sweep(body, 'NACA lip', paint, 0.0055, (t) => duct(1, t).add(V(0, 0.003, 0)), 16)
    sweep(
      body,
      'Bonnet break',
      paint,
      0.003,
      (t) => deck(mix(-2.103, -0.819, t), 0.506 - 0.018 * Math.sin(PI * t), 0.001),
      64,
    )
  }
  let on = true
  let open = 0
  const update = () => {
    fixed.emissiveIntensity = on ? 2.97 : 0
    main.emissiveIntensity = on && open > 0.5 ? 3.53 : 0
    for (const g of glows) g.visible = on
    for (const g of bulbs) g.visible = on && open > 0.74
  }
  return {
    frontLights(value: boolean) {
      on = value
      update()
    },
    openHeadlamps(progress: number) {
      open = progress
      for (const pivot of pivots) pivot.rotation.z = -0.595 * progress
      update()
    },
  }
}
