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
    const steps = r > 0.02 ? 12 : r > 0.006 ? 8 : 6
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      steps,
      false,
      pts.length === 2 ? 1 : pts.length * 4,
    )
  }
  function torus(m: Metal, p: XYZ, r: number, t: number, axis: Axis = 'Y') {
    const o = add(body, m.name, new T.TorusGeometry(r, t, 6, r > 0.039 ? 38 : 18), m, ...p)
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

// A two-by-two woven heat screen around the gearbox and intake pods.
function textures() {
  const weave = finish('Gallardo • braided heat shield', 0xffffff, 0.34, 0.334)
  weave.map = tex(256, 256, (ctx) => {
    ctx.fillStyle = '#111418'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        ctx.save()
        ctx.translate(i * 8 + 4, j * 8 + 4)
        if ((i + j) % 4 < 2) ctx.rotate(PI / 2)
        const g = ctx.createLinearGradient(-4, 0, 4, 0)
        const vertical = (i + j) % 4 < 2
        g.addColorStop(0, '#121416')
        g.addColorStop(0.42, vertical ? '#36393c' : '#25292c')
        g.addColorStop(1, '#15181c')
        ctx.fillStyle = g
        ctx.fillRect(-4, -4, 8, 8)
        ctx.fillStyle = '#05050555'
        for (let n = -4; n < 4; n += 2) ctx.fillRect(n, -4, 0.73, 8)
        ctx.restore()
      }
  })
  weave.map.wrapS = weave.map.wrapT = T.RepeatWrapping
  weave.map.repeat.set(4, 4)
  const grain = finish('V10 intake plenums', 0xffffff, 0.2, 0.49)
  grain.map = tex(256, 256, (c) => {
    const data = c.createImageData(256, 256)
    let seed = 72
    for (let i = 0; i < data.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const v = (seed >>> 27) + 17
      data.data[i] = v
      data.data[i + 1] = v + 1
      data.data[i + 2] = v + 3
      data.data[i + 3] = 255
    }
    c.putImageData(data, 0, 0)
  })
  grain.map.wrapS = grain.map.wrapT = T.RepeatWrapping
  grain.map.repeat.set(4, 4)
  const script = finish('Lamborghini intake script', 0xffffff, 0.22, 0.21)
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
  const plate = finish('V10 firing order', 0xffffff, 0.176, 0.403)
  plate.map = tex(640, 408, (c) => {
    c.fillStyle = '#c9cbd1'
    c.fillRect(0, 0, 640, 408)
    c.lineWidth = 5
    c.strokeStyle = '#424448'
    c.strokeRect(11, 11, 618, 386)
    c.fillStyle = '#1d1e20'
    c.textAlign = 'center'
    c.font = '900 184px Arial'
    c.fillText('V10', 320, 185, 450)
    c.font = '900 46px Arial'
    c.fillText('ORDINE DI ACCENSIONE', 320, 264, 568)
    c.font = '700 47px Arial'
    c.fillText('1-6-5-10-2-7-3-8-4-9', 320, 346, 563)
  })
  return { weave, grain, script, plate }
}

function materials() {
  return {
    ...textures(),
    iron: finish('V10 crankcase', 0x505153, 0.61, 0.427),
    alloy: finish('Aluminium castings', 0x9b9c9d, 0.574, 0.385),
    bright: finish('Machined alloy', 0xe3e3e1, 0.685, 0.232),
    dark: finish('Engine cradle', 0x1c1d1f, 0.53, 0.32),
    tube: finish('Cross brace', 0x454548, 0.586, 0.266),
    rubber: finish('Intake ducts', 0x252626, 0.23, 0.38),
    air: finish('Air filter housings', 0x17181a, 0.26, 0.43),
    hoseMat: finish('V10 wiring looms', 0x141516, 0.11, 0.466),
    crimps: finish('Ignition crimps', 0xf42307, 0.324, 0.284),
    amber: finish('Service caps', 0xecad10, 0.659, 0.262),
    exhaust: finish('Headers', 0xa48b76, 0.717, 0.351),
  }
}

