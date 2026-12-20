import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, PI, sweep, tex, trace, V, type Finish } from './geometry'

const SIDES = [-1, 1]

// Warm, grainy natural calfskin with a darker, burnished edge and two
// lines of saddle stitch, inspired by period Italian fitted travel cases.
function createLeather() {
  const leather = mat(0xffffff, 0.085, 0.49)
  leather.name = 'Travel case • Cuoio leather'
  leather.map = tex(1024, 512, (c) => {
    const surface = c.createImageData(1024, 512)
    let seed = 3284
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 1024; x++) {
        const i = 4 * (1024 * y + x)
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const shade =
          ((seed >>> 28) - 8) * 1.41 + 3 * Math.sin(x / 41 + y / 64) + 4 * Math.sin(y / 21 + x / 65)
        const d = Math.min(x, 1023 - x, y, 511 - y)
        const light = Math.min(1, 0.76 + 0.011 * d)
        surface.data[i] = (182 + shade) * light
        surface.data[i + 1] = (104 + shade) * light
        surface.data[i + 2] = (52 + shade) * light
        surface.data[i + 3] = 255
      }
    c.putImageData(surface, 0, 0)
    c.lineJoin = 'round'
    c.setLineDash([6, 4])
    for (const inset of [14, 22]) {
      c.strokeStyle = '#ffd49d'
      c.lineWidth = 1.8
      c.strokeRect(inset, inset, 1024 - 2 * inset, 512 - 2 * inset)
    }
    // The two long stitched bands align with the brass strap keepers.
    for (const x of [208, 816]) {
      c.fillStyle = '#86441e'
      c.fillRect(x - 8, 23, 16, 466)
      c.strokeStyle = '#deb884'
      c.lineWidth = 2.4
      c.strokeRect(x - 6, 23, 12, 466)
    }
  })
  return leather
}

function createMonogram() {
  const logo = mat(0xffffff, 0.158, 0.363)
  logo.name = 'Travel case • Sant’Agata monogram'
  logo.map = tex(1024, 384, (c) => {
    c.fillStyle = '#562b19'
    c.fillRect(0, 0, 1024, 384)
    c.setLineDash([8, 6])
    c.lineWidth = 3.5
    c.strokeStyle = '#e9bb7d'
    c.strokeRect(12, 12, 1000, 360)
    c.fillStyle = '#f6dca8'
    c.textAlign = 'center'
    c.save()
    c.transform(1, 0, -0.31, 1, 40, 0)
    c.font = '900 164px Arial'
    c.fillText('DIABLO', 521, 190)
    c.restore()
    c.font = 'bold 43px Arial'
    c.fillStyle = '#e9bf8d'
    c.fillText('S A N T ’ A G A T A   •   I T A L I A', 512, 266)
    const ribbon = ['#0f9f68', '#fffbef', '#df2622']
    ribbon.forEach((color, i) => {
      c.fillStyle = color
      c.fillRect(389 + i * 82, 309, 82, 13)
    })
  })
  return logo
}

