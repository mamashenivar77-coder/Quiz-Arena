(()=>{
 const button=$('identity'),market=$('market');
 let user=null,loading=null,started=false;
 const live='https://quiz-arena-b0id.onrender.com/';
 function session(d){
  user=d;account=d?.profile?.name||'';
  button.textContent=account||'Google-ით შესვლა';
  button.title=account?'ანგარიში · '+account:'Google-ით შესვლა';
  if($('nick')&&!$('nick').value)$('nick').value=account;
 }
 async function restore(){
  if(offline)return;
  try{
   const res=await fetch('/api/auth/me',{cache:'no-store'});
   if(res.ok)session(await res.json());else if(res.status===401)session(null)
  }catch{}
 }
 const initial=restore();
 window.addEventListener('pageshow',ev=>{if(ev.persisted)restore()});
 function google(){
  if(window.google?.accounts?.id)return Promise.resolve();
  if(!loading)loading=new Promise((ok,fail)=>{
   const s=document.createElement('script');
   const timer=setTimeout(()=>{s.remove();fail()},10000);
   s.src='https://accounts.google.com/gsi/client';
   s.onload=()=>{clearTimeout(timer);ok()};
   s.onerror=()=>{clearTimeout(timer);s.remove();fail()};
   document.head.append(s)
  }).catch(()=>{loading=null;throw Error('Google ვერ ჩაიტვირთა. შეამოწმე ინტერნეტი და ხელახლა სცადე.')});
  return loading
 }
 let destination='';
 async function signedIn({credential}){
  try{
   const r=await fetch('/api/auth/google',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({credential})});
   const d=await r.json();if(!r.ok)throw Error(d.error||'შესვლა ვერ მოხერხდა');
   session(d);modal.close();
   if(destination==='shop')location.assign('/arena.html#shop');
   else{notify('მოგესალმებით, '+account+'!');if(stage.querySelector('.hub'))window.cupHub(stage.querySelector('.lobby.team')?'team':'solo')}
  }catch(e){if($('loginHint'))$('loginHint').textContent=e.message;else notify(e.message)}
 }
 async function open(dest){
  if(game&&!game.finished||$('code')||stage.querySelector('.match,.hub .choices')){notify('ჯერ დაასრულე თამაში ან დატოვე ოთახი');return}
  destination=dest;
  if(offline){
   dialog(title(dest==='shop'?'მაღაზია':'Google-ით შესვლა','OFFLINE DEMO')+'<p>ანგარიში და მონეტები ონლაინ თამაშშია ხელმისაწვდომი. ეს ფაილი ოფლაინ დემოა.</p><a class="btn primary wide" href="'+live+'" target="_blank" rel="noopener noreferrer">ონლაინ თამაშის გახსნა ↗</a>');return
  }
  await initial;
  if(user&&dest==='shop'){location.assign('/arena.html#shop');return}
  if(user){
   dialog(title(esc(account),'GOOGLE')+'<p>'+esc(user.user.email)+'<br>მონეტები · '+Number(user.profile.coins||0)+'</p><a class="btn primary wide" href="/arena.html#shop">მაღაზია</a><a href="/arena.html" class="btn wide">კლასიკური პროფილი</a><button id="signout" class="btn wide">ანგარიშიდან გასვლა</button>');
   $('signout').onclick=async()=>{
    try{
     const r=await fetch('/api/auth/logout',{method:'POST'});if(!r.ok)throw Error();
     window.google?.accounts?.id?.disableAutoSelect?.();session(null);home();notify('ანგარიშიდან გამოხვედი')
    }catch{notify('გასვლა ვერ მოხერხდა')}
   };return
  }
  dialog(title('Google-ით შესვლა',dest==='shop'?'ARENA SHOP':'QUIZ ARENA')+'<p id="loginHint" role="status">'+(dest==='shop'?'შესვლის შემდეგ მაღაზია გაიხსნება.':'შედი ტურნირებში მონაწილეობისა და კლასიკური ანგარიშის სამართავად.')+'</p><div id="gis"></div>');
  const el=$('gis'),hint=$('loginHint');
  try{
   const config=await (await fetch('/api/auth/config')).json();
   if(!config.googleClientId)throw Error('სერვერზე GOOGLE_CLIENT_ID ჯერ არ არის მითითებული.');
   await google();if(!el.isConnected||!modal.open)return;
   if(!started){window.google.accounts.id.initialize({client_id:config.googleClientId,callback:signedIn,auto_select:false});started=true}
   window.google.accounts.id.renderButton(el,{type:'standard',theme:'filled_black',size:'large',shape:'pill',width:Math.min(310,el.clientWidth)})
  }catch(e){hint.textContent=e.message||'შესვლა ვერ მოხერხდა'}
 }
 button.onclick=()=>open('account');market.onclick=()=>open('shop');
})();
