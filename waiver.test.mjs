import test from 'node:test';
import assert from 'node:assert/strict';
import { compareWaiverTargets } from './waiver.js';

test('waiver comparisons only replace a lower-ranked bench player at the same position', () => {
  const add = { name: 'Target', position: 'RB', rank: 40 };
  const drop = { name: 'Backup', position: 'RB', rank: 62 };
  const receiver = { name: 'Receiver', position: 'WR', rank: 80 };
  assert.deepEqual(compareWaiverTargets([add], [add, drop, receiver], [drop, receiver]), [{ add, drop, gain: 22 }]);
  assert.deepEqual(compareWaiverTargets([add], [add, drop, receiver], [receiver]), []);
});
