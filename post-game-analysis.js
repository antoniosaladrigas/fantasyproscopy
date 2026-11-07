const finite=value=>typeof value==='number'&&Number.isFinite(value);
const rate=record=>{const games=record.wins+record.losses+record.ties;return games?(record.wins+record.ties/2)/games:null;};
const fresh=()=>({wins:0,losses:0,ties:0});
const outcome=(record,a,b)=>{if(a>b)record.wins++;else if(a<b)record.losses++;else record.ties++;};

export function postGameScores(week){
  const scores=new Map(),conflicts=new Set();
  for(const matchup of week?.matchups??[])for(const team of matchup.teams??[]){
    const id=String(team.rosterId);if(!finite(team.score))continue;
    if(scores.has(id)&&scores.get(id)!==team.score)conflicts.add(id);else scores.set(id,team.score);
  }
  for(const id of conflicts)scores.delete(id);
  return scores;
}

export function derivePostGame(data,{week,season=false,useHostRecords=true}={}){
  const available=(data.weeks??[]).filter(w=>Number.isInteger(w.week)&&w.week>0&&w.week<=data.completedThroughWeek).toSorted((a,b)=>a.week-b.week);
  const selected=season?available:available.filter(w=>w.week===week),teams=new Map((data.teams??[]).map(t=>[String(t.id),{...t,id:String(t.id),allPlay:fresh(),actual:fresh(),scores:[],streak:0}]));
  const games=[],observations=[];
  for(const period of selected){
    const scores=postGameScores(period),entries=[...scores].filter(([id])=>teams.has(id));
    for(const[id,score]of entries){const team=teams.get(id);team.scores.push(score);observations.push({id,score,week:period.week});for(const[other,otherScore]of entries)if(id!==other)outcome(team.allPlay,score,otherScore);}
    for(const matchup of period.matchups??[]){
      if(matchup.bye||matchup.final===false||matchup.teams?.length!==2)continue;
      const[a,b]=matchup.teams,ta=teams.get(String(a.rosterId)),tb=teams.get(String(b.rosterId));
      if(!ta||!tb||!finite(a.score)||!finite(b.score))continue;
      const winner=matchup.outcome==='TIE'?null:matchup.winnerRosterId==null?(a.score>b.score?ta.id:a.score<b.score?tb.id:null):String(matchup.winnerRosterId);
      if(winner!==null&&![ta.id,tb.id].includes(winner))continue;
      outcome(ta.actual,winner===null?0:winner===ta.id?1:0,winner===null?0:winner===ta.id?0:1);
      outcome(tb.actual,winner===null?0:winner===tb.id?1:0,winner===null?0:winner===tb.id?0:1);
      ta.streak=winner===ta.id?ta.streak+1:0;tb.streak=winner===tb.id?tb.streak+1:0;
      // A multi-week final outcome may not match this week's point margin.
      if(matchup.multiweek!==true&&winner!==null)games.push({week:period.week,winner,loser:winner===ta.id?tb.id:ta.id,margin:Math.abs(a.score-b.score),winningScore:winner===ta.id?a.score:b.score,losingScore:winner===ta.id?b.score:a.score});
    }
  }
  const rows=[...teams.values()].map(team=>({...team,points:team.scores.length?team.scores.reduce((a,b)=>a+b,0):null,allPlayRate:rate(team.allPlay),actualRate:rate(team.actual)}));
  const allPlay=rows.toSorted((a,b)=>(b.allPlayRate??-1)-(a.allPlayRate??-1)||(b.points??-Infinity)-(a.points??-Infinity)||a.name.localeCompare(b.name));
  const actual=rows.map(team=>{
    const host=team.record,valid=season&&useHostRecords&&host&&['wins','losses','ties'].every(k=>Number.isInteger(host[k])&&host[k]>=0);
    const record=valid?host:team.actual;return{...team,record,winRate:rate(record),hostRecord:valid};
  }).toSorted((a,b)=>(b.winRate??-1)-(a.winRate??-1)||(b.pointsFor??b.points??-Infinity)-(a.pointsFor??a.points??-Infinity)||a.name.localeCompare(b.name));
  const awards=[],card=(type,title,emoji,id,values)=>awards.push({type,title,emoji,id,team:teams.get(id)?.name??'Team',...values});
  const scored=rows.filter(t=>t.points!==null).toSorted((a,b)=>b.points-a.points);
  if(scored.length){card('high',season?'Top Scorer':'High Score','🏆',scored[0].id,{points:scored[0].points});const low=scored.at(-1);card('low','Bottom of the Pile','😬',low.id,{points:low.points});}
  const rankedGames=games.toSorted((a,b)=>b.margin-a.margin);
  if(rankedGames.length){const g=rankedGames[0];card('big-win','Bragging Rights',season?'😎':'💪',g.winner,{...g,opponent:teams.get(g.loser).name});if(!season){const close=rankedGames.at(-1);card('close-loss','Bad Beat','🤕',close.loser,{...close,opponent:teams.get(close.winner).name});}}
  if(season&&observations.length){const ordered=observations.toSorted((a,b)=>b.score-a.score);card('peak','Lightning in a Bottle','⚡',ordered[0].id,ordered[0]);const low=ordered.at(-1);card('trough',"We Can't Look Away...",'😱',low.id,low);const streak=rows.toSorted((a,b)=>b.streak-a.streak)[0];if(streak.streak>=2)card('streak','Hot Streak','🔥',streak.id,{streak:streak.streak});}
  if(season){
    const luck=rows.filter(t=>t.actualRate!==null&&t.allPlayRate!==null).map(t=>({...t,difference:t.actualRate-t.allPlayRate})).toSorted((a,b)=>b.difference-a.difference);
    if(luck[0]?.difference>0)card('lucky-run','Lucky Run','🍀',luck[0].id,{actualRate:luck[0].actualRate,allPlayRate:luck[0].allPlayRate,record:luck[0].actual});
    if(luck.at(-1)?.difference<0){const t=luck.at(-1);card('unlucky-run','Not So Lucky...','😢',t.id,{actualRate:t.actualRate,allPlayRate:t.allPlayRate,record:t.actual});}
  }else{
    const lucky=rows.filter(t=>t.actual.wins>0&&t.allPlayRate<.5).toSorted((a,b)=>a.allPlayRate-b.allPlayRate)[0];
    if(lucky)card('lucky','Lucky Break','🍀',lucky.id,{record:lucky.allPlay});
    const unlucky=rows.filter(t=>t.actual.losses>0&&t.allPlayRate>.5).toSorted((a,b)=>b.allPlayRate-a.allPlayRate)[0];
    if(unlucky)card('unlucky','Not So Lucky...','😡',unlucky.id,{record:unlucky.allPlay,points:unlucky.points});
  }
  if(!season&&Number.isInteger(week)){
    const through=derivePostGame({...data,weeks:available.filter(w=>w.week<=week)},{season:true,useHostRecords:useHostRecords&&week===available.at(-1)?.week});
    const previous=new Map(actual.map(team=>[team.id,team]));
    actual.splice(0,actual.length,...through.actual.map(team=>({...previous.get(team.id),record:team.record,winRate:team.winRate,hostRecord:team.hostRecord})));
  }
  return{awards,allPlay,actual,weeks:selected.map(w=>w.week),scoreCount:observations.length,availableWeeks:available.map(w=>w.week)};
}

export function recentPlayerMoves(activity,limit=8){
  const result={added:[],dropped:[],traded:[]};
  const transactions=(activity.transactions??[]).filter(t=>['complete','completed','executed'].includes(t.status?.toLowerCase())).toSorted((a,b)=>(b.updated??0)-(a.updated??0));
  for(const tx of transactions){
    const groups=tx.type==='trade'?[['traded',{...tx.drops,...tx.adds}]]:[['added',tx.adds],['dropped',tx.drops]];
    for(const[kind,moves]of groups)for(const[id,rosterId]of Object.entries(moves??{})){
      if(result[kind].length>=limit)break;const player=activity.players?.[id];
      result[kind].push({id,name:typeof player==='string'?player:player?.name??'Player '+id,position:player?.position??null,team:player?.team??null,rosterId,transactionId:tx.id,updated:tx.updated});
    }
  }
  return result;
}
