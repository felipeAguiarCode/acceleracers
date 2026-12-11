import { content } from './content/catalog';

type Lamp = readonly [x: number, y: number, z: number];

export interface TrafficModel {
  id: string;
  name: string;
  modelPath: string;
  length: number;
  width: number;
  height: number;
  headlights: Lamp;
  taillights: Lamp;
}

export const TRAFFIC_CARS: readonly TrafficModel[] = [
  {
    id: 'traffic-compact', name: 'Compacto', modelPath: 'assets/models/traffic-compact-lod.glb',
    length: 3.78, width: 1.70, height: 1.55, headlights: [0.51, 0.68, 1.77], taillights: [0.55, 0.88, -1.80],
  },
  {
    id: 'traffic-sedan', name: 'Sedã', modelPath: 'assets/models/traffic-sedan-lod.glb',
    length: 4.62, width: 1.82, height: 1.49, headlights: [0.55, 0.73, 2.10], taillights: [0.55, 0.74, -2.20],
  },
  {
    id: 'traffic-van', name: 'Furgão', modelPath: 'assets/models/traffic-van-lod.glb',
    length: 4.86, width: 2.00, height: 2.16, headlights: [0.68, 0.98, 2.40], taillights: [0.76, 1.09, -2.39],
  },
  {
    id: 'traffic-box-truck', name: 'Caminhão-baú', modelPath: 'assets/models/traffic-box-truck-lod.glb',
    length: 6.35, width: 2.43, height: 2.88, headlights: [0.79, 0.81, 3.07], taillights: [0.72, 0.64, -2.88],
  },
  {
    id: 'traffic-ambulance', name: 'Ambulância', modelPath: 'assets/models/traffic-ambulance-lod.glb',
    length: 5.96, width: 2.34, height: 2.58, headlights: [0.82, 0.84, 2.78], taillights: [0.77, 0.45, -2.94],
  },
  {
    id: 'traffic-logging-truck', name: 'Caminhão madeireiro', modelPath: 'assets/models/traffic-logging-truck-lod.glb',
    length: 7.65, width: 2.47, height: 2.97, headlights: [0.81, 0.83, 3.70], taillights: [0.72, 0.66, -3.55],
  },
];

// Common vehicles make up most of the traffic. A busy course shows the full mix.
const DISTRIBUTION = [0, 1, 2, 0, 3, 1, 4, 2, 0, 5, 1, 2];

const authoredMix = content.traffic.fleet?.map(id => TRAFFIC_CARS.find(model => model.id === id)!);

export function trafficModelAt(index: number): TrafficModel {
  if (authoredMix?.length) return authoredMix[index % authoredMix.length];
  return TRAFFIC_CARS[DISTRIBUTION[index % DISTRIBUTION.length]];
}
