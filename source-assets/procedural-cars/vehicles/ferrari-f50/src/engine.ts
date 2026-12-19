import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { add, mat, trace, tex, V, PI, patch, spline, mix, type Finish, type XYZ } from './geometry'

type Surface = T.Material
type Bank = -1 | 1

/** F130B, inboard push-rod suspension and transaxle. */
export function createEngine(body: T.Group, { paint, dark, seal, chrome }: Finish) {
  function finish(name: string, color: number, metalness: number, roughness: number) {
    const material = mat(color, metalness, roughness)
    material.name = name
    return material
  }
  const cast = finish('F130B • cast aluminium', 0xbbbbb7, 0.52, 0.405)
  const alloy = finish('Machined alloy', 0xe6e4dc, 0.67, 0.305)
  const iron = finish('Transaxle', 0x565658, 0.64, 0.445)
  const graphite = finish('Engine rails', 0x202127, 0.35, 0.388)
  const red = finish('Red cam covers', 0xd01e11, 0.17, 0.53)
  const cord = finish('Anodised joints', 0xd32918, 0.04, 0.43)
  const rubber = finish('Intake bellows', 0x1d1e22, 0.058, 0.58)
  const brass = finish('Brass unions', 0xc89953, 0.716, 0.271)
  const jets = finish('Magnesium housing', 0x8d867c, 0.63, 0.428)
  const bare = finish('Braided hoses', 0xb3ab96, 0.721, 0.331)
  const filter = finish('Filter panel', 0x242629, 0.231, 0.412)
  const marked = finish('Yellow service marks', 0xf9b712, 0.31, 0.346)
  const banks: Bank[] = [-1, 1]
  const block = (m: Surface, p: XYZ, d: XYZ, r = 0, steps = 1) =>
    add(body, m.name, r ? new RoundedBoxGeometry(...d, steps, r) : new T.BoxGeometry(...d), m, ...p)
  function pin(
    m: Surface,
    p: XYZ,
    r: number,
    h: number,
    axis: 'X' | 'Y' | 'Z' = 'Y',
    segments = 14,
    end = r,
  ) {
    const mesh = add(body, m.name, new T.CylinderGeometry(end, r, h, segments), m, ...p)
    if (axis === 'X') mesh.rotation.z = -PI / 2
    if (axis === 'Z') mesh.rotation.x = PI / 2
    return mesh
  }
  function rod(m: Surface, r: number, a: XYZ, b: XYZ, segments = 10) {
    const u = V(...a),
      v = V(...b),
      center = u.clone().lerp(v, 0.5)
    const part = pin(m, center.toArray(), r, u.distanceTo(v), 'Y', segments)
    part.quaternion.setFromUnitVectors(V(0, 1, 0), v.sub(u).normalize())
    return part
  }
  function line(m: Surface, r: number, ...points: XYZ[]) {
    return trace(
      body,
      m.name,
      m,
      r,
      points.map((p) => V(...p)),
      r > 0.021 ? 16 : r > 0.009 ? 10 : 6,
      false,
      points.length * 3,
    )
  }
  function bolt(x: number, y: number, z: number, r = 0.0058, m: Surface = chrome) {
    pin(iron, [x, y + 0.001, z], r * 1.36, 0.002, 'Y', 10)
    pin(m, [x, y + 0.0045, z], r, 0.0056, 'Y', 6)
  }
  function decal(name: string, draw: (c: CanvasRenderingContext2D) => void, w = 512, h = 128) {
    const m = finish(name, 0xffffff, 0.083, 0.45)
    m.map = tex(w, h, draw)
    m.alphaTest = 0.44
    return m
  }
  function print(m: Surface, p: XYZ, w: number, h: number, angle: number) {
    const panel = new T.PlaneGeometry(w, h).rotateX(-PI / 2).rotateY(angle)
    return add(body, m.name, panel, m, ...p)
  }

  const carbon = finish('Carbon fibre plenum', 0xffffff, 0.32, 0.263)
  const weave = tex(256, 256, (c) => {
    c.fillStyle = '#1d2024'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        const k = (i + j) % 4 < 2,
          xx = i * 8,
          yy = j * 8
        const grad = c.createLinearGradient(xx, yy, xx + (k ? 0 : 8), yy + (k ? 8 : 0))
        grad.addColorStop(0, k ? '#33343a' : '#232328')
        grad.addColorStop(0.5, k ? '#46474b' : '#313337')
        grad.addColorStop(1, k ? '#25282b' : '#1e2022')
        c.fillStyle = grad
        c.fillRect(xx, yy, k ? 8 : 7, k ? 7 : 8)
      }
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(5, 12)
  carbon.map = weave
  const fabric = carbon.clone()
  fabric.name = 'Woven intake ducts'
  fabric.map = weave.clone()
  fabric.map.repeat.set(3, 2)
  const spring = finish('Rear coil springs', 0x1b1e26, 0.38, 0.245)
  const damper = finish('Bilstein dampers', 0xf6c752, 0.602, 0.276)
  const exhaust = finish('Titanium exhaust', 0xb79a7e, 0.78, 0.254)
  const gold = finish('Thermal sleeves', 0xd4b185, 0.68, 0.32)
  const green = finish('Cooling circuit', 0x298e86, 0.15, 0.47)
  const clampMat = finish('Steel bands', 0xcbc9c3, 0.76, 0.271)
  const idPlate = decal('Maranello • F130B', (c) => {
    c.fillStyle = '#18181b'
    c.fillRect(0, 0, 512, 128)
    c.strokeStyle = '#c8bfa9'
    c.lineWidth = 5
    c.strokeRect(5, 5, 502, 118)
    c.fillStyle = '#ddd9c9'
    c.font = 'bold 67px Georgia,serif'
    c.fillText('Ferrari', 17, 69)
    c.font = 'bold 47px monospace'
    c.fillText('F130B', 316, 68)
    c.font = 'bold 33px sans-serif'
    c.fillText('MARANELLO     •     ITALIA', 18, 106, 468)
  })
  const badge = decal('Ferrari • cast script', (c) => {
    c.fillStyle = '#fffaf0'
    c.font = 'bold 124px "Times New Roman",serif'
    c.textAlign = 'center'
    c.fillText('Ferrari', 257, 112, 480)
    c.fillRect(75, 29, 363, 9)
  })
  const f50 = decal('F50 • intake identification', (c) => {
    c.save()
    c.translate(20, 12)
    c.transform(0.89, 0, -0.44, 1, 38, 0)
    c.fillStyle = '#d9dad9'
    c.fill(
      new Path2D(
        'M0 0H490L479 13H0ZM0 20H174V36H32V54H158V71H32V98H0Z M187 20H328V36H217V50H301Q330 50 330 76Q330 99 302 99H187V82H295Q301 75 295 68H187Z',
      ),
    )
    c.strokeStyle = '#d9dad9'
    c.lineWidth = 20
    c.beginPath()
    c.roundRect(358, 29, 105, 61, 19)
    c.stroke()
    c.restore()
  })
  const label = decal('Service plate', (c) => {
    c.fillStyle = '#e1e1d8'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#28282b'
    c.font = 'bold 36px Arial'
    c.fillText('FERRARI', 8, 39)
    c.font = 'bold 32px monospace'
    c.fillText('F 130 B', 342, 39)
    for (let i = 0; i < 110; i++) c.fillRect(8 + i * 4.5, 56, (i % 3) + 1.1, 58)
  })

  function shell() {
    block(seal, [1.212, 0.146, 0], [1.44, 0.023, 1.166])
    block(graphite, [0.506, 0.452, 0], [0.027, 0.621, 1.17])
    block(filter, [1.916, 0.367, 0], [0.027, 0.401, 1.17])
    for (const s of banks) {
      const at = (x: number, y: number, z: number): XYZ => [x, y, z * s]
      patch(body, 'Carbon firewall', fabric, 60, 6, (u, v) => {
        const x = mix(0.493, 1.93, u)
        const height = spline(
          [
            [0.493, 0.758],
            [0.78, 0.765],
            [1.15, 0.747],
            [1.44, 0.71],
            [1.65, 0.601],
            [1.93, 0.517],
          ],
          x,
        )
        return V(x, mix(0.15, height, v), s * 0.58)
      })
      line(
        dark,
        0.012,
        at(0.504, 0.753, 0.578),
        at(0.788, 0.763, 0.578),
        at(1.151, 0.744, 0.578),
        at(1.447, 0.703, 0.578),
        at(1.659, 0.6, 0.578),
        at(1.914, 0.515, 0.578),
      )
      rod(iron, 0.015, at(0.507, 0.346, 0.541), at(1.84, 0.356, 0.542))
      rod(graphite, 0.016, at(0.531, 0.733, 0.519), at(1.235, 0.428, 0.42))
      rod(graphite, 0.017, at(0.915, 0.527, 0.554), at(0.963, 0.709, 0.494))
      block(paint, at(0.567, 0.745, 0.552), [0.12, 0.043, 0.057], 0.012)
      block(graphite, at(0.884, 0.646, 0.505), [0.187, 0.111, 0.135], 0.018, 2)
      block(filter, at(0.884, 0.695, 0.505), [0.194, 0.017, 0.142], 0.006)
      print(s < 0 ? label : idPlate, at(0.912, 0.705, 0.505), 0.082, 0.024, s > 0 ? 0 : PI)
      for (const x of [0.839, 0.967]) bolt(x, 0.705, 0.565 * s, 0.0035)
      for (let i = 0; i < 4; i++) {
        const z = 0.466 + i * 0.026
        pin(dark, at(0.989, 0.631, z), 0.01, 0.044, 'X')
        line(
          i === 1 ? cord : rubber,
          0.0045,
          at(1.011, 0.631, z),
          at(1.046, 0.631, z),
          at(1.061, 0.596, z),
          at(1.054, 0.507, z),
        )
      }
      block(seal, at(0.627, 0.694, 0.481), [0.176, 0.154, 0.156], 0.029, 2)
      block(fabric, at(0.623, 0.72, 0.483), [0.164, 0.11, 0.179], 0.023, 2)
      rod(graphite, 0.013, at(1.443, 0.516, 0.311), at(1.87, 0.445, 0.539))
      block(iron, at(1.87, 0.445, 0.539), [0.067, 0.042, 0.051], 0.008)
      bolt(1.87, 0.466, 0.539 * s, 0.009)
      line(
        rubber,
        0.006,
        at(1.221, 0.605, 0.313),
        at(1.219, 0.549, 0.322),
        at(1.132, 0.52, 0.39),
        at(1.043, 0.51, 0.547),
      )
      line(
        bare,
        0.005,
        at(1.542, 0.51, 0.209),
        at(1.59, 0.528, 0.22),
        at(1.735, 0.524, 0.247),
        at(1.817, 0.508, 0.274),
        at(1.854, 0.447, 0.517),
      )
      pin(brass, at(1.721, 0.524, 0.246), 0.008, 0.021, 'X', 6)
      rod(iron, 0.015, at(1.571, 0.431, 0.24), at(1.906, 0.483, 0.549))
      pin(iron, at(1.888, 0.491, 0.54), 0.021, 0.032)
      bolt(1.888, 0.507, s * 0.54, 0.009)
    }
    rod(graphite, 0.021, [0.539, 0.685, -0.549], [0.539, 0.685, 0.549])
    rod(dark, 0.019, [1.883, 0.432, -0.537], [1.883, 0.432, 0.537])
  }

  function powerUnit() {
    block(iron, [0.869, 0.354, 0], [0.61, 0.349, 0.322], 0.059, 2)
    block(jets, [0.894, 0.279, 0], [0.636, 0.136, 0.385], 0.019)
    pin(iron, [1.165, 0.355, 0], 0.183, 0.208, 'X', 28, 0.153)
    pin(cast, [1.174, 0.355, 0], 0.187, 0.028, 'X', 28, 0.17)
    for (const s of banks) {
      const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
      const x = 0.865 + 0.009 * s
      block(iron, at(x, 0.453, 0.186), [0.582, 0.236, 0.218], 0.031).rotation.x = s * 0.546
      block(cast, at(x, 0.555, 0.235), [0.579, 0.163, 0.185], 0.025).rotation.x = s * 0.394
      block(seal, at(x, 0.621, 0.267), [0.593, 0.033, 0.187], 0.012).rotation.x = s * 0.353
      block(red, at(x, 0.639, 0.269), [0.584, 0.052, 0.176], 0.016, 2).rotation.x = s * 0.347
      for (const z of [0.216, 0.326]) {
        const y = 0.663 - (z - 0.27) * 0.34
        block(red, at(x, y, z), [0.57, 0.043, 0.049], 0.019)
        for (let i = -1; i <= 1; i++) block(red, at(x, y + 0.02, z + i * 0.008), [0.546, 0.004, 0.003])
      }
      const lettering = print(badge, at(x - 0.019, 0.672, 0.269), 0.199, 0.04, s > 0 ? 0 : PI)
      lettering.rotation.x = 0.348 * s
      for (let i = 0; i < 6; i++) {
        const X = x + 0.09 * (i - 2.5)
        pin(cast, at(X, 0.656, 0.156), 0.036, 0.083)
        pin(rubber, at(X, 0.687, 0.156), 0.038, 0.04)
        pin(chrome, at(X, 0.683, 0.156), 0.039, 0.005)
        pin(iron, at(X, 0.643, 0.349), 0.012, 0.021, 'Y', 6)
        bolt(X, 0.653, s * 0.35, 0.006)
        pin(brass, at(X, 0.678, 0.192), 0.009, 0.022, 'Y', 6)
        line(iron, 0.004, at(X, 0.679, 0.192), at(X + 0.021, 0.701, 0.197), at(X + 0.033, 0.718, 0.199))
        line(
          graphite,
          0.0058,
          at(X, 0.641, 0.356),
          at(X + 0.017, 0.635, 0.369),
          at(X + 0.039, 0.622, 0.373),
          at(X + 0.09, 0.622, 0.38),
          at(1.195, 0.599, 0.351 + i * 0.009),
          at(1.229, 0.542, 0.351 + i * 0.009),
        )
        for (const z of [0.223, 0.322]) {
          const h = 0.689 - (z - 0.222) * 0.34
          bolt(X - 0.022, h, s * z, 0.004, iron)
        }
      }
      pin(brass, at(x, 0.7, 0.207), 0.007, 0.531, 'X')
      for (const z of [0.203, 0.324]) {
        const y = 0.592 - (z - 0.208) * 0.36
        pin(red, at(x + 0.291, y, z), 0.063, 0.04, 'X', 21)
        pin(iron, at(x + 0.314, y, z), 0.038, 0.018, 'X', 18)
        pin(cast, at(x + 0.326, y, z), 0.021, 0.011, 'X', 15)
      }
    }
  }

  function headers(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, z * s]
    for (let i = 0; i < 6; i++) {
      const x = 0.64 + 0.09 * i + 0.009 * s,
        track = 0.448 - 0.026 * (i % 3),
        h = i < 3 ? 0.356 : 0.286
      pin(jets, at(x, 0.479, 0.337), 0.036, 0.024, 'Z')
      line(
        exhaust,
        0.023,
        at(x, 0.479, 0.338),
        at(x, 0.476, 0.39),
        at(x + 0.017, 0.433, track),
        at(x + 0.091, h, track + 0.014),
        at(x + 0.195, h - 0.024, track),
        at(1.246, h, track),
        at(1.346, h, 0.409),
      )
    }
    for (const y of [0.295, 0.356]) {
      pin(exhaust, at(1.334, y, 0.408), 0.052, 0.123, 'X', 18, 0.033)
      line(exhaust, 0.033, at(1.38, y, 0.408), at(1.453, y, 0.403), at(1.477, 0.331, 0.389))
    }
    line(
      exhaust,
      0.05,
      at(1.43, 0.334, 0.394),
      at(1.489, 0.334, 0.389),
      at(1.606, 0.332, 0.365),
      at(1.775, 0.332, 0.365),
      at(1.853, 0.324, 0.412),
      at(1.876, 0.317, 0.526),
    )
    pin(exhaust, at(1.69, 0.334, 0.362), 0.089, 0.325, 'X', 28)
    pin(gold, at(1.69, 0.334, 0.362), 0.093, 0.309, 'X', 28)
    for (const x of [1.545, 1.626, 1.743, 1.831])
      pin(clampMat, at(x, 0.334, 0.362), 0.095, 0.008, 'X', 28)
    rod(clampMat, 0.0034, at(1.546, 0.424, 0.355), at(1.834, 0.424, 0.355))
    block(iron, at(1.686, 0.245, 0.36), [0.292, 0.017, 0.137], 0.007)
    pin(jets, at(1.542, 0.414, 0.332), 0.012, 0.036, 'Y', 6)
    line(
      rubber,
      0.0045,
      at(1.542, 0.432, 0.332),
      at(1.532, 0.466, 0.33),
      at(1.483, 0.468, 0.297),
      at(1.469, 0.438, 0.22),
    )
  }

  function plenum() {
    const section = [
      [0.557, 0.144, 0.701, 0.778],
      [0.583, 0.185, 0.684, 0.793],
      [0.647, 0.202, 0.674, 0.802],
      [0.813, 0.172, 0.682, 0.814],
      [0.91, 0.183, 0.68, 0.808],
      [1.001, 0.219, 0.681, 0.805],
      [1.067, 0.202, 0.672, 0.801],
      [1.119, 0.179, 0.67, 0.793],
      [1.157, 0.161, 0.676, 0.788],
      [1.18, 0.122, 0.693, 0.766],
    ]
    const surface = (u: number, v: number) => {
      const x = mix(0.557, 1.18, u)
      const a = v * PI * 2,
        flat = Math.sin(a),
        curved = Math.cos(a)
      const width = spline(section, x, 1),
        base = spline(section, x, 2),
        top = spline(section, x, 3)
      return V(
        x,
        mix(base, top, 0.5 + 0.5 * Math.sign(curved) * Math.abs(curved) ** 0.52),
        width * Math.sign(flat) * Math.abs(flat) ** 0.48,
      )
    }
    patch(body, 'F130B air chamber', carbon, 74, 52, surface)
    for (const end of [0, 1]) {
      patch(body, 'Carbon end panel', fabric, 52, 3, (u, v) =>
        surface(end, u).lerp(surface(end, 1 - u), v),
      )
    }
    // Raised central band carrying the cast horse and the four recessed fixings.
    const spine = (u: number, v: number) => {
      const x = mix(0.553, 1.179, u),
        y = spline(section, x, 3)
      const r = PI * 2 * v
      const cy = Math.cos(r),
        sz = Math.sin(r)
      return V(
        x,
        y - 0.018 + 0.033 * Math.sign(cy) * Math.abs(cy) ** 0.327,
        0.111 * Math.sign(sz) * Math.abs(sz) ** 0.265,
      )
    }
    patch(body, 'Carbon intake centre', carbon, 54, 48, spine)
    for (const end of [0, 1])
      patch(body, 'Top ridge end', fabric, 48, 3, (u, v) => spine(end, u).lerp(spine(end, 1 - u), v))
    const h = (x: number) => spline(section, x, 3) + 0.015
    const top = (x: number, z: number) => V(x, h(x) - 0.004 * Math.abs(z / 0.11) ** 4, z)
    for (const dir of banks) {
      const points = [0.565, 0.617, 0.768, 0.925, 1.066, 1.112, 1.156, 1.173].map((x) =>
        top(x, 0.104 * dir),
      )
      trace(body, 'Intake moulding', graphite, 0.004, points, 6)
      const trim = [0.723, 0.811, 0.927, 1.055].map((x) => top(x, 0.081 * dir))
      trace(body, 'Intake cover seam', dark, 0.0019, trim, 6)
      for (const x of [0.741, 1.032]) {
        const z = 0.069 * dir,
          y = top(x, z).y
        pin(dark, [x, y + 0.001, z], 0.013, 0.004, 'Y', 14)
        pin(clampMat, [x, y + 0.003, z], 0.009, 0.006, 'Y', 12)
        pin(graphite, [x, y + 0.0065, z], 0.004, 0.003, 'Y', 6)
      }
    }
    for (const x of [0.721, 1.057]) rod(dark, 0.0018, [x, h(x), -0.081], [x, h(x), 0.081])
    const emblem = decal(
      'Silver cavallino',
      (c) => {
        c.scale(3.3, 3.3)
        drawHorse(c)
      },
      500,
      664,
    )
    patch(body, 'Prancing horse', emblem, 8, 16, (u, v) =>
      top(0.911 + 0.132 * (0.5 - v), 0.1 * (0.5 - u)).add(V(0, 0.002, 0)),
    )
    patch(body, 'F50 marking', f50, 8, 4, (u, v) =>
      top(0.782 + 0.036 * (0.5 - v), 0.117 * (0.5 - u)).add(V(0, 0.0014, 0)),
    )
  }

  function airFeeds(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const duct = (pts: XYZ[]) => {
      const mesh = trace(
        body,
        'Carbon snorkel',
        fabric,
        0.058,
        pts.map((p) => V(...p)),
        20,
        false,
        20,
      )
      // Separate UV repeat for the composite shells and the smaller intake tubes.
      const uv = mesh.geometry.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.4)
    }
    duct([
      at(0.645, 0.743, 0.128),
      at(0.655, 0.744, 0.236),
      at(0.672, 0.743, 0.302),
      at(0.745, 0.724, 0.39),
      at(0.792, 0.712, 0.45),
    ])
    duct([
      at(0.967, 0.738, 0.132),
      at(0.952, 0.738, 0.24),
      at(0.933, 0.738, 0.31),
      at(0.862, 0.724, 0.396),
      at(0.81, 0.712, 0.453),
    ])
    pin(fabric, at(0.801, 0.712, 0.443), 0.071, 0.098, 'Z', 27, 0.079)
    pin(rubber, at(0.801, 0.712, 0.511), 0.076, 0.134, 'Z', 30)
    for (let i = 0; i < 5; i++) pin(graphite, at(0.801, 0.712, 0.496 + 0.016 * i), 0.08, 0.008, 'Z', 27)
    for (const z of [0.467, 0.568]) {
      pin(clampMat, at(0.801, 0.712, z), 0.078, 0.013, 'Z', 27)
      block(iron, at(0.801, 0.789, z), [0.021, 0.009, 0.016], 0.002)
      bolt(0.801, 0.793, z * s, 0.003)
    }
    pin(jets, at(0.996, 0.737, 0.224), 0.017, 0.046, 'Z')
    for (const z of [0.212, 0.241]) pin(chrome, at(0.996, 0.737, z), 0.02, 0.009, 'Z')
    line(
      rubber,
      0.009,
      at(0.996, 0.737, 0.238),
      at(0.996, 0.74, 0.292),
      at(1.034, 0.744, 0.323),
      at(1.112, 0.732, 0.295),
      at(1.259, 0.708, 0.191),
      at(1.283, 0.699, 0.147),
    )
    pin(brass, at(1.283, 0.698, 0.147), 0.012, 0.035, 'X', 6)
    line(rubber, 0.009, at(1.283, 0.699, 0.147), at(1.392, 0.669, 0.151), at(1.43, 0.61, 0.199))
    line(
      cast,
      0.025,
      at(0.902, 0.535, 0.334),
      at(0.921, 0.592, 0.411),
      at(1.048, 0.625, 0.417),
      at(1.121, 0.658, 0.406),
      at(1.149, 0.67, 0.362),
      at(1.149, 0.67, 0.279),
    )
    pin(green, at(1.149, 0.67, 0.305), 0.03, 0.076, 'Z', 22)
    for (const z of [0.274, 0.303, 0.333]) {
      pin(clampMat, at(1.149, 0.67, z), 0.032, 0.009, 'Z', 22)
      bolt(1.149, 0.699, z * s, 0.004)
    }
    line(
      graphite,
      0.026,
      at(1.149, 0.67, 0.27),
      at(1.15, 0.67, 0.225),
      at(1.15, 0.654, 0.184),
      at(1.184, 0.644, 0.085),
    )
    line(
      bare,
      0.0062,
      at(0.532, 0.694, 0.304),
      at(0.53, 0.76, 0.293),
      at(0.528, 0.773, 0.221),
      at(0.544, 0.772, 0.135),
      at(0.61, 0.726, 0.103),
    )
    line(
      rubber,
      0.013,
      at(0.564, 0.658, 0.36),
      at(0.626, 0.63, 0.39),
      at(0.803, 0.604, 0.398),
      at(0.929, 0.615, 0.42),
    )
  }

  function transaxle() {
    pin(iron, [1.415, 0.349, 0], 0.155, 0.445, 'X', 26, 0.137)
    block(jets, [1.368, 0.428, 0], [0.395, 0.243, 0.304], 0.046, 2)
    block(iron, [1.425, 0.544, 0], [0.244, 0.153, 0.582], 0.062, 2)
    block(jets, [1.416, 0.61, 0], [0.171, 0.053, 0.607], 0.024, 2)
    for (let i = 0; i < 3; i++) block(iron, [1.372 + i * 0.033, 0.64, 0], [0.006, 0.009, 0.55], 0.0018)
    for (const s of banks) {
      for (const x of [1.363, 1.475]) {
        pin(iron, [x, 0.616, 0.274 * s], 0.035, 0.053, 'Y', 14)
        bolt(x, 0.641, 0.274 * s, 0.009)
        bolt(x, 0.633, 0.157 * s, 0.006)
      }
      for (const x of [1.257, 1.553, 1.613, 1.82]) {
        rod(iron, 0.015, [x, 0.387, 0.102 * s], [1.327, 0.291, 0.58 * s])
      }
      pin(cast, [1.29, 0.35, 0.361 * s], 0.035, 0.411, 'Z')
      pin(graphite, [1.29, 0.35, 0.22 * s], 0.062, 0.084, 'Z')
      for (let i = 0; i < 4; i++)
        pin(dark, [1.29, 0.35, (0.244 + i * 0.012) * s], 0.055 - i * 0.004, 0.007, 'Z')
      rod(iron, 0.015, [1.475, 0.61, 0.258 * s], [1.792, 0.508, 0.41 * s])
    }
    block(iron, [1.692, 0.359, 0], [0.383, 0.273, 0.263], 0.056, 2)
    pin(jets, [1.696, 0.4, 0], 0.118, 0.373, 'X', 20, 0.109)
    for (let i = 0; i < 7; i++) {
      const x = 1.549 + i * 0.052
      pin(jets, [x, 0.394, 0], 0.13, 0.009, 'X', 22)
      for (const s of banks) {
        block(jets, [x, 0.359, 0.119 * s], [0.011, 0.186, 0.044], 0.004)
        bolt(x, 0.446, 0.121 * s, 0.007)
      }
    }
    for (let i = -2; i <= 2; i++) {
      const theta = i * 0.485
      rod(
        iron,
        0.006,
        [1.515, 0.396 + 0.126 * Math.cos(theta), 0.124 * Math.sin(theta)],
        [1.875, 0.396 + 0.126 * Math.cos(theta), 0.124 * Math.sin(theta)],
      )
    }
    pin(iron, [1.886, 0.389, 0], 0.11, 0.034, 'X', 18, 0.088)
    pin(jets, [1.891, 0.389, 0], 0.076, 0.041, 'X', 18, 0.071)
    pin(brass, [1.911, 0.386, 0], 0.039, 0.021, 'X', 8)
    for (const s of banks) {
      rod(iron, 0.015, [1.753, 0.445, 0.083 * s], [1.709, 0.375, 0.305 * s])
      rod(jets, 0.013, [1.711, 0.431, 0.12 * s], [1.709, 0.375, 0.305 * s])
      pin(clampMat, [1.744, 0.526, 0.101 * s], 0.019, 0.037, 'Z')
      pin(cord, [1.744, 0.526, 0.123 * s], 0.018, 0.009, 'Z')
      bolt(1.744, 0.548, 0.091 * s, 0.009)
    }
    block(cast, [1.744, 0.533, 0], [0.048, 0.017, 0.197], 0.007)
    block(graphite, [1.744, 0.543, 0], [0.023, 0.005, 0.089], 0.002)
    pin(brass, [1.626, 0.528, 0.072], 0.016, 0.039, 'Y', 6)
    bolt(1.626, 0.548, 0.072, 0.007)
  }
  function linkage(s: Bank) {
    const at = (x: number, y: number, z: number): XYZ => [x, y, s * z]
    const x = 1.281,
      y = 0.659
    pin(iron, at(x, y, 0.236), 0.036, 0.211, 'Z', 22)
    pin(damper, at(x, y, 0.183), 0.032, 0.168, 'Z', 22)
    pin(chrome, at(x, y, 0.287), 0.025, 0.12, 'Z')
    for (const z of [0.125, 0.135, 0.312, 0.321]) {
      pin(graphite, at(x, y, z), 0.059, 0.01, 'Z', 22)
      pin(clampMat, at(x, y, z + 0.006), 0.056, 0.004, 'Z', 22)
    }
    const coils = []
    for (let i = 0; i <= 104; i++) {
      const t = i / 104,
        a = PI * 15 * t
      coils.push(V(x + 0.048 * Math.sin(a), y + 0.048 * Math.cos(a), s * (0.137 + 0.172 * t)))
    }
    trace(body, 'Helical spring', spring, 0.008, coils, 8, false, 104)
    pin(iron, at(x, y, 0.361), 0.053, 0.046, 'Z', 20)
    pin(chrome, at(x, y, 0.336), 0.052, 0.013, 'Z', 20)
    pin(cord, at(x, y, 0.409), 0.029, 0.079, 'Z', 20, 0.031)
    for (const z of [0.387, 0.427, 0.443]) pin(clampMat, at(x, y, z), 0.032, 0.007, 'Z', 18)
    pin(graphite, at(x, y, 0.452), 0.023, 0.029, 'Z', 14)
    rod(dark, 0.015, at(x, y, 0.458), at(1.291, 0.295, 0.577))
    rod(iron, 0.014, at(1.209, 0.501, 0.457), at(1.291, 0.295, 0.577))
    rod(cast, 0.016, at(1.225, 0.415, 0.187), at(1.288, 0.478, 0.564))
    rod(graphite, 0.015, at(1.611, 0.392, 0.157), at(1.288, 0.478, 0.564))
    rod(graphite, 0.016, at(1.277, 0.478, 0.551), at(1.285, 0.657, 0.424))
    rod(jets, 0.015, at(1.262, 0.645, 0.351), at(1.413, 0.624, 0.273))
    rod(iron, 0.018, at(1.252, 0.644, 0.345), at(1.192, 0.455, 0.229))
    pin(cast, at(x, 0.673, 0.36), 0.033, 0.048, 'Y', 16)
    bolt(x, 0.698, 0.36 * s, 0.013)
    const l = at(1.283, 0.674, 0.249),
      r = at(1.484, 0.66, 0.247)
    const link = block(alloy, at(1.387, 0.667, 0.248), [0.219, 0.013, 0.029], 0.005)
    link.rotation.z = -0.069
    block(iron, at(1.386, 0.674, 0.248), [0.112, 0.005, 0.016], 0.002).rotation.z = -0.069
    for (const p of [l, r]) {
      pin(iron, p, 0.021, 0.036)
      bolt(p[0], p[1] + 0.018, p[2], 0.008)
    }
    rod(graphite, 0.007, at(1.436, 0.649, 0.012), at(1.436, 0.649, 0.323))
    block(iron, at(1.436, 0.647, 0.197), [0.039, 0.027, 0.026], 0.008)
    bolt(1.436, 0.659, 0.197 * s, 0.006)
    line(
      graphite,
      0.007,
      at(1.364, 0.576, 0.294),
      at(1.354, 0.622, 0.357),
      at(1.34, 0.656, 0.369),
      at(1.273, 0.701, 0.37),
      at(1.183, 0.721, 0.437),
      at(1.021, 0.711, 0.523),
      at(0.968, 0.69, 0.536),
    )
    line(
      bare,
      0.006,
      at(1.258, 0.658, 0.36),
      at(1.214, 0.665, 0.36),
      at(1.178, 0.661, 0.452),
      at(0.987, 0.691, 0.467),
      at(0.954, 0.694, 0.524),
    )
    pin(brass, at(1.251, 0.659, 0.363), 0.01, 0.028, 'X', 6)
  }

  function lubrication() {
    block(filter, [1.204, 0.708, 0], [0.191, 0.128, 0.197], 0.027, 2)
    block(graphite, [1.191, 0.755, 0], [0.165, 0.052, 0.18], 0.022, 2)
    for (let j = -3; j <= 3; j++) block(dark, [1.205, 0.782, 0.017 * j], [0.111, 0.003, 0.005], 0.001)
    pin(graphite, [1.389, 0.592, 0], 0.104, 0.122, 'Y', 30)
    pin(dark, [1.389, 0.651, 0], 0.098, 0.012, 'Y', 30)
    pin(filter, [1.389, 0.695, 0], 0.083, 0.173, 'Y', 32)
    pin(graphite, [1.389, 0.754, 0], 0.089, 0.031, 'Y', 32)
    pin(iron, [1.389, 0.771, 0], 0.077, 0.011, 'Y', 32)
    pin(dark, [1.389, 0.776, 0], 0.064, 0.007, 'Y', 32)
    pin(clampMat, [1.389, 0.782, 0], 0.047, 0.013, 'Y', 30)
    pin(alloy, [1.389, 0.788, 0], 0.043, 0.007, 'Y', 30)
    for (let i = 0; i < 17; i++) {
      const angle = (i * 2 * PI) / 17
      pin(
        clampMat,
        [1.389 + 0.045 * Math.cos(angle), 0.782, 0.045 * Math.sin(angle)],
        0.0037,
        0.013,
        'Y',
        7,
      )
    }
    const oil = decal('Oil cap', (c) => {
      c.fillStyle = '#33343a'
      c.beginPath()
      c.moveTo(103, 49)
      c.lineTo(168, 49)
      c.lineTo(179, 22)
      c.lineTo(265, 22)
      c.lineTo(284, 49)
      c.lineTo(404, 26)
      c.lineTo(372, 49)
      c.lineTo(308, 87)
      c.lineTo(134, 87)
      c.fill()
      c.fillRect(193, 6, 56, 12)
      c.fillRect(211, 12, 20, 22)
      c.font = 'bold 24px Arial'
      c.fillText('OLIO MOTORE', 150, 116)
    })
    print(oil, [1.389, 0.793, 0], 0.068, 0.043, PI / 2)
    pin(marked, [1.16, 0.684, -0.272], 0.016, 0.015)
    for (const s of banks) {
      const z = s * 0.122
      pin(graphite, [1.205, 0.712, z], 0.02, 0.044, 'Z', 16)
      pin(jets, [1.205, 0.712, z], 0.022, 0.015, 'Z', 6)
      line(
        rubber,
        0.007,
        [1.205, 0.712, z],
        [1.222, 0.74, 0.163 * s],
        [1.204, 0.756, 0.191 * s],
        [1.172, 0.743, 0.195 * s],
        [1.161, 0.686, 0.179 * s],
      )
      pin(clampMat, [1.176, 0.745, 0.195 * s], 0.009, 0.017, 'X', 6)
    }
    line(
      rubber,
      0.009,
      [1.208, 0.697, -0.102],
      [1.206, 0.717, -0.145],
      [1.345, 0.751, -0.109],
      [1.388, 0.751, -0.079],
    )
    line(
      graphite,
      0.01,
      [1.292, 0.729, 0.105],
      [1.333, 0.733, 0.14],
      [1.415, 0.729, 0.12],
      [1.437, 0.716, 0.06],
    )
    line(
      bare,
      0.008,
      [1.316, 0.727, 0.114],
      [1.383, 0.726, 0.118],
      [1.503, 0.687, 0.124],
      [1.562, 0.593, 0.109],
      [1.626, 0.541, 0.072],
    )
    pin(iron, [1.304, 0.725, 0.114], 0.013, 0.037, 'X', 6)
    pin(brass, [1.437, 0.729, 0.124], 0.011, 0.026, 'X', 6)
    for (const s of banks) {
      pin(iron, [1.282, 0.675, 0.092 * s], 0.026, 0.03, 'Z')
      pin(graphite, [1.282, 0.674, 0.067 * s], 0.031, 0.021, 'Z')
      bolt(1.282, 0.701, s * 0.091, 0.006)
      line(
        rubber,
        0.008,
        [1.306, 0.673, 0.085 * s],
        [1.317, 0.691, 0.129 * s],
        [1.334, 0.591, 0.153 * s],
        [1.274, 0.554, 0.178 * s],
      )
    }
  }
  shell()
  powerUnit()
  plenum()
  transaxle()
  for (const s of banks) {
    headers(s)
    airFeeds(s)
    linkage(s)
  }
  lubrication()
}
function drawHorse(c: CanvasRenderingContext2D) {
  const silhouette = new Path2D(`
    M36 19 L33 7 43 14 47 5 49 15 Q64 17 71 13
    L64 20 80 22 70 25 Q72 30 82 34 L75 35 85 46 78 44
    Q79 58 88 69 Q95 79 100 97 Q116 104 120 122
    C137 115 111 84 125 60 Q124 75 130 79 Q133 68 138 61
    Q133 75 141 92 L144 85 Q152 113 122 130
    C130 148 108 151 112 160 L124 167 Q132 170 127 178
    L121 184 117 194 108 192 111 185 117 182 120 174
    L99 166 Q98 161 101 156 L91 149 82 155 89 169 78 172
    Q64 169 54 174 L48 183 38 182 43 173 49 173 59 165
    L78 163 66 151 76 138 Q74 127 79 118
    Q71 106 60 100 L51 94 39 114 Q36 117 31 113 L19 94
    L12 99 5 96 11 85 24 86 36 102 43 86 Q40 82 41 78
    L26 81 15 66 8 70 2 67 6 58 18 57 31 70
    L47 64 Q53 52 49 42 L36 47 29 46 19 54 11 53 7 45
    L16 39 22 30 31 24 27 24 31 20 25 19 Z`)
  c.fillStyle = '#eeeeeb'
  c.fill(silhouette)
  c.fillStyle = '#62646c'
  c.fill(
    new Path2D(`
    M26 32 L37 27 34 31Z M10 47 L16 45 13 49Z
    M41 39 Q61 24 61 57 Q57 34 41 39Z
    M54 74 Q74 57 65 90 Q68 65 54 74Z
    M76 105 Q89 113 87 124 L81 115 Z M87 125 Q101 107 113 130 Q103 116 87 125 Z
    M105 141 L98 157 101 143 Z`),
  )
}
