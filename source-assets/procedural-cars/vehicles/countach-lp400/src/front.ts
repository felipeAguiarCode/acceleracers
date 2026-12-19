import * as T from 'three'
import { hood, skin } from './body'
import { add, Finish, haloTexture, mat, mix, patch, PI, sweep, tex, V } from './geometry'

const TIP = -2.126
const OPEN = 0.7
const INBOARD = 0.495
const OUTBOARD = 0.835
type Surface = (u: number, v: number) => T.Vector3

function gasket(root: T.Group, material: T.Material, radius: number, path: Surface) {
  for (const k of [0, 1]) {
    sweep(root, 'Lower surround', material, radius, (t) => path(t, k), 20)
    sweep(root, 'Side surround', material, radius, (t) => path(k, t), 16)
  }
}

// Broad black rubber blade, raked at the tips, with two rows of through-slots.
function bumper(root: T.Group, f: Finish) {
  const { paint, seal } = f
  const rubber = mat(0x1d1e22, 0.14, 0.49)
  rubber.name = 'Front impact rubber'
  const at = (u: number, v: number) => {
    const z = mix(-1, 1, u)
    const p = hood(TIP, 0.855 * z)
    p.x -= 0.013 * Math.sin(v * PI * 0.56)
    p.y = mix(p.y, 0.353, v)
    p.z = z * mix(0.855, 0.854, v)
    return p
  }
  patch(root, 'Leading edge', paint, 100, 9, at)
  patch(root, 'Bumper top', seal, 80, 1, (u, v) =>
    at(u, 1).lerp(V(TIP, 0.353, (2 * u - 1) * skin(TIP, 0.353, 1).z), v),
  )
  patch(root, 'Bumper skirt', seal, 48, 16, (u, v) => {
    const y = mix(0.264, 0.353, v)
    return V(TIP, y, (2 * u - 1) * skin(TIP, y, 1).z)
  })
  // Cross-section of the LP400 front bumper in the Z/Y plane.
  const beam = new T.Shape()
  beam.moveTo(-0.837, 0.343)
  beam.lineTo(-0.818, 0.289)
  beam.quadraticCurveTo(-0.81, 0.269, -0.783, 0.269)
  beam.quadraticCurveTo(0, 0.254, 0.783, 0.269)
  beam.quadraticCurveTo(0.81, 0.269, 0.818, 0.289)
  beam.lineTo(0.837, 0.343)
  beam.quadraticCurveTo(0.842, 0.361, 0.82, 0.361)
  beam.lineTo(-0.82, 0.361)
  beam.quadraticCurveTo(-0.842, 0.361, -0.837, 0.343)
  for (const s of [-1, 1])
    for (let i = 0; i < 11; i++) {
      const slot = new T.Path()
      const x = s * (0.504 + i * 0.0287),
        y = 0.314 + i * 0.00032,
        r = 0.0093
      slot.absarc(x, y + 0.022, r, PI, 0, true)
      slot.lineTo(x + r, y - 0.022)
      slot.absarc(x, y - 0.022, r, 0, PI, true)
      slot.closePath()
      beam.holes.push(slot)
    }
  const extrusion = new T.ExtrudeGeometry(beam, {
    depth: 0.024,
    bevelSize: 0.0018,
    bevelThickness: 0.0018,
    bevelSegments: 3,
    curveSegments: 6,
  })
  add(root, 'Slotted bumper', extrusion.rotateY(-PI / 2), rubber, TIP - 0.003)
  sweep(root, 'Rubber welt', seal, 0.006, (t) => V(TIP - 0.027, 0.362, (2 * t - 1) * 0.821), 70)
  for (const s of [-1, 1]) {
    const p = hood(TIP, s * 0.855)
    patch(root, 'Corner return', paint, 8, 2, (u, v) => {
      const q = at(s > 0 ? 1 : 0, u)
      return q.lerp(skin(TIP, mix(p.y, 0.353, u), s), v)
    })
  }
}