export function createLuggage(body: T.Group, f: Finish) {
  const cargo = new T.Group()
  cargo.name = 'Diablo • fitted luggage'
  cargo.position.set(-1.79, 0.017, 0)
  cargo.scale.set(1.02, 0.96, 1.019)
  body.add(cargo)

  const grain = mat(0xad5c30, 0.06, 0.52)
  const strap = mat(0x35251f, 0.083, 0.42)
  const metal = mat(0xe9bb79, 0.76, 0.27)
  const thread = mat(0xf6dbad, 0.051, 0.52)
  const felt = mat(0x1a191b, 0.015, 0.93)
  const fold = mat(0x67341f, 0.05, 0.59)
  grain.name = 'Case • calfskin'
  strap.name = 'Luggage • graphite harness'
  metal.name = 'Luggage • polished brass'
  thread.name = 'Luggage • saddle stitch'
  felt.name = 'Boot • charcoal felt'
  fold.name = 'Luggage • piping'

  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    r = 0,
  ) {
    const geo = r
      ? new RoundedBoxGeometry(dx, dy, dz, r > 0.02 ? 3 : 1, r)
      : new T.BoxGeometry(dx, dy, dz)
    return add(cargo, m.name, geo, m, x, y, z)
  }
  function edging(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    r: number,
    gauge: number,
  ) {
    const pts: T.Vector3[] = []
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * PI) / 2
      const cx = x + Math.sign(Math.cos(a)) * (dx / 2 - r)
      const cz = z + Math.sign(Math.sin(a)) * (dz / 2 - r)
      for (let j = 0; j <= 6; j++) {
        const b = (PI * (i + j / 6)) / 2
        pts.push(V(cx + r * Math.cos(b), y, cz + r * Math.sin(b)))
      }
    }
    trace(cargo, m.name, m, gauge, pts, 6, true, 80)
  }
  // The tray sits inside the hood aperture. Its two felt pockets follow the
  // body liner and keep the matching travel kit away from the hinges.
  box(felt, 0, 0.197, 0, 0.521, 0.021, 0.89, 0.009)
  for (const side of SIDES) {
    box(felt, 0, 0.301, 0.441 * side, 0.512, 0.212, 0.019, 0.008)
    box(felt, 0.254 * side, 0.279, 0, 0.012, 0.168, 0.866, 0.006)
    box(f.seal, 0, 0.208, 0.406 * side, 0.459, 0.005, 0.023, 0.002)
  }
  box(f.seal, 0.008, 0.21, -0.087, 0.393, 0.006, 0.655, 0.003)
  const z = -0.087
  // Two rounded shells, with a welt, metal zip and the carry handle at the nose.
  box(grain, 0, 0.28, z, 0.394, 0.136, 0.655, 0.034)
  box(grain, 0, 0.393, z, 0.394, 0.115, 0.655, 0.034)
  box(f.seal, 0, 0.342, z, 0.39, 0.046, 0.652, 0.019)
  edging(metal, 0, 0.342, z, 0.392, 0.651, 0.031, 0.0021)
  for (const y of [0.3155, 0.368]) {
    edging(fold, 0, y, z, 0.395, 0.656, 0.034, 0.003)
  }
  const shell = createLeather()
  patch(cargo, shell.name, shell, 1, 1, (u, v) =>
    V(mix(-0.163, 0.163, v), 0.4507, z + mix(-0.293, 0.293, u)),
  )
  edging(fold, 0, 0.4505, z, 0.333, 0.595, 0.014, 0.0026)
  for (const s of SIDES) {
    const centre = z + s * 0.212
    // Flexible straps follow the curved edges and meet a brass buckle.
    for (const edge of SIDES) {
      const x = edge * 0.164
      const corner = (u: number) =>
        V(x + edge * 0.036 * Math.sin((u * PI) / 2), 0.416 + 0.038 * Math.cos((u * PI) / 2), centre)
      patch(
        cargo,
        strap.name,
        strap,
        8,
        1,
        (u, v) => corner(u).add(V(0, 0, 0.052 * (v - 0.5))),
        edge > 0,
      )
      box(strap, edge * 0.198, 0.357, centre, 0.006, 0.12, 0.052, 0.002)
      for (const d of SIDES) {
        sweep(cargo, fold.name, fold, 0.0017, (u) => corner(u).add(V(0, 0, d * 0.025)), 8)
      }
    }
    box(strap, 0, 0.453, centre, 0.329, 0.005, 0.052, 0.002)
    for (const d of SIDES) {
      box(fold, 0, 0.454, centre + d * 0.025, 0.328, 0.003, 0.003, 0.001)
      for (let i = 0; i < 27; i++) {
        box(thread, -0.156 + 0.012 * i, 0.4557, centre + d * 0.019, 0.007, 0.00052, 0.00094)
      }
    }
    box(fold, -0.036, 0.457, centre, 0.136, 0.004, 0.043, 0.001)
    for (const d of SIDES) {
      box(metal, -0.059 + d * 0.024, 0.462, centre, 0.006, 0.009, 0.059, 0.003)
      box(metal, -0.059, 0.462, centre + d * 0.027, 0.049, 0.009, 0.006, 0.003)
    }
    box(metal, -0.067, 0.464, centre, 0.041, 0.005, 0.004, 0.002)
    box(strap, 0.005, 0.461, centre, 0.014, 0.006, 0.052, 0.002)
    box(metal, -0.203, 0.334, z + s * 0.093, 0.013, 0.034, 0.035, 0.005)
    box(fold, -0.21, 0.334, z + s * 0.093, 0.009, 0.021, 0.021, 0.004)
    box(metal, -0.2, 0.342, z + s * 0.15, 0.009, 0.011, 0.025, 0.003)
    box(strap, -0.208, 0.327, z + s * 0.152, 0.005, 0.031, 0.013, 0.002)
  }
  trace(
    cargo,
    grain.name,
    grain,
    0.012,
    [
      V(-0.208, 0.334, z - 0.093),
      V(-0.226, 0.334, z - 0.075),
      V(-0.231, 0.334, z),
      V(-0.226, 0.334, z + 0.075),
      V(-0.208, 0.334, z + 0.093),
    ],
    10,
  )
  box(grain, 0, 0.453, z, 0.113, 0.006, 0.284, 0.003)
  const logo = createMonogram()
  patch(cargo, logo.name, logo, 1, 1, (u, v) =>
    V(mix(-0.051, 0.051, v), 0.4561, z + mix(-0.136, 0.136, u)),
  )

  // Slim document folio and a key on the raised accessory pocket.
  const keyZ = 0.337
  box(felt, 0, 0.286, keyZ, 0.429, 0.151, 0.18, 0.017)
  box(grain, 0, 0.379, keyZ, 0.392, 0.054, 0.169, 0.016)
  box(strap, 0, 0.41, keyZ, 0.371, 0.018, 0.161, 0.009)
  edging(thread, 0, 0.419, keyZ, 0.347, 0.138, 0.012, 0.00061)
  box(fold, 0.104, 0.422, keyZ, 0.084, 0.007, 0.149, 0.003)
  box(grain, 0.104, 0.426, keyZ, 0.076, 0.003, 0.14, 0.001)
  for (const side of SIDES) {
    box(thread, 0.104, 0.428, keyZ + side * 0.054, 0.053, 0.001, 0.001)
  }
  // Early keys have a compact black polymer head and a cut nickel blade.
  const nickel = mat(0xd4d0c2, 0.64, 0.27)
  nickel.name = 'Key • milled nickel'
  box(f.seal, -0.017, 0.43, keyZ, 0.074, 0.016, 0.064, 0.008)
  box(f.dark, -0.017, 0.438, keyZ, 0.052, 0.003, 0.047, 0.002)
  box(metal, -0.017, 0.44, keyZ, 0.034, 0.002, 0.032, 0.001)
  box(f.dark, -0.017, 0.441, keyZ, 0.029, 0.002, 0.027, 0.001)
  const monogram = mat(0xffffff, 0.35, 0.31)
  monogram.name = 'Key • enamel'
  monogram.map = tex(128, 128, (c) => {
    c.fillStyle = '#181514'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = '#f7cc81'
    c.font = 'bold italic 110px Georgia'
    c.fillText('L', 21, 100)
  })
  patch(cargo, monogram.name, monogram, 1, 1, (u, v) =>
    V(-0.03 + 0.026 * v, 0.4423, keyZ + 0.026 * (u - 0.5)),
  )
  box(nickel, -0.099, 0.426, keyZ, 0.099, 0.004, 0.016, 0.002)
  box(nickel, -0.06, 0.427, keyZ, 0.009, 0.005, 0.03, 0.001)
  box(f.dark, -0.106, 0.4282, keyZ, 0.07, 0.0007, 0.002)
  for (const s of SIDES) {
    for (let j = 0; j < 6; j++) {
      const depth = [0.007, 0.003, 0.005, 0.007, 0.004, 0.002][j]
      box(
        nickel,
        -0.079 - j * 0.012,
        0.426,
        keyZ + s * (0.007 + depth / 2),
        0.009,
        0.004,
        depth,
        0.001,
      )
    }
  }
  box(metal, 0.022, 0.43, keyZ, 0.012, 0.009, 0.016, 0.003)
  const ring = add(
    cargo,
    'Key • brass ring',
    new T.TorusGeometry(0.024, 0.002, 5, 28),
    metal,
    0.049,
    0.431,
    keyZ,
  )
  ring.rotation.x = PI / 2
}
