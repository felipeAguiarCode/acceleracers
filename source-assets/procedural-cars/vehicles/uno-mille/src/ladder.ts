import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mat, tex, PI, trace, patch, type Finish } from './geometry'
import type { Style } from './car'

const BARS = [0.095, 1.146]
const SIDES = [-1, 1]
const SPACING = 0.288
const STAGES = [
  { x0: -1.18, x1: 1.414, z: 0.245, y: 1.586, first: -1.034 },
  { x0: -1.152, x1: 1.462, z: 0.208, y: 1.685, first: -0.985 },
]

function block(
  g: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  r = 0,
) {
  const geo = r ? new RoundedBoxGeometry(dx, dy, dz, 1, r) : new T.BoxGeometry(dx, dy, dz)
  return add(g, m.name || 'Rack', geo, m, x, y, z)
}
function drum(
  g: T.Group,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  axis: 'x' | 'y' | 'z' = 'z',
  n = 12,
  top = r,
) {
  const part = add(g, m.name || 'Insert', new T.CylinderGeometry(top, r, h, n), m, x, y, z)
  if (axis === 'z') part.rotation.x = PI / 2
  if (axis === 'x') part.rotation.z = -PI / 2
  return part
}

function finishes(f: Finish) {
  const list = {
    rail: mat(0xff5508, 0.11, 0.316),
    flange: mat(0xff7821, 0.16, 0.33),
    strap: mat(0x1252cd, 0.05, 0.49),
    yarn: mat(0x8ac9fd, 0.08, 0.48),
    line: mat(0xffca51, 0.01, 0.6),
    tread: mat(0x232830, 0.14, 0.49),
    bolt: mat(0x959fa9, 0.63, 0.305),
    alloy: mat(0xd7dee5, 0.714, 0.29),
    pad: mat(0x4c545c, 0.31, 0.44),
    reflector: mat(0xed2026, 0.19, 0.23),
    satin: mat(0xe3e7e9, 0.27, 0.31),
    blue: mat(0x0a40a0, 0.22, 0.39),
    amber: mat(0xff7c04, 0.28, 0.184),
    flash: mat(0xffc33e, 0.36, 0.198),
    label: mat(0xfbfaf7, 0.05, 0.404),
    hazard: mat(0xffde43, 0.04, 0.39),
  }
  for (const [k, m] of Object.entries(list)) m.name = 'Escada • ' + k
  list.amber.emissive.setHex(0xac3400)
  list.amber.emissiveIntensity = 0.46
  list.flash.emissive.setHex(0xffd069)
  list.flash.emissiveIntensity = 3.4
  list.flash.emissiveMap = tex(768, 128, (c) => {
    const strip = c.createLinearGradient(0, 0, 0, 128)
    strip.addColorStop(0, '#fe4500')
    strip.addColorStop(0.25, '#ff9b28')
    strip.addColorStop(0.5, '#ffb344')
    strip.addColorStop(0.75, '#ff9b28')
    strip.addColorStop(1, '#fe4500')
    c.fillStyle = strip
    c.fillRect(0, 0, 768, 128)
    for (let i = 0; i < 12; i++) {
      const star = c.createRadialGradient(i * 64 + 32, 64, 1, i * 64 + 32, 64, 32)
      star.addColorStop(0, '#fffac8')
      star.addColorStop(1, 'rgba(255,227,135,0)')
      c.fillStyle = star
      c.fillRect(i * 64, 32, 64, 64)
    }
  })
  list.rail.map = tex(64, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128)
    g.addColorStop(0, '#b7b7b7')
    g.addColorStop(0.06, '#f3f3f3')
    g.addColorStop(0.25, '#fff')
    g.addColorStop(0.86, '#f1f1f1')
    g.addColorStop(1, '#c6c6c6')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 128)
  })
  list.label.map = tex(768, 160, (c) => {
    c.fillStyle = '#f7fafc'
    c.fillRect(0, 0, 768, 160)
    c.fillStyle = '#0e2754'
    c.fillRect(0, 0, 768, 146)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#f5690b', '#ffab18', '#fff'][i]
      c.beginPath()
      const x = 18 + 46 * i
      c.moveTo(x, 122)
      c.lineTo(x + 40, 27)
      c.lineTo(x + 76, 27)
      c.lineTo(x + 36, 122)
      c.closePath()
      c.fill()
    }
    c.fillStyle = 'white'
    c.font = 'italic 900 112px Arial, sans-serif'
    c.fillText('ALTURA', 221, 115, 492)
  })
  list.hazard.map = tex(420, 160, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 420, 160)
    c.fillStyle = '#111'
    c.beginPath()
    c.moveTo(76, 10)
    c.lineTo(7, 142)
    c.lineTo(145, 142)
    c.fill()
    c.fillStyle = '#ffd400'
    c.beginPath()
    c.moveTo(76, 29)
    c.lineTo(22, 132)
    c.lineTo(130, 132)
    c.fill()
    c.fillStyle = '#111'
    c.beginPath()
    c.moveTo(76, 57)
    c.lineTo(58, 95)
    c.lineTo(77, 90)
    c.lineTo(72, 125)
    c.lineTo(96, 77)
    c.lineTo(76, 80)
    c.lineTo(91, 57)
    c.fill()
    c.fillStyle = '#171717'
    c.fillRect(153, 14, 255, 34)
    for (let i = 0; i < 6; i++) c.fillRect(153, 59 + i * 15, i === 5 ? 181 : 255, 6)
  })
  return { ...list, seal: f.seal, black: f.dark }
}
type Palette = ReturnType<typeof finishes>

