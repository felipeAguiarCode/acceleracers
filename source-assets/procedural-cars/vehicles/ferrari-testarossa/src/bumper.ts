import * as T from 'three'
import { V, mix, patch, spline, smooth, sweep, mat, tex, oval, type Finish } from './geometry'

// Normalised arc coordinate follows a half bumper from the centre to the front fender.
export function rim(t: number): T.Vector3 {
  if (t <= 0.57) {
    const u = t / 0.57
    return V(-2.273 + 0.043 * u * u, 0.482, 0.742 * u)
  }
  if (t >= 0.77) return V(mix(-2.052, -1.745, (t - 0.77) / 0.23), 0.482, 0.889)
  const u = (t - 0.57) / 0.2,
    v = 1 - u
  return V(
    -2.23 * v ** 3 - 3 * 2.21994 * v * v * u - 3 * 2.141 * v * u * u - 2.052 * u ** 3,
    0.482,
    0.742 * v ** 3 + 3 * 0.82878 * v * v * u + 3 * 0.889 * v * u * u + 0.889 * u ** 3,
  )
}
// Local profile at the front wheel, and fore-aft sweep through the impact bar.
const WIDTH = [
  [0.102, 0.835],
  [0.14, 0.854],
  [0.178, 0.867],
  [0.265, 0.881],
  [0.355, 0.887],
  [0.448, 0.89],
  [0.482, 0.889],
]
const PROFILE = [
  [0.102, -2.248],
  [0.106, -2.262],
  [0.11, -2.274],
  [0.116, -2.279],
  [0.122, -2.28],
  [0.134, -2.28],
  [0.16, -2.281],
  [0.168, -2.28],
  [0.176, -2.273],
  [0.178, -2.27],
  [0.183, -2.269],
  [0.299, -2.274],
  [0.303, -2.281],
  [0.307, -2.298],
  [0.312, -2.302],
  [0.32, -2.3035],
  [0.338, -2.3037],
  [0.37, -2.303],
  [0.384, -2.3],
  [0.39, -2.294],
  [0.394, -2.286],
  [0.396, -2.277],
  [0.4, -2.276],
  [0.442, -2.275],
  [0.473, -2.274],
  [0.482, -2.273],
]
function skin(side: number, t: number, y: number, stand = 0) {
  const p = rim(t)
  const a = smooth(0.56, 0.77, t)
  const end = smooth(0.78, 1, t)
  const width = spline(WIDTH, y)
  const shoulder = 0.011 * smooth(0.482, 0.389, y) * smooth(0.31, 0.38, y)
  const low = 0.018 * smooth(0.178, 0.124, y)
  // Keep the sides parallel near the wheel and continue the shape around the lip.
  p.x += (spline(PROFILE, y) + 2.273) * (1 - a)
  p.z += ((width - 0.889 + (shoulder + low) * (1 - end)) * p.z) / 0.889
  p.x -= stand * Math.cos(a * Math.PI * 0.5)
  p.z += stand * Math.sin(a * Math.PI * 0.5)
  p.y = y
  p.z *= side
  return p
}

