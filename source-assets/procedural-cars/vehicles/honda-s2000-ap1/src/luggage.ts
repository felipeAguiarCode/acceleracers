import * as T from 'three'
import { V, PI, mix, spline, smooth, patch, sweep, tex, type Finish } from './geometry'
import { mechanical } from './engine'

type Kit = ReturnType<typeof mechanical>
const sides = [-1, 1]

// A full-face track helmet with a longer chin section, curved visor and pivot hardware.
function helmet(body: T.Group, t: Kit, { dark, seal, chrome }: Finish) {
  const { box, cyl, ring, finish } = t
  const x = 1.535,
    z = -0.228
  const shell = finish('AP1 • helmet shell', 0xffffff, 0.175, 0.191)
  const visor = finish('AP1 • smoked racing visor', 0x161e2d, 0.679, 0.123)
  const titanium = finish('AP1 • visor screws', 0x656371, 0.715, 0.226)
  const shellProfile = [
    [0.445, 0.139, 0.119, 0.009],
    [0.456, 0.146, 0.123, 0.01],
    [0.491, 0.156, 0.129, 0.011],
    [0.545, 0.163, 0.132, 0.013],
    [0.594, 0.152, 0.134, 0.006],
    [0.65, 0.134, 0.125, -0.006],
    [0.669, 0.127, 0.121, -0.009],
    [0.7, 0.107, 0.098, -0.011],
    [0.721, 0.082, 0.076, -0.012],
    [0.741, 0.032, 0.032, -0.013],
    [0.744, 0.0001, 0.0001, -0.013],
  ]
  const surface = (a: number, y: number, d = 0) => {
    const w = Math.cos(a)
    const chin = 0.031 * Math.max(0, w) ** 3 * (1 - smooth(0.458, 0.595, y))
    return V(
      x + spline(shellProfile, y, 3) + w * (spline(shellProfile, y, 1) + d) + chin,
      y,
      z + Math.sin(a) * (spline(shellProfile, y, 2) + d),
    )
  }
  const shellY = (v: number) => mix(0.744, 0.445, v < 0.15 ? (v * v) / 0.15 : v)
  shell.map = tex(1536, 768, (c) => {
    c.fillStyle = '#fffdf5'
    c.fillRect(0, 0, 1536, 768)
    const poly = (fill: string, path: string) => {
      c.fillStyle = fill
      c.fill(new Path2D(path))
    }
    for (const s of sides) {
      c.save()
      c.translate(768, 0)
      c.scale(s, 1)
      poly('#cc0d19', 'M-2 712L340 643L711 327L792 294V667L0 751Z')
      poly('#141619', 'M-1 740L325 667L763 489L788 711L0 769Z')
      poly('#e20a16', 'M278 502L785 152L785 277L340 598Z')
      poly('#161719', 'M346 434L769 120L769 144L287 517Z')
      poly('#11151b', 'M373 548L698 386L751 450L377 612Z')
      poly('#ca0a16', 'M387 325L597 86L793 18V116L487 265Z')
      c.restore()
    }
    // Keep the painted stripe a constant width as the shell curves over the crown.
    for (const [r, color] of [
      [0.028, '#151a20'],
      [0.024, '#d61b1b'],
    ] as const) {
      c.fillStyle = color
      for (let i = 0; i < 276; i++) {
        const radius = spline(shellProfile, shellY(i / 768), 2)
        const span = (Math.asin(Math.min(1, r / radius)) * 1536) / (PI * 2)
        c.fillRect(768 - span, i, 2 * span, 1)
        c.fillRect(0, i, span, 1)
        c.fillRect(1536 - span, i, span, 1)
      }
    }
    c.fillStyle = '#e3101a'
    c.font = '900 38px Arial'
    c.textAlign = 'center'
    c.fillText('HONDA', 768, 616)
    c.fillStyle = '#191a1f'
    c.fillRect(706, 627, 124, 7)
  })
  patch(body, 'AP1 • helmet shell', shell, 94, 60, (u, v) => surface(mix(-PI, PI, u), shellY(1 - v)))
  cyl(seal, [x, 0.442, z], 0.111, 0.013, 'Y', 40)
  for (const y of [0.445, 0.453])
    sweep(body, 'AP1 • chin seal', dark, 0.004, (u) => surface(PI * 2 * u, y, 0.001), 73)
  for (const s of sides) {
    const vz = z + s * 0.136
    cyl(titanium, [x, 0.617, vz], 0.023, 0.017, 'Z', 26)
    cyl(t.iron, [x, 0.617, vz + 0.01 * s], 0.015, 0.003, 'Z', 24)
    cyl(chrome, [x, 0.617, vz + 0.012 * s], 0.008, 0.004, 'Z', 8)
    ring(dark, [x, 0.617, vz + 0.013 * s], 0.016, 0.0017, 'Z')
    for (const y of [0.48, 0.493, 0.506]) {
      sweep(
        body,
        'AP1 • chin vent',
        dark,
        0.0033,
        (u) => surface(s * mix(0.237, 0.55, u), y + 0.006 * u, 0.002),
        9,
      )
    }
    sweep(
      body,
      'AP1 • brow vent',
      dark,
      0.004,
      (u) => surface(s * mix(0.255, 0.72, u), 0.694 + 0.006 * Math.sin(u * PI), 0.001),
      16,
    )
  }
  const glass = (u: number, v: number, d: number) => {
    const a = mix(-1.601, 1.601, u)
    const w = Math.abs(Math.sin(a * 0.95)) ** 4
    return surface(a, mix(0.553 + 0.036 * w, 0.651 - 0.014 * w, v), d + 0.008 * (1 - w))
  }
  patch(body, 'AP1 • eye port', dark, 60, 12, (u, v) => glass(u, mix(-0.08, 1.047, v), 0.003))
  patch(body, 'AP1 • smoked visor', visor, 61, 19, (u, v) => glass(u, v, 0.005))
  for (const side of [0, 1])
    sweep(body, 'AP1 • visor seal', dark, 0.0024, (u) => glass(u, side, 0.004), 65)
  const logo = finish('AP1 • visor strip', 0xffffff, 0.24, 0.33)
  logo.map = tex(1536, 128, (c) => {
    c.fillStyle = '#fdfcf6'
    c.fillRect(0, 0, 1536, 128)
    c.fillStyle = '#d31012'
    c.font = 'italic bold 110px Arial'
    c.textAlign = 'center'
    c.fillText('HONDA  RACING', 768, 107)
    for (const k of [0, 1, 2]) {
      c.fillRect(45 + k * 67, 0, 39, 128)
      c.fillRect(1452 - k * 67, 0, 39, 128)
    }
  })
  patch(body, 'AP1 • visor strip', logo, 52, 3, (u, v) =>
    glass(mix(0.842, 0.158, u), mix(0.85, 0.995, v), 0.0058),
  )
  const rearTrim = finish('AP1 • helmet vent', 0x161822, 0.3, 0.315)
  box(rearTrim, [x - 0.12, 0.681, z], [0.02, 0.015, 0.126], 0.007)
}

