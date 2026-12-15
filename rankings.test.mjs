import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOwnership } from './lineup-advice.js';

test('availability includes co-owned, reserve, taxi and defense slots', () => {
  const snapshot = {
    rosters: [
      { ownerId: '1', coOwnerIds: ['3'], playerIds: [], reserveIds: ['1'], taxiIds: ['2'] },
      { ownerId: '2', coOwnerIds: [], playerIds: ['JAX'], reserveIds: [], taxiIds: [] },
    ],
    players: {
      '1': { name: 'Marvin Harrison Jr.', position: 'WR' },
      '2': { name: 'Kyle Hamilton', position: 'DB' },
    },
  };
  const owner = buildOwnership(snapshot, '3');
  assert.equal(owner({ name: 'Marvin Harrison', position: 'WR' }), 'mine');
  assert.equal(owner({ name: 'Kyle Hamilton', position: 'S' }), 'mine');
  assert.equal(owner({ name: 'Jacksonville Jaguars', team: 'JAC', position: 'DST' }), 'rostered');
  assert.equal(owner({ name: 'Joe Burrow', position: 'QB' }), 'available');
  snapshot.rosters[1].playerIds.push('999');
  assert.equal(buildOwnership(snapshot, '3')({ name: 'Joe Burrow', position: 'QB' }), null);
});
