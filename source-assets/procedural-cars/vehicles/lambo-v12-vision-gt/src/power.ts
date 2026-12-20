import * as T from 'three'
import type { Style } from './car'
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
  const twill = finish('V12 carbon fibre', 0xffffff, 0.32, 0.23)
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
  const plate = finish('V12 identification', 0xffffff, 0.27, 0.322)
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
    c.fillText('V12', 0, 0, 480)
    c.restore()
    c.font = '800 42px Arial'
    c.fillText('VISION GT', 320, 264, 568)
    c.font = '700 43px Arial'
    c.fillText('6.5   /   HYBRID', 320, 343, 588)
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
    springs: finish('Pushrod springs', 0xffbf00, 0.144, 0.204),
    damper: finish('Anodised dampers', 0xc6c7ca, 0.55, 0.235),
    exhaust: finish('Headers', 0xa48b76, 0.717, 0.351),
  }
}

type Plan = [number, number][]
export function createPower(parent: T.Group, f: Finish) {
  const body = new T.Group()
  parent.add(body)
  body.name = 'V12 • hybrid drive'
  // The transverse dampers share the lid opening with the pulse inverter.
  body.scale.set(0.985, 1.055, 0.825)
  body.position.set(0.013, 0.003, 0)
  const copper = finish('Velocity stacks', 0xd19662, 0.64, 0.24)
  const wire = finish('48 V protective sleeve', 0xff5d00, 0.22, 0.346)
  const stripe = finish('Valve cover accents', 0xbf956b, 0.6, 0.26)
  const caps = finish('Seal caps', 0xe66b1d, 0.12, 0.37)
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
    springs,
    damper,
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
  function castings() {
    box(iron, [1.016, 0.364, 0], [0.66, 0.23, 0.311], 0.029)
    box(alloy, [1.026, 0.39, 0], [0.677, 0.033, 0.34], 0.011)
    box(alloy, [1.07, 0.495, 0], [0.637, 0.226, 0.375], 0.027)
    box(iron, [1.328, 0.664, 0], [0.119, 0.03, 0.426], 0.006)
    // Ribbed casting behind the two heads.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const z = (0.098 + 0.018 * i) * s
        box(alloy, [1.334, 0.682, z], [0.076, 0.009, 0.006], 0.002)
      }
      for (const z of [0.076, 0.196]) bolt(1.366, 0.678, z * s, 0.006)
      box(dark, [1.329, 0.685, 0.264 * s], [0.115, 0.035, 0.073], 0.009)
      cyl(iron, [1.333, 0.706, 0.265 * s], 0.032, 0.036, 'Y', 16)
      cyl(dark, [1.333, 0.728, 0.265 * s], 0.028, 0.015, 'Y', 10)
      torus(copper, [1.333, 0.736, 0.265 * s], 0.021, 0.002)
      bolt(1.333, 0.736, 0.265 * s, 0.007)
      hose(
        hoseMat,
        0.009,
        [1.335, 0.697, 0.286 * s],
        [1.376, 0.703, 0.326 * s],
        [1.389, 0.648, 0.409 * s],
        [1.413, 0.605, 0.526 * s],
      )
      hose(
        rubber,
        0.015,
        [1.299, 0.68, 0.274 * s],
        [1.25, 0.683, 0.281 * s],
        [1.211, 0.674, 0.221 * s],
        [1.173, 0.628, 0.225 * s],
      )
    }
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
          [x + 0.044, 0.612, s * 0.352],
        )
      }
      rod(iron, [0.752, 0.615, 0.351 * s], [1.33, 0.615, 0.351 * s], 0.013)
      for (const x of [0.816, 1.07, 1.185, 1.313])
        cyl(bright, [x, 0.615, 0.351 * s], 0.015, 0.011, 'X', 12)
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
    // Two angular cam covers flank the central carbon spine.
    const spine: Plan = [
      [0.655, -0.03],
      [0.668, -0.044],
      [1.184, -0.042],
      [1.291, -0.099],
      [1.338, -0.056],
      [1.34, 0.056],
      [1.291, 0.099],
      [1.184, 0.042],
      [0.668, 0.044],
      [0.655, 0.03],
    ]
    cut(twill, spine, 0.687, 0.803, 0.006)
    for (const x of [0.695, 0.822, 1.176]) bolt(x, 0.803, 0, 0.007, iron)
    for (const x of [0.752, 0.865, 0.978, 1.091]) {
      cut(
        stripe,
        [
          [x - 0.034, -0.035],
          [x, 0.0001],
          [x - 0.034, 0.035],
          [x - 0.027, 0.035],
          [x + 0.008, 0],
          [x - 0.027, -0.035],
        ],
        0.803,
        0.805,
        0,
      )
    }
    cut(
      dark,
      [
        [1.225, -0.037],
        [1.242, -0.052],
        [1.297, -0.052],
        [1.311, -0.035],
        [1.311, 0.035],
        [1.297, 0.052],
        [1.242, 0.052],
        [1.225, 0.037],
      ],
      0.802,
      0.809,
      0.002,
    )
    const rim: Plan = [
      [1.222, -0.037],
      [1.239, -0.058],
      [1.301, -0.058],
      [1.316, -0.038],
      [1.316, 0.038],
      [1.301, 0.058],
      [1.239, 0.058],
      [1.222, 0.037],
    ]
    cut(iron, rim, 0.807, 0.811, 0.001)
    sticker(plate, [1.268, 0.81175, 0], 0.107, 0.062)
    for (const s of [1, -1]) {
      const plenum: Plan = [
        [0.671, s * 0.065],
        [1.184, s * 0.06],
        [1.301, s * 0.123],
        [1.273, s * 0.168],
        [1.222, s * 0.204],
        [0.743, s * 0.205],
        [0.676, s * 0.166],
      ]
      cut(dark, plenum, 0.635, 0.724, 0.014)
      cut(grain, plenum, 0.694, 0.78, 0.018)
      const panel: Plan = [
        [0.682, s * 0.06],
        [1.163, s * 0.058],
        [1.257, s * 0.103],
        [1.227, s * 0.151],
        [0.752, s * 0.148],
        [0.684, s * 0.117],
      ]
      cut(grain, panel, 0.763, 0.794, 0.008)
      patch(body, script.name, script, 5, 1, (u, v) =>
        V(0.975 + s * (u - 0.5) * 0.263, 0.79485, s * (0.104 + (0.5 - v) * 0.061)),
      )
      for (let j = -1; j <= 1; j++) {
        box(bright, [0.793, 0.7954, s * (0.106 + j * 0.017)], [0.086 - j * 0.002, 0.0028, 0.0052])
        box(bright, [1.155, 0.7954, s * (0.106 + j * 0.017)], [0.077 + j * 0.006, 0.0028, 0.0052])
      }
      // One paired throttle assembly for the forward and aft halves of each bank.
      for (let j = 0; j < 2; j++) {
        const x = j ? 1.151 : 0.784
        cut(
          grain,
          [
            [x - 0.069, s * 0.116],
            [x + 0.069, s * 0.116],
            [x + 0.047, s * 0.226],
            [x - 0.047, s * 0.226],
          ],
          0.67,
          0.756,
          0.008,
        )
        cyl(bright, [x, 0.717, s * 0.264], 0.051, 0.075, 'Z', 26)
        cyl(alloy, [x, 0.717, s * 0.236], 0.057, 0.013, 'Z', 24)
        for (const dx of [-1, 1]) {
          cyl(iron, [x + 0.044 * dx, 0.744, s * 0.272], 0.01, 0.057, 'Z', 12)
          bolt(x + 0.046 * dx, 0.756, s * 0.278, 0.005)
        }
        box(dark, [x + (j ? 0.052 : -0.052), 0.686, s * 0.266], [0.049, 0.065, 0.052], 0.006)
        cyl(alloy, [x, 0.717, s * 0.303], 0.047, 0.014, 'Z')
        cyl(rubber, [x, 0.717, s * 0.334], 0.0455, 0.057, 'Z')
        for (let k = 0; k < 3; k++)
          torus(k ? air : chrome, [x, 0.717, s * (0.309 + k * 0.021)], 0.045, 0.0024, 'Z')
        houseBend(x, j, s)
      }
      box(twill, [0.954, 0.604, s * 0.421], [0.162, 0.183, 0.166], 0.015)
      box(air, [0.955, 0.654, s * 0.436], [0.174, 0.068, 0.176], 0.014)
      cyl(rubber, [0.955, 0.713, s * 0.432], 0.062, 0.251, 'X', 24)
      cyl(air, [0.955, 0.673, s * 0.432], 0.075, 0.094, 'Y', 24)
      for (const x of [0.878, 0.885, 1.026, 1.032])
        torus(
          x === 0.878 || x === 1.032 ? chrome : rubber,
          [x, 0.713, s * 0.432],
          0.062,
          0.003,
          'X',
        )
      for (const x of [0.879, 1.032]) {
        box(iron, [x, 0.767, s * 0.464], [0.008, 0.011, 0.02], 0.002)
        bolt(x, 0.774, s * 0.464, 0.004)
      }
      const loom = (pts: XYZ[]) => hose(hoseMat, 0.009, ...pts)
      loom([
        [0.85, 0.704, 0.276 * s],
        [0.88, 0.661, 0.315 * s],
        [0.94, 0.666, 0.328 * s],
        [0.998, 0.733, 0.313 * s],
        [1.067, 0.739, 0.269 * s],
        [1.071, 0.693, 0.247 * s],
      ])
      loom([
        [0.85, 0.703, 0.264 * s],
        [0.869, 0.679, 0.294 * s],
        [0.94, 0.679, 0.319 * s],
        [0.993, 0.723, 0.302 * s],
        [1.064, 0.722, 0.262 * s],
      ])
      box(air, [0.94, 0.676, s * 0.247], [0.231, 0.048, 0.098], 0.009)
      for (let j = 0; j < 4; j++) {
        const x = 0.892 + j * 0.032
        cyl(rubber, [x, 0.697, s * 0.25], 0.021, 0.074, 'Z', 12)
        cyl(iron, [x, 0.699, s * 0.291], 0.016, 0.016, 'Z', 12)
        box(alloy, [x, 0.719, s * 0.27], [0.013, 0.008, 0.027])
      }
      for (const x of [0.848, 1.08]) {
        box(dark, [x, 0.69, s * 0.267], [0.032, 0.036, 0.054], 0.006)
        cyl(iron, [x, 0.711, s * 0.276], 0.013, 0.031)
        bolt(x, 0.726, s * 0.272, 0.004)
      }
    }
  }
  function houseBend(x: number, j: number, s: number) {
    const d = j ? -1 : 1
    const point = (u: number) => {
      const a = u * PI * 0.5
      return V(
        x + d * 0.077 * (1 - Math.cos(a)),
        0.717 - 0.004 * u,
        s * (0.355 + 0.077 * Math.sin(a)),
      )
    }
    patch(body, 'Induction elbow', rubber, 16, 16, (u, v) => {
      const p = point(u),
        a = u * PI * 0.5,
        b = v * PI * 2
      const r = mix(0.045, 0.061, u) + 0.001 * Math.sin(5 * u * PI) ** 10
      return p.add(
        V(-r * d * Math.cos(a) * Math.cos(b), r * Math.sin(b), s * r * Math.sin(a) * Math.cos(b)),
      )
    })
    cyl(rubber, [x + d * 0.095, 0.713, s * 0.432], 0.061, 0.043, 'X', 22)
  }

  function suspension(s: number) {
    // The two pushrod spring/damper assemblies incline down towards the uprights.
    const start = V(1.454, 0.742, 0.068 * s),
      end = V(1.522, 0.683, 0.529 * s)
    const axis = end.clone().sub(start).normalize()
    const across = axis
      .clone()
      .cross(V(0, 1, 0))
      .normalize()
    const up = across.clone().cross(axis).normalize()
    const pt = (t: number) => start.clone().lerp(end, t)
    const segment = (m: Metal, a: number, b: number, r: number) =>
      rod(m, pt(a).toArray(), pt(b).toArray(), r, r, 24)
    segment(iron, 0, 1, 0.023)
    segment(bright, 0.028, 0.329, 0.039)
    segment(damper, 0.058, 0.178, 0.041)
    segment(alloy, 0.2, 0.268, 0.042)
    segment(bright, 0.32, 0.424, 0.044)
    segment(rubber, 0.379, 0.878, 0.032)
    for (const t of [0.056, 0.175, 0.352, 0.376, 0.383, 0.901, 0.925])
      segment(t === 0.352 ? iron : alloy, t - 0.009, t + 0.009, t < 0.25 ? 0.042 : 0.058)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      const p = pt(0.355)
        .addScaledVector(up, 0.054 * Math.cos(a))
        .addScaledVector(across, 0.054 * Math.sin(a))
      const tip = p.clone().addScaledVector(p.clone().sub(pt(0.355)), 0.092)
      rod(seal, p.toArray(), tip.toArray(), 0.0028, 0.0028, 6)
    }
    const control = pt(0.238)
    cyl(iron, [control.x, control.y + 0.041, control.z], 0.016, 0.016, 'Y', 8)
    cyl(damper, [control.x, control.y + 0.054, control.z], 0.013, 0.012, 'Y', 12)
    bolt(control.x, control.y + 0.06, control.z, 0.006)
    const points: T.Vector3[] = []
    for (let j = 0; j <= 117; j++) {
      const angle = (j * PI) / 9
      points.push(
        pt(0.391 + (0.496 * j) / 117)
          .addScaledVector(up, 0.053 * Math.sin(angle))
          .addScaledVector(across, 0.053 * Math.cos(angle)),
      )
    }
    trace(body, springs.name, springs, 0.0098, points, 9, false, 142)
    const z = 0.523 * s
    // The bellcrank pivot is held between two flanges of the frame.
    box(iron, [1.508, 0.589, z], [0.09, 0.11, 0.064], 0.008)
    rod(tube, [1.51, 0.605, z], [1.43, 0.28, z], 0.018)
    rod(bright, [1.515, 0.556, z], [1.623, 0.453, z], 0.015)
    for (const x of [1.393, 1.655]) {
      box(iron, [x, 0.599, 0.51 * s], [0.063, 0.075, 0.087], 0.009)
      bolt(x, 0.637, 0.518 * s, 0.008)
      rod(tube, [x, 0.598, 0.508 * s], [x, 0.307, 0.535 * s], 0.021)
    }
    rod(tube, [1.391, 0.601, z], [1.656, 0.601, z], 0.023)

    cyl(iron, [1.516, 0.664, z], 0.043, 0.07, 'Y', 12)
    cyl(tube, [1.516, 0.7, z], 0.036, 0.012, 'Y', 12)
    bolt(1.516, 0.706, z, 0.012)
    rod(bright, [1.516, 0.646, z], [1.671, 0.334, 0.555 * s], 0.014)
    rod(iron, [1.49, 0.646, z], [1.244, 0.33, 0.531 * s], 0.022)
    rod(tube, [1.418, 0.345, z], [1.659, 0.6, 0.516 * s], 0.026)
    box(tube, [1.461, 0.692, 0.051 * s], [0.115, 0.174, 0.05], 0.015)
    cyl(alloy, [1.452, 0.747, 0.057 * s], 0.047, 0.063, 'Z', 18)
    bolt(1.462, 0.786, 0.06 * s)
  }

  function cradle() {
    box(seal, [1.161, 0.211, 0], [1.104, 0.023, 1.114])
    box(iron, [0.639, 0.468, 0], [0.044, 0.512, 0.747], 0.008)
    box(tube, [1.572, 0.378, 0], [0.241, 0.258, 0.531], 0.018)
    for (const s of [-1, 1]) {
      const z = 0.535 * s
      rod(iron, [0.65, 0.258, z], [1.697, 0.28, z], 0.03)
      rod(tube, [0.65, 0.258, z], [1.414, 0.606, z], 0.021)
      rod(tube, [0.628, 0.71, z], [1.675, 0.291, z], 0.02)
      rod(tube, [0.634, 0.717, z], [0.667, 0.247, z], 0.022)
      for (const x of [0.674, 1.217, 1.668]) {
        box(iron, [x, 0.37, 0.47 * s], [0.064, 0.17, 0.145], 0.01)
        bolt(x, 0.455, 0.493 * s)
      }
      // Split cooling stacks just inside the rear wheel fairings.
      box(air, [1.305, 0.528, 0.473 * s], [0.129, 0.265, 0.133], 0.018)
      for (let i = 0; i < 12; i++)
        box(iron, [1.249 + i * 0.0102, 0.661, s * 0.474], [0.004, 0.009, 0.115])
      for (const x of [1.24, 1.373]) {
        box(dark, [x, 0.54, 0.47 * s], [0.015, 0.268, 0.143], 0.005)
        bolt(x, 0.674, 0.506 * s)
      }
      hose(
        rubber,
        0.019,
        [1.294, 0.58, 0.422 * s],
        [1.346, 0.64, 0.391 * s],
        [1.338, 0.657, 0.3 * s],
        [1.258, 0.639, 0.238 * s],
      )
    }
  }

  function induction(s: number) {
    // The six individual throats in each cylinder head follow the cam spacing.
    for (let i = 0; i < 6; i++) {
      const x = 0.747 + i * 0.101
      const z = s * 0.185
      const bank = x + s * 0.004
      cut(
        iron,
        [
          [bank - 0.034, z - 0.02],
          [bank + 0.034, z - 0.02],
          [bank + 0.034, z + 0.02],
          [bank - 0.034, z + 0.02],
        ],
        0.723,
        0.783,
        0.002,
      )
      const cap = box(stripe, [bank, 0.785, z], [0.068, 0.013, 0.039], 0.005)
      cap.rotation.y = -s * 0.146
      box(iron, [bank, 0.792, z], [0.03, 0.003, 0.027], 0.001).rotation.y = -s * 0.146
      bolt(bank, 0.794, z, 0.0049, bright)
      const leg: XYZ[] = [
        [x, 0.54, 0.177 * s],
        [x, 0.597, 0.218 * s],
        [x, 0.653, 0.215 * s],
        [x, 0.669, 0.187 * s],
      ]
      hose(copper, 0.025, ...leg)
    }
    // Fine polished rails along the outer edge of the forged covers.
    const inset: Plan = [
      [0.693, 0.151 * s],
      [0.727, 0.165 * s],
      [1.184, 0.165 * s],
      [1.263, 0.129 * s],
      [1.266, 0.136 * s],
      [1.186, 0.172 * s],
      [0.723, 0.172 * s],
      [0.691, 0.158 * s],
    ]
    cut(stripe, inset, 0.765, 0.793, 0.0014)
    const shield: Plan = [
      [0.666, 0.043 * s],
      [1.168, 0.045 * s],
      [1.22, 0.071 * s],
      [1.219, 0.078 * s],
      [1.164, 0.055 * s],
      [0.678, 0.053 * s],
    ]
    cut(stripe, shield, 0.75, 0.801, 0.001)
    for (const x of [0.687, 0.808, 0.94, 1.066, 1.187]) bolt(x, 0.78, 0.195 * s, 0.0045)
    for (const x of [0.784, 1.151]) {
      cyl(stripe, [x, 0.717, 0.287 * s], 0.053, 0.01, 'Z', 20)
      cyl(iron, [x, 0.717, 0.296 * s], 0.05, 0.008, 'Z', 20)
      box(dark, [x, 0.771, 0.29 * s], [0.052, 0.009, 0.022], 0.001)
      bolt(x - 0.013, 0.775, 0.29 * s, 0.003)
      bolt(x + 0.013, 0.775, 0.29 * s, 0.003)
    }
    // Braided leads join the two throttle bodies to a pressure sensor.
    for (let j = 0; j < 2; j++) {
      const dz = j * 0.012
      hose(
        hoseMat,
        0.004,
        [0.792, 0.733, (0.289 + dz) * s],
        [0.846, 0.772, (0.32 + dz) * s],
        [0.904, 0.766, (0.333 + dz) * s],
        [1.006, 0.751, (0.342 + dz) * s],
        [1.138, 0.732, (0.311 + dz) * s],
      )
    }
    cyl(iron, [0.947, 0.77, 0.34 * s], 0.03, 0.024, 'Y', 16)
    cyl(rubber, [0.947, 0.784, 0.34 * s], 0.031, 0.018, 'Y', 12)
    torus(stripe, [0.947, 0.795, 0.34 * s], 0.021, 0.002)
    for (let j = -1; j <= 1; j++) {
      box(
        bright,
        [0.947, 0.794, (0.34 + 0.009 * j) * s],
        [0.024 - 0.006 * Math.abs(j), 0.002, 0.003],
      )
    }
    // Carbon inlet duct and polished retaining bands.
    const base: Plan = [
      [0.621, 0.221 * s],
      [0.711, 0.22 * s],
      [0.742, 0.345 * s],
      [0.705, 0.499 * s],
      [0.621, 0.515 * s],
    ]
    cut(twill, base, 0.446, 0.712, 0.006)
    cut(tube, base, 0.706, 0.73, 0.003)
    for (let i = 0; i < 7; i++)
      box(iron, [0.671, 0.731, (0.267 + 0.032 * i) * s], [0.072, 0.013, 0.009]).rotation.y =
        0.117 * s
    for (const dz of [0.248, 0.465]) bolt(0.642, 0.731, dz * s)
    for (const x of [0.889, 1.022]) {
      box(stripe, [x, 0.779, 0.435 * s], [0.006, 0.009, 0.076], 0.002)
      box(stripe, [x, 0.756, 0.47 * s], [0.006, 0.046, 0.007], 0.002)
    }
    // Short gussets leave the central script and identification plate visible.
    rod(iron, [0.636, 0.712, 0.532 * s], [0.638, 0.756, 0.539 * s], 0.014)
    rod(iron, [0.693, 0.788, 0.274 * s], [0.687, 0.7, 0.284 * s], 0.012)
    rod(twill, [0.638, 0.756, 0.539 * s], [0.693, 0.788, 0.274 * s], 0.015)
    rod(iron, [0.693, 0.788, 0.274 * s], [0.754, 0.724, 0.239 * s], 0.014)
    for (const p of [
      [0.638, 0.756, 0.539],
      [0.693, 0.788, 0.274],
    ]) {
      cyl(dark, [p[0], p[1], p[2] * s], 0.024, 0.04, 'Y', 10)
      bolt(p[0], p[1] + 0.02, p[2] * s, 0.007)
    }
  }

  function hybrid() {
    // Slim axial electric unit in the transmission housing, below the dampers.
    cyl(alloy, [1.478, 0.434, 0], 0.163, 0.114, 'X', 28)
    for (const x of [1.425, 1.448, 1.474, 1.502, 1.531])
      cyl(copper, [x, 0.434, 0], 0.168, 0.01, 'X', 30)
    const controller: Plan = [
      [1.559, -0.267],
      [1.605, -0.314],
      [1.719, -0.282],
      [1.725, 0.282],
      [1.605, 0.314],
      [1.559, 0.267],
    ]
    cut(dark, controller, 0.502, 0.694, 0.008)
    cut(iron, controller, 0.69, 0.704, 0.002)
    cut(twill, controller, 0.703, 0.718, 0.006)
    const code = tag('V12 power electronics', '#12171e', '#f4f3ef', 'V12', 'H Y B R I D')
    box(tube, [1.645, 0.719, 0], [0.131, 0.023, 0.243], 0.008)
    sticker(code, [1.645, 0.731, 0], 0.228, 0.109)
    const tri = [0x0b9250, 0xf3eee8, 0xd7281f]
    for (let i = 0; i < 3; i++)
      box(
        finish('Tricolore', tri[i], 0.22, 0.4),
        [1.712, 0.721, 0.075 * (1 - i)],
        [0.008, 0.002, 0.075],
      )
    for (const s of [-1, 1]) {
      const z = 0.416 * s
      // Twin high-current orange leads bend into the low-mounted motor.
      for (let k = 0; k < 2; k++) {
        const x = 1.61 + 0.068 * k
        const y = 0.647 - 0.026 * k
        hose(
          wire,
          0.012,
          [x, y, 0.26 * s],
          [x, y, 0.322 * s],
          [x - 0.015, y - 0.004, z],
          [x - 0.083, 0.52, z + 0.033 * s],
          [1.566 - 0.048 * k, 0.484, 0.366 * s],
          [1.515 - 0.052 * k, 0.511, 0.205 * s],
          [1.48, 0.529, 0.126 * s],
        )
        cyl(rubber, [x, y, 0.303 * s], 0.023, 0.048, 'Z', 12)
        cyl(caps, [x, y, 0.332 * s], 0.018, 0.024, 'Z', 12)
        for (let j = 0; j < 3; j++)
          cyl(iron, [x, y, (0.346 + 0.009 * j) * s], 0.014, 0.003, 'Z', 12)
      }
      for (let i = 0; i < 9; i++) {
        const zz = (0.142 + 0.015 * i) * s
        box(iron, [1.646, 0.72, zz], [0.113, 0.009, 0.006], 0.001)
      }
      for (const xx of [1.58, 1.699]) bolt(xx, 0.72, 0.249 * s, 0.006)
      // Pull rod and extension from the bellcrank above each half shaft.
      rod(tube, [1.357, 0.416, 0.245 * s], [1.389, 0.602, 0.532 * s], 0.017)
      rod(bright, [1.382, 0.671, 0.429 * s], [1.449, 0.729, 0.078 * s], 0.011)
      bolt(1.382, 0.675, 0.427 * s, 0.011)
      // Pair of braided bus lines with contrasting collars.
      hose(
        hoseMat,
        0.011,
        [1.652, 0.639, 0.289 * s],
        [1.688, 0.55, 0.459 * s],
        [1.52, 0.52, 0.529 * s],
        [1.394, 0.606, 0.526 * s],
      )
      box(tube, [1.684, 0.523, 0.456 * s], [0.055, 0.17, 0.088], 0.007)
      cyl(iron, [1.684, 0.606, 0.456 * s], 0.038, 0.041, 'Y', 18)
      cyl(rubber, [1.684, 0.634, 0.456 * s], 0.034, 0.02, 'Y', 12)
      torus(copper, [1.684, 0.644, 0.456 * s], 0.022, 0.0024)
      box(stripe, [1.684, 0.645, 0.456 * s], [0.024, 0.003, 0.004])
    }
    box(iron, [1.462, 0.644, 0], [0.14, 0.187, 0.117], 0.016)
    box(tube, [1.46, 0.77, 0], [0.071, 0.052, 0.122], 0.006)
    bolt(1.461, 0.796, 0, 0.011)
  }

  function setStyle(style: Style) {
    const track = style === 'corsa',
      fire = style === 'arancio'
    stripe.color.setHex(track ? 0xbcff0b : fire ? 0xff6406 : 0xdbae7f)
    springs.color.setHex(track ? 0xbaff00 : fire ? 0xff4f06 : 0xf5b410)
    grain.color.setHex(track ? 0xd1d3d6 : fire ? 0xaca9a4 : 0xffffff)
    damper.color.setHex(track ? 0xe3e3e1 : fire ? 0xed8849 : 0xe9c195)
    script.color.setHex(track ? 0xedf9cb : fire ? 0xffe3c7 : 0xfcf4e8)
  }
  cradle()
  castings()
  intake()
  for (const s of [-1, 1]) {
    induction(s)
    suspension(s)
  }
  hybrid()
  setStyle('plain')
  return { setStyle }
}
