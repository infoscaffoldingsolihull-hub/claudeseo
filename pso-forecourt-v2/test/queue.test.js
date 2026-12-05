import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from '../src/sim/queue.js';

test('slots are spaced behind the stop point in join order', () => {
  const q = createQueue({ stopS: 100, spacing: 6.5 });
  q.join('a', 0, 4.2); q.join('b', 1, 4.4); q.join('c', 2, 3.6);
  assert.equal(q.slotS('a'), 100); assert.equal(q.slotS('b'), 93.5); assert.equal(Math.round(q.slotS('c') * 10) / 10, 86.9);
  assert.equal(q.head(), 'a');
});
test('leaving moves everybody up; creeping needs a real gap', () => {
  const q = createQueue({ stopS: 50, spacing: 6 });
  q.join('a'); q.join('b'); q.join('c');
  q.leave('a');
  assert.equal(q.slotS('b'), 50); assert.equal(Math.round(q.slotS('c') * 10) / 10, 43.3);
  assert.equal(q.shouldCreep(43.6, 'c'), false); assert.equal(q.shouldCreep(38, 'c'), true);
});
test('engine off only for waiting members with long expected waits', () => {
  const q = createQueue({ stopS: 0, serviceTime: 150, engineOffAfter: 45 });
  q.join('a'); q.join('b');
  assert.equal(q.engineOff('a', 100), false); assert.equal(q.engineOff('b', 30), false); assert.equal(q.engineOff('b', 60), true);
});
test('capacity and duplicate joins', () => {
  const q = createQueue({ capacity: 2 }); q.join('a'); q.join('a'); q.join('b');
  assert.equal(q.length, 2); assert.ok(q.full());
});
