export const startPath='/nfl/start/';
export const isStartComparison=path=>path===startPath||/^\/nfl\/start\/[a-z0-9-]{1,300}\.php$/.test(path);
export function commonStartPosition(players){
  const positions=new Set(players.map(p=>p.position));
  if(!players.length)return 'FLEX';if(positions.size===1)return players[0].position;
  if([...positions].every(p=>['RB','WR','TE'].includes(p)))return 'FLEX';
  if([...positions].every(p=>['QB','RB','WR','TE'].includes(p)))return 'Superflex';
  if([...positions].every(p=>['IDP','DL','LB','DB'].includes(p)))return 'IDP';return null;
}
export function startComparisonPath(players,scoring='HALF'){
  if(players.length<2||players.length>4||new Set(players.map(p=>String(p.id))).size!==players.length)return null;
  const names=players.map(p=>p.filename?.replace(/\.php$/,''));if(names.some(n=>!n||!/^[a-z0-9-]+$/.test(n)))return null;
  if(players.length===2)return startPath+[...names].sort().join('-')+'.php'+(scoring==='HALF'?'':'?'+new URLSearchParams({scoring}));
  return startPath+'?'+new URLSearchParams({players:players.map(p=>p.id).join(','),...(scoring==='HALF'?{}:{scoring})});
}
export function resolveStartPlayers(path,players){
  if(path===startPath)return [];const slug=path.slice(startPath.length,-4),names=players.filter(p=>/^[a-z0-9-]+\.php$/.test(p.filename)).map(p=>[p.filename.slice(0,-4),p]);
  function find(rest,chosen){if(!rest)return chosen.length>=2?chosen:null;if(chosen.length>=4)return null;
    for(const[name,player]of names){if(chosen.some(p=>String(p.id)===String(player.id)))continue;if(rest===name||rest.startsWith(name+'-')){const result=find(rest===name?'':rest.slice(name.length+1),[...chosen,player]);if(result)return result;}}return null;}
  return find(slug,[]);
}
export function startVotes(players,experts){
  const votes=[],counts=new Map(players.map(p=>[String(p.id),0]));
  for(const expert of experts){const ranks=players.map(p=>expert.ranks?.[String(p.id)]);if(ranks.some(v=>!Number.isFinite(v)))continue;
    const best=Math.min(...ranks),winners=players.filter((_,i)=>ranks[i]===best);if(winners.length!==1)continue;
    const id=String(winners[0].id);counts.set(id,counts.get(id)+1);votes.push({id:expert.id,name:expert.name,site:expert.site,updated:expert.updated,ranks,winner:id});
  }
  return {votes,total:votes.length,players:players.map(p=>({...p,votes:counts.get(String(p.id)),percent:votes.length?Math.round(100*counts.get(String(p.id))/votes.length):null}))};
}

export function startWheelWinner(count,angle){
  if(![2,3,4].includes(count)||!Number.isInteger(angle)||angle<0||angle>360)return null;
  const sector=angle===0?0:Math.ceil(angle/30)-1;
  return count===2?sector%2:count===3?[1,0,2][sector%3]:[2,1,0,3][sector%4];
}
