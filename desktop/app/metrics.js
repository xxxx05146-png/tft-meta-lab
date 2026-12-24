'use strict';
function drawMetrics(){
 const byUnit=$('table').value==='unit-stats', source=bundle[$('table').value], data=bundle.manifest.live;
 const q=norm($('lookup').value), order=$('sortMetric').value;
 const stamp=byUnit?data.unitStats:data.itemStats;
 const rows=source.filter(r=>norm([label(r.id),U[r.id]?.nameEn,I[r.id]?.nameEn,r.id].join(' ')).includes(q))
  .sort((a,b)=>(a[order]-b[order])*(order==='averagePlace'?1:-1));
 $('detailStamp').textContent=rows.length+' / '+source.length+' · '+when(stamp.sourceUpdatedAt);
 $('metricInfo').textContent='MetaTFT · Xếp hạng 1100 · Cửa sổ yêu cầu '+data.requestedDays+' ngày · '+
   stamp.sourceSamples.map(x=>x.patch+(x.b_patch_version||'')+' · '+fmt(x.count)+' mẫu').join(', ')+
   '. Tướng và trang bị thường đi cùng lấy từ mẫu riêng gồm '+fmt(data.unitItems.sourceObservations)+' lượt.';
 $('metricList').innerHTML='<div class="metricHead metricRow"><span>'+(byUnit?'Tướng':'Trang bị')+'</span><span>Hạng TB</span><span>Top 4</span><span>Top 1</span><span>Số lượt</span><span>'+(byUnit?'Đồ thường dùng':'Tướng thường cầm')+'</span></div>'+
  rows.map(r=>'<div class="metricRow"><div class="row">'+(byUnit?photo(r.id):item(r.id))+'<b>'+safe(label(r.id))+'</b></div><span>'+r.averagePlace.toFixed(2)+'</span><b class="accent">'+pct(r.topFourRate)+'</b><span>'+pct(r.firstPlaceRate)+'</span><span>'+fmt(r.count)+'</span><div class="row">'+(byUnit?r.commonItems.slice(0,5).map(item).join(''):rowOf(r.commonHolders.slice(0,5),false))+'</div></div>').join('');
}
function syncStatus(message){
 const old=Date.now()-Date.parse(ranked.asOf)>24*3600000;
 $('syncState').textContent=(old?'Số liệu đã quá 24 giờ · ':'')+message;
 $('syncState').className=old?'gold':'';
 $('version').title=when(ranked.asOf)+' · '+message;
}
async function update(manual=false){
 const b=$('update');if(b.disabled)return;
 b.disabled=true;b.textContent='Đang kiểm tra…';
 try{
   const next=await downloadSnapshot(bundle);
   if(next){
    // One write keeps the previous snapshot valid if offline, interrupted or out of space.
    localStorage.setItem(bundleKey,JSON.stringify(next));
    bundle=next; ranked=next.ranked; guides=next['academy-guides'];sortGuides();
    selected=guides.find(g=>g.id===selected.id)||guides[0];
    const scroll=$('detail').scrollTop;
    planner();version();drawList();detail();$('detail').scrollTop=scroll;
    stats();drawMetrics();desk?.refresh();
   }
   syncStatus(next?'Đã cập nhật':'Đã kiểm tra');
   if(manual)toast((next?'Đã cập nhật · ':'Đang dùng bản mới nhất đã xác minh · ')+when(ranked.asOf));
 }catch(err){
   syncStatus('Đang dùng bản lưu');
   if(manual)toast('Chưa cập nhật được. Đang dùng dữ liệu lúc '+when(ranked.asOf));
 }finally{b.disabled=false;b.textContent='Cập nhật'}
}
let delayed;
function scheduleUpdate(){
 clearTimeout(delayed);
 delayed=setTimeout(()=>{if(navigator.onLine)update();else syncStatus('Ngoại tuyến')},2300);
}
function startMetrics(){
 $('lookup').oninput=$('table').onchange=$('sortMetric').onchange=drawMetrics;
 drawMetrics();syncStatus('Bản lưu');scheduleUpdate();
 window.addEventListener('online',scheduleUpdate);
 window.addEventListener('offline',()=>syncStatus('Ngoại tuyến'));
 setInterval(scheduleUpdate,3600000);
}
