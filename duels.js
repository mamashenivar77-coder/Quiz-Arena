const {randomInt,randomBytes}=require('node:crypto');
function shuffle(items){
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
module.exports=function(io,bank,{duration=15000,revealTime=2400,waitTime=300000}={}){
 const rooms=new Map(),ns=io.of('/duel');
 function close(r,reason){
   clearTimeout(r.timer);rooms.delete(r.code);
   for(const s of r.users){s.data.match=null;if(reason)s.emit('ended',reason)}
 }
 function round(r){
   if(r.n===7){close(r);return}
   const item=r.deck[r.n++],order=shuffle([0,1,2,3]);
   r.correct=order.indexOf(item.correct);
   r.picks=[null,null];r.open=true;r.until=Date.now()+duration;
   for(const s of r.users)s.emit('question',{n:r.n,category:item.category,q:item.q,a:order.map(i=>item.a[i]),duration});
   r.timer=setTimeout(()=>reveal(r),duration);
 }
 function reveal(r){
   if(!r.open)return;
   clearTimeout(r.timer);r.open=false;
   const gains=r.picks.map(p=>p?.i===r.correct?100+Math.ceil(p.left/1000):0);
   gains.forEach((v,i)=>r.score[i]+=v);
   for(const s of r.users)s.emit('result',{score:r.score,correct:r.correct,picks:r.picks.map(p=>p?.i??-1),gains,done:r.n===7});
   if(r.n===7)close(r);else r.timer=setTimeout(()=>round(r),revealTime);
 }
 ns.on('connection',s=>{
   let next=0;
   s.on('enter',data=>{
     const fail=msg=>s.emit('notice',msg);
     if(s.data.match)return;
     if(Date.now()<next)return fail('ერთი წამი მოიცადე');
     next=Date.now()+1000;
     const name=String(data?.name||'').trim().slice(0,20);
     if(!name)return fail('შეიყვანე სახელი');
     s.data.nick=name;
     if(data.create===true){
       let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));
       const r={code,users:[s],n:0,score:[0,0]};
       rooms.set(code,r);s.data.match=r;s.emit('waiting',code);
       r.timer=setTimeout(()=>close(r,'მოწვევის ვადა გავიდა'),waitTime);
     }else{
       const r=rooms.get(String(data.code).trim().toUpperCase());
       if(!r||r.users.length!==1)return fail('კოდი არასწორია ან ოთახი დაკავებულია');
       clearTimeout(r.timer);r.users.push(s);s.data.match=r;r.deck=shuffle(bank).slice(0,7);
       r.users.forEach((u,i)=>u.emit('ready',{index:i,names:r.users.map(v=>v.data.nick)}));
       round(r);
     }
   });
   s.on('pick',({i,n}={})=>{
     const r=s.data.match;
     if(!r?.open||r.n!==n||!Number.isInteger(i)||i<0||i>3)return;
     const idx=r.users.indexOf(s),left=r.until-Date.now();
     if(left<=0||r.picks[idx])return;
     r.picks[idx]={i,left};
     r.users[1-idx].emit('locked');
     if(r.picks.every(Boolean))reveal(r);
   });
   s.on('disconnect',()=>{if(s.data.match)close(s.data.match,'მეტოქემ დატოვა დუელი')});
 });
};
