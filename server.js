const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();
const DATA_DIR = path.join(__dirname, "data");
const PLAYER_DATA_FILE = path.join(DATA_DIR, "players.json");
let playerAccounts = new Map();
try {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const saved = JSON.parse(fs.readFileSync(PLAYER_DATA_FILE, "utf8"));
  playerAccounts = new Map(Object.entries(saved));
} catch (err) {
  if (err.code !== "ENOENT") console.error("Player data could not be loaded:", err.message);
}
function savePlayerAccounts() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = PLAYER_DATA_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(Object.fromEntries(playerAccounts), null, 2));
  fs.renameSync(temp, PLAYER_DATA_FILE);
}
function rankedLeagueFor(rp) {
  const value = Number(rp) || 0;
  if (value >= 2500) return "Legend";
  if (value >= 2000) return "Diamond";
  if (value >= 1500) return "Platinum";
  if (value >= 1000) return "Gold";
  if (value >= 500) return "Silver";
  return "Bronze";
}
function rankedProfile(account) {
  const rp = Number.isFinite(Number(account.rankedRP)) ? Number(account.rankedRP) : 0;
  return {
    rp,
    league: rankedLeagueFor(rp),
    wins: Math.max(0, Number(account.rankedWins) || 0),
    losses: Math.max(0, Number(account.rankedLosses) || 0),
    unlocked: (Number(account.arenasPlayed) || 0) >= 5,
    normalGames: Math.max(0, Number(account.arenasPlayed) || 0),
    requiredGames: 5
  };
}
function getPlayerAccount(playerKey) {
  let account = playerAccounts.get(playerKey);
  if (!account) {
    account = { coins: 0, inventory: { half: 0, double: 0, shield: 0, steal: 0 }, arenasPlayed: 0, arenasWon: 0, achievements: [], lastDaily: null, bestCombo: 0, rankedRP: 0, rankedWins: 0, rankedLosses: 0 };
    playerAccounts.set(playerKey, account);
    savePlayerAccounts();
  }
  if (!account.inventory) account.inventory = { half: 0, double: 0, shield: 0, steal: 0 };
  if (!Array.isArray(account.achievements)) account.achievements = [];
  if (!Number.isInteger(account.bestCombo)) account.bestCombo = 0;
  if (!Number.isFinite(Number(account.rankedRP))) account.rankedRP = 0;
  if (!Number.isInteger(account.rankedWins)) account.rankedWins = 0;
  if (!Number.isInteger(account.rankedLosses)) account.rankedLosses = 0;
  for (const type of Object.keys(SHOP_ITEMS)) account.inventory[type] = Math.max(0, Number(account.inventory[type]) || 0);
  account.coins = Math.max(0, Number(account.coins) || 0);
  return account;
}
const sampleQuestions = require("./questionBank");
const ALLOWED_AVATARS = new Set(["🦊","🐼","🦁","🐯","🐸","🐵","🐺","🐻","🐨","🐲","🦄","🤖","👑","🥷","🧙","🦸","🧛","🧟","⚽","🏀","🔥","🌟","🐙","🦖"]);
const SHOP_ITEMS = {
  half: { price: 30, name: "50/50" },
  double: { price: 50, name: "Double Points" },
  shield: { price: 40, name: "Shield" },
  steal: { price: 60, name: "Steal Points" }
};

