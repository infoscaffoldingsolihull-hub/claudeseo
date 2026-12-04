import test from 'node:test';
import assert from 'node:assert/strict';
import { FOOT, VEHICLE, DRONE, findDuplicates } from '../src/core/keymap.js';
test('no duplicate key bindings within or across concurrent contexts', () => {
  assert.deepEqual(findDuplicates(['foot', FOOT], ['vehicle', VEHICLE], ['drone', DRONE]), []);
});