function crest(root: T.Group) {
  const enamel = mat(0xffffff, 0.34, 0.25)
  enamel.name = 'Toro'
  enamel.alphaTest = 0.46
  enamel.map = tex(512, 512, (c) => {
    const shield = new Path2D('M256 28 Q380 27 465 74 Q446 350 256 490 Q66 350 47 74 Q132 27 256 28 Z')
    c.fillStyle = '#100f11'
    c.fill(shield)
    c.lineJoin = 'round'
    c.strokeStyle = '#d19f49'
    c.lineWidth = 14
    c.stroke(shield)
    c.fillStyle = '#ffda80'
    c.font = '900 46px sans-serif'
    c.textAlign = 'center'
    c.fillText('LAMBORGHINI', 256, 133, 344)
    c.fill(
      new Path2D(
        'M213 219 Q242 170 310 194 C352 202 338 242 393 198 Q406 185 367 182 Q419 181 397 218 Q379 250 346 232 L347 271 L314 289 L326 341 L347 354 L337 363 L312 350 L282 282 L232 298 L203 367 L182 386 L168 380 L190 352 L197 299 L173 300 L144 338 L136 329 L161 290 L132 275 Q181 275 187 257 L152 268 L111 253 L117 242 L144 248 L167 226 L150 201 L174 214 L179 177 L190 205 Z',
      ),
    )
    c.strokeStyle = '#fae7b5'
    c.lineWidth = 6
    c.stroke(new Path2D('M205 226 Q250 191 296 193 M176 275 L198 260 L220 239 M307 210 L327 225'))
  })
  patch(root, 'Bonnet enamel badge', enamel, 8, 10, (u, v) =>
    hood(-2.052 + (v - 0.5) * 0.066, (u - 0.5) * 0.059, 0.0016),
  )
}

function optic(name: string, color: number) {
  const material = mat(0xecebe9, 0.48, 0.2)
  material.name = name
  material.map = tex(256, 256, (c) => {
    const light = c.createRadialGradient(121, 135, 3, 128, 128, 149)
    light.addColorStop(0, '#fffefa')
    light.addColorStop(0.22, '#ede6d7')
    light.addColorStop(0.51, '#91949a')
    light.addColorStop(0.74, '#d2cfcb')
    light.addColorStop(0.94, '#464854')
    light.addColorStop(1, '#292d31')
    c.fillStyle = light
    c.fillRect(0, 0, 256, 256)
    for (let x = 0; x < 256; x += 10) {
      c.fillStyle = 'rgba(0,0,0,.44)'
      c.fillRect(x, 0, 2, 256)
      c.fillStyle = 'rgba(255,255,255,.74)'
      c.fillRect(x + 3, 0, 2, 256)
    }
    for (let y = 0; y < 256; y += 24) {
      c.fillStyle = 'rgba(42,38,33,.48)'
      c.fillRect(0, y, 256, 2)
      c.fillStyle = 'rgba(255,255,255,.7)'
      c.fillRect(0, y + 2, 256, 2)
    }
  })
  material.emissiveMap = material.map
  material.emissive.setHex(color)
  return material
}

function fixedIndicators() {
  const m = mat(0xf7f7f7, 0.32, 0.216)
  m.name = 'Carello sidelights'
  m.map = tex(512, 256, (c) => {
    const bowl = c.createLinearGradient(0, 0, 0, 256)
    bowl.addColorStop(0, '#8a8a8d')
    bowl.addColorStop(0.32, '#e8e6e1')
    bowl.addColorStop(0.61, '#91959b')
    bowl.addColorStop(0.73, '#b5babf')
    bowl.addColorStop(1, '#ffffff')
    c.fillStyle = bowl
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = 'rgba(38,42,53,.31)'
    c.fill(new Path2D('M0 0 L88 47 L88 155 L0 256Z M512 0 L424 47 L424 155 L512 256Z'))
    c.fillStyle = '#747778'
    c.beginPath()
    c.roundRect(91, 43, 330, 113, 13)
    c.fill()
    for (const [x, w, a, b] of [
      [97, 205, '#fed69b', '#bc520a'],
      [309, 106, '#fffdf7', '#95979b'],
    ] as const) {
      const g = c.createLinearGradient(0, 50, 0, 149)
      g.addColorStop(0, a)
      g.addColorStop(0.6, b)
      g.addColorStop(1, a)
      c.fillStyle = g
      c.fillRect(x, 49, w, 101)
    }
    for (let i = 0; i < 512; i += 5) {
      c.fillStyle = 'rgba(19,27,33,.25)'
      c.fillRect(i, 0, 1.3, 256)
      c.fillStyle = 'rgba(255,255,255,.49)'
      c.fillRect(i + 2, 0, 1.6, 256)
    }
  })
  m.emissiveMap = m.map
  m.emissive.setHex(0xfff0dd)
  return m
}