function rack(g: T.Group, m: Palette) {
  for (const x of BARS) {
    block(g, m.tread, x, 1.516, 0, 0.06, 0.035, 1.385, 0.005)
    block(g, m.seal, x, 1.535, 0, 0.049, 0.009, 1.353, 0.004)
    for (const s of SIDES) {
      block(g, m.black, x, 1.517, s * 0.691, 0.066, 0.044, 0.042, 0.006)
      block(g, m.seal, x, 1.402, s * 0.647, 0.125, 0.019, 0.054, 0.005)
      block(g, m.black, x, 1.453, s * 0.635, 0.114, 0.112, 0.066, 0.013).rotation.x = -s * 0.236
      block(g, m.pad, x, 1.464, s * 0.649, 0.057, 0.074, 0.034, 0.008).rotation.x = -s * 0.22
      block(g, m.black, x, 1.412, s * 0.675, 0.084, 0.059, 0.008, 0.004).rotation.x = -s * 0.074
      block(g, m.black, x, 1.385, s * 0.666, 0.083, 0.008, 0.024, 0.003)
      block(g, m.seal, x, 1.455, s * 0.669, 0.03, 0.044, 0.012, 0.005)
      drum(g, m.bolt, x, 1.457, s * 0.676, 0.011, 0.012, 'z', 6)
      drum(g, m.seal, x, 1.457, s * 0.683, 0.006, 0.004, 'z', 6)
      for (const t of SIDES) drum(g, m.bolt, x + t * 0.045, 1.484, s * 0.666, 0.005, 0.008, 'z', 6)
    }
  }
}

