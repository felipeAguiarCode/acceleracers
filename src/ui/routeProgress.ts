import type { Stage } from '../stages';

/** Checkpoints within the scored route, scaled to its start and finish. */
export function routeCheckpoints(stages: readonly Pick<Stage, 'start'>[], start: number, finish: number): string {
  return stages.filter(stage => stage.start > start && stage.start < finish).map(stage => {
    const position = (100 * (stage.start - start) / (finish - start)).toFixed(3);
    return `<i style="left:${position}%"></i>`;
  }).join('');
}
