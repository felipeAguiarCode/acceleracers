import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, PI, tex, trace, V, type Finish, type XYZ } from './geometry'

type Axis = 'X' | 'Y' | 'Z'
type Metal = T.MeshStandardMaterial

function finish(name: string, tone: number, metal: number, rough: number) {
  const m = mat(tone, metal, rough)
  m.name = name
  return m
}

function kit(body: T.Group) {
  const box = (m: Metal, p: XYZ, size: XYZ, r = 0) =>
    add(
      body,
      m.name,
      r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size),
      m,
      ...p,
    )
  function cyl(m: Metal, p: XYZ, r: number, h: number, axis: Axis = 'Y', n = 18, top = r) {
    const o = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') o.rotation.z = -PI / 2
    if (axis === 'Z') o.rotation.x = PI / 2
    return o
  }
  function hose(m: Metal, r: number, ...pts: XYZ[]) {
    const steps = r > 0.02 ? 10 : r > 0.006 ? 7 : 6
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      steps,
      false,
      pts.length === 2 ? 1 : pts.length * 3,
    )
  }
  function torus(m: Metal, p: XYZ, r: number, t: number, axis: Axis = 'Y') {
    const o = add(body, m.name, new T.TorusGeometry(r, t, 6, r > 0.039 ? 24 : 14), m, ...p)
    if (axis === 'Y') o.rotation.x = PI / 2
    if (axis === 'X') o.rotation.y = PI / 2
    return o
  }
  function sticker(m: Metal, p: XYZ, width: number, length: number) {
    return patch(body, m.name, m, 1, 1, (u, v) =>
      V(p[0] + (0.5 - v) * length, p[1], p[2] + (0.5 - u) * width),
    )
  }
  return { box, cyl, hose, torus, sticker }
}

function tag(name: string, bg: string, ink: string, label: string, second?: string) {
  const m = finish(name, 0xffffff, 0.095, 0.38)
  m.map = tex(512, 176, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 176)
    c.strokeStyle = ink
    c.lineWidth = 5
    c.strokeRect(8, 8, 496, 160)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 103px Arial'
    c.fillText(label, 256, second ? 67 : 92, 461)
    if (second) {
      c.font = '600 38px Arial'
      c.fillText(second, 256, 136, 453)
    }
  })
  return m
}

// A felted crinkle finish on the plenums, exposed twill on the central spine.
function textures() {
  const twill = finish('Murciélago carbon fibre', 0xffffff, 0.32, 0.23)
  twill.map = tex(256, 256, (c) => {
    c.fillStyle = '#111318'
    c.fillRect(0, 0, 256, 256)
    for (let j = -1; j < 17; j++)
      for (let i = -1; i < 17; i++) {
        const alt = (j + i + 4) % 4 < 2
        c.save()
        c.translate(8 + 16 * i, 8 + 16 * j)
        if (alt) c.rotate(PI / 2)
        const grad = c.createLinearGradient(-8, 0, 8, 0)
        grad.addColorStop(0, alt ? '#161719' : '#232326')
        grad.addColorStop(0.45, alt ? '#2b2d31' : '#414449')
        grad.addColorStop(1, alt ? '#1b1c1f' : '#202125')
        c.fillStyle = grad
        c.fillRect(-8, -8, 16, 16)
        c.fillStyle = '#0b0c162e'
        for (let k = -8; k < 8; k += 3) c.fillRect(k, -8, 1, 16)
        c.restore()
      }
  })
  twill.map.wrapS = twill.map.wrapT = T.RepeatWrapping
  twill.map.repeat.set(16, 16)
  twill.map.rotation = PI / 4
  const grain = finish('V12 intake plenums', 0xffffff, 0.2, 0.51)
  grain.map = tex(256, 256, (c) => {
    const data = c.createImageData(256, 256)
    let seed = 72
    for (let i = 0; i < data.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const v = (seed >>> 27) + 27
      data.data[i] = v
      data.data[i + 1] = v + 1
      data.data[i + 2] = v + 3
      data.data[i + 3] = 255
    }
    c.putImageData(data, 0, 0)
  })
  grain.map.wrapS = grain.map.wrapT = T.RepeatWrapping
  grain.map.repeat.set(8, 8)
  const script = finish('Lamborghini intake script', 0xffffff, 0.175, 0.21)
  script.map = tex(1536, 284, (c) => {
    c.scale(3.69, 3.2)
    c.translate(2, 1)
    c.strokeStyle = '#fff'
    c.lineWidth = 6.9
    c.lineCap = 'round'
    c.lineJoin = 'round'
    const paths = [
      'M6 33 C2 14 73 -3 65 14 C61 22 49 30 27 59 L10 65 C7 53 31 56 47 60 L69 54',
      'M91 39 C72 25 48 62 67 60 Q78 59 92 36 L77 58 Q79 65 109 37 L94 60 C136 17 131 39 116 57 C164 11 142 52 139 59 L159 44',
      'M158 42 C203 9 204 -10 183 15 L151 60 Q160 49 172 42 C213 12 165 86 160 55 L192 48',
      'M215 37 C191 25 172 78 205 55 C221 40 213 29 207 41 Q204 51 230 38 L230 34 L240 39 Q211 73 246 52',
      'M270 39 C253 25 226 61 244 59 Q254 59 273 36 L248 72 C232 93 220 75 262 61 L280 46',
      'M275 49 C330 6 314 3 303 15 L267 59 C312 16 298 45 288 58 L310 45',
      'M306 49 L320 36 L305 58 Q306 65 338 37 L323 59 C366 18 358 38 346 58 L366 45',
      'M360 49 L378 36 L362 58 Q367 63 407 39',
    ]
    for (const p of paths) c.stroke(new Path2D(p))
    for (const x of [327, 386]) {
      c.fillStyle = '#fff'
      c.beginPath()
      c.arc(x, 26, 4.8, 0, PI * 2)
      c.fill()
    }
  })
  script.alphaTest = 0.44
  const plate = finish('V12 firing order', 0xffffff, 0.27, 0.322)
  plate.map = tex(640, 408, (c) => {
    c.fillStyle = '#e1e0d9'
    c.fillRect(0, 0, 640, 408)
    c.lineWidth = 5
    c.strokeStyle = '#424448'
    c.strokeRect(11, 11, 618, 386)
    c.fillStyle = '#1d1e20'
    c.textAlign = 'center'
    c.save()
    c.translate(320, 185)
    c.transform(1, 0, -0.1, 0.85, 0, 0)
    c.font = '900 192px Arial'
    c.fillText('LP 640', 0, 0, 480)
    c.restore()
    c.font = '800 42px Arial'
    c.fillText('V12  ·  6.5 LITRI', 320, 264, 568)
    c.font = '700 43px Arial'
    c.fillText('SANT’AGATA BOLOGNESE', 320, 343, 588)
  })
  return { twill, grain, script, plate }
}

