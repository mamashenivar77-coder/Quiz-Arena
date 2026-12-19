const socket=io();
const $=id=>document.getElementById(id);
let role=null,room=null,hostKey=null,playerId=null,questions=[],current=null,answered=false,profilePhoto=null,timerTick=null,questionEndsAt=null,eliminatedAnswers=new Set(),homeAccountState=null,authUser=null,googleClientId="";
const PROFILE_KEY="qa_profile_v2";


function show(id){["home","hostSetup","playerSetup","game"].forEach(x=>$(x).classList.toggle("hidden",x!==id));$("homeAccount").classList.toggle("hidden",id!=="home"||!authUser)}
function toast(msg){$("toast").textContent=msg;$("toast").classList.remove("hidden");setTimeout(()=>$ ("toast").classList.add("hidden"),2600)}
function avatarMarkup(value){if(typeof value==="string"&&value.startsWith("data:image/"))return `<span class="player-avatar" style="background-image:url('${value}')"></span>`;return `<span class="player-avatar">${esc(value||"🎮")}</span>`}
function getProfile(){try{return JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}")}catch{return {}}}
function saveProfile(){const p={name:$("playerName").value.trim(),avatar:profilePhoto||$("avatarChoice").value};localStorage.setItem(PROFILE_KEY,JSON.stringify(p));return p}
function updateProfilePreview(){const name=$("playerName").value.trim()||"მოთამაშე";$ ("profilePreviewName").textContent=name;const preview=$("avatarPreview");if(profilePhoto){preview.textContent="";preview.style.backgroundImage=`url('${profilePhoto}')`}else{preview.style.backgroundImage="";preview.textContent=$("avatarChoice").value}document.querySelectorAll(".avatar-option").forEach(b=>b.classList.toggle("selected",!profilePhoto&&b.dataset.avatar===$("avatarChoice").value))}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function setHostResume(){if(!room||!hostKey)return;localStorage.setItem("qa_host_"+room,hostKey);localStorage.setItem("qa_last_host",room)}
$("hostBtn").onclick=()=>show("hostSetup");$("playerBtn").onclick=()=>{if(!authUser){toast("არენაში შესვლამდე გაიარე Google ავტორიზაცია.");$("authPanel").scrollIntoView({behavior:"smooth",block:"center"});return;}show("playerSetup")};
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show("home"));
const saved=getProfile();if(saved.name)$("playerName").value=saved.name;if(saved.avatar){if(saved.avatar.startsWith?.("data:image/"))profilePhoto=saved.avatar;else if(document.querySelector(`.avatar-option[data-avatar="${CSS.escape(saved.avatar)}"]`))$("avatarChoice").value=saved.avatar;else $("avatarChoice").value="🦊"}updateProfilePreview();
$("playerName").addEventListener("input",updateProfilePreview);document.querySelectorAll(".avatar-option").forEach(b=>b.onclick=()=>{$("avatarChoice").value=b.dataset.avatar;profilePhoto=null;$("avatarFile").value="";updateProfilePreview()});
$("saveHomeProfile").onclick=()=>{const p=saveProfile();if(!p.name){toast("შეიყვანე მოთამაშის სახელი.");return}updateProfilePreview();toast("პროფილი შენახულია!")};
$("avatarFile").onchange=()=>{const f=$("avatarFile").files[0];if(!f)return;if(!f.type.startsWith("image/")){toast("აირჩიე სურათის ფაილი.");return}if(f.size>500000){toast("ფოტო 500 KB-ზე ნაკლები უნდა იყოს.");$("avatarFile").value="";return}const reader=new FileReader();reader.onload=()=>{profilePhoto=reader.result;updateProfilePreview()};reader.readAsDataURL(f)};
$("createRoom").onclick=()=>{role="host";socket.emit("host:create",{name:$("hostName").value.trim()})};
$("joinRoom").onclick=()=>{role="player";const p=saveProfile();socket.emit("player:join",{code:$("roomCode").value.trim().toUpperCase(),name:p.name,avatar:p.avatar})};
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(room);toast("ოთახის კოდი დაკოპირდა!")}catch{toast("კოდი: "+room)}};
socket.on("host:created",d=>{room=d.code;hostKey=d.hostKey;setHostResume();enterGame(d.room)});
socket.on("host:resumed",d=>{role="host";enterGame(d.room)});
socket.on("player:joined",d=>{playerId=d.id;enterGame(d.room);if(d.dailyReward)toast("🎁 ყოველდღიური ჯილდო: +"+d.dailyReward+" მონეტა!")});
function enterGame(data){room=data.code;questions=data.questions;show("game");$("roomCodeView").textContent=room;$("roomTitle").textContent="ოთახი "+room;$("roleLabel").textContent=role==="host"?"HOST CONTROL PANEL":"PLAYER ARENA";$("hostView").classList.toggle("hidden",role!=="host");$("playerView").classList.toggle("hidden",role!=="player");if(role==="player")$("playerGreeting").textContent="მოგესალმები, "+(getProfile().name||$("playerName").value)+"!";render(data)}
socket.on("room:update",data=>{questions=data.questions;render(data)});
function render(data){
  const ranked=[...data.players].sort((a,b)=>b.score-a.score||((a.answerCount?a.answerTimeTotal/a.answerCount:Infinity)-(b.answerCount?b.answerTimeTotal/b.answerCount:Infinity))||a.name.localeCompare(b.name));
  const rankById=new Map();
  let lastScore=null,lastRank=0;
  ranked.forEach((p,i)=>{if(p.score!==lastScore)lastRank=i+1;rankById.set(p.id,lastRank);lastScore=p.score;});
  if(role==="host"){
    $("playerCount").textContent=ranked.length+" მოთამაშე";
    $("leaderboard").innerHTML=ranked.length?ranked.map((p,i)=>leaderboardRow(p,i,false,rankById.get(p.id))).join(""):`<p class="muted">მოთამაშეები ჯერ არ შემოსულან. გაუზიარე მეგობრებს ოთახის კოდი.</p>`;
    renderBoard(data);
    renderHostControls(data);
    if(data.phase==="announcing"&&!data.paused)startTopicCountdown(data.announcementEndsAt,questions[data.current]?.category,questions[data.current]?.points,data.mystery);
    if(data.phase==="announcing"&&data.paused&&topicInterval){clearInterval(topicInterval);topicInterval=null;}
    if(data.current!==null&&data.phase==="question"&&!data.paused){$("hostQuestion").textContent="მიმდინარე კითხვა: "+questions[data.current]?.question+" · პასუხები: "+data.submitted+"/"+data.total;questionEndsAt=data.questionEndsAt||questionEndsAt;startCountdown();$("revealBtn").classList.remove("hidden");$("nextBtn").classList.add("hidden")}
    else if(data.phase==="announcing"){$("hostQuestion").textContent="თემის გამოცხადება: "+questions[data.current]?.category;$("hostTimer").textContent="კითხვა 5 წამში გამოჩნდება.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.add("hidden")}
    else if(data.phase==="revealed"){stopCountdown();$("hostTimer").textContent="დრო დასრულდა ან პასუხი გაიხსნა.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden")}
    else if(data.phase==="finished"){stopCountdown();$("hostQuestion").textContent="თამაში დასრულებულია. შეგიძლია თავიდან დაიწყო.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.add("hidden")}
    else{stopCountdown();$("hostTimer").textContent="";$("hostQuestion").textContent="აირჩიე კითხვა დაფიდან ან შემთხვევითი კითხვით.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.add("hidden")}
  }else{
    const me=data.players.find(p=>p.id===playerId);
    $("playerLeaderboard").innerHTML=ranked.length?ranked.map((p,i)=>leaderboardRow(p,i,p.id===playerId,rankById.get(p.id))).join(""):`<p class="muted">მოთამაშეები ჯერ არ არიან.</p>`;
    if(data.phase==="question"&&!data.paused){questionEndsAt=data.questionEndsAt||questionEndsAt;startCountdown()}else if(data.paused)stopCountdown();
    if(data.phase==="announcing"&&!data.paused)startTopicCountdown(data.announcementEndsAt,questions[data.current]?.category,questions[data.current]?.points,data.mystery);
    if(data.phase==="announcing"&&data.paused&&topicInterval){clearInterval(topicInterval);topicInterval=null;}
    if(me){const rank=rankById.get(playerId);$("myScore").textContent=me.score+" ქულა";$("myRank").textContent=rank?`შენი ადგილი: #${rank}`:"რეიტინგი —";$("coinBalance").textContent=Number(me.coins||0).toLocaleString("ka-GE");$("homeCoinBalance").textContent=Number(me.coins||0).toLocaleString("ka-GE");renderPowerups(me,data.phase);renderShop(me);$("playerMeta").textContent="🏅 მიღწევები: "+(me.achievements?.length||0)+" · 🔥 საუკეთესო Combo: "+(me.bestCombo||0)+" · ⚡ მიმდინარე Combo: "+(me.combo||0);$("playerGreeting").title="მიღწევები: "+(me.achievements||[]).join(", ")}
  }
}
function renderHostControls(data){
  const paused=!!data.paused,finished=data.phase==="finished";
  $("pauseBtn").textContent=paused?"▶ გაგრძელება":"⏸ შეჩერება";
  $("pauseBtn").disabled=!paused&&!['question','announcing'].includes(data.phase);
  $("skipBtn").disabled=!['question','announcing'].includes(data.phase)||paused;
  $("endBtn").disabled=finished;$("restartBtn").classList.toggle("hidden",!finished);
  $("hostAdminStatus").textContent=paused?"თამაში შეჩერებულია.":finished?"თამაში დასრულებულია — შეგიძლია თავიდან დაიწყო.":"არჩეული თემები: "+(data.matchCategories||[]).join(" · ");
  $("hostPlayerControls").innerHTML=data.players.map(p=>`<div class="host-player-control"><span>${esc(p.name)} · ${p.score} ქ.</span><button data-kick="${p.id}">გაძევება</button><button data-plus="${p.id}">+10</button><button data-minus="${p.id}">−10</button></div>`).join("");
  $("hostPlayerControls").querySelectorAll("[data-kick]").forEach(b=>b.onclick=()=>{if(confirm("ნამდვილად გსურს მოთამაშის გაძევება?"))socket.emit("host:kick",{playerId:b.dataset.kick})});
  $("hostPlayerControls").querySelectorAll("[data-plus]").forEach(b=>b.onclick=()=>socket.emit("host:score",{playerId:b.dataset.plus,delta:10}));
  $("hostPlayerControls").querySelectorAll("[data-minus]").forEach(b=>b.onclick=()=>socket.emit("host:score",{playerId:b.dataset.minus,delta:-10}));
}
function leaderboardRow(p,index,isMe,rank){
  const medal=rank<=3?["🥇","🥈","🥉"][rank-1]:`#${rank}`;
  return `<div class="playerrow ${isMe?"is-me":""}"><div class="player-ident"><b class="score rank-mark">${medal}</b>${avatarMarkup(p.avatar)}<span class="player-name">${esc(p.name)}${isMe?" <small class=\"you-tag\">(შენ)</small>":""} <small class="${p.online?"player-online":"player-offline"}">${p.online?"● ონლაინ":"○ გასულია"}</small></span></div><b class="score">${Number(p.score)||0} ქულა</b></div>`;
}
function renderPowerups(me,phase){
  const box=$("powerups");
  if(!box)return;
  const inQuestion=phase==="question"&&!answered;
  box.classList.toggle("hidden",phase!=="question");
  box.querySelectorAll("[data-power]").forEach(btn=>{
    const type=btn.dataset.power,used=(me.powerupsUsed||[]).includes(type),stock=Number(me.inventory?.[type]||0);
    const allowed=(type==="half"||type==="double")?inQuestion:(type==="steal"?phase!=="revealed"&&!answered:true);
    btn.disabled=used||stock<1||!allowed;
    btn.classList.toggle("used",used);
    const small=btn.querySelector("small");
    if(small)small.textContent=used?"ამ კითხვაზე გამოყენებულია":`მარაგში: ${stock}`;
  });
}
function renderBoard(data){const categories=data.matchCategories||[...new Set(questions.map(q=>q.category))],used=new Set(data.used||[]),levels=[10,20,30,40,50];$("board").innerHTML=categories.map(category=>{const cells=levels.map(points=>{const idx=questions.findIndex(q=>q.category===category&&q.points===points);if(idx<0)return `<button class="tile empty" disabled>—</button>`;const done=used.has(idx);return `<button class="tile ${done?"used":""}" data-q="${idx}" ${done||!(["lobby","revealed"].includes(data.phase))?"disabled":""}>${points}</button>`}).join("");return `<div class="category-column"><div class="category-title">${esc(category)}</div><div class="category-levels">${cells}</div></div>`}).join("");$("board").querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>socket.emit("host:start",{questionId:Number(b.dataset.q),timeLimit:Number($("timeLimit").value)}))}
function stopCountdown(){if(timerTick){clearInterval(timerTick);timerTick=null;}}
function startCountdown(){stopCountdown();if(!questionEndsAt)return;const update=()=>{const left=Math.max(0,Math.ceil((questionEndsAt-Date.now())/1000));if(role==="host")$("hostTimer").textContent="დარჩენილია: "+left+" წმ.";else $("playerTimer").textContent="⏱ "+left+" წმ.";if(left<=0)stopCountdown()};update();timerTick=setInterval(update,250)}
document.querySelectorAll("[data-power]").forEach(b=>b.onclick=()=>{socket.emit("player:powerup",{type:b.dataset.power});b.disabled=true;});
function renderShop(me){
  document.querySelectorAll("[data-stock]").forEach(el=>{el.textContent=Number(me.inventory?.[el.dataset.stock]||0)});
  document.querySelectorAll("[data-buy]").forEach(btn=>{const price={half:30,double:50,shield:40,steal:60}[btn.dataset.buy];btn.disabled=Number(me.coins||0)<price;});
}

function renderAuthState(){
  const loggedIn=!!authUser;
  $("googleSignInButton").classList.toggle("hidden",loggedIn);
  $("authAccount").classList.toggle("hidden",!loggedIn);
  $("homeAccount").classList.toggle("hidden",!loggedIn||!(["home"].includes(currentView())));
  if(loggedIn){$("authUserName").textContent=authUser.name||"მოთამაშე";$("authUserEmail").textContent=authUser.email||"";$("authMessage").textContent="შესული ხარ — შენი ანგარიში დაცულია და პროგრესი შენახულია.";}
  else $("authMessage").textContent=googleClientId?"შედი Google-ით, რათა შენი პროფილი და პროგრესი ყველა მოწყობილობაზე შეგინარჩუნდეს.":"Google ავტორიზაციის გასააქტიურებლად ადმინისტრატორმა ჯერ GOOGLE_CLIENT_ID უნდა დააყენოს.";
  if(!loggedIn&&googleClientId&&window.google?.accounts?.id){google.accounts.id.initialize({client_id:googleClientId,callback:handleGoogleCredential,auto_select:false});$("googleSignInButton").innerHTML="";google.accounts.id.renderButton($("googleSignInButton"),{theme:"filled_black",size:"large",shape:"pill",text:"continue_with",locale:"ka",width:280});}
}
function currentView(){return ["home","hostSetup","playerSetup","game"].find(id=>!$(id).classList.contains("hidden"))||"home";}
async function handleGoogleCredential(response){
  try{
    const result=await fetch("/api/auth/google",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({credential:response.credential})});
    const data=await result.json();if(!result.ok)throw new Error(data.error||"Google-ით შესვლა ვერ მოხერხდა.");
    authUser=data.user;localStorage.setItem(PROFILE_KEY,JSON.stringify({name:data.profile.name,avatar:data.profile.avatar}));
    $("playerName").value=data.profile.name||"";profilePhoto=data.profile.avatar?.startsWith("data:image/")?data.profile.avatar:null;if(document.querySelector(`.avatar-option[data-avatar="${CSS.escape(data.profile.avatar||"🦊")}"]`))$("avatarChoice").value=data.profile.avatar;updateProfilePreview();
    renderAuthState();socket.disconnect();socket.connect();toast("Google ანგარიშით წარმატებით შეხვედით!");
  }catch(error){toast(error.message||"ავტორიზაცია ვერ მოხერხდა.");}
}
async function restoreGoogleSession(){
  try{const response=await fetch("/api/auth/config");const config=await response.json();googleClientId=config.googleClientId||"";}catch{}
  try{const response=await fetch("/api/auth/me");if(response.ok){const data=await response.json();authUser=data.user;profilePhoto=data.profile.avatar?.startsWith("data:image/")?data.profile.avatar:null;$("playerName").value=data.profile.name||"";if(document.querySelector(`.avatar-option[data-avatar="${CSS.escape(data.profile.avatar||"🦊")}"]`))$("avatarChoice").value=data.profile.avatar;updateProfilePreview();socket.emit("player:home");}}
  catch{}
  renderAuthState();
}
$("logoutBtn").onclick=async()=>{await fetch("/api/auth/logout",{method:"POST"});authUser=null;homeAccountState=null;renderAuthState();$("homeAccount").classList.add("hidden");socket.disconnect();socket.connect();toast("ანგარიშიდან გამოხვედი.");};
socket.on("player:authRequired",()=>{authUser=null;renderAuthState();});
window.addEventListener("google-gis-ready",renderAuthState);
window.addEventListener("load",renderAuthState);
restoreGoogleSession();