function code(){ return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function pub(room){
  return {
    code:room.code, players:[...room.players.values()].map(p=>({id:p.id,name:p.name,avatar:p.avatar||"🎮",score:p.score,answerTimeTotal:p.answerTimeTotal||0,answerCount:p.answerCount||0,online:p.online,coins:p.account.coins,inventory:{...p.account.inventory},achievements:[...(p.account.achievements||[])],combo:p.combo||0,bestCombo:p.account.bestCombo||0,powerupsUsed:[...(p.powerupsUsed||[])],shield:!!p.shield})),
    questions:room.questions.map((q,i)=>({id:i,category:q.category,points:q.points,question:q.q,answers:q.a})),
    current:room.current, phase:room.phase, used:[...room.used], timerDuration:room.timerDuration, questionEndsAt:room.questionEndsAt,
    matchCategories:[...(room.matchCategories||[])], announcementEndsAt:room.announcementEndsAt||null, paused:!!room.paused, mystery:!!room.mystery,
    submitted: room.current===null ? 0 : [...room.players.values()].filter(p=>p.answers.has(room.current)).length,
    total: room.players.size,
    results: room.phase==="revealed" ? room.lastResults : null
  };
}
function emitRoom(room){ io.to(room.code).emit("room:update", pub(room)); }

io.on("connection", socket=>{
  socket.on("player:home", ({playerKey}={})=>{
    const safeKey=String(playerKey||"").replace(/[^a-zA-Z0-9_-]/g, "").slice(0,80);
    if(safeKey.length<20)return;
    socket.data.homePlayerKey=safeKey;
    const account=getPlayerAccount(safeKey);
    socket.emit("player:homeAccount",{coins:account.coins,inventory:{...account.inventory},achievements:[...(account.achievements||[])],arenasPlayed:account.arenasPlayed||0,arenasWon:account.arenasWon||0,bestCombo:account.bestCombo||0,lastDaily:account.lastDaily||null,ranked:rankedProfile(account)});
  });
  socket.on("host:create", ({name})=>{
    let c=code(); while(rooms.has(c)) c=code();
    const room={code:c,host:socket.id,hostKey:crypto.randomBytes(18).toString("hex"),
      hostName:name||"წამყვანი",players:new Map(),questions:sampleQuestions.map(q=>({...q})),
      current:null,phase:"lobby",lastResults:null,used:new Set(),timerDuration:20,questionEndsAt:null,timer:null,announcementTimer:null,announcementEndsAt:null,matchCategories:pickCategories(sampleQuestions),paused:false,pausedRemaining:null,mystery:false,kickedKeys:new Set()};
    rooms.set(c,room); socket.join(c); socket.data.room=c; socket.data.role="host";
    socket.emit("host:created",{code:c,hostKey:room.hostKey,room:pub(room)});
  });
  socket.on("host:resume", ({code,hostKey})=>{
    const room=rooms.get(String(code||"").toUpperCase());
    if(!room || room.hostKey!==hostKey) return socket.emit("error:message","წამყვანის წვდომა ვერ დადასტურდა.");
    if(room.host && room.host!==socket.id) io.sockets.sockets.get(room.host)?.disconnect(true);
    room.host=socket.id; socket.join(room.code); socket.data.room=room.code; socket.data.role="host";
    socket.emit("host:resumed",{room:pub(room)}); emitRoom(room);
  });
  socket.on("player:join", ({code,name,avatar,playerKey})=>{
    const room=rooms.get(String(code||"").toUpperCase());
    if(!room) return socket.emit("error:message","ოთახის კოდი ვერ მოიძებნა.");
    const clean=String(name||"").trim().slice(0,24);
    if(!clean) return socket.emit("error:message","შეიყვანე შენი სახელი.");
    const safeKey=String(playerKey||"").replace(/[^a-zA-Z0-9_-]/g, "").slice(0,80);
    if (safeKey.length < 20) return socket.emit("error:message", "პროფილის იდენტიფიკატორი ვერ დადასტურდა. განაახლე გვერდი და სცადე თავიდან.");
    if(room.kickedKeys?.has(safeKey)) return socket.emit("error:message","წამყვანმა ამ თამაშიდან გაგაძევა.");
    const id=crypto.randomBytes(6).toString("hex");
    const safeAvatar=typeof avatar === "string" && avatar.startsWith("data:image/") && avatar.length < 700000 ? avatar : (ALLOWED_AVATARS.has(avatar) ? avatar : "🦊");
    const account=getPlayerAccount(safeKey);
    const today=new Date().toISOString().slice(0,10);
    let dailyReward=null; if(account.lastDaily!==today){account.coins+=25;account.lastDaily=today;dailyReward=25;savePlayerAccounts();}
    const player={id,playerKey:safeKey,account,name:clean,avatar:safeAvatar,score:0,answers:new Map(),online:true,socketId:socket.id,powerupsUsed:new Set(),doubleQuestion:null,shield:false,combo:0,answerTimeTotal:0,answerCount:0};
    room.players.set(id,player); socket.join(room.code); socket.data.room=room.code; socket.data.role="player"; socket.data.playerId=id;
    socket.emit("player:joined",{id,room:pub(room),dailyReward}); emitRoom(room);
    if(room.phase==="announcing") socket.emit("topic:announce",{category:room.questions[room.current].category,points:room.questions[room.current].points,startsAt:room.announcementEndsAt,mystery:room.mystery});
    if(room.current!==null&&room.phase==="question") {const q=room.questions[room.current];socket.emit("question:show", {question:{category:q.category,points:q.points,q:q.q,a:q.a}, index:room.current, endsAt:room.questionEndsAt, duration:room.timerDuration,mystery:room.mystery});}
  });
  socket.on("host:start", ({questionId,timeLimit})=>{
    const room=rooms.get(socket.data.room);
    if(!room || socket.data.role!=="host" || room.host!==socket.id) return;
    if(!isHost(room,socket)||room.paused)return;
    startQuestion(room, Number(questionId), timeLimit);
  });
  socket.on("host:random", ({timeLimit}={})=>{
    const room=rooms.get(socket.data.room);
    if(!isHost(room,socket) || !["lobby","revealed"].includes(room.phase) || room.paused) return;
    const available=room.questions.map((q,i)=>i).filter(i=>!room.used.has(i) && room.matchCategories.includes(room.questions[i].category));
    if(!available.length){socket.emit("error:message","ყველა კითხვა უკვე გამოყენებულია.");return;}
    const idx=available[crypto.randomInt(available.length)];
    startQuestion(room,idx,timeLimit);
  });
  socket.on("host:end",()=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket))return;finishMatch(room);});
  socket.on("host:restart",()=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket))return;restartMatch(room);});
  socket.on("host:pause",()=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket)||room.paused||!['question','announcing'].includes(room.phase))return;room.paused=true;room.pausedPhase=room.phase;room.pausedRemaining=Math.max(0,(room.phase==='question'?room.questionEndsAt:room.announcementEndsAt)-Date.now());if(room.timer)clearTimeout(room.timer);if(room.announcementTimer)clearTimeout(room.announcementTimer);room.timer=room.announcementTimer=null;emitRoom(room);io.to(room.code).emit("game:paused");});
  socket.on("host:resumeGame",()=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket)||!room.paused)return;const phase=room.pausedPhase,remaining=Math.max(1,room.pausedRemaining||1);room.paused=false;if(phase==='announcing'){room.phase='announcing';room.announcementEndsAt=Date.now()+remaining;room.announcementTimer=setTimeout(()=>launchQuestion(room),remaining);}else{room.phase='question';room.questionStartedAt=Date.now()-(room.timerDuration*1000-remaining);room.questionEndsAt=Date.now()+remaining;room.timer=setTimeout(()=>reveal(room),remaining);}emitRoom(room);io.to(room.code).emit("game:resumed");});
  socket.on("host:skip",()=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket)||room.paused)return;if(room.phase==='question')reveal(room);else if(room.phase==='announcing')launchQuestion(room);});
  socket.on("host:setTimer",({seconds}={})=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket))return;const n=Number(seconds);if(![10,15,20,30,45,60].includes(n))return;room.timerDuration=n;if(room.phase==='question'&&!room.paused){if(room.timer)clearTimeout(room.timer);room.questionStartedAt=Date.now();room.questionEndsAt=Date.now()+n*1000;room.timer=setTimeout(()=>reveal(room),n*1000);}emitRoom(room);});
  socket.on("host:kick",({playerId}={})=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket))return;const p=room.players.get(playerId);if(!p)return;io.to(p.socketId).emit("room:kicked");room.kickedKeys.add(p.playerKey);io.sockets.sockets.get(p.socketId)?.leave(room.code);room.players.delete(playerId);emitRoom(room);});
  socket.on("host:score",({playerId,delta}={})=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket)||room.phase==="finished")return;const p=room.players.get(playerId),n=Number(delta);if(!p||!Number.isInteger(n)||Math.abs(n)>500)return;p.score=Math.max(0,p.score+n);emitRoom(room);});
  socket.on("host:close",()=>{const room=rooms.get(socket.data.room);if(!isHost(room,socket))return;finishMatch(room);io.to(room.code).emit("room:closed");for(const p of room.players.values())io.sockets.sockets.get(p.socketId)?.leave(room.code);rooms.delete(room.code);socket.leave(room.code);});
  socket.on("shop:buy", ({type})=>{
    const room=rooms.get(socket.data.room), p=room?.players.get(socket.data.playerId);
    const item=SHOP_ITEMS[type];
    const account=p?.account || (socket.data.homePlayerKey?getPlayerAccount(socket.data.homePlayerKey):null);
    if(!account||!item||(p&&!p.online)) return;
    if(account.coins < item.price){socket.emit("shop:result",{ok:false,message:"მონეტები არ გყოფნის ამ ნივთის შესაძენად."});return;}
    account.coins -= item.price;
    account.inventory[type] = (Number(account.inventory[type])||0) + 1;
    savePlayerAccounts();
    socket.emit("shop:result",{ok:true,message:`${item.name} დაემატა შენს ინვენტარს!`,coins:account.coins,inventory:{...account.inventory}});
    if(room&&p)emitRoom(room);
  });
  socket.on("player:powerup", ({type})=>{
    const room=rooms.get(socket.data.room), p=room?.players.get(socket.data.playerId);
    if(!room||!p||!p.online||room.paused||room.phase==="finished"||!SHOP_ITEMS[type]||Number(p.account.inventory[type]||0)<1||p.powerupsUsed.has(type)) return;
    if(type==='half'||type==='double'){
      if(room.phase!=="question"||room.current===null||p.answers.has(room.current)) return;
      const q=room.questions[room.current];
      if(type==='half'){
        const wrong=q.a.map((_,i)=>i).filter(i=>i!==q.correct);
        for(let i=wrong.length-1;i>0;i--){const j=crypto.randomInt(i+1);[wrong[i],wrong[j]]=[wrong[j],wrong[i]];}
        p.powerupsUsed.add(type);
        p.account.inventory[type]--;
        savePlayerAccounts();
        socket.emit("powerup:half",{eliminated:wrong.slice(0,Math.floor(q.a.length/2))});
      }else{
        p.powerupsUsed.add(type); p.doubleQuestion=room.current;
        p.account.inventory[type]--;
        savePlayerAccounts();
        socket.emit("powerup:activated",{type,message:"Double Points გააქტიურდა ამ კითხვაზე!"});
      }
      emitRoom(room); return;
    }
    if(type==='shield'){
      if(p.shield) return;
      p.powerupsUsed.add(type); p.shield=true;
      p.account.inventory[type]--;
      savePlayerAccounts();
      socket.emit("powerup:activated",{type,message:"Shield გააქტიურდა — დაცული ხარ ქულების მოპარვისგან!"});
      emitRoom(room); return;
    }
    if(type==='steal'){
      if(room.phase==='question' && p.answers.has(room.current)) return;
      const target=[...room.players.values()].filter(x=>x.id!==p.id&&x.score>=10).sort((a,b)=>b.score-a.score)[0];
      if(!target){socket.emit("powerup:result",{ok:false,message:"მოსაპარი 10 ქულა ჯერ არავის აქვს. ნივთი არ დახარჯულა."});return;}
      if(target.shield){target.shield=false;socket.emit("powerup:result",{ok:false,message:"მოთამაშის Shield-მა შენი მოპარვა დაბლოკა. ნივთი არ დახარჯულა."});io.to(target.socketId).emit("powerup:blocked",{message:"Shield-მა 10 ქულის მოპარვისგან დაგიცვა!"});emitRoom(room);return;}
      p.powerupsUsed.add(type);
      p.account.inventory[type]--;
      savePlayerAccounts();
      target.score-=10;p.score+=10;
      socket.emit("powerup:result",{ok:true,message:`10 ქულა მოიპარე მოთამაშისგან: ${target.name}!`});
      io.to(target.socketId).emit("powerup:blocked",{message:`${p.name}-მა 10 ქულა მოგპარა.`});
      emitRoom(room);
    }
  });
  socket.on("player:answer", ({answer})=>{
    const room=rooms.get(socket.data.room), p=room?.players.get(socket.data.playerId);
    if(!room||!p||room.paused||room.phase!=="question"||room.current===null||p.answers.has(room.current)) return;
    const q=room.questions[room.current], n=Number(answer);
    if(!Number.isInteger(n)||n<0||n>=q.a.length) return;
    p.answers.set(room.current,n);p.answerTimeTotal=(p.answerTimeTotal||0)+Math.max(0,Date.now()-(room.questionStartedAt||Date.now()));p.answerCount=(p.answerCount||0)+1;
    socket.emit("answer:locked");
    emitRoom(room);
    if([...room.players.values()].length>0 && [...room.players.values()].every(x=>x.answers.has(room.current))) reveal(room);
  });
  socket.on("host:reveal",()=>{
    const room=rooms.get(socket.data.room);
    if(!isHost(room,socket)||room.paused||room.phase!=="question") return;
    reveal(room);
  });
  socket.on("host:next",()=>{
    const room=rooms.get(socket.data.room);
    if(!isHost(room,socket)||room.paused||room.phase!=="revealed") return;
    clearRoomTimers(room);
    room.timer=null; room.questionEndsAt=null;
    room.current=null; room.phase="lobby"; room.lastResults=null; emitRoom(room);
    io.to(room.code).emit("question:hide");
  });
  socket.on("host:addQuestion",({category,points,q,answers,correct})=>{
    const room=rooms.get(socket.data.room);
    if(!room||socket.data.role!=="host"||room.host!==socket.id) return;
    const pts=Number(points), opts=Array.isArray(answers)?answers.map(x=>String(x).trim()).filter(Boolean):[];
    if(!String(category||"").trim()||!String(q||"").trim()||![10,20,30,40,50].includes(pts)||opts.length<2||opts.length>4||!Number.isInteger(Number(correct))||Number(correct)<0||Number(correct)>=opts.length) return;
    room.questions.push({category:String(category).slice(0,40),points:pts,q:String(q).slice(0,300),a:opts.map(x=>x.slice(0,120)),correct:Number(correct)});
    emitRoom(room);
    socket.emit("question:added");
  });
  socket.on("disconnect",()=>{
    const room=rooms.get(socket.data.room); if(!room)return;
    if(socket.data.role==="player"){
      const p=room.players.get(socket.data.playerId); if(p){p.online=false; emitRoom(room);}
    }
  });
});
function pickCategories(bank){const all=[...new Set(bank.map(q=>q.category))];for(let i=all.length-1;i>0;i--){const j=crypto.randomInt(i+1);[all[i],all[j]]=[all[j],all[i]];}return all.slice(0,10);}
function isHost(room,socket){return !!room&&socket.data.role==="host"&&room.host===socket.id;}
function clearRoomTimers(room){if(room.timer)clearTimeout(room.timer);if(room.announcementTimer)clearTimeout(room.announcementTimer);room.timer=room.announcementTimer=null;}
function shuffleQuestionAnswers(question){
  const options=question.a.map((text,index)=>({text,isCorrect:index===question.correct}));
  for(let i=options.length-1;i>0;i--){const j=crypto.randomInt(i+1);[options[i],options[j]]=[options[j],options[i]];}
  return {...question,a:options.map(x=>x.text),correct:options.findIndex(x=>x.isCorrect)};
}
function startQuestion(room,idx,timeLimit){
  if(!["lobby","revealed"].includes(room.phase)||room.paused||!Number.isInteger(idx)||!room.questions[idx]||room.used.has(idx)||!room.matchCategories.includes(room.questions[idx].category))return;
  room.questions[idx]=shuffleQuestionAnswers(room.questions[idx]);
  const seconds=[10,15,20,30,45,60].includes(Number(timeLimit))?Number(timeLimit):20;
  clearRoomTimers(room);room.current=idx;room.phase="announcing";room.lastResults=null;room.used.add(idx);room.timerDuration=seconds;room.questionEndsAt=null;room.announcementEndsAt=Date.now()+5000;room.mystery=crypto.randomInt(100)<20;
  for(const p of room.players.values()){p.answers.delete(idx);p.powerupsUsed.clear();}
  const q=room.questions[idx];io.to(room.code).emit("topic:announce",{category:q.category,points:q.points,startsAt:room.announcementEndsAt,mystery:room.mystery});emitRoom(room);
  room.announcementTimer=setTimeout(()=>launchQuestion(room),5000);
}
function launchQuestion(room){if(room.phase!=="announcing"||room.paused||room.current===null)return;clearRoomTimers(room);room.phase="question";room.announcementEndsAt=null;room.questionStartedAt=Date.now();room.questionEndsAt=room.questionStartedAt+room.timerDuration*1000;const q=room.questions[room.current];io.to(room.code).emit("question:show",{question:{category:q.category,points:q.points,q:q.q,a:q.a},index:room.current,endsAt:room.questionEndsAt,duration:room.timerDuration,mystery:room.mystery});emitRoom(room);room.timer=setTimeout(()=>reveal(room),room.timerDuration*1000);}
function finishMatch(room){if(room.phase==="finished")return;clearRoomTimers(room);room.paused=false;room.phase="finished";room.questionEndsAt=null;room.announcementEndsAt=null;room.current=null;const ranked=[...room.players.values()].sort((a,b)=>b.score-a.score||((a.answerCount?a.answerTimeTotal/a.answerCount:Infinity)-(b.answerCount?b.answerTimeTotal/b.answerCount:Infinity))||a.name.localeCompare(b.name));ranked.forEach((p,i)=>{p.account.arenasPlayed=(p.account.arenasPlayed||0)+1;const prize=[100,70,50][i]||0;if(prize){p.account.coins+=prize;if(!p.account.achievements.includes("top_three"))p.account.achievements.push("top_three");}if(i===0&&p.score>0){p.account.arenasWon=(p.account.arenasWon||0)+1;if(!p.account.achievements.includes("first_win"))p.account.achievements.push("first_win");}if(!p.account.achievements.includes("played_once"))p.account.achievements.push("played_once");});savePlayerAccounts();room.lastResults=ranked.map((p,i)=>({id:p.id,name:p.name,avatar:p.avatar,score:p.score,place:i+1,coinsAwarded:[100,70,50][i]||0}));io.to(room.code).emit("match:finished",{results:room.lastResults});emitRoom(room);}
function restartMatch(room){clearRoomTimers(room);room.current=null;room.phase="lobby";room.lastResults=null;room.used=new Set();room.matchCategories=pickCategories(room.questions);room.kickedKeys.clear();room.paused=false;room.mystery=false;for(const p of room.players.values()){p.score=0;p.answers.clear();p.powerupsUsed.clear();p.doubleQuestion=null;p.shield=false;p.combo=0;p.answerTimeTotal=0;p.answerCount=0;}savePlayerAccounts();io.to(room.code).emit("match:restarted",{categories:room.matchCategories});emitRoom(room);}
function reveal(room){
  if(room.phase!=="question"||room.current===null)return;
  if(room.timer) clearTimeout(room.timer);
  room.timer=null; room.questionEndsAt=null;
  const q=room.questions[room.current], results=[];
  for(const p of room.players.values()){
    const answer=p.answers.get(room.current);
    const correct=answer===q.correct;
    const doubled=correct&&p.doubleQuestion===room.current;
    const nextCombo=correct?(p.combo||0)+1:0;
    const comboMultiplier=nextCombo>=5?2:nextCombo>=3?1.5:1;
    const earned=correct?Math.round(q.points*(doubled?2:1)*comboMultiplier)+(room.mystery?50:0):0;
    p.score+=earned;
    p.combo=nextCombo;
    if(p.combo>=(p.account.bestCombo||0))p.account.bestCombo=p.combo;
    const unlocked=[];if(correct&&p.combo>=3&&!p.account.achievements.includes("combo_3")){p.account.achievements.push("combo_3");unlocked.push("3 სწორი პასუხი ზედიზედ");}if(p.score>=500&&!p.account.achievements.includes("score_500")){p.account.achievements.push("score_500");unlocked.push("500 ქულა");}
    if(correct&&room.mystery){p.account.coins+=10;}
    p.doubleQuestion=null;
    results.push({id:p.id,name:p.name,answer:answer??null,correct,earned,score:p.score,doubled,combo:p.combo,comboMultiplier,mystery:room.mystery,unlocked});
  }
  room.phase="revealed"; room.lastResults=results.sort((a,b)=>b.score-a.score);savePlayerAccounts();
  io.to(room.code).emit("question:result",{correct:q.correct,correctText:q.a[q.correct],points:q.points,results:room.lastResults});
  emitRoom(room);
}
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`Quiz Arena running on http://localhost:${PORT}`));
