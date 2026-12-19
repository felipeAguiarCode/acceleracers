import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, mix, oval, patch, PI, tex, V, type Finish } from './geometry'

function mount(parent: T.Group, name: string, base: T.Vector3) {
  const g = new T.Group()
  g.name = name
  g.position.copy(base)
  parent.add(g)
  return g
}

function rounded(
  parent: T.Group,
  name: string,
  material: T.Material,
  center: T.Vector3,
  width: number,
  height: number,
  depth: number,
  radius: number,
) {
  const obj = add(parent, name, new RoundedBoxGeometry(width, height, depth, 2, radius), material)
  obj.position.copy(center)
  return obj
}

export function addMirror(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Flag mirror', base)
  rounded(g, 'Foot gasket', f.seal, V(0, 0, 0), 0.099, 0.035, 0.025, 0.009)
  rounded(g, 'Mirror foot', f.paint, V(0, 0, 0.014 * s), 0.094, 0.029, 0.042, 0.009)
  // The bottom of the pedestal sweeps into the door, leaving a narrow hinge.
  patch(
    g,
    'Flag pedestal',
    f.paint,
    28,
    9,
    (u, v) => {
      const a = u * 2 * PI
      const taper = (1 - v) ** 3
      return V(
        -0.01 * v + (0.023 + 0.021 * taper) * Math.cos(a),
        mix(-0.012, 0.064, v),
        s * (0.045 - 0.031 * taper) + (0.019 + 0.006 * taper) * Math.sin(a),
      )
    },
    true,
  )
  oval(g, 'Folding hinge', f.seal, V(-0.009, 0.053, 0.045 * s), 0.025, 0.006, 0.021, 20)
  const head = mount(g, 'Mirror head', V(-0.005, 0.11, 0.137 * s))
  head.rotation.y = s * 0.145
  head.rotation.z = 0.055
  // A rounded, gently tapered shell is thinner where it meets the window.
  const shell = new RoundedBoxGeometry(0.091, 0.125, 0.209, 4, 0.024)
  const p = shell.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      z = p.getZ(i)
    const inboard = 0.5 - (s * z) / 0.209
    p.setXYZ(
      i,
      p.getX(i) - 0.002,
      y * (1 - 0.1 * inboard) - 0.006 * inboard,
      z + s * 0.021 * (0.5 + y / 0.125) * inboard ** 3,
    )
  }
  shell.computeVertexNormals()
  add(head, 'Painted housing', shell, f.paint)
  rounded(head, 'Rubber surround', f.dark, V(0.041, 0, 0.004 * s), 0.027, 0.123, 0.204, 0.013)
  rounded(head, 'Window seal', f.seal, V(0.052, 0, 0.004 * s), 0.012, 0.11, 0.189, 0.006)
  // A tightly radiused convex surface keeps a single continuous reflection.
  const lens = new RoundedBoxGeometry(0.012, 0.102, 0.181, 3, 0.006)
  const glass = lens.getAttribute('position')
  for (let i = 0; i < glass.count; i++) {
    const y = glass.getY(i),
      z = glass.getZ(i)
    glass.setX(i, glass.getX(i) + 0.0035 - 0.36 * (z * z + y * y))
  }
  lens.computeVertexNormals()
  add(head, 'Mirror glass', lens, f.chrome, 0.054, 0, 0.004 * s)
}

