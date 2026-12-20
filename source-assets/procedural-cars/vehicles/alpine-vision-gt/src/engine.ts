import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, mix, patch, sweep, trace, mat, tex, type XYZ, type Finish } from './geometry'
import { deck } from './profile'
import { logo, wordmark } from './brand'
import type { Style } from './car'

// An interpretation of a longitudinal dry-sump V8, with individual throttle
// bodies and a transaxle. All castings share the chassis coordinates in metres.
export function createEngine(body: T.Group, f: Finish) {
  const bay = new T.Group()
  bay.name = 'Alpine • V8 4.5'
  body.add(bay)
  const { dark, seal, chrome, carbon, orange } = f
  const aluminium = mat(0xb4bbc2, 0.68, 0.294)
  const cast = mat(0x606369, 0.59, 0.388)
  const titanium = mat(0x878485, 0.74, 0.266)
  const inconel = mat(0x987254, 0.75, 0.3)
  const brass = mat(0xd6a25c, 0.692, 0.25)
  const wire = mat(0x171a1f, 0.07, 0.607)
  const blue = mat(0x1967ac, 0.51, 0.264)
  const red = mat(0xcb3222, 0.48, 0.285)
  const camPaint = mat(0x006dc3, 0.5, 0.268)
  const collar = mat(0xf27626, 0.47, 0.265)
  for (const [name, material] of Object.entries({
    aluminium,
    cast,
    titanium,
    inconel,
    brass,
    wire,
    blue,
    red,
    camPaint,
    collar,
  }))
    material.name = '4.5 V8 • ' + name
  function box(m: T.Material, p: XYZ, d: XYZ, r = 0, group = bay) {
    return add(
      group,
      m.name,
      r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d),
      m,
      ...p,
    )
  }
  function barrel(
    m: T.Material,
    p: XYZ,
    r: number,
    h: number,
    axis: 'x' | 'y' | 'z' = 'y',
    n = 20,
    top = r,
  ) {
    const o = add(bay, m.name, new T.CylinderGeometry(top, r, h, n), m, ...p)
    if (axis === 'x') o.rotation.z = -PI / 2
    if (axis === 'z') o.rotation.x = PI / 2
    return o
  }
  function rod(m: T.Material, a: XYZ, b: XYZ, r: number, n = 10) {
    const start = V(...a),
      end = V(...b)
    const o = barrel(m, start.clone().lerp(end, 0.5).toArray(), r, start.distanceTo(end), 'y', n)
    o.quaternion.setFromUnitVectors(V(0, 1, 0), end.sub(start).normalize())
    return o
  }
  function hose(m: T.Material, r: number, ...points: XYZ[]) {
    return trace(
      bay,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r >= 0.015 ? 12 : 7,
      false,
      points.length * 3,
    )
  }
  function fastener(x: number, y: number, z: number, r = 0.006) {
    barrel(titanium, [x, y, z], r * 1.43, 0.003, 'y', 10)
    barrel(aluminium, [x, y + 0.004, z], r, 0.006, 'y', 6)
    barrel(dark, [x, y + 0.0073, z], r * 0.48, 0.001, 'y', 6)
  }
  const intakePlaque = mat(0xffffff, 0.135, 0.32)
  intakePlaque.name = 'Alpine • induction bridge'
  intakePlaque.map = tex(1024, 220, (c) => {
    c.fillStyle = '#10161c'
    c.fillRect(0, 0, 1024, 220)
    wordmark(c, 512, 91, 772, '#eeeff1')
    c.font = 'bold 36px Arial,sans-serif'
    c.fillStyle = '#dae1eb'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('4 . 5      V 8', 512, 171)
    for (let j = 0; j < 3; j++) {
      c.fillStyle = ['#1b66c1', '#fdfdfd', '#ed303c'][j]
      c.fillRect(859 + 27 * j, 161, 27, 15)
    }
  })
  const crest = mat(0xffffff, 0.24, 0.36)
  crest.name = 'Alpine • plenum badge'
  crest.map = tex(256, 256, (c) => {
    c.fillStyle = '#12151b'
    c.fillRect(0, 0, 256, 256)
    logo(c, 128, 128, 218, '#eaf1ff')
  })
  function placard(m: T.Material, x: number, y: number, z: number, w: number, d: number) {
    patch(bay, m.name, m, 2, 2, (u, v) => V(x + (0.5 - v) * d, y, z + (0.5 - u) * w))
  }
  function bulkheads() {
    box(seal, [0.956, 0.131, 0], [1.363, 0.022, 1.052])
    box(carbon, [0.277, 0.417, 0], [0.025, 0.588, 1.078])
    box(carbon, [1.633, 0.419, 0], [0.015, 0.59, 1.058])
    for (const s of [-1, 1]) {
      box(carbon, [0.954, 0.418, 0.531 * s], [1.36, 0.596, 0.019])
      box(dark, [0.95, 0.685, 0.514 * s], [1.315, 0.036, 0.028], 0.007)
      box(cast, [0.964, 0.156, 0.39 * s], [1.326, 0.043, 0.068], 0.011)
      box(carbon, [0.944, 0.326, 0.48 * s], [1.295, 0.15, 0.037], 0.018)
      for (const x of [0.354, 0.588, 0.982, 1.212, 1.545]) {
        rod(titanium, [x, 0.161, s * 0.392], [x, 0.681, s * 0.506], 0.011)
        box(cast, [x, 0.675, 0.507 * s], [0.039, 0.039, 0.038], 0.006)
        fastener(x, 0.704, s * 0.512, 0.006)
      }
      for (let j = 0; j < 4; j++)
        box(titanium, [0.293, 0.2 + j * 0.08, 0.26 * s], [0.015, 0.009, 0.44])
      for (const y of [0.241, 0.283, 0.325, 0.367, 0.409]) {
        box(cast, [1.617, y, 0.274 * s], [0.025, 0.022, 0.444])
      }
      // Oil cooler returns and a pair of split clips.
      hose(
        wire,
        0.019,
        [0.364, 0.19, s * 0.384],
        [0.372, 0.416, s * 0.475],
        [0.548, 0.527, s * 0.461],
        [1.08, 0.472, s * 0.467],
        [1.468, 0.43, s * 0.47],
        [1.539, 0.339, s * 0.332],
      )
      for (const x of [0.569, 0.988]) {
        const y = x < 0.6 ? 0.528 : 0.485
        barrel(aluminium, [x, y, 0.464 * s], 0.0225, 0.025, 'x')
      }
      for (let i = 0; i < 2; i++) {
        const y = 0.578 + i * 0.023
        hose(
          i === 0 ? wire : titanium,
          0.007,
          [0.429, y - 0.118, s * 0.443],
          [0.543, y, s * 0.478],
          [0.786, y, s * 0.489],
          [1.021, y - 0.005, s * 0.482],
          [1.19, y - 0.045, s * 0.477],
          [1.338, y - 0.103, s * 0.439],
          [1.397, y - 0.154, s * 0.378],
        )
        for (const x of [0.66, 0.885]) {
          barrel(dark, [x, y, s * 0.487], 0.011, 0.02, 'x', 10)
          barrel(aluminium, [x, y, s * 0.487], 0.013, 0.009, 'x', 10)
        }
      }
      for (const x of [0.66, 0.885]) box(cast, [x, 0.589, s * 0.508], [0.012, 0.052, 0.036], 0.004)
    }
  }
  function crankcase() {
    box(cast, [0.709, 0.286, 0], [0.565, 0.224, 0.313], 0.032)
    box(titanium, [0.699, 0.183, 0], [0.536, 0.056, 0.291], 0.021)
    for (let i = 0; i < 5; i++)
      box(aluminium, [0.47 + i * 0.116, 0.312, 0], [0.015, 0.195, 0.337], 0.007)
    for (const s of [-1, 1]) {
      box(cast, [0.714, 0.412, s * 0.142], [0.523, 0.293, 0.153], 0.021).rotation.x = 0.653 * s
      box(aluminium, [0.714, 0.483, s * 0.219], [0.542, 0.087, 0.182], 0.018).rotation.x = 0.484 * s
      box(titanium, [0.714, 0.505, s * 0.239], [0.548, 0.044, 0.185], 0.012).rotation.x = 0.371 * s
    }
    // Timing chest, harmonic damper and idlers.
    box(cast, [0.432, 0.405, 0], [0.035, 0.28, 0.447], 0.017)
    for (const [y, z, r] of [
      [0.278, 0, 0.084],
      [0.47, 0.166, 0.064],
      [0.47, -0.166, 0.064],
      [0.438, 0, 0.039],
    ]) {
      barrel(titanium, [0.393, y, z], r, 0.069, 'x')
      barrel(dark, [0.377, y, z], r + 0.003, 0.031, 'x')
      barrel(aluminium, [0.355, y, z], 0.68 * r, 0.022, 'x')
      barrel(cast, [0.34, y, z], r * 0.27, 0.01, 'x', 6)
    }
    box(carbon, [0.36, 0.232, 0], [0.124, 0.065, 0.258], 0.015)
  }
  function header(s: number, offset: number) {
    for (let i = 0; i < 4; i++) {
      const x = 0.529 + i * 0.121 + offset
      const outer = 0.35 + 0.024 * i
      barrel(titanium, [x, 0.427, s * 0.292], 0.032, 0.037, 'z')
      hose(
        inconel,
        0.021,
        [x, 0.427, 0.298 * s],
        [x, 0.413, outer * s],
        [x + 0.037, 0.329, outer * s],
        [x + 0.15, 0.228, outer * s],
        [1.01, 0.219 + 0.028 * (i % 2), (0.314 + 0.021 * i) * s],
        [1.11, 0.23, s * 0.299],
      )
      barrel(titanium, [x, 0.42, s * 0.312], 0.024, 0.006, 'z')
    }
    barrel(cast, [1.116, 0.23, 0.299 * s], 0.057, 0.103, 'x', 20, 0.042)
    hose(
      inconel,
      0.042,
      [1.13, 0.23, 0.3 * s],
      [1.238, 0.214, 0.258 * s],
      [1.386, 0.222, 0.225 * s],
      [1.62, 0.222, 0.225 * s],
    )
    for (const [x, r, w] of [
      [1.343, 0.046, 0.012],
      [1.4, 0.053, 0.087],
      [1.451, 0.048, 0.012],
      [1.541, 0.045, 0.009],
    ]) {
      barrel(titanium, [x, 0.222, 0.225 * s], r, w, 'x')
    }
  }
  function cylinderHead(s: number) {
    const shift = 0.012 * s
    const x = 0.713 + shift
    const a = 0.291 * s
    // Stepped magnesium covers, satin ribs and separate spark leads.
    box(dark, [x, 0.532, 0.233 * s], [0.547, 0.021, 0.17], 0.009).rotation.x = a
    box(camPaint, [x, 0.555, 0.239 * s], [0.539, 0.065, 0.163], 0.027).rotation.x = a
    box(camPaint, [x, 0.572, 0.234 * s], [0.516, 0.048, 0.138], 0.022).rotation.x = a
    for (let j = 0; j < 3; j++) {
      box(
        aluminium,
        [x, 0.605 - 0.0035 * j, s * (0.205 + 0.013 * j)],
        [0.451, 0.0044, 0.0046],
        0.002,
      ).rotation.x = a
    }
    box(wire, [x, 0.585, 0.277 * s], [0.487, 0.011, 0.034], 0.005).rotation.x = a
    for (let i = 0; i < 4; i++) {
      const u = 0.532 + i * 0.121 + shift
      barrel(dark, [u, 0.594, 0.273 * s], 0.019, 0.022)
      barrel(titanium, [u, 0.605, 0.273 * s], 0.014, 0.009)
      fastener(u, 0.609, s * 0.273, 0.005)
      hose(
        wire,
        0.0055,
        [u, 0.6, 0.282 * s],
        [u, 0.599, 0.307 * s],
        [u + 0.025, 0.56, 0.327 * s],
        [u + 0.059, 0.548, 0.342 * s],
      )
      fastener(u - 0.047, 0.597, s * 0.186, 0.004)
      fastener(u - 0.044, 0.572, s * 0.303, 0.004)
      box(titanium, [u, 0.536, s * 0.323], [0.05, 0.016, 0.024], 0.006)
    }
    for (let i = 0; i < 2; i++) {
      const h = 0.533 + 0.009 * i
      hose(
        wire,
        0.007,
        [0.374, h - 0.158, s * 0.303],
        [0.472, h + 0.01, s * (0.345 + 0.01 * i)],
        [0.851, h + 0.008, s * (0.345 + 0.01 * i)],
        [1.01, h - 0.014, 0.318 * s],
        [1.136, h - 0.118, 0.173 * s],
      )
    }
    for (const u of [0.511, 0.71, 0.911])
      box(cast, [u, 0.546, 0.35 * s], [0.017, 0.024, 0.035], 0.007)
    header(s, shift)
  }
  function throttleBody(x: number, s: number) {
    const z = 0.108 * s
    hose(
      aluminium,
      0.037,
      [x, 0.467, 0.188 * s],
      [x, 0.502, 0.137 * s],
      [x, 0.548, z],
      [x, 0.593, z],
    )
    barrel(wire, [x, 0.55, z], 0.041, 0.056)
    for (const y of [0.529, 0.571]) barrel(chrome, [x, y, z], 0.0428, 0.0075)
    barrel(cast, [x, 0.584, z], 0.038, 0.019)
    barrel(collar, [x, 0.596, z], 0.036, 0.016)
    barrel(seal, [x, 0.608, z], 0.031, 0.0035, 'y', 26)
    barrel(brass, [x, 0.611, z], 0.026, 0.003, 'y', 24).rotation.z = 0.286
    barrel(titanium, [x, 0.615, z], 0.004, 0.056, 'z', 8)
    // Rolled aluminium bellmouth, including the return and shadowed throat.
    const section = [
      [0.596, 0.035],
      [0.617, 0.035],
      [0.638, 0.036],
      [0.655, 0.04],
      [0.665, 0.045],
      [0.67, 0.052],
      [0.673, 0.0525],
      [0.675, 0.051],
      [0.675, 0.048],
      [0.672, 0.044],
      [0.665, 0.04],
      [0.65, 0.0345],
      [0.635, 0.0318],
      [0.608, 0.03],
    ]
    const bell = new T.LatheGeometry(
      section.map(([y, r]) => new T.Vector2(r, y)),
      28,
    )
    add(bay, 'Spun intake trumpet', bell, aluminium, x, 0, z)
    barrel(cast, [x, 0.557, s * 0.162], 0.011, 0.043, 'z', 10)
    barrel(brass, [x, 0.576, s * 0.164], 0.009, 0.033, 'y', 8)
  }
  function induction() {
    box(carbon, [0.713, 0.567, 0], [0.562, 0.073, 0.071], 0.023)
    box(titanium, [0.713, 0.609, 0], [0.564, 0.031, 0.066], 0.011)
    box(carbon, [0.713, 0.634, 0], [0.552, 0.03, 0.065], 0.012)
    for (const s of [-1, 1]) {
      box(camPaint, [0.713, 0.648, 0.024 * s], [0.489, 0.004, 0.006], 0.002)
      for (let i = 0; i < 4; i++) throttleBody(0.531 + s * 0.012 + 0.121 * i, s)
      barrel(titanium, [0.721, 0.596, s * 0.165], 0.008, 0.508, 'x', 12)
      for (const x of [0.472, 0.978]) {
        barrel(blue, [x, 0.596, 0.165 * s], 0.013, 0.022, 'x', 6)
        barrel(red, [x - 0.015, 0.596, 0.165 * s], 0.011, 0.011, 'x', 6)
      }
      hose(
        wire,
        0.007,
        [0.461, 0.596, 0.165 * s],
        [0.387, 0.612, 0.184 * s],
        [0.35, 0.581, 0.232 * s],
        [0.327, 0.44, 0.23 * s],
      )
    }
    box(dark, [0.713, 0.649, 0], [0.098, 0.021, 0.093], 0.009)
    placard(crest, 0.713, 0.6604, 0, 0.083, 0.083)
    for (const x of [0.46, 0.513, 0.622, 0.81, 0.913, 0.965]) fastener(x, 0.649, 0, 0.006)
  }
  function transaxle() {
    barrel(cast, [1.05, 0.319, 0], 0.152, 0.195, 'x', 32, 0.096)
    barrel(titanium, [0.981, 0.319, 0], 0.157, 0.025, 'x', 32)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      const c = Math.cos(a),
        s = Math.sin(a)
      rod(
        aluminium,
        [0.992, 0.319 + 0.147 * c, 0.147 * s],
        [1.148, 0.319 + 0.096 * c, 0.096 * s],
        0.007,
      )
      barrel(aluminium, [0.993, 0.319 + 0.143 * c, 0.143 * s], 0.0075, 0.012, 'x', 6)
    }
    barrel(cast, [1.35, 0.346, 0], 0.136, 0.413, 'x', 20, 0.093)
    box(cast, [1.268, 0.352, 0], [0.255, 0.247, 0.216], 0.043)
    for (let i = 0; i < 8; i++) {
      const x = 1.163 + 0.047 * i
      box(titanium, [x, 0.355, 0], [0.013, 0.257 - 0.007 * i, 0.214 - 0.003 * i], 0.006)
    }
    for (const s of [-1, 1]) {
      barrel(aluminium, [1.255, 0.356, s * 0.126], 0.113, 0.071, 'z', 28)
      barrel(dark, [1.255, 0.356, s * 0.172], 0.075, 0.038, 'z', 24)
      rod(titanium, [1.255, 0.356, s * 0.168], [1.255, 0.366, s * 0.766], 0.023, 16)
      for (let i = 0; i < 6; i++)
        barrel(wire, [1.255, 0.357, s * (0.193 + i * 0.012)], 0.058 - 0.004 * i, 0.01, 'z', 16)
      for (const z of [0.296, 0.666]) barrel(aluminium, [1.255, 0.361, s * z], 0.027, 0.011, 'z')
      // Ahead and aft pivots of the double wishbones.
      for (const y of [0.23, 0.447]) {
        for (const x of [1.052, 1.484]) {
          box(titanium, [x, y, 0.3 * s], [0.095, 0.061, 0.138], 0.015)
          rod(carbon, [x, y, s * 0.309], [1.255, y, s * 0.746], y > 0.3 ? 0.015 : 0.019)
          fastener(x, y + 0.031, s * 0.33, 0.008)
          rod(titanium, [x, y, s * 0.306], [x, 0.165, s * 0.39], 0.019)
        }
      }
      barrel(cast, [1.255, 0.356, 0.736 * s], 0.065, 0.05, 'z', 12)
      rod(titanium, [1.255, 0.214, s * 0.737], [1.255, 0.472, s * 0.737], 0.027)
      rod(cast, [1.225, 0.238, s * 0.725], [1.208, 0.541, s * 0.419], 0.014)
    }
  }
  function coilover(s: number) {
    const x = 1.224,
      y = 0.568
    for (const [z, r, w, m] of [
      [0.056, 0.032, 0.092, cast],
      [0.102, 0.018, 0.086, chrome],
      [0.212, 0.021, 0.188, aluminium],
      [0.299, 0.029, 0.114, dark],
      [0.371, 0.023, 0.065, collar],
      [0.403, 0.014, 0.031, chrome],
      [0.114, 0.051, 0.01, titanium],
      [0.122, 0.049, 0.007, collar],
      [0.326, 0.049, 0.011, collar],
      [0.338, 0.051, 0.012, titanium],
    ] as const)
      barrel(m, [x, y, s * z], r, w, 'z', 24)
    for (let i = 0; i < 5; i++) barrel(titanium, [x, y, s * (0.345 + i * 0.006)], 0.031, 0.003, 'z')
    sweep(
      bay,
      'Pushrod spring',
      orange,
      0.008,
      (t) =>
        V(
          x + 0.041 * Math.cos(PI * 13 * t),
          y + 0.041 * Math.sin(PI * 13 * t),
          s * mix(0.127, 0.32, t),
        ),
      105,
    )
    box(cast, [x, 0.527, s * 0.429], [0.098, 0.138, 0.057], 0.022)
    barrel(titanium, [x, 0.598, s * 0.427], 0.039, 0.024, 'y', 22)
    fastener(x, 0.611, s * 0.427, 0.012)
    box(titanium, [x, 0.551, 0], [0.089, 0.085, 0.079], 0.018)
    fastener(x, 0.598, s * 0.019, 0.009)
    barrel(brass, [x + 0.086, y - 0.019, 0.309 * s], 0.024, 0.125, 'z', 15)
    barrel(blue, [x + 0.086, y - 0.019, 0.249 * s], 0.026, 0.026, 'z', 15)
    hose(
      wire,
      0.0075,
      [x + 0.086, y - 0.019, 0.236 * s],
      [x + 0.081, y + 0.009, 0.194 * s],
      [x + 0.055, y + 0.029, 0.184 * s],
      [x + 0.024, y + 0.009, 0.22 * s],
    )
    rod(titanium, [x, y - 0.026, 0.426 * s], [1.305, 0.432, 0.306 * s], 0.018)
    rod(titanium, [x + 0.086, y - 0.019, 0.32 * s], [x, y, 0.32 * s], 0.015)
  }
  function cooler(s: number) {
    // The side coolers have finned cores and individual header tanks.
    const z = 0.421 * s
    box(wire, [0.769, 0.464, z], [0.406, 0.112, 0.094], 0.016)
    box(seal, [0.769, 0.518, z], [0.373, 0.018, 0.093])
    for (let j = 0; j < 36; j++)
      box(titanium, [0.597 + 0.0097 * j, 0.527, z], [0.003, 0.009, 0.087])
    for (const dx of [-1, 1]) {
      box(cast, [0.769 + 0.191 * dx, 0.512, z], [0.031, 0.049, 0.099], 0.009)
      box(aluminium, [0.769, 0.524, z + 0.045 * dx], [0.38, 0.022, 0.007])
    }
    const core = s > 0 ? aluminium : carbon
    barrel(core, [0.399, 0.441, 0.392 * s], 0.068, 0.285, 'y', 24)
    barrel(titanium, [0.399, 0.579, 0.392 * s], 0.07, 0.014, 'y', 24)
    barrel(core, [0.399, 0.599, 0.392 * s], 0.063, 0.028, 'y', 24, 0.039)
    barrel(dark, [0.399, 0.616, 0.392 * s], 0.041, 0.02, 'y', 18)
    barrel(collar, [0.399, 0.633, 0.392 * s], 0.033, 0.02, 'y', 16)
    box(titanium, [0.399, 0.644, 0.392 * s], [0.059, 0.009, 0.014], 0.003).rotation.y = 0.2 * s
    for (const t of [0.36, 0.511]) {
      barrel(titanium, [0.399, t, 0.392 * s], 0.0695, 0.014, 'y', 24)
      box(titanium, [0.342, t, 0.392 * s], [0.113, 0.019, 0.036])
    }
    hose(
      wire,
      0.012,
      [0.45, 0.563, 0.39 * s],
      [0.487, 0.569, 0.381 * s],
      [0.528, 0.573, 0.409 * s],
      [0.561, 0.508, 0.418 * s],
      [0.592, 0.501, 0.418 * s],
    )
    barrel(blue, [0.472, 0.565, 0.387 * s], 0.016, 0.029, 'x', 8)
    barrel(red, [0.492, 0.568, 0.384 * s], 0.015, 0.012, 'x', 6)
    hose(
      wire,
      0.012,
      [0.399, 0.345, 0.39 * s],
      [0.401, 0.326, 0.281 * s],
      [0.429, 0.289, 0.159 * s],
      [0.537, 0.311, 0.098 * s],
    )
    for (const k of [0, 1]) {
      const u = 0.02 * k
      hose(
        cast,
        0.006,
        [0.41, 0.521 + u, 0.343 * s],
        [0.435, 0.558 + u, 0.317 * s],
        [0.412, 0.569 + u, 0.287 * s],
        [0.37, 0.541, 0.249 * s],
        [0.364, 0.365, 0.259 * s],
      )
    }
  }
  function bridge() {
    // Separate forged pedestals, a slim carbon beam and a rear triangulated frame.
    patch(bay, 'Induction bridge', carbon, 6, 30, (u, v) => {
      const s = 2 * v - 1
      return V(1.041 + 0.105 * (u - 0.5) + 0.057 * s * s, 0.63 - 0.082 * s ** 4, 0.443 * s)
    })
    for (const k of [-1, 1]) {
      sweep(
        bay,
        'Bridge rim',
        titanium,
        0.006,
        (t) => {
          const s = 2 * t - 1
          return V(1.041 + 0.0525 * k + 0.057 * s * s, 0.63 - 0.082 * s ** 4, 0.443 * s)
        },
        26,
      )
    }
    box(dark, [1.041, 0.628, 0], [0.104, 0.013, 0.416], 0.006)
    placard(intakePlaque, 1.041, 0.635, 0, 0.4, 0.084)
    for (const s of [-1, 1]) {
      box(cast, [1.094, 0.51, 0.41 * s], [0.076, 0.106, 0.098], 0.017)
      fastener(1.089, 0.573, s * 0.405, 0.01)
      fastener(1.087, 0.598, s * 0.349, 0.008)
      fastener(1.052, 0.626, s * 0.224, 0.006)
      rod(titanium, [1.092, 0.494, s * 0.411], [1.063, 0.262, s * 0.349], 0.022)
      rod(carbon, [1.524, 0.597, s * 0.456], [1.261, 0.624, s * 0.015], 0.024)
      rod(titanium, [1.266, 0.623, s * 0.014], [1.069, 0.611, s * 0.115], 0.014)
      rod(titanium, [1.261, 0.608, s * 0.015], [1.334, 0.452, s * 0.096], 0.019)
      box(cast, [1.523, 0.576, s * 0.459], [0.087, 0.082, 0.107], 0.017)
      rod(titanium, [1.529, 0.554, s * 0.452], [1.497, 0.235, s * 0.369], 0.021)
      fastener(1.527, 0.617, s * 0.46, 0.013)
      rod(aluminium, [1.525, 0.59, s * 0.455], [1.491, 0.601, s * 0.399], 0.027)
      box(carbon, [1.461, 0.437, s * 0.322], [0.181, 0.079, 0.155], 0.022)
      for (let i = 0; i < 5; i++)
        box(cast, [1.395 + i * 0.031, 0.477, 0.322 * s], [0.013, 0.012, 0.129], 0.004)
      barrel(red, [1.45, 0.444, 0.248 * s], 0.019, 0.04, 'z', 8)
      hose(
        wire,
        0.009,
        [1.45, 0.444, 0.248 * s],
        [1.461, 0.503, 0.186 * s],
        [1.421, 0.486, 0.134 * s],
        [1.387, 0.447, 0.111 * s],
      )
    }
    barrel(titanium, [1.262, 0.623, 0], 0.041, 0.056, 'y', 20)
    barrel(collar, [1.262, 0.653, 0], 0.035, 0.013, 'y', 16)
    fastener(1.262, 0.659, 0, 0.013)
  }
  function surround() {
    const rim = (x: number, z: number, t: number) => V(x, mix(0.679, deck(x, z) - 0.018, t), z)
    for (const s of [-1, 1]) {
      const z = s * 0.53
      patch(bay, 'Engine well', carbon, 41, 4, (u, v) => rim(mix(0.273, 1.638, u), z, v))
      sweep(bay, 'Engine seal', wire, 0.006, (t) => rim(mix(0.273, 1.638, t), z, 1), 41)
      const x = s < 0 ? 0.273 : 1.638
      patch(bay, 'Engine well', carbon, 28, 4, (u, v) => rim(x, mix(-0.529, 0.529, u), v))
      sweep(bay, 'Engine seal', wire, 0.006, (t) => rim(x, mix(-0.529, 0.529, t), 1), 28)
    }
  }
  bulkheads()
  crankcase()
  transaxle()
  induction()
  for (const s of [-1, 1]) {
    cylinderHead(s)
    coilover(s)
    cooler(s)
  }
  bridge()
  surround()
  function setStyle(style: Style) {
    camPaint.color.setHex(style === 'plain' ? 0x0063ae : style === 'gulf' ? 0xe55310 : 0x222631)
    camPaint.metalness = style === 'noir' ? 0.662 : 0.524
    collar.color.setHex(style === 'plain' ? 0xed641b : style === 'gulf' ? 0x0f3d74 : 0xdca858)
    blue.color.setHex(style === 'noir' ? 0xc59347 : 0x1169b1)
    red.color.setHex(style === 'noir' ? 0x282b30 : 0xbf251b)
  }
  return { setStyle }
}
