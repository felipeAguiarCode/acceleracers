import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commitHeartFork, createHeartRoad, HEART_APRON_WIDEN, HEART_MEDIAN_START, heartRoadIsClear, heartStages, type HeartRoadId } from '../src/heartRoads';
import { createFlatSample } from '../src/track';
import { circuitForMode, circuitsForMode, selectCircuit } from '../src/circuits';
import { createGame } from '../src/game';
import { createSimulation } from '../src/simulation';
import { createTraffic } from '../src/traffic';
import { COURSES } from '../src/courses';
import { overTaxiWater, planTaxiWildlife, taxiWildlifeLead } from '../src/world/taxiWildlife';

const roads: HeartRoadId[] = ['lunar-coast', 'night-observatory', 'cassino-laguna'];

test('Taxi Rush chooses all three animals at valid water crossings on every circuit', () => {
  const areas: string[] = [];
  for (const id of roads) {
    const road = createHeartRoad(id);
    const plans = [0, .5, .99].map(value => planTaxiWildlife(road, () => value));
    for (const { crossings } of plans) {
      assert.deepEqual([...new Set(crossings.map(crossing => crossing.kind))].sort(), ['leviathan', 'orca', 'shark']);
      for (let i = 0; i < crossings.length; i += 2) {
        assert.equal(crossings[i].zone, crossings[i + 1].zone);
        assert.notEqual(crossings[i].kind, crossings[i + 1].kind);
        assert.ok(crossings[i + 1].at - crossings[i].at > 450);
      }
    }
    for (const [index, first] of plans[0].crossings.entries()) {
      areas.push(first.zone.area.name);
      const middle = plans[1].crossings[index], last = plans[2].crossings[index];
      assert.ok(index % 2 === 0 ? first.at < middle.at && middle.at < last.at : first.at > middle.at && middle.at > last.at);
      for (const { at, zone } of [first, middle, last]) {
        const sample = zone.track.sampleInto(at, createFlatSample());
        assert.equal(overTaxiWater(road, sample.x, sample.z), false);
        for (const side of [-1, 1]) {
          const x = sample.x - side * 34 * Math.cos(sample.heading);
          const z = sample.z + side * 34 * Math.sin(sample.heading);
          assert.ok(overTaxiWater(road, x, z), zone.area.name);
        }
      }
    }
  }
  assert.equal(areas.length, 56);
  assert.ok(areas.includes('Cedar Lake') && areas.includes('Glasswater Point'));
});

test('Cassino Laguna puts its wildlife crossings on elevated spans and triggers them closer to the taxi', () => {
  const road = createHeartRoad('cassino-laguna');
  const { crossings } = planTaxiWildlife(road, () => 0.5);
  assert.equal(crossings.length, 30);
  for (const { zone, at } of crossings) {
    assert.equal(zone.level, 0);
    assert.ok(zone.track.elevation(at) >= 10);
  }
  for (const kind of ['orca', 'shark', 'leviathan'] as const) {
    assert.ok(taxiWildlifeLead(kind, 90) < 130);
    assert.ok(taxiWildlifeLead(kind, 260) > taxiWildlifeLead(kind, 90));
  }
});

test('only the dedicated circuits are selectable in Taxi Rush', () => {
  assert.deepEqual(circuitsForMode(true).map(circuit => circuit.id), roads);
  assert.ok(circuitsForMode(false).every(circuit => !circuit.heartRoad));
  assert.equal(circuitForMode('coast', true).id, 'lunar-coast');
  assert.equal(circuitForMode('night-observatory', false).id, 'coast');
});

