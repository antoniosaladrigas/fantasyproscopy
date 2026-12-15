import test from 'node:test';
import assert from 'node:assert/strict';
import { playerKey, suggestBenchPivots } from './lineup-advice.js';

test('bench pivots respect slot eligibility, kickoff and injury status', () => {
  const players = {
    '1': { name: 'Starter', position: 'RB' },
    '2': { name: 'Backup', position: 'RB' },
    '3': { name: 'Receiver', position: 'WR' },
    '4': { name: 'Injured', position: 'RB', injuryStatus: 'Out' },
    '5': { name: 'Already playing', position: 'RB' },
  };
  const snapshot = { players, league: { rosterPositions: ['RB','BN'] } };
  const roster = { starterIds: ['1'], benchIds: ['2','3','4','5'] };
  const projections = new Map(Object.values(players).map((player, index) => [
    playerKey(player), { gameStatus: 'scheduled', points: 10 + index, kickoff: index === 4 ? 1 : 3 },
  ]));
  assert.deepEqual(suggestBenchPivots(snapshot, roster, projections, 2000).map(p => p.alternative.name), ['Backup']);
  assert.deepEqual(suggestBenchPivots(snapshot, roster, projections, 3000), []);
});
