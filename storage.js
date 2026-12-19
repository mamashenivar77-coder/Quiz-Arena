'use strict';
const fields = {
  name:'name',avatar:'avatar',coins:'coins',inventory:'inventory',achievements:'achievements',
  arenasPlayed:'arenas_played', arenasWon:'arenas_won', bestCombo:'best_combo',
  lastDaily:'last_daily', rankedRP:'ranked_rp', rankedWins:'ranked_wins', rankedLosses:'ranked_losses'
};
function encode(key,a){
  const row={player_key:key,updated_at:new Date().toISOString()};
  for(const [js,sql] of Object.entries(fields)) row[sql]=a[js];
  row.name ||= 'მოთამაშე';
  row.avatar ||= '🦊';
  return row;
}
function decode(row){
  return Object.fromEntries(Object.entries(fields).map(([js,sql])=>[js,row[sql]]));
}
function connect(env=process.env,send=fetch){
  const url=env.SUPABASE_URL?.trim().replace(/\/$/,'');
  const key=env.SUPABASE_SECRET_KEY?.trim();
  if(!url&&!key&&!env.RENDER)return null;
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!key?.startsWith('sb_secret_'))
    throw Error('Check SUPABASE_URL and SUPABASE_SECRET_KEY');
  async function request(path,method='GET',body,prefer='return=minimal'){
    const response=await send(url+'/rest/v1/qa_'+path,{
      method,redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{apikey:key,'Content-Type':'application/json',Prefer:prefer},
      body:JSON.stringify(body)
    });
    if(!response.ok)throw Error('Supabase HTTP '+response.status);
    if(method==='GET')return response.json();
  }
  async function read(table,id){
    const rows=[];
    for(;;){
      const page=await request(table+'?select=*&order='+id+'.asc&limit=50&offset='+rows.length);
      if(!Array.isArray(page))throw Error('Unexpected database response');
      if(!page.length)return rows;
      rows.push(...page);
    }
  }
  function upsert(table,rows){
    return request(table,'POST',rows,'resolution=merge-duplicates,return=minimal');
  }
  let tail=Promise.resolve(),pending=0,delayed=false;
  function save(entries,match){
    const rows=structuredClone(Array.from(entries,([k,a])=>encode(k,a)));
    pending++;
    tail=tail.then(async()=>{
      for(let delay=500;;delay=Math.min(15000,delay*2)){
        try{
          for(let n=0;n<rows.length;n+=10)await upsert('players',rows.slice(n,n+10));
          if(match){
            await upsert('matches',match.header);
            if(match.results.length)await upsert('match_results',match.results);
          }
          delayed=false; pending--;return;
        }catch(e){
          if(!delayed)console.error('Database write delayed, retrying',/^Supabase HTTP \d+$/.test(e.message)?e.message:'network error');
          delayed=true;
          await new Promise(resolve=>setTimeout(resolve,delay));
        }
      }
    });
    return tail;
  }
  return {
    async load(){
      const [p,a]=await Promise.all([read('players','player_key'),read('admins','id'),
        request('matches?select=id&limit=0'),request('match_results?select=match_id&limit=0')]);
      return {players:new Map(p.map(row=>[row.player_key,decode(row)])),
        admins:a.map(({password_hash,created_at,...rest})=>({...rest,hash:password_hash,createdAt:created_at}))};
    },
    addAdmin:({hash,createdAt,...a})=>request('admins','POST',{...a,password_hash:hash,created_at:createdAt}),
    removeAdmin:id=>request('admins?id=eq.'+encodeURIComponent(id),'DELETE'),
    save,flush:()=>tail,status:()=>({storage:'supabase',pending,delayed})
  };
}
module.exports={connect};