function renderHomeAccount(account){
  if(!account)return;
  homeAccountState={...(homeAccountState||{}),...account};
  $("homeCoinBalance").textContent=Number(homeAccountState.coins||0).toLocaleString("ka-GE");
  renderShop(homeAccountState);
  $("homeAccountMeta").textContent=`🏅 მიღწევები: ${(homeAccountState.achievements||[]).length} · 🏆 მოგებული არენები: ${homeAccountState.arenasWon||0} · 🎮 ნათამაშები: ${homeAccountState.arenasPlayed||0}`;
  const ranked=homeAccountState.ranked||{rp:0,league:"Bronze",wins:0,losses:0,normalGames:homeAccountState.arenasPlayed||0,requiredGames:5,unlocked:false};
  $("rankedLeague").textContent=String(ranked.league||"Bronze").toUpperCase();
  $("rankedRP").textContent=(Number(ranked.rp)||0)+" RP";
  $("rankedRecord").textContent=(Number(ranked.wins)||0)+" / "+(Number(ranked.losses)||0);
  const played=Math.min(5,Number(ranked.normalGames)||0);
  $("rankedProgressBar").style.width=(played/5*100)+"%";
  $("rankedUnlockText").textContent=ranked.unlocked?"Ranked გახსნილია — მზად ხარ კონკურენტული მატჩებისთვის!":`Ranked-ის გასახსნელად დაასრულე 5 ჩვეულებრივი თამაში. პროგრესი: ${played}/5`;
  $("rankedEnterBtn").disabled=!ranked.unlocked;
  $("rankedEnterBtn").textContent=ranked.unlocked?"⚔️ Ranked მალე ხელმისაწვდომი იქნება":"🔒 Ranked ჯერ ჩაკეტილია";
}
$("shopToggle").onclick=()=>$("shopPanel").classList.toggle("hidden");
$("shopClose").onclick=()=>$("shopPanel").classList.add("hidden");
document.querySelectorAll("[data-buy]").forEach(b=>b.onclick=()=>socket.emit("shop:buy",{type:b.dataset.buy}));
socket.on("shop:result",d=>{toast(d.message);if(d.coins!==undefined)renderHomeAccount({coins:d.coins,inventory:d.inventory});});
socket.on("player:homeAccount",renderHomeAccount);
$("pauseBtn").onclick=()=>socket.emit($("pauseBtn").textContent.includes("გაგრძელება")?"host:resumeGame":"host:pause");
$("skipBtn").onclick=()=>socket.emit("host:skip");
$("endBtn").onclick=()=>{if(confirm("ნამდვილად გსურს თამაშის დასრულება? შედეგები გამოჩნდება და ოთახის თავიდან დაწყებას შეძლებ."))socket.emit("host:end")};
$("restartBtn").onclick=()=>{if(confirm("თავიდან დავიწყოთ? ქულები განულდება და 10 ახალი თემა შეირჩევა."))socket.emit("host:restart")};
$("closeRoomBtn").onclick=()=>{if(confirm("ოთახი მთლიანად დაიხურება. დარწმუნებული ხარ?"))socket.emit("host:close")};
$("ceremonyClose").onclick=()=>$("ceremonyOverlay").classList.add("hidden");
$("revealBtn").onclick=()=>socket.emit("host:reveal");$("nextBtn").onclick=()=>socket.emit("host:next");$("randomBtn").onclick=()=>socket.emit("host:random",{timeLimit:Number($("timeLimit").value)});$("timeLimit").onchange=()=>socket.emit("host:setTimer",{seconds:Number($("timeLimit").value)});
let topicInterval=null;
function startTopicCountdown(startsAt,category,points,mystery){if(!startsAt)return;const overlay=$("topicOverlay");overlay.classList.remove("hidden");$("topicName").textContent=category||"თემა";$("topicPoints").textContent=(Number(points)||0)+" ქულა";$("topicMystery").textContent=mystery?"✨ შესაძლოა საიდუმლო ბონუს კითხვა იყოს!":"მოემზადე შემდეგი კითხვისთვის";if(topicInterval)clearInterval(topicInterval);const tick=()=>{const n=Math.max(0,Math.ceil((startsAt-Date.now())/1000));$("topicCount").textContent=n;if(n<=0){clearInterval(topicInterval);topicInterval=null;}};tick();topicInterval=setInterval(tick,100)}
socket.on("topic:announce",d=>startTopicCountdown(d.startsAt,d.category,d.points,d.mystery));
socket.on("game:paused",()=>{stopCountdown();if(topicInterval){clearInterval(topicInterval);topicInterval=null;}toast("თამაში შეჩერდა წამყვანის მიერ.")});socket.on("game:resumed",()=>toast("თამაში გაგრძელდა."));
socket.on("match:finished",d=>{stopCountdown();$("topicOverlay").classList.add("hidden");$("playerQuestion").textContent="თამაში დასრულდა — იხილე საბოლოო შედეგები!";$("playerAnswers").innerHTML="";$("playerStatus").textContent="ოთახის ხელახლა დაწყებას წამყვანი შეძლებს.";$("ceremonyResults").innerHTML=(d.results||[]).map((p,i)=>`<div class="ceremony-row"><b>${["🥇","🥈","🥉"][i]||("#"+(i+1))}</b><span>${esc(p.name)}</span><strong>${p.score} ქ. <small>+${p.coinsAwarded||0} 🪙</small></strong></div>`).join("");$("ceremonyOverlay").classList.remove("hidden")});
socket.on("match:restarted",()=>{answered=false;current=null;$("ceremonyOverlay").classList.add("hidden");$("topicOverlay").classList.add("hidden");$("playerQuestion").textContent="ახალი თამაში იწყება — დაელოდე პირველ კითხვას.";$("playerAnswers").innerHTML="";$("playerStatus").textContent="";toast("ახალი თამაში დაიწყო! შეირჩა 10 ახალი თემა.")});
socket.on("room:kicked",()=>{alert("წამყვანმა არენიდან გაგაძევა.");location.reload()});socket.on("room:closed",()=>{alert("ოთახი წამყვანმა დახურა.");location.reload()});
socket.on("question:show",d=>{if(topicInterval){clearInterval(topicInterval);topicInterval=null;}$("topicOverlay").classList.add("hidden");current=d.index;answered=false;eliminatedAnswers=new Set();questionEndsAt=d.endsAt||null;if(role==="player")$("powerups").classList.remove("hidden");startCountdown();$("playerTimer").classList.remove("hidden");$("playerQuestion").textContent=d.question.q;$("playerStatus").textContent="აირჩიე პასუხი. პასუხები დამალული დარჩება რაუნდის გახსნამდე.";$("playerResults").innerHTML="";$("playerAnswers").innerHTML=d.question.a.map((a,i)=>`<button class="answer" data-a="${i}"><b>${String.fromCharCode(65+i)}.</b> ${esc(a)}</button>`).join("");$("playerAnswers").querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{if(answered)return;answered=true;b.classList.add("selected");socket.emit("player:answer",{answer:Number(b.dataset.a)});$("playerAnswers").querySelectorAll("button").forEach(x=>x.disabled=true);$("playerStatus").textContent="პასუხი მიღებულია. დაელოდე დანარჩენ მოთამაშეებს."})});
socket.on("powerup:half",d=>{eliminatedAnswers=new Set(d.eliminated||[]);$("playerAnswers").querySelectorAll("[data-a]").forEach(b=>{if(eliminatedAnswers.has(Number(b.dataset.a))){b.disabled=true;b.classList.add("eliminated");b.textContent="— გამორიცხულია";}});toast("50/50 გააქტიურდა!");});
socket.on("powerup:activated",d=>toast(d.message||"Power-up გააქტიურდა!"));
socket.on("powerup:result",d=>toast(d.message));
socket.on("powerup:blocked",d=>toast(d.message));
socket.on("answer:locked",()=>{});
socket.on("question:result",d=>{stopCountdown();$("playerTimer").classList.add("hidden");$("powerups").classList.add("hidden");if(role==="player"){$("playerStatus").textContent="სწორი პასუხია: "+d.correctText;$("playerAnswers").querySelectorAll("button").forEach((b,i)=>{if(i===d.correct)b.classList.add("correct");else if(b.disabled&&!b.classList.contains("eliminated"))b.classList.add("wrong")});const me=d.results.find(x=>x.id===playerId);$("playerResults").innerHTML=me?`<div class="resultrow">${me.correct?"🎉 სწორია!":"❌ არასწორია."} +${me.earned} ქულა${me.doubled?" (×2 Double Points)":""}${me.mystery&&me.correct?" · ✨ Mystery +50":""}${me.comboMultiplier>1?" · 🔥 Combo ×"+me.comboMultiplier:""}${me.unlocked?.length?" · 🏅 ახალი მიღწევა!":""}</div>`:""}if(role==="host"){$("hostQuestion").textContent="სწორი პასუხი: "+d.correctText+" · ქულა: "+d.points;$("revealBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden")}});
socket.on("question:hide",()=>{stopCountdown();$("playerTimer").classList.add("hidden");$("powerups").classList.add("hidden");current=null;answered=false;if(role==="player"){$("playerQuestion").textContent="დაელოდე წამყვანს — შემდეგი კითხვა მალე დაიწყება.";$("playerAnswers").innerHTML="";$("playerStatus").textContent="";$("playerResults").innerHTML=""}});
$("addQuestion").onclick=()=>{const answers=[...document.querySelectorAll(".newAnswer")].map(x=>x.value.trim()).filter(Boolean);socket.emit("host:addQuestion",{category:$("newCategory").value,points:$("newPoints").value,q:$("newQuestion").value,answers,correct:Number($("newCorrect").value)})};
socket.on("question:added",()=>{toast("კითხვა დაემატა!");$("newQuestion").value="";document.querySelectorAll(".newAnswer").forEach(x=>x.value="")});
socket.on("error:message",toast);
// თუ წამყვანი იმავე ბრაუზერში გვერდს განაახლებს, ავტომატურად აღვადგენთ ოთახს.
socket.on("connect",()=>{socket.emit("player:home");if(role==="host"&&room&&hostKey)socket.emit("host:resume",{code:room,hostKey})});
// შენახული წამყვანის სესიის აღდგენა ახალი გვერდის გახსნის შემდეგაც.
(function resumeSavedHost(){const last=localStorage.getItem("qa_last_host");const match=last?"qa_host_"+last:Object.keys(localStorage).find(k=>k.startsWith("qa_host_"));if(match){const code=match.slice("qa_host_".length),key=localStorage.getItem(match);if(code&&key){role="host";room=code;hostKey=key;socket.emit("host:resume",{code,hostKey:key})}}})();

let shopOpened=false;
function revealRequestedShop(){
 if(location.hash!=='#shop'||shopOpened||!authUser||currentView()!=='home')return;
 shopOpened=true;
 requestAnimationFrame(()=>$('shop').scrollIntoView({block:'start'}));
}
socket.on('player:homeAccount',revealRequestedShop);
new MutationObserver(revealRequestedShop).observe($('homeAccount'),{attributes:true,attributeFilter:['class']});
revealRequestedShop();
