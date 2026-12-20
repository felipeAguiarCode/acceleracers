import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, patch, PI, sweep, tex, trace, V, type Finish } from './geometry'

const SIDES = [-1, 1]

// A woven twill under satin clear resin with thin stitched chevrons.
function createCarbon() {
  const carbon = mat(0xffffff, 0.38, 0.321)
  carbon.name = 'Travel case • twill carbon shell'
  carbon.map = tex(1024, 512, (c) => {
    c.fillStyle = '#080b0e'
    c.fillRect(0, 0, 1024, 512)
    const tile = 10
    for (let y = 0; y < 52; y++) {
      for (let x = 0; x < 103; x++) {
        const warp = (x + y) % 4 < 2
        const a = x * tile,
          b = y * tile
        const shade = warp
          ? c.createLinearGradient(a, b, a + tile, b)
          : c.createLinearGradient(a, b, a, b + tile)
        shade.addColorStop(0, warp ? '#121316' : '#16181a')
        shade.addColorStop(0.42, warp ? '#2b2d30' : '#44474b')
        shade.addColorStop(1, warp ? '#141617' : '#25282c')
        c.fillStyle = shade
        c.fillRect(a, b, tile, tile)
      }
    }
    for (const side of SIDES) {
      const origin = side > 0 ? 0 : 1024
      c.save()
      c.translate(origin, 0)
      c.scale(side, 1)
      for (const offset of [-19, 0, 19]) {
        c.beginPath()
        c.moveTo(205 + offset, 0)
        c.lineTo(306 + offset, 256)
        c.lineTo(205 + offset, 512)
        c.lineWidth = offset === 0 ? 9 : 3
        c.strokeStyle = offset === 0 ? '#d76924' : '#d5a889'
        c.stroke()
      }
      c.restore()
    }
  })
  return carbon
}

function createMonogram() {
  const logo = mat(0xffffff, 0.158, 0.363)
  logo.name = 'Travel case • Sant’Agata monogram'
  logo.map = tex(1024, 384, (c) => {
    c.fillStyle = '#141414'
    c.fillRect(0, 0, 1024, 384)
    c.setLineDash([8, 6])
    c.lineWidth = 3.5
    c.strokeStyle = '#f47d36'
    c.strokeRect(12, 12, 1000, 360)
    c.fillStyle = '#ece6e2'
    c.textAlign = 'center'
    c.save()
    c.transform(1, 0, -0.31, 1, 40, 0)
    c.font = '900 121px Arial'
    c.fillText('MURCIÉLAGO', 521, 190)
    c.restore()
    c.font = 'bold 43px Arial'
    c.fillStyle = '#f1823f'
    c.fillText('L P    7 0 0 – 4        •        V 1 2', 512, 266)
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
  cargo.name = 'Murciélago • fitted luggage'
  cargo.position.set(-1.79, 0.017, 0)
  cargo.scale.set(1.02, 0.96, 1.019)
  body.add(cargo)

  const grain = mat(0x18191d, 0.06, 0.52)
  const strap = mat(0x2c3034, 0.083, 0.42)
  const metal = mat(0xa0a5ab, 0.76, 0.27)
  const thread = mat(0xffa568, 0.051, 0.52)
  const felt = mat(0x1a191b, 0.015, 0.93)
  const fold = mat(0xe06422, 0.05, 0.59)
  grain.name = 'Case • calfskin'
  strap.name = 'Luggage • graphite harness'
  metal.name = 'Luggage • brushed titanium'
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
  const shell = createCarbon()
  patch(cargo, shell.name, shell, 1, 1, (u, v) =>
    V(mix(-0.163, 0.163, v), 0.4507, z + mix(-0.293, 0.293, u)),
  )
  edging(fold, 0, 0.4505, z, 0.333, 0.595, 0.014, 0.0026)
  for (const s of SIDES) {
    const centre = z + s * 0.212
    // Flexible straps follow the curved edges and meet a titanium buckle.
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
  box(f.seal, -0.043, 0.436, keyZ, 0.148, 0.032, 0.073, 0.015)
  box(metal, -0.043, 0.449, keyZ, 0.136, 0.009, 0.065, 0.004)
  box(f.dark, -0.043, 0.454, keyZ, 0.132, 0.009, 0.059, 0.004)
  for (let i = 0; i < 3; i++) {
    box(grain, -0.078 + i * 0.038, 0.46, keyZ, 0.031, 0.007, 0.047, 0.003)
    box(f.chrome, -0.078 + i * 0.038, 0.4638, keyZ, 0.008, 0.001, 0.016)
  }
  box(metal, 0.03, 0.432, keyZ, 0.012, 0.009, 0.016, 0.003)
  const ring = add(
    cargo,
    'Key • titanium ring',
    new T.TorusGeometry(0.024, 0.002, 5, 28),
    metal,
    0.049,
    0.431,
    keyZ,
  )
  ring.rotation.x = PI / 2
}
