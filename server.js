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
function getPlayerAccount(playerKey) {
  let account = playerAccounts.get(playerKey);
  if (!account) {
    account = { coins: 0, inventory: { half: 0, double: 0, shield: 0, steal: 0 }, arenasPlayed: 0, arenasWon: 0 };
    playerAccounts.set(playerKey, account);
    savePlayerAccounts();
  }
  if (!account.inventory) account.inventory = { half: 0, double: 0, shield: 0, steal: 0 };
  for (const type of Object.keys(SHOP_ITEMS)) account.inventory[type] = Math.max(0, Number(account.inventory[type]) || 0);
  account.coins = Math.max(0, Number(account.coins) || 0);
  return account;
}
const sampleQuestions = require("./questionBank");
const SHOP_ITEMS = {
  half: { price: 30, name: "50/50" },
  double: { price: 50, name: "Double Points" },
  shield: { price: 40, name: "Shield" },
  steal: { price: 60, name: "Steal Points" }
};

function code(){ return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function pub(room){
  return {
    code:room.code, players:[...room.players.values()].map(p=>({id:p.id,name:p.name,avatar:p.avatar||"🎮",score:p.score,online:p.online,coins:p.account.coins,inventory:{...p.account.inventory},powerupsUsed:[...(p.powerupsUsed||[])],shield:!!p.shield})),
    questions:room.questions.map((q,i)=>({id:i,category:q.category,points:q.points,question:q.q,answers:q.a})),
    current:room.current, phase:room.phase, used:[...room.used], timerDuration:room.timerDuration, questionEndsAt:room.questionEndsAt,
    submitted: room.current===null ? 0 : [...room.players.values()].filter(p=>p.answers.has(room.current)).length,
    total: room.players.size,
    results: room.phase==="revealed" ? room.lastResults : null
  };
}
function emitRoom(room){ io.to(room.code).emit("room:update", pub(room)); }

io.on("connection", socket=>{
  socket.on("host:create", ({name})=>{
    let c=code(); while(rooms.has(c)) c=code();
    const room={code:c,host:socket.id,hostKey:crypto.randomBytes(18).toString("hex"),
      hostName:name||"წამყვანი",players:new Map(),questions:sampleQuestions.map(q=>({...q})),
      current:null,phase:"lobby",lastResults:null,used:new Set(),timerDuration:20,questionEndsAt:null,timer:null};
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
    const id=crypto.randomBytes(6).toString("hex");
    const safeAvatar=typeof avatar === "string" && avatar.startsWith("data:image/") && avatar.length < 700000 ? avatar : "🎮";
    const account=getPlayerAccount(safeKey);
    const player={id,playerKey:safeKey,account,name:clean,avatar:safeAvatar,score:0,answers:new Map(),online:true,socketId:socket.id,powerupsUsed:new Set(),doubleQuestion:null,shield:false};
    room.players.set(id,player); socket.join(room.code); socket.data.room=room.code; socket.data.role="player"; socket.data.playerId=id;
    socket.emit("player:joined",{id,room:pub(room)}); emitRoom(room);
    if(room.current!==null) socket.emit("question:show", {question:room.questions[room.current], index:room.current, endsAt:room.questionEndsAt, duration:room.timerDuration});
  });
  socket.on("host:start", ({questionId,timeLimit})=>{
    const room=rooms.get(socket.data.room);
    if(!room || socket.data.role!=="host" || room.host!==socket.id) return;
    startQuestion(room, Number(questionId), timeLimit);
  });
  socket.on("host:random", ({timeLimit}={})=>{
    const room=rooms.get(socket.data.room);
    if(!room || socket.data.role!=="host" || room.host!==socket.id || room.phase==="question") return;
    const available=room.questions.map((q,i)=>i).filter(i=>!room.used.has(i));
    if(!available.length){socket.emit("error:message","ყველა კითხვა უკვე გამოყენებულია.");return;}
    const idx=available[crypto.randomInt(available.length)];
    startQuestion(room,idx,timeLimit);
  });
  socket.on("shop:buy", ({type})=>{
    const room=rooms.get(socket.data.room), p=room?.players.get(socket.data.playerId);
    const item=SHOP_ITEMS[type];
    if(!room||!p||!p.online||!item) return;
    if(p.account.coins < item.price){socket.emit("shop:result",{ok:false,message:"მონეტები არ გყოფნის ამ ნივთის შესაძენად."});return;}
    p.account.coins -= item.price;
    p.account.inventory[type] = (Number(p.account.inventory[type])||0) + 1;
    savePlayerAccounts();
    socket.emit("shop:result",{ok:true,message:`${item.name} დაემატა შენს ინვენტარს!`});
    emitRoom(room);
  });
  socket.on("player:powerup", ({type})=>{
    const room=rooms.get(socket.data.room), p=room?.players.get(socket.data.playerId);
    if(!room||!p||!p.online||!SHOP_ITEMS[type]||Number(p.account.inventory[type]||0)<1||p.powerupsUsed.has(type)) return;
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
    if(!room||!p||room.phase!=="question"||room.current===null||p.answers.has(room.current)) return;
    const q=room.questions[room.current], n=Number(answer);
    if(!Number.isInteger(n)||n<0||n>=q.a.length) return;
    p.answers.set(room.current,n);
    socket.emit("answer:locked");
    emitRoom(room);
    if([...room.players.values()].length>0 && [...room.players.values()].every(x=>x.answers.has(room.current))) reveal(room);
  });
  socket.on("host:reveal",()=>{
    const room=rooms.get(socket.data.room);
    if(!room||socket.data.role!=="host"||room.host!==socket.id||room.phase!=="question") return;
    reveal(room);
  });
  socket.on("host:next",()=>{
    const room=rooms.get(socket.data.room);
    if(!room||socket.data.role!=="host"||room.host!==socket.id) return;
    if(room.timer) clearTimeout(room.timer);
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
function startQuestion(room,idx,timeLimit){
  if(room.phase==="question" || !Number.isInteger(idx) || !room.questions[idx] || room.used.has(idx)) return;
  const seconds=[10,15,20,30,45,60].includes(Number(timeLimit))?Number(timeLimit):20;
  room.current=idx; room.phase="question"; room.lastResults=null; room.used.add(idx);
  room.timerDuration=seconds; room.questionEndsAt=Date.now()+seconds*1000;
  for(const p of room.players.values()) { p.answers.delete(idx); p.powerupsUsed.clear(); }
  io.to(room.code).emit("question:show",{question:{category:room.questions[idx].category,points:room.questions[idx].points,q:room.questions[idx].q,a:room.questions[idx].a},index:idx,endsAt:room.questionEndsAt,duration:seconds});
  emitRoom(room);
  if(room.timer) clearTimeout(room.timer);
  room.timer=setTimeout(()=>reveal(room),seconds*1000);
}
function reveal(room){
  if(room.phase!=="question"||room.current===null)return;
  if(room.timer) clearTimeout(room.timer);
  room.timer=null; room.questionEndsAt=null;
  const q=room.questions[room.current], results=[];
  for(const p of room.players.values()){
    const answer=p.answers.get(room.current);
    const correct=answer===q.correct;
    const doubled=correct&&p.doubleQuestion===room.current;
    const earned=correct?q.points*(doubled?2:1):0;
    p.score+=earned;
    p.doubleQuestion=null;
    results.push({id:p.id,name:p.name,answer:answer??null,correct,earned,score:p.score,doubled});
  }
  room.phase="revealed"; room.lastResults=results.sort((a,b)=>b.score-a.score);
  io.to(room.code).emit("question:result",{correct:q.correct,correctText:q.a[q.correct],points:q.points,results:room.lastResults});
  emitRoom(room);
}
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`Quiz Arena running on http://localhost:${PORT}`));
