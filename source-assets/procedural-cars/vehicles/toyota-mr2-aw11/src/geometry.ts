import * as T from 'three'
import { mat } from '../../../shared/geometry'

// Funções de superfície comuns da garagem.
export * from '../../../shared/geometry'

// Acabamento próprio deste carro (fora do padrão Zonda de shared/finish.ts, mantido como veio).
export function createFinish() {
  const paint = new T.MeshPhysicalMaterial({
    color: 0xfaf9f3,
    metalness: 0.176,
    roughness: 0.237,
    clearcoat: 0.59,
    clearcoatRoughness: 0.16,
    side: T.DoubleSide,
  })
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
  const lower = mat(0x9fa4ae, 0.55, 0.298),
    strip = mat(0x777b83, 0.36, 0.38)
  for (const [name, m] of Object.entries({ paint, dark, seal, chrome, glass, lower, strip }))
    m.name = name
  return { paint, dark, seal, chrome, glass, lower, strip }
}
export type Finish = ReturnType<typeof createFinish>
