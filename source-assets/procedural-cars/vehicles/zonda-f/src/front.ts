import * as T from 'three'
import { PI, V, add, patch, sweep, trace, oval, mat, mix, tex, haloTexture } from '../../../shared/geometry'
import type { Finish } from '../../../shared/finish'
import { top, side, NOSE, width } from './body'

export function createNose(body: T.Group, f: Finish) {
  const { seal, dark, chrome, carbon, grille, paint } = f
  const lamp = new T.MeshStandardMaterial({
    color: 0x9cc6ee,
    roughness: 0.15,
    metalness: 0.3,
    emissive: 0xb9dbff,
  })
  const xenon = new T.MeshStandardMaterial({
    color: 0xd4ebff,
    roughness: 0.18,
    metalness: 0.25,
    emissive: 0xe4f3ff,
  })
  const glass = new T.MeshPhysicalMaterial({
    color: 0x669ac4,
    transparent: true,
    opacity: 0.4,
    roughness: 0.09,
    metalness: 0.44,
    clearcoat: 1,
    depthWrite: false,
  })
  const small = mat(0xdce3e8, 0.28, 0.23)
  small.emissive.setHex(0xffdeb2)
  lamp.name = 'Projector rings'
  xenon.name = 'Xenon'
  glass.name = 'Optical glass'
  small.name = 'Fog and pilot lamps'
  const spriteMap = haloTexture()
  const halos: T.Sprite[] = []
  function lens(p: T.Vector3, rad: number, angle: number, daylight = false) {
    const group = new T.Group()
    group.name = daylight ? 'Driving light' : 'Bi-xenon'
    group.position.copy(p)
    body.add(group)
    group.rotation.y = -PI / 2
    group.rotation.order = 'YXZ'
    group.rotation.x = -angle
    function ring(r: number, r2: number, z: number, m: T.Material) {
      add(group, 'Lens bezel', new T.TorusGeometry(r, r2, 8, 40), m, 0, 0, z)
    }
    function barrel(r1: number, r2: number, z: number, depth: number, m: T.Material) {
      const shaft = add(group, 'Projector', new T.CylinderGeometry(r1, r2, depth, 40), m, 0, 0, z)
      shaft.rotation.x = PI / 2
    }
    barrel(rad * 1.09, rad * 1.1, -rad * 0.34, rad * 0.93, dark)
    barrel(rad, rad * 0.95, 0, rad * 0.19, chrome)
    ring(rad * 0.97, rad * 0.069, rad * 0.085, chrome)
    ring(rad * 0.83, rad * 0.07, rad * 0.115, dark)
    ring(rad * 0.715, rad * 0.062, rad * 0.12, daylight ? small : lamp)
    oval(
      group,
      'Optical core',
      daylight ? small : xenon,
      V(0, 0, rad * 0.127),
      rad * 0.63,
      rad * 0.63,
      rad * 0.23,
      24,
    )
    oval(group, 'Convex lens', glass, V(0, 0, rad * 0.101), rad * 0.86, rad * 0.86, rad * 0.32, 24)
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: spriteMap,
        color: daylight ? 0xffd89b : 0xaaceff,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    sprite.position.z = rad * 0.65
    sprite.scale.setScalar(rad * (daylight ? 6.5 : 8.9))
    group.add(sprite)
    halos.push(sprite)
  }
  for (const s of [-1, 1]) {
    // Pair of carbon teardrops following the curved fender skin.
    for (const [i, z] of [0.579, 0.731].entries()) {
      const base = -1.925 + 0.023 * i
      const shell = (u: number, v: number, lift = 0) => {
        const x = base + 0.156 * (u - 0.5) * 2
        const w = Math.sin(PI * u) ** 0.68 * (0.073 + 0.013 * (1 - u))
        const zz = z + w * (v * 2 - 1) + 0.015 * (u - 0.5)
        return top(x, zz, s, 0.005 + 0.004 * Math.sin(PI * v) * Math.sin(PI * u) + lift)
      }
      patch(body, 'Lamp pocket', carbon, 36, 18, shell, s > 0)
      for (const v of [0, 1]) sweep(body, 'Headlamp gasket', seal, 0.0035, (u) => shell(u, v, 0.001), 36)
      const p = top(base - 0.028, z, s, 0.037)
      lens(p, 0.054, 0.439)
    }
    const smallPod = (u: number, v: number) =>
      top(
        -2.152 + 0.158 * u,
        0.65 + 0.037 * (2 * v - 1) * Math.sin(u * PI) ** 0.6,
        s,
        0.006 + 0.008 * Math.sin(PI * v),
      )
    patch(body, 'Marker pocket', dark, 18, 12, smallPod, s > 0)
    lens(top(-2.085, 0.65, s, 0.02), 0.024, 0.31, true)
    const edge = (u: number) => top(NOSE, u * width(NOSE), s)
    const aperture = (u: number, v: number) => {
      const p = edge(u)
      p.y = mix(p.y - 0.022, 0.133, v)
      p.x += 0.02 + 0.022 * Math.sin(v * PI)
      p.z *= 1 - 0.018 * v
      return p
    }
    patch(body, 'Front intake • honeycomb', grille, 70, 12, aperture, s < 0)
    patch(
      body,
      'Nose lip',
      paint,
      86,
      8,
      (u, v) => {
        const p = edge(u)
        p.y -= 0.029 * v
        p.x += 0.018 * v * v - 0.009 * Math.sin(v * PI)
        return p
      },
      s < 0,
    )
    sweep(body, 'Leading edge', paint, 0.0045, (u) => edge(u))
    patch(
      body,
      'Outer valance',
      paint,
      30,
      16,
      (u, v) => {
        const p = aperture(mix(0.817 + 0.108 * v ** 0.5, 1, u), v)
        p.x -= 0.025
        return p
      },
      s < 0,
    )
    patch(
      body,
      'Bumper end cap',
      paint,
      26,
      13,
      (u, v) => {
        const p = aperture(1, v)
        p.x -= 0.025
        return p.lerp(side(NOSE, mix(0.286, 0.106, v), s), u)
      },
      s < 0,
    )
    const splitter = (u: number, v: number) => {
      const p = aperture(u, 1)
      p.x -= 0.063 * (1 - v) + 0.047 * Math.exp(-u * 36)
      p.x += 0.235 * v
      p.z += s * 0.047 * u ** 3
      p.y = 0.104 + v * 0.016 + 0.01 * Math.abs(u - 0.54)
      return p
    }
    patch(body, 'Carbon splitter', carbon, 68, 6, splitter, s < 0)
    sweep(body, 'Front splitter • edge', carbon, 0.017, (u) => splitter(u, 0))
    patch(
      body,
      'Splitter lip',
      carbon,
      58,
      5,
      (u, v) => {
        const p = splitter(u, 0)
        return p.add(V(0.003 * v, -0.016 * v, 0))
      },
      s < 0,
    )
    patch(
      body,
      'Grille surround',
      dark,
      66,
      8,
      (u, v) => {
        const p = aperture(u, 1)
        return p.lerp(splitter(u, 0.27), v)
      },
      s < 0,
    )
    const tip = splitter(1, 0)
    trace(body, 'Return', carbon, 0.016, [tip, V(-1.993, 0.111, 0.951 * s), V(-1.742, 0.11, 0.97 * s)])
    patch(
      body,
      'Corner vane',
      carbon,
      24,
      8,
      (u, v) => {
        const x = -2.22 + u * 0.473 + 0.092 * v
        return side(Math.min(x, -1.74), mix(0.233, 0.136, v), s, 0.006 + v * 0.006)
      },
      s > 0,
    )
    patch(
      body,
      'Splitter outer cover',
      carbon,
      12,
      6,
      (u, v) => {
        const p = tip.clone().lerp(V(-1.742, 0.11, 0.968 * s), u)
        return p.add(V(0, 0.002 * Math.sin(PI * v), -0.154 * s * v))
      },
      s < 0,
    )
    const fog = aperture(0.743, 0.54)
    fog.x -= 0.029
    fog.y = 0.203
    lens(fog, 0.036, 0.04, true)
    const spine = (u: number, v: number) => {
      const x = NOSE + 0.676 * u
      return top(x, 0.038 * v * (1 - u), s, 0.001 + (1 - v) * 0.013 * (1 - u))
    }
    patch(body, 'Nose crease', paint, 40, 5, spine, s > 0)
    patch(
      body,
      'Central support',
      paint,
      8,
      12,
      (u, v) => {
        const p = edge(0)
        p.x += 0.005 * v + 0.079 * u
        p.y = mix(p.y, 0.121, v)
        p.z = s * (0.007 + 0.021 * v + 0.036 * u)
        return p
      },
      s > 0,
    )
  }
  patch(
    body,
    'Badge • recess',
    carbon,
    25,
    11,
    (u, v) =>
      top(-1.515 + 0.444 * u, Math.abs((v - 0.5) * 0.145) * Math.sqrt(u), v > 0.5 ? 1 : -1, 0.009),
    true,
  )
  const logo = tex(256, 128, (c) => {
    c.fillStyle = '#101316'
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#c0c3c2'
    c.beginPath()
    c.ellipse(128, 64, 123, 57, 0, 0, PI * 2)
    c.fill()
    c.strokeStyle = '#24282e'
    c.lineWidth = 4
    c.stroke()
    c.fillStyle = '#16202b'
    c.textAlign = 'center'
    c.font = 'bold 43px sans-serif'
    c.fillText('PAGANI', 128, 79)
  })
  const plate = new T.MeshBasicMaterial({ map: logo, side: T.DoubleSide })
  patch(body, 'Badge', plate, 12, 6, (u, v) =>
    top(-1.382 + 0.041 * v, Math.abs(u - 0.5) * 0.081, u > 0.5 ? 1 : -1, 0.016),
  )
  return (on: boolean) => {
    lamp.emissiveIntensity = on ? 1.9 : 0
    xenon.emissiveIntensity = on ? 4 : 0
    small.emissiveIntensity = on ? 1.06 : 0
    for (const h of halos) {
      h.visible = on
      h.material.opacity = 0.68
    }
  }
}
