import * as T from 'three'
import { createBody } from './body'
import { createNose } from './front'
import { createWheels } from './wheels'
import { createTail } from './tail'
import { createCabin } from './cabin'
import { createCanopy } from './canopy'
import { createFinish } from '../../../shared/finish'
import { finalize, reduceBatches } from '../../../shared/finalize'

export function buildZonda() {
  const car = new T.Group(),
    body = new T.Group()
  car.name = 'Zonda F'
  body.name = 'Body'
  car.add(body)
  const finish = createFinish()
  const { paint, carbon, dark, chrome } = finish
  createBody(body, finish)
  createCabin(body, carbon, chrome, dark)
  createCanopy(body, finish)
  const frontLights = createNose(body, finish)
  const tailLights = createTail(body, paint, carbon, chrome, dark)
  reduceBatches(body)
  const wheels = createWheels(car)
  finalize(car)
  function lights(on: boolean, brake = false) {
    frontLights(on)
    tailLights(brake, on)
  }
  lights(true)
  return { car, body, wheels, finish, lights }
}
