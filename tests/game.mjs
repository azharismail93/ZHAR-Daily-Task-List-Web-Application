import {act,addPlayer,newGame,view,Oops,WHEEL,CATS} from '../supabase/functions/trivia/game.js';
import {QUIZ} from '../supabase/functions/trivia/content.js';import {PHRASES} from '../supabase/functions/trivia/game.js';
let bad=0;const ok=(c,t)=>{if(!c){bad++;console.log('FAIL',t)}};
// content
ok(PHRASES.length===new Set(PHRASES.map(p=>p[0])).size,'dup phrase');for(const p of PHRASES){ok(p.length===4&&/^[A-Z ]+$/.test(p[0])&&p[0].split(' ').every(w=>w.length<=11),'phrase '+p[0]);for(const w of p[0].split(' '))if(w.length>3)ok(!p[2].toUpperCase().includes(w),'clue gives away '+p[0]+' '+w)}
let nq=0;const qs=new Set;for(const c of CATS)for(const q of QUIZ[c]){nq++;ok(q.length===4&&q[2].length===3&&new Set([q[1],...q[2]]).size===4&&!qs.has(q[0]),'q '+q[0]);qs.add(q[0])}
console.log(PHRASES.length,'phrases',nq,'questions',CATS);
(await import('../supabase/functions/trivia/game.js')).setWeekly([{id:1,phrase:'TEST ONE',category:'Food',clue:'c',fact:'f'},{id:2,phrase:'TEST TWO',category:'Food',clue:'c',fact:'f'}]);
// thousands of random games
let R=1,WK=0;const rnd=()=>{R=(R*48271)%2147483647;return R/2147483647};const count={};let maxv=0,wins=0,pauses=0,scores=[];
for(let n=0;n<3000;n++){const g=newGame(),P=1+n%6;for(let i=0;i<P;i++)addPlayer(g,'P'+i,'t'+i);let now=1e6;act(g,0,{do:'start',rounds:[2,4,6][n%3]},now,rnd);let s=0;
 while(g.phase!=='over'&&s++<3000){g.ph&&g.ph[0].startsWith('TEST')&&WK++;count[g.phase]=(count[g.phase]||0)+1;now+=500+rnd()*3000;
  for(let i=0;i<g.players.length;i++){const v=view(g,i,now),j=JSON.stringify(v);ok(!j.includes('"token"')&&!j.includes('"used"'),'leak token');if(g.kind==='phrase'&&(g.phase==='spin'||g.phase==='letter')){const h=[...g.ph[0]].some(c=>c!==' '&&!g.letters.includes(c));ok(!h||!j.includes(g.ph[0]),'leak phrase')}if(g.phase==='question')ok(v.q.right===undefined&&!v.fact,'leak answer');}
  try{const t=g.turn,r=rnd();
   if(rnd()<.03){now=(g.deadline||now)+10;act(g,Math.floor(rnd()*P),{do:'tick'},now,rnd)}
   else if(rnd()<.002)act(g,Math.floor(rnd()*P),{do:'leave'},now,rnd);
   else if(g.phase==='paused'){pauses++;const i=g.players.findIndex(p=>!p.gone);if(i<0)break;act(g,i,{do:'resume'},now,rnd)}
   else if(g.phase==='spin'){const ph=g.ph[0];r<.6?act(g,t,{do:'spin'},now,rnd):r<.8?act(g,t,{do:'letter',letter:'AEIOU'[Math.floor(rnd()*5)]},now,rnd):r<.86?act(g,t,{do:'solve',text:rnd()<.5?ph.toLowerCase():'nope'},now,rnd):act(g,t,{do:'pass'},now,rnd)}
   else if(g.phase==='letter')act(g,t,{do:'letter',letter:'BCDFGHJKLMNPQRSTVWXYZ'[Math.floor(rnd()*21)]},now,rnd);
   else if(g.phase==='qspin')act(g,t,{do:'spin'},now,rnd);
   else if(g.phase==='question')act(g,Math.floor(rnd()*P),{do:'pick',i:Math.floor(rnd()*4)},now,rnd);
   else {now=g.deadline+1;act(g,Math.max(0,g.players.findIndex(p=>!p.gone)),{do:'tick'},now,rnd)}
  }catch(e){if(!(e instanceof Oops))throw e}
  ok(g.players.every(p=>p.score>=0&&p.pts>=0&&Number.isFinite(p.score)),'score');ok(['paused','over'].includes(g.phase)||g.deadline>0,'no deadline '+g.phase);if(g.phase!=='paused'&&g.phase!=='over'&&g.phase!=='solved'&&g.phase!=='answer'&&g.phase!=='question')ok(!g.players[g.turn].gone,'turn on gone '+g.phase)}
 ok(g.phase==='over'||g.phase==='paused','stuck '+g.phase);if(g.phase==='over'){wins++;scores.push(Math.max(...g.players.map(p=>p.score)))}}
console.log('weekly used',WK);console.log('finished',wins,'pauses',pauses,'avg top score',Math.round(scores.reduce((a,b)=>a+b)/scores.length),count);
(await import('../supabase/functions/trivia/game.js')).setWeekly([]);
// rules
const T=(f,m)=>{try{f();ok(0,'should refuse '+m)}catch(e){ok(e instanceof Oops,m)}};const g=newGame();addPlayer(g,'A','a');addPlayer(g,'B','b');T(()=>addPlayer(g,'a','c'),'same name');act(g,0,{do:'start',rounds:2},0,()=>0);T(()=>act(g,1,{do:'spin'},1),'not turn');T(()=>act(g,0,{do:'letter',letter:'E'},1),'vowel broke');T(()=>act(g,0,{do:'letter',letter:'N'},1),'no spin');act(g,0,{do:'spin'},1,()=>0);ok(g.value===500,'v');act(g,0,{do:'letter',letter:'n'},2);ok(g.players[0].pts===1500,'NNN '+g.players[0].pts);T(()=>act(g,0,{do:'spin'},3)||act(g,0,{do:'letter',letter:'N'},3),'again');
console.log(bad?bad+' problems':'all rules fine');
