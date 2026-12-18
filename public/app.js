const socket=io();
const $=id=>document.getElementById(id);
let role=null,room=null,hostKey=null,playerId=null,questions=[],current=null,answered=false,profilePhoto=null,timerTick=null,questionEndsAt=null,eliminatedAnswers=new Set();
const PROFILE_KEY="qa_profile_v2";
const PLAYER_KEY="qa_player_identity_v1";
function getPlayerKey(){let key=localStorage.getItem(PLAYER_KEY);if(!key){key=(crypto.randomUUID?crypto.randomUUID():"qa"+Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2));localStorage.setItem(PLAYER_KEY,key)}return key;}
function show(id){["home","hostSetup","playerSetup","game"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function toast(msg){$("toast").textContent=msg;$("toast").classList.remove("hidden");setTimeout(()=>$ ("toast").classList.add("hidden"),2600)}
function avatarMarkup(value){if(typeof value==="string"&&value.startsWith("data:image/"))return `<span class="player-avatar" style="background-image:url('${value}')"></span>`;return `<span class="player-avatar">${esc(value||"🎮")}</span>`}
function getProfile(){try{return JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}")}catch{return {}}}
function saveProfile(){const p={name:$("playerName").value.trim(),avatar:profilePhoto||$("avatarChoice").value};localStorage.setItem(PROFILE_KEY,JSON.stringify(p));return p}
function updateProfilePreview(){const name=$("playerName").value.trim()||"მოთამაშე";$ ("profilePreviewName").textContent=name;const preview=$("avatarPreview");if(profilePhoto){preview.textContent="";preview.style.backgroundImage=`url('${profilePhoto}')`}else{preview.style.backgroundImage="";preview.textContent=$("avatarChoice").value}}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function setHostResume(){if(!room||!hostKey)return;localStorage.setItem("qa_host_"+room,hostKey);localStorage.setItem("qa_last_host",room)}
$("hostBtn").onclick=()=>show("hostSetup");$("playerBtn").onclick=()=>show("playerSetup");
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show("home"));
const saved=getProfile();if(saved.name)$("playerName").value=saved.name;if(saved.avatar){if(saved.avatar.startsWith?.("data:image/"))profilePhoto=saved.avatar;else $("avatarChoice").value=saved.avatar}updateProfilePreview();
$("playerName").addEventListener("input",updateProfilePreview);$("avatarChoice").onchange=()=>{profilePhoto=null;$("avatarFile").value="";updateProfilePreview()};
$("avatarFile").onchange=()=>{const f=$("avatarFile").files[0];if(!f)return;if(!f.type.startsWith("image/")){toast("აირჩიე სურათის ფაილი.");return}if(f.size>500000){toast("ფოტო 500 KB-ზე ნაკლები უნდა იყოს.");$("avatarFile").value="";return}const reader=new FileReader();reader.onload=()=>{profilePhoto=reader.result;updateProfilePreview()};reader.readAsDataURL(f)};
$("createRoom").onclick=()=>{role="host";socket.emit("host:create",{name:$("hostName").value.trim()})};
$("joinRoom").onclick=()=>{role="player";const p=saveProfile();socket.emit("player:join",{code:$("roomCode").value.trim().toUpperCase(),name:p.name,avatar:p.avatar,playerKey:getPlayerKey()})};
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(room);toast("ოთახის კოდი დაკოპირდა!")}catch{toast("კოდი: "+room)}};
socket.on("host:created",d=>{room=d.code;hostKey=d.hostKey;setHostResume();enterGame(d.room)});
socket.on("host:resumed",d=>{role="host";enterGame(d.room)});
socket.on("player:joined",d=>{playerId=d.id;enterGame(d.room)});
function enterGame(data){room=data.code;questions=data.questions;show("game");$("roomCodeView").textContent=room;$("roomTitle").textContent="ოთახი "+room;$("roleLabel").textContent=role==="host"?"HOST CONTROL PANEL":"PLAYER ARENA";$("hostView").classList.toggle("hidden",role!=="host");$("playerView").classList.toggle("hidden",role!=="player");if(role==="player")$("playerGreeting").textContent="მოგესალმები, "+(getProfile().name||$("playerName").value)+"!";render(data)}
socket.on("room:update",data=>{questions=data.questions;render(data)});
function render(data){
  const ranked=[...data.players].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  const rankById=new Map();
  let lastScore=null,lastRank=0;
  ranked.forEach((p,i)=>{if(p.score!==lastScore)lastRank=i+1;rankById.set(p.id,lastRank);lastScore=p.score;});
  if(role==="host"){
    $("playerCount").textContent=ranked.length+" მოთამაშე";
    $("leaderboard").innerHTML=ranked.length?ranked.map((p,i)=>leaderboardRow(p,i,false,rankById.get(p.id))).join(""):`<p class="muted">მოთამაშეები ჯერ არ შემოსულან. გაუზიარე მეგობრებს ოთახის კოდი.</p>`;
    renderBoard(data);
    if(data.current!==null&&data.phase==="question"){$("hostQuestion").textContent="მიმდინარე კითხვა: "+questions[data.current]?.question+" · პასუხები: "+data.submitted+"/"+data.total;questionEndsAt=data.questionEndsAt||questionEndsAt;startCountdown();$("revealBtn").classList.remove("hidden");$("nextBtn").classList.add("hidden")}
    else if(data.phase==="revealed"){stopCountdown();$("hostTimer").textContent="დრო დასრულდა ან პასუხი გაიხსნა.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden")}
    else{stopCountdown();$("hostTimer").textContent="";$("hostQuestion").textContent="აირჩიე კითხვა დაფიდან ან შემთხვევითი კითხვით.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.add("hidden")}
  }else{
    const me=data.players.find(p=>p.id===playerId);
    $("playerLeaderboard").innerHTML=ranked.length?ranked.map((p,i)=>leaderboardRow(p,i,p.id===playerId,rankById.get(p.id))).join(""):`<p class="muted">მოთამაშეები ჯერ არ არიან.</p>`;
    if(me){const rank=rankById.get(playerId);$("myScore").textContent=me.score+" ქულა";$("myRank").textContent=rank?`შენი ადგილი: #${rank}`:"რეიტინგი —";$("coinBalance").textContent=Number(me.coins||0).toLocaleString("ka-GE");renderPowerups(me,data.phase);renderShop(me)}
  }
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
function renderBoard(data){const categories=[...new Set(questions.map(q=>q.category))],used=new Set(data.used||[]),levels=[10,20,30,40,50];$("board").innerHTML=categories.map(category=>{const cells=levels.map(points=>{const idx=questions.findIndex(q=>q.category===category&&q.points===points);if(idx<0)return `<button class="tile empty" disabled>—</button>`;const done=used.has(idx);return `<button class="tile ${done?"used":""}" data-q="${idx}" ${done||data.phase==="question"?"disabled":""}>${points}</button>`}).join("");return `<div class="category-column"><div class="category-title">${esc(category)}</div><div class="category-levels">${cells}</div></div>`}).join("");$("board").querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>socket.emit("host:start",{questionId:Number(b.dataset.q),timeLimit:Number($("timeLimit").value)}))}
function stopCountdown(){if(timerTick){clearInterval(timerTick);timerTick=null;}}
function startCountdown(){stopCountdown();if(!questionEndsAt)return;const update=()=>{const left=Math.max(0,Math.ceil((questionEndsAt-Date.now())/1000));if(role==="host")$("hostTimer").textContent="დარჩენილია: "+left+" წმ.";else $("playerTimer").textContent="⏱ "+left+" წმ.";if(left<=0)stopCountdown()};update();timerTick=setInterval(update,250)}
document.querySelectorAll("[data-power]").forEach(b=>b.onclick=()=>{socket.emit("player:powerup",{type:b.dataset.power});b.disabled=true;});
function renderShop(me){
  document.querySelectorAll("[data-stock]").forEach(el=>{el.textContent=Number(me.inventory?.[el.dataset.stock]||0)});
  document.querySelectorAll("[data-buy]").forEach(btn=>{const price={half:30,double:50,shield:40,steal:60}[btn.dataset.buy];btn.disabled=Number(me.coins||0)<price;});
}
$("shopToggle").onclick=()=>$("shopPanel").classList.toggle("hidden");
$("shopClose").onclick=()=>$("shopPanel").classList.add("hidden");
document.querySelectorAll("[data-buy]").forEach(b=>b.onclick=()=>socket.emit("shop:buy",{type:b.dataset.buy}));
socket.on("shop:result",d=>toast(d.message));
$("revealBtn").onclick=()=>socket.emit("host:reveal");$("nextBtn").onclick=()=>socket.emit("host:next");$("randomBtn").onclick=()=>socket.emit("host:random",{timeLimit:Number($("timeLimit").value)});
socket.on("question:show",d=>{current=d.index;answered=false;eliminatedAnswers=new Set();questionEndsAt=d.endsAt||null;if(role==="player")$("powerups").classList.remove("hidden");startCountdown();$("playerTimer").classList.remove("hidden");$("playerQuestion").textContent=d.question.q;$("playerStatus").textContent="აირჩიე პასუხი. პასუხები დამალული დარჩება რაუნდის გახსნამდე.";$("playerResults").innerHTML="";$("playerAnswers").innerHTML=d.question.a.map((a,i)=>`<button class="answer" data-a="${i}"><b>${String.fromCharCode(65+i)}.</b> ${esc(a)}</button>`).join("");$("playerAnswers").querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{if(answered)return;answered=true;b.classList.add("selected");socket.emit("player:answer",{answer:Number(b.dataset.a)});$("playerAnswers").querySelectorAll("button").forEach(x=>x.disabled=true);$("playerStatus").textContent="პასუხი მიღებულია. დაელოდე დანარჩენ მოთამაშეებს."})});
socket.on("powerup:half",d=>{eliminatedAnswers=new Set(d.eliminated||[]);$("playerAnswers").querySelectorAll("[data-a]").forEach(b=>{if(eliminatedAnswers.has(Number(b.dataset.a))){b.disabled=true;b.classList.add("eliminated");b.textContent="— გამორიცხულია";}});toast("50/50 გააქტიურდა!");});
socket.on("powerup:activated",d=>toast(d.message||"Power-up გააქტიურდა!"));
socket.on("powerup:result",d=>toast(d.message));
socket.on("powerup:blocked",d=>toast(d.message));
socket.on("answer:locked",()=>{});
socket.on("question:result",d=>{stopCountdown();$("playerTimer").classList.add("hidden");$("powerups").classList.add("hidden");if(role==="player"){$("playerStatus").textContent="სწორი პასუხია: "+d.correctText;$("playerAnswers").querySelectorAll("button").forEach((b,i)=>{if(i===d.correct)b.classList.add("correct");else if(b.disabled&&!b.classList.contains("eliminated"))b.classList.add("wrong")});const me=d.results.find(x=>x.id===playerId);$("playerResults").innerHTML=me?`<div class="resultrow">${me.correct?"🎉 სწორია!":"❌ არასწორია."} +${me.earned} ქულა${me.doubled?" (×2 Double Points)":""}</div>`:""}if(role==="host"){$("hostQuestion").textContent="სწორი პასუხი: "+d.correctText+" · ქულა: "+d.points;$("revealBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden")}});
socket.on("question:hide",()=>{stopCountdown();$("playerTimer").classList.add("hidden");$("powerups").classList.add("hidden");current=null;answered=false;if(role==="player"){$("playerQuestion").textContent="დაელოდე წამყვანს — შემდეგი კითხვა მალე დაიწყება.";$("playerAnswers").innerHTML="";$("playerStatus").textContent="";$("playerResults").innerHTML=""}});
$("addQuestion").onclick=()=>{const answers=[...document.querySelectorAll(".newAnswer")].map(x=>x.value.trim()).filter(Boolean);socket.emit("host:addQuestion",{category:$("newCategory").value,points:$("newPoints").value,q:$("newQuestion").value,answers,correct:Number($("newCorrect").value)})};
socket.on("question:added",()=>{toast("კითხვა დაემატა!");$("newQuestion").value="";document.querySelectorAll(".newAnswer").forEach(x=>x.value="")});
socket.on("error:message",toast);
// თუ წამყვანი იმავე ბრაუზერში გვერდს განაახლებს, ავტომატურად აღვადგენთ ოთახს.
socket.on("connect",()=>{if(role==="host"&&room&&hostKey)socket.emit("host:resume",{code:room,hostKey})});
// შენახული წამყვანის სესიის აღდგენა ახალი გვერდის გახსნის შემდეგაც.
(function resumeSavedHost(){const last=localStorage.getItem("qa_last_host");const match=last?"qa_host_"+last:Object.keys(localStorage).find(k=>k.startsWith("qa_host_"));if(match){const code=match.slice("qa_host_".length),key=localStorage.getItem(match);if(code&&key){role="host";room=code;hostKey=key;socket.emit("host:resume",{code,hostKey:key})}}})();