test('each fork from a finished block opens two areas with continuous approaches and distinct roads', () => {
  for (const id of roads) {
    const road = createHeartRoad(id);
    assert.deepEqual(road.areas.map(row => row.length), [1, 2, 3, 4, 5]);
    assert.equal(road.connections.length, 20);
    const a = createFlatSample(), b = createFlatSample();
    for (const fork of road.forks) {
      assert.ok(fork.chooseAt > heartStages(id)[fork.stage - 1].end);
      for (const from of road.areas[fork.stage - 1]) {
        const [easy, hard] = road.connections.filter(link => link.fork === fork && link.from === from);
        easy.track.sampleInto(fork.chooseAt, a);
        hard.track.sampleInto(fork.chooseAt, b);
        assert.ok(Math.abs(a.x - b.x - 2 * HEART_APRON_WIDEN) < 0.001);
        assert.ok(Math.abs(a.y - b.y) < 0.001 && Math.abs(a.z - b.z) < 0.001);
        assert.ok(Math.abs(a.heading - b.heading) < 0.0001);
        const distance = fork.end;
        easy.track.sampleInto(distance, a);
        hard.track.sampleInto(distance, b);
        assert.ok(a.x - b.x > 170);
        const areaRoad = road.surfacesAt(distance)[hard.to.column].track;
        const join = areaRoad.sampleInto(distance, createFlatSample());
        assert.ok(Math.abs(join.x - b.x) < 0.001 && Math.abs(join.heading - b.heading) < 0.0001);
        const side = 4;
        const projected = areaRoad.project(b.x - Math.cos(b.heading) * side, b.z + Math.sin(b.heading) * side, distance - 3);
        assert.ok(Math.abs(projected.distance - distance) < 0.01);
        assert.ok(Math.abs(projected.lateral - side) < 0.001);
      }
    }
  }
});

test('Heart Attack commits a fork once and restores the default layout on restart', () => {
  const road = createHeartRoad('lunar-coast');
  const [fork, next] = road.forks;
  const distance = fork.start + 900;
  const before = road.track.sampleInto(distance, createFlatSample()).x;
  assert.equal(road.advance(fork.chooseAt - 1, 4), undefined);
  assert.equal(road.advance(fork.chooseAt, 4)?.branch, 'hard');
  assert.equal(road.advance(fork.chooseAt + 1, -4), undefined);
  assert.ok(road.track.sampleInto(distance, createFlatSample()).x < before - 90);
  assert.equal(road.advance(next.chooseAt, -4)?.branch, 'easy');
  assert.equal(road.area(2)?.column, 1);
  assert.equal(road.track.revision, 2);
  road.reset();
  assert.equal(road.track.revision, 3);
  assert.equal(road.track.sampleInto(distance, createFlatSample()).x, before);
});

test('scenery stays outside both physical routes, including shoulders and joining seams', () => {
  for (const id of roads) {
    const road = createHeartRoad(id);
    const sample = createFlatSample();
    const firstFork = road.forks[0];
    const shoulder = 9;
    assert.ok(heartRoadIsClear(road, 800, firstFork.end, 20, shoulder));
    road.track.sampleInto(-100, sample);
    assert.equal(heartRoadIsClear(road, sample.x, sample.z, 2, shoulder), false);
    for (const fork of road.forks) {
      for (const distance of [fork.chooseAt - 1, fork.chooseAt + 1, fork.end - 1, fork.end, fork.end + 1]) {
        for (const surface of road.surfacesAt(distance)) {
          surface.track.sampleInto(distance, sample);
          assert.equal(heartRoadIsClear(road, sample.x, sample.z, 0.5, shoulder), false);
        }
      }
    }
    const last = road.forks.at(-1)!;
    const outerRoad = road.surfacesAt(last.end + 200).at(-1)!.track;
    outerRoad.sampleInto(last.end + 200, sample);
    const x = sample.x - 15 * Math.cos(sample.heading);
    const z = sample.z + 15 * Math.sin(sample.heading);
    assert.ok(heartRoadIsClear(road, x, z, 4, shoulder));
    assert.equal(heartRoadIsClear(road, x, z, 7, shoulder), false);
  }
});

