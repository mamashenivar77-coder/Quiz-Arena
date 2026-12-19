const $=id=>document.getElementById(id);
const PERMISSIONS=[['players','მოთამაშეები'],['ranked','Ranked'],['questions','კითხვები'],['shop','მაღაზია'],['seasons','სეზონები'],['announcements','განცხადებები'],['admins','ადმინისტრატორები']];
let currentAdmin=null,adminCache=[];
async function api(url,options={}){const response=await fetch(url,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})},credentials:'same-origin'});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||'მოთხოვნა ვერ შესრულდა.');return data}
function message(text,where='dashboardMessage'){ $(where).textContent=text||''; }
const staff=new URLSearchParams(location.search).get('staff')==='1';
if(staff){
  $('authTitle').textContent='გუნდის წევრის შესვლა';
  $('loginForm').insertAdjacentHTML('afterbegin','<label>მომხმარებლის სახელი<input id="loginUsername" autocomplete="username" maxlength="24" required></label>');
  $('staffLink').href='/admin';
  $('staffLink').textContent='მთავარი ადმინისტრატორის შესვლა';
}
function showDashboard(admin){$('manageCups').hidden=admin.role!=='owner';currentAdmin=admin;$('authView').classList.add('hidden');$('dashboardView').classList.remove('hidden');$('adminWelcome').textContent=`მოგესალმები, ${admin.username} · ${admin.role==='owner'?'მთავარი ადმინისტრატორი':'ადმინისტრატორი'}`;const allowed=admin.role==='owner'?PERMISSIONS.map(x=>x[0]):admin.permissions;$('permissionSummary').innerHTML='';PERMISSIONS.filter(([key])=>allowed.includes(key)).forEach(([key,label])=>{const chip=document.createElement('span');chip.className='permission-chip';chip.textContent=label;$('permissionSummary').append(chip)});const canManage=allowed.includes('admins');$('addAdminForm').classList.toggle('hidden',!canManage);$('adminAccessNotice').classList.toggle('hidden',canManage);$('adminsList').classList.toggle('hidden',!canManage);$('permissionChoices').innerHTML=PERMISSIONS.filter(([key])=>key!=='admins').map(([key,label])=>`<label class="permission-option"><input type="checkbox" value="${key}"> ${label}</label>`).join('');loadDashboard();if(allowed.includes('players'))loadPlayers();if(canManage)loadAdmins();}
async function loadDashboard(){try{const d=await api('/api/admin/dashboard');$('statPlayers').textContent=d.players.toLocaleString('ka-GE');$('statCoins').textContent=d.coins.toLocaleString('ka-GE');$('statGames').textContent=d.games.toLocaleString('ka-GE');$('statRanked').textContent=d.rankedPlayers.toLocaleString('ka-GE')}catch(e){message(e.message)}}
async function loadPlayers(){try{const d=await api('/api/admin/players');$('playersTable').innerHTML='';const table=document.createElement('table');table.className='players-table';table.innerHTML='<thead><tr><th>მოთამაშე</th><th>თამაშები</th><th>მონეტები</th><th>ლიგა</th><th>RP</th><th>მოგება / წაგება</th></tr></thead>';const body=document.createElement('tbody');d.players.forEach(p=>{const tr=document.createElement('tr');[p.name,p.arenasPlayed,p.coins,p.rankedLeague,p.rankedRP,`${p.rankedWins} / ${p.rankedLosses}`].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td)});body.append(tr)});table.append(body);$('playersTable').append(table);if(!d.players.length)$('playersTable').textContent='მოთამაშეები ჯერ არ არიან.'}catch(e){message(e.message)}}
async function loadAdmins(){try{const d=await api('/api/admin/admins');adminCache=d.admins;$('adminsList').innerHTML='';d.admins.forEach(a=>{const row=document.createElement('div');row.className='admin-row';const info=document.createElement('div');const title=document.createElement('b');title.textContent=a.username+(a.role==='owner'?' · OWNER':'');const small=document.createElement('small');small.textContent=a.role==='owner'?'სრული წვდომა':(a.permissions.map(p=>PERMISSIONS.find(x=>x[0]===p)?.[1]||p).join(' · ')||'უფლებები არ აქვს');info.append(title,small);row.append(info);if(a.role!=='owner'){const del=document.createElement('button');del.textContent='წაშლა';del.onclick=()=>removeAdmin(a.id);row.append(del)}$('adminsList').append(row)})}catch(e){message(e.message)}}
async function removeAdmin(id){if(!confirm('ნამდვილად გსურს ამ ადმინისტრატორის წაშლა?'))return;try{await api('/api/admin/admins/'+encodeURIComponent(id),{method:'DELETE'});message('ადმინისტრატორი წაიშალა.');loadAdmins()}catch(e){message(e.message)}}
$('loginForm').onsubmit=async e=>{
  e.preventDefault();
  const button=e.currentTarget.querySelector('button');
  button.disabled=true;
  message('','authMessage');
  try{
    const body={password:$('loginPassword').value};
    if(staff)body.username=$('loginUsername').value;
    const d=await api('/api/admin/login',{method:'POST',body:JSON.stringify(body)});
    showDashboard(d.admin);
  }catch(err){message(err.message,'authMessage')}
  finally{button.disabled=false;$('loginPassword').value=''}
};

$('addAdminForm').onsubmit=async e=>{e.preventDefault();const permissions=[...$('permissionChoices').querySelectorAll('input:checked')].map(x=>x.value);try{await api('/api/admin/admins',{method:'POST',body:JSON.stringify({username:$('newAdminUsername').value,password:$('newAdminPassword').value,permissions})});$('addAdminForm').reset();message('ახალი ადმინისტრატორი წარმატებით დაემატა.');loadAdmins()}catch(err){message(err.message)}};
$('logoutBtn').onclick=async()=>{await api('/api/admin/logout',{method:'POST'});location.reload()};$('refreshPlayers').onclick=loadPlayers;
document.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===btn));['overview','players','admins'].forEach(t=>$('tab-'+t).classList.toggle('hidden',t!==btn.dataset.tab));if(btn.dataset.tab==='players')loadPlayers();if(btn.dataset.tab==='admins')loadAdmins()});
(async()=>{try{
  const status=await api('/api/admin/status');
  if(status.loggedIn)showDashboard((await api('/api/admin/me')).admin);
  else if(!staff&&status.setupRequired)message('მთავარი ადმინისტრატორის შესვლა ჯერ არ არის ჩართული.','authMessage');
}catch(e){message(e.message,'authMessage')}})();