function openBucket(body: T.Group, pivot: T.Group, f: Finish, s: number, main: T.Material) {
  const { seal, paint, chrome, dark } = f
  const shell = (u: number, v: number, lift = 0) =>
    hood(mix(-1.794, -1.557, u), s * mix(INBOARD, OUTBOARD, v), lift)
  patch(body, 'Headlamp well', seal, 12, 10, (u, v) => shell(u, v, -0.173), s > 0)
  for (const k of [0, 1]) {
    patch(body, 'Well ends', dark, 14, 1, (u, v) => shell(k, u, -0.173 * v))
    patch(body, 'Well sides', seal, 12, 1, (u, v) => shell(u, k, -0.173 * v))
  }
  gasket(body, seal, 0.00255, shell)
  pivot.name = 'PopUp_' + (s > 0 ? 'L' : 'R')
  pivot.position.copy(shell(1, 0.5))
  // Build the bucket around its local Z hinge. Optics are vertical at full lift.
  const axis = V(0, 0, 1)
  const lid = (u: number, v: number) =>
    shell(0.009 + 0.984 * u, 0.009 + 0.982 * v, 0.001).sub(pivot.position)
  patch(pivot, 'Headlight door', paint, 18, 21, lid, s > 0)
  const top = lid(0, 0.5).applyAxisAngle(axis, -OPEN)
  const face = (u: number, v: number, h = 0) =>
    V(top.x + 0.003 - h, top.y - 0.166 + 0.154 * v, s * (u - 0.5) * 0.334).applyAxisAngle(axis, OPEN)
  patch(pivot, 'Lamp brow', paint, 20, 3, (u, v) => lid(0, u).lerp(face(u, 1), v))
  patch(pivot, 'Twin bezel', seal, 4, 2, face, s < 0)
  for (const k of [0, 1]) {
    patch(pivot, 'Raised bucket side', paint, 12, 2, (u, v) =>
      lid(u, k).lerp(face(k, 0).lerp(lid(1, k), u), v),
    )
    patch(pivot, 'Edge fin', paint, 1, 1, (u, v) => face(k, u).lerp(lid(0, k), v))
  }
  patch(pivot, 'Base pan', dark, 10, 2, (u, v) => face(u, 0).lerp(lid(1, u), v))
  const centers: T.Vector3[] = []
  for (const center of [0.262, 0.738]) {
    const origin = face(center, 0.483)
    const beam = new T.Group()
    beam.name = 'Sealed beam'
    beam.position.copy(origin)
    beam.rotation.z = OPEN
    pivot.add(beam)
    const trim = (name: string, m: T.Material, r: number, w: number, x: number) => {
      add(beam, name, new T.TorusGeometry(r, w, 6, 38).rotateY(-PI / 2), m, x)
    }
    trim('Bucket gasket', dark, 0.069, 0.0045, -0.003)
    trim('Bright ring', chrome, 0.064, 0.0035, -0.006)
    const globe = new T.CircleGeometry(0.063, 48)
    add(beam, 'Halogen', globe.rotateY(-PI / 2), main, -0.008)
    centers.push(face(center, 0.483, 0.021))
    for (const dir of [-1, 1])
      add(
        beam,
        'Mounting screw',
        new T.CylinderGeometry(0.003, 0.003, 0.004, 8).rotateZ(PI / 2),
        chrome,
        -0.002,
        0.056 * dir,
        0.057 * dir,
      )
  }
  return centers
}

