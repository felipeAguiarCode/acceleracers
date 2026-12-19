import * as T from 'three'
import { mat } from '../../../shared/geometry'

// Funções de superfície comuns da garagem.
export * from '../../../shared/geometry'

// Acabamento próprio deste carro (fora do padrão Zonda de shared/finish.ts, mantido como veio).
export function createFinish() {
  const paint = new T.MeshPhysicalMaterial({
    color: 0xfffdf7,
    metalness: 0.264,
    roughness: 0.237,
    clearcoat: 0.493,
    clearcoatRoughness: 0.16,
    side: T.DoubleSide,
  })
  const lower = paint.clone()
  lower.color.setHex(0x1a1b1e)
  lower.roughness = 0.39
  lower.clearcoat = 0.18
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
  for (const [name, m] of Object.entries({ paint, lower, dark, seal, chrome, glass })) m.name = name
  return { paint, lower, dark, seal, chrome, glass }
}
export type Finish = ReturnType<typeof createFinish>