function ladder(g: T.Group, m: Palette) {
  STAGES.forEach(({ x0, x1, y, z, first }, stage) => {
    const length = x1 - x0,
      center = (x0 + x1) / 2
    for (const s of SIDES) {
      // Channel webs face outward, with the lips turned inward towards the rungs.
      block(g, m.rail, center, y, s * (z + 0.011), length, 0.085, 0.012, 0.002)
      for (const side of SIDES)
        block(g, m.flange, center, y + side * 0.042, s * z, length, 0.008, 0.036, 0.0023)
      block(g, m.black, x1, y, s * z, 0.047, 0.099, 0.041, 0.006)
      block(g, m.reflector, x1 + 0.024, y, s * z, 0.005, 0.074, 0.031, 0.002)
      block(g, m.black, x0, y, s * z, 0.044, 0.098, 0.041, 0.004)
      if (stage === 0) {
        block(g, m.pad, x0 - 0.009, y, s * z, 0.068, 0.075, 0.044, 0.009)
        drum(g, m.alloy, x0 + 0.007, y, s * (z + 0.024), 0.013, 0.005)
        drum(g, m.black, x0 + 0.007, y, s * (z + 0.027), 0.005, 0.005, 'z', 6)
        block(g, m.black, x0 - 0.042, y, s * z, 0.019, 0.105, 0.059, 0.006)
        for (let j = -3; j <= 3; j++)
          block(g, m.tread, x0 - 0.053, y + j * 0.013, s * z, 0.007, 0.006, 0.054)
      } else {
        block(g, m.seal, x0 - 0.024, y, s * z, 0.019, 0.099, 0.05, 0.004)
        for (const edge of SIDES) {
          const end = edge === 1 ? x1 - 0.075 : x0 + 0.085
          block(g, m.reflector, end, y, s * (z + 0.0176), 0.088, 0.045, 0.002)
          for (let i = -1; i <= 1; i++)
            block(g, m.satin, end + 0.027 * i, y, s * (z + 0.019), 0.012, 0.04, 0.001).rotation.z =
              0.45
        }
      }
      for (const [cx, l, mt] of [
        [-0.553, 0.23, m.label],
        [0.55, 0.156, m.hazard],
      ] as const) {
        if ((stage === 0 && mt === m.label) || (stage === 1 && mt === m.hazard)) continue
        patch(
          g,
          'Identification',
          mt,
          1,
          1,
          (u, v) => V(cx + (u - 0.5) * l * s, y + (v - 0.5) * 0.056, s * (z + 0.0176)),
          s < 0,
        )
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = first + i * SPACING
      drum(g, m.alloy, x, y, 0, 0.0164, 2 * (z + 0.013), 'z', 14)
      for (let j = -1; j <= 1; j++)
        block(
          g,
          m.bolt,
          x + j * 0.008,
          y + 0.016 - Math.abs(j) * 0.002,
          0,
          0.0036,
          0.002,
          2 * (z - 0.014),
        )
      for (const s of SIDES) {
        drum(g, m.bolt, x, y, s * (z - 0.007), 0.023, 0.021)
        drum(g, m.bolt, x, y, s * (z + 0.018), 0.0203, 0.005)
        drum(g, m.alloy, x, y, s * (z + 0.021), 0.0168, 0.003)
        drum(g, m.black, x, y, s * (z + 0.0227), 0.0114, 0.001)
      }
    }
  })
  for (const s of SIDES) {
    // Guide shoes on the outer rails hold the fly section in alignment.
    for (const x of [-0.855, 0.84]) {
      block(g, m.bolt, x, 1.631, s * 0.266, 0.041, 0.142, 0.009, 0.004)
      block(g, m.bolt, x, 1.691, s * 0.247, 0.042, 0.023, 0.046, 0.003)
      block(g, m.tread, x, 1.693, s * 0.235, 0.06, 0.04, 0.021, 0.004)
      drum(g, m.alloy, x, 1.583, s * 0.272, 0.009, 0.005, 'z', 6)
      drum(g, m.alloy, x, 1.692, s * 0.272, 0.009, 0.005, 'z', 6)
    }
    // Gravity lock, pivot and return spring.
    block(g, m.bolt, 0.741, 1.635, s * 0.19, 0.036, 0.141, 0.015, 0.005).rotation.z = -0.735
    drum(g, m.bolt, 0.694, 1.586, s * 0.19, 0.026, 0.023)
    drum(g, m.bolt, 0.788, 1.684, s * 0.199, 0.016, 0.044)
    const spring = Array.from({ length: 72 }, (_, i) => {
      const t = i / 71,
        a = t * 10 * PI
      return V(0.813 + 0.063 * t, 1.679 + 0.008 * Math.sin(a), s * (0.209 + 0.008 * Math.cos(a)))
    })
    trace(g, 'Latch spring', m.bolt, 0.0019, spring, 5, false, 74)
    drum(g, m.black, 0.788, 1.684, s * 0.23, 0.011, 0.016, 'z', 6)
    drum(g, m.alloy, 0.788, 1.684, s * 0.24, 0.008, 0.009)
    block(g, m.black, 0.755, 1.721, s * 0.201, 0.114, 0.024, 0.049, 0.006)
  }
}

function rigging(g: T.Group, m: Palette) {
  // The haul line returns around a sheave on the bottom section.
  const x = STAGES[0].first + 7 * SPACING
  drum(g, m.black, x, 1.586, 0, 0.042, 0.019, 'z', 32)
  for (const s of SIDES) {
    drum(g, m.bolt, x, 1.586, s * 0.013, 0.047, 0.006, 'z', 24)
    drum(g, m.alloy, x, 1.586, s * 0.018, 0.017, 0.008)
  }
  trace(
    g,
    'Halyard',
    m.line,
    0.006,
    [
      V(-0.7, 1.682, 0.006),
      V(-0.708, 1.634, 0),
      V(0.72, 1.633, 0),
      V(x, 1.634, 0),
      V(x + 0.047, 1.588, 0),
      V(x, 1.54, 0),
      V(0.77, 1.548, 0),
      V(-0.823, 1.554, 0),
      V(-0.922, 1.603, 0),
      V(-0.963, 1.698, 0.015),
      V(-0.999, 1.697, 0.028),
      V(-1.003, 1.668, 0.048),
      V(-0.94, 1.638, 0.072),
      V(-0.749, 1.66, 0.084),
    ],
    8,
    false,
    98,
  )
  for (let j = 0; j < 3; j++) {
    const ring = add(
      g,
      'Rope knot',
      new T.TorusGeometry(0.021, 0.0058, 7, 16),
      m.line,
      -0.697,
      1.685,
      0.012 * j,
    )
    ring.rotation.y = 0.11
  }
  // Two 38 mm tie-down straps and quick-release cams.
  for (const cx of BARS) {
    const path = [
      [-0.308, 1.514],
      [-0.229, 1.728],
      [-0.221, 1.735],
      [0.221, 1.735],
      [0.229, 1.728],
      [0.308, 1.514],
      [0.308, 1.506],
      [0.293, 1.496],
      [-0.293, 1.496],
      [-0.308, 1.506],
      [-0.308, 1.514],
    ]
    for (let i = 1; i < path.length; i++) {
      const [za, ya] = path[i - 1],
        [zb, yb] = path[i]
      const dz = zb - za,
        dy = yb - ya,
        angle = -Math.atan2(dy, dz),
        len = Math.hypot(dy, dz)
      block(g, m.strap, cx, (ya + yb) / 2, (za + zb) / 2, 0.038, 0.004, len + 0.0019).rotation.x =
        angle
      for (const s of SIDES) {
        const off = 0.0023
        block(
          g,
          m.yarn,
          cx + s * 0.014,
          (ya + yb) / 2 + Math.cos(angle) * off,
          (za + zb) / 2 + Math.sin(angle) * off,
          0.0015,
          0.001,
          len + 0.0008,
        ).rotation.x = angle
      }
    }
    block(g, m.black, cx, 1.739, 0.111, 0.053, 0.01, 0.079, 0.003)
    block(g, m.bolt, cx, 1.748, 0.111, 0.049, 0.012, 0.068, 0.004)
    block(g, m.seal, cx, 1.749, 0.105, 0.037, 0.018, 0.044, 0.003)
    drum(g, m.alloy, cx, 1.75, 0.128, 0.007, 0.061, 'x')
    for (const s of SIDES)
      block(g, m.alloy, cx + s * 0.023, 1.749, 0.083, 0.006, 0.02, 0.068, 0.002)
    drum(g, m.black, cx, 1.751, 0.054, 0.009, 0.057, 'x')
    for (let i = 0; i < 4; i++) block(g, m.pad, cx, 1.758, 0.091 + i * 0.006, 0.034, 0.0018, 0.003)
  }
}
function conduit(g: T.Group, m: Palette) {
  const z = 0.481,
    y = 1.617
  drum(g, m.satin, 0.224, y, z, 0.069, 2.345, 'x', 36)
  const sleeve = mat(0xffffff, 0.07, 0.403)
  sleeve.name = 'Conduit • fibra óptica'
  sleeve.map = tex(1024, 124, (c) => {
    c.fillStyle = '#e4e9f2'
    c.fillRect(0, 0, 1024, 124)
    for (let j = 0; j < 3; j++) {
      c.strokeStyle = ['#1642ac', '#007ade', '#ff8200'][j]
      c.lineWidth = 11
      c.beginPath()
      c.moveTo(4, 39 + 23 * j)
      c.bezierCurveTo(102, 110 + 15 * j, 81, -28 + 23 * j, 191, 36 + 23 * j)
      c.stroke()
    }
    c.fillStyle = '#0e3079'
    c.font = 'italic 900 98px Arial,sans-serif'
    c.fillText('FIBRA ÓPTICA', 217, 97, 791)
  })
  patch(g, 'Identificação do tubo', sleeve, 1, 10, (u, v) => {
    const a = 0.84 * (v - 0.5) + 0.08
    return V(-0.41 + 0.475 * (u - 0.5), y + 0.0698 * Math.sin(a), z + 0.0698 * Math.cos(a))
  })
  for (const x of BARS) {
    block(g, m.black, x, 1.553, z, 0.064, 0.037, 0.128, 0.006)
    drum(g, m.black, x, y, z, 0.075, 0.054, 'x', 32)
    drum(g, m.bolt, x, y, z, 0.076, 0.032, 'x', 32)
    block(g, m.bolt, x, y, z + 0.074, 0.04, 0.027, 0.019, 0.004)
    drum(g, m.seal, x, y, z + 0.085, 0.008, 0.006, 'z', 6)
  }
  for (const s of SIDES) {
    const x = 0.224 + s * 1.175
    drum(g, m.blue, x, y, z, 0.077, 0.088, 'x', 32)
    drum(g, m.blue, x + s * 0.039, y, z, 0.072, 0.027, 'x', 24)
    drum(g, m.black, x - s * 0.048, y, z, 0.072, 0.009, 'x', 32)
    drum(g, m.satin, x + s * 0.055, y, z, 0.054, 0.008, 'x', 24)
    drum(g, m.bolt, x + s * 0.062, y, z, 0.009, 0.008, 'x', 6)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      block(
        g,
        m.blue,
        x,
        y + Math.cos(a) * 0.077,
        z + Math.sin(a) * 0.077,
        0.084,
        0.006,
        0.009,
        0.002,
      ).rotation.x = a
    }
    for (let j = 0; j < 2; j++)
      drum(g, m.blue, x - s * (0.09 + 0.04 * j), y, z, 0.0698, 0.018, 'x', 36)
  }
}

