const test=require('node:test'),assert=require('node:assert/strict');
const {connect}=require('./storage');
test('Never silently fall back on Render',()=>{
  assert.throws(()=>connect({RENDER:'true'}));
  assert.throws(()=>connect({SUPABASE_URL:'https://example.com'}));
  assert.equal(connect({}),null);
});
test('Retry, preserve write order and restore player data',async()=>{
  const rows=[];let retry=true;
  const db=connect({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_test'},async(url,opt)=>{
    if(opt.method==='GET')return Response.json(url.includes('qa_players?')&&url.endsWith('offset=0')?rows.slice(-1):[]);
    if(retry){retry=false;return new Response(null,{status:503})}
    rows.push(JSON.parse(opt.body)[0]);return new Response(null,{status:201});
  });
  const player={coins:25,inventory:{half:0},rankedRP:500};
  db.save([['g_test',player]]);
  player.inventory.half=1;player.coins=95;
  await db.save([['g_test',player]]);
  assert.deepEqual(rows.map(r=>r.inventory.half),[0,1]);
  const restored=(await db.load()).players.get('g_test');
  assert.equal(restored.coins,95);assert.equal(restored.rankedRP,500);
  assert.equal(db.status().pending,0);
});
