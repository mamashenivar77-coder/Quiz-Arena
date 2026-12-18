const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();
const sampleQuestions = [
  // ზოგადი ცოდნა
  {category:"ზოგადი ცოდნა", points:10, q:"რამდენი დღეა ერთ კვირაში?", a:["5","6","7","8"], correct:2},
  {category:"ზოგადი ცოდნა", points:20, q:"რომელი ცხოველია ცნობილი როგორც ადამიანების საუკეთესო მეგობარი?", a:["კატა","ძაღლი","ცხენი","კურდღელი"], correct:1},
  {category:"ზოგადი ცოდნა", points:30, q:"რამდენი კონტინენტია დედამიწაზე?", a:["5","6","7","8"], correct:2},
  {category:"ზოგადი ცოდნა", points:40, q:"რომელი მეტალია თხევადი ოთახის ტემპერატურაზე?", a:["რკინა","ვერცხლი","ვერცხლისწყალი","სპილენძი"], correct:2},
  {category:"ზოგადი ცოდნა", points:50, q:"რომელი ენა აქვს ყველაზე მეტ მშობლიურ მოსაუბრეს მსოფლიოში?", a:["ინგლისური","ესპანური","მანდარინული ჩინური","არაბული"], correct:2},

  // გეოგრაფია
  {category:"გეოგრაფია", points:10, q:"რომელია საქართველოს დედაქალაქი?", a:["თბილისი","ბათუმი","ქუთაისი","გორი"], correct:0},
  {category:"გეოგრაფია", points:20, q:"რომელი არის მსოფლიოში ყველაზე დიდი ოკეანე?", a:["ატლანტის","ინდოეთის","წყნარი","ჩრდილოეთის ყინულოვანი"], correct:2},
  {category:"გეოგრაფია", points:30, q:"რომელ კონტინენტზე მდებარეობს ეგვიპტე?", a:["აზია","აფრიკა","ევროპა","სამხრეთი ამერიკა"], correct:1},
  {category:"გეოგრაფია", points:40, q:"რომელია მსოფლიოს ყველაზე მაღალი მთა ზღვის დონიდან?", a:["K2","კილიმანჯარო","ევერესტი","მონბლანი"], correct:2},
  {category:"გეოგრაფია", points:50, q:"რომელი სრუტე ყოფს აზიასა და ჩრდილოეთ ამერიკას?", a:["გიბრალტარის","ბერინგის","მაგელანის","დოვერის"], correct:1},

  // ისტორია
  {category:"ისტორია", points:10, q:"რომელ ქვეყანაში აშენდა პირამიდები გიზაში?", a:["საბერძნეთი","ეგვიპტე","იტალია","მექსიკა"], correct:1},
  {category:"ისტორია", points:20, q:"ვინ იყო საქართველოს მეფე თამარის მამა?", a:["გიორგი III","დავით აღმაშენებელი","გიორგი V","ვახტანგ VI"], correct:0},
  {category:"ისტორია", points:30, q:"რომელ წელს აღდგა საქართველოს დამოუკიდებლობა?", a:["1989","1991","1995","2003"], correct:1},
  {category:"ისტორია", points:40, q:"რომელ წელს დასრულდა მეორე მსოფლიო ომი?", a:["1943","1944","1945","1946"], correct:2},
  {category:"ისტორია", points:50, q:"რომელი უძველესი ცივილიზაცია უკავშირდება ლურსმულ დამწერლობას?", a:["შუმერული","რომაული","მაიას","ვიკინგების"], correct:0},

  // სპორტი
  {category:"სპორტი", points:10, q:"რამდენი მოთამაშეა ფეხბურთის ერთი გუნდის ძირითად შემადგენლობაში მოედანზე?", a:["9","10","11","12"], correct:2},
  {category:"სპორტი", points:20, q:"რომელ სპორტში გამოიყენება რაკეტა და ბურთი კორტზე?", a:["კრივი","ჩოგბურთი","ცურვა","ჭადრაკი"], correct:1},
  {category:"სპორტი", points:30, q:"რამდენ წელიწადში ერთხელ ტარდება ზაფხულის ოლიმპიური თამაშები ჩვეულებრივ?", a:["2","3","4","5"], correct:2},
  {category:"სპორტი", points:40, q:"რომელ ქვეყანაში წარმოიშვა ძიუდო?", a:["ჩინეთი","იაპონია","კორეა","ტაილანდი"], correct:1},
  {category:"სპორტი", points:50, q:"ჭადრაკში რომელი ფიგურა მოძრაობს მხოლოდ დიაგონალზე?", a:["ეტლი","მხედარი","კუ","ლაზიერი"], correct:2},

  // მეცნიერება
  {category:"მეცნიერება", points:10, q:"რომელი პლანეტაა მზესთან ყველაზე ახლოს?", a:["ვენერა","მერკური","მარსი","დედამიწა"], correct:1},
  {category:"მეცნიერება", points:20, q:"რა არის წყლის ქიმიური ფორმულა?", a:["CO2","O2","H2O","NaCl"], correct:2},
  {category:"მეცნიერება", points:30, q:"ადამიანის სხეულის რომელი ორგანო ტუმბავს სისხლს?", a:["ფილტვი","ღვიძლი","გული","თირკმელი"], correct:2},
  {category:"მეცნიერება", points:40, q:"რომელი პლანეტაა მზის სისტემაში ყველაზე დიდი?", a:["სატურნი","დედამიწა","იუპიტერი","ნეპტუნი"], correct:2},
  {category:"მეცნიერება", points:50, q:"რა ჰქვია უჯრედის ნაწილს, რომელიც შეიცავს გენეტიკური ინფორმაციის უმეტესობას?", a:["ბირთვი","მემბრანა","ციტოპლაზმა","რიბოსომა"], correct:0}
];

