import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, PI, add, trace, tex, mat, patch, type Finish, type XYZ } from './geometry'

import type { Style } from './car'

export function createEngine(
  root: T.Group,
  { paint, dark, seal, chrome }: Finish,
  merge: (group: T.Group) => void,
) {
  const bay = new T.Group()
  bay.name = 'B16B • 1595 cc'
  root.add(bay)
  const variants: Record<Style, T.Group> = {
    plain: new T.Group(),
    spoon: new T.Group(),
    mugen: new T.Group(),
  }
  variants.plain.name = 'B16B • factory hardware'
  variants.spoon.name = 'Spoon • high flow intake'
  variants.mugen.name = 'Mugen • airbox kit'
  let body = bay
  function assembly(style: Style, build: () => void) {
    body = variants[style]
    build()
    body = bay
  }

  const alloy = mat(0xaba9a4, 0.5, 0.34),
    iron = mat(0x636464, 0.64, 0.42),
    plastic = mat(0x272829, 0.12, 0.43)
  const zinc = mat(0xc2a36e, 0.65, 0.36),
    tank = mat(0xcac5b5, 0.06, 0.55),
    yellow = mat(0xfcc303, 0.09, 0.36)
  const red = mat(0xd31817, 0.23, 0.54)
  alloy.name = 'B16B • cast aluminium'
  iron.name = 'Cylinder barrels'
  plastic.name = 'Intake housing'
  zinc.name = 'Plated unions'
  tank.name = 'Coolant reservoir'
  yellow.name = 'Service caps'
  red.name = 'VTEC red cam cover'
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
  const wire = finish('Spark plug leads', 0x253754, 0.08, 0.33)
  const bronze = finish('Stainless 4 into 1', 0xaf855c, 0.79, 0.324)
  const grille = finish('Air cleaner housing', 0x25282b, 0.076, 0.48)
  const brace = finish('Tower brace', 0xddded9, 0.58, 0.29)
  const tankCap = finish('Power steering cap', 0xb72f29, 0.063, 0.39)
  const intake = finish('Air inlet', 0x18191a, 0.12, 0.53)
  const steel = finish('Fuel rail', 0xa29578, 0.59, 0.31)
  const braceFace = finish('Tower brace • anodized', 0xb7bebf, 0.5, 0.32)
  const sparkShield = finish('B16B • plug cover', 0x898883, 0.51, 0.37)
  const induction = finish('B16B • induction duct', 0x16171b, 0.125, 0.42)
  const hose = finish('B16B • upper radiator hose', 0x191b1c, 0.075, 0.531)
  const shield = finish('Manifold shield', 0x898a87, 0.63, 0.42)
  const black = finish('Baffle', 0x18181a, 0.14, 0.7)
  const link = finish('Harness clips', 0x686c71, 0.28, 0.45)
  const caution = decal('CAUTION', '#dda728', '#141619', '900 83px sans-serif')
  const filter = decal('HONDA', '#292b2e', '#b5b5b2', 'bold 96px serif')
  const idTag = decal('GF-EK9   B16B   1595', '#283844', '#b4bfca', 'bold 56px monospace')
  const power = decal('12V   +       −', '#313434', '#eff1ec', 'bold 72px sans-serif')
  const oil = decal('OIL', '#232427', '#bec2c5', 'bold 116px sans-serif')
  const barTag = decal('HONDA   MOTOR   CO.', '#26292d', '#eceeed', 'bold 60px sans-serif')
  const warning = decal('DANGER    1.1', '#bf2320', '#fff5df', '900 85px sans-serif')
  function ring(m: Surface, p: XYZ, r: number, t: number, axis = 'Y') {
    const part = add(body, m.name, new T.TorusGeometry(r, t, 6, 24), m, ...p)
    if (axis === 'Y') part.rotation.x = PI * 0.5
    if (axis === 'X') part.rotation.y = PI * 0.5
    return part
  }

  // Red wrinkle enamel catches the light differently from the cast head.
  red.map = tex(256, 256, (c) => {
    let seed = 1549
    const noise = c.createImageData(256, 256)
    for (let i = 0; i < noise.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const value = 204 + (seed >>> 24) * 0.2
      noise.data.set([value, value, value, 255], i)
    }
    c.putImageData(noise, 0, 0)
  })
  red.map.wrapS = red.map.wrapT = T.RepeatWrapping
  red.map.repeat.set(2.3, 3.8)

  function engineBay() {
    box(seal, [-1.397, 0.202, 0], [0.91, 0.034, 1.154])
    box(dark, [-0.949, 0.451, 0], [0.054, 0.538, 1.16], 0.014)
    box(paint, [-0.946, 0.707, 0], [0.051, 0.028, 1.143], 0.007)
    tube(
      rubber,
      0.009,
      [-0.959, 0.711, -0.59],
      [-0.964, 0.717, -0.31],
      [-0.964, 0.717, 0.32],
      [-0.959, 0.711, 0.59],
    )
    for (const s of [-1, 1]) {
      box(paint, [-1.384, 0.388, 0.585 * s], [0.856, 0.389, 0.045], 0.019)
      box(paint, [-1.357, 0.574, 0.57 * s], [0.837, 0.085, 0.069], 0.026)
      box(paint, [-1.126, 0.621, 0.571 * s], [0.366, 0.131, 0.064], 0.025)
      box(black, [-1.355, 0.371, 0.553 * s], [0.682, 0.281, 0.042], 0.019)
      box(paint, [-1.444, 0.328, 0.477 * s], [0.916, 0.122, 0.071], 0.027)
      // Domed wheel wells and stamped top mounts.
      const x = -1.31
      const z = s * 0.491
      cyl(paint, [x, 0.461, z], 0.108, 0.355, 'Y', 28, 0.098)
      cyl(paint, [x, 0.632, z], 0.108, 0.035, 'Y', 28, 0.098)
      ring(paint, [x, 0.646, z], 0.086, 0.0065)
      cyl(seal, [x, 0.654, z], 0.051, 0.015, 'Y', 28)
      cyl(iron, [x, 0.662, z], 0.038, 0.009, 'Y', 28)
      cyl(black, [x, 0.666, z], 0.031, 0.008)
      cyl(chrome, [x, 0.671, z], 0.014, 0.007, 'Y', 6)
      cyl(zinc, [x, 0.677, z], 0.008, 0.007, 'Y', 12)
      for (const a of [0, PI / 2, PI, PI * 1.5]) {
        stud(x + 0.067 * Math.cos(a), 0.651, z + 0.067 * Math.sin(a))
      }
      for (const d of [-1, 1]) {
        tube(
          iron,
          0.009,
          [x + d * 0.066, 0.659, z],
          [x + d * 0.067, 0.661, z - s * 0.023],
          [x + d * 0.046, 0.67, z - s * 0.063],
          [x + 0.063, 0.675, z - s * 0.105],
        )
      }
      tube(
        iron,
        0.015,
        [x + 0.063, 0.673, z - s * 0.097],
        [x + 0.129, 0.69, z - s * 0.14],
        [x + 0.189, 0.694, z - s * 0.186],
      )
      box(iron, [x + 0.188, 0.692, z - s * 0.188], [0.048, 0.025, 0.068], 0.007)
      stud(x + 0.189, 0.703, z - s * 0.191, 0.0058)
      // Hard brake lines return along the firewall.
      for (let i = 0; i < 3; i++)
        tube(
          steel,
          0.0029,
          [-1.641, 0.442, s * (0.522 + i * 0.01)],
          [-1.409, 0.583, s * (0.54 + i * 0.009)],
          [-1.205, 0.617, s * (0.547 + i * 0.009)],
          [-1.023, 0.59, s * 0.53],
          [-0.997, 0.612 + i * 0.012, s * 0.374],
          [-0.997, 0.612 + i * 0.012, s * 0.19],
          [-0.997, 0.612 + i * 0.012, 0],
        )
      for (const x of [-1.733, -1.52, -1.36, -1.213, -1.048])
        stud(x, x > -1.31 ? 0.686 : 0.616, s * 0.577)
    }

    for (const z of [-0.304, -0.166, 0.017, 0.192, 0.344]) {
      box(intake, [-0.988, 0.624, z], [0.037, 0.047, 0.014], 0.005)
      stud(-0.983, 0.647, z, 0.004)
    }
    box(brace, [-1.121, 0.694, 0], [0.043, 0.026, 0.588], 0.01)
    box(braceFace, [-1.122, 0.706, 0], [0.024, 0.004, 0.571], 0.0015)
    assembly('plain', () => label(-1.121, 0.7086, -0.045, 0.1, 0.021, barTag))
    // Stiffener plates and harnesses on the firewall.
    for (const side of [-1, 1]) {
      box(paint, [-1.289, 0.606, 0.553 * side], [0.252, 0.057, 0.074], 0.024)
      box(paint, [-1.449, 0.424, 0.496 * side], [0.11, 0.137, 0.101], 0.02)
      box(black, [-1.435, 0.482, 0.464 * side], [0.076, 0.055, 0.069], 0.013)
      tube(
        rubber,
        0.012,
        [-1.683, 0.452, 0.534 * side],
        [-1.605, 0.474, 0.54 * side],
        [-1.486, 0.536, 0.531 * side],
        [-1.425, 0.571, 0.519 * side],
        [-1.32, 0.581, 0.555 * side],
      )
    }
    tube(
      rubber,
      0.012,
      [-1.092, 0.551, -0.398],
      [-1.067, 0.58, -0.333],
      [-1.024, 0.568, -0.206],
      [-1.015, 0.567, 0.047],
      [-1.026, 0.578, 0.21],
      [-1.042, 0.594, 0.227],
    )
    tube(
      intake,
      0.009,
      [-1.075, 0.527, 0.127],
      [-1.087, 0.603, 0.14],
      [-1.073, 0.641, 0.17],
      [-1.056, 0.653, 0.177],
      [-1.029, 0.652, 0.198],
      [-0.982, 0.654, 0.222],
      [-0.973, 0.663, 0.252],
    )
    // Driver-side brake booster, master cylinder, clutch reservoir and vacuum line.
    cyl(black, [-1.017, 0.539, -0.386], 0.111, 0.087, 'X', 28)
    cyl(iron, [-1.066, 0.553, -0.386], 0.046, 0.015, 'X', 18)
    cyl(alloy, [-1.111, 0.554, -0.386], 0.022, 0.111, 'X', 16)
    box(tank, [-1.103, 0.612, -0.389], [0.092, 0.082, 0.067], 0.019)
    cap(-1.108, 0.662, -0.388, 0.041, plastic)
    cyl(tank, [-1.075, 0.606, -0.505], 0.035, 0.082, 'Y', 20, 0.037)
    cap(-1.075, 0.657, -0.505, 0.036, plastic)
    tube(
      rubber,
      0.007,
      [-1.115, 0.55, -0.471],
      [-1.078, 0.562, -0.471],
      [-1.069, 0.642, -0.306],
      [-1.079, 0.614, -0.233],
      [-1.066, 0.566, -0.208],
    )
    for (let i = 0; i < 3; i++)
      tube(
        iron,
        0.003,
        [-1.101 - i * 0.015, 0.554, -0.399],
        [-1.086 - i * 0.016, 0.552, -0.438],
        [-1.091 - i * 0.009, 0.51, -0.468],
        [-1.123, 0.501, -0.509],
        [-1.19, 0.497, -0.532],
      )
  }
  function valveCover() {
    const x = -1.426,
      z = -0.111
    box(iron, [x, 0.353, z], [0.248, 0.254, 0.423], 0.037)
    box(black, [x, 0.23, z], [0.28, 0.068, 0.404], 0.019)
    box(alloy, [x, 0.51, z], [0.267, 0.137, 0.438], 0.02)
    box(black, [x, 0.576, z], [0.263, 0.008, 0.435], 0.004)
    box(red, [x, 0.591, z], [0.268, 0.023, 0.453], 0.008)
    box(red, [x, 0.61, z], [0.249, 0.036, 0.437], 0.014)
    for (const side of [-1, 1]) {
      const cam = x + 0.081 * side
      box(red, [cam, 0.618, z], [0.101, 0.071, 0.444], 0.017)
      box(red, [cam, 0.612, -0.306], [0.106, 0.078, 0.077], 0.015)
      cyl(iron, [cam, 0.584, 0.114], 0.035, 0.019, 'Z')
      cyl(red, [cam, 0.591, -0.332], 0.043, 0.023, 'Z')
      for (const d of [-0.254, -0.169, -0.073, 0.029, 0.098]) {
        const xx = cam + 0.047 * side
        cyl(red, [xx, 0.62, d], 0.015, 0.046)
        cyl(seal, [xx, 0.644, d], 0.012, 0.005)
        stud(xx, 0.644, d, 0.0065)
      }
    }
    const logo = (honda: boolean) => {
      const m = finish(honda ? 'Honda Motor Co.' : 'DOHC VTEC', 0xe5e1d7, 0.36, 0.34)
      m.map = tex(1024, 128, (c) => {
        c.fillStyle = '#fff'
        c.textBaseline = 'middle'
        if (honda) {
          c.lineWidth = 6
          c.strokeStyle = '#fff'
          c.beginPath()
          c.roundRect(7, 11, 130, 106, 24)
          c.stroke()
          c.fill(
            new Path2D(
              'M25 15 H42 Q52 54 58 56 H86 Q92 54 102 15 H119 L107 112 H90 C86 75 83 75 72 75 C61 75 58 75 54 112 H37Z',
            ),
          )
          c.font = '900 132px serif'
          c.scale(1.6, 1)
          c.fillText('HONDA', 101, 74, 530)
        } else {
          c.transform(1, 0, -0.22, 1, 27, 0)
          c.font = '900 82px sans-serif'
          c.fillText('DOHC', 4, 76, 260)
          c.font = '900 151px sans-serif'
          c.scale(1.73, 1)
          c.fillText('VTEC', 160, 68, 405)
        }
      })
      m.alphaTest = 0.45
      return m
    }
    label(x - 0.081, 0.6542, -0.105, 0.269, 0.035, logo(true))
    label(x + 0.081, 0.6542, -0.131, 0.243, 0.041, logo(false))

    // Punched lower seams and raised hardware around the cams.
    for (const side of [-1, 1]) {
      box(red, [x + side * 0.035, 0.64, -0.085], [0.008, 0.019, 0.395], 0.003)
      for (const zz of [-0.298, -0.253, -0.169, -0.071, 0.029, 0.09]) {
        const xx = x + side * 0.128
        ring(seal, [xx, 0.645, zz], 0.0103, 0.0015)
        if (zz === -0.298) stud(xx, 0.644, zz, 0.005)
      }
    }
    // Inspection strip set into the centre of the twin-cam casting.
    box(seal, [x, 0.629, -0.086], [0.071, 0.009, 0.393], 0.004)
    box(sparkShield, [x, 0.631, -0.099], [0.066, 0.012, 0.35], 0.005)
    for (const d of [-0.25, 0.04]) stud(x, 0.639, d, 0.0058)
    for (const s of [-1, 1])
      box(alloy, [x + s * 0.026, 0.637, -0.099], [0.004, 0.005, 0.337], 0.001)
    for (let i = 0; i < 4; i++) {
      const xx = x - 0.02 + 0.01 * i
      tube(
        wire,
        0.0048,
        [xx, 0.631, 0.059],
        [xx, 0.638, 0.112],
        [xx, 0.63, 0.141],
        [xx + 0.023, 0.614, 0.167],
        [x + 0.061 + (i % 2) * 0.03, 0.581 + Math.floor(i / 2) * 0.029, 0.211],
      )
      cyl(
        rubber,
        [x + 0.061 + (i % 2) * 0.03, 0.581 + Math.floor(i / 2) * 0.029, 0.207],
        0.011,
        0.032,
        'Z',
      )
    }
    box(rubber, [x, 0.644, 0.087], [0.053, 0.009, 0.014], 0.003)
    // Oil filler and dipstick.
    cyl(red, [x + 0.078, 0.643, 0.058], 0.038, 0.027)
    cap(x + 0.078, 0.662, 0.058, 0.032, plastic)
    box(rubber, [x + 0.078, 0.67, 0.058], [0.02, 0.008, 0.058], 0.003)
    label(x + 0.078, 0.6746, 0.058, 0.031, 0.01, oil)
    tube(
      iron,
      0.005,
      [x - 0.13, 0.443, -0.081],
      [x - 0.148, 0.539, -0.081],
      [x - 0.147, 0.603, -0.081],
    )
    cyl(yellow, [x - 0.147, 0.61, -0.081], 0.009, 0.025)
    ring(yellow, [x - 0.147, 0.63, -0.081], 0.016, 0.0048, 'X')
    // Distributor and cast gearbox.
    cyl(alloy, [x + 0.078, 0.575, 0.131], 0.046, 0.065, 'Z', 22)
    cyl(intake, [x + 0.078, 0.575, 0.174], 0.052, 0.053, 'Z', 24)
    box(iron, [x + 0.077, 0.565, 0.162], [0.092, 0.083, 0.054], 0.014)
    box(alloy, [-1.436, 0.372, 0.217], [0.292, 0.208, 0.265], 0.059)
    cyl(manifold, [-1.439, 0.367, 0.132], 0.138, 0.078, 'Z', 24)
    for (let i = 0; i < 5; i++) {
      box(iron, [-1.437, 0.387, 0.157 + i * 0.035], [0.272, 0.193, 0.012], 0.005)
    }
    box(iron, [-1.422, 0.471, 0.281], [0.079, 0.046, 0.273], 0.013)
    stud(-1.418, 0.491, 0.324, 0.014)
    tube(
      black,
      0.016,
      [-1.424, 0.42, 0.236],
      [-1.451, 0.502, 0.186],
      [-1.36, 0.493, 0.126],
      [-1.274, 0.567, 0.113],
    )
  }

  function sportsDetails(spoon: boolean) {
    const mark = spoon ? 'SPOON   SPORTS' : '無限   MUGEN'
    const labelName = spoon ? 'SPOON' : 'MUGEN'
    const markInk = decal(
      mark,
      spoon ? '#ffcf00' : '#12141a',
      spoon ? '#01265a' : '#fcd37b',
      'italic 900 109px Arial',
      882,
    )
    const logo = decal(
      labelName,
      spoon ? '#173998' : '#161719',
      spoon ? 'white' : '#f7c472',
      'italic 900 115px Arial',
      570,
    )
    const main = finish(
      spoon ? 'Spoon • ultramarine fittings' : 'Mugen • red fittings',
      spoon ? 0x064eb9 : 0xb70f1a,
      0.26,
      0.312,
    )
    label(-1.121, 0.7086, 0, 0.163, 0.021, markInk)
    label(-1.426, 0.6376, -0.104, 0.163, 0.033, logo)
    // Coloured silicone couplers, worm-drive clamps and top-mount adjusters.
    for (const [x, y, z] of [
      [-1.315, 0.546, 0.347],
      [-1.409, 0.542, 0.355],
    ]) {
      cyl(main, [x, y, z], 0.0503, 0.042, 'X', 40)
      for (const d of [-0.016, 0.016]) {
        cyl(chrome, [x + d, y, z], 0.05135, 0.007, 'X', 40)
        box(zinc, [x + d, y + 0.051, z], [0.009, 0.01, 0.025], 0.003)
      }
    }
    for (const side of [-1, 1]) {
      ring(main, [-1.31, 0.655, side * 0.491], 0.058, 0.006)
      cyl(main, [-1.31, 0.681, side * 0.491], 0.013, 0.009, 'Y', 12)
      box(chrome, [-1.31, 0.686, side * 0.491], [0.014, 0.002, 0.003], 0.0008)
    }
    // Machined oil filler cap with knurled edge.
    cyl(main, [-1.348, 0.671, 0.058], 0.034, 0.013, 'Y', 50)
    for (let j = 0; j < 24; j++) {
      const a = (2 * PI * j) / 24
      cyl(
        main,
        [-1.348 + 0.033 * Math.cos(a), 0.671, 0.058 + 0.033 * Math.sin(a)],
        0.002,
        0.012,
        'Y',
        6,
      )
    }
    cyl(chrome, [-1.348, 0.678, 0.058], 0.027, 0.003, 'Y', 46)
    cyl(black, [-1.348, 0.681, 0.058], 0.025, 0.004, 'Y', 46)
    label(-1.348, 0.6834, 0.058, 0.038, 0.011, logo)
    return { main, markInk }
  }
  function spoonFilter() {
    const { main, markInk } = sportsDetails(true)
    const x = -1.67,
      y = 0.526,
      z = 0.41
    const foam = finish('Spoon • filter folds', 0xe71f2a, 0.045, 0.67)
    const edge = finish('Spoon • filter ring', 0x293248, 0.26, 0.24)
    // Fresh air feed under the open, radiused filter.
    box(black, [x, 0.36, z], [0.26, 0.044, 0.249], 0.017)
    box(alloy, [x, 0.424, z - 0.123], [0.246, 0.159, 0.005], 0.002)
    cyl(chrome, [-1.545, y, z], 0.051, 0.072, 'X', 36)
    cyl(main, [-1.568, y, z], 0.061, 0.039, 'X', 36)
    ring(chrome, [-1.554, y, z], 0.061, 0.003, 'X')
    const surface = (u: number, v: number, offset = 0) => {
      const a = 2 * PI * u
      const r =
        (0.103 + 0.011 * Math.sin(PI * v) + 0.0038 * Math.cos(2 * PI * u * 48) + offset) *
        (1 - 0.24 * v ** 5)
      return V(-1.594 - v * 0.156, y + r * Math.cos(a), z + r * Math.sin(a))
    }
    patch(body, foam.name, foam, 288, 15, surface)
    for (let i = 0; i < 12; i++) {
      const u = i / 12
      trace(
        body,
        'Filter retainer',
        chrome,
        0.0011,
        Array.from({ length: 11 }, (_, j) => surface(u, j / 10, 0.0011)),
        5,
        false,
        12,
      )
    }
    for (const [x, r] of [
      [-1.595, 0.11],
      [-1.751, 0.083],
    ]) {
      cyl(edge, [x, y, z], r, 0.016, 'X', 56)
      ring(chrome, [x, y, z], r, 0.002, 'X')
    }
    cyl(main, [-1.762, y, z], 0.059, 0.014, 'X', 32)
    box(main, [-1.666, 0.644, z], [0.033, 0.009, 0.132], 0.004)
    label(-1.666, 0.649, z, 0.12, 0.024, markInk)
  }
  function mugenHousing() {
    const { main, markInk } = sportsDetails(false)
    const carbon = finish('Mugen • carbon airbox', 0x363840, 0.41, 0.235)
    carbon.map = tex(512, 512, (c) => {
      c.fillStyle = '#888a96'
      c.fillRect(0, 0, 512, 512)
      c.translate(256, 256)
      c.rotate(-0.61)
      for (let i = -47; i <= 47; i++)
        for (let j = -47; j <= 47; j++) {
          const row = ((i + j) & 3) < 2
          c.fillStyle = row ? '#cccdd0' : '#595a65'
          c.fillRect(i * 8, j * 8, row ? 7 : 8, row ? 8 : 7)
        }
    })
    const x = -1.659,
      z = 0.404
    box(black, [x, 0.434, z], [0.241, 0.158, 0.248], 0.045)
    box(iron, [x, 0.504, z], [0.272, 0.017, 0.268], 0.007)
    box(carbon, [x, 0.544, z], [0.269, 0.078, 0.264], 0.034)
    box(carbon, [x + 0.024, 0.581, z], [0.19, 0.04, 0.184], 0.018)
    label(x + 0.024, 0.602, z, 0.143, 0.029, markInk)
    for (const side of [-1, 1]) {
      for (const d of [-1, 1]) {
        cyl(main, [x + d * 0.094, 0.582, z + side * 0.093], 0.008, 0.004)
        stud(x + d * 0.094, 0.585, z + side * 0.093, 0.005)
      }
      box(main, [x - 0.08, 0.584, z + side * 0.061], [0.007, 0.006, 0.083], 0.002)
    }
  }

  function intakeSystem() {
    // Rear-facing P73 plenum with short runners and individual injector plugs.
    const x = -1.164
    cyl(manifold, [x, 0.548, -0.097], 0.059, 0.408, 'Z', 28, 0.068)
    cyl(iron, [x, 0.548, -0.292], 0.062, 0.016, 'Z')
    cyl(alloy, [x, 0.548, 0.077], 0.069, 0.015, 'Z', 24)
    box(manifold, [x, 0.558, -0.113], [0.095, 0.067, 0.367], 0.02)
    for (let i = 0; i < 4; i++) {
      const z = -0.223 + i * 0.089
      tube(
        manifold,
        0.029,
        [-1.312, 0.529, z],
        [-1.255, 0.542, z],
        [-1.201, 0.536, z],
        [-1.166, 0.519, z],
        [-1.155, 0.486, z],
        [-1.175, 0.469, z],
        [-1.204, 0.488, z],
        [-1.211, 0.52, z],
      )
      cyl(iron, [-1.289, 0.535, z], 0.037, 0.016, 'X', 16)
      cyl(zinc, [-1.269, 0.561, z], 0.013, 0.038, 'Y', 12)
      cyl(plastic, [-1.269, 0.574, z], 0.014, 0.015, 'Y', 12)
      box(rubber, [-1.252, 0.575, z], [0.028, 0.027, 0.024], 0.004)
      tube(
        dark,
        0.0048,
        [-1.249, 0.58, z],
        [-1.23, 0.591, z],
        [-1.225, 0.599, z + 0.029],
        [-1.208, 0.605, z + 0.033],
      )
    }
    tube(
      black,
      0.011,
      [-1.19, 0.512, -0.399],
      [-1.212, 0.6, -0.322],
      [-1.211, 0.603, -0.173],
      [-1.21, 0.603, 0],
      [-1.207, 0.597, 0.061],
      [-1.2, 0.528, 0.089],
    )
    cyl(steel, [-1.267, 0.598, -0.093], 0.014, 0.399, 'Z', 8)
    for (const z of [-0.239, -0.053, 0.059]) {
      box(iron, [-1.274, 0.587, z], [0.06, 0.019, 0.016], 0.003)
      stud(-1.293, 0.597, z)
    }
    cyl(steel, [-1.263, 0.609, 0.088], 0.023, 0.048, 'Y', 16, 0.016)
    tube(
      rubber,
      0.007,
      [-1.263, 0.63, 0.087],
      [-1.227, 0.641, 0.064],
      [-1.181, 0.615, 0.03],
      [-1.183, 0.598, 0.019],
    )
    tube(
      black,
      0.009,
      [-1.261, 0.598, 0.106],
      [-1.253, 0.55, 0.194],
      [-1.208, 0.533, 0.261],
      [-1.134, 0.515, 0.206],
      [-1.052, 0.593, 0.208],
      [-1.042, 0.61, 0.291],
    )
    tube(
      black,
      0.01,
      [-1.268, 0.6, -0.286],
      [-1.258, 0.593, -0.326],
      [-1.244, 0.583, -0.369],
      [-1.151, 0.56, -0.329],
      [-1.122, 0.521, -0.267],
    )
    // Throttle cable and cast body
    cyl(alloy, [x, 0.55, 0.141], 0.051, 0.094, 'Z', 22)
    box(iron, [x, 0.557, 0.125], [0.116, 0.108, 0.018], 0.009)
    cyl(zinc, [x, 0.553, 0.146], 0.036, 0.105, 'X', 24)
    cyl(iron, [x - 0.061, 0.553, 0.146], 0.028, 0.017, 'X')
    ring(seal, [x - 0.068, 0.553, 0.146], 0.023, 0.003, 'X')
    tube(
      dark,
      0.004,
      [-1.232, 0.578, 0.146],
      [-1.234, 0.611, 0.067],
      [-1.234, 0.624, -0.14],
      [-1.221, 0.616, -0.256],
      [-1.143, 0.632, -0.31],
      [-1.051, 0.636, -0.282],
      [-0.958, 0.574, -0.237],
    )
    // Regulator return and brake vacuum takeoff.
    tube(
      rubber,
      0.009,
      [-1.106, 0.53, -0.227],
      [-1.083, 0.581, -0.218],
      [-1.091, 0.635, -0.141],
      [-1.085, 0.641, -0.052],
      [-1.057, 0.615, 0.018],
      [-1.09, 0.564, 0.042],
    )
    tube(
      black,
      0.005,
      [-1.179, 0.561, -0.267],
      [-1.157, 0.624, -0.261],
      [-1.178, 0.636, -0.167],
      [-1.18, 0.633, -0.113],
      [-1.148, 0.586, -0.106],
    )
    tube(
      plastic,
      0.005,
      [-1.161, 0.521, 0.118],
      [-1.177, 0.614, 0.111],
      [-1.194, 0.627, 0.115],
      [-1.202, 0.656, 0.105],
      [-1.254, 0.641, 0.082],
      [-1.275, 0.599, 0.077],
    )
    cyl(iron, [-1.149, 0.606, -0.106], 0.012, 0.031, 'Y', 8)
    cyl(iron, [-1.165, 0.608, -0.269], 0.013, 0.016, 'Y', 8)
    cyl(iron, [-1.18, 0.612, 0.026], 0.013, 0.013, 'Y', 8)
    // Air box with lid ribs, filter seal and four spring clips.
    const bx = -1.659,
      bz = 0.408
    assembly('plain', () => {
      box(rubber, [bx, 0.419, bz], [0.265, 0.171, 0.261], 0.039)
      box(black, [bx, 0.49, bz], [0.286, 0.037, 0.279], 0.014)
      box(grille, [bx, 0.535, bz], [0.259, 0.073, 0.253], 0.026)
      box(plastic, [bx, 0.572, bz], [0.166, 0.025, 0.23], 0.009)
      for (let i = 0; i < 8; i++) {
        const xx = bx - 0.068 + i * 0.019
        box(grille, [xx, 0.586, bz], [0.008, 0.008, 0.213], 0.003)
      }
      for (const s of [-1, 1])
        for (const d of [-1, 1]) {
          const xx = bx + 0.076 * d
          tube(
            iron,
            0.003,
            [xx, 0.467, bz + s * 0.125],
            [xx, 0.495, bz + s * 0.143],
            [xx, 0.527, bz + s * 0.129],
            [xx, 0.528, bz + s * 0.12],
          )
        }
      label(bx - 0.101, 0.572, bz, 0.105, 0.024, filter)
    })
    assembly('spoon', spoonFilter)
    assembly('mugen', mugenHousing)
    const elbow: XYZ[] = [
      [x, 0.551, 0.188],
      [-1.163, 0.551, 0.255],
      [-1.207, 0.551, 0.324],
      [-1.268, 0.548, 0.346],
      [-1.382, 0.545, 0.35],
      [-1.461, 0.539, 0.372],
      [-1.538, 0.528, bz],
    ]
    tube(induction, 0.047, ...elbow)
    for (const z of [0.19, 0.207, 0.222])
      ring(z === 0.207 ? alloy : rubber, [x, 0.551, z], 0.047, 0.0035, 'Z')
    assembly('plain', () => {
      for (let i = 0; i < 8; i++)
        ring(
          rubber,
          [-1.268 - i * 0.016, 0.548 - i * 0.00043, 0.346 + i * 0.00057],
          0.046,
          0.0064,
          'X',
        )
    })
    for (const d of [-0.01, 0.001, 0.013]) {
      ring(d === 0.001 ? link : rubber, [-1.489 + d, 0.536, 0.384], 0.049, 0.0044, 'X').rotation.y =
        2
    }
    tube(
      iron,
      0.006,
      [-1.326, 0.615, -0.024],
      [-1.287, 0.622, -0.013],
      [-1.282, 0.623, 0.049],
      [-1.281, 0.606, 0.207],
      [-1.318, 0.593, 0.231],
      [-1.32, 0.561, 0.298],
    )
    tube(
      rubber,
      0.011,
      [-1.298, 0.61, 0.029],
      [-1.274, 0.622, 0.042],
      [-1.277, 0.621, 0.119],
      [-1.272, 0.581, 0.214],
      [-1.28, 0.569, 0.316],
    )
    for (const z of [0.044, 0.113, 0.158])
      cyl(link, [-1.28, 0.621 - Math.max(0, z - 0.12) * 0.37, z], 0.014, 0.009, 'Z', 15)
  }

  function exhaustSystem() {
    const x = -1.565
    box(iron, [x, 0.516, -0.087], [0.018, 0.081, 0.355], 0.008)
    for (let i = 0; i < 4; i++) {
      const z = -0.221 + i * 0.089
      const left = i < 2 ? -1 : 1
      const offset = i === 0 || i === 3 ? 0 : 0.052
      cyl(steel, [x - 0.008, 0.516, z], 0.031, 0.011, 'X', 18)
      tube(
        bronze,
        0.021,
        [x - 0.009, 0.517, z],
        [x - 0.052, 0.528, z],
        [x - 0.096 - offset, 0.502, z + 0.007],
        [x - 0.109 - offset, 0.461, z + 0.008],
        [x - 0.095 - offset, 0.385, z - 0.005 * left],
        [x - 0.037 - offset, 0.298, -0.097 + 0.039 * left],
        [x + 0.039, 0.232, -0.093 + 0.035 * left],
        [x + 0.113, 0.228, -0.071 + 0.033 * left],
      )
      cyl(iron, [x - 0.014, 0.551, z - 0.022], 0.007, 0.018, 'X', 6)
    }
    cyl(iron, [-1.364, 0.242, -0.064], 0.058, 0.173, 'X', 24, 0.031)
    assembly('plain', () => {
      // Guard is raised at each pipe exit, folded over its front lip.
      const shroud = (u: number, v: number) => {
        const z = -0.263 + u * 0.358
        const lift = 0.007 * Math.cos((u - 0.125) * 8 * PI)
        return V(-1.579 - 0.086 * v, 0.571 + lift - 0.036 * v ** 3, z)
      }
      patch(body, shield.name, shield, 72, 10, shroud)
      for (const t of [0, 1])
        tube(
          shield,
          0.0027,
          ...Array.from({ length: 73 }, (_, i): XYZ => shroud(i / 72, t).toArray() as XYZ),
        )
      for (const u of [0.053, 0.47, 0.944]) {
        const a = shroud(u, 0.37)
        stud(a.x, a.y, a.z, 0.008)
      }
    })
    // Oxygen sensor at the collector.
    cyl(zinc, [-1.577, 0.274, -0.157], 0.012, 0.042, 'Z', 6)
    tube(
      dark,
      0.004,
      [-1.577, 0.274, -0.172],
      [-1.621, 0.322, -0.222],
      [-1.649, 0.455, -0.285],
      [-1.53, 0.524, -0.295],
      [-1.436, 0.531, -0.314],
    )
  }

  function driveSystem() {
    const z = -0.384
    // Black upper belt shroud and machined accessory pulleys
    for (const d of [-1, 1]) cyl(black, [-1.426 + d * 0.079, 0.588, -0.335], 0.052, 0.037, 'Z', 24)
    box(black, [-1.426, 0.466, -0.335], [0.257, 0.244, 0.036], 0.016)
    box(iron, [-1.417, 0.481, -0.395], [0.101, 0.059, 0.165], 0.017)
    stud(-1.417, 0.513, -0.429, 0.011)
    stud(-1.417, 0.513, -0.368, 0.011)
    const pulleys: XYZ[] = [
      [-1.416, 0.348, 0.067],
      [-1.64, 0.378, 0.052],
      [-1.619, 0.534, 0.061],
      [-1.439, 0.492, 0.041],
    ]
    for (const [x, y, r] of pulleys) {
      cyl(plastic, [x, y, z], r, 0.029, 'Z', 28)
      cyl(iron, [x, y, z - 0.017], r * 0.91, 0.008, 'Z', 24)
      cyl(seal, [x, y, z - 0.021], r * 0.689, 0.008, 'Z', 24)
      cyl(iron, [x, y, z - 0.023], r * 0.325, 0.009, 'Z')
      cyl(zinc, [x, y, z - 0.03], 0.011, 0.016, 'Z', 6)
      for (let k = 0; k < 4; k++) ring(black, [x, y, z - 0.008 + k * 0.005], r, 0.0026, 'Z')
    }
    const loop: XYZ[] = [
      [-1.35, 0.336, z],
      [-1.391, 0.281, z],
      [-1.63, 0.326, z],
      [-1.69, 0.369, z],
      [-1.68, 0.541, z],
      [-1.631, 0.596, z],
      [-1.442, 0.535, z],
      [-1.395, 0.49, z],
      [-1.35, 0.336, z],
    ]
    for (let i = 0; i < 4; i++)
      tube(rubber, 0.0045, ...loop.map(([x, y, z]): XYZ => [x, y, z - 0.009 + 0.006 * i]))
    cyl(iron, [-1.642, 0.381, -0.312], 0.069, 0.116, 'Z', 28)
    cyl(alloy, [-1.619, 0.534, -0.325], 0.049, 0.086, 'Z')
    for (let i = 0; i < 7; i++)
      cyl(shield, [-1.642, 0.381, -0.348 + i * 0.011], 0.072, 0.004, 'Z', 22)
    box(alloy, [-1.611, 0.577, -0.316], [0.081, 0.027, 0.067], 0.008)
    stud(-1.635, 0.591, -0.309, 0.009)
    tube(
      iron,
      0.009,
      [-1.606, 0.586, -0.334],
      [-1.584, 0.612, -0.337],
      [-1.536, 0.614, -0.361],
      [-1.483, 0.565, -0.364],
      [-1.43, 0.55, -0.373],
    )
    tube(
      rubber,
      0.011,
      [-1.423, 0.55, -0.373],
      [-1.385, 0.553, -0.375],
      [-1.303, 0.599, -0.365],
      [-1.215, 0.606, -0.364],
      [-1.137, 0.562, -0.419],
    )
    cyl(zinc, [-1.43, 0.552, -0.373], 0.013, 0.033, 'X', 6)
    for (const i of [0, 1, 2])
      tube(
        iron,
        0.004,
        [-1.641, 0.387, -0.329 - i * 0.012],
        [-1.689, 0.447, -0.327 - i * 0.012],
        [-1.721, 0.459, -0.358 - i * 0.012],
        [-1.731, 0.418, -0.475 - i * 0.012],
        [-1.686, 0.364, -0.528 - i * 0.012],
        [-1.501, 0.375, -0.513 - i * 0.012],
      )
  }

  function reservoirs() {
    for (const [x, y, z, r] of [
      [-1.649, 0.593, -0.496, 0.031],
      [-1.768, 0.57, -0.488, 0.031],
      [-1.757, 0.544, -0.394, 0.032],
      [-1.108, 0.662, -0.388, 0.041],
      [-1.075, 0.657, -0.505, 0.036],
      [-1.348, 0.662, 0.058, 0.032],
    ]) {
      const m = z === -0.496 ? tankCap : z === -0.488 ? yellow : plastic
      for (let k = 0; k < 18; k++) {
        const a = (PI * k) / 9
        box(m, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [0.003, 0.0125, 0.004]).rotation.y =
          -a
      }
      ring(m, [x, y + 0.008, z], r * 0.71, 0.0015)
    }
    // Power steering, windscreen washer and coolant service points.
    cyl(tank, [-1.649, 0.515, -0.496], 0.054, 0.133, 'Y', 24)
    cyl(tank, [-1.649, 0.566, -0.496], 0.06, 0.037, 'Y', 24, 0.044)
    ring(plastic, [-1.649, 0.489, -0.496], 0.054, 0.005)
    cap(-1.649, 0.593, -0.496, 0.031, tankCap)
    tube(
      rubber,
      0.011,
      [-1.652, 0.489, -0.454],
      [-1.668, 0.47, -0.413],
      [-1.69, 0.514, -0.346],
      [-1.672, 0.56, -0.318],
      [-1.632, 0.551, -0.311],
    )
    box(tank, [-1.768, 0.471, -0.488], [0.079, 0.189, 0.096], 0.018)
    cap(-1.768, 0.57, -0.488, 0.031, yellow)
    box(tank, [-1.757, 0.455, -0.394], [0.064, 0.158, 0.07], 0.011)
    cap(-1.757, 0.544, -0.394, 0.032, plastic)
    tube(
      black,
      0.005,
      [-1.751, 0.545, -0.4],
      [-1.719, 0.575, -0.409],
      [-1.714, 0.583, -0.366],
      [-1.764, 0.573, -0.259],
      [-1.8, 0.562, -0.132],
      [-1.822, 0.569, 0.088],
    )

    // Alternator lead and radiator fan loom.
    tube(
      black,
      0.008,
      [-1.808, 0.419, 0.109],
      [-1.781, 0.51, 0.146],
      [-1.761, 0.51, 0.226],
      [-1.654, 0.505, 0.22],
      [-1.576, 0.52, 0.166],
      [-1.508, 0.51, 0.177],
      [-1.422, 0.488, 0.214],
    )
    tube(
      rubber,
      0.007,
      [-1.452, 0.446, 0.151],
      [-1.522, 0.48, 0.191],
      [-1.558, 0.545, 0.199],
      [-1.512, 0.547, 0.234],
      [-1.461, 0.526, 0.255],
      [-1.373, 0.514, 0.228],
      [-1.331, 0.511, 0.237],
    )
    tube(
      plastic,
      0.007,
      [-1.269, 0.542, 0.092],
      [-1.357, 0.568, 0.162],
      [-1.388, 0.548, 0.223],
      [-1.504, 0.544, 0.24],
      [-1.545, 0.541, 0.214],
      [-1.549, 0.49, 0.166],
    )
    for (const zz of [0.169, 0.21]) {
      box(black, [-1.562, 0.534, zz], [0.034, 0.026, 0.021], 0.005)
      box(link, [-1.569, 0.535, zz], [0.006, 0.028, 0.023], 0.002)
    }
    for (let i = 0; i < 4; i++) {
      const zz = 0.088 + i * 0.037
      tube(
        black,
        0.003,
        [-1.548, 0.472, zz],
        [-1.569, 0.5, zz + 0.02],
        [-1.581, 0.515, 0.211],
        [-1.577, 0.526, 0.213],
        [-1.561, 0.539, 0.209],
      )
    }
    // Battery hold-down bracket and the fuse cover.
    const x = -1.069,
      z = 0.334
    box(black, [x, 0.454, z], [0.164, 0.226, 0.215], 0.01)
    box(plastic, [x, 0.569, z], [0.167, 0.034, 0.218], 0.007)
    box(dark, [x, 0.588, z], [0.163, 0.01, 0.019], 0.003)
    label(x + 0.009, 0.5865, z + 0.044, 0.06, 0.062, power)
    for (const z0 of [-0.059, -0.026, 0.026, 0.059])
      cyl(intake, [x + 0.047, 0.587, z + z0], 0.012, 0.006, 'Y', 16)
    for (const d of [-1, 1]) {
      const zz = z + 0.084 * d
      cyl(alloy, [x - 0.039, 0.594, zz], 0.012, 0.021)
      tube(
        black,
        0.009,
        [x - 0.043, 0.595, zz],
        [x - 0.083, 0.598, zz],
        [x - 0.121, 0.584, zz],
        [x - 0.139, 0.526, zz + 0.04],
        [x - 0.159, 0.468, zz + 0.051],
      )
      stud(x + 0.071 * d, 0.593, z)
    }
    box(tankCap, [x - 0.042, 0.608, z - 0.084], [0.052, 0.043, 0.05], 0.007)
    box(grille, [x, 0.541, 0.508], [0.162, 0.099, 0.107], 0.01)
    box(intake, [x, 0.594, 0.508], [0.169, 0.019, 0.111], 0.008)
    for (let j = 0; j < 6; j++)
      box(plastic, [x - 0.054 + j * 0.019, 0.604, 0.504], [0.013, 0.002, 0.051], 0.001)
    label(x, 0.6055, 0.542, 0.066, 0.018, caution)
    tube(
      black,
      0.015,
      [-1.023, 0.549, 0.501],
      [-1.05, 0.505, 0.524],
      [-1.161, 0.416, 0.562],
      [-1.383, 0.419, 0.52],
      [-1.537, 0.393, 0.52],
    )
  }

  function radiator() {
    const x = -1.837
    box(black, [x, 0.392, 0], [0.037, 0.339, 0.835], 0.011)
    for (let n = 0; n < 41; n++) box(iron, [x + 0.019, 0.249 + n * 0.007, 0], [0.004, 0.003, 0.815])
    for (const s of [-1, 1]) {
      const z = 0.204 * s
      ring(black, [-1.804, 0.38, z], 0.14, 0.011, 'X')
      cyl(plastic, [-1.792, 0.38, z], 0.051, 0.063, 'X', 24)
      cyl(iron, [-1.754, 0.38, z], 0.035, 0.02, 'X', 20)
      for (let k = 0; k < 8; k++) {
        const a = (PI * k) / 4
        const obj = box(
          grille,
          [-1.8, 0.38 + 0.087 * Math.cos(a), z + 0.087 * Math.sin(a)],
          [0.012, 0.099, 0.047],
          0.005,
        )
        obj.rotation.set(a + 0.29, 0.22, 0, 'XYZ')
      }
      for (const h of [-0.105, 0.105]) {
        tube(
          black,
          0.007,
          [x + 0.05, 0.387, z],
          [x + 0.049, 0.387 + h * 0.59, z + h * 0.51],
          [x + 0.039, 0.38 + h, z + h],
        )
      }
    }
    box(intake, [x, 0.548, 0], [0.053, 0.038, 0.863], 0.009)
    box(alloy, [x, 0.528, 0], [0.051, 0.013, 0.843], 0.004)
    for (let i = 0; i < 44; i++)
      box(iron, [x + 0.025, 0.528, -0.406 + i * 0.019], [0.015, 0.014, 0.005], 0.002)
    const neck = 0.083
    cyl(plastic, [x, 0.569, neck], 0.027, 0.031)
    box(alloy, [x, 0.59, neck], [0.037, 0.013, 0.071], 0.006)
    cyl(alloy, [x, 0.593, neck], 0.029, 0.012, 'Y', 22)
    label(x, 0.6, neck, 0.041, 0.019, warning)
    tube(
      hose,
      0.021,
      [x, 0.544, 0.184],
      [-1.773, 0.551, 0.184],
      [-1.687, 0.54, 0.176],
      [-1.62, 0.499, 0.155],
      [-1.513, 0.533, 0.135],
    )
    for (const t of [-1.791, -1.76]) cyl(link, [t, 0.551, 0.184], 0.023, 0.01, 'X')
    tube(
      rubber,
      0.018,
      [x, 0.283, -0.244],
      [-1.748, 0.304, -0.273],
      [-1.727, 0.409, -0.247],
      [-1.727, 0.423, -0.15],
      [-1.731, 0.419, 0.075],
      [-1.668, 0.407, 0.165],
      [-1.557, 0.394, 0.157],
    )
    for (const sign of [-1, 1]) {
      box(black, [-1.84, 0.505, sign * 0.459], [0.147, 0.117, 0.098], 0.019)
      tube(
        paint,
        0.016,
        [-1.905, 0.542, sign * 0.478],
        [-1.863, 0.552, sign * 0.485],
        [-1.821, 0.567, sign * 0.537],
        [-1.754, 0.58, sign * 0.566],
      )
    }
    // Stamped upper tie bar and the central hood release.
    box(paint, [-1.897, 0.546, 0], [0.083, 0.049, 1.014], 0.012)
    box(paint, [-1.921, 0.567, 0], [0.017, 0.018, 1.022], 0.005)
    box(iron, [-1.896, 0.532, 0], [0.079, 0.092, 0.115], 0.011)
    box(black, [-1.906, 0.577, 0], [0.062, 0.016, 0.097], 0.006)
    tube(
      alloy,
      0.005,
      [-1.911, 0.562, -0.018],
      [-1.905, 0.584, -0.015],
      [-1.896, 0.587, -0.003],
      [-1.897, 0.58, 0.009],
      [-1.905, 0.578, 0.019],
    )
    for (const s of [-1, 1]) {
      for (const h of [0.075, 0.174, 0.27, 0.445]) stud(-1.89, 0.572, s * h)
      box(plastic, [-1.862, 0.567, s * 0.341], [0.103, 0.013, 0.044], 0.005)
      cyl(rubber, [x, 0.571, s * 0.341], 0.024, 0.018)
      cyl(iron, [x, 0.583, s * 0.341], 0.009, 0.008, 'Y', 6)
      stud(-1.895, 0.573, s * 0.341)
      for (const d of [0.23, 0.305, 0.399, 0.472]) cyl(dark, [-1.885, 0.571, d * s], 0.009, 0.002)
    }
    label(-1.891, 0.5713, -0.122, 0.062, 0.029, caution)
    label(-1.892, 0.5712, 0.124, 0.076, 0.026, idTag)
  }

  // Use a separate set of vertex colours on the bay hardware for the
  // occlusion of the lower block by the rails, cover and collector.
  function shadeHardware(body: T.Group) {
    const finishes = new Set([
      alloy,
      iron,
      plastic,
      zinc,
      tank,
      steel,
      rubber,
      bronze,
      grille,
      shield,
      link,
      manifold,
      black,
    ])
    const pos = new T.Vector3()
    for (const child of body.children) {
      if (!(child instanceof T.Mesh) || !finishes.has(child.material)) continue
      child.material.vertexColors = true
      child.updateMatrix()
      const vertices = child.geometry.getAttribute('position')
      const colors = new Float32Array(vertices.count * 3)
      for (let i = 0; i < vertices.count; i++) {
        pos.fromBufferAttribute(vertices, i).applyMatrix4(child.matrix)
        const h = Math.min(1, Math.max(0, (pos.y - 0.23) / 0.392))
        const d =
          Math.min(1, Math.max(0, (pos.x + 1.83) / 0.17)) *
          Math.min(1, Math.max(0, (-pos.x - 0.955) / 0.115))
        const v = (0.105 + 0.895 * h * h) * (1 - 0.46 * d * (1 - h))
        colors.set([v, v, v], i * 3)
      }
      child.geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    }
  }

  engineBay()
  valveCover()
  intakeSystem()
  exhaustSystem()
  driveSystem()
  reservoirs()
  radiator()
  shadeHardware(bay)
  for (const variant of Object.values(variants)) {
    shadeHardware(variant)
    merge(variant)
    variant.userData.dynamic = true
    bay.add(variant)
  }
  function setStyle(style: Style) {
    const spoon = style === 'spoon',
      race = style !== 'plain'
    for (const key of Object.keys(variants) as Style[]) variants[key].visible = style === key
    red.name = spoon
      ? 'Spoon • yellow cam cover'
      : race
        ? 'Mugen • vermilion cam cover'
        : 'VTEC red cam cover'
    red.color.setHex(spoon ? 0xffc90d : race ? 0xd41e0a : 0xe31c19)
    brace.color.setHex(spoon ? 0x1255d7 : race ? 0xae1521 : 0xddded9)
    braceFace.color.setHex(spoon ? 0x0263ed : race ? 0x1f1d22 : 0xb7bebf)
    sparkShield.color.setHex(spoon ? 0x163484 : race ? 0x18171a : 0xb2b1a8)
    sparkShield.metalness = race ? 0.22 : 0.54
    hose.color.setHex(spoon ? 0x0b54cb : race ? 0xbc1223 : 0x181a1f)
    wire.color.setHex(spoon ? 0x1240e4 : race ? 0xd71112 : 0x283137)
    induction.color.setHex(spoon ? 0xf5f6f8 : race ? 0x383c48 : 0x16171b)
    induction.metalness = spoon ? 0.89 : race ? 0.52 : 0.125
    induction.roughness = spoon ? 0.221 : 0.412
    bronze.color.setHex(spoon ? 0xf6d097 : race ? 0xccc3c1 : 0xbfa17b)
    bronze.roughness = race ? 0.235 : 0.352
  }
  setStyle('plain')
  return setStyle
}
