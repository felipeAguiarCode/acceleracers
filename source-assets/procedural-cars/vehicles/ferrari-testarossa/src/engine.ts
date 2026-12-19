import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, trace, tex, V, PI, type Finish, type XYZ } from './geometry'

type Surface = T.Material
type Bank = -1 | 1

/** Longitudinal F113. The two banks share a crankcase, air filter and throttle linkage. */
export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  function finish(name: string, color: number, metalness: number, roughness: number) {
    const material = mat(color, metalness, roughness)
    material.name = name
    return material
  }
  const cast = finish('F113 • cast aluminium', 0xbbbbb7, 0.52, 0.405)
  const alloy = finish('Raised intake ribs', 0xe6e4dc, 0.67, 0.305)
  const iron = finish('Transaxle', 0x565658, 0.64, 0.445)
  const graphite = finish('Engine rails', 0x202127, 0.35, 0.388)
  const red = finish('Testa rossa • red cam covers', 0xbe1006, 0.17, 0.53)
  const cord = finish('Ignition leads', 0xd32918, 0.04, 0.43)
  const rubber = finish('Intake bellows', 0x1d1e22, 0.058, 0.58)
  const brass = finish('Brass unions', 0xc89953, 0.716, 0.271)
  const jets = finish('Fuel distributors', 0x8d867c, 0.63, 0.428)
  const bare = finish('Injector lines', 0xb3ab96, 0.721, 0.331)
  const filter = finish('Air filter box', 0x242629, 0.231, 0.412)
  const marked = finish('Yellow service marks', 0xf9b712, 0.31, 0.346)
  const banks: Bank[] = [-1, 1]
  const block = (m: Surface, p: XYZ, d: XYZ, r = 0, steps = 1) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, steps, r) : new T.BoxGeometry(...d), m, ...p)
  function pin(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    segments = 14,
    end = r,
  ) {
    const mesh = add(body, m.name, new T.CylinderGeometry(end, r, h, segments), m, ...p)
    if (axis === 'X') mesh.rotation.z = -PI / 2
    if (axis === 'Z') mesh.rotation.x = PI / 2
    return mesh
  }
  function rod(m: Surface, r: number, a: XYZ, b: XYZ, segments = 10) {
    const u = V(...a),
      v = V(...b),
      center = u.clone().lerp(v, 0.5)
    const part = pin(m, center.toArray(), r, u.distanceTo(v), 'Y', segments)
    part.quaternion.setFromUnitVectors(V(0, 1, 0), v.sub(u).normalize())
    return part
  }
  function line(m: Surface, r: number, ...points: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r > 0.021 ? 16 : r > 0.009 ? 10 : 6,
      false,
      points.length * 3,
    )
  }
  function bolt(x: number, y: number, z: number, r = 0.0058, m: Surface = chrome) {
    pin(iron, [x, y + 0.001, z], r * 1.36, 0.002, 'Y', 10)
    pin(m, [x, y + 0.0045, z], r, 0.0056, 'Y', 6)
  }
  function decal(name: string, draw: (c: CanvasRenderingContext2D) => void, w = 512, h = 128) {
    const m = finish(name, 0xffffff, 0.083, 0.45)
    m.map = tex(w, h, draw)
    m.alphaTest = 0.44
    return m
  }
  function print(m: Surface, p: XYZ, w: number, h: number, angle: number) {
    const panel = new T.PlaneGeometry(w, h).rotateX(-PI / 2).rotateY(angle)
    return add(body, m.name, panel, m, ...p)
  }

  const script = decal(
    'Ferrari testarossa',
    (c) => {
      c.fillStyle = '#181819'
      c.font = 'bold 117px "Times New Roman", serif'
      c.textAlign = 'center'
      c.fillText('Ferrari', 202, 111, 364)
      c.fillRect(56, 31, 318, 9)
      // Slanted monoline script on the exposed plane of each intake.
      c.save()
      c.translate(406, 109)
      c.transform(1.035, 0, -0.43, 1, 0, 0)
      c.strokeStyle = '#181819'
      c.lineCap = 'square'
      c.lineJoin = 'round'
      c.lineWidth = 11
      const forms: Record<string, string> = {
        t: 'M14 -75 V -14 Q14 0 27 0 H42 M3 -48 H41',
        e: 'M11 -24 H57 Q58 -48 32 -48 Q7 -48 7 -22 Q7 0 29 0 H56',
        s: 'M51 -48 H21 Q7 -48 7 -36 Q7 -25 21 -25 H39 Q53 -25 53 -12 Q53 0 39 0 H6',
        a: 'M11 -48 H40 Q55 -48 55 -30 V 0 H20 Q7 0 7 -12 Q7 -25 20 -25 H54',
        r: 'M9 0 V -47 M9 -29 Q13 -48 39 -48',
        o: 'M7 -23 Q7 -48 33 -48 Q59 -48 59 -23 Q59 0 33 0 Q7 0 7 -23 Z',
      }
      for (const ch of 'testarossa') {
        c.stroke(new Path2D(forms[ch]))
        c.translate(ch === 't' || ch === 'r' ? 48 : 63, 0)
      }
      c.restore()
    },
    1024,
    142,
  )
  const identification = decal('F113 A', (c) => {
    c.fillStyle = '#141416'
    c.fillRect(0, 0, 512, 128)
    c.strokeStyle = '#d5cdb8'
    c.lineWidth = 4
    c.strokeRect(6, 6, 500, 116)
    c.fillStyle = '#ddd8c9'
    c.font = 'bold 61px Georgia,serif'
    c.fillText('Ferrari', 17, 69)
    c.font = 'bold 45px monospace'
    c.fillText('F113 A', 304, 68)
    c.font = 'bold 33px sans-serif'
    c.fillText('MARANELLO     •     ITALIA', 18, 106, 468)
  })
  const service = decal(
    'Lubrication chart',
    (c) => {
      c.fillStyle = '#e6ddd0'
      c.fillRect(0, 0, 512, 224)
      c.fillStyle = '#e4b037'
      c.fillRect(0, 0, 512, 54)
      c.fillStyle = '#191817'
      c.font = 'bold 42px Arial'
      c.fillText('agip', 14, 38)
      c.font = 'bold 23px Arial'
      c.fillText('LUBRIFICANTI', 309, 36)
      for (const [i, row] of ['MOTORE', 'CAMBIO', 'FRENI', 'CIRCUITO'].entries()) {
        const y = 67 + i * 40
        c.font = 'bold 17px Arial'
        c.fillText(row, 14, y + 18)
        c.fillRect(14, y + 27, 480, 2)
        for (let n = 0; n < 20; n++) c.fillRect(167 + n * 16, y + 7, (n % 5) + 8, 9)
      }
    },
    512,
    224,
  )

  function bay() {
    block(seal, [1.275, 0.201, 0], [1.33, 0.022, 1.172])
    for (const x of [0.623, 1.927]) block(dark, [x, 0.499, 0], [0.026, 0.6, 1.172])
    for (const s of banks) {
      block(seal, [1.275, 0.504, 0.577 * s], [1.325, 0.59, 0.018])
      block(graphite, [1.275, 0.769, 0.555 * s], [1.308, 0.052, 0.052], 0.007)
      block(paint, [1.275, 0.796, 0.573 * s], [1.309, 0.019, 0.024], 0.004)
      rod(seal, 0.007, [0.626, 0.807, 0.56 * s], [1.927, 0.807, 0.56 * s])
      for (const x of [0.693, 0.877, 1.226, 1.473, 1.728, 1.871]) bolt(x, 0.795, s * 0.543, 0.005)
      rod(graphite, 0.022, [0.641, 0.687, s * 0.502], [1.909, 0.687, s * 0.502])
      rod(graphite, 0.021, [0.648, 0.437, s * 0.513], [1.196, 0.695, s * 0.505])
      rod(graphite, 0.021, [1.802, 0.381, s * 0.508], [1.369, 0.684, s * 0.507])
      rod(graphite, 0.02, [0.64, 0.695, s * 0.374], [0.836, 0.698, s * 0.506])
      for (const x of [1.137, 1.398]) {
        pin(graphite, [x, 0.555, s * 0.507], 0.046, 0.289, 'Y', 18, 0.037)
        block(graphite, [x, 0.486, s * 0.532], [0.081, 0.186, 0.08], 0.009)
        pin(iron, [x, 0.694, s * 0.507], 0.042, 0.026)
        pin(brass, [x, 0.71, s * 0.507], 0.031, 0.009)
        bolt(x, 0.714, s * 0.507, 0.011)
        for (const d of banks) bolt(x + d * 0.036, 0.707, s * 0.507, 0.0045)
      }
      line(
        rubber,
        0.009,
        [0.649, 0.658, 0.51 * s],
        [0.911, 0.732, 0.522 * s],
        [1.187, 0.737, 0.522 * s],
        [1.608, 0.72, 0.521 * s],
        [1.881, 0.585, 0.514 * s],
      )
    }
    for (const x of [0.64, 1.91]) {
      block(graphite, [x, 0.78, 0], [0.038, 0.034, 1.138], 0.004)
      rod(seal, 0.006, [x, 0.798, -0.56], [x, 0.798, 0.56])
    }
    block(paint, [1.925, 0.796, 0], [0.028, 0.021, 1.155], 0.005)
    block(dark, [1.887, 0.771, 0], [0.061, 0.032, 0.148], 0.006)
    block(iron, [1.888, 0.787, 0], [0.048, 0.006, 0.112], 0.003)
    block(seal, [1.888, 0.791, 0], [0.028, 0.004, 0.038], 0.002)
    for (const s of banks) bolt(1.888, 0.789, s * 0.041)
    block(graphite, [1.89, 0.783, 0.349], [0.048, 0.018, 0.173], 0.004)
    print(identification, [1.89, 0.793, 0.349], 0.153, 0.038, PI / 2)
    for (const s of banks) bolt(1.89, 0.791, 0.349 + s * 0.08, 0.0036)
    rod(graphite, 0.017, [0.694, 0.698, -0.5], [0.694, 0.698, 0.5])
    for (const s of banks) {
      block(iron, [0.689, 0.688, 0.48 * s], [0.05, 0.043, 0.075], 0.008)
      bolt(0.681, 0.711, 0.502 * s, 0.006)
    }
    rod(iron, 0.012, [0.713, 0.677, -0.475], [0.713, 0.677, 0.475])
    for (const z of [-0.233, -0.059, 0.059, 0.233]) pin(chrome, [0.694, 0.698, z], 0.018, 0.018, 'Z')
  }

  function crankcase() {
    block(iron, [1.196, 0.347, 0], [0.856, 0.213, 0.354], 0.047)
    block(jets, [1.069, 0.467, 0], [0.621, 0.212, 0.434], 0.044)
    pin(iron, [1.458, 0.429, 0], 0.164, 0.352, 'X', 27, 0.116)
    for (const x of [1.375, 1.401, 1.458, 1.478, 1.615])
      pin(jets, [x, 0.429, 0], 0.176 - (x - 1.375) * 0.215, 0.013, 'X', 24)
    block(iron, [1.71, 0.431, 0], [0.262, 0.189, 0.252], 0.045)
    for (let i = 0; i < 5; i++) block(jets, [1.631 + i * 0.038, 0.437, 0], [0.007, 0.19, 0.258], 0.003)
    rod(cast, 0.015, [0.786, 0.575, 0], [1.391, 0.575, 0])
    rod(brass, 0.0075, [0.785, 0.624, 0.012], [1.41, 0.624, 0.012])
    for (const x of [0.79, 1.408]) {
      pin(jets, [x, 0.624, 0.012], 0.012, 0.024, 'X', 6)
    }
    line(
      graphite,
      0.009,
      [0.79, 0.623, 0.012],
      [0.745, 0.618, 0.012],
      [0.734, 0.56, 0.035],
      [0.766, 0.514, 0.038],
    )
    line(
      graphite,
      0.009,
      [1.41, 0.624, 0.012],
      [1.448, 0.621, 0.012],
      [1.465, 0.583, 0.017],
      [1.46, 0.526, 0.017],
    )
    for (const x of [0.857, 1.093, 1.299]) {
      block(iron, [x, 0.598, 0], [0.027, 0.075, 0.069], 0.007)
      bolt(x, 0.635, 0)
    }
    block(cast, [1.086, 0.686, 0], [0.052, 0.036, 0.135], 0.01)
    block(iron, [1.086, 0.706, 0], [0.038, 0.01, 0.076], 0.003)
    for (const s of banks) bolt(1.086, 0.711, s * 0.022)
  }

  function cylinderHead(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const start = 0.848 + 0.009 * s
    const center = start + 0.228
    block(iron, at(center, 0.456, 0.293), [0.554, 0.2, 0.207], 0.013)
    block(cast, at(center, 0.47, 0.344), [0.568, 0.198, 0.132], 0.012)
    block(seal, at(center, 0.558, 0.365), [0.575, 0.014, 0.139], 0.004)
    block(red, at(center, 0.562, 0.365), [0.565, 0.028, 0.136], 0.01)
    for (const z of [0.327, 0.403]) {
      block(red, at(center, 0.579, z), [0.561, 0.055, 0.061], 0.022, 2)
      for (const i of [-1, 0, 1]) {
        block(red, at(center, 0.606, z + i * 0.009), [0.51, 0.006, 0.003])
      }
      pin(red, at(center - 0.29, 0.512, z), 0.065, 0.044, 'X', 17)
      pin(iron, at(center - 0.317, 0.512, z), 0.044, 0.023, 'X', 17)
      pin(jets, at(center - 0.332, 0.512, z), 0.027, 0.013, 'X', 15)
      for (let i = 0; i < 7; i++)
        bolt(center - 0.272 + i * 0.091, 0.588, s * (z + (z > 0.365 ? 0.031 : -0.031)), 0.0043, jets)
    }
    // Six intake runners feed each bank through individual short rubber boots.
    for (let i = 0; i < 6; i++) {
      const x = start + i * 0.0912
      pin(jets, at(x, 0.568, 0.245), 0.042, 0.023)
      pin(cast, at(x, 0.586, 0.245), 0.0365, 0.023)
      pin(rubber, at(x, 0.608, 0.245), 0.0375, 0.036)
      for (const y of [0.6, 0.619]) {
        pin(chrome, at(x, y, 0.245), 0.0386, 0.0055, 'Y', 19)
        block(jets, at(x + 0.014, y, 0.28), [0.014, 0.008, 0.007], 0.002)
      }
      line(
        cast,
        0.033,
        at(x, 0.622, 0.245),
        at(x, 0.651, 0.244),
        at(x, 0.694, 0.222),
        at(x, 0.713, 0.195),
        at(x, 0.717, 0.151),
      )
      pin(bare, at(x, 0.658, 0.283), 0.0058, 0.026, 'Y', 6)
      pin(brass, at(x, 0.642, 0.283), 0.009, 0.022, 'Y', 6)
      pin(iron, at(x, 0.631, 0.283), 0.012, 0.01, 'Y', 8)
      pin(rubber, at(x, 0.595, 0.365), 0.015, 0.045)
      pin(seal, at(x, 0.614, 0.365), 0.01, 0.024)
      const track = 0.418 + (5 - i) * 0.008
      line(
        cord,
        0.0043,
        at(x, 0.619, 0.365),
        at(x, 0.636, 0.37),
        at(x + 0.01, 0.636, 0.397),
        at(x + 0.049, 0.622, track),
        at(x + 0.081, 0.621, track),
        at(1.438 + 0.006 * i, 0.621, track),
        at(1.481 + 0.005 * i, 0.581, 0.39 + 0.008 * (5 - i)),
        at(1.468, 0.531, 0.37 + 0.01 * (5 - i)),
      )
      line(
        iron,
        0.029,
        at(x, 0.394, 0.333),
        at(x, 0.328, 0.36),
        at(x + 0.065, 0.295, 0.398),
        at(x + 0.17, 0.302, 0.415),
        at(1.612 + i * 0.018, 0.359, 0.403 - i * 0.021),
      )
    }
    for (const i of [1, 3, 5]) {
      const x = start + i * 0.0912 + 0.069
      block(seal, at(x, 0.622, 0.418 + (10 - i) * 0.004), [0.014, 0.016, 0.009 + i * 0.008], 0.003)
      block(iron, at(x, 0.631, 0.418 + (10 - i) * 0.004), [0.009, 0.003, 0.012 + i * 0.008])
    }
    pin(iron, at(center + 0.315, 0.49, 0.39), 0.065, 0.074, 'X', 18)
    pin(graphite, at(center + 0.363, 0.49, 0.39), 0.058, 0.049, 'X', 18)
    for (const dx of [-0.027, 0.035]) {
      for (const dz of [-0.023, 0.023]) bolt(center + 0.344 + dx, 0.536, s * (0.391 + dz), 0.0044)
    }
    line(
      rubber,
      0.011,
      at(0.763, 0.51, 0.416),
      at(0.706, 0.58, 0.447),
      at(0.838, 0.664, 0.467),
      at(0.973, 0.656, 0.507),
      at(1.391, 0.644, 0.51),
    )
  }

  function plenum(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const x = 1.076 + s * 0.009
    // Rounded castings with a horizontal split and machined longitudinal beads.
    block(cast, at(x, 0.706, 0.126), [0.574, 0.13, 0.161], 0.044, 3)
    block(jets, at(x, 0.72, 0.126), [0.576, 0.014, 0.164], 0.006)
    block(alloy, at(x, 0.727, 0.126), [0.575, 0.004, 0.162], 0.002)
    block(cast, at(x, 0.759, 0.126), [0.551, 0.043, 0.14], 0.02, 2)
    for (const edge of banks) {
      for (let i = 0; i < 3; i++) {
        const z = 0.126 + edge * (0.034 + 0.01 * i)
        const d = 0.508 - 0.014 * i
        const y = 0.781 - i * 0.0007
        block(alloy, at(x, y, z), [d, 0.007, 0.0045], 0.002)
        block(jets, at(x, y - 0.002, z + 0.0028 * edge), [d, 0.004, 0.002])
      }
    }
    print(script, at(x, 0.7811, 0.126), 0.433, 0.06, s > 0 ? 0 : PI)
    for (const dx of [-0.247, 0.247]) {
      for (const dz of [-0.023, 0.023]) bolt(x + dx, 0.78, s * (0.126 + dz), 0.0058, jets)
    }
    for (const dx of [-0.272, -0.154, 0, 0.154, 0.272]) {
      for (const off of [-1, 1]) {
        const z = 0.126 + off * 0.08
        pin(cast, at(x + dx, 0.718, z), 0.012, 0.027)
        bolt(x + dx, 0.731, s * z, 0.0046)
      }
    }

    // Throttle butterfly, return spring and corrugated intake boot.
    const t = 1.414 + s * 0.009
    pin(cast, at(t - 0.018, 0.71, 0.126), 0.058, 0.132, 'X', 28, 0.048)
    for (const dx of [-0.049, 0.014]) {
      pin(alloy, at(t + dx, 0.71, 0.126), 0.061, 0.01, 'X', 24)
      block(cast, at(t + dx, 0.709, 0.126), [0.011, 0.095, 0.113], 0.005)
      for (const z of [0.081, 0.171])
        for (const y of [0.667, 0.752]) {
          pin(jets, at(t + dx + 0.007, y, z), 0.006, 0.007, 'X', 6)
        }
    }
    pin(jets, at(t - 0.018, 0.762, 0.126), 0.019, 0.02)
    pin(brass, at(t - 0.018, 0.775, 0.126), 0.01, 0.01, 'Y', 6)
    pin(iron, at(t - 0.018, 0.776, 0.072), 0.006, 0.137, 'Z')
    for (let i = 0; i < 7; i++) pin(brass, at(t - 0.018, 0.776, 0.022 + i * 0.007), 0.009, 0.004, 'Z')
    pin(rubber, at(1.493, 0.71, 0.126), 0.049, 0.148, 'X', 28)
    for (let i = 0; i < 8; i++) {
      pin(graphite, at(1.476 + 0.012 * i, 0.71, 0.126), 0.053, 0.0075, 'X', 28)
    }
    for (const bx of [1.455 + s * 0.009, 1.571]) {
      pin(chrome, at(bx, 0.71, 0.126), 0.051, 0.012, 'X', 27)
      pin(jets, at(bx, 0.762, 0.126), 0.005, 0.023, 'Z')
      bolt(bx, 0.765, s * 0.126, 0.0036)
    }
    line(
      rubber,
      0.048,
      at(1.545, 0.71, 0.126),
      at(1.599, 0.71, 0.126),
      at(1.66, 0.691, 0.139),
      at(1.687, 0.649, 0.167),
    )
  }

  function meter(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const x = 1.587,
      z = 0.307
    block(graphite, at(1.626, 0.584, 0.255), [0.226, 0.123, 0.319], 0.044, 2)
    pin(iron, at(x, 0.642, z), 0.104, 0.073, 'Y', 24, 0.086)
    pin(jets, at(x, 0.682, z), 0.083, 0.018, 'Y', 27)
    pin(graphite, at(x, 0.7, z), 0.078, 0.025, 'Y', 28, 0.071)
    pin(iron, at(x, 0.714, z), 0.033, 0.022, 'Y', 22)
    pin(brass, at(x, 0.728, z), 0.013, 0.011, 'Y', 6)
    bolt(x, 0.734, s * z, 0.007)
    const aOrder = [4, 5, 3, 0, 2, 1]
    for (let i = 0; i < 6; i++) {
      const angle = (PI * (aOrder[i] + 0.2)) / 3
      const px = x + 0.052 * Math.cos(angle)
      const pz = z + 0.052 * Math.sin(angle)
      pin(jets, at(px, 0.717, pz), 0.012, 0.023, 'Y', 8)
      pin(brass, at(px, 0.733, pz), 0.009, 0.014, 'Y', 6)
      const ix = 0.848 + 0.009 * s + 0.0912 * i
      const iz = 0.32 + 0.008 * i
      line(
        bare,
        0.00365,
        at(px, 0.738, pz),
        at(px - 0.014, 0.762 + (px - x) * 0.21, pz),
        at(1.474, 0.76 + (px - x) * 0.21, iz),
        at(1.371, 0.713 + i * 0.002, iz),
        at(ix + 0.052, 0.687, iz),
        at(ix, 0.684, 0.3),
        at(ix, 0.663, 0.283),
      )
      const a = angle + PI / 6
      bolt(x + 0.061 * Math.cos(a), 0.712, s * (z + 0.061 * Math.sin(a)), 0.004)
    }
    for (let i = 0; i < 2; i++) {
      const u = 1.508 + i * 0.138
      line(
        rubber,
        0.0075,
        at(u, 0.632, 0.338),
        at(u, 0.678, 0.395),
        at(u - 0.034, 0.702, 0.424),
        at(1.764, 0.693, 0.474 + i * 0.026),
        at(1.802, 0.51, 0.521),
      )
      pin(brass, at(u, 0.657, 0.38), 0.011, 0.023, 'Y', 6).rotation.x = 0.56 * s
    }
    block(rubber, at(1.331, 0.71, 0.339), [0.015, 0.017, 0.058], 0.003)
    block(iron, at(1.331, 0.719, 0.339), [0.008, 0.003, 0.059])
    bolt(1.331, 0.72, s * 0.341, 0.004)
  }

  function airbox() {
    block(filter, [1.757, 0.611, 0], [0.231, 0.158, 0.525], 0.033, 2)
    block(graphite, [1.757, 0.68, 0], [0.246, 0.029, 0.542], 0.012)
    block(iron, [1.757, 0.686, 0], [0.247, 0.006, 0.544], 0.003)
    block(filter, [1.757, 0.713, 0], [0.238, 0.052, 0.53], 0.022, 2)
    block(filter, [1.761, 0.748, 0], [0.186, 0.046, 0.453], 0.022, 2)
    for (let i = 0; i < 7; i++) {
      const x = 1.69 + i * 0.023
      block(graphite, [x, 0.77, 0], [0.009, 0.005, 0.418], 0.002)
      block(iron, [x, 0.773, 0], [0.003, 0.002, 0.407])
    }
    for (const s of banks) {
      for (const z of [0.118, 0.226]) {
        block(chrome, [1.878, 0.683, z * s], [0.008, 0.036, 0.02], 0.002)
        block(jets, [1.882, 0.677, z * s], [0.008, 0.012, 0.019], 0.003)
      }
      pin(rubber, [1.773, 0.607, s * 0.378], 0.063, 0.245, 'Z', 24)
      for (let i = 0; i < 16; i++) {
        pin(graphite, [1.773, 0.607, s * (0.302 + i * 0.011)], 0.067, 0.006, 'Z', 22)
      }
      for (const z of [0.286, 0.483]) pin(chrome, [1.773, 0.607, s * z], 0.065, 0.012, 'Z', 24)
      line(
        rubber,
        0.062,
        [1.773, 0.607, s * 0.472],
        [1.758, 0.604, s * 0.51],
        [1.718, 0.563, s * 0.517],
        [1.728, 0.436, s * 0.509],
      )
    }
    print(service, [1.778, 0.775, 0], 0.162, 0.071, PI / 2)
  }

  function throttle() {
    block(iron, [1.396, 0.776, 0], [0.04, 0.014, 0.027], 0.003)
    pin(brass, [1.396, 0.785, 0], 0.008, 0.009, 'Y', 6)
    rod(iron, 0.004, [1.386, 0.77, 0], [1.35, 0.74, 0])
    rod(jets, 0.006, [1.35, 0.74, 0], [1.081, 0.728, 0])
    block(iron, [1.084, 0.723, 0], [0.023, 0.026, 0.019], 0.004)
    bolt(1.084, 0.736, 0, 0.005, brass)
    line(
      graphite,
      0.005,
      [1.084, 0.727, 0],
      [0.867, 0.716, -0.018],
      [0.758, 0.728, -0.012],
      [0.684, 0.724, 0.182],
      [0.633, 0.681, 0.193],
    )
    block(iron, [0.865, 0.679, 0], [0.016, 0.092, 0.051], 0.004)
    pin(jets, [0.846, 0.716, -0.018], 0.008, 0.025, 'X', 6)
    for (const x of [0.804, 0.959, 1.195, 1.329]) {
      block(iron, [x, 0.606, 0], [0.038, 0.053, 0.088], 0.006)
      for (const s of banks) bolt(x, 0.632, 0.032 * s, 0.004)
    }
    for (const z of [-0.075, -0.05, 0.05, 0.075]) {
      pin(jets, [1.526, 0.55, z], 0.013, 0.041)
      bolt(1.526, 0.571, z, 0.007)
    }
    pin(iron, [1.51, 0.562, 0], 0.047, 0.107, 'Y', 18)
    pin(jets, [1.51, 0.62, 0], 0.045, 0.012, 'Y', 18)
    pin(graphite, [1.51, 0.634, 0], 0.031, 0.021, 'Y', 24)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      pin(filter, [1.51 + 0.03 * Math.cos(a), 0.635, 0.03 * Math.sin(a)], 0.003, 0.019, 'Y', 6)
    }
    pin(jets, [1.51, 0.646, 0], 0.021, 0.003)
    block(brass, [1.51, 0.649, 0], [0.005, 0.006, 0.036], 0.002)
    line(jets, 0.014, [1.51, 0.58, 0], [1.608, 0.593, 0], [1.639, 0.548, 0], [1.687, 0.5, 0])
    pin(brass, [1.58, 0.592, 0], 0.017, 0.02, 'X', 6)
    line(
      iron,
      0.023,
      [0.868, 0.564, -0.065],
      [0.762, 0.61, -0.053],
      [0.731, 0.667, -0.072],
      [0.731, 0.667, -0.318],
      [0.765, 0.602, -0.379],
    )
  }

  function utilities() {
    // Corner reservoirs are intentionally asymmetric. The oil tank has a ribbed screw cap.
    pin(graphite, [0.761, 0.608, 0.399], 0.071, 0.222, 'Y', 27)
    pin(filter, [0.761, 0.713, 0.399], 0.071, 0.033, 'Y', 27, 0.061)
    pin(iron, [0.761, 0.72, 0.399], 0.071, 0.007, 'Y', 27)
    pin(graphite, [0.761, 0.737, 0.399], 0.051, 0.032, 'Y', 24)
    pin(jets, [0.761, 0.758, 0.399], 0.046, 0.014, 'Y', 26)
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      pin(iron, [0.761 + 0.045 * Math.sin(a), 0.758, 0.399 + 0.045 * Math.cos(a)], 0.003, 0.015, 'Y', 7)
    }
    pin(cast, [0.761, 0.766, 0.399], 0.036, 0.005, 'Y', 26)
    block(iron, [0.761, 0.772, 0.399], [0.016, 0.013, 0.056], 0.004)
    line(
      rubber,
      0.014,
      [0.76, 0.676, 0.358],
      [0.734, 0.708, 0.313],
      [0.734, 0.72, 0.24],
      [0.722, 0.706, 0.119],
      [0.656, 0.603, 0.103],
    )
    pin(chrome, [0.735, 0.717, 0.258], 0.016, 0.009, 'Z', 17)
    pin(chrome, [0.725, 0.71, 0.152], 0.016, 0.01, 'Z', 17)
    // Temperature sender and screened cable on the left pressure casting.
    pin(brass, [0.826, 0.737, 0.208], 0.009, 0.027, 'Z', 6)
    line(
      seal,
      0.005,
      [0.826, 0.737, 0.217],
      [0.802, 0.729, 0.24],
      [0.788, 0.704, 0.262],
      [0.699, 0.69, 0.269],
      [0.637, 0.636, 0.268],
    )

    // Expansion tank, pressure cap, bleed screw and paired lines to the radiators.
    block(graphite, [0.722, 0.62, -0.376], [0.136, 0.204, 0.214], 0.037, 2)
    block(iron, [0.722, 0.686, -0.376], [0.139, 0.013, 0.217], 0.006)
    pin(iron, [0.728, 0.728, -0.408], 0.039, 0.028)
    pin(brass, [0.728, 0.746, -0.408], 0.038, 0.013, 'Y', 18)
    block(brass, [0.728, 0.745, -0.408], [0.091, 0.016, 0.03], 0.005)
    pin(marked, [0.728, 0.754, -0.408], 0.025, 0.005, 'Y', 21)
    block(dark, [0.728, 0.757, -0.408], [0.016, 0.002, 0.004])
    block(dark, [0.728, 0.757, -0.408], [0.004, 0.002, 0.016])
    pin(brass, [0.721, 0.731, -0.32], 0.011, 0.02, 'Y', 6)
    bolt(0.721, 0.741, -0.32, 0.005)
    line(
      rubber,
      0.009,
      [0.719, 0.733, -0.436],
      [0.683, 0.729, -0.451],
      [0.681, 0.709, -0.324],
      [0.726, 0.702, -0.271],
      [0.735, 0.636, -0.233],
    )
    for (const s of banks) {
      block(graphite, [0.706, 0.691, 0.247 * s], [0.045, 0.043, 0.032], 0.007)
      bolt(0.706, 0.714, s * 0.247, 0.006)
      line(
        rubber,
        0.012,
        [0.816, 0.646, s * 0.231],
        [0.742, 0.617, s * 0.23],
        [0.722, 0.595, s * 0.311],
        [0.871, 0.57, s * 0.466],
        [1.003, 0.571, s * 0.505],
      )
      block(iron, [1.465, 0.555, 0.274 * s], [0.137, 0.047, 0.105], 0.01)
      pin(cast, [1.463, 0.591, 0.273 * s], 0.035, 0.046, 'Y', 20)
      pin(iron, [1.463, 0.613, 0.273 * s], 0.035, 0.009, 'Y', 20)
      bolt(1.463, 0.617, 0.273 * s, 0.009, brass)
      for (let i = 0; i < 3; i++) {
        const z = 0.213 + i * 0.014
        line(
          rubber,
          0.005,
          [1.313, 0.627, s * 0.245],
          [1.356, 0.653, s * z],
          [1.436, 0.66, s * z],
          [1.539, 0.626, 0.226 * s],
          [1.576, 0.496, 0.219 * s],
        )
        pin(brass, [1.413, 0.659, s * z], 0.006, 0.013, 'X', 6)
      }
    }
    pin(iron, [1.76, 0.734, 0.375], 0.045, 0.111, 'Y', 24)
    block(iron, [1.76, 0.706, 0.441], [0.035, 0.017, 0.129], 0.004)
    bolt(1.76, 0.716, 0.467, 0.0055)
    pin(jets, [1.76, 0.739, 0.375], 0.047, 0.009, 'Y', 24)
    pin(graphite, [1.76, 0.681, 0.375], 0.028, 0.025, 'Y', 18)
    pin(jets, [1.76, 0.79, 0.375], 0.041, 0.011, 'Y', 24)
    pin(graphite, [1.76, 0.797, 0.375], 0.036, 0.006, 'Y', 26)
    bolt(1.76, 0.8, 0.375, 0.008, brass)
    line(
      rubber,
      0.01,
      [1.76, 0.744, 0.38],
      [1.809, 0.716, 0.383],
      [1.842, 0.683, 0.359],
      [1.859, 0.603, 0.343],
    )
    block(graphite, [1.765, 0.706, -0.37], [0.115, 0.057, 0.152], 0.009)
    for (let i = 0; i < 8; i++) block(iron, [1.738 + i * 0.009, 0.739, -0.371], [0.004, 0.011, 0.126])
    for (const z of [-0.307, -0.432]) for (const x of [1.718, 1.812]) bolt(x, 0.734, z, 0.004)
    for (let i = 0; i < 3; i++) {
      const z = -0.305 - i * 0.019
      line(
        rubber,
        0.005,
        [1.823, 0.711, z],
        [1.861, 0.698, z],
        [1.875, 0.618, z - 0.045],
        [1.907, 0.599, z - 0.057],
      )
    }
  }

  bay()
  throttle()
  utilities()
  crankcase()
  for (const s of banks) {
    cylinderHead(s)
    plenum(s)
    meter(s)
  }
  airbox()
}
