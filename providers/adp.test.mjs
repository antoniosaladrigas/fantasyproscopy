import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdpProvider, parseAdp } from './adp.mjs';
import { adpCsv } from '../adp.js';
import { adpPositionLinks, getAdpPage } from '../adp-routes.js';

const legacy = `<h1>Average Draft Position</h1><h2>2026-27 Rankings</h2><table id="data"><thead><tr><th>Rank</th><th>Player</th><th>Yahoo</th><th>ESPN</th><th>AVG</th></tr></thead><tbody>
<tr><td>1</td><td><a href="/nba/adp/test-player.php">A &amp; B</a><small>(DEN - C,F)</small></td><td>&nbsp;</td><td>0</td><td>1.8</td>
<tr><td>2</td><td><a href="/nba/adp/second-player.php">Second</a></td><td>4</td><td>2</td><td>2.5</td>
<tr><td>3</td><td><a href="https://example.com/private">Unsafe</a></td><td>3</td><td>3</td><td>3.0</td></tbody></table>`;

test('legacy ADP preserves omitted row endings, blank hosts, zero values and published averages', () => {
  const data = parseAdp(legacy,'NBA');
  assert.equal(data.rows.length,2);
  assert.equal(data.rows[0].name,'A & B');
  assert.equal(data.rows[0].meta,'(DEN - C,F)');
  assert.deepEqual(data.rows[0].values,[1,null,null,0,1.8]);
  assert.equal(data.rows[1].values.at(-1),2.5);
  assert.equal(data.preview,false);
  assert.throws(() => parseAdp(legacy,'NFL'), /rows unavailable/);
});

test('NFL ADP extracts the public report fields and preview without other script data', () => {
  const report = { type:'nfl_adp',title:'ADP',subtitle:'2026',privateToken:'discard-me',
    filters:[{id:'year',selected:'_2026',options:{_2026:{},_2025:{},unsafe:{}}}],
    table:{fields:[{key:'rank',label:'Rank'},{key:'overall',label:'Overall'},{key:'player',label:'Player'},{key:'src_79',label:'ESPN'},{key:'avg',label:'AVG'},{key:'token',label:'Secret'}],
      rows:[{rank:1,overall:5,player:{name:'Test',team:'NYJ (9)',url:'/nfl/players/test.php'},src_79:0,avg:1.2,token:'discard-me'}]} };
  const html='window.FP.reportConfig = '+JSON.stringify(report)+';';
  const data=parseAdp(html,'NFL');
  assert.equal(data.preview,true);
  assert.deepEqual(data.seasons,['2026','2025']);
  assert.equal(data.fields.length,5);
  assert.equal(data.rows[0].values[1],5);
  assert.equal(data.rows[0].values[3],0);
  assert.ok(!JSON.stringify(data).includes('discard-me'));
  assert.throws(() => parseAdp(html,'NBA'), /Unexpected/);
});

test('position ADP tables keep position and overall ranks separate from source columns', () => {
  const html=legacy.replace('<th>Rank</th>','<th>C</th><th>Overall</th>').replace(/<tr><td>([123])<\/td>/g,'$&<td>12</td>');
  const data=parseAdp(html,'NBA');
  assert.equal(data.rows.length,2);
  assert.equal(data.fields[1].key,'overall');
  assert.equal(data.fields[2].key,'player');
  assert.deepEqual(data.rows[0].values,[1,12,null,null,0,1.8]);
});

test('ADP requests share live reads and reject arbitrary paths and unsupported seasons before fetch', async () => {
  const calls=[];
  const provider=createAdpProvider(async (url,options) => {calls.push([url,options]);return new Response(legacy,{headers:{'content-type':'text/html'}});});
  const [a,b]=await Promise.all([provider('/nba/adp/overall.php'),provider('/nba/adp/overall.php')]);
  assert.equal(a.rows.length,2);assert.equal(b.rows.length,2);assert.equal(calls.length,1);
  assert.equal(await provider('https://example.com/'),null);
  assert.equal(await provider('/nba/adp/overall.php','2025'),null);
  assert.equal(await provider('/nfl/adp/overall.php','2010'),null);
  assert.equal(calls.length,1);
  assert.ok(!calls[0][1].headers.cookie);
  assert.ok(adpPositionLinks(getAdpPage('/nfl/adp/ppr-overall.php')).some(([path]) => path === '/nfl/adp/ppr-rb.php'));
  assert.ok(adpPositionLinks(getAdpPage('/nfl/adp/ppr-overall.php')).some(([path]) => path === '/nfl/adp/qb.php'));
});

test('ADP export preserves source gaps and quotes player names', () => {
  const fields=[{key:'rank',label:'Rank'},{key:'player',label:'Player'},{key:'avg',label:'AVG'}];
  assert.equal(adpCsv(fields,[{name:'Player "One"',meta:'(NYJ)',values:[1,null,null]}]),'"Rank","Player","AVG"\r\n"1","Player ""One"" (NYJ)",""');
});