function holdall(body: T.Group, t: Kit, { dark, seal }: Finish) {
  const { box, tube, ring, finish, cyl, alloy } = t
  const x = 1.565,
    z = 0.204
  const canvas = finish('AP1 • ballistic nylon', 0x28272a, 0.045, 0.712)
  const red = finish('AP1 • track bag', 0xde151f, 0.125, 0.435)
  const tape = finish('AP1 • webbing', 0x101113, 0.051, 0.581)
  const piping = finish('AP1 • contrast piping', 0xe3ded4, 0.112, 0.447)
  box(seal, [x, 0.466, z], [0.29, 0.054, 0.413], 0.025)
  box(canvas, [x, 0.554, z], [0.299, 0.224, 0.42], 0.059)
  box(red, [x, 0.55, z], [0.3, 0.16, 0.422], 0.056)
  box(tape, [x, 0.667, z], [0.027, 0.008, 0.37], 0.004)
  box(alloy, [x, 0.673, z], [0.005, 0.004, 0.329], 0.002)
  box(alloy, [x, 0.677, z - 0.125], [0.018, 0.008, 0.024], 0.003)
  box(red, [x, 0.678, z - 0.109], [0.01, 0.006, 0.042], 0.003)
  for (const s of sides) {
    const end = z + 0.185 * s
    box(canvas, [x, 0.542, end + 0.021 * s], [0.218, 0.137, 0.059], 0.028)
    box(dark, [x, 0.591, end + 0.046 * s], [0.172, 0.012, 0.011], 0.005)
    box(alloy, [x + 0.07, 0.579, end + 0.05 * s], [0.011, 0.033, 0.009], 0.003)
    tube(
      piping,
      0.0025,
      [x - 0.122, 0.495, end],
      [x - 0.116, 0.626, end],
      [x - 0.075, 0.651, end],
      [x + 0.081, 0.651, end],
      [x + 0.116, 0.624, end],
      [x + 0.122, 0.495, end],
    )
    const a = z + 0.103 * s
    box(tape, [x, 0.664, a], [0.224, 0.012, 0.027], 0.005)
    for (const k of sides) {
      box(tape, [x + k * 0.148, 0.546, a], [0.01, 0.127, 0.027], 0.004)
      tube(tape, 0.012, [x + k * 0.1, 0.659, a], [x + k * 0.136, 0.639, a], [x + k * 0.148, 0.608, a])
      tube(
        piping,
        0.001,
        [x + k * 0.04, 0.673, a + s * 0.009],
        [x + k * 0.104, 0.673, a + s * 0.009],
        [x + k * 0.134, 0.65, a + s * 0.009],
        [x + k * 0.154, 0.608, a + s * 0.009],
      )
      ring(alloy, [x + 0.091 * k, 0.682, a], 0.014, 0.003, 'Z')
    }
    tube(
      tape,
      0.01,
      [x - 0.091, 0.685, a],
      [x - 0.062, 0.709, z + s * 0.066],
      [x - 0.031, 0.716, z + s * 0.044],
      [x + 0.038, 0.716, z + s * 0.044],
      [x + 0.071, 0.707, z + s * 0.07],
      [x + 0.091, 0.685, a],
    )
    cyl(red, [x, 0.716, z + s * 0.044], 0.015, 0.084, 'X')
    for (const k of sides) cyl(dark, [x + 0.037 * k, 0.716, z + s * 0.044], 0.016, 0.005, 'X')
  }
  box(dark, [x + 0.155, 0.542, z], [0.041, 0.102, 0.169], 0.016)
  const tag = finish('AP1 • sports bag logo', 0xffffff, 0.062, 0.741)
  tag.map = tex(512, 256, (c) => {
    c.fillStyle = '#111317'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = '#fff5eb'
    c.font = 'bold italic 114px Arial'
    c.textAlign = 'center'
    c.fillText('HONDA', 256, 121)
    c.fillStyle = '#ea1724'
    c.fillRect(48, 151, 176, 55)
    c.font = 'italic bold 65px Arial'
    c.fillStyle = '#fff'
    c.fillText('RACING', 345, 204)
  })
  patch(body, 'AP1 • embroidery', tag, 1, 1, (u, v) =>
    V(x + 0.176, mix(0.516, 0.576, v), z + mix(0.063, -0.063, u)),
  )
}

