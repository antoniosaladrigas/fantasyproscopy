import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeParseUrl } from './url-utils.js';
import { parseEspnLeagueInput } from './league-sync.js';

test('URL parsing accepts valid sources and rejects malformed or unsafe league URLs', () => {
  assert.equal(safeParseUrl('/nfl', 'https://example.com').href, 'https://example.com/nfl');
  assert.equal(safeParseUrl('not a url'), null);
  assert.equal(parseEspnLeagueInput('https://fantasy.espn.com/football/league?leagueId=123'), '123');
  assert.throws(() => parseEspnLeagueInput('https://example.com/?leagueId=123'));
});
