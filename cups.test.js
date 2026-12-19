const {test}=require('node:test'),assert=require('assert/strict'),{mutate,fresh,tick}=require('./cups'),bank=require('./questionBank');
function make(type='solo',official=false){
 const s=fresh(),p=Array.from({length:20},(_,i)=>({name:'Player '+i,key:'p'+i}));
 let time=Date.now();
 const run=(action,i,props={})=>mutate(s,p[i],i===-1,{id:s.events[0]?.id,action,...props},bank,time);
 run('create',-1,{type,official,start:time-50,end:time+36000000,league:'Open',name:'Weekend'});
 const e=s.events[0];
 function play(m,win){
  const players=id=>e.entries.find(x=>x.id===id).members;
  const members=[...players(m.a),...players(m.b)].map(u=>p.findIndex(t=>u.key===t.key));
  members.forEach(i=>run('ready',i,{match:m.id}));
  assert.ok(m.at);
  while(e.matches.includes(m)){
   time=m.at+1000;
   for(const i of members){
    const q=m.deck[m.n],idx=q.order.indexOf(bank[q.i].correct);
    const b={match:m.id,n:m.n,i:players(win).some(t=>t.key===p[i].key)?idx:(idx+1)%4};
    run('answer',i,b);assert.throws(()=>run('answer',i,b))
   }
   time=m.at+15001;tick(e,bank,time)
  }
 }
 return {s,p,e,run,play}
}
test('4 solo entrants, lower bracket win forces a reset, podium has 3 distinct players',()=>{
 const {run,e,play}=make();
 for(let i=0;i<4;i++)run('register',i);
 assert.throws(()=>run('register',0));run('start',-1);
 for(let i=0;i<5;i++)play(e.matches[0],e.matches[0].a);
 const m=e.matches[0];assert.equal(m.label,'დიდი ფინალი');play(m,m.b);
 const f=e.matches[0];assert.equal(f.label,'გადამწყვეტი ფინალი');play(f,f.b);
 assert.equal(e.stage,'done');assert.equal(new Set(e.podium).size,3);assert.equal(e.history.length,7)
});
test('3 vs 5 and roster lock',()=>{
 const {s,run,e,play}=make('team');
 let i=0;for(let n of [3,5,3,3]){
  run('newTeam',i,{name:'team'+i});
  for(let j=1;j<n;j++)run('join',i+j,{code:s.teams.at(-1).code});
  run('register',i);assert.throws(()=>run('leave',i));i+=n
 }
 run('start',-1);const m=e.matches[1];play(m,m.a);assert.deepEqual(e.history[0].scores,[420,0])
});
test('Official qualification, 6 approved users, 20 questions each, 5 rounds and top three',()=>{
 const {e,run,play}=make('solo',true);
 for(let i=0;i<6;i++){
  assert.throws(()=>run('register',i));run('request',i);run('approve',-1,{request:e.requests[0].id});run('test',i);
  e.testDeck.forEach((q,n)=>run('testAnswer',i,{n,i:q.order.indexOf(bank[q.i].correct)}));run('register',i)
 }
 run('start',-1);
 while(e.stage==='qual'){
  const m=e.matches[0],ix=id=>e.entries.findIndex(p=>p.id===id);play(m,ix(m.a)<ix(m.b)?m.a:m.b)
 }
 assert.equal(e.history.length,15);assert.equal(e.entries.filter(p=>p.seed).length,3);
 while(e.stage==='bracket'){const m=e.matches[0];play(m,m.a)}
 assert.equal(e.stage,'done')
});