export function createNose(body: T.Group, car: T.Group, f: Finish) {
  const { dark, chrome, seal } = f
  bumper(body, f)
  crest(body)
  const driving = optic('Driving lights', 0xffdfae)
  const main = optic('Halogen', 0xffebc5)
  const indicator = fixedIndicators()
  const seam = mat(0x140f09, 0.07, 0.72)
  const prisms = f.glass.clone()
  prisms.name = 'Indicator glazing'
  prisms.color.setHex(0xcdd6db)
  prisms.roughness = 0.144
  prisms.clearcoat = 0.67
  prisms.opacity = 0.169
  const pivots: T.Group[] = []
  const lower: T.Sprite[] = [],
    upper: T.Sprite[] = []
  const halo = haloTexture()
  function shine(part: T.Group, point: T.Vector3, size: number, container: T.Sprite[]) {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xffdfae,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    )
    glow.scale.setScalar(size)
    glow.position.copy(point)
    glow.material.opacity = 0.56
    part.add(glow)
    container.push(glow)
  }
  for (const s of [-1, 1]) {
    const fog = (u: number, v: number) =>
      V(
        -2.156 - 0.001 * Math.sin(PI * u) * Math.sin(PI * v),
        mix(0.278, 0.35, v),
        s * mix(0.298, 0.46, u),
      )
    patch(body, 'Driving lamp', driving, 12, 6, fog, s < 0)
    gasket(body, chrome, 0.0024, fog)
    gasket(body, seal, 0.003, (u, v) => V(-2.155, mix(0.273, 0.355, v), s * mix(0.293, 0.465, u)))
    shine(body, fog(0.5, 0.5).add(V(-0.012, 0, 0)), 0.235, lower)
    const fixed = (u: number, v: number, offset = 0) =>
      hood(mix(-2.028, -1.85, v), s * mix(INBOARD, OUTBOARD, u), offset)
    patch(body, 'Marker gasket', dark, 18, 10, fixed, s < 0)
    patch(
      body,
      'Prismatic reflector',
      indicator,
      20,
      12,
      (u, v) => fixed(0.023 + 0.954 * u, 0.041 + 0.918 * v, 0.0015),
      s < 0,
    )
    patch(
      body,
      'Indicator cover',
      prisms,
      20,
      12,
      (u, v) => fixed(u, v, 0.003 + 0.003 * Math.sin(PI * u) * Math.sin(PI * v)),
      s < 0,
    )
    gasket(body, seal, 0.003, fixed)
    // The tapered boot lid and the wings share the folded edge of the bonnet.
    sweep(
      body,
      'Boot lid shut line',
      seam,
      0.0025,
      (t) => hood(mix(TIP, -1.235, t), s * mix(0.494, 0.32, t), 0.001),
      62,
    )
    sweep(
      body,
      'Wing seam',
      seam,
      0.0017,
      (t) => hood(mix(TIP, -1.147, t), s * mix(0.495, 0.443, Math.max(0, (t - 0.59) / 0.41)), 0.001),
      61,
    )
    const pivot = new T.Group()
    pivots.push(pivot)
    car.add(pivot)
    const centers = openBucket(body, pivot, f, s, main)
    for (const point of centers) shine(pivot, point, 0.31, upper)
  }
  sweep(body, 'Bonnet hinge line', seam, 0.0025, (t) => hood(-1.235, (2 * t - 1) * 0.32, 0.001), 44)
  let on = true,
    lift = 0
  function update() {
    driving.emissiveIntensity = on ? 1.94 : 0
    indicator.emissiveIntensity = on ? 0.157 : 0
    main.emissiveIntensity = on && lift > 0.58 ? 2.42 : 0
    for (const sprite of lower) sprite.visible = on
    for (const sprite of upper) sprite.visible = on && lift > 0.735
  }
  return {
    frontLights(enabled: boolean) {
      on = enabled
      update()
    },
    openHeadlamps(progress: number) {
      lift = progress
      for (const pivot of pivots) pivot.rotation.z = -OPEN * progress
      update()
    },
  }
}
