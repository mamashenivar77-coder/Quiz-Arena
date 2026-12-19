(()=>{
let active=false,state,kind='solo',focus='',poll,version=0,busy=false,delta=0,training=false,trial;
const C=(what,label,style='',id='')=>'<button type="button" class="btn '+style+'" data-cup="'+what+'" data-id="'+esc(id)+'">'+label+'</button>';
const box=html=>'<section class="panel">'+html+'</section>';
const dt=x=>new Date(x).toLocaleString('ka-GE',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const labels={open:'რეგისტრაცია',qual:'კვალიფიკაცია',bracket:'ორმაგი ბადე',done:'დასრულდა',closed:'დახურულია'};
const get=(e,id)=>e.entries.find(t=>t.id===id);
const who=(e,id)=>esc(get(e,id)?.name||'—');
const current=()=>state?.events.find(e=>e.id===focus);
const rules='<details><summary>როგორ ტარდება ტურნირი?</summary><p>პირველი მარცხი ქვედა ბადეში გადაგიყვანს, მეორე კი ტურნირიდან გამოგთიშავს. თუ დაუმარცხებელი ფინალისტი აგებს, ტარდება კიდევ ერთი ფინალი.</p><p>თითო კითხვაზე გაქვს 15 წამი. გუნდის თითო წევრი პასუხობს დამოუკიდებლად. ერთი სრულად სწორი რაუნდი 60 ქულაა. გუნდში ქულები სწორი პასუხების წილის მიხედვით ნაწილდება. თანაბარ ქულებზე იგებს უფრო სწრაფი მხარე, ზუსტ ფრეზე ინიშნება დამატებითი კითხვა.</p><p>ოფიციალურ ტურნირზე საჭიროა ორგანიზატორის დასტური, 20-დან 15 სწორი პასუხი 5 წუთში და 5 მატჩიდან მინიმუმ 3 მოგება. შემდეგ ეტაპზე გადადის არაუმეტეს ოთხი საუკეთესო მონაწილე. თანაბარი მოგებებისას ითვლება ქულები, შემდეგ დრო და ბოლოს რეგისტრაციის რიგი. მეგობრულ თასზე ოთხი მონაწილე პირდაპირ ბადეში ხვდება.</p><p>მატჩისას ჩანართიდან გასვლა და ძალიან სწრაფი პასუხები გადამოწმებისთვის აღირიცხება. ავტომატური დისკვალიფიკაცია არ ხდება.</p></details>';
function teamUI(){
 const t=state.team;
 if(!t)return box(title('შენი გუნდი','TEAM HQ')+'<div class="cols"><div><input id="squad" placeholder="გუნდის სახელი" maxlength="24"><div class="faceoptions">'+[0,1,2].map(i=>'<label><input type="radio" name="crest" value="'+i+'" '+(!i?'checked':'')+'>'+pic(i)+'</label>').join('')+'</div>'+C('newTeam','შექმნა','primary')+'</div><div><input id="inviteCode" placeholder="კაპიტნის მოწვევის კოდი">'+C('join','გაწევრიანება')+'</div></div>');
 return box('<div class="row">'+pic(t.logo)+'<h2>'+esc(t.name)+'</h2><b>'+t.members.length+' / 5</b></div><p>მოგება '+t.stats.wins+' · წაგება '+t.stats.losses+' · ტიტული '+t.stats.titles+'</p>'+t.members.map((p,i)=>'<div class="row record"><b>'+esc(p)+'</b>'+(!i?'კაპიტანი':t.captain&&!t.locked?C('kick','გარიცხვა','',i):'წევრი')+'</div>').join('')+(t.locked?'<p>შემადგენლობა ჩაკეტილია ტურნირის დასრულებამდე.</p>':'<div class="actions">'+(t.captain?C('copy','მოწვევის კოპირება','primary')+C('renew','ახალი კოდი'):'')+C('leave','გუნდიდან გასვლა')+'</div>')+ (t.captain&&!t.locked?'<p class="muted">გასვლისას კაპიტანი გახდება შემდეგი წევრი. ბოლო წევრის გასვლით გუნდი დაიშლება.</p>':''))
}
function question(item,pick,n,end,sec){
 return '<div class="row"><b>კითხვა '+(n+1)+'</b><b class="accent" data-end="'+end+'" data-max="'+sec+'"></b></div><div class="meter"><div class="barline"></div></div><div class="question"><b>'+esc(item.q)+'</b></div><div class="choices">'+item.a.map((a,i)=>'<button class="choice '+(pick===i?'selected':'')+'" data-cup="answer" data-id="'+i+'" '+(pick!==undefined?'disabled':'')+'><span>'+('ABCD'[i])+'</span>'+esc(a)+'</button>').join('')+'</div>'+(pick!==undefined?'<p>პასუხი მიღებულია.</p>':'')
}
function renderMatch(e,m){
 const count=get(e,m.a).count+get(e,m.b).count;
 let html='<div class="match"><div class="row"><small>'+m.label+'</small><small>'+m.n+' / '+m.total+'</small></div><div class="row record"><b>'+who(e,m.a)+'</b><span class="strong">'+m.scores.join(' : ')+'</span><b>'+who(e,m.b)+'</b></div>';
 if(!m.at)html+='<div class="row"><span>მზადაა '+m.ready+' / '+count+'</span>'+(m.playing&&!m.self?C('ready','მზად ვარ','primary',m.id):'')+'</div>';
 else if(m.item)html+=question(m.item,m.pick,m.n,m.at+15000,15);
 else if(m.playing)html+='<p class="w">'+(m.previous?'სწორია — '+esc(m.previous)+' · ':'')+'შემდეგი კითხვა <span data-end="'+m.at+'"></span></p>';
 else html+='<p>მატჩი მიმდინარეობს</p>';
 return html+'</div>'
}
function detail(e){
 const t=e.test,cap=e.official?6:4;
 let body='<div class="row">'+C('back','← ტურნირები')+'<span class="pill">'+labels[e.stage]+'</span></div><h2>'+esc(e.name)+'</h2>';
 if(!training&&e.prizes.some(Boolean))body+='<p>'+esc(e.sponsor)+' · '+e.prizes.map((x,i)=>x?(i+1)+'. '+esc(x):'').filter(Boolean).join(' · ')+'</p>';
 if(training)body+='<p class="mark">სავარჯიშო · დანარჩენი მონაწილეები ბოტები არიან.</p>';
 if(e.stage==='open'){
  body+='<p>'+dt(e.start)+' – '+dt(e.end)+' · '+e.entries.length+'/'+cap+'</p>';
  if(!state.signed)body+='<a href="/arena.html" class="btn primary wide">Google-ით შესვლა</a>';
  else if(e.mine)body+='<p class="w">რეგისტრაცია მიღებულია. დაელოდე ორგანიზატორის სტარტს.</p>'+(e.canWithdraw?C('withdraw','რეგისტრაციის გაუქმება'):'');
  else if(e.start>Date.now()+delta)body+='<p>რეგისტრაცია ჯერ არ დაწყებულა.</p>';
  else if(e.official&&!e.verified)body+=e.requested?'<p>განაცხადი განიხილება</p>':'<input id="school" maxlength="60" placeholder="სასწავლებელი ან გუნდის დასახელება">'+C('request','დადასტურების მოთხოვნა','primary');
  else if(e.official&&!t)body+=C('test','ტესტის დაწყება · 5 წუთი','primary wide');
  else if(t&&!t.done)body+=question(t.item,undefined,t.n,t.until,300);
  else if(t&&t.score<15)body+='<p>შედეგი '+t.score+'/20 · საჭიროა 15.</p>';
  else body+=(t?'<p>შედეგი '+t.score+'/20</p>':'')+(cap===e.entries.length?'<p>ადგილები შეივსო</p>':C('register',kind==='solo'?'მონაწილეობა':'გუნდის რეგისტრაცია','primary wide'));
 }else if(e.stage==='done')body+='<div class="tile">'+title('ჩემპიონი · '+who(e,e.winner),'CHAMPION')+e.podium.map((x,i)=>'<p>'+(i+1)+'. '+who(e,x)+' '+esc(e.prizes[i]||'')+'</p>').join('')+'</div>';
 else if(e.stage==='closed')body+='<p>'+esc(e.reason)+'</p>';
 else body+=e.matches.slice().sort((a,b)=>Number(b.playing)-Number(a.playing)).map(m=>renderMatch(e,m)).join('');
 body+='<div class="cols"><div><h3>მონაწილეები</h3>'+e.entries.map(a=>'<div class="record row"><b class="'+(e.mine===a.id?'accent':'')+'">'+esc(a.name)+'</b><small>'+(e.stage==='qual'?a.wins+' მოგება':a.loss===2?'გამოეთიშა':a.loss+' წაგება')+'</small></div>').join('')+'</div><div><h3>შედეგები</h3>'+e.history.slice().reverse().map(h=>'<div class="record"><small>'+h.label+'</small><p>'+who(e,h.a)+' '+h.scores.join(' : ')+' '+who(e,h.b)+'</p><b class="w">✓ '+who(e,h.winner)+'</b></div>').join('')+'</div></div>';
 if(e.review)body+='<p>ორგანიზატორი · '+esc(e.review)+'</p>';
 if(!training&&e.mine&&e.stage!=='open')body+='<details><summary>შედეგის გასაჩივრება</summary><input id="appealText" maxlength="240" placeholder="აღწერე შემთხვევა">'+C('appeal','გაგზავნა')+'</details>';
 return box(body+rules)
}
function render(){
 const e=current(),team=kind==='team';
 if(e){stage.innerHTML='<div class="hub">'+detail(e)+'</div>';countdown();return}
 const list=state?.events.filter(e=>e.type===kind)||[];
 stage.innerHTML='<div class="hub"><div class="actions">'+C('solo','სოლო',team?'':'chosen')+C('team','გუნდური',team?'chosen':'')+(!offline?'<a class="btn" href="/arena.html">Classic Arena</a>':'')+'</div><div class="lobby '+(team?'team':'')+'">'+title(team?'გუნდური ტურნირები':'სოლო ტურნირები',team?'SQUADS / 03–05':'SOLO / 01')+'<p>'+(team?'შექმენი გუნდი ან შემოუერთდი კოდით. ქულები ყველა წევრის პასუხით ითვლება.':'შენი ბედი შენს პასუხებზეა. ერთი წაგების შემდეგ კიდევ გაქვს ფინალში გასვლის შანსი.')+'</p><div class="actions">'+C('trial','სავარჯიშო თასი ბოტებთან','primary')+'</div></div>'+
 (offline?box('<p>დემო · ითამაშე სრული სავარჯიშო ბადე. გუნდების მართვა და ადამიანებთან შეჯიბრი სერვერულ ვერსიაშია.</p>'+rules):
 (!state?box('<p>ტურნირების ჩატვირთვა…</p>'):
 (state.error?box('<p class="err">'+esc(state.error)+'</p>'+C('reload','განახლება')):(!state.signed?box('<p>მონაწილეობისთვის შედი Classic Arena-ში Google-ით, შემდეგ დაბრუნდი ტურნირებში.</p><a class="btn wide" href="/arena.html">შესვლა</a>'):team?teamUI():'')+
 '<div class="row"><h2>ტურნირების კალენდარი</h2>'+C('reload','განახლება')+'</div>'+ (list.map(e=>box('<div class="row"><small>'+esc(e.league)+' · '+(e.official?'კვალიფიკაციით':'მეგობრული')+'</small><b class="accent">'+labels[e.stage]+'</b></div><h2>'+esc(e.name)+'</h2><p>'+dt(e.start)+' – '+dt(e.end)+'</p><p>'+esc(e.sponsor)+' '+esc(e.prizes.filter(Boolean).join(' · '))+'</p>'+C('view','გახსნა · '+e.entries.length+'/'+(e.official?6:4),'wide',e.id))).join('')||box('<p>ორგანიზატორს ტურნირი ჯერ არ გამოუქვეყნებია.</p>'))+rules)))+'</div>'
}
function countdown(){
 if(!active)return;
 document.querySelectorAll('[data-end]').forEach(el=>{
 const seconds=Math.max(0,(Number(el.dataset.end)-Date.now()-delta)/1000);el.textContent=Math.ceil(seconds)+' წმ';
 const meter=el.parentElement.nextElementSibling?.querySelector('.barline');
 if(meter)meter.style.width=Math.min(100,100*seconds/Number(el.dataset.max))+'%'
 })
}
setInterval(countdown,200);
function arm(){
 clearTimeout(poll);
 if(!active||training||!focus)return;
 poll=setTimeout(()=>{if(!busy&&document.activeElement?.tagName!=='INPUT')request();else arm()},current()?.matches.length?750:4000)
}
async function request(body){
 if(training)return practice(body);
 const v=version;
 if(body)busy=true;
 try{
 const res=await fetch('/api/cups',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,id:focus})}:{cache:'no-store'});
 const d=await res.json();
 if(!active||v!==version||(!body&&busy))return;
 if(!res.ok){if(body)notify(d.error);else{state={error:d.error,events:[]};render()}return}
 delta=d.now-Date.now();
 const changed=JSON.stringify(state?.events)!==JSON.stringify(d.events);
 state=d;if(changed||body||!focus)render()
 }catch{if(active&&v===version)notify('კავშირი ვერ დამყარდა')}
 finally{if(v===version){if(body)busy=false;arm()}}
}
function stop(){active=false;version++;clearTimeout(poll);busy=false;training=false;trial=null}
function open(k='solo'){reset();active=true;kind=k;tab('cups');focus='';state=null;render();if(!offline)request()}
window.stopHub=stop;window.cupHub=open;
document.addEventListener('visibilitychange',()=>{if(!active||training||!document.hidden)return;const m=current()?.matches.find(m=>m.playing&&m.at);if(m||(current()?.test&&!current().test.done))fetch('/api/cups',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({id:focus,action:'flag',match:m?.id})}).catch(()=>{})});
stage.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-cup]');if(!el||busy)return;
 const a=el.dataset.cup,id=el.dataset.id;
 if(['solo','team'].includes(a))return open(a);
 if(a==='trial')return practice();
 if(a==='view'){version++;focus=id;render();window.scrollTo(0,0);arm();return}
 if(a==='back')return open(kind);
 if(a==='reload')return request();
 if(a==='copy')return copy(state.team.code);
 if(['leave','withdraw','kick','renew'].includes(a)&&!confirm('ადასტურებ მოქმედებას?'))return;
 const b={action:a};
 if(a==='newTeam'){b.name=$('squad').value;b.logo=Number(document.querySelector('[name=crest]:checked').value)}
 if(a==='join')b.code=$('inviteCode').value;
 if(a==='kick')b.index=Number(id);
 if(a==='ready')b.match=id;
 if(a==='request')b.school=$('school').value;
 if(a==='appeal')b.text=$('appealText').value;
 if(a==='answer'){
  const e=current(),m=e.matches.find(m=>m.playing);
  if(m){b.match=m.id;b.n=m.n}else{b.action='testAnswer';b.n=e.test.n}
  b.i=Number(id)
 }
 request(b)
});
function practice(action){
 if(!action){
  version++;training=true;focus='trial';delta=0;clearTimeout(poll);
  const entries=(kind==='solo'?['შენ','რიკო','კირა','ნოქსი']:['შენი გუნდი','ფენიქსი','მგლები','ქარიშხალი']).map((name,i)=>({name,id:'p'+i,loss:0,count:kind==='team'?3:1}));
  trial={id:focus,name:kind==='team'?'გუნდური · შენ და ორი ბოტი':'სოლო · სავარჯიშო თასი',stage:'bracket',mine:'p0',entries,history:[],matches:[],prizes:[],removed:[],deck:build(3)};
  state={events:[trial]};window.scrollTo(0,0);return advance()
 }
 const m=trial.matches[0];if(!m||busy)return;
 if(action.action==='ready'){m.self=true;m.ready++;return newQuestion()}
 if(action.action!=='answer')return;
 clearTimeout(poll);busy=true;m.pick=action.i;
 const correct=m.item.correct,side=m.a==='p0'?0:1;
 for(let i=0;i<2;i++){
  const n=kind==='team'?3:1;
  for(let j=0;j<n;j++){
   const ok=i===side&&!j?action.i===correct:Math.random()<(i===side?.55:.48);
   if(ok)m.scores[i]+=60/n
  }
 }
 render();const buttons=stage.querySelectorAll('.choice');
 buttons[correct].classList.add('yes');if(action.i>=0&&action.i!==correct)buttons[action.i].classList.add('no');
 fx(action.i===correct?'tap':'hit');
 poll=setTimeout(()=>{
  busy=false;m.n++;
  if(m.n>=m.total&&m.scores[0]!==m.scores[1]){
   resolveTrial(m,m.scores[0]>m.scores[1]?m.a:m.b);advance()
  }else{
   if(m.n>=m.total)m.total++;
   newQuestion()
  }
 },1100)
}
function newQuestion(){
 const m=trial.matches[0];m.item=trial.deck.pop()||build(3)[0];m.at=Date.now();delete m.pick;
 render();poll=setTimeout(()=>practice({action:'answer',i:-1}),15000)
}
function resolveTrial(m,winner){
 const loser=get(trial,m.a===winner?m.b:m.a);
 if(++loser.loss===2)trial.removed.push(loser.id);
 trial.history.push({label:m.label,a:m.a,b:m.b,winner,scores:m.scores});trial.matches=[]
}
function advance(){
 const e=trial;
 while(true){
  const up=e.entries.filter(a=>!a.loss),low=e.entries.filter(a=>a.loss===1);
  if(up.length+low.length===1){
   e.winner=(up[0]||low[0]).id;e.podium=[e.winner,...e.removed.reverse()].slice(0,3);e.stage='done';render();if(e.winner===e.mine)celebrate();return
  }
  let pair,label;
  if(up.length===4){pair=[up[0],up[3]];label='ზედა ბადე A'}
  else if(up.length===3){pair=up.filter(x=>!e.history.some(h=>h.winner===x.id));label='ზედა ბადე B'}
  else if(up.length+low.length===2){pair=up.concat(low);label=up.length?'დიდი ფინალი':'გადამწყვეტი ფინალი'}
  else if(low.length===2){pair=low;label='ქვედა ბადე'}
  else{pair=up;label='ზედა ბადის ფინალი'}
  const m={a:pair[0].id,b:pair[1].id,label,id:'demo',n:0,total:3,scores:[0,0],ready:kind==='solo'?1:5,playing:true};
  if([m.a,m.b].includes(e.mine)){e.matches=[m];render();return}
  const first=Math.random()<.5;m.scores=first?[120,60]:[60,120];resolveTrial(m,first?m.a:m.b)
 }
}
const q=new URLSearchParams(location.search).get('cups');
if(q==='solo'||q==='team')open(q)
})();