test('the car can take either physical opening and the outer guardrail contains it', async () => {
  try {
    for (const id of roads) {
      const circuit = selectCircuit(id);
      const road = circuit.heartRoad!;
      const fork = road.forks[0];
      const simulation = await createSimulation('rapier');
      const traffic = createTraffic(7, COURSES[0].traffic);
      for (const side of [-1, 1]) {
        road.reset();
        const state = createGame('f40', 'auto', 7, 1, undefined, true, { rules: 'heart' });
        state.distance = fork.chooseAt - 120;
        state.speed = 96;
        simulation.reset(state, traffic);
        let usedApron = false;
        for (let i = 0; i < 1600 && state.distance < fork.chooseAt + HEART_MEDIAN_START + 14; i++) {
          const steer = road.choice(fork) ? 0 : Math.max(-0.65, Math.min(0.65, (side * 10.8 - state.lateral) * 0.12 - state.yawOffset * 2.4));
          simulation.step(state, traffic, { throttle: 0.21, brake: 0, steer, handbrake: false }, 1 / 120);
          usedApron ||= state.distance < fork.chooseAt && Math.abs(state.lateral) > circuit.profile.roadHalfWidth;
          commitHeartFork(road, state);
        }
        assert.ok(usedApron, `${id}: steered from the centre onto the widened asphalt`);
        assert.ok(state.distance > fork.chooseAt + HEART_MEDIAN_START, `${id}: opened branch ${side}`);
        assert.equal(road.choice(fork), side > 0 ? 'hard' : 'easy');
        assert.equal(state.collisions, 0);
        assert.ok(Math.abs(state.lateral) < 7, `${id}: body stayed in the branch`);
        let touched = false;
        for (let i = 0; i < 310; i++) {
          simulation.step(state, traffic, { throttle: 0.3, brake: 0, steer: side, handbrake: false }, 1 / 120);
          touched ||= state.scraping || state.collisions > 0;
          assert.ok(Math.abs(state.lateral) <= circuit.profile.railOffset + 0.12, `${id}: did not pass through the guardrail`);
        }
        assert.ok(touched, `${id}: the outer guardrail made contact`);
      }
    }
  } finally { selectCircuit('coast'); }
});

test('the sixteen route combinations produce five separate destinations', () => {
  const road = createHeartRoad('night-observatory');
  const results = new Map<number, Set<number>>();
  for (let mask = 0; mask < 16; mask++) {
    road.reset();
    let column = 0;
    road.forks.forEach((fork, index) => {
      const hard = !!(mask & (1 << index));
      if (hard) column++;
      const choice = road.advance(fork.chooseAt, hard ? 4 : -4)!;
      assert.equal(choice.area.column, column);
      assert.equal(road.area(fork.stage), choice.area);
    });
    const destination = road.area(4)!;
    const x = road.track.sampleInto(13465, createFlatSample()).x;
    const variants = results.get(destination.column) ?? new Set();
    variants.add(x);
    results.set(destination.column, variants);
  }
  assert.equal(results.size, 5);
  assert.ok([...results.values()].every(positions => positions.size === 1));
  assert.equal(new Set([...results.values()].flatMap(positions => [...positions])).size, 5);
});

test('every Taxi Rush stage gets one weather event, with each event occurring once per run', () => {
  for (const id of roads) {
    const road = createHeartRoad(id);
    const stages = heartStages(id);
    road.reset(() => 0);
    const events = stages.map(stage => road.weather(stage.start).event);
    assert.deepEqual([...events].sort(), ['birds', 'eclipse-in', 'eclipse-out', 'fog', 'meteors']);
    road.reset(() => 0.99);
    assert.notDeepEqual(stages.map(stage => road.weather(stage.start).event), events);
    for (const stage of stages) {
      const atStart = road.weather(stage.start);
      const visible = road.weather(stage.start + 620);
      const end = road.weather(stage.end - 20);
      if (atStart.event === 'eclipse-out') assert.ok(atStart.intensity > visible.intensity);
      else assert.ok(atStart.intensity < visible.intensity);
      if (atStart.event !== 'eclipse-in' || road.weather(stage.end).event !== 'eclipse-out') assert.ok(end.intensity < 0.03);
      if (atStart.event === 'eclipse-out' && stage.start > 0) {
        assert.ok(Math.abs(atStart.eclipse - road.weather(stage.start - 1).eclipse) < 0.01);
      }
    }
  }
});
