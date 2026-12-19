'use strict';
const {randomBytes,randomInt}=require('crypto');
const id=()=>randomBytes(8).toString('hex');
const leagues=['Open','School','University','Champions'];
function check(ok,msg='მოქმედება მიუწვდომელია'){if(!ok)throw Object.assign(new Error(msg),{status:400})}
function clean(x,len=36){return String(x||'').trim().slice(0,len)}
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const fresh=()=>({teams:[],events:[]});
const users=e=>e.entries.flatMap(a=>a.members);
const find=(list,key)=>list.find(t=>t.id===key);
const member=(s,key)=>s.teams.find(t=>t.members.some(p=>p.key===key));
const entrant=(e,key)=>e.entries.find(t=>t.members.some(p=>p.key===key));
const active=e=>['qual','bracket'].includes(e.stage);
function note(e,key,text){e.log.unshift({time:Date.now(),text,key});e.log.length=Math.min(300,e.log.length)}
function event(input,now){
 const start=Number(input.start),end=Number(input.end),name=clean(input.name,60);
 check(name&&Number.isFinite(start)&&Number.isFinite(end)&&end>Math.max(now,start)&&start>0&&end<8640000000000000,'შეამოწმე სახელი და თარიღები');
 check(['solo','team'].includes(input.type)&&leagues.includes(input.league));
 return {id:id(),name,start,end,type:input.type,league:input.league,official:!!input.official,
 sponsor:clean(input.sponsor),prizes:[0,1,2].map(i=>clean(input.prizes?.[i],70)),stage:'open',
 entries:[],log:[],history:[],matches:[],approved:[],tests:{},requests:[],round:0,removed:[]}
}
function lock(s,t){return s.events.some(e=>!['done','closed'].includes(e.stage)&&e.end>Date.now()&&e.entries.some(a=>a.team===t.id))}
function questions(n,bank,exclude=[]){
 const pool=shuffle(bank.map((_,i)=>i).filter(i=>!exclude.includes(i)));
 check(pool.length>=n,'კითხვები არ არის საკმარისი');
 return pool.slice(0,n).map(i=>({i,order:shuffle([0,1,2,3])}))
}
function live(e,a,b,label,bank){
 const m={id:id(),a:a.id,b:b.id,label,ready:[],picks:{},n:0,at:0,scores:[0,0],times:[0,0],flags:[],answers:[]};
 const previous=e.history.flatMap(h=>h.used||[]);
 m.deck=questions(e.stage==='qual'?3:7,bank,previous);
 return m
}
function finish(e,winner){
 e.stage='done';e.winner=winner.id;e.matches=[];
 e.podium=[winner.id,...e.removed.slice().reverse()].slice(0,3);
}
function schedule(e,bank){
 let es=e.entries;
 if(e.stage==='qual'){
  if(e.round<5){
   const ring=es.slice();
   for(let i=0;i<e.round;i++)ring.splice(1,0,ring.pop());
   e.matches=[0,1,2].map(i=>live(e,ring[i],ring[5-i],'კვალიფიკაცია '+(e.round+1),bank));
   e.round++;return
  }
  const ranked=es.filter(a=>a.wins>=3).sort((a,b)=>b.wins-a.wins||b.points-a.points||a.time-b.time);
  if(ranked.length<2){e.stage='closed';e.reason='მინიმუმ ორმა მონაწილემ უნდა მოიგოს სამი მატჩი. ფინალი ვერ შედგა.';return}
  ranked.slice(0,4).forEach((a,i)=>a.seed=i+1);
  e.stage='bracket'
 }
 const sort=(a,b)=>a.seed-b.seed;
 const up=es.filter(a=>a.seed&&!a.loss).sort(sort),low=es.filter(a=>a.seed&&a.loss===1).sort(sort);
 if(up.length+low.length===1)return finish(e,up[0]||low[0]);
 const pair=(a,b,label)=>live(e,a,b,label,bank);
 if(up.length+low.length===2){
  e.matches=[pair(...up.concat(low),up.length===2?'ზედა ბადე':up.length?'დიდი ფინალი':'გადამწყვეტი ფინალი')];return
 }
 if(up.length===4){e.matches=[pair(up[0],up[3],'ზედა ბადე A'),pair(up[1],up[2],'ზედა ბადე B')];return}
 if(up.length===3){e.matches=[pair(up[1],up[2],'ზედა ბადე')];return}
 if(low.length>=2){e.matches=[pair(low[0],low[1],'ქვედა ბადე')];return}
 e.matches=[pair(up[0],up[1],'ზედა ბადის ფინალი')]
}
function finalize(e,m,bank){
 const [a,b]=[find(e.entries,m.a),find(e.entries,m.b)];
 const winner=m.scores[0]===m.scores[1]?(m.times[0]<=m.times[1]?a:b):(m.scores[0]>m.scores[1]?a:b);
 const loser=winner===a?b:a;
 if(e.stage==='qual'){
  winner.wins++;
  [a,b].forEach((x,i)=>{x.points+=m.scores[i];x.time+=m.times[i]})
 }else if(++loser.loss===2)e.removed.push(loser.id);
 e.history.push({label:m.label,a:a.id,b:b.id,winner:winner.id,scores:m.scores,times:m.times,ruling:m.ruling,used:m.deck.map(q=>q.i),answers:m.answers});
 e.matches=e.matches.filter(x=>x!==m);
 if(!e.matches.length)schedule(e,bank)
}
function tick(e,bank,now){
 if(['closed','done'].includes(e.stage))return false;
 if(now>=e.end){e.stage='closed';e.reason='ვადა ამოიწურა';e.matches=[];return true}
 let changed=false;
 for(const [k,t] of Object.entries(e.tests)){
  if(!t.done&&now>=t.until){t.done=true;changed=true}
 }
 for(const m of [...e.matches]){
  if(!m.at||now<m.at+15000)continue;
  const q=m.deck[m.n],right=q.order.indexOf(bank[q.i].correct);
  const result={q:q.i,answers:[]};
  [m.a,m.b].forEach((v,i)=>{
   const team=find(e.entries,v);
   let sum=0,ms=0;
   for(const p of team.members){
    const pick=m.picks[p.key];
    if(pick?.i===right)sum++;
    ms+=pick?.i===right?pick.ms:15000;
    result.answers.push({key:p.key,option:pick?q.order[pick.i]:-1,ms:pick?.ms})
   }
   m.scores[i]+=sum*60/team.members.length;
   m.times[i]+=ms*60/team.members.length;
  });
  m.answers.push(result);m.last={q:m.n,right};m.n++;m.picks={};m.at+=18000;changed=true;
  if(m.n===m.deck.length){
   if(m.scores[0]===m.scores[1]&&m.times[0]===m.times[1]){
    m.deck.push(...questions(1,bank,m.deck.map(x=>x.i).slice(-100)));
    m.ready=[];m.at=0;note(e,'','ფრე · დამატებითი კითხვა')
   }else finalize(e,m,bank)
  }
 }
 return changed
}
function mutate(s,user,admin,b,bank,now=Date.now()){
 const key=user?.key,team=member(s,key),a=b.action;
 if(a==='create'){check(admin);s.events.unshift(event(b,now));return}
 if(!admin)check(key,'ჯერ გაიარე Google ავტორიზაცია');
 if(a==='newTeam'||a==='join'){
  check(!team&&key,'უკვე ხარ გუნდში');
  if(a==='newTeam'){
   const name=clean(b.name,24);
   check(name.length>=2&&!s.teams.some(t=>t.name===name),'სახელი დაკავებულია ან მოკლეა');
   s.teams.push({id:id(),name,logo:[0,1,2].includes(b.logo)?b.logo:0,code:id(),members:[user]})
  }else{
   const t=s.teams.find(x=>x.code===clean(b.code));
   check(t&&t.members.length<5&&!lock(s,t),'კოდი არასწორია, გუნდი სავსეა ან შემადგენლობა ჩაკეტილია');t.members.push(user)
  }
  return
 }
 if(['kick','leave','renew'].includes(a)){
  check(team&&!lock(s,team),'ტურნირის დროს შემადგენლობა ჩაკეტილია');
  if(a==='leave')team.members=team.members.filter(x=>x.key!==key);
  else{
   check(team.members[0].key===key);
   if(a==='kick'){check(b.index>0&&Number.isInteger(b.index));team.members.splice(b.index,1)}
  }
  team.code=id();s.teams=s.teams.filter(t=>t.members.length);return
 }
 const e=find(s.events,b.id);check(e,'ტურნირი ვერ მოიძებნა');
 const mine=entrant(e,key);
 if(a==='appeal'){
  check(key&&mine&&clean(b.text)&&!e.log.some(l=>l.key===key&&l.text.startsWith('გასაჩივრება')));
  note(e,key,'გასაჩივრება · '+clean(b.text,240));return
 }
 if(a==='review'){check(admin&&clean(b.text));e.review=clean(b.text,200);note(e,'',e.review);return}
 check(now<e.end&&!['closed','done'].includes(e.stage),'ტურნირი დასრულებულია');
 if(a==='extend'){
  check(admin&&Number.isFinite(b.end)&&b.end>e.end&&b.end<8640000000000000,'აირჩიე უფრო გვიანი თარიღი');
  e.end=b.end;return
 }
 if(a==='forfeit'){
  const m=find(e.matches,b.match);
  check(admin&&m&&!m.at&&[m.a,m.b].includes(b.loser)&&clean(b.text),'მიუთითე მიზეზი');
  const winner=b.loser===m.a?m.b:m.a;
  m.scores=winner===m.a?[1,0]:[0,1];
  m.label+=' · ტექნიკური შედეგი';m.ruling=clean(b.text,140);
  note(e,'',m.ruling);finalize(e,m,bank);return
 }
 if(a==='close'){check(admin);e.stage='closed';e.matches=[];e.reason='ორგანიზატორმა დახურა';return}
 if(a==='flag'&&key&&e.tests[key]&&!e.tests[key].done){
   if(!e.tests[key].flag){note(e,key,'ტესტისას ჩანართიდან გასვლა');e.tests[key].flag=true}return
 }
 if(a==='flag'){check(key);const m=find(e.matches,b.match);check(m?.at&&mine&&[m.a,m.b].includes(mine.id));if(!m.flags.includes(key)){note(e,key,'ჩანართიდან გასვლა');m.flags.push(key)}return}
 if(a==='ready'||a==='answer'){
  const m=find(e.matches,b.match);
  check(key&&m&&mine&&[m.a,m.b].includes(mine.id));
  if(a==='ready'){
   check(!m.at);
   check(!s.events.some(other=>other!==e&&active(other)&&other.matches.some(x=>x.ready.includes(key))),'სხვა მატჩში თამაშობ');
   if(!m.ready.includes(key))m.ready.push(key);
   if(m.ready.length===find(e.entries,m.a).members.length+find(e.entries,m.b).members.length)m.at=now+3000;
  }else{
   check(m.at&&now>=m.at&&now<m.at+15000&&b.n===m.n&&!m.picks[key]&&[0,1,2,3].includes(b.i),'პასუხის დრო გავიდა ან პასუხი უკვე მიღებულია');
   m.picks[key]={i:b.i,ms:now-m.at};
   if(now-m.at<600)note(e,key,'სწრაფი პასუხი · '+(now-m.at)+' ms')
  }return
 }
 check(e.stage==='open');
 if(a==='approve'||a==='deny'){
  check(admin);const r=find(e.requests,b.request);check(r);
  if(a==='approve')e.approved.push(r.key);e.requests=e.requests.filter(x=>x!==r);return
 }
 if(a==='request'){
  check(key&&e.official&&!e.approved.includes(key)&&!e.requests.some(r=>r.key===key));
  e.requests.push({...user,id:id(),school:clean(b.school,60)});return
 }
 if(a==='start'){
  check(admin&&now>=e.start,'დაწყების დრო ჯერ არ დამდგარა');
  check(e.entries.length===(e.official?6:4),'საჭიროა სრული შემადგენლობა');
  e.stage=e.official?'qual':'bracket';
  if(!e.official)e.entries.forEach((t,i)=>t.seed=i+1);
  schedule(e,bank);return
 }
 check(key&&now>=e.start,'რეგისტრაცია ჯერ არ დაწყებულა');
 if(a==='test'||a==='testAnswer'){
  check(e.official&&e.approved.includes(key));
  let t=e.tests[key];
  if(a==='test'){
   check(!t);e.testDeck ||=questions(20,bank);
   e.tests[key]={name:user.name,n:0,score:0,until:now+300000,done:false}
  }else{
   check(t&&!t.done&&t.until>now&&t.n===b.n&&[0,1,2,3].includes(b.i));
   const q=e.testDeck[t.n++];if(q.order[b.i]===bank[q.i].correct)t.score++;
   if(t.n===20)t.done=true
  }return
 }
 if(a==='withdraw'){check(mine?.members[0].key===key);e.entries=e.entries.filter(x=>x!==mine);return}
 check(a==='register'&&!mine&&e.entries.length<(e.official?6:4));
 const group=e.type==='team';
 if(group)check(team&&team.members[0].key===key&&team.members.length>=3,'კაპიტანს სჭირდება 3–5 წევრი');
 const members=group?team.members:[user];
 check(members.every(p=>!entrant(e,p.key)));
 if(e.official)check(members.every(p=>e.approved.includes(p.key)&&e.tests[p.key]?.done&&e.tests[p.key].score>=15),'ყველა წევრს სჭირდება დადასტურება და 15/20');
 e.entries.push({id:id(),team:group?team.id:null,name:group?team.name:user.name,members:structuredClone(members),wins:0,loss:0,points:0,time:0})
}
module.exports={fresh,mutate,tick,entrant,member,find,lock,leagues};