export function addHandle(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Door pull', base)
  // Reversed surface normals on the shallow finger cup create an inset reflection.
  patch(
    g,
    'Pressed finger cup',
    f.paint,
    36,
    8,
    (u, v) => {
      const a = PI * 2 * u
      const r = 0.002 + 0.998 * v
      return V(
        -0.011 + 0.069 * r * Math.cos(a),
        -0.002 + 0.041 * r * Math.sin(a),
        s * (0.002 + 0.004 * v ** 3),
      )
    },
    s > 0,
  )
  oval(g, 'Finger shadow', f.seal, V(-0.006, 0, s * 0.007), 0.065, 0.019, 0.0025, 22)
  rounded(g, 'Fixed end', f.seal, V(-0.086, 0, 0.007 * s), 0.03, 0.027, 0.029, 0.006)
  oval(g, 'Lock gasket', f.seal, V(0.073, 0, s * 0.007), 0.033, 0.026, 0.015, 20)
  oval(g, 'Lock housing', f.dark, V(0.069, 0, s * 0.013), 0.034, 0.023, 0.016, 20)
  patch(g, 'Pull grip', f.dark, 26, 14, (u, v) => {
    const a = PI * 2 * v
    const end = u ** 5
    return V(
      mix(-0.095, 0.074, u),
      (0.01 + 0.011 * end + 0.0015 * Math.cos(u * PI * 3)) * Math.cos(a),
      s * (0.015 + 0.015 * Math.sin(PI * u)) + 0.009 * Math.sin(a),
    )
  })
  rounded(g, 'Trigger', f.seal, V(0.009, -0.006, 0.019 * s), 0.091, 0.015, 0.011, 0.005)
  const lock = add(
    g,
    'Lock barrel',
    new T.CylinderGeometry(0.011, 0.011, 0.009, 20),
    f.chrome,
    0.075,
    0,
    0.028 * s,
  )
  lock.rotation.x = PI / 2
  add(g, 'Keyhole', new T.BoxGeometry(0.0023, 0.011, 0.0014), f.dark, 0.075, 0, 0.0325 * s)
}

const amber = mat(0xff7905, 0.21, 0.28)
amber.name = 'Amber repeater'
amber.emissive.setHex(0x662200)
const flute = mat(0xffaa13, 0.23, 0.29)
flute.name = 'Indicator flutes'

export function addRepeater(parent: T.Group, f: Finish, s: number, base: T.Vector3) {
  const g = mount(parent, 'Wing repeater', base)
  rounded(g, 'Indicator socket', f.seal, V(0, 0, 0), 0.065, 0.035, 0.012, 0.005)
  rounded(g, 'Amber lens', amber, V(0, 0, 0.007 * s), 0.059, 0.029, 0.014, 0.004)
  for (let i = -8; i <= 8; i++) {
    add(g, 'Lens flute', new T.BoxGeometry(0.0012, 0.022, 0.0012), flute, i * 0.0031, 0, 0.014 * s)
  }
  oval(g, 'Indicator screw', f.chrome, V(0, 0, 0.014 * s), 0.004, 0.004, 0.0018, 12)
  add(g, 'Screw slot', new T.BoxGeometry(0.0048, 0.001, 0.001), f.dark, 0, 0, 0.0158 * s)
}

function crestMaterial() {
  const badge = mat(0xffffff, 0.54, 0.3)
  badge.name = 'Gold and enamel'
  badge.alphaTest = 0.39
  badge.map = tex(384, 512, (c) => {
    const ink = '#130f0c'
    const gold = c.createLinearGradient(0, 0, 366, 457)
    for (const [t, color] of [
      [0, '#c68b23'],
      [0.26, '#ffe99e'],
      [0.44, '#c58127'],
      [0.66, '#ffde79'],
      [1, '#b46d1f'],
    ] as const)
      gold.addColorStop(t, color)
    const shield = new Path2D('M8 32 Q192 -22 376 32 L367 297 Q355 431 192 504 Q29 431 17 297 Z')
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.strokeStyle = ink
    c.lineWidth = 13
    c.stroke(shield)
    c.fillStyle = gold
    c.fill(shield)
    c.save()
    c.clip(shield)
    // Quartered field with alternating enamel bars and the Württemberg antlers.
    c.translate(192, 260)
    c.scale(0.937, 0.943)
    c.translate(-192, -260)
    c.clip(shield)
    c.lineWidth = 6
    c.stroke(shield)
    c.stroke(new Path2D('M0 97 Q192 54 384 97 M192 77V510 M0 274H384'))
    for (let k = 0; k < 4; k++) {
      c.fillStyle = k % 2 ? '#a61013' : ink
      c.fillRect(8, 279 + k * 56, 178, 48)
      c.fillRect(197, 95 + k * 45, 176, 38)
    }
    for (const [x, y] of [
      [34, 133],
      [35, 193],
      [43, 253],
      [252, 327],
      [242, 385],
      [207, 445],
    ]) {
      c.save()
      c.translate(x, y)
      c.lineWidth = 10
      c.stroke(new Path2D('M0 -27 Q12 12 105 -12 M36 -6 L27 -29 M64 -6 L56 -33 M84 -10 L80 -27'))
      c.restore()
    }
    c.fillStyle = gold
    const inner = new Path2D('M111 168 H273 V301 Q270 353 192 397 Q114 353 111 301Z')
    c.fill(inner)
    c.lineWidth = 6
    c.stroke(inner)
    c.textAlign = 'center'
    c.fillStyle = ink
    c.font = '900 24px sans-serif'
    c.fillText('STUTTGART', 192, 200, 145)
    c.fill(
      new Path2D(
        'M147 249 L151 231 164 223 163 211 172 220 Q205 210 203 258 Q210 270 229 270 Q238 253 224 239 Q222 217 251 218 Q236 232 250 247 Q259 267 237 287 L232 307 248 327 236 345 228 342 235 328 214 308 206 324 217 350 200 367 191 364 204 350 187 322 196 299 180 292 156 313 128 295 128 286 154 296 167 280 142 270 135 285 126 280 135 255 171 264 179 239 171 233Z',
      ),
    )
    c.restore()
    c.fillStyle = ink
    c.font = '900 49px sans-serif'
    c.textAlign = 'center'
    for (const [i, ch] of [...'PORSCHE'].entries()) {
      const offset = i - 3
      c.save()
      c.translate(192 + offset * 46, 59 + offset ** 2 * 1.84)
      c.rotate(offset * 0.071)
      c.fillText(ch, 0, 0, 42)
      c.restore()
    }
  })
  return badge
}

