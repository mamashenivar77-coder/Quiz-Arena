'use strict';
const $=id=>document.getElementById(id),stage=$('stage'),modal=$('modal'),offline=typeof io!=='function';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data={name:'',sound:true,history:[],xp:0,bests:{},runs:0};
try{Object.assign(data,JSON.parse(localStorage.getItem('qa_eclipse3')||'{}'))}catch{}
function save(){try{localStorage.setItem('qa_eclipse3',JSON.stringify(data))}catch{}}
const paths={
 play:'M6 4 20 12 6 20Z',users:'M14 21v-2a6 6 0 0 0-12 0v2M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 8M17 15q5 1 5 6',
 arrow:'M4 12h16m-7-7 7 7-7 7',sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',crown:'M2 6l5 5 5-8 5 8 5-5-3 12H5ZM6 21h12',book:'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14'};
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" fill="'+(id==='play'?'currentColor':'none')+'"><path d="'+paths[id]+'"/></svg>';
const btn=(action,label,cls='')=>'<button class="btn '+cls+'" data-do="'+action+'">'+label+'</button>';
const pic=i=>'<span class="avatar" style="--pos:'+i*50+'%"></span>';
const names=['რიკო','კირა','ნოქსი'],modes=['დღის გამოწვევა','დროის რბოლა','ბოსთან ბრძოლა','დუელი','ონლაინ დუელი','ორი მოთამაშე','პენალტები'];
const themes=['#dcafff','#79e6ff','#ff9390'],meta=['DAILY','BLITZ','BOSS'],sub=['7 კითხვა · ერთი ცდა','60 წამი · სწრაფი პასუხები','3 სიცოცხლე · 6 დარტყმა'];
const date=()=>new Date(Date.now()+14400000).toISOString().slice(0,10);
let game=null,link=null,clock=0,wait=0,toastTimer,audio,account='';
function notify(t){$('note').textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('note').textContent='',3000)}
function fx(kind){
 if(!data.sound)return;
 try{
  audio ||=new AudioContext();audio.resume();
  const len=kind==='hit'?.22:.09,buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*len),audio.sampleRate),v=buffer.getChannelData(0);
  let low=0;for(let i=0;i<v.length;i++){low=low*.88+(Math.random()-.5)*.12;v[i]=(kind==='hit'?low*2:(Math.random()-.5)*.09)*(1-i/v.length)**4}
  const src=audio.createBufferSource();src.buffer=buffer;src.connect(audio.destination);src.start()
 }catch{}
}
function topbar(){
 $('sfx').innerHTML=icon(data.sound?'sound':'mute');$('sfx').setAttribute('aria-pressed',String(data.sound));
 $('profile').innerHTML=pic(0)+'<b>LV. '+(1+Math.floor(data.xp/500))+'</b>'
}
function dialog(html){$('content').innerHTML=html;modal.showModal()}
function title(t,sub='QUIZ ARENA'){return '<div class="eyebrow">'+sub+'</div><h2>'+t+'</h2>'}
function clearTimers(){clearInterval(clock);clearTimeout(wait)}
function reset(){window.stopHub?.();clearTimers();if(link){link.removeAllListeners();link.disconnect();link=null}game=null;modal.close();window.scrollTo(0,0)}
function tab(t){document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.do===t))}
function home(){
 reset();tab('home');topbar();
 stage.innerHTML=`<section class="hero"><div><div class="chip">ECLIPSE &nbsp; / &nbsp; 01</div>
 <h1>არენის <em>დუელი</em></h1><p>აირჩიე მეტოქე და აჯობე შვიდ რაუნდში.</p>
 <div class="actions">${btn('rivals',icon('play')+' თამაში','primary')}${btn('friends',icon('users')+' მეგობართან')}</div></div><span class="mini">KIRA &nbsp; / &nbsp; FOX</span></section> 
 <div class="lanes">
 <button class="lane" data-do="soloCup">${icon('crown')}<span><b>სოლო ტურნირები</b><small>1 × 1 &nbsp; · &nbsp; ინდივიდუალური ბადე</small></span>${icon('arrow')}</button>
 <button class="lane team" data-do="teamCup">${icon('users')}<span><b>გუნდური ტურნირები</b><small>3–5 წევრი &nbsp; · &nbsp; კაპიტანი და გუნდი</small></span>${icon('arrow')}</button>
 <button class="lane classic" data-do="${offline?'couch':'classic'}">${icon('bolt')}<span><b>${offline?'ორი მოთამაშე':'Classic Arena'}</b><small>${offline?'ერთი ეკრანი':'ძველი არენა · წამყვანი და მაღაზია'}</small></span>${icon('arrow')}</button></div>
 <div class="row section"><h2>რეჟიმები</h2><span class="small">საუკეთესო სერია &nbsp; <b class="accent">×${data.streak||0}</b></span></div>
 <div class="grid">${meta.map((name,i)=>`<button class="card" style="--pos:${i*50}%;--tint:${themes[i]}" data-do="mode${i}"><span class="mini">${name}</span><b>${modes[i]}</b><small>${i===0&&data.daily===date()?'დღევანდელი ცდა დასრულდა':sub[i]}</small><span class="go">${icon('arrow')}</span></button>`).join('')}</div>
 <button class="stat penalty" data-do="soccer">${icon('bolt')}<div><b>პენალტების სერია</b><small>5 დარტყმა · დაუმიზნე კუთხეს და აჯობე მეკარეს</small></div><span>${icon('arrow')}</span></button>
 <div class="row foot"><span>QUIZ ARENA &nbsp; / &nbsp; 4.0</span><span>${offline?'OFFLINE EDITION':'ECLIPSE EDITION'}</span></div>`;
 for(let i=0;i<28;i++){const s=document.createElement('i');s.className='spark';s.style.cssText='left:'+Math.random()*94+'%;animation-delay:-'+Math.random()*7+'s;animation-duration:'+(4+Math.random()*4)+'s';document.querySelector('.hero').append(s)}
}
function rivals(){dialog(title('აირჩიე მეტოქე','DUEL / 01')+'<p>კომპიუტერული მეტოქეები · 15 წამი კითხვაზე. სწორი პასუხი გაძლევს 100 ქულას და თითო ქულას დარჩენილი წამისთვის.</p>'+names.map((n,i)=>'<button class="bot" data-do="bot'+i+'">'+pic(i)+'<div><b>'+n+'</b><small>'+['მარტივი','საშუალო','რთული'][i]+'</small></div>'+icon('arrow')+'</button>').join(''))}
function intro(i){
 const done=i===0&&data.daily===date();
 const help=['ყველას ერთი და იგივე 7 კითხვა აქვს. თითოეულზე გაქვს 15 წამი. ცდა დაწყებისთანავე ჩაითვლება ამ ბრაუზერში. განახლება თბილისის დროით შუაღამეს.','უპასუხე რაც შეიძლება მეტ კითხვას 60 წამში. ყოველი სწორი პასუხი გაძლევს 100 ქულას. შეცდომა 3 წამს გაკლებს.','6 სწორი პასუხი ბოსს ამარცხებს. შეცდომა ან დროის ამოწურვა ერთ სიცოცხლეს გაკლებს. ყოველ კითხვაზე 12 წამი გაქვს.'][i];
 dialog('<div class="poster" style="--pos:'+50*i+'%"></div>'+title(modes[i],meta[i])+'<p>'+(done?'დღევანდელი ცდა უკვე გამოიყენე. ხვალ ახალი კითხვები დაგხვდება.':help)+'</p>'+btn(done?'stats':'go'+i,done?'რეკორდები':'დაწყება '+icon('play'),'primary wide'))
}
function friends(){
 reset();tab('friends');
 stage.innerHTML='<section class="panel">'+title('მეგობრებთან თამაში','MULTIPLAYER')+
 (offline?'<p>ამ დემოში ორი მოთამაშე ერთ ეკრანზე თამაშობს. ონლაინ დუელი და კლასიკური ოთახები პროექტის სერვერულ ვერსიაშია.</p>':'<p>ონლაინ დუელი · 7 კითხვა · 15 წამი თითოეულზე. შექმენი ოთახი და გაუზიარე მეგობარს კოდი. სწორი პასუხი 100 ქულას გაძლევს, დარჩენილი ყოველი წამი კი კიდევ ერთს.</p><input id="nick" placeholder="შენი სახელი" maxlength="20" aria-label="შენი სახელი" value="'+esc(data.name||account)+'">'+btn('create','დუელის შექმნა','primary wide')+'<div class="row"><input id="pin" aria-label="ოთახის კოდი" maxlength="6" placeholder="6-ნიშნა კოდი"><button class="btn" style="margin-top:14px" data-do="join">შესვლა</button></div><p id="msg" role="status"></p>')+
 btn('couch','ორი მოთამაშე ერთ ეკრანზე','wide')+(offline?'':btn('classic','კლასიკური არენა წამყვანით','wide'))+btn('home','← მთავარი','wide')+'</section>'
}
function profile(){dialog(title(esc(data.name||account||'სტუმარი'),'ARCADE · LV. '+(1+Math.floor(data.xp/500)))+
 '<p>არკადის ქულები და რეკორდები ამ ბრაუზერში ინახება. ისინი მონეტებსა და Ranked ქულებზე არ მოქმედებს.</p><div class="track"><div style="width:'+data.xp%500/5+'%;height:100%"></div></div><small>'+data.xp%500+' / 500 XP</small><input maxlength="20" id="alias" placeholder="სახელი არკადისთვის" value="'+esc(data.name||account)+'">'+btn('saveName','შენახვა','primary wide')+(offline?'':btn('classic','Google პროფილი და მაღაზია','wide')))}