type Plan = [number, number][]
const bayEdge = (x: number) =>
  x <= 1.31 ? mix(0.967, 0.886, (x - 0.695) / 0.615) : mix(0.886, 0.827, (x - 1.31) / 0.532)

export function createEngine(body: T.Group, f: Finish): void {
  const { box, cyl, hose, torus, sticker } = kit(body)
  const {
    weave,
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
    crimps,
    amber,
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
  const triBrace = finish('Italian tricolore', 0xffffff, 0.14, 0.39)
  const caution = tag('Caution', '#f9c624', '#181715', '⚠', 'ATTENZIONE')
  const service = tag('Service plate', '#131415', '#efefef', 'LP 560-4', 'SANT’AGATA BOLOGNESE')
  const nacelle = finish('Gallardo • airbox grilles', 0xf1f2f3, 0.37, 0.315)
  nacelle.map = tex(512, 512, (c) => {
    c.fillStyle = '#070809'
    c.fillRect(0, 0, 512, 512)
    c.lineWidth = 2.7
    c.strokeStyle = '#52575b'
    for (let i = 0; i < 33; i++)
      for (let j = 0; j < 32; j++) {
        const x = (j % 2) * 8 + i * 16
        const y = j * 16
        c.beginPath()
        c.moveTo(x, y - 8)
        c.lineTo(x + 8, y - 4)
        c.lineTo(x + 8, y + 4)
        c.lineTo(x, y + 8)
        c.lineTo(x - 8, y + 4)
        c.lineTo(x - 8, y - 4)
        c.closePath()
        c.stroke()
      }
  })

  function cradle() {
    box(seal, [1.267, 0.35, 0], [1.178, 0.016, 1.25])
    for (const [x, y] of [
      [0.693, 0.918],
      [1.811, 0.762],
    ]) {
      box(seal, [x, (0.35 + y) / 2, 0], [0.021, y - 0.35, 1.24])
      box(weave, [x, y, 0], [0.034, 0.019, 1.226])
    }
    box(iron, [0.705, 0.65, 0], [0.01, 0.464, 0.885])
    for (let j = 0; j < 13; j++) box(tube, [0.714, 0.612 + 0.021 * j, 0], [0.011, 0.005, 0.858])
    for (const s of [-1, 1]) {
      patch(body, 'Wheelhouse liner', seal, 12, 2, (u, v) => {
        const x = mix(0.69, 1.845, u)
        return V(x, mix(0.35, bayEdge(x) - 0.041, v), s * 0.618)
      })
      patch(body, 'Carbon sill', weave, 12, 2, (u, v) => {
        const x = mix(0.69, 1.845, u)
        return V(x, bayEdge(x) - 0.05 + v * 0.014, s * mix(0.536, 0.626, v))
      })
      patch(body, 'Rail', dark, 12, 2, (u, v) => {
        const x = mix(0.69, 1.845, u)
        return V(x, bayEdge(x) - 0.05 - v * 0.076, s * 0.536)
      })
      for (let i = 0; i < 9; i++) {
        const x = 0.729 + 0.135 * i
        bolt(x, bayEdge(x) - 0.048, s * 0.551, 0.005)
      }
      rod(dark, [0.707, 0.467, 0.572 * s], [1.824, 0.434, 0.572 * s], 0.033)
      rod(iron, [0.713, 0.808, 0.537 * s], [1.823, 0.57, 0.524 * s], 0.021)
      rod(iron, [0.713, 0.38, 0.519 * s], [1.823, 0.644, 0.489 * s], 0.024)
    }
  }

  function block() {
    box(iron, [1.028, 0.45, 0], [0.536, 0.19, 0.276], 0.015)
    box(alloy, [1.022, 0.488, 0], [0.568, 0.045, 0.318], 0.01)
    box(iron, [1.022, 0.576, 0], [0.558, 0.158, 0.412], 0.015)
    for (const s of [-1, 1]) {
      const shift = s * 0.009
      box(alloy, [1.032 + shift, 0.547, s * 0.174], [0.535, 0.153, 0.207], 0.013).rotation.x =
        (s * PI) / 4
      box(iron, [1.03 + shift, 0.61, s * 0.208], [0.543, 0.086, 0.183], 0.009).rotation.x =
        (s * PI) / 4
      box(dark, [1.03 + shift, 0.644, s * 0.235], [0.533, 0.045, 0.159], 0.007).rotation.x =
        (s * PI) / 4
      rod(bright, [0.768, 0.688, s * 0.249], [1.282, 0.688, s * 0.249], 0.009)
      rod(rubber, [0.751, 0.642, s * 0.342], [1.311, 0.623, s * 0.341], 0.015)
      for (let i = 0; i < 5; i++) {
        const x = 0.83 + 0.098 * i + shift
        rod(alloy, [x, 0.605, 0.201 * s], [x, 0.705, 0.14 * s], 0.043, 0.038)
        rod(iron, [x, 0.629, s * 0.253], [x, 0.659, s * 0.282], 0.022)
        box(hoseMat, [x, 0.668, s * 0.283], [0.042, 0.027, 0.036], 0.005)
        box(crimps, [x, 0.674, s * 0.301], [0.025, 0.014, 0.014], 0.002)
        hose(
          hoseMat,
          0.007,
          [x, 0.676, s * 0.306],
          [x - 0.005, 0.674, s * 0.325],
          [x + 0.024, 0.639, s * 0.343],
        )
        bolt(x, 0.68, 0.237 * s, 0.0055)
        const z = s * (0.438 - 0.031 * i)
        hose(
          exhaust,
          0.016,
          [x, 0.52, 0.262 * s],
          [x, 0.485, z],
          [x + 0.053, 0.429 + 0.012 * i, z],
          [1.344, 0.431 + 0.01 * i, z],
          [1.513, 0.437, s * 0.369],
        )
      }
      rod(exhaust, [1.448, 0.438, 0.369 * s], [1.724, 0.48, 0.32 * s], 0.074, 0.054)
      rod(iron, [1.701, 0.477, 0.323 * s], [1.831, 0.466, 0.327 * s], 0.043)
    }
    cyl(alloy, [1.338, 0.518, 0], 0.145, 0.137, 'X', 24, 0.124)
    cyl(iron, [1.511, 0.516, 0], 0.119, 0.294, 'X', 24, 0.087)
    for (let j = 0; j < 5; j++)
      cyl(alloy, [1.41 + 0.046 * j, 0.516, 0], 0.128 - 0.005 * j, 0.009, 'X', 20)
    box(alloy, [1.578, 0.588, 0], [0.172, 0.083, 0.153], 0.013)
    for (let j = 0; j < 9; j++) box(iron, [1.505 + 0.017 * j, 0.637, 0], [0.008, 0.024, 0.129])
    for (const z of [-0.08, 0.08]) {
      hose(
        rubber,
        0.011,
        [1.48, 0.576, z],
        [1.561, 0.663, z * 1.5],
        [1.7, 0.621, z],
        [1.763, 0.457, z],
      )
      cyl(iron, [1.712, 0.53, z], 0.033, 0.163, 'X')
    }
  }

  function manifold() {
    const spine: Plan = [
      [0.769, -0.04],
      [1.257, -0.046],
      [1.331, -0.048],
      [1.367, -0.067],
      [1.367, 0.067],
      [1.331, 0.048],
      [1.257, 0.046],
      [0.769, 0.04],
    ]
    cut(dark, spine, 0.647, 0.789, 0.007)
    for (const x of [0.794, 0.888, 0.982, 1.076, 1.171, 1.268]) bolt(x, 0.789, 0, 0.005)
    for (let j = 0; j < 5; j++) {
      const x = 0.84 + j * 0.094
      for (const s of [-1, 1]) {
        box(dark, [x, 0.791, 0.016 * s], [0.008, 0.005, 0.037]).rotation.y = -s * 0.549
      }
    }
    cut(
      dark,
      [
        [1.366, -0.067],
        [1.366, 0.067],
        [1.415, 0.085],
        [1.464, 0.067],
        [1.464, -0.067],
        [1.415, -0.085],
      ],
      0.764,
      0.771,
      0.001,
    )
    sticker(plate, [1.415, 0.772, 0], 0.131, 0.085)
    const tri = triBrace
    tri.map = tex(192, 32, (c) => {
      for (const [i, color] of ['#00955b', '#fafafa', '#ed1429'].entries()) {
        c.fillStyle = color
        c.fillRect(i * 64, 0, 64, 32)
      }
    })
    sticker(tri, [1.461, 0.773, 0], 0.099, 0.007)
    for (const s of [-1, 1]) {
      const bank: Plan = [
        [0.764, 0.065 * s],
        [1.282, 0.065 * s],
        [1.339, 0.103 * s],
        [1.339, 0.182 * s],
        [1.302, 0.225 * s],
        [0.824, 0.225 * s],
        [0.764, 0.184 * s],
      ]
      cut(dark, bank, 0.643, 0.742, 0.01)
      cut(grain, bank, 0.707, 0.797, 0.015)
      const panel: Plan = [
        [0.771, 0.077 * s],
        [1.275, 0.077 * s],
        [1.321, 0.104 * s],
        [1.291, 0.19 * s],
        [1.244, 0.204 * s],
        [0.81, 0.204 * s],
        [0.771, 0.164 * s],
      ]
      cut(grain, panel, 0.784, 0.811, 0.01)
      // The cast script reads from the corresponding side of each bank.
      patch(body, script.name, script, 1, 1, (u, v) =>
        V(1.034 + s * (u - 0.5) * 0.313, 0.8122, s * (0.137 + (0.5 - v) * 0.069)),
      )
      for (let i = -2; i < 3; i++) {
        const w1 = 0.077 - i * 0.008
        const w2 = 0.086 - Math.abs(i) * 0.008
        const z = s * (0.137 + i * 0.0175)
        box(bright, [0.87 - w1 * 0.5, 0.8126, z], [w1, 0.004, 0.006])
        box(bright, [1.202 + w2 * 0.5, 0.8126, z], [w2, 0.004, 0.006])
      }
      for (const x of [0.842, 1.239]) {
        bolt(x, 0.811, s * 0.182, 0.0048, alloy)
        bolt(x, 0.811, s * 0.092, 0.0048, alloy)
      }
      // Individual runners meet the large cast plenum below each script.
      for (let i = 0; i < 5; i++) {
        const x = 0.828 + i * 0.094
        box(grain, [x, 0.742, 0.23 * s], [0.08, 0.092, 0.057], 0.018).rotation.x = -s * 0.363
        box(iron, [x, 0.753, 0.257 * s], [0.063, 0.008, 0.012], 0.002)
        box(alloy, [x, 0.746, 0.261 * s], [0.051, 0.004, 0.009])
        box(alloy, [x, 0.714, 0.225 * s], [0.044, 0.023, 0.041], 0.007)
        bolt(x, 0.771, 0.203 * s, 0.0046)
      }
    }
  }

  function intakes(s: number) {
    const p = (x: number, y: number, z: number): XYZ => [x, y, z * s]
    const housing: Plan = [
      [1.502, 0.16 * s],
      [1.68, 0.156 * s],
      [1.741, 0.201 * s],
      [1.741, 0.41 * s],
      [1.647, 0.475 * s],
      [1.493, 0.401 * s],
      [1.428, 0.314 * s],
    ]
    cut(air, housing, 0.536, 0.677, 0.012)
    cut(dark, housing, 0.669, 0.689, 0.006)
    cut(weave, housing, 0.685, 0.707, 0.01)
    for (const [x, z] of [
      [1.51, 0.177],
      [1.698, 0.211],
      [1.69, 0.408],
      [1.476, 0.31],
    ])
      bolt(x, 0.708, s * z, 0.006)
    // Recessed filter inspection grids, with a narrow pressed surround.
    const grid = (u: number, v: number) =>
      V(1.495 + 0.205 * u + 0.014 * Math.abs(v - 0.5), 0.709, s * (0.197 + 0.037 * u + v * 0.154))
    patch(body, nacelle.name, nacelle, 4, 4, grid, s > 0)
    for (const k of [0, 1]) {
      const a = grid(k, 0),
        b = grid(k, 1),
        c = grid(0, k),
        d = grid(1, k)
      rod(iron, a.toArray(), b.toArray(), 0.004)
      rod(iron, c.toArray(), d.toArray(), 0.004)
    }
    for (let k = 1; k < 5; k++) {
      const a = grid(k / 5, 0),
        b = grid(k / 5, 1)
      rod(dark, a.toArray(), b.toArray(), 0.004)
    }
    cyl(bright, p(1.35, 0.721, 0.156), 0.054, 0.099, 'X', 22)
    for (const x of [1.312, 1.343, 1.38]) cyl(alloy, p(x, 0.721, 0.156), 0.061, 0.01, 'X', 20)
    box(iron, p(1.355, 0.72, 0.218), [0.075, 0.055, 0.05], 0.009)
    for (const x of [1.329, 1.381]) bolt(x, 0.746, s * 0.219, 0.005)
    hose(
      rubber,
      0.049,
      p(1.389, 0.721, 0.156),
      p(1.427, 0.721, 0.156),
      p(1.491, 0.701, 0.175),
      p(1.529, 0.654, 0.208),
    )
    for (let i = 0; i < 6; i++) {
      const ring = torus(
        i === 0 || i === 5 ? chrome : air,
        p(1.397 + i * 0.013, 0.721 - i * i * 0.00034, 0.156 + i * i * 0.00025),
        0.049,
        0.003,
        'X',
      )
      ring.rotation.set(0, PI / 2 - i * 0.049, -i * 0.054)
    }
    hose(
      hoseMat,
      0.007,
      p(1.347, 0.718, 0.236),
      p(1.375, 0.756, 0.251),
      p(1.447, 0.704, 0.291),
      p(1.472, 0.531, 0.372),
    )
    hose(
      alloy,
      0.008,
      p(1.247, 0.701, 0.264),
      p(1.289, 0.704, 0.271),
      p(1.36, 0.67, 0.294),
      p(1.56, 0.664, 0.329),
    )
    hose(
      dark,
      0.053,
      p(1.614, 0.624, 0.422),
      p(1.603, 0.624, 0.478),
      p(1.53, 0.572, 0.51),
      p(1.463, 0.502, 0.564),
    )
    torus(chrome, p(1.612, 0.624, 0.462), 0.054, 0.003, 'Z')
  }

  function peripheral(s: number) {
    const p = (x: number, y: number, z: number): XYZ => [x, y, z * s]
    // Engine harnesses, service lids and water expansion tank.
    box(air, p(1.05, 0.683, 0.463), [0.591, 0.144, 0.156], 0.016)
    const sidePanel: Plan = [
      [0.749, 0.358 * s],
      [0.986, 0.359 * s],
      [1.104, 0.395 * s],
      [1.379, 0.393 * s],
      [1.563, 0.466 * s],
      [1.567, 0.545 * s],
      [0.749, 0.546 * s],
    ]
    cut(weave, sidePanel, 0.734, 0.763, 0.008)
    for (const [x, z] of [
      [0.79, 0.381],
      [1.033, 0.493],
      [1.32, 0.424],
      [1.466, 0.503],
    ])
      bolt(x, 0.763, s * z, 0.0055)
    for (let i = 0; i < 9; i++)
      box(seal, p(1.052 + 0.023 * i, 0.765, 0.467), [0.012, 0.004, 0.072]).rotation.y = -s * 0.292
    cyl(iron, p(0.88, 0.769, 0.436), 0.074, 0.016, 'Y', 28)
    cyl(dark, p(0.88, 0.784, 0.436), 0.068, 0.02, 'Y', 24)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3
      bolt(0.88 + 0.056 * Math.cos(a), 0.794, s * (0.436 + 0.056 * Math.sin(a)), 0.007)
    }
    cyl(tube, p(0.88, 0.795, 0.436), 0.032, 0.018, 'Y', 12)
    bolt(0.88, 0.804, 0.436 * s, 0.014, alloy)
    if (s < 0) {
      cyl(air, p(0.904, 0.805, 0.431), 0.082, 0.065, 'Y', 24, 0.059)
      for (const a of [0, 0.65, 1.3, 1.95, 2.6]) {
        const x = Math.cos(a),
          z = Math.sin(a)
        hose(
          tube,
          0.0025,
          p(0.904 + x * 0.084, 0.783, 0.431 + z * 0.084),
          p(0.904 + x * 0.058, 0.837, 0.431 + z * 0.058),
          p(0.904, 0.841, 0.431),
          p(0.904 - x * 0.058, 0.837, 0.431 - z * 0.058),
          p(0.904 - x * 0.084, 0.783, 0.431 - z * 0.084),
        )
      }
      cyl(dark, p(0.904, 0.845, 0.431), 0.047, 0.025, 'Y', 24)
      cyl(chrome, p(0.904, 0.858, 0.431), 0.042, 0.009, 'Y', 24)
      box(iron, p(0.904, 0.866, 0.431), [0.067, 0.012, 0.024], 0.005)
      sticker(caution, p(0.904, 0.873, 0.431), 0.022, 0.033)
      hose(
        rubber,
        0.009,
        p(0.904, 0.844, 0.418),
        p(0.89, 0.834, 0.344),
        p(0.828, 0.762, 0.343),
        p(0.76, 0.661, 0.321),
      )
      hose(
        hoseMat,
        0.01,
        p(0.961, 0.81, 0.432),
        p(1.046, 0.792, 0.457),
        p(1.112, 0.794, 0.518),
        p(1.175, 0.712, 0.557),
      )
    } else {
      const resin = finish('Coolant reservoir', 0xcaccc1, 0.072, 0.344)
      box(resin, p(0.774, 0.717, 0.385), [0.082, 0.12, 0.16], 0.009)
      box(dark, p(0.776, 0.782, 0.373), [0.059, 0.012, 0.071], 0.005)
      cyl(iron, p(0.775, 0.793, 0.373), 0.024, 0.01, 'Y', 12)
      hose(
        rubber,
        0.012,
        p(0.773, 0.717, 0.361),
        p(0.781, 0.765, 0.288),
        p(0.755, 0.855, 0.303),
        p(0.713, 0.871, 0.328),
      )
    }
    for (let j = 0; j < 2; j++) {
      const pts = [
        p(0.704, 0.668, 0.244 + j * 0.015),
        p(0.741, 0.742, 0.271 + j * 0.021),
        p(0.823, 0.718, 0.333 + j * 0.016),
        p(1.08, 0.691, 0.347 + j * 0.019),
        p(1.23, 0.714, 0.325 + j * 0.025),
        p(1.36, 0.693, 0.371 + j * 0.021),
        p(1.464, 0.528, 0.401),
      ]
      hose(j ? rubber : hoseMat, 0.01, ...pts)
      if (!j) {
        const path = new T.CatmullRomCurve3(pts.map((t) => V(...t)))
        for (let k = 1; k < 37; k++) {
          const point = path.getPointAt(k / 42),
            dir = path.getTangentAt(k / 42)
          rod(
            air,
            point.clone().addScaledVector(dir, -0.0023).toArray(),
            point.addScaledVector(dir, 0.0023).toArray(),
            0.0115,
            0.0115,
            8,
          )
        }
      }
    }
    for (const x of [0.841, 0.907, 1.065, 1.204]) {
      box(iron, p(x, 0.72, 0.349), [0.012, 0.018, 0.046], 0.003)
    }
    cyl(iron, p(1.322, 0.679, 0.318), 0.044, 0.137)
    cyl(dark, p(1.322, 0.751, 0.318), 0.045, 0.034, 'Y', 16)
    cyl(s > 0 ? amber : rubber, p(1.322, 0.773, 0.318), 0.037, 0.012, 'Y', 14)
    box(s > 0 ? amber : iron, p(1.322, 0.782, 0.318), [0.06, 0.011, 0.016], 0.005)
    if (s < 0) sticker(caution, p(1.322, 0.788, 0.318), 0.026, 0.014)
    box(iron, p(1.739, 0.646, 0.083), [0.131, 0.044, 0.108], 0.008)
    box(dark, p(1.739, 0.672, 0.083), [0.119, 0.008, 0.095], 0.003)
    for (let i = 0; i < 7; i++) box(air, p(1.699 + i * 0.013, 0.684, 0.083), [0.006, 0.019, 0.079])
    hose(
      hoseMat,
      0.013,
      p(1.765, 0.645, 0.129),
      p(1.77, 0.604, 0.175),
      p(1.793, 0.587, 0.351),
      p(1.736, 0.575, 0.425),
    )
  }

  function transmissionCover() {
    const plan: Plan = [
      [1.333, -0.102],
      [1.383, -0.151],
      [1.621, -0.14],
      [1.72, -0.229],
      [1.771, -0.229],
      [1.771, 0.229],
      [1.72, 0.229],
      [1.621, 0.14],
      [1.383, 0.151],
      [1.333, 0.102],
    ]
    cut(weave, plan, 0.742, 0.763, 0.005)
    box(iron, [1.433, 0.736, 0], [0.048, 0.024, 0.9], 0.006)
    box(dark, [1.747, 0.727, 0], [0.046, 0.033, 0.516], 0.007)
    for (const s of [-1, 1]) {
      bolt(1.429, 0.763, 0.114 * s, 0.006)
      bolt(1.737, 0.763, 0.2 * s, 0.006)
      bolt(1.434, 0.747, 0.333 * s, 0.005)
    }
    for (let i = -2; i <= 2; i++) {
      const x = 1.475 + 0.014 * Math.abs(i)
      const ridge = box(
        weave,
        [(x + 1.766) / 2, 0.765, 0.045 * i],
        [1.766 - x, 0.017, 0.017],
        0.006,
      )
      ridge.rotation.y = -i * 0.057
    }
  }

  function sideRails() {
    // Outboard braces keep the twin plenums and the firing-order plate exposed.
    for (const s of [-1, 1]) {
      const p = (x: number, y: number, z: number): XYZ => [x, y, z * s]
      const front = p(0.804, 0.821, 0.518)
      const rear = p(1.674, 0.748, 0.471)
      rod(tube, front, rear, 0.014)
      for (const [x, y, z] of [front, rear]) {
        box(iron, [x, y - 0.016, z], [0.068, 0.021, 0.063], 0.006)
        box(dark, [x, y - 0.052, z], [0.052, 0.066, 0.049], 0.003)
        cyl(tube, [x, y, z], 0.023, 0.019)
        bolt(x, y + 0.007, z, 0.009)
      }
      // Segmented heat shields wrap around the outer banks, below the fuel rails.
      patch(
        body,
        'Cam cover',
        weave,
        12,
        8,
        (u, v) => V(0.78 + 0.491 * u, 0.717 - 0.012 * Math.sin(PI * v), s * (0.274 + 0.043 * v)),
        s > 0,
      )
      for (let i = 0; i < 5; i++) {
        const x = 0.813 + i * 0.101
        box(air, p(x, 0.716, 0.291), [0.056, 0.027, 0.041], 0.006)
        box(crimps, p(x, 0.725, 0.302), [0.016, 0.008, 0.02], 0.002)
        hose(
          hoseMat,
          0.005,
          p(x, 0.718, 0.302),
          p(x + 0.006, 0.73, 0.321),
          p(x + 0.019, 0.702, 0.343),
        )
      }
      const rail = [
        p(0.771, 0.698, 0.28),
        p(0.796, 0.735, 0.275),
        p(1.257, 0.735, 0.275),
        p(1.296, 0.702, 0.272),
      ]
      hose(alloy, 0.006, ...rail)
      for (const x of [0.834, 1.013, 1.232]) {
        box(dark, p(x, 0.735, 0.275), [0.012, 0.019, 0.019], 0.005)
      }
    }
    box(dark, [1.781, 0.759, 0], [0.05, 0.041, 0.729], 0.005)
    sticker(service, [1.781, 0.78, -0.248], 0.127, 0.041)
    sticker(caution, [1.781, 0.78, 0.283], 0.082, 0.031)
    for (const z of [-0.323, -0.164, 0.164, 0.348]) bolt(1.781, 0.779, z, 0.006)
  }
  cradle()
  block()
  manifold()
  for (const s of [-1, 1]) {
    intakes(s)
    peripheral(s)
  }
  transmissionCover()
  sideRails()
}