export function createLuggage(body: T.Group, f: Finish) {
  const t = mechanical(body)
  const { box, tube, stud, finish, cyl, iron, rubber } = t
  const { seal, dark, paint } = f
  const felt = finish('AP1 • cargo carpet', 0x343337, 0.031, 0.836)
  felt.map = tex(512, 384, (c) => {
    const p = c.createImageData(512, 384)
    let seed = 1999
    for (let i = 0; i < p.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647
      p.data[i] = p.data[i + 1] = p.data[i + 2] = 183 + (seed % 73)
      p.data[i + 3] = 255
    }
    c.putImageData(p, 0, 0)
  })
  box(seal, [1.571, 0.36, 0], [0.672, 0.087, 1.033], 0.022)
  box(felt, [1.57, 0.416, 0], [0.659, 0.051, 0.958], 0.024)
  box(felt, [1.26, 0.612, 0], [0.038, 0.481, 1.05])
  box(felt, [1.888, 0.529, 0], [0.042, 0.301, 0.922], 0.011)
  box(paint, [1.892, 0.671, 0], [0.035, 0.012, 0.912], 0.004)
  box(rubber, [1.879, 0.678, 0], [0.019, 0.015, 0.917], 0.005)
  box(iron, [1.891, 0.683, 0], [0.037, 0.015, 0.079], 0.005)
  box(seal, [1.891, 0.692, 0], [0.026, 0.005, 0.038], 0.002)
  for (const s of sides) {
    patch(
      body,
      'AP1 • cargo wall',
      felt,
      28,
      9,
      (u, v) =>
        V(
          mix(1.247, 1.91, u),
          mix(0.343, 0.833 - 0.16 * smooth(0.5, 1, u), v),
          s * mix(0.535, 0.46, smooth(0.373, 0.93, u)),
        ),
      s < 0,
    )
    box(felt, [1.353, 0.553, 0.469 * s], [0.145, 0.289, 0.105], 0.034)
    box(felt, [1.757, 0.483, 0.455 * s], [0.231, 0.111, 0.064], 0.018)
    box(felt, [1.53, 0.414, 0.484 * s], [0.381, 0.11, 0.078], 0.027)
    stud(1.89, 0.688, 0.028 * s, 0.004)
    for (const x of [1.315, 1.421, 1.55]) cyl(dark, [x, 0.747, 0.529 * s], 0.01, 0.019, 'Z')
    tube(
      rubber,
      0.007,
      [1.261, 0.829, 0.525 * s],
      [1.509, 0.829, 0.528 * s],
      [1.658, 0.802, 0.5 * s],
      [1.817, 0.713, 0.464 * s],
      [1.871, 0.679, 0.455 * s],
    )
    tube(
      iron,
      0.005,
      [1.801, 0.48, 0.411 * s],
      [1.801, 0.515, 0.406 * s],
      [1.801, 0.515, 0.379 * s],
      [1.801, 0.48, 0.372 * s],
    )
    box(dark, [1.282, 0.77, 0.192 * s], [0.014, 0.067, 0.103], 0.007)
    box(seal, [1.291, 0.774, 0.192 * s], [0.007, 0.046, 0.085], 0.003)
    for (let i = 0; i < 3; i++)
      box(iron, [1.296, 0.762 + 0.013 * i, 0.192 * s], [0.005, 0.004, 0.081], 0.001)
  }
  helmet(body, t, f)
  holdall(body, t, f)
}