function warningLights(g: T.Group, m: Palette) {
  for (const s of SIDES) {
    const x = BARS[0],
      z = s * 0.467
    block(g, m.black, x, 1.548, z, 0.186, 0.021, 0.169, 0.009)
    drum(g, m.seal, x, 1.57, z, 0.082, 0.032, 'y', 32, 0.076)
    drum(g, m.bolt, x, 1.583, z, 0.076, 0.008, 'y', 32)
    drum(g, m.amber, x, 1.64, z, 0.073, 0.106, 'y', 32, 0.067)
    drum(g, m.black, x, 1.591, z, 0.074, 0.005, 'y', 32)
    for (const t of [-1, 1]) {
      drum(g, m.amber, x, 1.643 + 0.034 * t, z, 0.0728 - 0.002 * t, 0.004, 'y', 32)
      drum(g, m.amber, x, 1.643 + 0.041 * t, z, 0.0715 - 0.002 * t, 0.003, 'y', 32)
    }
    for (let i = 0; i < 4; i++) {
      const rib = add(
        g,
        'Fresnel ring',
        new T.TorusGeometry(0.021 + 0.011 * i, 0.0016, 5, 32),
        m.amber,
        x,
        1.7,
        z,
      )
      rib.rotation.x = PI / 2
    }
    trace(g, 'Beacon feed', m.seal, 0.0032, [
      V(x, 1.562, z + s * 0.058),
      V(x - 0.057, 1.537, z + s * 0.11),
      V(x - 0.044, 1.509, s * 0.62),
      V(x - 0.037, 1.424, s * 0.62),
    ])

    drum(g, m.amber, x, 1.694, z, 0.067, 0.012, 'y', 32, 0.058)
    drum(g, m.flash, x, 1.643, z, 0.073, 0.057, 'y', 32, 0.07)
    for (let i = 0; i < 6; i++)
      drum(g, m.amber, x, 1.617 + 0.01 * i, z, 0.0735 - 0.0005 * i, 0.0019, 'y', 32)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      block(
        g,
        m.amber,
        x + 0.072 * Math.cos(a),
        1.643,
        z + 0.072 * Math.sin(a),
        0.004,
        0.064,
        0.005,
      ).rotation.y = -a
    }
    for (const side of SIDES)
      drum(g, m.bolt, x + side * 0.082, 1.561, z + 0.064, 0.006, 0.008, 'y', 6)
  }
}

