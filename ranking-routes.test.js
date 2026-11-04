import test from 'node:test';
import assert from 'node:assert/strict';
import { getRankingPage, getRankingsSport, groupLinks, positionLinks, scoringLinks } from './ranking-routes.js';

test('sport navigation preserves NBA scoring and position without mixing football groups', () => {
  const page = getRankingPage('/nba/rankings/ros-pg-points-espn.php');
  assert.equal(page.sport, 'NBA');
  assert.equal(scoringLinks(page).length, 4);
  assert.ok(scoringLinks(page).every(([url]) => url.startsWith('/nba/rankings/ros-pg')));
  assert.ok(positionLinks(page).every(([url]) => url.startsWith('/nba/rankings/ros-') && url.endsWith('-points-espn.php')));
  assert.ok(groupLinks('NBA', page).some(([url]) => url === '/nba/rankings/dynasty-pg-points-espn.php'));
  assert.ok(!groupLinks('NBA').some(([, name]) => name === 'Weekly'));
  assert.equal(getRankingsSport('/nhl/discover/rankings/'), 'NHL');
});

test('MLB group positions and NHL groups follow their available source routes', () => {
  const hitters = getRankingPage('/mlb/rankings/hitters.php');
  assert.equal(hitters.position, 'Hitters');
  assert.ok(positionLinks(hitters).some(([url]) => url === '/mlb/rankings/dh.php'));
  const dynasty = getRankingPage('/mlb/rankings/dynasty-overall.php');
  assert.ok(!positionLinks(dynasty).some(([, label]) => label === 'DH'));
  assert.equal(getRankingPage('/nhl/rankings/dynasty-overall.php'), undefined);
  assert.equal(getRankingPage('/nba/rankings/../../anything.php'), undefined);
  assert.equal(getRankingPage('/nfl/rankings/qb.php').sport, 'NFL');
  assert.equal(scoringLinks(getRankingPage('/nfl/rankings/ros-overall.php')).length, 3);
  // League advice and waiver consumers supply only reception scoring.
  assert.ok(positionLinks({ scoring: 'PPR' }).some(([url]) => url === '/nfl/rankings/ppr-rb.php'));
  assert.ok(positionLinks({ scoring: 'PPR' }).some(([url]) => url === '/nfl/rankings/qb.php'));
});
