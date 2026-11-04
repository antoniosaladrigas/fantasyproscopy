import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSelectedRankings, parseExpertRanks, parseRankings } from './rankings.mjs';

test('basketball and hockey text ranks are normalized and sport responses cannot cross routes', () => {
  for (const sport of ['NBA', 'NHL']) {
    const html = 'var ecrData = ' + JSON.stringify({ sport, year: '2026', players: [
      { player_id: 100, rank_ecr: '2', player_name: 'Multi-position player', player_position_id: 'C', player_positions: 'C,F' },
      { rank_ecr: '', player_name: 'Unranked' }, { rank_ecr: '2.5', player_name: 'Invalid' },
    ] }) + ';\nvar adpData = [{"player_id":100,"rank_ecr":"5"}];';
    const data = parseRankings(html, sport);
    assert.equal(data.players.length, 1);
    assert.equal(data.players[0].rank, 2);
    assert.deepEqual(data.players[0].positions, ['C','F']);
    assert.equal(data.players[0].adpDifference, 3);
    assert.throws(() => parseRankings(html, 'NFL'), /Unexpected/);
  }
});

test('baseball preserves primary position and all source eligibility', () => {
  const data = parseRankings('var ecrData = ' + JSON.stringify({ sport: 'MLB', players: [
    { rank_ecr: 1, player_name: 'Two-way player', primary_position: 'DH', position_id: 'SP,DH', player_positions: 'SP,DH' },
  ] }) + ';', 'MLB');
  assert.equal(data.players[0].position, 'DH');
  assert.deepEqual(data.players[0].positions, ['SP','DH']);
  assert.equal(data.players[0].adpDifference, null);
});

test('weekly matchup stars use the player team and position, with source rounding', () => {
  const players = [
    { rank_ecr: 1, player_name: 'Quarterback', player_team_id: 'CIN', player_opponent_id: 'ATL', player_position_id: 'QB' },
    { rank_ecr: 2, player_name: 'Receiver', player_team_id: 'CIN', player_position_id: 'WR' },
    { rank_ecr: 3, player_name: 'Defender', player_team_id: 'CIN', player_position_id: 'LB' },
  ];
  const ecr = 'var ecrData = ' + JSON.stringify({ sport: 'NFL', week: '9', players }) + ';';
  const sos = 'var sosData = {"CIN":{"qb_stars":2.48,"wr_stars":5.06},"ATL":{"qb_stars":1.01}};';
  assert.deepEqual(parseRankings(ecr + '\n' + sos).players.map(player => player.matchupStars), [2, 5, null]);
  assert.deepEqual(parseRankings(ecr).players.map(player => player.matchupStars), [null, null, null]);
});

test('selected rankings match players by ID and use only ranks available for each player', () => {
  const html = '<tr><td>2</td><td><a class="fp-id-30">First</a></td></tr>';
  const players = [
    { id: 30, rank: 1, position: 'QB' },
    { id: 40, rank: 2, position: 'QB' },
    { id: 50, rank: 3, position: 'QB' },
  ];
  const rows = calculateSelectedRankings(players, [parseExpertRanks(html), new Map([[30, 4], [40, 1]])]);
  assert.deepEqual(rows.map(({id, rank, average, deviation}) => [id, rank, average, deviation]),
    [[40, 1, '1.00', '0.00'], [30, 2, '3.00', '1.00']]);
});