function materials() {
  return {
    ...textures(),
    iron: finish('V12 crankcase', 0x505153, 0.61, 0.427),
    alloy: finish('Aluminium castings', 0x9b9c9d, 0.574, 0.385),
    bright: finish('Machined alloy', 0xe3e3e1, 0.685, 0.232),
    dark: finish('Engine cradle', 0x1c1d1f, 0.53, 0.32),
    tube: finish('Cross brace', 0x2d2d30, 0.5, 0.221),
    rubber: finish('Intake ducts', 0x252626, 0.23, 0.38),
    air: finish('Air filter housings', 0x17181a, 0.26, 0.43),
    hoseMat: finish('V12 wiring looms', 0x141516, 0.11, 0.466),
    exhaust: finish('Headers', 0xa48b76, 0.717, 0.351),
  }
}

type Plan = [number, number][]
const bayEdge = (x: number) => mix(0.964, 0.763, (x - 0.569) / 1.193)

export function createEngine(parent: T.Group, f: Finish): void {
  // Longitudinal V12, with two intake castings on top and four transverse throttle bodies.
  const body = new T.Group()
  body.name = 'Murciélago • LP 640 V12'
  body.position.set(0.065, 0.132, 0)
  body.scale.set(1.064, 0.837, 0.847)
  parent.add(body)
  const shroud = finish('Murciélago bay shrouds', 0x303135, 0.18, 0.408)
  const trim = finish('Murciélago pressed trim', 0x26272c, 0.172, 0.435)
  const caps = finish('Service markings', 0xe82414, 0.16, 0.4)
  const satin = finish('Stainless heat shield', 0xbcb8a9, 0.62, 0.393)
  const ribs = finish('LP 640 • intake ribs', 0xd5d5ce, 0.567, 0.293)
  const cast = finish('LP 640 • throttle bodies', 0xbdbfc1, 0.53, 0.338)

  const { box, cyl, hose, torus, sticker } = kit(body)
  const {
    twill,
    grain,
    script,
    plate,
    iron,
    alloy,
    bright,
    dark,
    tube,
    rubber,
    air,
    hoseMat,
    exhaust,
  } = materials()
  const { seal, chrome } = f
  function cut(m: Metal, plan: Plan, bottom: number, top: number, bevel = 0.003) {
    const outline = new T.Shape(plan.map(([x, z]) => new T.Vector2(x, -z)))
    const geo = new T.ExtrudeGeometry(outline, {
      depth: top - bottom - 2 * bevel,
      steps: 1,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    })
    const obj = add(body, m.name, geo, m, 0, bottom + bevel, 0)
    obj.rotation.x = -PI / 2
  }
  function rod(m: Metal, a: XYZ, b: XYZ, r: number, r2 = r, segments = 14) {
    const p = V(...a),
      q = V(...b),
      delta = q.clone().sub(p),
      span = delta.length()
    const mid = p.lerp(q, 0.5)
    const o = add(
      body,
      m.name,
      new T.CylinderGeometry(r2, r, span, segments),
      m,
      mid.x,
      mid.y,
      mid.z,
    )
    o.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize())
    return o
  }
  function bolt(x: number, y: number, z: number, r = 0.006, m = bright) {
    cyl(dark, [x, y + 0.001, z], r * 1.6, 0.003, 'Y', 12)
    cyl(m, [x, y + 0.004, z], r, 0.005, 'Y', 6)
    cyl(seal, [x, y + 0.00675, z], r * 0.432, 0.001, 'Y', 6)
  }
  function frame() {
    box(seal, [1.165, 0.222, 0], [1.191, 0.024, 1.302])
    box(dark, [0.582, 0.522, 0], [0.026, 0.586, 1.29])
    box(iron, [0.6, 0.634, 0], [0.016, 0.326, 0.649])
    box(seal, [0.608, 0.808, 0], [0.072, 0.012, 1.298])
    box(seal, [1.745, 0.485, 0], [0.024, 0.522, 1.277])
    box(dark, [1.74, 0.747, 0], [0.034, 0.025, 1.297])
    for (let j = 0; j < 13; j++) box(iron, [0.611, 0.514 + 0.0203 * j, 0], [0.005, 0.004, 0.604])
    for (const s of [-1, 1]) {
      patch(body, 'Wheelhouse liner', seal, 38, 2, (u, v) => {
        const x = mix(0.569, 1.762, u)
        return V(x, mix(0.215, bayEdge(x) - 0.019, v), s * 0.646)
      })
      patch(body, 'Engine bay sill', twill, 40, 5, (u, v) => {
        const x = mix(0.569, 1.762, u)
        return V(x, bayEdge(x) - 0.032 + 0.012 * v, (0.618 + 0.037 * v) * s)
      })
      patch(body, 'Side member', dark, 40, 6, (u, v) => {
        const x = mix(0.569, 1.762, u)
        return V(x, bayEdge(x) - 0.032 - 0.058 * v, s * 0.618)
      })
      for (let j = 0; j < 8; j++) {
        const x = 0.627 + j * 0.152
        bolt(x, bayEdge(x) - 0.024, s * 0.639, 0.005)
      }
      // The two diagonal rails run outside the exhaust primaries, below the air filters.
      rod(iron, [0.601, 0.329, s * 0.56], [1.723, 0.334, s * 0.569], 0.025)
      rod(iron, [0.604, 0.809, s * 0.562], [1.73, 0.35, s * 0.56], 0.019)
      rod(tube, [0.578, 0.803, s * 0.538], [1.681, 0.644, s * 0.597], 0.018)
      box(iron, [0.603, 0.754, 0.491 * s], [0.032, 0.114, 0.196], 0.006)
    }
  }

  function castings() {
    box(iron, [1.016, 0.364, 0], [0.66, 0.23, 0.311], 0.029)
    box(alloy, [1.026, 0.39, 0], [0.677, 0.033, 0.34], 0.011)
    box(alloy, [1.07, 0.495, 0], [0.637, 0.226, 0.375], 0.027)
    box(iron, [1.066, 0.617, 0], [0.623, 0.105, 0.449], 0.011)
    for (const s of [-1, 1]) {
      box(alloy, [1.0, 0.546, s * 0.171], [0.607, 0.208, 0.203], 0.011).rotation.x = (s * PI) / 6
      box(iron, [1.002, 0.627, s * 0.223], [0.62, 0.051, 0.196], 0.014).rotation.x = (s * PI) / 6
      for (let j = 0; j < 6; j++) {
        const x = 0.747 + j * 0.101
        rod(alloy, [x, 0.585, s * 0.193], [x, 0.714, s * 0.138], 0.044, 0.038)
        const z = (0.401 - 0.013 * j) * s
        hose(
          exhaust,
          0.021,
          [x, 0.523, s * 0.255],
          [x + 0.004, 0.46, s * 0.327],
          [x + 0.058, 0.439 + 0.01 * j, z],
          [1.432, 0.387 + 0.008 * j, z],
          [1.537, 0.386, s * 0.354],
        )
        cyl(dark, [x, 0.619, s * 0.284], 0.021, 0.046, 'Y', 10)
        bolt(x, 0.649, s * 0.27, 0.007)
        hose(
          hoseMat,
          0.007,
          [x, 0.635, s * 0.282],
          [x, 0.657, s * 0.312],
          [x + 0.048, 0.629, s * 0.354],
        )
      }
      rod(exhaust, [1.49, 0.39, s * 0.352], [1.635, 0.374, s * 0.256], 0.082, 0.065)
      hose(
        exhaust,
        0.047,
        [1.592, 0.372, s * 0.276],
        [1.655, 0.364, s * 0.222],
        [1.701, 0.428, s * 0.11],
        [1.705, 0.441, s * 0.036],
      )
      rod(iron, [0.715, 0.662, s * 0.231], [1.291, 0.662, s * 0.231], 0.012)
      hose(
        hoseMat,
        0.012,
        [0.653, 0.633, s * 0.331],
        [0.929, 0.651, s * 0.363],
        [1.208, 0.631, s * 0.362],
        [1.36, 0.521, s * 0.269],
      )
    }
    cyl(alloy, [1.422, 0.413, 0], 0.163, 0.22, 'X', 22, 0.116)
    cyl(iron, [1.547, 0.413, 0], 0.119, 0.243, 'X', 18, 0.093)
    for (let j = 0; j < 7; j++)
      cyl(iron, [1.327 + 0.047 * j, 0.413, 0], 0.171 - 0.0118 * j, 0.009, 'X', 20)
  }

  function intake() {
    // The center insert flares into the trailing carbon lip at the service plate.
    const belly: Plan = [
      [0.69, -0.197],
      [1.362, -0.23],
      [1.446, -0.213],
      [1.482, 0],
      [1.446, 0.213],
      [1.362, 0.23],
      [0.69, 0.197],
    ]
    cut(dark, belly, 0.62, 0.711, 0.012)
    cut(twill, belly, 0.685, 0.799, 0.009)
    const crown: Plan = [
      [0.661, -0.041],
      [0.673, -0.061],
      [1.319, -0.061],
      [1.345, -0.092],
      [1.421, -0.092],
      [1.444, -0.057],
      [1.444, 0.057],
      [1.421, 0.092],
      [1.345, 0.092],
      [1.319, 0.061],
      [0.673, 0.061],
      [0.661, 0.041],
    ]
    cut(twill, crown, 0.737, 0.828, 0.006)
    box(grain, [0.988, 0.815, 0], [0.612, 0.058, 0.07], 0.013)
    box(twill, [0.99, 0.844, 0], [0.584, 0.007, 0.052], 0.003)
    for (const x of [0.775, 1.22]) bolt(x, 0.848, 0, 0.008)
    box(iron, [1.389, 0.829, 0], [0.079, 0.009, 0.137], 0.004)
    sticker(plate, [1.389, 0.834, 0], 0.13, 0.074)

    for (const s of [-1, 1]) {
      // Broad cast runners under the two rounded rectangular plenum covers.
      box(dark, [1.015, 0.723, 0.145 * s], [0.706, 0.095, 0.178], 0.021)
      box(grain, [1.025, 0.793, 0.15 * s], [0.697, 0.128, 0.17], 0.038)
      box(grain, [1.017, 0.839, 0.15 * s], [0.649, 0.042, 0.152], 0.019)
      patch(body, script.name, script, 5, 1, (u, v) =>
        V(1.01 + s * (u - 0.5) * 0.326, 0.861, s * (0.15 + (0.5 - v) * 0.081)),
      )
      for (const offset of [-0.055, -0.018, 0.018, 0.055]) {
        const gap = Math.abs(offset) < 0.03 ? 0.171 : 0
        for (const dir of [-1, 1]) {
          const l = 0.287 - gap
          box(
            ribs,
            [1.01 + dir * (gap + 0.5 * l), 0.8614, s * (0.15 + offset)],
            [l, 0.0046, 0.0055],
            0.0016,
          )
        }
      }
      for (const x of [0.809, 1.211]) {
        // Four bolted intake housings and motorized butterflies, with a black
        // servo casing on the aft end, bright clamps, and corrugated sleeves.
        const z = 0.282 * s
        const y = 0.758
        box(grain, [x, y, 0.226 * s], [0.193, 0.138, 0.056], 0.012)
        box(cast, [x, y, z], [0.147, 0.125, 0.11], 0.012)
        cyl(cast, [x, y, z], 0.071, 0.134, 'Z', 32)
        for (const dx of [-0.061, 0, 0.061]) {
          box(alloy, [x + dx, y, z], [0.007, 0.146, 0.113], 0.002)
          cyl(cast, [x + dx, y + 0.018, z], 0.06, 0.008, 'X', 26)
          for (const dz of [-0.038, 0.038]) bolt(x + dx, 0.831, z + dz, 0.004)
        }
        cyl(rubber, [x + 0.076, y, z], 0.069, 0.013, 'X', 24)
        box(dark, [x + 0.083, y, z], [0.011, 0.112, 0.106], 0.011)
        cyl(iron, [x + 0.098, y, z], 0.032, 0.029, 'X', 24)
        cyl(seal, [x + 0.113, y, z], 0.025, 0.005, 'X', 24)
        for (let k = 0; k < 8; k++) {
          const phase = (k * PI) / 4
          rod(
            iron,
            [x + 0.094, y + 0.032 * Math.cos(phase), z + 0.032 * Math.sin(phase)],
            [x + 0.087, y + 0.066 * Math.cos(phase), z + 0.066 * Math.sin(phase)],
            0.004,
            0.003,
            8,
          )
        }
        for (const dy of [-0.05, 0.05]) {
          for (const dz of [-0.046, 0.046]) {
            cyl(bright, [x + 0.094, y + dy, z + dz], 0.007, 0.011, 'X', 6)
          }
        }
        box(air, [x + 0.096, 0.701, z], [0.045, 0.048, 0.056], 0.006)
        for (let n = 0; n < 2; n++) {
          hose(
            hoseMat,
            0.005,
            [x + 0.116, 0.705, z + n * 0.008],
            [x + 0.131, 0.664, z + n * 0.008],
            [x + 0.099, 0.62, z + 0.036 * s],
            [x + 0.055, 0.594, 0.395 * s],
          )
        }
        cyl(rubber, [x, y, s * 0.43], 0.057, 0.173, 'Z', 28)
        for (let j = 0; j < 11; j++) {
          torus(rubber, [x, y, s * (0.402 + 0.009 * j)], 0.057, 0.0041, 'Z')
        }
        for (const a of [0.352, 0.389, 0.502]) {
          const ring = s * a
          cyl(bright, [x, y, ring], 0.061, 0.011, 'Z', 28)
          box(iron, [x + 0.024, y + 0.055, ring], [0.03, 0.012, 0.013], 0.002)
          cyl(bright, [x + 0.022, y + 0.061, ring], 0.0045, 0.032, 'X', 12)
        }
      }
      // Six individual injector leads run outside each cylinder bank.
      for (let i = 0; i < 6; i++) {
        const x = 0.729 + i * 0.102
        cyl(iron, [x, 0.646, 0.307 * s], 0.019, 0.038, 'Y', 14)
        hose(
          hoseMat,
          0.007,
          [x, 0.663, 0.307 * s],
          [x + 0.022, 0.694, 0.328 * s],
          [x + 0.063, 0.653, 0.373 * s],
          [x + 0.064, 0.622, 0.38 * s],
        )
      }
    }
  }
  function fluids() {
    const cap = (x: number, y: number, z: number, r: number) => {
      cyl(dark, [x, y - 0.021, z], r, 0.042, 'Y', 32)
      cyl(rubber, [x, y - 0.01, z], r * 1.037, 0.013, 'Y', 32)
      cyl(bright, [x, y - 0.001, z], r, 0.008, 'Y', 32)
      cyl(dark, [x, y + 0.003, z], r * 0.89, 0.003, 'Y', 32)
      box(bright, [x, y + 0.01, z], [r * 1.85, 0.018, r * 0.68], 0.004)
      box(iron, [x, y + 0.019, z], [r * 0.763, 0.003, r * 0.46])
      torus(bright, [x, y + 0.021, z], r * 0.154, 0.0016)
      rod(bright, [x, y + 0.021, z - r * 0.195], [x, y + 0.021, z + r * 0.195], 0.0016)
    }
    cut(
      air,
      [
        [0.94, 0.479],
        [1.046, 0.383],
        [1.187, 0.395],
        [1.243, 0.536],
        [1.231, 0.611],
        [0.961, 0.61],
      ],
      0.472,
      0.704,
      0.009,
    )
    cyl(dark, [1.13, 0.743, 0.513], 0.098, 0.055, 'Y', 8, 0.072)
    torus(iron, [1.13, 0.766, 0.513], 0.072, 0.007)
    cyl(rubber, [1.13, 0.786, 0.513], 0.061, 0.063)
    hose(
      hoseMat,
      0.013,
      [1.118, 0.702, 0.422],
      [1.146, 0.704, 0.397],
      [1.231, 0.684, 0.386],
      [1.313, 0.593, 0.34],
    )
    cyl(rubber, [1.331, 0.668, 0.168], 0.057, 0.119)
    cyl(dark, [1.331, 0.712, 0.168], 0.044, 0.049)
    cyl(iron, [1.331, 0.656, 0.168], 0.061, 0.01)
    cap(1.331, 0.755, 0.168, 0.033)
    const ecu = tag(
      'Engine management plaque',
      '#b5b8bb',
      '#121415',
      '6.5  V12',
      'AUTOMOBILI LAMBORGHINI',
    )
    box(air, [1.102, 0.598, -0.534], [0.328, 0.197, 0.153], 0.012)
    sticker(ecu, [1.142, 0.697, -0.517], 0.092, 0.063)
    for (const x of [0.952, 1.238]) for (const z of [-0.58, -0.487]) bolt(x, 0.696, z, 0.004, iron)
    for (let j = 0; j < 8; j++) box(dark, [1.0 + 0.013 * j, 0.697, -0.536], [0.006, 0.006, 0.112])
    const loop = torus(caps, [0.798, 0.715, -0.565], 0.02, 0.0033)
    loop.rotation.z = -0.33
    hose(caps, 0.003, [0.793, 0.714, -0.546], [0.793, 0.705, -0.518], [0.828, 0.535, -0.507])
    // Looms and quick-release connectors run around the accessory case.
    for (const s of [-1, 1]) {
      hose(
        hoseMat,
        0.011,
        [0.641, 0.731, 0.46 * s],
        [0.675, 0.719, 0.469 * s],
        [0.738, 0.663, 0.487 * s],
        [0.757, 0.587, 0.499 * s],
        [0.86, 0.56, 0.518 * s],
      )
      hose(
        hoseMat,
        0.008,
        [1.038, 0.6, s * 0.271],
        [1.157, 0.625, s * 0.334],
        [1.314, 0.655, s * 0.277],
        [1.335, 0.634, s * 0.126],
        [1.396, 0.566, s * 0.034],
      )
      hose(
        iron,
        0.006,
        [1.195, 0.644, s * 0.348],
        [1.256, 0.675, s * 0.295],
        [1.347, 0.664, s * 0.253],
        [1.397, 0.658, s * 0.13],
        [1.421, 0.638, 0],
      )
      hose(
        hoseMat,
        0.013,
        [1.221, 0.661, s * 0.211],
        [1.299, 0.653, s * 0.213],
        [1.336, 0.674, s * 0.17],
        [1.38, 0.671, s * 0.075],
        [1.411, 0.619, s * 0.014],
      )
      for (let j = 0; j < 3; j++) {
        const x = 1.265 + 0.046 * j
        cyl(iron, [x, 0.639, 0.256 * s], 0.021, 0.031, 'X', 12)
        box(rubber, [x, 0.663, s * 0.273], [0.03, 0.052, 0.023], 0.003)
      }
      for (const [x, z] of [
        [0.734, 0.496],
        [1.279, 0.294],
        [1.323, 0.24],
      ]) {
        box(iron, [x, 0.651, z * s], [0.029, 0.018, 0.027], 0.004)
        bolt(x, 0.66, z * s, 0.005)
      }
    }
  }

  function serviceLines() {
    const caution = tag('Service markings', '#efbb2f', '#211f1d', '⚠', 'ATTENZIONE')
    // Corrugated loom passing above the starter and behind the banks.
    function loom(r: number, points: XYZ[], count: number) {
      const curve = new T.CatmullRomCurve3(points.map((p) => V(...p)))
      hose(hoseMat, r, ...points)
      for (let j = 1; j < count; j++) {
        const p = curve.getPointAt(j / count)
        const tangent = curve.getTangentAt(j / count)
        const a = p.clone().addScaledVector(tangent, -0.00185).toArray()
        const b = p.clone().addScaledVector(tangent, 0.00185).toArray()
        rod(rubber, a, b, r + 0.0014, r + 0.0014, 8)
      }
    }
    for (const s of [-1, 1]) {
      // Heatproof panel between exhaust and accessory housings.
      box(iron, [1.389, 0.57, s * 0.337], [0.229, 0.016, 0.143], 0.005)
      box(tube, [1.394, 0.595, s * 0.332], [0.205, 0.039, 0.094], 0.009)
      rod(dark, [1.433, 0.439, 0.229 * s], [1.409, 0.647, 0.341 * s], 0.026)
      box(iron, [1.477, 0.477, s * 0.268], [0.06, 0.183, 0.099], 0.009).rotation.x = s * 0.27
      for (const x of [1.336, 1.413]) bolt(x, 0.612, s * 0.352, 0.008)
      loom(
        0.011,
        [
          [1.108, 0.659, 0.33 * s],
          [1.171, 0.674, s * 0.353],
          [1.26, 0.702, s * 0.34],
          [1.333, 0.713, s * 0.259],
          [1.352, 0.695, s * 0.174],
          [1.395, 0.666, s * 0.038],
        ],
        51,
      )
      loom(
        0.012,
        [
          [0.655, 0.763, s * 0.488],
          [0.692, 0.72, 0.529 * s],
          [0.746, 0.638, 0.538 * s],
          [0.802, 0.615, 0.522 * s],
          [0.895, 0.593, 0.476 * s],
        ],
        28,
      )
      box(dark, [0.733, 0.589, s * 0.525], [0.152, 0.212, 0.143], 0.014)
      box(rubber, [0.715, 0.702, s * 0.531], [0.107, 0.009, 0.107], 0.004)
      sticker(caution, [0.714, 0.708, s * 0.535], 0.042, 0.023)
      box(dark, [0.816, 0.691, s * 0.523], [0.027, 0.022, 0.084], 0.004)
      box(air, [1.618, 0.489, s * 0.481], [0.159, 0.045, 0.159], 0.009)
      for (let j = 0; j < 8; j++)
        box(iron, [1.554 + j * 0.018, 0.513, s * 0.49], [0.008, 0.008, 0.096])
      cyl(iron, [1.636, 0.546, s * 0.548], 0.023, 0.116, 'Y', 10)
      bolt(1.636, 0.604, s * 0.548)
      hose(
        rubber,
        0.012,
        [1.529, 0.452, s * 0.047],
        [1.551, 0.53, s * 0.056],
        [1.602, 0.548, s * 0.095],
        [1.692, 0.537, s * 0.096],
        [1.722, 0.501, s * 0.081],
      )
      rod(alloy, [1.528, 0.473, s * 0.055], [1.548, 0.535, s * 0.059], 0.018)
      cyl(dark, [1.514, 0.527, s * 0.075], 0.022, 0.086, 'X', 13)
      bolt(1.512, 0.549, 0.075 * s)
      cyl(iron, [1.358, 0.584, s * 0.405], 0.037, 0.182, 'X', 13)
      hose(
        hoseMat,
        0.014,
        [1.25, 0.602, s * 0.529],
        [1.291, 0.655, s * 0.471],
        [1.344, 0.64, s * 0.444],
        [1.358, 0.587, s * 0.403],
      )
      // Reservoir lines and throttle actuator harnesses.
      hose(
        iron,
        0.008,
        [1.228, 0.642, s * 0.188],
        [1.283, 0.669, s * 0.231],
        [1.322, 0.664, s * 0.252],
        [1.35, 0.607, s * 0.256],
      )
      hose(
        hoseMat,
        0.009,
        [1.718, 0.595, s * 0.371],
        [1.693, 0.578, s * 0.264],
        [1.701, 0.592, s * 0.194],
        [1.681, 0.592, s * 0.151],
      )
      for (const delta of [-0.1, 0.105]) {
        const x = 0.951 + delta
        hose(
          rubber,
          0.011,
          [x, 0.703, s * 0.267],
          [x + 0.022, 0.695, s * 0.31],
          [x + 0.011, 0.653, s * 0.369],
          [x + 0.014, 0.611, s * 0.407],
        )
        torus(iron, [x + 0.012, 0.639, s * 0.389], 0.012, 0.002)
      }
    }
    // Inner cover at the back of the slot over the flywheel housing.
    box(dark, [1.547, 0.524, 0], [0.046, 0.046, 0.162], 0.011)
    for (const z of [-0.042, 0, 0.042]) bolt(1.547, 0.547, z)
    cylinderCap()
    function cylinderCap() {
      cyl(iron, [1.582, 0.441, 0], 0.092, 0.152, 'X', 22)
      box(alloy, [1.608, 0.528, 0], [0.096, 0.028, 0.098], 0.009)
      for (let i = 0; i < 6; i++) box(iron, [1.572 + i * 0.015, 0.548, 0], [0.004, 0.017, 0.078])
    }
  }
  function accessories() {
    for (const s of [-1, 1]) {
      cyl(iron, [1.359, 0.509, 0.202 * s], 0.06, 0.102, 'X', 24)
      cyl(dark, [1.415, 0.509, 0.202 * s], 0.064, 0.041, 'X', 24)
      for (let i = 0; i < 6; i++) {
        const a = (PI * i) / 3
        cyl(
          alloy,
          [1.441, 0.509 + 0.041 * Math.sin(a), 0.202 * s + 0.041 * Math.cos(a)],
          0.009,
          0.017,
          'X',
          6,
        )
      }
      cyl(alloy, [1.443, 0.509, 0.202 * s], 0.021, 0.011, 'X')
      hose(
        rubber,
        0.014,
        [1.347, 0.51, s * 0.267],
        [1.42, 0.516, s * 0.272],
        [1.496, 0.555, s * 0.205],
        [1.541, 0.531, s * 0.124],
      )
      rod(iron, [1.723, 0.679, s * 0.593], [1.723, 0.449, s * 0.518], 0.022)
    }
    hose(alloy, 0.017, [1.676, 0.46, -0.139], [1.652, 0.569, -0.24], [1.659, 0.721, -0.416])
    cyl(iron, [1.659, 0.739, -0.416], 0.073, 0.027, 'Y', 6)
    cyl(seal, [1.659, 0.752, -0.416], 0.064, 0.006, 'Y', 6)
    cyl(dark, [1.659, 0.721, -0.416], 0.036, 0.028)
    torus(chrome, [1.659, 0.765, -0.416], 0.035, 0.003)
    torus(dark, [1.659, 0.755, -0.416], 0.041, 0.004)
    cyl(iron, [1.659, 0.757, -0.416], 0.036, 0.015, 'Y', 12)
    box(bright, [1.659, 0.769, -0.416], [0.041, 0.008, 0.021], 0.004)
    hose(hoseMat, 0.011, [1.659, 0.713, -0.421], [1.61, 0.591, -0.401], [1.594, 0.578, -0.561])
  }
  function shrouds() {
    const caution = tag(
      'LP 640 identification',
      '#c7bf9e',
      '#121416',
      'LP 640',
      'SANT’AGATA BOLOGNESE',
    )
    const warning = tag(
      'Intake safety label',
      '#100e0c',
      '#ffcc83',
      'ATTENZIONE',
      'ALTA TEMPERATURA',
    )
    box(dark, [0.617, 0.815, 0], [0.048, 0.059, 1.237], 0.013)
    rod(tube, [0.615, 0.852, -0.623], [0.615, 0.852, 0.623], 0.032)
    for (const s of [-1, 1]) {
      const airbox: Plan = [
        [0.638, 0.517 * s],
        [0.677, 0.503 * s],
        [1.305, 0.503 * s],
        [1.416, 0.521 * s],
        [1.476, 0.6 * s],
        [1.441, 0.626 * s],
        [0.638, 0.626 * s],
      ]
      cut(air, airbox, 0.565, 0.785, 0.012)
      cut(twill, airbox, 0.78, 0.838, 0.008)
      box(trim, [1.018, 0.84, 0.564 * s], [0.77, 0.016, 0.093], 0.007)
      box(air, [1.014, 0.85, 0.565 * s], [0.729, 0.012, 0.084], 0.005)
      for (const x of [0.674, 1.348]) bolt(x, 0.848, 0.563 * s, 0.007)
      if (s > 0) {
        for (const [m, x] of [
          [caution, 0.825],
          [warning, 1.143],
        ] as const)
          patch(body, m.name, m, 2, 2, (u, v) =>
            V(x + 0.224 * (u - 0.5), 0.857, 0.565 + 0.073 * (0.5 - v)),
          )
      }
      for (const x of [0.655, 1.457]) {
        rod(tube, [x, 0.615, 0.51 * s], [x, 0.79, 0.579 * s], 0.018)
      }
      // The two shallow ribs along the quarter panels house the reservoirs
      // and sit outside the black twin induction tubes.
      for (const x of [0.71, 1.374]) {
        box(iron, [x, 0.778, 0.51 * s], [0.052, 0.116, 0.029], 0.006)
        bolt(x, 0.836, 0.515 * s)
      }
      for (let i = 0; i < 2; i++) {
        const x = 1.415 + 0.067 * i
        const z = 0.419 * s
        cyl(dark, [x, 0.541, z], 0.031, 0.232, 'Y', 18)
        cyl(alloy, [x, 0.666, z], 0.033, 0.023, 'Y', 18)
        cyl(iron, [x, 0.695, z], 0.025, 0.048, 'Y', 18)
        bolt(x, 0.719, z, 0.008)
      }
      // Textured thermal shields either side of the outlet manifold.
      patch(body, 'Exhaust insulation', satin, 30, 14, (u, v) => {
        const a = v * PI
        const r = 0.059 + 0.002 * Math.sin(13 * u * PI + 2 * a)
        return V(
          1.273 + 0.337 * u,
          0.552 + 0.073 * Math.sin(a) + 0.044 * Math.sin(PI * u),
          s * (0.3 + r * Math.cos(a) + 0.067 * u),
        )
      })
      hose(
        rubber,
        0.022,
        [1.456, 0.529, 0.482 * s],
        [1.482, 0.605, 0.477 * s],
        [1.51, 0.613, 0.37 * s],
        [1.51, 0.614, 0.162 * s],
        [1.48, 0.551, 0.127 * s],
      )
      for (let j = 0; j < 9; j++) {
        torus(iron, [1.51, 0.614, s * (0.19 + 0.018 * j)], 0.022, 0.002, 'Z')
      }
      tubeMount(s)
    }
    function tubeMount(s: number) {
      const strut: XYZ = [1.629, 0.64, 0.528 * s]
      rod(tube, [1.442, 0.374, 0.563 * s], strut, 0.029)
      rod(tube, [1.505, 0.68, 0.421 * s], strut, 0.021)
      rod(tube, [1.728, 0.687, 0.528 * s], strut, 0.016)
      cyl(satin, strut, 0.039, 0.025)
      bolt(strut[0], strut[1] + 0.015, strut[2], 0.008)
    }
  }

  function screen() {
    // Perforated rear cooling grille in the removable finisher.
    const vent = finish('Rear cooling screen', 0xffffff, 0.48, 0.4)
    vent.map = tex(512, 256, (c) => {
      c.fillStyle = '#4c4e52'
      c.fillRect(0, 0, 512, 256)
      c.globalCompositeOperation = 'destination-out'
      for (let j = -1; j < 22; j++)
        for (let i = -1; i < 33; i++) {
          c.beginPath()
          for (let k = 0; k < 6; k++) {
            const t = (k * PI) / 3 + PI / 6,
              x = i * 16 + 8 * (j & 1),
              y = j * 14
            c.lineTo(x + Math.cos(t) * 8, y + Math.sin(t) * 8)
          }
          c.closePath()
          c.fill()
        }
    })
    vent.alphaTest = 0.43
    const point = (u: number, v: number) =>
      V(
        1.564 + 0.111 * Math.abs(u) + v * (0.163 - 0.111 * Math.abs(u)),
        0.748 - 0.017 * Math.abs(u) - 0.008 * v,
        u * (0.297 + 0.018 * v),
      )
    patch(body, 'Vent mesh', vent, 14, 4, (u, v) => point(2 * u - 1, v))
    for (const s of [-1, 1]) {
      patch(body, 'Vent surround', shroud, 4, 1, (u, v) =>
        point(u * s, 0).add(V(-0.047 * v, 0.008 * v, 0.012 * s * u * v)),
      )
      patch(body, 'Vent rim', trim, 1, 1, (u, v) => point(s, u).add(V(0, 0.012 * v, 0.059 * v * s)))
      patch(body, 'Vent base', shroud, 3, 1, (u, v) =>
        point(u * s, 1).add(V(0.024 * v, 0.013 * v, 0)),
      )
      const front = point(0, 0),
        corner = point(s, 0)
      rod(iron, front.toArray(), corner.toArray(), 0.004)
      rod(iron, corner.toArray(), point(s, 1).toArray(), 0.004)
      cut(
        trim,
        [
          [1.573, s * 0.343],
          [1.631, s * 0.303],
          [1.748, s * 0.335],
          [1.755, s * 0.594],
          [1.61, s * 0.556],
        ],
        0.66,
        0.727,
        0.006,
      )
    }
  }
  frame()
  castings()
  intake()
  fluids()
  accessories()
  serviceLines()
  shrouds()
  screen()
}
