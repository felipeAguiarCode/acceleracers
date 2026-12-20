import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, oval, tex, mat, patch, type Finish, type XYZ } from './geometry'

import type { Style } from './car'

export function createEngine(
  root: T.Group,
  { paint, dark, seal, chrome }: Finish,
  merge: (group: T.Group) => void,
) {
  const bay = new T.Group()
  bay.name = 'FIRE • 1.0 8V'
  root.add(bay)
  const body = bay
  const alloy = mat(0xaba9a4, 0.5, 0.34),
    iron = mat(0x636464, 0.64, 0.42),
    plastic = mat(0x272829, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xcac5b5, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xd31817, 0.23, 0.54)
  alloy.name = 'FIRE • cast aluminium'
  iron.name = 'Cylinder barrels'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'Positive terminal'
  type Surface = T.Material
  const box = (m: Surface, p: XYZ, d: XYZ, r = 0) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  function cyl(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    n = 18,
    top = r,
  ) {
    const obj = add(body, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'X') obj.rotation.z = -PI / 2
    if (axis === 'Z') obj.rotation.x = PI / 2
    return obj
  }
  function tube(m: Surface, r: number, ...pts: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      r > 0.02 ? 12 : 7,
      false,
      pts.length * 3,
    )
  }
  function stud(x: number, y: number, z: number, r = 0.007) {
    cyl(iron, [x, y, z], r * 1.36, 0.004)
    cyl(zinc, [x, y + 0.005, z], r, 0.008, 'Y', 6)
  }
  const label = (x: number, y: number, z: number, w: number, h: number, m: Surface) =>
    patch(body, m.name, m, 1, 1, (u, v) => V(x + h * (v - 0.5), y, z + w * (u - 0.5)))
  const decal = (
    name: string,
    background: string,
    foreground: string,
    font: string,
    w = 512,
    h = 128,
  ) => {
    const m = mat(0xffffff, 0.15, 0.43)
    m.name = name
    m.map = tex(w, h, (c) => {
      c.fillStyle = background
      c.fillRect(0, 0, w, h)
      c.fillStyle = foreground
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = font
      c.fillText(name, w / 2, h * 0.54, w * 0.928)
    })
    return m
  }

  const cap = (x: number, y: number, z: number, r: number, m: Surface = plastic) => {
    cyl(seal, [x, y - 0.009, z], r * 0.97, 0.016)
    cyl(m, [x, y, z], r, 0.011, 'Y', 24)
    cyl(m, [x, y + 0.006, z], r * 0.78, 0.004)
  }

  function finish(name: string, color: number, metal: number, rough: number) {
    const m = mat(color, metal, rough)
    m.name = name
    return m
  }
  const rubber = finish('EPDM hoses', 0x191a1c, 0.03, 0.56)
  function ring(m: Surface, p: XYZ, r: number, t: number, axis = 'Y') {
    const part = add(body, m.name, new T.TorusGeometry(r, t, 6, 24), m, ...p)
    if (axis === 'Y') part.rotation.x = PI * 0.5
    if (axis === 'X') part.rotation.y = PI * 0.5
    return part
  }

  const bodyShield = finish('Apron seals', 0x101114, 0.08, 0.69)
  const abs = finish('FIRE • induction housing', 0x242529, 0.09, 0.46)
  const capBlue = finish('Washer cap', 0x176ce1, 0.11, 0.43)
  const redWire = finish('Battery wiring', 0xc03a2a, 0.09, 0.52)
  const ground = finish('Harness insulation', 0x3a8e75, 0.13, 0.5)
  const hose = finish('Cooling hoses', 0x15181e, 0.1, 0.54)
  const caution = decal('ATENÇÃO', '#f4c32d', '#26221b', 'bold 87px sans-serif')
  const identify = decal('FIAT   •   MILLE  1.0', '#393e43', '#dedede', 'bold 51px Arial')
  const fuel = decal('12V       +', '#1e2025', '#eee', 'bold 77px Arial')
  const crossRail = finish('Support rod', 0xc3bdad, 0.6, 0.36)
  const frame = finish('Stamped crossmember', 0x4c4e51, 0.61, 0.39)
  const intakeWire = finish('HT leads', 0x212531, 0.19, 0.44)
  const oil = finish('Dipstick', 0xffbb00, 0.2, 0.34)
  const blues = finish('Relay box fuses', 0x0648aa, 0.15, 0.42)
  const core = finish('Radiator fins', 0x46494c, 0.58, 0.42)

  function engineBay() {
    box(seal, [-1.202, 0.228, 0], [0.904, 0.024, 0.99])
    box(bodyShield, [-0.732, 0.48, 0], [0.057, 0.518, 1.269], 0.015)
    box(paint, [-0.735, 0.736, 0], [0.05, 0.052, 1.282], 0.016)
    tube(
      rubber,
      0.01,
      [-0.755, 0.746, -0.642],
      [-0.755, 0.746, -0.326],
      [-0.788, 0.744, -0.269],
      [-0.808, 0.742, -0.182],
      [-0.808, 0.742, 0.182],
      [-0.788, 0.744, 0.269],
      [-0.755, 0.746, 0.326],
      [-0.755, 0.746, 0.642],
    )
    for (const s of [-1, 1]) {
      box(iron, [-1.201, 0.29, s * 0.45], [0.931, 0.083, 0.079], 0.019)
      box(paint, [-1.197, 0.43, s * 0.5], [0.92, 0.37, 0.031], 0.013)
      box(paint, [-1.181, 0.614, s * 0.579], [0.9, 0.033, 0.151], 0.014)
      box(paint, [-1.197, 0.658, s * 0.652], [0.915, 0.079, 0.027], 0.009)
      tube(
        rubber,
        0.01,
        [-0.745, 0.72, s * 0.627],
        [-0.851, 0.706, s * 0.64],
        [-1.225, 0.698, s * 0.64],
        [-1.567, 0.69, s * 0.64],
        [-1.633, 0.67, s * 0.635],
      )
      for (const x of [-0.825, -1.073, -1.3, -1.442, -1.571]) stud(x, 0.633, s * 0.606)
      const x = -1.1,
        z = s * 0.478
      cyl(paint, [x, 0.49, z], 0.093, 0.304, 'Y', 32, 0.089)
      ring(paint, [x, 0.636, z], 0.082, 0.009)
      cyl(iron, [x, 0.648, z], 0.064, 0.012)
      cyl(alloy, [x, 0.656, z], 0.059, 0.017, 'Y', 28, 0.034)
      cyl(seal, [x, 0.666, z], 0.03, 0.005)
      cyl(chrome, [x, 0.669, z], 0.011, 0.01, 'Y', 6)
      for (let k = 0; k < 3; k++)
        stud(x + 0.068 * Math.cos((k * 2 * PI) / 3), 0.645, z + 0.068 * Math.sin((k * 2 * PI) / 3))
      for (let i = 0; i < 3; i++)
        tube(
          iron,
          0.003,
          [-1.534, 0.49, s * (0.445 - i * 0.009)],
          [-1.19, 0.57 - i * 0.012, s * 0.47],
          [-0.873, 0.55 - i * 0.012, s * 0.482],
          [-0.775, 0.512 - i * 0.012, s * 0.391],
          [-0.761, 0.52 - i * 0.012, s * 0.07],
        )
    }
    // High front sill with the folded bonnet stay and the latch.
    box(paint, [-1.68, 0.665, 0], [0.049, 0.043, 1.328], 0.009)
    box(paint, [-1.648, 0.646, 0], [0.027, 0.07, 1.28], 0.005)
    box(paint, [-1.67, 0.652, 0], [0.058, 0.06, 0.213], 0.01)
    cyl(seal, [-1.68, 0.688, 0], 0.018, 0.005)
    ring(iron, [-1.68, 0.691, 0], 0.015, 0.003)
    tube(chrome, 0.003, [-1.681, 0.694, -0.009], [-1.681, 0.694, 0.009])
    for (const s of [-1, 1]) {
      for (const z of [0.077, 0.214, 0.344, 0.524, 0.614]) stud(-1.68, 0.686, s * z, 0.0058)
      cyl(rubber, [-1.671, 0.695, s * 0.578], 0.016, 0.018)
      box(paint, [-1.603, 0.646, s * 0.581], [0.154, 0.045, 0.133], 0.012)
      cyl(seal, [-1.671, 0.684, s * 0.475], 0.008, 0.01)
    }
    tube(
      crossRail,
      0.004,
      [-1.646, 0.683, -0.564],
      [-1.65, 0.69, -0.544],
      [-1.655, 0.691, -0.47],
      [-1.651, 0.685, -0.376],
      [-1.649, 0.688, 0.37],
      [-1.643, 0.695, 0.511],
      [-1.657, 0.695, 0.533],
    )
    for (const z of [-0.47, 0.36]) box(seal, [-1.655, 0.69, z], [0.025, 0.014, 0.011], 0.002)
    label(-1.68, 0.6873, -0.399, 0.095, 0.02, caution)
    label(-1.68, 0.6873, 0.277, 0.105, 0.022, identify)
    // Radiator, surrounding frame and cooling fan.
    box(dark, [-1.612, 0.437, 0.087], [0.044, 0.338, 0.733], 0.014)
    box(seal, [-1.58, 0.416, 0.08], [0.026, 0.293, 0.688], 0.016)
    for (let i = 0; i < 27; i++)
      box(core, [-1.564, 0.282 + 0.0104 * i, 0.087], [0.006, 0.003, 0.656])
    for (const z of [-0.141, 0.34]) {
      ring(dark, [-1.541, 0.427, z], 0.129, 0.012, 'X')
      cyl(iron, [-1.532, 0.427, z], 0.04, 0.048, 'X')
      for (let k = 0; k < 6; k++) {
        const a = (PI * k) / 3
        box(
          rubber,
          [-1.538, 0.427 + Math.cos(a) * 0.075, z + Math.sin(a) * 0.075],
          [0.009, 0.084, 0.033],
          0.003,
        ).rotation.x = a
      }
    }
    tube(
      hose,
      0.019,
      [-1.584, 0.558, 0.383],
      [-1.494, 0.573, 0.334],
      [-1.402, 0.603, 0.285],
      [-1.349, 0.569, 0.184],
      [-1.314, 0.527, 0.107],
    )
    tube(
      hose,
      0.021,
      [-1.585, 0.558, -0.18],
      [-1.556, 0.57, -0.291],
      [-1.426, 0.601, -0.338],
      [-1.36, 0.579, -0.23],
      [-1.299, 0.56, -0.179],
    )
    for (const z of [-0.32, 0.31]) ring(alloy, [-1.462, 0.589, z], 0.021, 0.003, 'X')
  }

  // A steel spare with stamped ventilation slots, lug seats and sidewall moulding.
  function spareWheel() {
    const x = -1.013,
      z = 0.389,
      y = 0.678
    const tire = finish('Estepe • 145/70 R13', 0x1c1d1f, 0.012, 0.606)
    const rim = finish('Estepe • aro 13', 0x515153, 0.46, 0.29)
    const tread = finish('Tread blocks', 0x191a1b, 0.08, 0.626)
    const grooves = finish('Grooves', 0x0e0e10, 0.01, 0.74)
    const sections = [
      [0.15, -0.063],
      [0.158, -0.068],
      [0.172, -0.071],
      [0.193, -0.073],
      [0.21, -0.072],
      [0.233, -0.062],
      [0.247, -0.052],
      [0.252, -0.039],
      [0.254, 0.008],
      [0.252, 0.04],
      [0.248, 0.05],
      [0.24, 0.061],
      [0.218, 0.07],
      [0.203, 0.073],
      [0.183, 0.073],
      [0.163, 0.069],
      [0.154, 0.064],
      [0.15, 0.063],
      [0.15, -0.063],
    ]
    const geo = new T.LatheGeometry(
      sections.map(([r, h]) => new T.Vector2(r, h)),
      76,
    )
    add(body, tire.name, geo, tire, x, y, z)
    for (const r of [0.168, 0.172, 0.186, 0.217, 0.225])
      ring(tire, [x, y + 0.071 - (r > 0.214 ? 0.003 : 0), z], r, 0.0019)
    for (const h of [-0.03, -0.014, 0.015, 0.032]) ring(grooves, [x, y + h, z], 0.252, 0.0023)
    for (let i = 0; i < 82; i++) {
      const a = (i * 2 * PI) / 82,
        c = Math.cos(a),
        s = Math.sin(a)
      for (const sign of [-1, 1]) {
        const xx = x + c * 0.25,
          zz = z + s * 0.25
        const b = box(tread, [xx, y + 0.026 * sign, zz], [0.011, 0.048, 0.015])
        b.rotation.order = 'YXZ'
        b.rotation.y = -a
        b.rotation.x = 0.13 * sign
        const shoulder = box(
          tread,
          [x + c * 0.244, y + 0.052 * sign, z + s * 0.244],
          [0.009, 0.018, 0.015],
        )
        shoulder.rotation.order = 'YZX'
        shoulder.rotation.y = -a
        shoulder.rotation.z = sign * 0.56
      }
    }
    cyl(grooves, [x, y - 0.01, z], 0.158, 0.108, 'Y', 72)
    ring(rim, [x, y + 0.063, z], 0.155, 0.006)
    ring(rim, [x, y + 0.058, z], 0.15, 0.004)
    cyl(rim, [x, y + 0.042, z], 0.15, 0.021, 'Y', 72, 0.136)
    cyl(rim, [x, y + 0.049, z], 0.117, 0.025, 'Y', 56, 0.101)
    ring(rim, [x, y + 0.061, z], 0.099, 0.004)
    ring(rim, [x, y + 0.063, z], 0.091, 0.002)
    cyl(rim, [x, y + 0.063, z], 0.088, 0.012, 'Y', 42, 0.079)
    cyl(grooves, [x, y + 0.069, z], 0.059, 0.006, 'Y', 32)
    cyl(rim, [x, y + 0.071, z], 0.05, 0.006, 'Y', 32)
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      const xx = x + Math.cos(a) * 0.126,
        zz = z + Math.sin(a) * 0.126
      const slot = oval(
        body,
        'Steel wheel stamp',
        seal,
        V(xx, y + 0.053, zz),
        0.011,
        0.0029,
        0.016,
        12,
      )
      slot.rotation.y = -a
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.22
      const xx = x + Math.cos(a) * 0.044,
        zz = z + Math.sin(a) * 0.044
      cyl(rim, [xx, y + 0.073, zz], 0.012, 0.007)
      cyl(seal, [xx, y + 0.078, zz], 0.008, 0.004, 'Y', 12)
    }
    cyl(seal, [x, y + 0.075, z], 0.026, 0.009)
    cyl(iron, [x, y + 0.08, z], 0.012, 0.01, 'Y', 6)
    cyl(zinc, [x, y + 0.086, z], 0.006, 0.008, 'Y', 6)
    box(crossRail, [x, y + 0.083, z], [0.049, 0.007, 0.009], 0.002).rotation.y = 0.4
    const imprint = finish('145/70 R13 • mould', 0xffffff, 0.02, 0.75)
    imprint.map = tex(1536, 116, (c) => {
      c.fillStyle = '#202020'
      c.fillRect(0, 0, 1536, 116)
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = '#626263'
      c.font = 'italic bold 99px Arial'
      c.fillText('145/70 R13   •   RADIAL', 768, 58, 1460)
    })
    patch(body, imprint.name, imprint, 40, 3, (u, v) => {
      const a = PI * 1.21 - 1.36 * u,
        radius = 0.203 - 0.022 * v
      return V(x + Math.cos(a) * radius, y + 0.0737, z + Math.sin(a) * radius)
    })
    // Cradle and tyre retention under the upright centre.
    box(frame, [x, 0.586, z], [0.444, 0.022, 0.241], 0.007)
    for (const s of [-1, 1]) box(iron, [x, 0.599, z + s * 0.092], [0.405, 0.017, 0.027], 0.008)
  }

  function block() {
    // FIRE transverse engine, gearbox, timing end, four induction pipes.
    box(iron, [-1.289, 0.371, -0.071], [0.286, 0.195, 0.385], 0.026)
    box(seal, [-1.289, 0.283, -0.071], [0.266, 0.129, 0.369], 0.035)
    box(alloy, [-1.289, 0.481, -0.071], [0.242, 0.104, 0.384], 0.023)
    box(seal, [-1.289, 0.536, -0.071], [0.25, 0.017, 0.376], 0.008)
    box(alloy, [-1.289, 0.569, -0.071], [0.239, 0.063, 0.362], 0.016)
    box(rubber, [-1.289, 0.467, -0.291], [0.221, 0.29, 0.077], 0.036)
    cyl(iron, [-1.255, 0.403, 0.193], 0.118, 0.187, 'Z', 28, 0.089)
    cyl(alloy, [-1.255, 0.403, 0.154], 0.109, 0.089, 'Z', 36, 0.104)
    cyl(iron, [-1.255, 0.383, 0.312], 0.081, 0.113, 'Z', 22, 0.067)
    box(alloy, [-1.246, 0.367, 0.308], [0.153, 0.174, 0.195], 0.029)
    for (let i = 0; i < 4; i++) {
      const z = -0.216 + i * 0.084
      box(iron, [-1.287, 0.436, z], [0.304, 0.089, 0.014], 0.006)
      tube(
        alloy,
        0.023,
        [-1.383, 0.488, z],
        [-1.448, 0.474, z],
        [-1.496, 0.405, z],
        [-1.491, 0.324, z * 0.7],
        [-1.397, 0.282, z * 0.44],
        [-1.359, 0.257, 0.011],
      )
      tube(
        abs,
        0.027,
        [-1.21, 0.525, z],
        [-1.125, 0.54, z],
        [-1.05, 0.582, z],
        [-1.006, 0.56, z],
        [-0.98, 0.52, z],
      )
      cyl(dark, [-1.096, 0.586, z], 0.014, 0.04)
      tube(
        intakeWire,
        0.005,
        [-1.096, 0.603, z],
        [-1.016, 0.635, z],
        [-0.977, 0.632, z + 0.021],
        [-0.936, 0.597, -0.168 + i * 0.008],
      )
    }
    box(iron, [-1.491, 0.473, -0.076], [0.062, 0.142, 0.326], 0.035)
    box(plastic, [-0.963, 0.532, -0.069], [0.11, 0.086, 0.364], 0.022)
    box(frame, [-1.137, 0.53, 0.142], [0.124, 0.129, 0.074], 0.009)
    box(zinc, [-1.407, 0.561, -0.224], [0.087, 0.018, 0.046], 0.004)
    tube(
      iron,
      0.008,
      [-1.477, 0.426, -0.211],
      [-1.412, 0.527, -0.248],
      [-1.368, 0.62, -0.289],
      [-1.344, 0.649, -0.295],
    )
    ring(oil, [-1.342, 0.663, -0.295], 0.016, 0.005, 'Z')
  }
  function fireCover() {
    // Moulded plenum and raised belt ribs over the split cover.
    box(abs, [-1.261, 0.641, -0.075], [0.456, 0.097, 0.346], 0.032)
    box(abs, [-1.439, 0.638, -0.063], [0.167, 0.09, 0.467], 0.035)
    box(abs, [-1.102, 0.646, -0.132], [0.129, 0.082, 0.292], 0.032)
    box(abs, [-1.236, 0.644, -0.064], [0.163, 0.099, 0.362], 0.035)
    for (const z of [-0.116, -0.066, -0.016]) {
      box(abs, [-1.274, 0.684, z], [0.416, 0.021, 0.046], 0.007)
      for (const x of [-1.104, -1.431]) box(abs, [x, 0.693, z], [0.118, 0.013, 0.046], 0.004)
    }
    for (const z of [-0.167, 0.049]) {
      for (const x of [-1.114, -1.434]) {
        cyl(seal, [x, 0.693, z], 0.016, 0.01)
        cyl(iron, [x, 0.696, z], 0.01, 0.009)
        cyl(alloy, [x, 0.703, z], 0.007, 0.007, 'Y', 6)
        cyl(seal, [x, 0.7067, z], 0.003, 0.002, 'Y', 6)
      }
    }
    box(abs, [-1.428, 0.674, -0.274], [0.129, 0.036, 0.082], 0.015)
    box(blackMat, [-1.474, 0.639, -0.301], [0.053, 0.066, 0.036], 0.008)
    for (let i = 0; i < 4; i++)
      box(abs, [-1.474, 0.666, -0.304 + i * 0.005], [0.046, 0.023, 0.002], 0.0009)
    const nameplate = finish('Fire • FIAT', 0xffffff, 0.15, 0.47)
    nameplate.map = tex(512, 458, (c) => {
      c.fillStyle = '#27282c'
      c.fillRect(0, 0, 512, 458)
      for (const [fill, offset] of [
        ['#101114', 7],
        ['#94979a', -4],
        ['#66686a', 0],
      ] as const) {
        c.fillStyle = fill
        c.textAlign = 'center'
        c.font = 'italic 900 191px Arial'
        c.fillText('Fire', 248 + offset, 197 + offset, 490)
        c.font = 'italic 900 194px Arial'
        c.fillText('FIAT', 248 + offset, 405 + offset, 490)
      }
    })
    label(-1.441, 0.694, -0.235, 0.094, 0.094, nameplate)
    label(-1.373, 0.598, -0.269, 0.058, 0.032, caution)
    // Warm-air induction elbow and ribbed rectangular filter at the passenger headlamp.
    box(grille, [-1.429, 0.556, -0.478], [0.264, 0.176, 0.189], 0.026)
    box(abs, [-1.423, 0.629, -0.478], [0.261, 0.054, 0.188], 0.021)
    box(seal, [-1.425, 0.605, -0.478], [0.269, 0.008, 0.195], 0.003)
    for (let i = 0; i < 7; i++)
      box(grille, [-1.525 + 0.033 * i, 0.654, -0.478], [0.006, 0.011, 0.169], 0.003)
    for (const z of [-0.551, -0.406]) box(iron, [-1.56, 0.613, z], [0.012, 0.048, 0.025], 0.003)
    tube(
      blackMat,
      0.037,
      [-1.414, 0.602, -0.473],
      [-1.369, 0.637, -0.385],
      [-1.311, 0.649, -0.334],
      [-1.273, 0.654, -0.299],
      [-1.26, 0.658, -0.207],
    )
    for (let i = 0; i < 7; i++)
      ring(rubber, [-1.265 - i * 0.002, 0.657, -0.251 - i * 0.008], 0.036, 0.004, 'Z')
    ring(chrome, [-1.26, 0.657, -0.24], 0.038, 0.003, 'Z')
    ring(iron, [-1.336, 0.648, -0.356], 0.037, 0.004, 'Z').rotation.order = 'YXZ'
    box(rubber, [-1.549, 0.534, -0.466], [0.08, 0.072, 0.138], 0.023)
    for (const i of [-1, 1])
      box(iron, [-1.552, 0.562, -0.462 + 0.059 * i], [0.037, 0.032, 0.013], 0.003)
    tube(
      abs,
      0.03,
      [-1.261, 0.649, 0.077],
      [-1.287, 0.641, 0.107],
      [-1.325, 0.628, 0.141],
      [-1.352, 0.63, 0.134],
      [-1.379, 0.626, 0.104],
    )
    ring(iron, [-1.372, 0.63, 0.119], 0.032, 0.003, 'Z')
    tube(
      intakeWire,
      0.006,
      [-1.171, 0.671, 0.049],
      [-1.194, 0.679, 0.101],
      [-1.255, 0.662, 0.131],
      [-1.283, 0.642, 0.168],
    )
  }

  const blackMat = finish('Air elbow', 0x151618, 0.04, 0.49)
  const grille = finish('Air filter', 0x222428, 0.11, 0.47)
  function electrics() {
    // Battery tray on the passenger side with jumper terminal and braided earth.
    const x = -0.903,
      z = -0.354
    box(iron, [x, 0.491, z], [0.24, 0.034, 0.329], 0.011)
    box(rubber, [x, 0.581, z], [0.203, 0.175, 0.317], 0.016)
    box(plastic, [x, 0.671, z], [0.214, 0.035, 0.319], 0.009)
    box(dark, [x, 0.678, z], [0.218, 0.021, 0.045], 0.007)
    box(iron, [x, 0.69, z], [0.222, 0.007, 0.04], 0.003)
    label(x, 0.689, z - 0.067, 0.079, 0.027, fuel)
    label(x - 0.041, 0.689, z + 0.073, 0.086, 0.025, identify)
    for (const s of [-1, 1]) {
      const zz = z + s * 0.123
      cyl(alloy, [x - 0.07, 0.693, zz], 0.016, 0.014)
      box(s > 0 ? red : iron, [x - 0.075, 0.706, zz], [0.064, 0.022, 0.051], 0.008)
      stud(x - 0.075, 0.715, zz, 0.007)
      tube(
        s > 0 ? redWire : rubber,
        0.009,
        [x - 0.071, 0.701, zz],
        [-1.01, 0.68, zz + s * 0.016],
        [-1.043, 0.638, zz + s * 0.047],
        [-1.036, 0.563, zz + s * 0.054],
      )
    }
    tube(
      ground,
      0.007,
      [-0.982, 0.613, -0.469],
      [-1.042, 0.629, -0.415],
      [-1.05, 0.669, -0.301],
      [-1.038, 0.658, -0.179],
      [-1.044, 0.599, -0.156],
    )
    // Electronic control module and fuse block.
    box(alloy, [-1.157, 0.581, -0.59], [0.184, 0.183, 0.039], 0.014)
    for (let i = 0; i < 9; i++)
      box(iron, [-1.22 + i * 0.016, 0.597, -0.565], [0.008, 0.137, 0.015], 0.002)
    label(-1.16, 0.673, -0.59, 0.024, 0.088, caution)
    box(dark, [-0.876, 0.625, -0.07], [0.16, 0.109, 0.207], 0.01)
    for (let k = 0; k < 5; k++)
      box(
        [blues, red, oil, blues, red][k],
        [-0.919, 0.686, 0.002 - k * 0.035],
        [0.035, 0.03, 0.019],
        0.003,
      )
    box(dark, [-0.869, 0.69, -0.066], [0.049, 0.028, 0.186], 0.004)
    stud(-0.866, 0.705, -0.066)
    tube(
      blackMat,
      0.014,
      [-0.906, 0.684, -0.154],
      [-0.965, 0.657, -0.178],
      [-1.083, 0.613, -0.191],
      [-1.141, 0.595, -0.348],
      [-1.203, 0.571, -0.568],
    )
  }

  function serviceItems() {
    // Header tank and windscreen wash filler to the right of the radiator.
    box(tank, [-1.464, 0.563, 0.397], [0.187, 0.135, 0.181], 0.044)
    oval(body, 'Expansion tank', tank, V(-1.455, 0.62, 0.39), 0.093, 0.038, 0.089, 24)
    box(tank, [-1.46, 0.592, 0.394], [0.191, 0.008, 0.185], 0.003)
    cyl(tank, [-1.448, 0.657, 0.359], 0.039, 0.027)
    cap(-1.448, 0.676, 0.359, 0.034, yellow)
    label(-1.448, 0.685, 0.359, 0.035, 0.016, caution)
    tube(
      rubber,
      0.009,
      [-1.45, 0.612, 0.332],
      [-1.449, 0.626, 0.306],
      [-1.412, 0.621, 0.248],
      [-1.375, 0.602, 0.22],
      [-1.31, 0.518, 0.186],
    )
    for (let i = 0; i < 6; i++)
      box(tank, [-1.537 + i * 0.018, 0.625, 0.444], [0.005, 0.017, 0.044], 0.002)
    box(tank, [-1.477, 0.602, 0.555], [0.18, 0.119, 0.11], 0.047)
    box(tank, [-1.436, 0.641, 0.581], [0.101, 0.051, 0.087], 0.025)
    cap(-1.464, 0.668, 0.533, 0.025, capBlue)
    tube(
      rubber,
      0.004,
      [-1.424, 0.641, 0.564],
      [-1.401, 0.677, 0.611],
      [-1.168, 0.68, 0.616],
      [-0.818, 0.66, 0.61],
    )
    // Auxiliary cold-start reservoir and the brake fluid bottle.
    box(tank, [-0.91, 0.621, -0.574], [0.174, 0.105, 0.113], 0.03)
    cap(-0.944, 0.683, -0.582, 0.031, red)
    tube(
      rubber,
      0.006,
      [-0.873, 0.661, -0.537],
      [-0.908, 0.708, -0.533],
      [-1.141, 0.685, -0.6],
      [-1.238, 0.651, -0.624],
      [-1.238, 0.561, -0.569],
    )
    box(iron, [-1.109, 0.57, -0.366], [0.078, 0.153, 0.091], 0.018)
    box(tank, [-1.118, 0.645, -0.352], [0.104, 0.084, 0.091], 0.019)
    cap(-1.124, 0.694, -0.352, 0.029, yellow)
    for (const n of [-1, 1])
      tube(
        zinc,
        0.004,
        [-1.135, 0.592, -0.364 + n * 0.01],
        [-1.222, 0.613, -0.343 + n * 0.008],
        [-1.199, 0.516, -0.295 + n * 0.012],
        [-1.1, 0.467, -0.334 + n * 0.041],
      )
    // Alternator and drive.
    cyl(alloy, [-1.406, 0.469, -0.319], 0.052, 0.109, 'Z')
    cyl(iron, [-1.406, 0.469, -0.383], 0.026, 0.026, 'Z')
    for (let i = 0; i < 10; i++) {
      const a = (PI * i) / 5
      box(
        iron,
        [-1.406 + 0.049 * Math.cos(a), 0.469 + 0.049 * Math.sin(a), -0.315],
        [0.011, 0.008, 0.047],
      ).rotation.z = a
    }
    cyl(iron, [-1.255, 0.351, -0.366], 0.058, 0.035, 'Z')
    tube(
      blackMat,
      0.007,
      [-1.282, 0.304, -0.384],
      [-1.378, 0.392, -0.384],
      [-1.432, 0.465, -0.384],
      [-1.41, 0.497, -0.384],
      [-1.256, 0.416, -0.384],
      [-1.207, 0.374, -0.384],
    )
  }
  engineBay()
  block()
  fireCover()
  electrics()
  serviceItems()
  spareWheel()
  merge(bay)
  bay.userData.dynamic = true
  return (style: Style) => {
    const telecom = style === 'fiber',
      race = style === 'rescue'
    hose.color.setHex(telecom ? 0x253753 : race ? 0xb72218 : 0x16191d)
    intakeWire.color.setHex(telecom ? 0xe9a92e : race ? 0xd23223 : 0x252529)
    grille.color.setHex(telecom ? 0x182c4f : race ? 0x962623 : 0x222428)
    frame.color.setHex(telecom ? 0x1e2e47 : race ? 0xbd2024 : 0x4c4e51)
  }
}
