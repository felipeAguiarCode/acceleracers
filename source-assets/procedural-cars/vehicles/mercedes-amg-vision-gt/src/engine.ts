import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  V,
  PI,
  add,
  trace,
  sweep,
  tex,
  mat,
  patch,
  mix,
  spline,
  type Finish,
  type XYZ,
} from './geometry'
import type { Style } from './car'

// Visual interpretation of a longitudinal twin-turbo V8. Coordinates use the
// same metre space as the bonnet and the front wheel housings.
export function createEngine(body: T.Group, f: Finish) {
  const bay = new T.Group()
  bay.name = 'AMG • V8 biturbo'
  bay.position.y = -0.016
  body.add(bay)
  const { dark, seal, accent, carbon } = f
  const alloy = mat(0xb3bac0, 0.704, 0.315)
  const bright = mat(0xe3e7eb, 0.736, 0.215)
  const steel = mat(0x656869, 0.66, 0.332)
  const cast = mat(0x35373c, 0.58, 0.447)
  const rubber = mat(0x17191b, 0.066, 0.577)
  const titanium = mat(0x9e806c, 0.755, 0.31)
  const brass = mat(0xb6955d, 0.7, 0.305)
  const head = mat(0x303439, 0.532, 0.348)
  const nylon = mat(0xccc6ac, 0.06, 0.42)
  const flex = mat(0x454b50, 0.423, 0.445)
  const oil = mat(0xf5b30e, 0.19, 0.366)
  const red = mat(0x9e1913, 0.29, 0.377)
  for (const [name, m] of Object.entries({
    alloy,
    bright,
    steel,
    cast,
    rubber,
    titanium,
    brass,
    head,
    nylon,
    flex,
    oil,
    red,
  }))
    m.name = 'V8 biturbo • ' + name

  function box(m: T.Material, p: XYZ, d: XYZ, r = 0, g = bay) {
    return add(g, m.name, r ? new RoundedBoxGeometry(...d, 1, r) : new T.BoxGeometry(...d), m, ...p)
  }
  function cyl(m: T.Material, p: XYZ, r: number, h: number, axis = 'y', n = 18, end = r, g = bay) {
    const o = add(g, m.name, new T.CylinderGeometry(end, r, h, n), m, ...p)
    if (axis === 'x') o.rotation.z = -PI / 2
    if (axis === 'z') o.rotation.x = PI / 2
    return o
  }
  function pipe(m: T.Material, r: number, ...pts: XYZ[]) {
    return trace(
      bay,
      m.name,
      m,
      r,
      pts.map((p) => V(...p)),
      r < 0.012 ? 6 : 12,
      false,
      pts.length * 3,
    )
  }
  function stud(x: number, y: number, z: number, r = 0.005, g = bay) {
    cyl(steel, [x, y, z], r * 1.54, 0.002, 'y', 10, r * 1.54, g)
    cyl(bright, [x, y + 0.0026, z], r, 0.004, 'y', 6, r, g)
    cyl(dark, [x, y + 0.005, z], r * 0.43, 0.001, 'y', 6, r * 0.43, g)
  }
  function hoop(m: T.Material, p: XYZ, r: number, w: number, axis = 'y', g = bay) {
    const o = add(g, m.name, new T.TorusGeometry(r, w, 7, 32), m, ...p)
    if (axis === 'y') o.rotation.x = -PI / 2
    if (axis === 'x') o.rotation.y = PI / 2
    return o
  }
  function label(
    name: string,
    w: number,
    h: number,
    p: XYZ,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const m = mat(0xffffff, 0.228, 0.374)
    m.name = name
    m.map = tex(768, 256, draw)
    const o = add(bay, name, new T.PlaneGeometry(w, h), m, ...p)
    o.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)),
    )
  }
  function lettering(g: T.Group, s: number) {
    // The two badges are embossed on the inclined cam covers.
    const unit = 0.00133
    const poly = (coords: number[]) => {
      const outline = new T.Shape()
      for (let i = 0; i < coords.length; i += 2) {
        const x = (coords[i] - 103) * unit,
          y = (coords[i + 1] - 16) * unit
        if (i === 0) outline.moveTo(x, y)
        else outline.lineTo(x, y)
      }
      outline.closePath()
      const geo = new T.ExtrudeGeometry(outline, { depth: 0.0024, bevelEnabled: false })
      const o = add(g, 'Affalterbach • relief', geo, bright, 0, 0.0456, 0.004 * s)
      o.rotation.set(-PI / 2, s > 0 ? 0 : PI, 0, 'YXZ')
    }
    let x = 0
    for (const w of [13, 10, 7, 5, 3]) {
      poly([x, 0, x + w, 0, x + w + 15, 32, x + 15, 32])
      x += w + 3
    }
    poly([
      53, 0, 70, 32, 104, 32, 104, 0, 94, 0, 94, 7, 73, 7, 77, 15, 94, 15, 94, 24, 77, 24, 65, 0,
    ])
    poly([
      109, 0, 109, 32, 126, 32, 134, 12, 143, 32, 160, 32, 160, 0, 150, 0, 150, 24, 140, 0, 128, 0,
      119, 24, 119, 0,
    ])
    poly([
      168, 0, 165, 3, 165, 29, 168, 32, 207, 32, 207, 24, 175, 24, 175, 8, 198, 8, 198, 12, 187, 12,
      187, 19, 207, 19, 207, 3, 204, 0,
    ])
  }

  function bulkheads() {
    box(seal, [-1.086, 0.154, 0], [1.453, 0.053, 1.1])
    box(dark, [-0.373, 0.451, 0], [0.042, 0.61, 1.101], 0.012)
    box(cast, [-0.431, 0.669, 0], [0.087, 0.144, 1.045], 0.015)
    box(carbon, [-0.42, 0.737, 0], [0.091, 0.023, 1.018], 0.009)
    box(seal, [-1.793, 0.41, 0], [0.044, 0.544, 1.092])
    box(carbon, [-1.734, 0.654, 0], [0.095, 0.045, 1.053], 0.011)
    box(steel, [-1.73, 0.673, 0], [0.057, 0.015, 0.122], 0.005)
    box(dark, [-1.73, 0.682, 0], [0.035, 0.007, 0.076], 0.003)
    box(seal, [-1.73, 0.686, 0], [0.016, 0.002, 0.054])
    // Radiator and its pressed side rails.
    box(cast, [-1.645, 0.477, 0], [0.083, 0.35, 0.688], 0.018)
    box(dark, [-1.653, 0.648, 0], [0.062, 0.012, 0.606])
    for (let i = 0; i < 53; i++)
      box(steel, [-1.653, 0.656, -0.286 + i * 0.011], [0.062, 0.005, 0.002])
    const lip = [
      [-1.803, 0.674],
      [-1.4, 0.713],
      [-0.7, 0.741],
      [-0.373, 0.743],
    ]
    for (const s of [-1, 1]) {
      const edge = (t: number, v: number) => {
        const x = mix(-1.807, -0.37, t)
        return V(x, mix(0.143, spline(lip, x), v), s * (0.505 + 0.021 * v))
      }
      patch(bay, 'Inner wing', dark, 38, 3, edge, s > 0)
      patch(
        bay,
        'Rolled lip',
        cast,
        38,
        2,
        (t, u) => edge(t, 1).add(V(0, 0, -s * 0.035 * u)),
        s < 0,
      )
      sweep(bay, 'Bonnet seal', rubber, 0.006, (t) => edge(t, 1).add(V(0, 0.002, -s * 0.018)), 42)
      box(steel, [-1.1, 0.314, 0.426 * s], [1.17, 0.128, 0.089], 0.012)
      for (let i = 0; i < 4; i++) {
        stud(-1.732, 0.676, s * (0.11 + 0.115 * i))
        stud(-0.407, 0.748, s * (0.11 + 0.115 * i))
      }
      for (let i = 0; i < 6; i++) {
        const x = -1.632 + 0.214 * i
        stud(x, spline(lip, x), s * 0.498, 0.004)
      }
      // Triangular top mounts, flanged pillow blocks and diagonal braces.
      const x = -1.464,
        z = 0.401 * s
      cyl(cast, [x, 0.491, z], 0.127, 0.345, 'y', 26, 0.105)
      cyl(steel, [x, 0.67, z], 0.104, 0.027, 'y', 26, 0.088)
      cyl(alloy, [x, 0.686, z], 0.077, 0.009, 'y', 28)
      cyl(cast, [x, 0.694, z], 0.052, 0.009, 'y', 26)
      cyl(accent, [x, 0.703, z], 0.035, 0.01, 'y', 20)
      cyl(seal, [x, 0.709, z], 0.023, 0.006, 'y', 22)
      cyl(bright, [x, 0.716, z], 0.012, 0.009, 'y', 6)
      for (let j = 0; j < 3; j++) {
        const a = (j * 2 * PI) / 3
        stud(x + Math.cos(a) * 0.064, 0.691, z + Math.sin(a) * 0.064 * s, 0.008)
      }
      pipe(
        alloy,
        0.016,
        [x + 0.067, 0.691, z],
        [x + 0.135, 0.707, s * 0.417],
        [-0.885, 0.726, s * 0.429],
        [-0.622, 0.731, s * 0.375],
        [-0.477, 0.73, s * 0.26],
        [-0.423, 0.729, s * 0.206],
      )
      pipe(
        carbon,
        0.0177,
        [x + 0.17, 0.71, s * 0.419],
        [-1.11, 0.717, s * 0.425],
        [-0.885, 0.726, s * 0.429],
        [-0.721, 0.73, s * 0.398],
      )
      for (const xp of [-1.285, -1.26]) cyl(accent, [xp, 0.71, 0.419 * s], 0.018, 0.011, 'x')
      pipe(
        rubber,
        0.009,
        [-1.61, 0.546, 0.463 * s],
        [-1.217, 0.569, s * 0.467],
        [-0.901, 0.599, s * 0.469],
        [-0.478, 0.678, s * 0.47],
      )
    }
  }

  function powerUnit() {
    box(cast, [-1.024, 0.366, 0], [0.662, 0.338, 0.319], 0.045)
    box(steel, [-1.034, 0.43, 0], [0.562, 0.267, 0.472], 0.052)
    for (const s of [-1, 1]) {
      const bank = new T.Group()
      bank.name = s > 0 ? 'Left cylinder bank' : 'Right cylinder bank'
      bank.position.set(-1.001, 0.626, 0.208 * s)
      bank.rotation.x = 0.319 * s
      bay.add(bank)
      box(alloy, [0, -0.107, 0], [0.593, 0.187, 0.164], 0.022, bank)
      box(seal, [0, -0.024, 0], [0.594, 0.043, 0.188], 0.013, bank)
      box(head, [0, 0.006, 0], [0.592, 0.076, 0.185], 0.026, bank)
      box(accent, [0, 0.032, 0], [0.559, 0.025, 0.16], 0.011, bank)
      box(carbon, [0, 0.04, 0], [0.507, 0.012, 0.13], 0.005, bank)
      for (const i of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          box(
            bright,
            [0, 0.0464, i * (0.037 + 0.009 * j)],
            [0.432 - j * 0.013, 0.003, 0.004],
            0.0013,
            bank,
          )
        for (const x of [-0.27, -0.17, 0.17, 0.27]) stud(x, 0.0445, i * 0.07, 0.004, bank)
      }
      lettering(bank, s)
      for (let i = 0; i < 4; i++) {
        const x = -1.201 + i * 0.134
        cyl(steel, [x, 0.579, s * 0.308], 0.023, 0.029, 'y', 12)
        cyl(seal, [x, 0.597, s * 0.308], 0.018, 0.018, 'y', 12)
        pipe(
          flex,
          0.006,
          [x, 0.599, s * 0.308],
          [x, 0.622, s * 0.32],
          [x + 0.038, 0.623, s * 0.329],
          [x + 0.056, 0.6, s * 0.343],
        )
        pipe(
          titanium,
          0.023,
          [x, 0.511, s * 0.288],
          [x - 0.025, 0.482, s * 0.332],
          [x - 0.022, 0.421, s * 0.361],
          [-0.873 + (i - 2) * 0.026, 0.4, s * 0.347],
        )
      }
      pipe(
        rubber,
        0.011,
        [-1.302, 0.549, s * 0.288],
        [-1.242, 0.592, s * 0.33],
        [-0.786, 0.607, s * 0.333],
        [-0.69, 0.598, s * 0.347],
        [-0.537, 0.541, s * 0.393],
      )
      for (let i = 0; i < 3; i++)
        cyl(steel, [-0.888 - i * 0.134, 0.605 - i * 0.004, s * 0.333], 0.012, 0.014, 'x')
    }
    // Front accessory drive, belt and idler pulleys.
    const pulleys: XYZ[] = [
      [-1.373, 0.331, 0],
      [-1.373, 0.427, 0.186],
      [-1.373, 0.512, 0.114],
      [-1.373, 0.512, -0.114],
      [-1.373, 0.427, -0.186],
    ]
    for (const [x, y, z] of pulleys) {
      const r = z === 0 ? 0.088 : 0.051
      cyl(seal, [x, y, z], r, 0.049, 'x', 24)
      cyl(steel, [x - 0.027, y, z], r * 0.895, 0.017, 'x', 24)
      cyl(blackMetal, [x - 0.037, y, z], r * 0.601, 0.009, 'x')
      cyl(alloy, [x - 0.044, y, z], 0.015, 0.008, 'x', 6)
    }
    box(rubber, [-1.374, 0.562, 0], [0.043, 0.012, 0.234])
    for (const s of [-1, 1]) {
      box(rubber, [-1.375, 0.502, s * 0.197], [0.043, 0.012, 0.128]).rotation.x = 0.829 * s
      box(rubber, [-1.375, 0.315, s * 0.146], [0.043, 0.012, 0.249]).rotation.x = -0.586 * s
    }
  }
  const blackMetal = mat(0x1c2024, 0.693, 0.27)
  blackMetal.name = 'AMG • anodised plenum'

  function induction() {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = -1.225 + 0.138 * i
        pipe(
          alloy,
          0.045,
          [x, 0.624, s * 0.037],
          [x, 0.656, s * 0.081],
          [x + 0.008, 0.642, s * 0.131],
          [x + 0.01, 0.588, s * 0.145],
        )
        cyl(steel, [x, 0.602, s * 0.144], 0.047, 0.012)
      }
      // Paired compressor volutes, shields, wastegate linkage and rigid charge lines.
      const z = s * 0.385,
        x = -0.948,
        y = 0.514
      cyl(titanium, [x + 0.081, y, z], 0.079, 0.129, 'x', 26, 0.071)
      cyl(cast, [x + 0.036, y, z], 0.088, 0.031, 'x', 28)
      cyl(alloy, [x, y, z], 0.081, 0.086, 'x', 30, 0.092)
      hoop(alloy, [x - 0.013, y, z], 0.069, 0.031, 'x')
      hoop(bright, [x - 0.043, y, z], 0.068, 0.004, 'x')
      cyl(steel, [x - 0.054, y, z], 0.043, 0.045, 'x', 26, 0.073)
      cyl(rubber, [x - 0.091, y, z], 0.047, 0.044, 'x', 22)
      for (const xp of [x - 0.107, x - 0.078]) cyl(bright, [xp, y, z], 0.049, 0.007, 'x', 22)
      pipe(
        alloy,
        0.029,
        [x - 0.015, 0.557, s * 0.445],
        [-1.005, 0.549, s * 0.442],
        [-1.116, 0.567, s * 0.428],
        [-1.27, 0.576, s * 0.322],
        [-1.319, 0.618, s * 0.232],
        [-1.28, 0.627, s * 0.143],
      )
      cyl(brass, [-0.908, 0.566, s * 0.442], 0.026, 0.066, 'x', 18)
      cyl(steel, [-0.947, 0.566, s * 0.442], 0.011, 0.032, 'x')
      pipe(
        bright,
        0.004,
        [-0.875, 0.566, s * 0.442],
        [-0.83, 0.572, s * 0.442],
        [-0.813, 0.55, s * 0.43],
        [-0.82, 0.487, s * 0.422],
      )
      pipe(
        titanium,
        0.042,
        [-0.877, 0.509, s * 0.389],
        [-0.768, 0.494, s * 0.387],
        [-0.67, 0.409, s * 0.363],
        [-0.64, 0.227, s * 0.332],
      )
      pipe(
        rubber,
        0.044,
        [-1.05, 0.514, z],
        [-1.212, 0.513, s * 0.386],
        [-1.352, 0.525, s * 0.287],
        [-1.482, 0.537, s * 0.244],
        [-1.584, 0.554, s * 0.221],
      )
      for (let i = 0; i < 8; i++)
        cyl(
          blackMetal,
          [-1.07 - i * 0.015, 0.514, s * (0.386 + (i > 5 ? 0.002 : 0))],
          0.047,
          0.007,
          'x',
        )
      // Carbon cold-air boxes and charge coolers.
      box(carbon, [-1.515, 0.552, s * 0.231], [0.164, 0.154, 0.175], 0.022)
      box(steel, [-1.518, 0.628, s * 0.229], [0.145, 0.017, 0.147], 0.008)
      box(blackMetal, [-1.517, 0.638, s * 0.229], [0.135, 0.007, 0.129], 0.003)
      for (let i = 0; i < 9; i++)
        box(cast, [-1.572 + i * 0.014, 0.643, s * 0.229], [0.005, 0.007, 0.108])
      for (const ax of [-1.58, -1.454])
        for (const sz of [0.172, 0.286]) stud(ax, 0.644, s * sz, 0.004)
      pipe(
        alloy,
        0.045,
        [-1.534, 0.578, s * 0.168],
        [-1.498, 0.589, s * 0.09],
        [-1.451, 0.638, s * 0.076],
        [-1.359, 0.65, s * 0.075],
        [-1.289, 0.649, s * 0.074],
      )
      cyl(rubber, [-1.325, 0.65, s * 0.075], 0.049, 0.093, 'x', 24)
      for (const xp of [-1.359, -1.297]) cyl(bright, [xp, 0.65, s * 0.075], 0.05, 0.009, 'x', 24)
      cyl(accent, [-1.329, 0.65, s * 0.075], 0.0498, 0.007, 'x', 24)
      pipe(
        flex,
        0.007,
        [-1.36, 0.602, s * 0.076],
        [-1.357, 0.584, s * 0.209],
        [-1.303, 0.606, s * 0.269],
        [-1.175, 0.611, s * 0.275],
      )
    }
    box(steel, [-1.002, 0.59, 0], [0.651, 0.126, 0.232], 0.027)
    box(blackMetal, [-0.999, 0.658, 0], [0.654, 0.119, 0.225], 0.034)
    box(alloy, [-0.998, 0.712, 0], [0.596, 0.015, 0.207], 0.007)
    box(carbon, [-0.998, 0.717, 0], [0.584, 0.013, 0.196], 0.006)
    for (const s of [-1, 1]) {
      box(bright, [-0.999, 0.724, s * 0.089], [0.551, 0.004, 0.003])
      for (const x of [-1.262, -0.737]) stud(x, 0.724, s * 0.076, 0.0043)
      for (let j = 0; j < 5; j++)
        box(steel, [-0.837 + j * 0.021, 0.726, s * 0.057], [0.008, 0.005, 0.046])
    }
    const emblem = -1.181
    cyl(blackMetal, [emblem, 0.726, 0], 0.072, 0.006, 'y', 52)
    hoop(bright, [emblem, 0.73, 0], 0.066, 0.0037)
    for (let i = 0; i < 3; i++) {
      const a = (2 * PI * i) / 3
      const vertex = (radius: number, d: number, h: number) =>
        V(
          emblem + radius * Math.cos(a) - d * Math.sin(a),
          h,
          radius * Math.sin(a) + d * Math.cos(a),
        )
      for (const sign of [-1, 1]) {
        patch(
          bay,
          'Dreizack',
          sign > 0 ? bright : alloy,
          1,
          1,
          (u, v) => vertex(0.066 * u, 0.012 * sign * v * (1 - u), 0.73 + 0.011 * (1 - u) * (1 - v)),
          sign > 0,
        )
      }
    }
    label('V8 • induction badge', 0.147, 0.049, [-1.033, 0.725, 0], (c) => {
      c.fillStyle = '#17181a'
      c.fillRect(0, 0, 768, 256)
      c.textAlign = 'center'
      c.fillStyle = '#e7ecf0'
      c.font = 'bold italic 115px Arial,sans-serif'
      c.fillText('V8', 384, 110)
      c.font = 'bold 83px Arial,sans-serif'
      c.fillText('B I T U R B O', 384, 220)
    })
    box(steel, [-0.928, 0.724, 0], [0.074, 0.007, 0.124], 0.003)
    label('Affalterbach • serial plate', 0.117, 0.046, [-0.928, 0.728, 0], (c) => {
      c.fillStyle = '#bcbfc0'
      c.fillRect(0, 0, 768, 256)
      c.fillStyle = '#17191b'
      c.textAlign = 'center'
      c.font = 'bold 54px Arial,sans-serif'
      c.fillText('MERCEDES-AMG', 384, 70)
      c.font = 'italic 63px Times New Roman,serif'
      c.fillText('Affalterbach', 384, 150)
      c.font = '35px Arial,sans-serif'
      c.fillText('V I S I O N    •    0 0 1', 384, 215)
    })
  }
  function service() {
    box(carbon, [-0.558, 0.592, 0], [0.131, 0.157, 0.486], 0.02)
    box(blackMetal, [-0.558, 0.669, 0], [0.119, 0.023, 0.457], 0.01)
    for (let i = 0; i < 24; i++)
      box(cast, [-0.553, 0.681, -0.184 + i * 0.016], [0.091, 0.006, 0.007])
    for (const s of [-1, 1]) {
      const x = -0.563,
        z = s * 0.396
      const reservoir = s === 1
      cyl(reservoir ? nylon : steel, [x, 0.536, z], 0.082, 0.186, 'y', 24, 0.075)
      cyl(cast, [x, 0.625, z], 0.079, 0.025, 'y', 24, 0.064)
      cyl(reservoir ? rubber : alloy, [x, 0.646, z], 0.057, 0.022, 'y', 20)
      hoop(reservoir ? oil : steel, [x, 0.658, z], 0.038, 0.003)
      for (let i = 0; i < 10; i++) {
        const a = (2 * PI * i) / 10
        box(
          reservoir ? rubber : alloy,
          [x + 0.053 * Math.cos(a), 0.646, z + 0.053 * Math.sin(a)],
          [0.013, 0.019, 0.01],
          0.003,
        ).rotation.y = -a
      }
      box(reservoir ? oil : cast, [x, 0.658, z], [0.013, 0.005, 0.047], 0.002)
      pipe(
        flex,
        0.014,
        [x, 0.525, z - s * 0.069],
        [-0.613, 0.583, s * 0.267],
        [-0.712, 0.602, s * 0.282],
        [-0.788, 0.557, s * 0.275],
      )
      pipe(
        rubber,
        0.018,
        [x, 0.567, z + s * 0.047],
        [-0.652, 0.57, 0.46 * s],
        [-0.791, 0.55, 0.459 * s],
        [-0.894, 0.478, 0.423 * s],
      )
      pipe(
        bright,
        0.005,
        [-0.43, 0.676, s * 0.352],
        [-0.491, 0.675, s * 0.301],
        [-0.626, 0.676, s * 0.295],
        [-0.719, 0.617, s * 0.275],
      )
      for (const xPin of [-0.623, -0.49]) stud(xPin, 0.662, s * 0.304, 0.006)
      box(rubber, [-1.636, 0.585, 0.414 * s], [0.113, 0.143, 0.132], 0.011)
      box(reservoir ? red : blackMetal, [-1.636, 0.661, 0.414 * s], [0.092, 0.021, 0.107], 0.007)
      box(bright, [-1.636, 0.672, 0.414 * s], [0.008, 0.002, 0.047])
      if (reservoir) box(bright, [-1.636, 0.672, 0.414 * s], [0.047, 0.002, 0.008])
    }
    cyl(dark, [-0.773, 0.666, 0.251], 0.035, 0.054, 'y', 12)
    cyl(rubber, [-0.773, 0.696, 0.251], 0.038, 0.022, 'y', 12)
    box(oil, [-0.773, 0.708, 0.251], [0.01, 0.007, 0.044], 0.003)
    pipe(brass, 0.005, [-1.287, 0.485, -0.198], [-1.313, 0.546, -0.234], [-1.343, 0.632, -0.22])
    hoop(oil, [-1.343, 0.649, -0.22], 0.017, 0.004, 'x')
  }
  bulkheads()
  powerUnit()
  induction()
  service()
  return {
    setStyle(style: Style) {
      head.color.setHex({ plain: 0x454950, petrol: 0x103134, red: 0x441219 }[style])
      head.roughness = style === 'red' ? 0.265 : 0.336
    },
  }
}
