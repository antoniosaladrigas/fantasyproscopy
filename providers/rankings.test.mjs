import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRankings } from './rankings.mjs';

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
