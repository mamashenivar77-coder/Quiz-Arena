const socket=io();
const $=id=>document.getElementById(id);
let role=null, room=null, hostKey=null, playerId=null, questions=[], current=null, answered=false;
function show(id){["home","hostSetup","playerSetup","game"].forEach(x=>$(x).classList.toggle("hidden",x!==id))}
function toast(msg){$("toast").textContent=msg;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),2600)}
$("hostBtn").onclick=()=>show("hostSetup"); $("playerBtn").onclick=()=>show("playerSetup");
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show("home"));
$("createRoom").onclick=()=>{role="host";socket.emit("host:create",{name:$("hostName").value.trim()})};
$("joinRoom").onclick=()=>{role="player";socket.emit("player:join",{code:$("roomCode").value.trim(),name:$("playerName").value.trim()})};
socket.on("host:created",d=>{room=d.code;hostKey=d.hostKey;localStorage.setItem("qa_host_"+room,hostKey);enterGame(d.room)});
socket.on("host:resumed",d=>enterGame(d.room));
socket.on("player:joined",d=>{playerId=d.id;enterGame(d.room)});
function enterGame(data){room=data.code;questions=data.questions;show("game");$("roomCodeView").textContent=room;$("roomTitle").textContent="ოთახი "+room;$("roleLabel").textContent=role==="host"?"წამყვანის პანელი":"მოთამაშის სივრცე";$("hostView").classList.toggle("hidden",role!=="host");$("playerView").classList.toggle("hidden",role!=="player");if(role==="player")$("playerGreeting").textContent="მოგესალმები, "+$("playerName").value+"!";render(data)}
socket.on("room:update",data=>{questions=data.questions;render(data)});
function render(data){if(role==="host"){let list=[...data.players].sort((a,b)=>b.score-a.score);$("playerCount").textContent=list.length+" მოთამაშე";$("leaderboard").innerHTML=list.length?list.map((p,i)=>`<div class="playerrow"><span>${i+1}. ${esc(p.name)} ${p.online?"":"(გასულია)"}</span><b class="score">${p.score} ქულა</b></div>`).join(""):"<p class='muted'>მოთამაშეები ჯერ არ შემოსულან.</p>";renderBoard(data);if(data.current!==null&&data.phase==="question"){$("hostQuestion").textContent="მიმდინარე კითხვა: "+questions[data.current]?.question+" · პასუხები: "+data.submitted+"/"+data.total;$("revealBtn").classList.remove("hidden");$("nextBtn").classList.add("hidden")}else if(data.phase==="revealed"){$("revealBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden")}else{$("hostQuestion").textContent="აირჩიე კითხვა დაფიდან.";$("revealBtn").classList.add("hidden");$("nextBtn").classList.add("hidden")}}else{let me=data.players.find(p=>p.id===playerId);if(me)$("myScore").textContent=me.score+" ქულა"}}
function renderBoard(data){
  const categories=[...new Set(questions.map(q=>q.category))];
  const used=new Set(data.used||[]);
  const levels=[10,20,30,40,50];
  $("board").innerHTML=categories.map(category=>{
    const cells=levels.map(points=>{
      const idx=questions.findIndex(q=>q.category===category&&q.points===points);
      if(idx<0) return `<button class="tile empty" disabled>—</button>`;
      const done=used.has(idx);
      return `<button class="tile ${done?"used":""}" data-q="${idx}" ${done||data.phase==="question"?"disabled":""}>${points}</button>`;
    }).join("");
    return `<div class="category-column"><div class="category-title">${esc(category)}</div><div class="category-levels">${cells}</div></div>`;
  }).join("");
  $("board").querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>socket.emit("host:start",{questionId:Number(b.dataset.q)}));
}
$("revealBtn").onclick=()=>socket.emit("host:reveal");$("nextBtn").onclick=()=>socket.emit("host:next");
socket.on("question:show",d=>{current=d.index;answered=false;$("playerQuestion").textContent=d.question.q;$("playerStatus").textContent="აირჩიე პასუხი. პასუხები დამალული დარჩება რაუნდის გახსნამდე.";$("playerResults").innerHTML="";$("playerAnswers").innerHTML=d.question.a.map((a,i)=>`<button class="answer" data-a="${i}">${esc(a)}</button>`).join("");$("playerAnswers").querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{if(answered)return;answered=true;socket.emit("player:answer",{answer:Number(b.dataset.a)});$("playerAnswers").querySelectorAll("button").forEach(x=>x.disabled=true);$("playerStatus").textContent="პასუხი მიღებულია. დაელოდე დანარჩენ მოთამაშეებს."})});
socket.on("answer:locked",()=>{});
socket.on("question:result",d=>{if(role==="player"){$("playerStatus").textContent="სწორი პასუხია: "+d.correctText;$("playerAnswers").querySelectorAll("button").forEach((b,i)=>{if(i===d.correct)b.classList.add("correct");else if(b.disabled)b.classList.add("wrong")});let me=d.results.find(x=>x.id===playerId);$("playerResults").innerHTML=me?`<div class="resultrow">${me.correct?"🎉 სწორია!":"❌ არასწორია."} +${me.earned} ქულა</div>`:""}if(role==="host"){$("hostQuestion").textContent="სწორი პასუხი: "+d.correctText+" · ქულა: "+d.points;$("revealBtn").classList.add("hidden");$("nextBtn").classList.remove("hidden")}});
socket.on("question:hide",()=>{current=null;answered=false;if(role==="player"){$("playerQuestion").textContent="დაელოდე წამყვანს — შემდეგი კითხვა მალე დაიწყება.";$("playerAnswers").innerHTML="";$("playerStatus").textContent="";$("playerResults").innerHTML=""}});
$("addQuestion").onclick=()=>{const answers=[...document.querySelectorAll(".newAnswer")].map(x=>x.value.trim()).filter(Boolean);socket.emit("host:addQuestion",{category:$("newCategory").value,points:$("newPoints").value,q:$("newQuestion").value,answers,correct:Number($("newCorrect").value)});};
socket.on("question:added",()=>{toast("კითხვა დაემატა!");$("newQuestion").value="";document.querySelectorAll(".newAnswer").forEach(x=>x.value="")});
socket.on("error:message",toast);
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