function finish(name: string, color: number, metal: number, rough: number) {
  const m = mat(color, metal, rough)
  m.name = name
  return m
}
type Lamp = 'marker' | 'turn' | 'fog'
// The repeating prisms and the two optical zones are painted into each lens.
// Their orientation is relative to the local lamp, including both curved ends.
function lens(kind: Lamp) {
  const amber = kind === 'turn',
    fog = kind === 'fog'
  const m = finish(
    amber ? 'Amber turn signal' : fog ? 'Auxiliary driving lens' : 'Front parking lens',
    0xffffff,
    amber ? 0.21 : 0.29,
    0.222,
  )
  const width = 768,
    height = fog ? 384 : 300
  m.map = tex(width, height, (c) => {
    const tint = c.createLinearGradient(0, 0, 0, height)
    const bands = amber
      ? ['#772100', '#c33900', '#fe5f02', '#e54101', '#ff6908', '#ee4603', '#af2e00']
      : ['#4a4e5a', '#caced2', '#717781', '#9b9fa5', '#e1dfde', '#babdc2', '#777876']
    bands.forEach((color, i) => tint.addColorStop([0, 0.06, 0.22, 0.51, 0.61, 0.93, 1][i], color))
    c.fillStyle = tint
    c.fillRect(0, 0, width, height)
    const hotspot = c.createRadialGradient(0, 0, 9, 0, 0, 192)
    hotspot.addColorStop(0, amber ? '#ffce47' : '#fffffc')
    hotspot.addColorStop(0.2, amber ? '#ff9600bb' : '#fbfcff8c')
    hotspot.addColorStop(0.83, amber ? '#ff9e3340' : '#f6f7ff40')
    hotspot.addColorStop(1, '#ffffff00')
    c.save()
    c.translate(width * (fog ? 0.39 : 0.43), height / 2)
    c.scale(fog ? 1.5 : 1.57, 0.97)
    c.fillStyle = hotspot
    c.fillRect(-194, -194, 388, 388)
    c.restore()
    for (let y = 0; y < height; y += fog ? 64 : 30) {
      const step = fog ? 22 : 25
      for (let x = 0; x < width; x += step) {
        c.fillStyle = 'rgba(17,18,24,.26)'
        c.fillRect(x, y, step * 0.14, fog ? 64 : 30)
        c.fillStyle = amber ? '#fff4ab51' : '#feffff67'
        c.fillRect(x + step * 0.23, y, step * 0.115, fog ? 48 : 24)
        c.fillStyle = amber ? '#ffba282d' : '#eeffff29'
        c.fillRect(x + step * 0.34, y, step * 0.42, fog ? 62 : 26)
      }
      c.fillStyle = '#180e2033'
      c.fillRect(0, y, width, 3)
      c.fillStyle = '#fffce444'
      c.fillRect(0, y + 3, width, 2)
    }
    if (fog) {
      c.fillStyle = '#6267776a'
      c.fillRect(515, 0, 12, height)
      for (let y = 24; y < height; y += 14) {
        c.fillStyle = '#fcfeff60'
        c.fillRect(529, y, 238, 4)
      }
    }
    c.strokeStyle = amber ? '#893503' : '#484850'
    c.lineWidth = 10
    c.strokeRect(0, 0, width, height)
    c.strokeStyle = '#ffffff99'
    c.lineWidth = 3
    c.strokeRect(8, 8, width - 16, height - 16)
    c.fillStyle = amber ? '#733704ba' : '#454651bb'
    c.font = 'bold 15px Arial'
    c.fillText(fog ? 'F   •   12 V    55 W' : 'E3   •   12 V', 305, 26)
  })
  if (fog) {
    m.emissiveMap = m.map
    m.emissive.setHex(0xfff8e8)
    m.emissiveIntensity = 0.11
  }
  if (kind === 'marker') {
    m.emissiveMap = m.map
    m.emissive.setHex(0xffefd0)
    m.emissiveIntensity = 0
  }
  if (kind === 'turn') {
    m.emissiveMap = m.map
    m.emissive.setHex(0xff8a13)
    m.emissiveIntensity = 0.09
  }
  return m
}
export function createBumper(body: T.Group, f: Finish) {
  const intake = finish('Intake cavity', 0x0a0c10, 0.96, 0.895)
  const spoiler = finish('Black chin spoiler', 0x131419, 0.16, 0.46)
  const grille = finish('Anodized grille blades', 0x34373c, 0.68, 0.31)
  const bevel = finish('Grille bevels', 0x85898c, 0.66, 0.285)
  const lampBezel = finish('Carello surround', 0x141419, 0.39, 0.37)
  const marker = lens('marker'),
    turn = lens('turn'),
    fog = lens('fog')
  const backing = finish('Cooler core', 0xc4c4c4, 0.96, 0.875)
  backing.map = tex(512, 128, (c) => {
    c.fillStyle = '#020307'
    c.fillRect(0, 0, 512, 128)
    for (let i = 0; i < 512; i += 4) {
      c.fillStyle = '#14171c'
      c.fillRect(i, 0, 1, 128)
      c.fillStyle = '#090a0b'
      c.fillRect(i + 1, 0, 1, 128)
    }
    for (let j = 4; j < 128; j += 9) {
      c.fillStyle = '#191a1d'
      c.fillRect(0, j, 512, 1)
    }
  })
  for (const side of [-1, 1]) {
    const face = (t: number, y: number, offset = 0) => skin(side, t, y, offset)
    const panel = (
      label: string,
      m: T.Material,
      t1: number,
      t2: number,
      y1: number,
      y2: number,
      n: number,
      lift = 0,
    ) => {
      patch(
        body,
        label,
        m,
        Math.max(2, Math.ceil(96 * (t2 - t1))),
        n,
        (u, v) => face(mix(t1, t2, u), mix(y1, y2, v), lift),
        side < 0,
      )
    }
    panel('Rubber chin lip', spoiler, 0, 1, 0.102, 0.178, 18)
    panel('Outer cheek', f.paint, 0.629, 1, 0.178, 0.305, 17)
    panel('Impact bar', f.paint, 0, 1, 0.305, 0.395, 30)
    panel('Bumper gasket', f.seal, 0, 1, 0.395, 0.399, 4)
    panel('Upper lip', f.paint, 0, 1, 0.399, 0.482, 6)
    patch(
      body,
      'Bumper tray',
      f.dark,
      96,
      2,
      (u, v) => face(u, 0.102).lerp(V(-1.745, 0.102, side * 0.72 * u), v),
      side > 0,
    )
    sweep(body, 'Coach line', f.seal, 0.0056, (u) => face(mix(0.644, 1, u), 0.482), 48)
    sweep(body, 'Valance seam', f.seal, 0.003, (u) => face(mix(0.623, 1, u), 0.178, 0.0002), 40)
    sweep(body, 'Bumper parting line', f.seal, 0.0012, (u) => face(1, mix(0.105, 0.482, u)), 48)
    // The intake is an open throat with four faces and an actual recessed radiator.
    const limit = 0.629
    const throat = (u: number, v: number, depth: number) => {
      const p = face(u * limit, mix(0.178, 0.305, v))
      p.x += depth * 0.138
      p.z *= 1 - 0.035 * depth
      return p
    }
    patch(body, 'Intake base', intake, 84, 2, (u, v) => throat(u, 0, v), side < 0)
    patch(body, 'Intake roof', intake, 84, 2, (u, v) => throat(u, 1, v), side > 0)
    patch(body, 'Intake side wall', intake, 6, 24, (u, v) => throat(1, v, u), side > 0)
    patch(body, 'Cooler core', backing, 54, 4, (u, v) => throat(u, v, 1), side < 0)
    // Five dark, swept grille blades with light-catching rolled leading edges.
    for (let j = 0; j < 5; j++) {
      const y = 0.184 + j * 0.0287
      const blade = (u: number, depth: number, dy: number) => {
        const p = face(u * 0.399, y + dy)
        p.x += 0.011 + depth
        return p
      }
      patch(
        body,
        'Grille blade',
        intake,
        32,
        1,
        (u, v) => blade(u, 0.036 * v, 0.0036 - 0.003 * v),
        side < 0,
      )
      patch(
        body,
        'Grille blade underside',
        intake,
        32,
        1,
        (u, v) => blade(u, 0.036 * v, -0.0034 - 0.003 * v),
        side > 0,
      )
      patch(
        body,
        'Grille blade return',
        grille,
        32,
        1,
        (u, v) => blade(u, 0.036, -0.0064 + 0.007 * v),
        side > 0,
      )
      patch(
        body,
        'Grille blade leading edge',
        grille,
        32,
        4,
        (u, v) => blade(u, -0.0018 * Math.sin(v * Math.PI), -0.0034 + 0.007 * v),
        side < 0,
      )
      sweep(body, 'Blade highlight', bevel, 0.0007, (u) => blade(u, -0.0009, 0.0028), 28)
    }
    for (let i = 0; i < 6; i++) {
      const t = 0.036 + i * 0.071
      const beam = (u: number, v: number, depth: number) => {
        const p = face(t + 0.003 * (2 * u - 1), mix(0.178, 0.305, v))
        p.x += 0.014 + depth
        return p
      }
      patch(body, 'Grille upright', grille, 2, 12, (u, v) => beam(u, v, 0), side < 0)
      for (const k of [0, 1])
        patch(
          body,
          'Upright return',
          intake,
          2,
          12,
          (u, v) => beam(k, v, 0.05 * u),
          side > 0 === (k === 0),
        )
    }
    // The secondary lamps sit within the grille opening. Their clear covers are
    // split into two optical zones. The corner lights above are separate castings.
    const unit = (aux: boolean) => {
      const bottom = aux ? 0.178 : 0.399,
        top = aux ? 0.305 : 0.4814
      const begin = aux ? 0.397 : 0.38,
        end = aux ? 0.629 : 0.644
      const left = aux ? 0.405 : 0.385,
        right = aux ? 0.62 : 0.639
      const centre = aux ? -0.008 : 0.003
      const lip = aux ? 0.0032 : 0.0016
      const point = (u: number, v: number, h: number) => {
        const t = mix(begin, end, u)
        const y = mix(bottom, top, v)
        const p = face(t, aux ? mix(0.185, 0.292, v) : y, centre + h)
        p.y = y
        return p
      }
      const frame = aux ? 0.0045 : 0.0036
      patch(body, 'Optical surround', lampBezel, 30, 8, (u, v) => point(u, v, 0), side < 0)
      for (const k of [0, 1]) {
        patch(
          body,
          'Lamp flange',
          lampBezel,
          32,
          2,
          (u, v) => point(u, k, -v * (aux ? 0.036 : 0.008)),
          side < 0 === (k === 0),
        )
        patch(
          body,
          'Outer flange',
          lampBezel,
          2,
          14,
          (u, v) => point(k, v, -u * (aux ? 0.036 : 0.008)),
          side < 0 === (k === 1),
        )
      }
      const lensPoint = (t: number, v: number, reach: number) => {
        const dy = frame / (top - bottom)
        return point((t - begin) / (end - begin), mix(dy, 1 - dy, v), reach)
      }
      const inset = (l: number, r: number, m: T.Material) => {
        const surface = (u: number, v: number) => {
          const edgeX = Math.min(u, 1 - u) * (r - l) * 1.3,
            edgeY = Math.min(v, 1 - v) * (top - bottom)
          const d = Math.min(edgeX, edgeY)
          return lensPoint(
            mix(l, r, u),
            v,
            lip + 0.0018 * smooth(0, 0.004, d) + 0.0023 * Math.sin(Math.PI * v) * Math.sin(Math.PI * u),
          )
        }
        patch(body, m.name, m, 44, 16, surface, side < 0)
        for (const i of [0, 1]) {
          patch(
            body,
            'Lens edge',
            m,
            32,
            1,
            (u, v) => lensPoint(mix(l, r, u), i, v * lip),
            side < 0 === (i === 0),
          )
          patch(
            body,
            'Lens edge',
            m,
            1,
            12,
            (u, v) => lensPoint(mix(l, r, i), v, u * lip),
            side < 0 === (i === 1),
          )
          sweep(body, 'Lens rim', aux ? f.dark : f.seal, 0.00093, (t) => surface(t, i), 24)
        }
        const ribCount = aux ? 34 : 22
        if (m !== turn)
          for (let j = 1; j < ribCount; j++) {
            const u = j / ribCount
            const shine = (u: number, v: number) => {
              const p = surface(u, v)
              p.x -= 0.00034
              return p
            }
            patch(
              body,
              'Fluted lens',
              f.chrome,
              1,
              5,
              (s, v) => shine(u + 0.002 * (s - 0.5), 0.07 + 0.86 * v),
              side < 0,
            )
          }
      }
      if (aux) inset(left, right, fog)
      else {
        inset(left, 0.521, marker)
        inset(0.523, right, turn)
      }
      for (const i of [0, 1]) {
        const pos = lensPoint(i ? right - 0.008 : left + 0.008, 0.5, 0.0057)
        oval(body, 'Lens fixing', f.dark, pos, 0.0019, 0.0028, 0.0028, 10)
        oval(body, 'Lens screw', f.chrome, pos.clone().add(V(-0.001, 0, 0)), 0.0016, 0.0021, 0.0021, 10)
      }
    }
    unit(false)
    unit(true)
  }
  return (on: boolean) => {
    marker.emissiveIntensity = on ? 1.13 : 0.085
  }
}