function code(){ return crypto.randomBytes(3).toString("hex").toUpperCase(); }
function pub(room){
  return {
    code:room.code, players:[...room.players.values()].map(p=>({id:p.id,name:p.name,score:p.score,online:p.online})),
    questions:room.questions.map((q,i)=>({id:i,category:q.category,points:q.points,question:q.q,answers:q.a})),
    current:room.current, phase:room.phase, used:[...room.used],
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
      current:null,phase:"lobby",lastResults:null,used:new Set()};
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
  socket.on("player:join", ({code,name})=>{
    const room=rooms.get(String(code||"").toUpperCase());
    if(!room) return socket.emit("error:message","ოთახის კოდი ვერ მოიძებნა.");
    const clean=String(name||"").trim().slice(0,24);
    if(!clean) return socket.emit("error:message","შეიყვანე შენი სახელი.");
    const id=crypto.randomBytes(6).toString("hex");
    const player={id,name:clean,score:0,answers:new Map(),online:true,socketId:socket.id};
    room.players.set(id,player); socket.join(room.code); socket.data.room=room.code; socket.data.role="player"; socket.data.playerId=id;
    socket.emit("player:joined",{id,room:pub(room)}); emitRoom(room);
    if(room.current!==null) socket.emit("question:show", {question:room.questions[room.current], index:room.current});
  });
  socket.on("host:start", ({questionId})=>{
    const room=rooms.get(socket.data.room);
    if(!room || socket.data.role!=="host" || room.host!==socket.id) return;
    if(room.phase==="question") return;
    const idx=Number(questionId);
    if(!Number.isInteger(idx)||!room.questions[idx]) return;
    room.current=idx; room.phase="question"; room.lastResults=null; room.used.add(idx);
    for(const p of room.players.values()) p.answers.delete(idx);
    io.to(room.code).emit("question:show",{question:{category:room.questions[idx].category,points:room.questions[idx].points,q:room.questions[idx].q,a:room.questions[idx].a},index:idx});
    emitRoom(room);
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
function reveal(room){
  if(room.phase!=="question"||room.current===null)return;
  const q=room.questions[room.current], results=[];
  for(const p of room.players.values()){
    const answer=p.answers.get(room.current);
    const correct=answer===q.correct;
    const earned=correct?q.points:0;
    p.score+=earned;
    results.push({id:p.id,name:p.name,answer:answer??null,correct,earned,score:p.score});
  }
  room.phase="revealed"; room.lastResults=results.sort((a,b)=>b.score-a.score);
  io.to(room.code).emit("question:result",{correct:q.correct,correctText:q.a[q.correct],points:q.points,results:room.lastResults});
  emitRoom(room);
}
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`Quiz Arena running on http://localhost:${PORT}`));
