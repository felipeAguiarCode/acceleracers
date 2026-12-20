import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { V, add, mat, PI, tex, trace, type Finish, type XYZ } from './geometry'

// Audio rack recessed into the compartment behind the two buckets.
export function createAudioDeck(body: T.Group, f: Finish) {
  const rack = new T.Group()
  rack.name = 'Audio rack'
  body.add(rack)
  const carbon = mat(0x393c42, 0.28, 0.36)
  carbon.name = 'Audio • carbon deck'
  carbon.map = tex(128, 128, (c) => {
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        c.fillStyle = ['#82838a', '#a5a6a9', '#ecebf2', '#d9d9da'][(x + y) % 4]
        c.fillRect(x * 4, y * 4, 4, 4)
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(6, 5)
  const cone = mat(0x4c5057, 0.42, 0.44),
    alloy = mat(0x9b9ca7, 0.78, 0.28)
  cone.name = 'Audio • cone'
  alloy.name = 'Audio • machined lip'
  const nylon = mat(0x151518, 0.01, 0.68)
  nylon.name = 'Audio • rubber suspension'
  const power = mat(0xaf0009, 0.15, 0.31)
  power.name = 'Audio • positive lead'
  const amp = mat(0x505158, 0.76, 0.25)
  amp.name = 'Audio • amplifier'
  const box = (name: string, m: T.Material, dim: XYZ, p: XYZ, r = 0.005) =>
    add(rack, name, new RoundedBoxGeometry(...dim, 2, r), m, ...p)
  box('Cabin partition', f.dark, [0.08, 0.563, 1.204], [0.838, 0.475, 0], 0.018)
  box('Audio enclosure', f.seal, [0.89, 0.189, 1.214], [1.282, 0.61, 0], 0.024)
  box('Carbon panel', carbon, [0.923, 0.047, 1.251], [1.28, 0.719, 0], 0.017)
  box('Deck fascia', f.lower, [0.055, 0.124, 1.175], [0.877, 0.77, 0], 0.017)
  const label = (text: string, width: number, height: number, x: number, y: number) => {
    const ink = mat(0xffffff, 0.31, 0.32)
    ink.name = 'Audio • ' + text
    ink.map = tex(1024, 192, (c) => {
      c.fillStyle = '#e5e7ec'
      c.font = 'italic 900 143px Arial,sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, 512, 103, 900)
      c.fillStyle = '#cd2732'
      c.fillRect(460, 174, 104, 10)
    })
    ink.alphaTest = 0.45
    add(
      rack,
      text,
      new T.PlaneGeometry(width, height).rotateY(PI / 2).rotateZ(PI / 2),
      ink,
      x,
      y,
      0,
    )
  }
  // Section curves include the depressed cone, compliant surround and outer ring.
  function driver(x: number, z: number, scale: number) {
    const g = new T.Group()
    g.name = scale === 1 ? 'Subwoofer' : 'Tweeter'
    rack.add(g)
    g.position.set(x, 0.743, z)
    g.scale.setScalar(scale)
    const section = (name: string, m: T.Material, points: number[][]) => {
      const geometry = new T.LatheGeometry(
        points.map(([r, y]) => new T.Vector2(r, y)),
        64,
      )
      add(g, name, geometry, m)
    }
    section('Gasket', f.seal, [
      [0.205, -0.003],
      [0.205, 0.005],
      [0.201, 0.009],
      [0.182, 0.011],
      [0.162, 0.015],
      [0.159, 0.006],
    ])
    section('Basket', f.paint, [
      [0.202, 0.003],
      [0.2, 0.011],
      [0.196, 0.015],
      [0.176, 0.015],
      [0.17, 0.012],
      [0.169, 0.005],
    ])
    section('Rim', alloy, [
      [0.199, 0.009],
      [0.198, 0.014],
      [0.194, 0.017],
      [0.192, 0.017],
      [0.192, 0.014],
    ])
    section('Inner rim', alloy, [
      [0.176, 0.009],
      [0.173, 0.016],
      [0.169, 0.016],
      [0.168, 0.009],
    ])
    section('Surround', nylon, [
      [0.17, 0.006],
      [0.17, 0.012],
      [0.165, 0.021],
      [0.16, 0.025],
      [0.153, 0.026],
      [0.146, 0.023],
      [0.14, 0.016],
      [0.138, 0.011],
    ])
    section('Diaphragm', cone, [
      [0.14, 0.014],
      [0.132, 0.014],
      [0.083, 0.006],
      [0.055, 0.002],
      [0.033, 0.001],
    ])
    section('Dust cap', f.lower, [
      [0.054, 0.002],
      [0.051, 0.008],
      [0.039, 0.015],
      [0.022, 0.02],
      [0.001, 0.023],
    ])
    section('Cap edge', alloy, [
      [0.06, 0.003],
      [0.059, 0.005],
      [0.056, 0.005],
      [0.055, 0.003],
    ])
    for (let j = 0; j < 10; j++) {
      const angle = (j * PI) / 5,
        px = 0.184 * Math.cos(angle),
        pz = 0.184 * Math.sin(angle)
      add(g, 'Bolts', new T.CylinderGeometry(0.0055, 0.006, 0.003, 10), f.seal, px, 0.015, pz)
      add(g, 'Socket', new T.CylinderGeometry(0.0032, 0.0032, 0.002, 6), f.chrome, px, 0.017, pz)
    }
  }
  for (const side of [-1, 1]) {
    driver(1.188, side * 0.339, 1)
    driver(1.522, side * 0.409, 0.434)
    box('Rear port trim', alloy, [0.129, 0.012, 0.066], [1.516, 0.746, side * 0.268])
    box('Bass port', f.seal, [0.121, 0.012, 0.057], [1.516, 0.748, side * 0.268])
    for (let j = -3; j <= 3; j++)
      box('Port fin', amp, [0.006, 0.004, 0.055], [1.516 + 0.015 * j, 0.754, side * 0.268], 0.001)
    box('Audio ledge', f.paint, [0.751, 0.017, 0.015], [1.253, 0.743, 0.568 * side])
    for (const end of [-1, 1]) {
      const sx = end < 0 ? 0.999 : 1.39
      trace(rack, 'Power leads', end < 0 ? f.dark : power, 0.005, [
        V(sx, 0.763, 0.089 * side),
        V(sx + 0.026 * end, 0.766, 0.09 * side),
        V(sx + 0.04 * end, 0.762, 0.131 * side),
        V(sx + 0.029 * end, 0.744, 0.158 * side),
        V(sx + 0.03 * end, 0.722, 0.158 * side),
      ])
      box('Terminals', alloy, [0.019, 0.019, 0.027], [sx, 0.764, 0.089 * side], 0.002)
    }
  }
  box('Power amplifier', amp, [0.39, 0.048, 0.23], [1.194, 0.759, 0])
  box('Amplifier brushed face', f.dark, [0.364, 0.025, 0.149], [1.194, 0.783, 0])
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      box(
        'Heat sink',
        alloy,
        [0.38, 0.017, 0.004],
        [1.194, 0.789, side * (0.077 + j * 0.009)],
        0.001,
      )
    box('Bevel', f.chrome, [0.004, 0.004, 0.139], [1.194 + side * 0.102, 0.795, 0], 0.001)
    for (let i = 0; i < 8; i++)
      box(
        'Amplifier slot',
        f.seal,
        [0.046, 0.004, 0.007],
        [1.194 + side * 0.142, 0.795, (i - 3.5) * 0.014],
        0.001,
      )
  }
  label('ALPINE', 0.138, 0.033, 1.194, 0.797)
  box('Plaque surround', alloy, [0.104, 0.011, 0.391], [1.545, 0.745, 0], 0.005)
  box('Nameplate', f.lower, [0.097, 0.009, 0.382], [1.545, 0.749, 0])
  label('VeilSide', 0.35, 0.077, 1.545, 0.7542)
}
