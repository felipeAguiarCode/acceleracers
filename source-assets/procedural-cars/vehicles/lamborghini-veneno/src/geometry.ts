import * as T from 'three'
import { mat, tex } from '../../../shared/geometry'

// Funções de superfície comuns da garagem.
export * from '../../../shared/geometry'

// Acabamento próprio deste carro (fora do padrão Zonda de shared/finish.ts, mantido como veio).
export function createFinish() {
  const paint = new T.MeshPhysicalMaterial({
    color: 0x90979f,
    metalness: 0.57,
    roughness: 0.278,
    clearcoat: 0.598,
    clearcoatRoughness: 0.16,
    side: T.DoubleSide,
  })
  const red = mat(0xf20f24, 0.298, 0.248)
  red.emissive.setHex(0x390004)
  const carbon = mat(0xffffff, 0.349, 0.352)
  carbon.map = tex(512, 512, (c) => {
    c.fillStyle = '#0b1015'
    c.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const bright = (x + y) % 4 < 2
        for (let t = 0; t < 8; t++) {
          const v = (bright ? 28 : 13) + [1, 7, 3, 11, 4, 10, 5, 0][t]
          c.fillStyle = 'rgb(' + v + ',' + (v + 3) + ',' + (v + 8) + ')'
          if (bright) c.fillRect(x * 8, y * 8 + t, 8, 1)
          else c.fillRect(x * 8 + t, y * 8, 1, 8)
        }
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.map.repeat.set(2, 2)
  const dark = mat(0x0b0e13, 0.23, 0.45)
  const seal = mat(0x030408, 0.02, 0.71)
  const chrome = mat(0xc1c4c9, 0.94, 0.18)
  const glass = new T.MeshPhysicalMaterial({
    color: 0x050b14,
    metalness: 0.29,
    roughness: 0.15,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: 0.814,
    side: T.FrontSide,
    depthWrite: false,
  })
  for (const [name, m] of Object.entries({ paint, dark, seal, chrome, glass, red, carbon }))
    m.name = name
  return { paint, dark, seal, chrome, glass, red, carbon }
}
export type Finish = ReturnType<typeof createFinish>
