import * as T from 'three'
import type { buildEnzo } from './car'
import { smooth } from './geometry'

type Enzo = ReturnType<typeof buildEnzo>
type Property = 'quaternion' | 'position' | 'scale'

// Bake the same hinge motion as the HTML into local TRS channels.
// Bind by UUID so that the two pistons may have identical readable names.
export function getDisplayAnimation(model: Enzo, clone: T.Group, doors: number, lid: number) {
  const times: number[] = []
  const channels: { source: T.Object3D; target: T.Object3D; property: Property; values: number[] }[] = []
  for (const name of ['Door_L', 'Door_R', 'Engine_lid', 'Lid_stay_L', 'Lid_stay_R']) {
    const source = model.car.getObjectByName(name)!
    const target = clone.getObjectByName(name)!
    const add = (property: Property, childName?: string) => {
      const a = childName ? source.getObjectByName(childName)! : source
      const b = childName ? target.getObjectByName(childName)! : target
      channels.push({ source: a, target: b, property, values: [] })
    }
    add('quaternion')
    if (name.startsWith('Door')) add('position')
    if (name.startsWith('Lid')) {
      add('position', 'Piston')
      add('scale', 'Piston')
      add('position', 'Ball joint')
    }
  }
  try {
    for (let i = 0; i <= 240; i++) {
      const t = i / 30
      times.push(t)
      model.openDoors(smooth(0.3, 1.85, t) - smooth(5.83, 7.52, t))
      model.openHood(smooth(1.23, 2.72, t) - smooth(4.94, 6.21, t))
      for (const { source, property, values } of channels) values.push(...source[property].toArray())
    }
  } finally {
    model.openDoors(doors)
    model.openHood(lid)
  }
  const tracks = channels.map(({ target, property, values }) => {
    const Track = property === 'quaternion' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack
    return new Track(target.uuid + '.' + property, times, values)
  })
  return new T.AnimationClip('Enzo • Butterfly doors and V12', 8, tracks).optimize()
}
