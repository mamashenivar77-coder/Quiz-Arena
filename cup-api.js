'use strict';
const {fresh,mutate,tick,entrant,member,find,lock}=require('./cups');
const fs=require('node:fs/promises'),path=require('node:path');
const file=path.join(__dirname,'data','cups.json');
function present(s,key,admin,bank,now){
 const team=member(s,key);
 const stats={wins:0,losses:0,titles:0};
 if(team)for(const e of s.events){
  const t=e.entries.find(x=>x.team===team.id);if(!t)continue;
  if(e.winner===t.id)stats.titles++;
  for(const h of e.history)if([h.a,h.b].includes(t.id))stats[h.winner===t.id?'wins':'losses']++
 }
 const question=q=>({q:bank[q.i].q,a:q.order.map(i=>bank[q.i].a[i])});
 return {now,signed:!!key,admin,
 team:team&&{stats,name:team.name,logo:team.logo,captain:team.members[0].key===key,code:team.members[0].key===key?team.code:null,locked:lock(s,team),members:team.members.map(p=>p.name)},
 events:s.events.map(e=>{
  const {tests,approved,requests,log,testDeck,entries,matches,history,...rest}=e;
  const mine=entrant(e,key),test=tests[key];
  const lookup=k=>entries.flatMap(x=>x.members).find(x=>x.key===k)?.name||tests[k]?.name||'სისტემა';
  return {...rest,mine:mine?.id,canWithdraw:mine?.members[0].key===key&&!!key,
   verified:approved.includes(key),requested:requests.some(x=>x.key===key),
   requests:admin?requests.map(({key,...r})=>r):undefined,
   log:admin?log.map(l=>({name:lookup(l.key),time:l.time,text:l.text})):undefined,
   test:test&&{...test,item:!test.done?question(testDeck[test.n]):null},
   entries:entries.map(({members,...a})=>({...a,count:members.length})),
   history:history.map(({used,answers,...h})=>({...h,audit:admin?answers.map(r=>({q:bank[r.q].q,rows:r.answers.map(x=>({name:lookup(x.key),ok:x.option===bank[r.q].correct,ms:x.ms}))})):undefined})),
   matches:matches.map(m=>{
    const playing=!!mine&&[m.a,m.b].includes(mine.id);
    return {id:m.id,label:m.label,a:m.a,b:m.b,n:m.n,total:m.deck.length,scores:m.scores,at:m.at,
      ready:m.ready.length,self:m.ready.includes(key),playing,pick:m.picks[key]?.i,
      item:playing&&m.at&&now>=m.at&&now<m.at+15000?question(m.deck[m.n]):null,
      previous:playing&&m.n&&m.at>now?bank[m.deck[m.n-1].i].a[bank[m.deck[m.n-1].i].correct]:null}
   })
  }
 })}
}
module.exports=function(app,bank,session,adminFrom,players,cloud){
 let state=null,revision=0,tail=Promise.resolve();
 async function remote(data){
  const url=process.env.SUPABASE_URL.trim().replace(/\/$/,'')+'/rest/v1/qa_cups?id=eq.1'+(data?'&revision=eq.'+revision:'');
  const res=await fetch(url,{method:data?'PATCH':'GET',signal:AbortSignal.timeout(7000),redirect:'error',
   headers:{apikey:process.env.SUPABASE_SECRET_KEY.trim(),'Content-Type':'application/json',Prefer:'return=representation'},
   body:data?JSON.stringify({revision:revision+1,state:data}):undefined});
  if(!res.ok)throw Error('qa_cups unavailable');
  const [row]=await res.json();if(!row)throw Error('revision mismatch');
  revision=row.revision;return row.state
 }
 async function load(){
  if(cloud)return remote();
  try{return JSON.parse(await fs.readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;return fresh()}
 }
 async function save(next){
  if(cloud)return remote(next);
  await fs.mkdir(path.dirname(file),{recursive:true});
  await fs.writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});await fs.rename(file+'.tmp',file);return next
 }
 async function handle(req,res,admin){
  res.set('Cache-Control','no-store');
  try{
   const auth=session(req.headers.cookie),key=admin?null:auth?.playerKey;
   const user=key?{key,name:players().get(key)?.name||auth.name||'მოთამაშე'}:null;
   state ||=await load();
   const now=Date.now();
   const due=state.events.some(e=>!['closed','done'].includes(e.stage)&&(now>=e.end||e.matches.some(m=>m.at&&now>=m.at+15000)||Object.values(e.tests).some(t=>!t.done&&now>=t.until)));
   if(due){
    const next=structuredClone(state);for(const e of next.events)tick(e,bank,now);
    state=await save(next)
   }
   if(req.method==='POST'){
    if(!req.is('application/json')||!req.body?.action)return res.sendStatus(400);
    if(!admin&&!key)return res.sendStatus(401);
    const next=structuredClone(state);mutate(next,user,admin,req.body,bank,Date.now());state=await save(next)
   }
   res.json(present(state,key,admin,bank,Date.now()))
  }catch(err){
   if(err.status===400)return res.status(400).json({error:err.message});
   state=null;res.status(503).json({error:'ტურნირების ბაზა მიუწვდომელია. შეამოწმე cups.sql და კავშირი.'})
  }
 }
 for(const admin of [false,true]){
  const route=admin?'/api/admin/cups':'/api/cups';
  const queue=(req,res)=>{
   if(admin&&adminFrom(req)?.role!=='owner')return res.sendStatus(403);
   tail=tail.then(()=>handle(req,res,admin)).catch(()=>{if(!res.headersSent)res.sendStatus(500)})
  };
  app.get(route,queue);app.post(route,queue)
 }
};
