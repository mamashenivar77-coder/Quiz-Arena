const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const attach=require('./duels');
function pair(){
 const ns=new EventEmitter(),a=new EventEmitter(),b=new EventEmitter();
 attach({of:()=>ns},require('./questionBank'),{duration:1000,revealTime:10});
 for(const s of [a,b]){s.data={};ns.emit('connection',s)}
 let code;a.on('waiting',c=>code=c);a.emit('enter',{name:'ა',create:true});
 b.emit('enter',{name:'ბ',code});return [a,b]
}
test('Duel locks the first choice and waits for both players',()=>{
 const [a,b]=pair();let result;
 a.on('result',r=>result=r);
 a.emit('pick',{n:2,i:0});a.emit('pick',{n:1,i:1});a.emit('pick',{n:1,i:0});
 assert.equal(result,undefined);b.emit('pick',{n:1,i:2});assert.deepEqual(result.picks,[1,2]);
 a.emit('disconnect');assert.equal(b.data.match,null)
});
test('Arcade questions have four distinct choices',()=>{
 const bank=require('node:vm').runInNewContext(require('fs').readFileSync(__dirname+'/public/deck.js','utf8')+';arcadeBank');
 assert.equal(bank.length,131);for(const q of bank){assert.equal(new Set(q.a).size,4);assert.ok(q.a[q.correct])}
});
