const {test}=require('node:test'),assert=require('node:assert/strict'),express=require('express');
const attach=require('./cup-api'),bank=require('./questionBank');
test('Missing cloud table isolates cups, then recovers. Only owner can create, no private keys returned.',async()=>{
 const app=express();app.use(express.json());
 const original=global.fetch,oldURL=process.env.SUPABASE_URL,oldKey=process.env.SUPABASE_SECRET_KEY;
 process.env.SUPABASE_URL='https://sample.supabase.co';process.env.SUPABASE_SECRET_KEY='test';
 let exists=false,state={events:[],teams:[]},revision=0;
 global.fetch=async(url,opt)=>{
  assert.ok(url.includes('qa_cups?'));
  if(!exists)return new Response(null,{status:404});
  if(opt.method==='PATCH'){
   assert.ok(url.endsWith('eq.'+revision));
   state=JSON.parse(opt.body).state;revision++;
  }
  return Response.json([{state,revision}])
 };
 attach(app,bank,()=>({playerKey:'private-test-key',name:'sample'}),req=>req.headers.owner?{role:'owner'}:null,()=>new Map(),true);
 app.get('/classic',(req,res)=>res.send('ok'));
 const server=app.listen(0,'127.0.0.1');
 await require('events').once(server,'listening');const url='http://127.0.0.1:'+server.address().port;
 const post=(path,body,owner=false)=>original(url+path,{method:'POST',headers:{'content-type':'application/json',...(owner?{owner:'yes'}:{})},body:JSON.stringify(body)});
 try{
  assert.equal((await original(url+'/api/cups')).status,503);
  assert.equal((await original(url+'/classic')).status,200);exists=true;
  const body={action:'create',type:'solo',name:'demo',start:Date.now()-1000,end:Date.now()+60000,league:'Open'};
  assert.equal((await post('/api/admin/cups',body)).status,403);
  assert.equal((await post('/api/cups',body)).status,400);
  assert.equal((await post('/api/admin/cups',body,true)).status,200);
  const result=await post('/api/cups',{action:'register',id:state.events[0].id});
  assert.equal(result.status,200);assert.ok(!(await result.text()).includes('private-test-key'));assert.equal(revision,2)
 }finally{
  server.close();global.fetch=original;
  if(oldURL)process.env.SUPABASE_URL=oldURL;else delete process.env.SUPABASE_URL;
  if(oldKey)process.env.SUPABASE_SECRET_KEY=oldKey;else delete process.env.SUPABASE_SECRET_KEY;
 }
});
