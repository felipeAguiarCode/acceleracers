import { startViewer } from '../../../shared/viewer'
import { buildZonda } from './car'
import meta from '../car.json'

startViewer({
  id: meta.id,
  build() {
    const model = buildZonda()
    return { car: model.car, paint: model.finish.paint, lights: model.lights }
  },
})