function stats(){
 reset();tab('stats');
 stage.innerHTML='<section class="panel">'+title('ჩემი რეკორდები','ARCADE · '+data.xp+' XP')+'<p>ამ ბრაუზერში დასრულებული თამაშები · '+data.runs+'</p>'+modes.map((m,i)=>'<div class="row record"><b>'+m+'</b><span>'+(data.bests[i]??'—')+'</span></div>').join('')+'<h2>ბოლო თამაშები</h2>'+(data.history.map(h=>'<div class="row record"><small>'+esc(h.date)+'</small><b>'+modes[h.mode]+'</b><span>'+h.score+'</span></div>').join('')||'<p>დაასრულე პირველი თამაში.</p>')+btn('home','← მთავარი','wide')+'</section>'
}
function shuffle(a,r=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function build(mode){
 let seed=Number(date().replaceAll('-',''));
 const rand=mode===0?()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296):Math.random;
 const items=shuffle(arcadeBank,rand),deck=[];
 while(items.length){
  const seen=new Set();
  for(let i=items.length-1;i>=0;i--){
   const item=items[i];if(seen.has(item.category))continue;
   seen.add(item.category);items.splice(i,1);
   const order=shuffle([0,1,2,3],rand);
   deck.push({...item,a:order.map(j=>item.a[j]),correct:order.indexOf(item.correct)})
  }
 }
 return deck
}
function base(mode){return {mode,score:[0,0],n:0,combo:0,best:0,review:[],hits:0,lives:3,open:false,turn:0,labels:[data.name||account||'შენ','მეტოქე']}}
function start(mode,bot=1){
 if(mode===0&&data.daily===date())return intro(0);
 reset();tab('home');const g=game=base(mode);
 if(mode===0){data.daily=date();save()}
 g.deck=build(mode);g.bot=bot;g.labels[1]=names[bot];
 if(mode===5)g.labels=['მოთამაშე 1','მოთამაშე 2'];
 if(mode===1)g.end=Date.now()+60000;
 next()
}
function next(){
 const g=game;
 if(g.mode===5){
  g.turn=g.n%2;
  stage.innerHTML='<div class="panel result">'+title(g.labels[g.turn],'რაუნდი '+(1+Math.floor(g.n/2))+' / 5')+'<p>გადაეცი ეკრანი შემდეგ მოთამაშეს. პასუხისთვის 15 წამი გაქვს.</p>'+btn('turn','მზად ვარ','primary wide')+'</div>';return
 }
 askLocal()
}
function askLocal(){
 const g=game;
 if(g.mode===1&&Date.now()>=g.end)return finish();
 const q=g.deck[g.n++];g.correct=q.correct;
 g.until=g.mode===1?g.end:Date.now()+(g.mode===2?12000:15000);
 if(g.mode===3){
  g.botTime=1+Math.floor(Math.random()*8)+(2-g.bot)*2;
  g.botCorrect=Math.random()<[.38,.65,.88][g.bot];
 }
 question(q)
}
function fighter(i){const g=game;return '<div class="fighter">'+pic(i?g.bot??2:0)+'<div><small>'+esc(g.labels[i])+'</small><b>'+g.score[i]+'</b></div></div>'}
function scores(){
 const g=game;
 return g.mode>=3?fighter(0)+'<span class="vs">VS</span>'+fighter(1):'<b>'+g.score[0]+' ქულა</b>'+(g.mode===2?'<b style="color:#ff7e83">'+'♥ '.repeat(g.lives)+' · ბოსი '+(6-g.hits)+'/6</b>':'<b class="accent">×'+g.combo+' სერია</b>')
}
function question(q){
 clearTimers();const g=game;g.item=q;g.open=true;g.pick=-1;
 stage.innerHTML=`<section class="battle"><div class="top"><button data-do="exit">← გასვლა</button><b>${modes[g.mode]}</b><span class="pill">${g.n}${g.mode===5?' / 10':[0,3,4].includes(g.mode)?' / 7':''}</span></div>
 <div class="panel"><div class="versus" id="scores">${scores()}</div>
 <div class="row"><span class="accent">${esc(q.category)}</span><b id="time"></b></div><div class="track"><div id="meter"></div></div>
 <div class="question"><b>${esc(q.q)}</b></div>
 <div class="choices">${q.a.map((a,i)=>'<button class="choice" data-do="pick'+i+'"><span>'+('ABCD'[i])+'</span>'+esc(a)+'</button>').join('')}</div>
 <div class="feedback" role="status"><span id="verdict">${g.mode===5?g.labels[g.turn]:'აირჩიე პასუხი · 1 – 4'}</span><span id="other"></span></div></div></section>`;
 function tick(){
  const left=Math.max(0,g.until-Date.now());
  $('time').textContent=Math.ceil(left/1000)+' წმ';
  $('meter').style.transform='scaleX('+left/(g.mode===1?60000:g.mode===2?12000:15000)+')';
  if(g.mode===3&&left<=15000-g.botTime*1000)$('other').textContent='მეტოქემ უპასუხა';
  if(!left){
    clearInterval(clock);
    if(g.mode===4){lock();$('verdict').textContent='დრო ამოიწურა'}
    else pick(-1)
  }
 }
 clock=setInterval(tick,70);tick()
}
function lock(){game.open=false;document.querySelectorAll('.choice').forEach(b=>b.disabled=true)}
function pick(i){
 const g=game;if(!g?.open)return;
 const left=Math.max(0,Math.ceil((g.until-Date.now())/1000));if(!left)i=-1;
 g.pick=i;lock();
 if(g.mode===4){
  if(i>=0){document.querySelectorAll('.choice')[i].classList.add('selected');link.emit('pick',{n:g.n,i})}
  $('verdict').textContent='ველოდებით შედეგს…';return
 }
 if(g.mode===5)g.combo=0;
 let points=i===g.correct?100+(g.mode===1?0:left):0;
 g.score[g.turn]+=points;
 if(g.mode===3)g.score[1]+=g.botCorrect?115-g.botTime:0;
 if(!points&&g.mode===2)g.lives--;
 if(!points&&g.mode===1)g.end-=3000;
 reveal(points,g.mode===3?g.botCorrect?'მეტოქე +'+(115-g.botTime):'მეტოქე +0':'');
 const done=g.n>=g.deck.length||([0,3].includes(g.mode)&&g.n===7)||(g.mode===5&&g.n===10)||(g.mode===2&&(!g.lives||g.hits===6))||(g.mode===1&&Date.now()>=g.end);
 wait=setTimeout(done?finish:next,g.mode===1?630:1900)
}
function reveal(points,other){
 const g=game;clearInterval(clock);lock();
 const buttons=document.querySelectorAll('.choice');buttons[g.correct].classList.add('yes');
 if(points){g.hits++;g.combo++;g.best=Math.max(g.best,g.combo)}
 else{g.combo=0;if(g.pick>=0)buttons[g.pick].classList.add('no')}
 fx(points?'tap':'hit');
 g.review.push({q:g.item.q,correct:g.item.a[g.correct],right:!!points});
 $('scores').innerHTML=scores();
 $('verdict').textContent=points?'სწორია! +'+points:g.pick===-1?'დრო ამოიწურა':g.mode===1?'−3 წამი':'არასწორია';
 $('other').textContent=other|| (points&&g.combo>=2?'×'+g.combo+' სერია':'')
}
function finish(){modal.close();
 clearTimers();const g=game;g.finished=true;g.open=false;
 const dual=g.mode>=3,score=g.score[g.turn],own=g.mode===5?Math.max(...g.score):score;
 const win=dual?score>g.score[1-g.turn]:g.mode===2?g.hits===6:g.hits>=Math.ceil(g.n/2);
 const verdict=g.mode===5?(g.score[0]===g.score[1]?'ფრეა!':g.labels[Number(g.score[1]>g.score[0])]+' იგებს!'):dual?(win?'გაიმარჯვე!':score===g.score[1-g.turn]?'ფრეა!':'მეტოქემ მოიგო'):g.mode===2?(win?'ბოსი დამარცხდა!':'სიცოცხლე ამოიწურა'):g.hits===g.n?'უშეცდომოდ!':'თამაში დასრულდა';
 const xp=g.hits*10+(win&&g.mode!==5?25:0);
 data.xp+=xp;data.runs++;data.streak=Math.max(data.streak||0,g.best);data.bests[g.mode]=Math.max(data.bests[g.mode]||0,own);
 data.history.unshift({mode:g.mode,date:date(),score:own});data.history.length=Math.min(10,data.history.length);save();topbar();
 stage.innerHTML='<div class="panel result">'+title(verdict,modes[g.mode])+'<strong>'+(dual?g.score.join(' : '):score)+'</strong><p>'+(dual?g.labels.map(esc).join(' · ')+'<br>':'')+g.hits+' / '+g.n+' სწორი · +'+xp+' XP</p><div class="actions">'+(g.mode===0?'':btn('again','კიდევ ერთხელ','primary'))+btn('home','მთავარი')+btn('share','შედეგის კოპირება')+'</div><div>'+g.review.map(r=>'<div class="review">'+(r.right?'✓ ':'✕ ')+esc(r.q)+'<p>'+esc(r.correct)+'</p></div>').join('')+'</div></div>';
 window.scrollTo(0,0);if(win||g.mode===5)celebrate()
}
function celebrate(){for(let i=0;i<58;i++){const p=document.createElement('i');p.className='conf';p.style.cssText='left:'+Math.random()*95+'%;background:'+['#ff9447','#53efdd','#ffd658','#b58cff'][i%4]+';animation-delay:'+Math.random()+'s';document.body.append(p);setTimeout(()=>p.remove(),3200)}}
function connect(create){
 const name=$('nick').value.trim(),code=$('pin').value.trim().toUpperCase();
 if(!name||(!create&&!/^[A-F0-9]{6}$/.test(code))){$('msg').textContent='შეამოწმე სახელი და კოდი';return}
 data.name=name;save();$('msg').textContent='დაკავშირება…';
 if(link){link.removeAllListeners();link.disconnect()}
 const s=link=io('/duel',{reconnection:false,forceNew:true});
 const fail=msg=>{friends();$('msg').textContent=msg};
 s.on('connect',()=>s.emit('enter',{name,code,create}));
 s.on('connect_error',()=>fail('სერვერთან კავშირი ვერ დამყარდა'));
 s.on('disconnect',()=>{if(!game?.finished)fail('კავშირი გაწყდა')});
 s.on('notice',fail);s.on('ended',fail);
 s.on('waiting',code=>{
  stage.innerHTML='<div class="panel result">'+title('მოიწვიე მეგობარი','1 VS 1')+'<p>გაუზიარე კოდი ან ბმული. თამაში ავტომატურად დაიწყება, როცა მეგობარი შემოვა.</p><div class="id" id="code">'+esc(code)+'</div><p>კოდი მოქმედებს 5 წუთი</p>'+btn('invite','ბმულის კოპირება','primary wide')+btn('friends','გაუქმება','wide')+'</div>'
 });
 s.on('ready',d=>{game=base(4);game.turn=d.index;game.labels=d.names;modal.close()});
 s.on('question',q=>{game.n=q.n;game.until=Date.now()+q.duration;question(q)});
 s.on('locked',()=>{$('other').textContent='მეტოქემ უპასუხა'});
 s.on('result',r=>{
  const g=game;g.score=r.score;g.correct=r.correct;g.pick=r.picks[g.turn];
  reveal(r.gains[g.turn],'მეტოქე +'+r.gains[1-g.turn]);
  if(r.done){s.removeAllListeners();s.disconnect();link=null;wait=setTimeout(finish,1900)}
 })
}
async function copy(text){try{await navigator.clipboard.writeText(text);notify('დაკოპირდა')}catch{prompt('დააკოპირე',text)}}
function handle(a){
 if(!a)return;
 const g=game;
 if(g&&!g.finished&&['friends','home','profile','stats','exit','cups'].includes(a)){
  if(g.mode===4&&a==='profile')return;
  dialog(title('დატოვებ თამაშს?')+'<p>დაუმთავრებელი შედეგი დაიკარგება. დრო არ ჩერდება.</p>'+btn('close','გაგრძელება','wide primary')+btn('leave','გასვლა','wide'));return
 }
 if(a==='shoot')return g?.fire?.();
 if(a.startsWith('pick'))return pick(+a.at(-1));
 fx('tap');
 if(a.startsWith('bot'))return start(3,+a.at(-1));
 if(a.startsWith('mode'))return intro(+a.at(-1));
 if(/^go\d$/.test(a))return start(+a.at(-1));
 const actions={soloCup:()=>window.cupHub('solo'),teamCup:()=>window.cupHub('team'),cups:()=>window.cupHub(),soccer,home,friends,stats,profile,rivals,leave:home,close:()=>modal.close(),classic:()=>location.assign('/arena.html'),
 create:()=>connect(true),join:()=>connect(false),turn:askLocal,
 couch:()=>dialog(title('ერთი ეკრანი · ორი მოთამაშე')+'<p>ეკრანი მონაცვლეობით გადაეცით ერთმანეთს. თითოეულს 5 განსხვავებული კითხვა შეხვდება. სწორი პასუხი 100 ქულაა, დარჩენილი ყოველი წამი კიდევ ერთ ქულას გაძლევს.</p>'+btn('go5','დაწყება','wide primary')),
 saveName:()=>{data.name=$('alias').value.trim();save();modal.close();topbar();notify('სახელი შენახულია')},
 invite:()=>copy(location.origin+'/?duel='+$('code').textContent),
 share:()=>copy('QUIZ ARENA · '+modes[g.mode]+' · '+(g.mode>=3?g.score.join(' : '):g.score[0])+' · '+g.hits+'/'+g.n+' ✓'),
 again:()=>g.mode===4?friends():start(g.mode,g.bot)};
 actions[a]?.()
}
document.addEventListener('click',e=>handle(e.target.closest('[data-do]')?.dataset.do));
document.addEventListener('keydown',e=>{if(game?.mode===6&&!game.finished&&!modal.open&&e.code==="Space"){e.preventDefault();if(!e.repeat)game.fire();return}if(!modal.open&&!e.repeat&&game?.open&&/^[1-4]$/.test(e.key))pick(+e.key-1)});
$('sfx').onclick=()=>{data.sound=!data.sound;topbar();save();fx('tap')};
home();
if(!offline){
 const pin=new URLSearchParams(location.search).get('duel');if(pin&&/^[A-F0-9]{6}$/.test(pin)){friends();$('pin').value=pin;history.replaceState(null,'','/')}
}

