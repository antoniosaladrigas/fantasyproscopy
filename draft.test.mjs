import test from 'node:test';
import assert from 'node:assert/strict';
import { snakeSeat } from './draft.js';

test('snake draft reverses the seat order each round', () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, index) => snakeSeat(index, 4)), [1,2,3,4,4,3,2,1,1,2,3,4]);
  assert.equal(snakeSeat(21, 12), 3);
});
