import test from 'node:test';
import assert from 'node:assert/strict';
import { gearGate } from '../src/ui/hud';
import { CARS } from '../src/game';

test('H-pattern gearbox: one slot per gear of the car, odd gears on top, even below, paired in columns', () => {
  for (const gears of [3, 4, 5, 6, 7, 8]) {
    const gate = gearGate(gears);
    assert.equal(gate.positions.length, gears);
    assert.equal(gate.columns, Math.ceil(gears / 2));
    for (const { gear, x, y } of gate.positions) {
      assert.ok(gear % 2 === 1 ? y < gate.neutralY : y > gate.neutralY, `gear ${gear} of ${gears}`);
      const partner = gate.positions.find(p => p.gear === (gear % 2 ? gear + 1 : gear - 1));
      if (partner) assert.equal(partner.x, x, 'a pair shares a column');
      assert.ok(x >= 10 && x <= 110);
    }
    // The box keeps its width: neighbouring circles never overlap, even with four columns.
    const xs = [...new Set(gate.positions.map(p => p.x))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= gate.radius * 2 + 6, `${gears} gears: columns ${(xs[i] - xs[i - 1]).toFixed(1)} apart`);
  }
  // Every car's gearbox fits the gate.
  for (const car of CARS) assert.ok(car.gears >= 3 && car.gears <= 8 && gearGate(car.gears).positions.length === car.gears, car.id);
});