// Five shots. Horizontal reticle sweeps the goal, vertical drift changes the height.
function soccer(){
 reset();tab('home');
 const g=game=base(6);g.shots=[];g.flight=null;
 stage.innerHTML='<div class="pitch"><div class="top"><button data-do="exit">← გასვლა</button><b>პენალტები</b><span class="pill">5 დარტყმა</span></div><div class="row"><span class="dots" id="dots">○○○○○</span><b id="goal">0 / 5</b></div><canvas width="1080" height="720" id="field" aria-label="კარი და მოძრავი სამიზნე"></canvas><p id="tip" role="status">როცა სამიზნე სასურველ ადგილას იქნება, დააჭირე დარტყმას ან Space-ს.</p>'+btn('shoot','დარტყმა '+icon('bolt'),'primary')+'</div>';
 const canvas=$('field'),c=canvas.getContext('2d'),W=1080;
 const startTime=performance.now();
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const circle=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill()};
 const line=(x,y,x2,y2,w,color)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()};
 const bg=document.createElement('canvas');bg.width=W;bg.height=720;
 const sky=c.createLinearGradient(0,0,0,390);sky.addColorStop(0,'#0a1024');sky.addColorStop(1,'#206582');rect(0,0,W,400,sky);
 for(let i=0;i<2400;i++)circle(Math.random()*W,90+Math.random()*234,Math.random()*2.4,['#628ea5','#53e8fc','#fead61','#121d38'][i%4]);
 for(let i=0;i<4;i++){
  const x=80+i*310;const light=c.createRadialGradient(x,70,1,x,70,180);
  light.addColorStop(0,'#e7ffff');light.addColorStop(.2,'#68daff77');light.addColorStop(1,'#62baff00');
  rect(x-180,-110,360,360,light);
  for(let k=0;k<18;k++)circle(x-40+k%9*10,61+Math.floor(k/9)*11,4,'white')
 }
 rect(0,304,W,48,'#10172e');c.fillStyle='#72f4ce';c.font='italic bold 23px Arial';for(let x=5;x<W;x+=220)c.fillText('QUIZ ARENA',x,337);
 for(let j=0;j<9;j++)rect(0,352+j*45,W,45,j%2?'#117856':'#136a53');
 rect(0,387,W,5,'#c2ffde');rect(0,498,W,6,'#bce2ce');rect(160,144,760,246,'#02162a99');
 for(let x=160;x<=920;x+=19)line(x,142,x,389,1,'#d2f5ff55');
 for(let y=142;y<390;y+=19)line(160,y,920,y,1,'#d2f5ff55');
 rect(151,134,15,260,'white');rect(914,134,15,260,'white');rect(151,133,778,15,'white');
 bg.getContext('2d').drawImage(canvas,0,0);
 function keeper(x,y,tilt){
  c.save();c.translate(x,y);c.rotate(tilt);c.lineCap='round';
  for(const side of [-1,1]){
   line(side*14,28,side*28,85,21,'#152041');line(side*28,83,side*38,83,14,'#ff913d');
   line(side*19,-24,side*68,-55,17,'#ff8d39');circle(side*70,-57,13,'white')
  }
  rect(-27,-35,54,67,'#ff8230');rect(-27,10,54,21,'#192443');
  circle(0,-60,23,'#1d2536');rect(-18,-63,36,10,'#8afffa');
  c.fillStyle='#19172b';c.font='900 30px Arial';c.fillText('1',-8,0);c.restore()
 }
 function ball(x,y,r,t){
  c.save();c.translate(x,y);c.rotate(t*9);circle(0,0,r,'#f4ffff');circle(0,0,r*.34,'#122038');
  for(let i=0;i<5;i++){c.rotate(2*Math.PI/5);circle(r*.79,0,r*.19,'#152139')}
  c.restore()
 }
 function end(){
  g.finished=true;const xp=g.hits*10;
  data.xp+=xp;data.runs++;data.bests[6]=Math.max(data.bests[6]||0,g.hits);
  data.history.unshift({mode:6,score:g.hits,date:date()});data.history.length=Math.min(10,data.history.length);save();topbar();
  stage.innerHTML='<div class="panel result">'+title(g.hits>=3?'სერია მოიგე!':'სერია დასრულდა','PENALTY')+'<strong>'+g.hits+' / 5</strong><p>+ '+xp+' XP</p><div class="actions">'+btn('soccer','კიდევ ერთხელ','primary')+btn('home','მთავარი')+'</div></div>';
  if(g.hits>=3)celebrate()
 }
 g.fire=()=>{
  if(g.flight||!g.target||game!==g||g.finished||modal.open)return;
  const [x,y]=g.target;
  const kx=540+Math.max(-277,Math.min(277,(x-540)*.52+(Math.random()-.5)*270));
  const ky=248+Math.random()*85;
  g.flight={x,y,kx,ky,start:performance.now(),scored:x>181&&x<899&&y>163&&y<375&&Math.hypot((x-kx)*.85,y-ky)>84};
  fx('hit');$('tip').textContent='…'
 };
 canvas.onclick=g.fire;
 function draw(now){
  if(game!==g||g.finished)return;
  const time=(now-startTime)/1000,shot=g.flight,t=shot?Math.min(1,(now-shot.start)/610):0;
  c.drawImage(bg,0,0);
  const dive=Math.max(0,(t-.16)/.84);
  keeper(540+(shot?shot.kx-540:0)*dive,300+Math.sin(time*6)*4+(shot?shot.ky-300:0)*dive,shot?(shot.kx-540)/265*dive:0);
  if(!shot){
   const x=540+396*Math.sin(time*(1.55+g.shots.length*.19)),y=271+109*Math.sin(time*2.8);
   g.target=[x,y];circle(x,y,24,'#ff913d66');c.strokeStyle='white';c.lineWidth=4;c.stroke();line(x-34,y,x+34,y,3,'white');line(x,y-34,x,y+34,3,'white')
  }
  const x=540+(shot?shot.x-540:0)*t,y=606+(shot?shot.y-606:0)*t-320*t*(1-t);
  circle(x,650-260*t,36-24*t,'#061c2544');ball(x,y,43-29*t,t);
  if(shot&&t>=1){
   if(!shot.checked){
    shot.checked=true;if(shot.scored)g.hits++;g.shots.push(shot.scored);
    $('dots').textContent=g.shots.map(v=>v?'●':'×').join('')+'○'.repeat(5-g.shots.length);$('goal').textContent=g.hits+' / 5';
    $('tip').textContent=shot.scored?'გოლი!':(shot.x<=181||shot.x>=899||shot.y<=163||shot.y>=375?'კარს ააცილე':'მეკარემ აიღო!');
    fx(shot.scored?'tap':'hit')
   }
   if(now-shot.start>1580){
    if(g.shots.length===5){modal.close();end();return}
    g.flight=null;g.target=null;$('tip').textContent='დაუმიზნე და დაარტყი!'
   }
  }
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
}
