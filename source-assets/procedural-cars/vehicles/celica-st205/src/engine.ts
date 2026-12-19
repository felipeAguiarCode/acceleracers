import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, mix, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish): void {
  const alloy = mat(0xaba9a4, 0.5, 0.34),
    iron = mat(0x636464, 0.64, 0.42),
    plastic = mat(0x272829, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xcac5b5, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xd31817, 0.23, 0.54)
  alloy.name = '3S-GTE • cast aluminium'
  iron.name = 'Cylinder barrels'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'Battery terminal cover'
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
  const manifold = finish('Intake runners', 0x949799, 0.49, 0.36)
  function ring(m: Surface, p: XYZ, r: number, t: number, axis = 'Y') {
    const part = add(body, m.name, new T.TorusGeometry(r, t, 6, 24), m, ...p)
    if (axis === 'Y') part.rotation.x = PI * 0.5
    if (axis === 'X') part.rotation.y = PI * 0.5
    return part
  }

  const bodywork = finish('3S-GTE • black ceramic', 0x202228, 0.34, 0.39)
  const hot = finish('3S-GTE • twin-entry turbo', 0x85584a, 0.78, 0.48)
  const shield = finish('Turbo manifold heat shield', 0xb8afa0, 0.68, 0.38)
  const fins = finish('Airbox', 0x1e2126, 0.12, 0.48)
  const brace = finish('ST205 • front suspension brace', 0x26272a, 0.4, 0.35)
  const relay = finish('Denso • relay junction', 0x343638, 0.24, 0.46)
  const aluminium = finish('Brushed aluminium', 0xc3c5c4, 0.67, 0.315)
  const copper = finish('Armature copper', 0xbe7743, 0.73, 0.38)
  const logo = finish('3S-GTE • charge cooler emblem', 0xe5e3d7, 0.56, 0.32)
  const warning = decal('CAUTION   HOT', '#f0a427', '#211f1b', '900 75px Arial')
  const serial = decal(
    'TOYOTA   •   ST205   /   3S-GTE',
    '#bbc3c6',
    '#1d2731',
    'bold 47px monospace',
    640,
    96,
  )
  const high = decal('12V    +  −', '#101418', '#efefef', 'bold 83px Arial')
  const fuse = decal('FUSE  &  RELAY', '#1b1e23', '#909397', 'bold 75px Arial')
  const oil = decal('OIL', '#16171a', '#e3dbb9', 'bold 128px Arial')
  const power = decal('POWER STEERING', '#22262a', '#d6d9d8', 'bold 71px Arial')

  function clampHose(p: XYZ, r: number, axis: 'X' | 'Z') {
    cyl(aluminium, p, r + 0.0013, 0.012, axis, 24)
    const [x, y, z] = p
    cyl(zinc, [x, y + r + 0.002, z], 0.004, 0.018, axis === 'Z' ? 'X' : 'Z', 8)
  }
  function warningCap(x: number, y: number, z: number) {
    cyl(rubber, [x, y - 0.011, z], 0.022, 0.022)
    cyl(aluminium, [x, y, z], 0.025, 0.008, 'Y', 24)
    box(aluminium, [x, y, z], [0.026, 0.008, 0.065], 0.004).rotation.y = 0.39
    cyl(seal, [x, y + 0.005, z], 0.021, 0.003, 'Y', 24)
    cyl(yellow, [x, y + 0.007, z], 0.018, 0.002, 'Y', 24)
    label(x, y + 0.0085, z, 0.031, 0.012, warning)
  }
  function bay() {
    box(seal, [-1.32, 0.19, 0], [0.987, 0.06, 1.203])
    box(dark, [-0.874, 0.449, 0], [0.045, 0.521, 1.199], 0.01)
    box(paint, [-0.887, 0.706, 0], [0.068, 0.03, 1.181], 0.008)
    label(-0.886, 0.722, 0.311, 0.182, 0.031, serial)
    tube(
      rubber,
      0.012,
      [-0.866, 0.723, -0.589],
      [-0.863, 0.727, -0.224],
      [-0.863, 0.727, 0.29],
      [-0.866, 0.723, 0.587],
    )
    for (const s of [-1, 1]) {
      box(paint, [-1.326, 0.411, 0.587 * s], [0.943, 0.354, 0.045], 0.018)
      box(paint, [-1.257, 0.552, 0.57 * s], [0.661, 0.098, 0.079], 0.022)
      box(seal, [-1.316, 0.376, 0.555 * s], [0.77, 0.253, 0.029], 0.009)
      box(paint, [-1.343, 0.329, 0.468 * s], [0.92, 0.091, 0.087], 0.018)
      const x = -1.239,
        z = s * 0.495
      cyl(paint, [x, 0.477, z], 0.103, 0.337, 'Y', 26, 0.097)
      cyl(paint, [x, 0.642, z], 0.102, 0.018, 'Y', 28, 0.092)
      ring(paint, [x, 0.648, z], 0.087, 0.006)
      cyl(brace, [x, 0.655, z], 0.081, 0.011, 'Y', 24)
      ring(brace, [x, 0.662, z], 0.073, 0.004)
      cyl(iron, [x, 0.664, z], 0.048, 0.011, 'Y', 24)
      cyl(rubber, [x, 0.671, z], 0.033, 0.009, 'Y', 24)
      cyl(chrome, [x, 0.68, z], 0.013, 0.009, 'Y', 6)
      for (let i = 0; i < 3; i++) {
        const a = ((i * 2) / 3 + 0.15) * PI
        stud(x + 0.063 * Math.cos(a), 0.664, z + 0.063 * s * Math.sin(a))
      }
      for (let i = 0; i < 3; i++) {
        tube(
          iron,
          0.003,
          [-1.614, 0.395, 0.542 * s],
          [-1.473, 0.541, 0.513 * s],
          [-1.346, 0.592, (0.535 + 0.011 * i) * s],
          [-1.242, 0.59, (0.561 + 0.012 * i) * s],
          [-1.094, 0.63, (0.503 + 0.017 * i) * s],
          [-0.962, 0.591, 0.448 * s],
          [-0.915, 0.602 + 0.012 * i, 0.12 * s],
        )
      }
      tube(
        rubber,
        0.017,
        [-1.717, 0.49, 0.537 * s],
        [-1.515, 0.599, 0.548 * s],
        [-1.261, 0.62, 0.582 * s],
        [-1.058, 0.634, 0.571 * s],
        [-0.939, 0.624, 0.409 * s],
        [-0.906, 0.591, 0.039 * s],
      )
      // ST205 brace loops around the intercooler and ties both turrets to the firewall.
      tube(
        brace,
        0.014,
        [-1.244, 0.659, 0.441 * s],
        [-1.19, 0.671, 0.373 * s],
        [-1.053, 0.694, 0.289 * s],
        [-1.018, 0.699, 0.206 * s],
        [-1.014, 0.702, 0.114 * s],
        [-1.014, 0.702, 0],
      )
      tube(
        brace,
        0.014,
        [-1.211, 0.659, 0.449 * s],
        [-1.146, 0.67, 0.422 * s],
        [-1.013, 0.697, 0.365 * s],
        [-0.951, 0.71, 0.249 * s],
        [-0.911, 0.717, 0.099 * s],
      )
      box(brace, [-0.914, 0.713, 0.098 * s], [0.056, 0.016, 0.072], 0.006)
      stud(-0.91, 0.722, 0.09 * s)
      box(brace, [-1.16, 0.675, 0.369 * s], [0.037, 0.009, 0.082], 0.004).rotation.y = s * 0.44
      for (const d of [-1, 1]) stud(-1.16 + 0.01 * d, 0.68, s * (0.365 - 0.018 * d), 0.005)
    }
  }
  function drivetrain() {
    box(iron, [-1.293, 0.372, -0.106], [0.212, 0.283, 0.427], 0.033)
    box(alloy, [-1.302, 0.507, -0.106], [0.291, 0.142, 0.463], 0.029)
    box(dark, [-1.297, 0.583, -0.103], [0.277, 0.018, 0.477], 0.008)
    for (const x of [-1.371, -1.229]) {
      box(manifold, [x, 0.598, -0.103], [0.134, 0.052, 0.474], 0.023)
      for (let i = 0; i < 4; i++) {
        box(alloy, [x - 0.021 + i * 0.015, 0.626, -0.107], [0.007, 0.007, 0.412], 0.002)
      }
      cyl(bodywork, [x, 0.553, -0.346], 0.073, 0.034, 'Z', 24)
      cyl(plastic, [x, 0.553, -0.364], 0.066, 0.006, 'Z', 24)
      cyl(iron, [x, 0.553, -0.369], 0.024, 0.005, 'Z', 12)
    }
    box(rubber, [-1.305, 0.461, -0.341], [0.201, 0.237, 0.042], 0.013)
    box(bodywork, [-1.303, 0.55, -0.342], [0.139, 0.106, 0.042], 0.006)
    for (const x of [-1.418, -1.178])
      for (const z of [-0.301, -0.253, 0.096]) stud(x, 0.616, z, 0.005)
    cap(-1.23, 0.646, -0.292, 0.031, rubber)
    box(rubber, [-1.23, 0.656, -0.292], [0.025, 0.011, 0.057], 0.004)
    label(-1.23, 0.6617, -0.292, 0.028, 0.013, oil)
    tube(zinc, 0.004, [-1.404, 0.318, -0.222], [-1.451, 0.493, -0.221], [-1.432, 0.603, -0.232])
    cyl(yellow, [-1.432, 0.611, -0.232], 0.008, 0.02)
    ring(yellow, [-1.432, 0.633, -0.232], 0.014, 0.0043, 'X')
    // Transaxle and distributor are on the passenger side.
    cyl(manifold, [-1.336, 0.372, 0.159], 0.137, 0.124, 'Z', 24)
    box(alloy, [-1.291, 0.359, 0.283], [0.29, 0.21, 0.233], 0.054)
    for (let i = 0; i < 5; i++)
      box(iron, [-1.291, 0.374, 0.212 + 0.036 * i], [0.281, 0.192, 0.013], 0.005)
    cyl(iron, [-1.246, 0.574, 0.144], 0.053, 0.073, 'Z', 20)
    cyl(rubber, [-1.246, 0.574, 0.2], 0.054, 0.052, 'Z', 20)
    for (let i = 0; i < 4; i++) {
      const k = (i / 4) * 2 * PI
      const x = -1.246 + 0.031 * Math.cos(k),
        y = 0.574 + 0.031 * Math.sin(k)
      cyl(plastic, [x, y, 0.237], 0.011, 0.043, 'Z')
      tube(
        rubber,
        0.005,
        [x, y, 0.257],
        [x + 0.035, 0.608, 0.268],
        [x + 0.012, 0.63, 0.248 + 0.009 * i],
        [-1.304 + 0.011 * i, 0.61, 0.193],
        [-1.306, 0.599, -0.08 * i],
      )
    }
    // Alternator and drive belt.
    const x = -1.51,
      y = 0.519
    cyl(iron, [x, y, -0.303], 0.074, 0.126, 'Z', 24)
    cyl(copper, [x, y, -0.302], 0.076, 0.09, 'Z', 24)
    for (const z of [-0.366, -0.241, -0.308]) cyl(alloy, [x, y, z], 0.081, 0.019, 'Z', 24)
    for (let i = 0; i < 20; i++) {
      const a = (i * PI) / 10
      box(
        alloy,
        [x + 0.077 * Math.cos(a), y + 0.077 * Math.sin(a), -0.303],
        [0.008, 0.01, 0.126],
        0.003,
      ).rotation.z = a
    }
    cyl(dark, [x, y, -0.39], 0.031, 0.035, 'Z', 24)
    cyl(zinc, [x, y, -0.409], 0.015, 0.01, 'Z', 6)
    for (const d of [-1, 1])
      box(rubber, [x + 0.066 + 0.032 * d, y - 0.079, -0.39], [0.008, 0.214, 0.025]).rotation.z = 0.699
    tube(
      rubber,
      0.009,
      [-1.529, 0.56, -0.235],
      [-1.497, 0.576, -0.219],
      [-1.442, 0.586, -0.187],
      [-1.412, 0.576, -0.098],
    )
  }
  function induction() {
    cyl(alloy, [-1.083, 0.553, -0.078], 0.058, 0.441, 'Z', 22)
    for (let i = 0; i < 4; i++) {
      const z = -0.234 + 0.088 * i
      tube(
        manifold,
        0.024,
        [-1.108, 0.551, z],
        [-1.071, 0.511, z],
        [-1.085, 0.463, z],
        [-1.207, 0.48, z],
      )
      cyl(plastic, [-1.15, 0.533, z], 0.014, 0.053)
      box(iron, [-1.153, 0.554, z], [0.024, 0.011, 0.029], 0.003)
      tube(
        hot,
        0.021,
        [-1.409, 0.521, z],
        [-1.484, 0.51, z],
        [-1.514, 0.473, z * 0.7],
        [-1.538, 0.458, -0.084],
      )
    }
    cyl(zinc, [-1.148, 0.561, -0.095], 0.009, 0.399, 'Z')
    for (let i = 0; i < 3; i++) {
      tube(
        rubber,
        0.007,
        [-1.066, 0.582, -0.157 + 0.049 * i],
        [-0.99, 0.638, -0.162 + 0.049 * i],
        [-0.957, 0.656, -0.11 + 0.042 * i],
        [-0.927, 0.602, 0.237 + 0.028 * i],
      )
    }
    cyl(hot, [-1.55, 0.423, -0.061], 0.086, 0.13, 'Z', 24)
    ring(hot, [-1.55, 0.423, -0.084], 0.071, 0.029, 'Z')
    cyl(iron, [-1.55, 0.423, 0.049], 0.046, 0.143, 'Z')
    cyl(aluminium, [-1.55, 0.423, 0.115], 0.082, 0.053, 'Z', 24, 0.059)
    ring(alloy, [-1.55, 0.423, 0.113], 0.061, 0.032, 'Z')
    cyl(zinc, [-1.593, 0.477, 0.202], 0.024, 0.068, 'Z')
    tube(
      zinc,
      0.004,
      [-1.593, 0.477, 0.177],
      [-1.611, 0.494, 0.173],
      [-1.625, 0.489, 0.133],
      [-1.626, 0.466, 0.11],
    )
    const surf = (u: number, v: number) => {
      const q = u * 2 - 1
      return V(
        -1.46 - 0.201 * v,
        0.574 - 0.008 * q * q - 0.136 * v ** 3.9 + 0.012 * Math.sin(PI * v),
        -0.076 + q * (0.133 - 0.028 * v * v),
      )
    }
    patch(body, 'Folded heat shield', shield, 27, 20, surf)
    for (const u of [0, 1]) {
      patch(body, 'Rolled heat shield', shield, 18, 4, (t, v) =>
        surf(u, t).add(V(0, -0.048 * v, (u - 0.5) * 0.008 * v)),
      )
      const v = surf(0.106 + u * 0.788, 0.197)
      stud(v.x, v.y, v.z)
    }
    for (const a of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      const pts = Array.from({ length: 10 }, (_, i) => surf(a, 0.13 + 0.075 * i))
      trace(body, shield.name, shield, 0.0038, pts)
    }
    // The short outlet rises directly into the water-cooled core.
    tube(
      alloy,
      0.031,
      [-1.588, 0.423, 0.115],
      [-1.578, 0.511, 0.108],
      [-1.547, 0.577, 0.095],
      [-1.503, 0.615, 0.091],
      [-1.472, 0.615, 0.091],
    )
    cyl(rubber, [-1.488, 0.615, 0.091], 0.04, 0.078, 'X', 24)
    for (const x of [-1.515, -1.466]) clampHose([x, 0.615, 0.091], 0.04, 'X')
  }
  function chargeCooler() {
    // The narrow cast ends gather air from the turbo and deliver it to the
    // throttle. Both water fittings and the filler cap sit on the left.
    const x = -1.289,
      z = -0.021,
      top = 0.662
    const casting = finish('3S-GTE • water-to-air intercooler', 0x1a1d21, 0.34, 0.415)
    box(casting, [x, 0.617, z], [0.235, 0.09, 0.398], 0.009)
    for (const s of [-1, 1]) {
      const mouth = s === -1 ? 0.091 : -0.093
      const cx = x + s * 0.12
      const side = (a: number, v: number) => {
        const power = (t: number) => Math.sign(t) * Math.abs(t) ** mix(0.274, 1, v)
        return V(
          cx + 0.068 * s * v,
          0.617 + mix(0.041, 0.034, v) * power(Math.sin(a)),
          mix(z, mouth, v) + mix(0.195, 0.034, v) * power(Math.cos(a)),
        )
      }
      patch(body, 'End tank', casting, 44, 12, (u, v) => side(u * 2 * PI, v), s > 0)
      cyl(casting, [cx + s * 0.073, 0.617, mouth], 0.037, 0.018, 'X', 24)
      box(casting, [cx, 0.617, z], [0.013, 0.095, 0.406], 0.004)
      for (let i = 0; i < 11; i++) {
        box(iron, [cx, 0.664, z - 0.181 + 0.036 * i], [0.017, 0.004, 0.01], 0.001)
      }
      box(casting, [x, 0.617, z + s * 0.197], [0.22, 0.098, 0.018], 0.004)
      for (const t of [-1, 1]) {
        const xx = x + t * 0.085,
          zz = z + s * 0.211
        box(bodywork, [xx, 0.606, zz], [0.046, 0.013, 0.057], 0.005)
        stud(xx, 0.615, zz + 0.009 * s, 0.008)
      }
    }
    // Silver ribs, lettering and manufacturer's mark are separate from
    // the textured charcoal castings. All artwork is drawn in local UVs.
    for (let i = 0; i < 9; i++) {
      const xx = x - 0.094 + i * 0.0235
      const start = -0.15
      const end = i === 0 || i === 8 ? 0.159 : i < 5 ? -0.129 : 0.083
      box(casting, [xx, top + 0.0012, (end + start) / 2], [0.007, 0.004, end - start], 0.0015)
      box(aluminium, [xx, top + 0.0034, (end + start) / 2], [0.0035, 0.001, end - start - 0.004])
    }
    const badge = finish('TWIN ENTRY TURBO', 0xffffff, 0.22, 0.41)
    badge.map = tex(1024, 260, (c) => {
      c.fillStyle = '#181b20'
      c.fillRect(0, 0, 1024, 260)
      c.fillStyle = '#d3d5d2'
      c.font = 'italic 900 109px Arial'
      c.textAlign = 'center'
      c.fillText('TWIN ENTRY TURBO', 512, 116, 966)
      c.fillRect(30, 134, 962, 6)
      c.font = 'bold 79px Arial'
      c.fillText('C E R A M I C S   P O W E R', 512, 228, 950)
    })
    label(x - 0.048, top + 0.0008, 0.013, 0.266, 0.07, badge)
    const toyota = decal('TOYOTA', '#161a1d', '#d2d1c9', '900 127px Arial')
    patch(body, 'Cast TOYOTA lettering', toyota, 1, 1, (u, v) =>
      V(x + (u - 0.5) * 0.154, top + 0.0008, -0.178 - (v - 0.5) * 0.035),
    )
    function ellipse(cx: number, cz: number, w: number, h: number) {
      const pts = Array.from({ length: 32 }, (_, i) =>
        V(cx + h * Math.sin((PI * i) / 16), top + 0.0021, cz + w * Math.cos((PI * i) / 16)),
      )
      trace(body, logo.name, logo, 0.0019, pts, 6, true, 32)
    }
    ellipse(x + 0.042, 0.123, 0.034, 0.024)
    ellipse(x + 0.042, 0.123, 0.008, 0.023)
    ellipse(x + 0.051, 0.123, 0.029, 0.009)
    cyl(rubber, [-1.083, 0.617, -0.093], 0.039, 0.068, 'X')
    for (const xx of [-1.103, -1.064]) clampHose([xx, 0.617, -0.093], 0.039, 'X')
    tube(
      alloy,
      0.036,
      [-1.083, 0.617, -0.093],
      [-1.037, 0.615, -0.093],
      [-1.026, 0.569, -0.089],
      [-1.082, 0.554, -0.086],
    )
    tube(casting, 0.02, [-1.356, 0.631, -0.197], [-1.379, 0.636, -0.229], [-1.397, 0.636, -0.263])
    warningCap(-1.396, 0.654, -0.269)
    tube(
      rubber,
      0.014,
      [-1.411, 0.616, -0.283],
      [-1.426, 0.633, -0.338],
      [-1.532, 0.602, -0.407],
      [-1.666, 0.473, -0.413],
      [-1.765, 0.369, -0.338],
    )
    tube(
      rubber,
      0.015,
      [-1.169, 0.627, -0.206],
      [-1.129, 0.633, -0.252],
      [-1.158, 0.624, -0.329],
      [-1.366, 0.583, -0.406],
      [-1.571, 0.413, -0.445],
    )
    tube(
      rubber,
      0.007,
      [-1.397, 0.64, -0.283],
      [-1.456, 0.636, -0.308],
      [-1.531, 0.608, -0.337],
      [-1.642, 0.577, -0.254],
      [-1.712, 0.581, -0.215],
    )
    tube(
      rubber,
      0.012,
      [-1.14, 0.615, 0.123],
      [-1.129, 0.652, 0.185],
      [-1.284, 0.631, 0.236],
      [-1.408, 0.612, 0.258],
      [-1.511, 0.453, 0.239],
    )
  }
  function airAndWater() {
    const x = -1.128,
      z = 0.386
    box(dark, [x, 0.463, z], [0.266, 0.213, 0.238], 0.035)
    box(seal, [x, 0.545, z], [0.278, 0.019, 0.249], 0.009)
    box(fins, [x, 0.581, z], [0.264, 0.069, 0.24], 0.018)
    for (let i = 0; i < 10; i++) {
      box(fins, [x - 0.104 + 0.023 * i, 0.615, z], [0.012, 0.01, 0.208], 0.003)
    }
    for (const d of [-1, 1]) {
      box(iron, [x + d * 0.079, 0.551, z - 0.116], [0.024, 0.041, 0.011], 0.004)
      box(iron, [x + d * 0.079, 0.551, z + 0.116], [0.024, 0.041, 0.011], 0.004)
    }
    tube(
      fins,
      0.044,
      [-1.2, 0.548, 0.314],
      [-1.252, 0.536, 0.277],
      [-1.331, 0.508, 0.242],
      [-1.425, 0.497, 0.223],
      [-1.488, 0.439, 0.215],
      [-1.548, 0.424, 0.201],
      [-1.55, 0.424, 0.155],
    )
    const bellows = new T.CatmullRomCurve3([
      V(-1.271, 0.528, 0.27),
      V(-1.337, 0.508, 0.241),
      V(-1.418, 0.497, 0.222),
      V(-1.486, 0.44, 0.216),
    ])
    for (let i = 0; i < 18; i++) {
      const t = i / 17
      const p = bellows.getPoint(t)
      const rib = ring(i === 0 || i === 17 ? aluminium : rubber, [p.x, p.y, p.z], 0.044, 0.0038, 'Z')
      rib.quaternion.setFromUnitVectors(V(0, 0, 1), bellows.getTangent(t))
    }
    cyl(iron, [-1.351, 0.559, 0.237], 0.028, 0.05)
    cyl(alloy, [-1.351, 0.588, 0.237], 0.033, 0.017)
    cyl(plastic, [-1.351, 0.601, 0.237], 0.023, 0.01)
    tube(
      rubber,
      0.008,
      [-1.351, 0.604, 0.237],
      [-1.412, 0.605, 0.235],
      [-1.483, 0.574, 0.214],
      [-1.55, 0.495, 0.161],
    )
    // Downflow radiator, mounting straps and expansion tank.
    box(seal, [-1.742, 0.389, 0], [0.047, 0.325, 0.841], 0.01)
    for (let i = 0; i < 27; i++) {
      box(iron, [-1.767, 0.24 + 0.011 * i, 0], [0.004, 0.003, 0.801])
    }
    for (const sign of [-1, 1]) {
      cyl(fins, [-1.708, 0.393, 0.173 * sign], 0.145, 0.028, 'X', 32)
      ring(iron, [-1.689, 0.393, 0.173 * sign], 0.14, 0.005, 'X')
      cyl(plastic, [-1.685, 0.393, 0.173 * sign], 0.044, 0.03, 'X')
      for (let k = 0; k < 6; k++) {
        const a = (k * PI) / 3
        box(
          rubber,
          [-1.689, 0.393 + 0.087 * Math.cos(a), 0.173 * sign + 0.087 * Math.sin(a)],
          [0.013, 0.098, 0.028],
          0.004,
        ).rotation.x = a
      }
    }
    box(bodywork, [-1.735, 0.565, 0], [0.047, 0.048, 0.858], 0.009)
    box(paint, [-1.787, 0.569, 0], [0.052, 0.036, 1.032], 0.008)
    for (const s of [-1, 1]) {
      box(brace, [-1.755, 0.586, 0.287 * s], [0.082, 0.012, 0.049], 0.004)
      stud(-1.783, 0.594, 0.287 * s)
      stud(-1.783, 0.587, 0.44 * s)
      stud(-1.783, 0.587, 0.154 * s)
      cyl(rubber, [-1.786, 0.589, 0.396 * s], 0.017, 0.013)
    }
    box(iron, [-1.787, 0.589, 0], [0.054, 0.009, 0.089], 0.003)
    box(seal, [-1.784, 0.594, 0], [0.028, 0.003, 0.044], 0.001)
    tube(
      iron,
      0.004,
      [-1.794, 0.59, -0.014],
      [-1.794, 0.605, -0.006],
      [-1.795, 0.606, 0.01],
      [-1.794, 0.59, 0.022],
    )
    warningCap(-1.728, 0.609, -0.216)
    label(-1.786, 0.588, -0.201, 0.073, 0.021, warning)
    tube(
      rubber,
      0.023,
      [-1.735, 0.555, 0.113],
      [-1.697, 0.555, 0.135],
      [-1.625, 0.55, 0.175],
      [-1.553, 0.552, 0.165],
      [-1.493, 0.552, 0.177],
      [-1.371, 0.527, 0.145],
    )
    clampHose([-1.624, 0.55, 0.175], 0.023, 'X')
    tube(
      rubber,
      0.009,
      [-1.731, 0.6, -0.19],
      [-1.704, 0.597, -0.112],
      [-1.712, 0.594, -0.011],
      [-1.707, 0.574, 0.243],
      [-1.639, 0.568, 0.289],
      [-1.556, 0.526, 0.302],
    )
    box(tank, [-1.676, 0.468, -0.32], [0.073, 0.16, 0.111], 0.022)
    cap(-1.678, 0.556, -0.329, 0.025)
  }
  function electrical() {
    const x = -1.553,
      z = 0.408
    box(seal, [x, 0.408, z], [0.199, 0.216, 0.253], 0.01)
    box(plastic, [x, 0.523, z], [0.207, 0.039, 0.262], 0.008)
    for (const s of [-1, 1]) {
      box(bodywork, [x, 0.544, z + 0.06 * s], [0.185, 0.014, 0.114], 0.005)
      for (let i = 0; i < 3; i++)
        cyl(relay, [x + 0.047, 0.554, z + s * (0.025 + 0.031 * i)], 0.011, 0.008, 'Y', 12)
    }
    box(brace, [x, 0.56, z], [0.238, 0.013, 0.024], 0.004)
    for (const d of [-1, 1]) {
      stud(x + 0.109 * d, 0.566, z)
      cyl(iron, [x + 0.109 * d, 0.498, z], 0.004, 0.155)
      cyl(zinc, [x - 0.056, 0.562, z + d * 0.094], 0.015, 0.023)
      tube(
        rubber,
        0.011,
        [x - 0.058, 0.567, z + d * 0.094],
        [x - 0.043, 0.569, z + d * 0.133],
        [x + 0.059, 0.523, z + d * 0.139],
        [x + 0.117, 0.405, z + d * 0.13],
      )
    }
    label(x - 0.01, 0.552, z + 0.061, 0.071, 0.021, high)
    label(x - 0.009, 0.552, z - 0.072, 0.074, 0.021, warning)
    box(red, [x - 0.054, 0.577, z - 0.095], [0.055, 0.031, 0.059], 0.009)
    box(red, [x - 0.054, 0.571, z - 0.13], [0.033, 0.021, 0.044], 0.006)
    for (const angle of [0, PI / 2])
      box(red, [x - 0.054, 0.594, z - 0.095], [0.004, 0.005, 0.023]).rotation.y = angle
    box(fins, [-1.431, 0.529, 0.414], [0.077, 0.11, 0.232], 0.012)
    box(relay, [-1.431, 0.588, 0.414], [0.083, 0.021, 0.235], 0.008)
    label(-1.431, 0.599, 0.417, 0.123, 0.029, fuse)
    for (let i = 0; i < 5; i++) {
      box(plastic, [-1.367, 0.514, 0.323 + 0.033 * i], [0.036, 0.09, 0.028], 0.005)
      tube(
        i === 2 ? red : rubber,
        0.003,
        [-1.368, 0.549, 0.323 + 0.033 * i],
        [-1.329, 0.572, 0.306 + 0.031 * i],
        [-1.28, 0.529, 0.313 + 0.013 * i],
        [-1.221, 0.451, 0.314],
      )
    }
    box(bodywork, [-1.692, 0.482, 0.419], [0.071, 0.144, 0.227], 0.011)
    box(fins, [-1.698, 0.56, 0.43], [0.073, 0.022, 0.223], 0.005)
    for (let i = 0; i < 13; i++)
      box(fins, [-1.703, 0.574, 0.33 + 0.0165 * i], [0.048, 0.006, 0.007], 0.002)
  }
  function hydraulics() {
    cyl(fins, [-0.956, 0.544, -0.447], 0.093, 0.093, 'X', 26)
    cyl(alloy, [-1.026, 0.539, -0.447], 0.027, 0.12, 'X')
    box(tank, [-1.022, 0.608, -0.447], [0.106, 0.092, 0.091], 0.02)
    box(tank, [-1.022, 0.629, -0.447], [0.109, 0.008, 0.094], 0.003)
    cap(-1.022, 0.668, -0.449, 0.036)
    ring(yellow, [-1.022, 0.675, -0.449], 0.022, 0.0017)
    for (let i = 0; i < 4; i++) {
      tube(
        zinc,
        0.003,
        [-1.024, 0.53, -0.433 - 0.008 * i],
        [-1.059, 0.571, -0.365 - 0.011 * i],
        [-1.118, 0.554, -0.347 - 0.009 * i],
        [-1.182, 0.412, -0.362 - 0.008 * i],
      )
    }
    cyl(iron, [-1.419, 0.494, -0.464], 0.056, 0.128, 'Y', 24)
    ring(aluminium, [-1.419, 0.555, -0.464], 0.055, 0.005)
    cap(-1.419, 0.579, -0.464, 0.045, bodywork)
    label(-1.419, 0.588, -0.464, 0.066, 0.017, power)
    tube(
      rubber,
      0.014,
      [-1.39, 0.51, -0.433],
      [-1.376, 0.542, -0.412],
      [-1.359, 0.534, -0.395],
      [-1.319, 0.441, -0.379],
    )
    tube(
      zinc,
      0.006,
      [-1.428, 0.523, -0.509],
      [-1.469, 0.52, -0.519],
      [-1.491, 0.449, -0.488],
      [-1.421, 0.35, -0.412],
    )
    box(tank, [-1.618, 0.432, -0.492], [0.152, 0.213, 0.112], 0.023)
    box(tank, [-1.607, 0.488, -0.494], [0.148, 0.012, 0.121], 0.006)
    cyl(tank, [-1.601, 0.553, -0.486], 0.039, 0.054, 'Y', 20)
    cap(-1.601, 0.588, -0.486, 0.043, plastic)
    box(plastic, [-1.601, 0.597, -0.514], [0.021, 0.008, 0.054], 0.003)
    box(iron, [-1.526, 0.312, -0.511], [0.122, 0.101, 0.107], 0.02)
    for (const s of [-1, 1]) {
      box(plastic, [-0.962, 0.52, s * 0.259], [0.076, 0.113, 0.119], 0.011)
      for (let j = 0; j < 3; j++) {
        const z = s * (0.235 + 0.028 * j)
        box(manifold, [-0.964, 0.58, z], [0.043, 0.018, 0.023], 0.003)
        tube(
          rubber,
          0.006,
          [-0.965, 0.591, z],
          [-0.971, 0.615, z],
          [-0.962, 0.645, z + 0.063 * s],
          [-0.96, 0.592, z + 0.112 * s],
        )
      }
    }
  }
  function loom() {
    // Convoluted split loom and clips leading to the diagnostic connector.
    const path = new T.CatmullRomCurve3([
      V(-1.096, 0.591, 0.097),
      V(-1.038, 0.627, 0.15),
      V(-1.032, 0.639, 0.202),
      V(-0.964, 0.64, 0.257),
      V(-0.927, 0.647, 0.328),
      V(-0.914, 0.518, 0.444),
    ])
    add(body, 'Engine harness', new T.TubeGeometry(path, 34, 0.014, 9), rubber)
    for (let i = 0; i < 53; i++) {
      const p = path.getPoint(i / 52)
      const rib = ring(i % 21 === 10 ? iron : fins, [p.x, p.y, p.z], 0.0138, 0.0028, 'Z')
      rib.quaternion.setFromUnitVectors(V(0, 0, 1), path.getTangent(i / 52))
    }
    box(iron, [-1.038, 0.611, 0.233], [0.071, 0.076, 0.048], 0.006)
    box(plastic, [-1.038, 0.656, 0.233], [0.075, 0.024, 0.053], 0.004)
    label(
      -1.038,
      0.6685,
      0.233,
      0.044,
      0.018,
      decal('DIAGNOSIS', '#1b1e23', '#cccacb', 'bold 70px Arial'),
    )
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const xx = -1.515 + 0.173 * i
        const yy = 0.538 + 0.067 * (1 - ((i - 1.5) / 4) ** 2) + i * 0.013
        box(iron, [xx, yy, 0.567 * side], [0.018, 0.037, 0.052], 0.005)
      }
      tube(
        aluminium,
        0.005,
        [-1.59, 0.488, side * 0.559],
        [-1.461, 0.585, side * 0.533],
        [-1.364, 0.63, side * 0.527],
        [-1.311, 0.629, side * 0.478],
        [-1.28, 0.509, side * 0.437],
      )
      tube(
        rubber,
        0.009,
        [-1.469, 0.48, side * 0.535],
        [-1.437, 0.594, side * 0.549],
        [-1.363, 0.608, side * 0.488],
        [-1.362, 0.589, side * 0.408],
        [-1.314, 0.498, side * 0.383],
      )
    }
    for (const q of [-1, 1]) {
      const z = -0.229 + 0.017 * q
      tube(
        iron,
        0.005,
        [-1.034, 0.568, z],
        [-1.007, 0.624, z],
        [-1.052, 0.633, z],
        [-1.136, 0.64, z],
        [-1.201, 0.608, z],
      )
      cyl(zinc, [-1.099, 0.636, z], 0.008, 0.036, 'X', 6)
    }
    const diag = finish('Ignition chart', 0xffffff, 0.13, 0.5)
    diag.map = tex(256, 128, (c) => {
      c.fillStyle = '#e4e1ce'
      c.fillRect(0, 0, 256, 128)
      c.fillStyle = '#312e2a'
      c.font = 'bold 29px Arial'
      c.fillText('3S-GTE', 6, 29)
      c.fillRect(7, 36, 241, 5)
      for (let i = 0; i < 8; i++) {
        c.fillRect(7, 48 + i * 9, 113 - i * 3, 4)
        c.fillRect(128, 48 + i * 9, 105 - (i % 3) * 7, 4)
      }
    })
    label(-1.786, 0.588, 0.203, 0.07, 0.032, diag)
  }
  loom()
  bay()
  drivetrain()
  induction()
  chargeCooler()
  airAndWater()
  electrical()
  hydraulics()
}
