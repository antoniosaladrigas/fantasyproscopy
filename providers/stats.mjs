const positions = ['QB','RB','WR','TE','K','DST','DL','LB','DB'];
export function parseStats(html, position) {
  const json = html.match(/^\s*window\.FP\.reportConfig = (\{[^\r\n]+\});\s*$/m)?.[1];
  if (!json) throw Error('Statistics report unavailable');
  const report = JSON.parse(json);
  const year = report.subtitle?.match(/\b(20\d{2}) NFL Player Statistics\b/)?.[1];
  if (report.type !== 'stats' || !year || !Array.isArray(report.table?.rows) || !positions.includes(position)) throw Error('Unexpected statistics report');
  const fields = (report.table.fields ?? []).filter(f => /^[a-z][a-z0-9_]*$/.test(f.key) && !['rank','player'].includes(f.key) && typeof f.label === 'string')
    .map(f => ({ key:f.key, label:f.label, decimals:Number.isInteger(f.decimals)?Math.max(0,Math.min(4,f.decimals)):0 }));
  const range=report.filters?.find(f=>f.id==='range');
  const week=range?.primaryFilter?.selected==='week'?Number(range.secondaryFilters?.week?.selected)||null:null;
  return { year, week, title:report.title, fields, rows:report.table.rows.filter(r=>typeof r.player?.name==='string').map(r=>({
    id:String(r.player.id ?? r.id ?? ''), name:r.player.name, team:typeof r.player.team==='string'?r.player.team:null, position,
    stats:Object.fromEntries(fields.map(f=>[f.key,Number.isFinite(r[f.key])?r[f.key]:null])),
  })) };
}
export function createStatsProvider(fetcher = fetch) {
  const cache = new Map();
  return async function stats(position, year, scoring, week) {
    if (!positions.includes(position) || !/^20\d{2}$/.test(year) || !['STD','HALF','PPR'].includes(scoring) || (week!==undefined&&(!Number.isInteger(week)||week<1||week>18))) return null;
    const url = new URL('https://www.fantasypros.com/nfl/stats/'+position.toLowerCase()+'.php');
    url.searchParams.set('year',year); url.searchParams.set('scoring',scoring);
    if(week!==undefined){url.searchParams.set('range','week');url.searchParams.set('week',String(week));}
    const key=url.href, previous=cache.get(key);
    if(previous && previous.until>Date.now()) return previous.pending;
    const pending=(async()=>{
      const response=await fetcher(key,{headers:{accept:'text/html'},redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw Error('Statistics unavailable');
      let size=0;const chunks=[];
      for await(const chunk of response.body){size+=chunk.byteLength;if(size>4*1024*1024)throw Error('Statistics report too large');chunks.push(chunk);}
      const data=parseStats(Buffer.concat(chunks).toString('utf8'),position);
      if(data.year!==year)throw Error('Statistics season does not match');
      if(week!==undefined&&data.week!==week)throw Error('Statistics week does not match');
      return data;
    })();
    if(cache.size>=64)cache.delete(cache.keys().next().value);
    cache.set(key,{until:Date.now()+120000,pending});
    try{return await pending;}catch(error){cache.delete(key);throw error;}
  };
}