// The shadow follows the actual curved roof stamping and travels with the rack visibility.
function contactShadow(car: T.Group, rig: T.Group) {
  const roof = car.getObjectByName('Roof')
  if (!(roof instanceof T.Mesh)) return
  const map = tex(512, 384, (c) => {
    const image = c.createImageData(512, 384)
    const blur = (v: number, spread: number) => Math.exp(-((v / spread) ** 2))
    for (let i = 0; i < 512; i++) {
      const x = -0.103 + (1.668 * (i + 0.5)) / 512
      const shade = 1 / (1 + Math.exp((x - 1.396) * 17))
      const bars = BARS.reduce(
        (v, cx) => v + 0.19 * blur(x - cx, 0.064) + 0.11 * blur(x - cx, 0.142),
        0,
      )
      for (let j = 0; j < 384; j++) {
        const z = Math.abs(0.649 * (1 - (2 * (j + 0.5)) / 384))
        const l = shade * (0.085 * blur(z, 0.359) + 0.15 * blur(z - 0.225, 0.124))
        const feet = bars * (0.7 + 0.64 * blur(z - 0.64, 0.081))
        const rung =
          0.039 * shade * (1 + Math.cos((2 * PI * (x + 0.98)) / SPACING)) * blur(z, 0.204)
        image.data[(j * 512 + i) * 4 + 3] = Math.min(138, Math.round(255 * (l + feet + rung)))
      }
    }
    c.putImageData(image, 0, 0)
  })
  const material = new T.MeshBasicMaterial({ map, depthWrite: false, transparent: true })
  material.name = 'Rack • ambient occlusion'
  const shadow = add(rig, 'Rack shadow', roof.geometry.clone(), material, 0, 0.00075, 0)
  shadow.renderOrder = 1
}
export function createLadder(car: T.Group, f: Finish, merge: (g: T.Group) => void) {
  const rig = new T.Group()
  rig.name = 'Roof rack and ladder'
  const m = finishes(f)
  function part(name: string, fn: (g: T.Group, m: Palette) => void) {
    const g = new T.Group()
    g.name = name
    fn(g, m)
    merge(g)
    rig.add(g)
    return g
  }
  part('Gutter rack', rack)
  part('Extension ladder', ladder)
  part('Straps and halyard', rigging)
  const pipe = part('Conduit carrier', conduit)
  const lamps = part('Amber beacons', warningLights)
  contactShadow(car, rig)
  rig.userData.dynamic = true
  car.add(rig)
  function setStyle(style: Style) {
    const rescue = style === 'rescue'
    pipe.visible = style === 'fiber'
    lamps.visible = rescue
    m.rail.color.setHex(rescue ? 0xb8c1cb : 0xff5508)
    m.flange.color.setHex(rescue ? 0xe3e9f1 : 0xff7821)
    m.rail.metalness = rescue ? 0.706 : 0.11
    m.flange.metalness = rescue ? 0.66 : 0.16
    m.strap.color.setHex(rescue ? 0xfece06 : style === 'fiber' ? 0x152459 : 0x1252cd)
    m.yarn.color.setHex(rescue ? 0x202429 : 0x8ac9fd)
  }
  setStyle('plain')
  return {
    setStyle,
    setLadder: (show: boolean) => {
      rig.visible = show
    },
  }
}
