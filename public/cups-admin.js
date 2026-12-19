const $=id=>document.getElementById(id),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const dt=x=>new Date(x).toLocaleString('ka-GE');
const button=(a,id,t,r='')=>'<button class="btn" data-a="'+a+'" data-e="'+id+'" data-r="'+r+'">'+t+'</button>';
let pending=false;
async function api(body){
 if(pending)return;
 pending=true;
 try{
  const res=await fetch('/api/admin/cups',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
  if(res.status===403)throw Error('შედი Owner ანგარიშით /admin გვერდზე');
  const d=await res.json();if(!res.ok)throw Error(d.error);
  $('create').hidden=false;
  $('status').textContent='ბოლო განახლება · '+dt(d.now);
  $('events').innerHTML=d.events.map(e=>{
   const who=id=>esc(e.entries.find(a=>a.id===id)?.name||'');
   return '<div class="panel"><small>'+e.type+' · '+e.league+' · '+e.stage+'</small><h2>'+esc(e.name)+'</h2><p>'+dt(e.start)+' – '+dt(e.end)+'</p><p>'+esc(e.sponsor)+' · '+esc(e.prizes.join(' / '))+'</p><p>'+e.entries.length+'/'+(e.official?6:4)+' · '+e.entries.map(x=>esc(x.name)).join(', ')+'</p>'+
   e.requests.map(r=>'<div class="row record"><b>'+esc(r.name)+' · '+esc(r.school)+'</b>'+button('approve',e.id,'დადასტურება',r.id)+button('deny',e.id,'უარი',r.id)+'</div>').join('')+
   e.matches.map(m=>'<p>'+m.label+' · '+who(m.a)+' '+m.scores.join(' : ')+' '+who(m.b)+' · მზადაა '+m.ready+'</p>'+(!m.at?'<details><summary>ტექნიკური წაგება</summary><input id="reason'+m.id+'" maxlength="140" placeholder="მიუთითე მიზეზი">'+[m.a,m.b].map(x=>button('forfeit',e.id,'წაგება · '+who(x),m.id+'_'+x)).join('')+'</details>':'')).join('')+
   '<div class="actions">'+(e.stage==='open'?button('start',e.id,'დაწყება'):'')+(!['done','closed'].includes(e.stage)?button('close',e.id,'დახურვა'):'')+'</div>'+
   (!['done','closed'].includes(e.stage)?'<details><summary>ვადის გაგრძელება</summary><input type="datetime-local" id="end'+e.id+'">'+button('extend',e.id,'გაგრძელება')+'</details>':'')+
   (e.winner?'<h3>ჩემპიონი · '+who(e.winner)+'</h3>':'')+
   '<details><summary>მატჩები და პასუხები</summary>'+e.history.map(h=>'<h3>'+who(h.a)+' '+h.scores.join(' : ')+' '+who(h.b)+'</h3>'+h.audit.map(r=>'<div class="tile">'+esc(r.q)+'<p>'+r.rows.map(x=>esc(x.name)+(x.ok?' ✓ ':' × ')+(x.ms??'—')+' ms').join(' · ')+'</p></div>').join('')).join('')+'</details>'+
   '<details><summary>შემოწმება და საჩივრები ('+e.log.length+')</summary>'+e.log.map(l=>'<p>'+dt(l.time)+' · '+esc(l.name)+' · '+esc(l.text)+'</p>').join('')+'<input id="r'+e.id+'" placeholder="საჯარო გადაწყვეტილება" maxlength="200">'+button('review',e.id,'გამოქვეყნება')+'</details></div>'
  }).join('');
  if(body?.action==='create')$('create').reset()
 }catch(e){$('status').textContent=e.message;window.scrollTo(0,0)}finally{pending=false}
}
$('create').onsubmit=ev=>{
 ev.preventDefault();const f=Object.fromEntries(new FormData(ev.target));
 api({...f,action:'create',official:!!f.official,start:Date.parse(f.start),end:Date.parse(f.end),prizes:[f.one,f.two,f.three]})
};
$('refresh').onclick=()=>api();
$('events').onclick=ev=>{
 const {a,e,r}=ev.target.dataset;if(!a)return;
 if(a==='extend')return api({action:a,id:e,end:Date.parse($('end'+e).value)});
 if(a==='forfeit'){
  const [match,loser]=r.split('_');
  if(confirm('ტექნიკური შედეგი შეცვლის ბადეს. ადასტურებ?'))api({action:a,id:e,match,loser,text:$('reason'+match).value});
  return
 }
 if(confirm('ადასტურებ მოქმედებას?'))api({action:a,id:e,request:r,text:$('r'+e).value})
};
api()

function suggestedEnd(){
 const value=$('preset').value,form=$('create').elements;
 if(!value)return;
 const d=form.start.value?new Date(form.start.value):new Date();
 const fmt=x=>new Date(x.getTime()-x.getTimezoneOffset()*60000).toISOString().slice(0,16);
 form.start.value=fmt(d);
 if(value==='month'){
  const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
 }else d.setTime(d.getTime()+Number(value)*86400000);
 form.end.value=fmt(d)
}
$('preset').onchange=suggestedEnd;
$('create').elements.start.onchange=suggestedEnd;
