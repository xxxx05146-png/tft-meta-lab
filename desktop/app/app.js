'use strict';
const $=id=>document.getElementById(id), desk=window.desktop;
const view=new URLSearchParams(location.search).get('view')||'main';
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s).normalize('NFD').replace(/\p{Mark}|[^a-zA-Z0-9đĐ]/gu,'').toLowerCase().replaceAll('đ','d');
const fmt=n=>n.toLocaleString('vi-VN'), pct=n=>(100*n).toFixed(1)+'%';
const when=s=>new Date(s).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
const U=Object.fromEntries(DATA.champions.map(c=>[c.id,c])), A=Object.fromEntries(DATA.augments.map(a=>[a.apiId,a.name])), I=Object.fromEntries(DATA.items.map(i=>[i.id,i]));
const name=id=>U[id]?.name??I[id]?.name??A[id]??id.replace(/^DA_/,'').replace(/([a-z])([A-Z])/g,'$1 $2');
const path=id=>'img/'+encodeURIComponent(id)+'.png';
const photo=(id,cl='')=>U[id]?.shopUnit?'<img class="portrait c'+U[id].cost+' '+cl+'" src="'+path(id)+'" alt="'+safe(name(id))+'" title="'+safe(name(id))+'">':'';
const recipe=id=>I[id]?.recipe?.map(name).join(' + ')||'';
const item=id=>'<img class="item" src="'+path(id)+'" title="'+safe(name(id)+(recipe(id)?' · '+recipe(id):''))+'" alt="'+safe(name(id))+'">';
const rowOf=(ids,labels=true)=>'<div class="squad">'+ids.map(id=>labels?'<span>'+photo(id)+safe(name(id))+'</span>':photo(id,'smallunit')).join('')+'</div>';
const role=g=>U[g.carry]?.role.includes('Attack')?'AD':U[g.carry]?.role.includes('Magic')?'AP':'Lai';
const style=g=>g.strategy.includes('Reroll')?'Reroll '+g.strategy[0]+' vàng':g.strategy.replace('4-Cost ','');
const desc=g=>[style(g),role(g),name(g.carry)].map(safe).join(' · ');
const guidesKey='lab-guides-v1', pinKey='lab-pin-v1', statsKey='lab-meta-v1';
function saved(key,def){try{return JSON.parse(localStorage.getItem(key))||def}catch{return def}}
let ranked=saved(statsKey,DATA.ranked), guides=saved(guidesKey,DATA['academy-guides']);
const sortGuides=()=>guides.sort((a,b)=>'SABCX'.indexOf(a.tier)-'SABCX'.indexOf(b.tier));
sortGuides();
let selected=guides.find(g=>g.id===localStorage.getItem(pinKey))||guides[0],filter='Tất cả',timer;
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3500)}
function board(g){
 const cells=Array(28).fill('<div class="cell"><div class="hole"></div></div>');
 for(const u of g.finalBoard){
   const id=u.champion,c=U[id], stars=u.stars===3?'<em>★★★</em>':'';
   if(!Number.isInteger(u.boardIndex)||u.boardIndex<0||u.boardIndex>=28)continue;
   cells[u.boardIndex]='<div class="cell c'+(c?.cost||0)+'" title="'+safe([name(id),...u.items.map(name),c?.unlock].filter(Boolean).join(' · '))+'">'+
     (c?.shopUnit?photo(id):'<div class="hole">♫</div>')+stars+'<strong>'+safe(c?.shopUnit?name(id):name(id).replace('Thần Tượng Hỏa Ngục','Hỏa Ngục').replace('Đàn Ukulele','Ukulele'))+'</strong></div>';
 }
 return '<div class="board">'+[0,7,14,21].map(i=>'<div class="lane">'+cells.slice(i,i+7).join('')+'</div>').join('')+'</div>';
}
const gear=g=>g.finalBoard.filter(u=>u.items.length).sort((a,b)=>Number(b.champion===g.carry)-Number(a.champion===g.carry)||b.items.length-a.items.length);
const builds=g=>gear(g).map(u=>'<div class="build">'+photo(u.champion)+'<b>'+safe(name(u.champion))+'</b>'+u.items.map(item).join('')+'</div>').join('');
const augments=g=>'<div class="chips">'+g.augments.map(a=>'<span class="chip">'+safe(name(a))+'</span>').join('')+'</div>';
const tag=g=>'<span class="badge t'+safe(g.tier)+'">'+safe(g.tier)+'</span>';
const picks=new Set();
const label=id=>name(id)+(name(id)==='Akali'?(id.includes('KDA')?' K/DA':' True Damage'):'');
function tokens(g){
  const items=[...g.openingItems,...g.finalBoard.flatMap(u=>u.items)];
  return new Set([...g.finalBoard,...g.earlyBoard].map(u=>u.champion).concat(
    items,items.flatMap(i=>I[i]?.recipe||[]),g.augments));
}
const overlap=g=>[...picks].filter(id=>tokens(g).has(id));
function planner(){
 const options=[...new Set(guides.flatMap(g=>[...tokens(g)]))].filter(id=>!U[id]||U[id].shopUnit).sort((a,b)=>label(a).localeCompare(label(b),'vi'));
 $('options').replaceChildren(...options.map(id=>new Option(U[id]?'Tướng':I[id]?'Trang bị':'Lõi',label(id))));
 function refresh(){
  $('chosen').innerHTML=[...picks].map(id=>'<button class="chip" data-remove="'+safe(id)+'">'+safe(label(id))+' ×</button>').join('');
  drawList();
 }
 $('add').onclick=()=>{
  const id=options.find(id=>norm(label(id))===norm($('pick').value));
  if(!id)return toast('Chọn tên từ danh sách đề xuất.');
  picks.add(id);$('pick').value='';filter='Tất cả';$('search').value='';refresh();
 };
 $('pick').onkeydown=e=>{if(e.key==='Enter'){$('add').click();e.preventDefault()}};
 $('chosen').onclick=e=>{picks.delete(e.target.dataset.remove);refresh()};
 $('planner').ontoggle=()=>{if(!$('planner').open){picks.clear();refresh()}};
}
function drawList(){
 const q=norm($('search').value);
 let gs=guides.filter(g=>(filter==='Tất cả'||style(g).startsWith(filter)||role(g)===filter)&&norm([g.name,...g.finalBoard.flatMap(u=>[name(u.champion),U[u.champion]?.nameEn,...u.items.map(name)]),...g.augments.map(name)].join(' ')).includes(q));
 if(picks.size)gs=gs.filter(g=>overlap(g).length).sort((a,b)=>overlap(b).length-overlap(a).length).slice(0,3);
 $('detail').hidden=!gs.length;
 if(gs.length&&!gs.includes(selected)){selected=gs[0];detail()}
 $('count').textContent=gs.length+' / '+guides.length;
 $('filters').innerHTML=['Tất cả','AD','AP','Reroll','Fast 8','Fast 9'].map(f=>'<button data-f="'+f+'" class="'+(filter===f?'active':'')+'">'+f+'</button>').join('');
 $('list').innerHTML=gs.map(g=>'<button class="guide '+(g===selected?'chosen':'')+'" data-id="'+safe(g.id)+'">'+tag(g)+photo(g.carry)+'<div class="desc"><b>'+safe(g.name)+'</b><small>'+desc(g)+'</small>'+(picks.size?'<small class="accent">Khớp '+overlap(g).length+'/'+picks.size+' · '+overlap(g).map(id=>safe(label(id))).join(', ')+'</small>':'')+'</div>'+(localStorage.getItem(pinKey)===g.id?'<span class="accent">◆</span>':'')+'</button>').join('')||'<p class="empty">Thử bỏ bộ lọc hoặc tìm tên khác.</p>';
}
function detail(){
 const g=selected, pinned=g.id===localStorage.getItem(pinKey), unlocked=g.finalBoard.filter(u=>U[u.champion]?.unlock);
 $('detail').innerHTML='<div class="between"><div><div class="eyebrow">TFT Academy &nbsp; / &nbsp; Bậc '+safe(g.tier)+'</div><h1>'+safe(g.name)+'</h1><small>'+desc(g)+'</small></div><button class="primary" id="pin">'+(pinned?'Mở bàn đã ghim':'Ghim bài này')+'</button></div>'+
 '<section class="panel boardbox"><div class="between"><h3>Bàn cuối trận</h3><small>Hàng trước ở trên · <span class="gold">★★★</span> Mục tiêu 3 sao</small></div>'+board(g)+'</section>'+
 '<div class="pair"><div class="panel"><h3>Trang bị đề xuất</h3>'+builds(g)+'<small>Rê chuột lên đồ để xem công thức.</small></div><div class="panel"><h3>Lõi tham khảo</h3>'+augments(g)+'</div></div>'+
 '<div class="panel"><h3>Khởi đầu</h3>'+rowOf(g.earlyBoard.map(u=>u.champion))+
 '<div class="row"><p>Đồ ưu tiên</p>'+g.openingItems.map(item).join('')+'</div>'+
 (g.playbookVi?Object.entries(g.playbookVi).map(([stage,txt])=>'<p><b class="accent">Giai đoạn '+safe(stage)+' · </b>'+safe(txt)+'</p>').join(''):'')+
 (g.maxCap.length?'<h3>Phương án nâng trần</h3>'+rowOf(g.maxCap.map(u=>u.champion)):'')+'</div>'+
 (unlocked.length?'<div class="panel"><h3>Điều kiện mở khóa</h3>'+unlocked.map(u=>'<p><b>'+safe(name(u.champion))+'</b> · '+safe(U[u.champion].unlock)+'</p>').join('')+'</div>':'');
 $('pin').onclick=()=>{localStorage.setItem(pinKey,g.id);desk?.refresh();if(!pinned||!desk)toast('Đã ghim '+g.name);if(desk)desk.toggle('board',true);drawList();detail()};
 $('detail').scrollTop=0;
}
function floating(){
 $('float').hidden=false;document.body.classList.add('mini');
 const g=saved(guidesKey,DATA['academy-guides']).find(g=>g.id===localStorage.getItem(pinKey));
 $('float').innerHTML='<div class="pbar"><b class="accent">'+(view==='board'?'Bàn đã ghim · Alt Q':'Trang bị · Alt W')+'</b><button id="close">✕</button></div>'+
 (g?'<b>'+safe(g.name)+'</b><p class="info">'+desc(g)+'</p>'+(view==='board'?board(g)+augments(g):builds(g)+'<h3>Công thức</h3>'+
 [...new Set(gear(g).flatMap(u=>u.items))].map(id=>'<div class="recipe">'+item(id)+'<div><b>'+safe(name(id))+'</b><br>'+safe(recipe(id)||'Không có công thức')+'</div></div>').join('')):'<p>Chọn một đội hình trong Sổ đội hình, rồi bấm Ghim bài này.</p>');
 $('close').onclick=()=>desk?.hide();
}
function stats(){
 $('sample').textContent=fmt(ranked.total)+' lượt · '+when(ranked.asOf);
 const q=norm($('filterMeta').value),k=$('order').value;
 const rows=ranked.comps.filter(c=>norm([c.name,...c.units.map(u=>u.name)].join(' ')).includes(q)&&(!$('rare').checked||(c.playRate<.2&&c.top4>=.5))).sort((a,b)=>(a[k]-b[k])*(['place','playRate'].includes(k)?1:-1));
 $('stats').innerHTML='<div class="statsRow col"><span>Đội hình</span><span>Tướng</span><span>Hạng TB</span><span>Top 4</span><span>Top 1</span><span>Bài/lobby</span><span>Mẫu</span></div>'+rows.map(c=>'<div class="statsRow"><div><b>'+safe(c.name)+'</b><small>'+safe(c.style)+'</small></div>'+rowOf(c.units.map(u=>u.id),false)+'<b>'+c.place.toFixed(2)+'</b><b class="accent">'+pct(c.top4)+'</b><span>'+pct(c.win)+'</span><span>'+c.playRate.toFixed(2)+'</span><span>'+fmt(c.count)+'</span></div>').join('');
}
function version(){$('version').textContent='Mùa 19 · '+ranked.patch+' · '+new Date(ranked.asOf).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})}
async function update(){
 const b=$('update');b.disabled=true;b.textContent='Đang tải…';
 try{
 const root='https://raw.githubusercontent.com/xxxx05146-png/tft-meta-lab/main/';
 const load=async f=>{let r=await fetch(root+f,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error();return r.json()};
 const [d,gs]=await Promise.all([load('data/initial.json'),load('database/set-19/live/academy-guides.json')]);
 const live=d.datasets.find(d=>d.id==='metatft-live');
 if(live.set!==19||!(Date.parse(live.asOf)>=Date.parse(ranked.asOf))||!live.comps.length||!live.comps.every(c=>['count','place','top4','playRate','win'].every(k=>Number.isFinite(c[k]))&&c.units.every(u=>U[u.id]))||
 !gs.length||!gs.every(g=>g.set===19&&U[g.carry]&&[g.earlyBoard,g.finalBoard,g.maxCap,g.augments,g.openingItems].every(Array.isArray)&&g.finalBoard.every(u=>U[u.champion]&&Array.isArray(u.items))))throw Error();
 localStorage.setItem(statsKey,JSON.stringify(live));localStorage.setItem(guidesKey,JSON.stringify(gs));
 ranked=live;guides=gs;sortGuides();selected=guides.find(g=>g.id===selected.id)||guides[0];planner();version();drawList();detail();stats();desk?.refresh();toast('Đã đồng bộ · '+when(ranked.asOf));
 }catch{toast('Chưa lấy được bản phù hợp. Vẫn dùng dữ liệu đã lưu.')}
 finally{b.disabled=false;b.textContent='Cập nhật'}
}
async function bindKeys(){
 const on=$('keys').checked;localStorage.setItem('lab-keys',String(on));
 const result=await desk?.keys(on);
 $('keyState').textContent=!desk?'Bản xem thử':!on?'Đã tắt':result.board&&result.items?'':'Phím bị trùng. Dùng nút bên phải.';
}
if(view==='main'){
 $('keys').checked=localStorage.getItem('lab-keys')!=='false';$('keys').onchange=bindKeys;bindKeys();
 for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>{
  for(const btn of document.querySelectorAll('[data-tab]')){const active=btn===button;btn.classList.toggle('active',active);$(btn.dataset.tab).hidden=!active}
 };
 for(const b of document.querySelectorAll('[data-pop]'))b.onclick=()=>desk?desk.toggle(b.dataset.pop):toast('Mở bản Windows để dùng cửa sổ nổi.');
 $('about').onclick=()=>$('help').showModal();$('update').onclick=update;
 $('filters').onclick=e=>{if(e.target.dataset.f){filter=e.target.dataset.f;drawList()}};
 $('search').oninput=drawList;
 $('list').onclick=e=>{let id=e.target.closest('[data-id]')?.dataset.id;if(id){selected=guides.find(g=>g.id===id);drawList();detail()}};
 $('filterMeta').oninput=$('order').onchange=$('rare').onchange=stats;
 planner();version();drawList();detail();stats();
}else{floating();desk?.listen(floating);window.addEventListener('storage',floating)}