export function addCrest(parent: T.Group, _f: Finish, base: T.Vector3) {
  const g = mount(parent, 'Bonnet crest', base)
  const geo = new T.PlaneGeometry(0.06, 0.08, 8, 8)
  const p = geo.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.003 - 0.93 * p.getX(i) ** 2 - 0.54 * p.getY(i) ** 2)
  geo.computeVertexNormals()
  geo.rotateX(-PI / 2).rotateY(-PI / 2)
  add(g, 'Crest', geo, crestMaterial())
}

export function addTurbo(parent: T.Group, f: Finish, base: T.Vector3) {
  const g = mount(parent, 'Turbo script', base)
  g.rotation.y = PI / 2
  // A single cast script with two pierced counters. Coordinates are in millimetres.
  const p = new T.Shape()
  p.moveTo(2, 30)
  p.lineTo(10, 30)
  p.lineTo(15, 36)
  p.lineTo(29, 36)
  p.lineTo(24, 30)
  p.lineTo(44, 30)
  p.lineTo(39, 24)
  p.lineTo(20, 24)
  p.bezierCurveTo(2, 6, 16, 3, 32, 15)
  p.lineTo(40, 23)
  p.lineTo(52, 23)
  p.bezierCurveTo(29, 1, 52, 6, 67, 23)
  p.lineTo(79, 23)
  p.bezierCurveTo(55, 1, 83, 8, 91, 23)
  p.lineTo(103, 23)
  p.lineTo(102, 21)
  p.quadraticCurveTo(114, 27, 121, 21)
  p.lineTo(130, 32)
  p.lineTo(142, 32)
  p.lineTo(135, 23)
  p.bezierCurveTo(150, 27, 164, 21, 158, 12)
  p.bezierCurveTo(170, 31, 204, 27, 201, 14)
  p.bezierCurveTo(198, -1, 163, -6, 158, 7)
  p.bezierCurveTo(148, -2, 132, -2, 126, 3)
  p.lineTo(125, 1)
  p.lineTo(113, 1)
  p.bezierCurveTo(127, 20, 108, 23, 94, 1)
  p.lineTo(81, 1)
  p.lineTo(83, 4)
  p.quadraticCurveTo(63, -3, 57, 4)
  p.quadraticCurveTo(38, -3, 31, 5)
  p.bezierCurveTo(3, -5, -7, 3, 6, 24)
  p.lineTo(0, 24)
  p.closePath()
  for (const x of [140, 180]) {
    const hole = new T.Path()
    hole.absellipse(x, 12, 9.8, 5.8, 0, 2 * PI, false, 0.28)
    p.holes.push(hole)
  }
  const geo = new T.ExtrudeGeometry(p, {
    curveSegments: 9,
    depth: 3.2,
    bevelSegments: 2,
    bevelSize: 0.6,
    bevelThickness: 0.55,
  })
  geo.translate(-101, -17, 1.2)
  geo.scale(0.00101, 0.00116, 0.001)
  add(g, 'Raised turbo lettering', geo, f.dark)
}
