if(view==='main'){
 const canvas=$('photo'),ctx=canvas.getContext('2d'),pool=DATA.champions.filter(c=>c.shopUnit).sort((a,b)=>a.name.localeCompare(b.name,'vi'));
 const labels=c=>c.name+(c.name==='Akali'?(c.id.includes('KDA')?' K/DA':' True Damage'):'');
 let original, start, box, results=[], refs, generation=0,loadId=0;
 for(let i=1;i<=12;i++)$('slots').add(new Option(i,i,i===8,i===8));
 function clear(){generation++;results=[];$('picks').replaceChildren();$('match').replaceChildren();$('notice').textContent=''}
 function paint(){
  ctx.drawImage(original,0,0,canvas.width,canvas.height);
  const {x,y,w,h}=box;
  ctx.strokeStyle='#65ffdb';ctx.lineWidth=Math.max(1,canvas.width/650);ctx.strokeRect(x,y,w,h);
 }
 function show(img){
  clear();original?.close?.();original=img;start=null;
  let scale=Math.min(1,2400/img.width,1500/img.height);
  canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
  box={x:0,y:0,w:canvas.width,h:canvas.height};
  canvas.hidden=false;$('tip').hidden=true;$('scan').disabled=false;paint();
 }
 async function openFile(file){
  if(!file||!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>18*1024*1024)return toast('Chọn ảnh PNG, JPG hoặc WebP tối đa 18 MB.');
  const request=++loadId;
  try{
   const bitmap=await createImageBitmap(file);
   if(request!==loadId){bitmap.close();return}
   if(bitmap.width<16||bitmap.height<16||bitmap.width*bitmap.height>36000000){bitmap.close();return toast('Dùng ảnh từ 16 × 16 đến 36 triệu điểm ảnh.')}
   show(bitmap);
  }catch{if(request===loadId)toast('Không đọc được ảnh này.')}
 }
 $('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';await openFile(f)};
 $('zone').ondragover=e=>e.preventDefault();
 $('zone').ondrop=e=>{e.preventDefault();openFile(e.dataTransfer.files[0])};
 document.addEventListener('paste',e=>{if(!$('review').hidden&&e.clipboardData.files.length)openFile(e.clipboardData.files[0])});
 $('reset').onclick=()=>{loadId++;clear();original?.close?.();original=null;start=null;canvas.width=1;canvas.hidden=true;$('tip').hidden=false;$('scan').disabled=true};
 const coords=e=>{const r=canvas.getBoundingClientRect();return [Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*canvas.width),Math.round(Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))*canvas.height)]};
 canvas.onpointerdown=e=>{clear();start=coords(e);canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!start)return;const [x,y]=coords(e);box={x:Math.min(start[0],x),y:Math.min(start[1],y),w:Math.abs(start[0]-x),h:Math.abs(start[1]-y)};paint()};
 canvas.onpointercancel=canvas.onpointerup=()=>{start=null};
 $('slots').onchange=clear;
 const img=async id=>{const im=new Image();im.src=path(id);await im.decode();return im};
 const tile=document.createElement('canvas');tile.width=tile.height=12;
 const t=tile.getContext('2d',{willReadFrequently:true});t.imageSmoothingQuality='high';
 function signature(source,x,y,w,h){
   t.clearRect(0,0,12,12);t.drawImage(source,x,y,w,h,0,0,12,12);
   const px=t.getImageData(0,0,12,12).data,vec=[];
   // Ignore portrait borders and the usual item strip.
   for(let i=1;i<10;i++)for(let j=1;j<11;j++){const k=(i*12+j)*4;vec.push(px[k],px[k+1],px[k+2])}
   const mu=vec.reduce((a,b)=>a+b,0)/vec.length;
   const sigma=Math.sqrt(vec.reduce((a,b)=>a+(b-mu)**2,0))||1;
   return Float32Array.from(vec,x=>(x-mu)/sigma);
 }
 async function templates(){
   if(!refs)refs=Promise.all(pool.map(async c=>{
     const im=await img(c.id);
     const variants=[1,.9,.78].map(f=>signature(im,im.width*(1-f)/2,im.height*(1-f)/2,im.width*f,im.height*f));
     return {id:c.id,variants};
   }));
   return refs;
 }
 function identify(samples,db){
   const scores=db.map(({id,variants})=>{
     let best=-1;
     for(const a of samples)for(const b of variants){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];best=Math.max(best,s)}
     return {id,score:best};
   }).sort((a,b)=>b.score-a.score);
   const top=scores[0],uncertain=top.score<.66||top.score-scores[1].score<.07;
   return {id:top.score<.44?'':top.id,uncertain};
 }
 async function scan(){
   clear();const run=generation,n=Number($('slots').value),{x,y,w,h}=box;
   if(w/n<16||h<16||w/n/h<.68||w/n/h>2.1){$('notice').textContent='Hãy khoanh sát một hàng ảnh vuông và kiểm tra số ô.';return}
   $('notice').textContent='Đang đối chiếu với '+pool.length+' chân dung…';
   try{
    const db=await templates();if(run!==generation)return;
    const s=Math.min(h,w/n);
    for(let i=0;i<n;i++){
     const center=x+s/2+(n>1?(w-s)*i/(n-1):0);
     const samples=[];
     for(const dx of [-.05,0,.05])for(const f of [1,.9,.8]){
       samples.push(signature(original,(center+s*dx-f*s/2)*original.width/canvas.width,(y+h/2-f*s/2)*original.height/canvas.height,f*s*original.width/canvas.width,f*s*original.height/canvas.height));
     }
     results.push(identify(samples,db));
    }
    present();
   }catch{$('notice').textContent='Không đọc được chân dung. Hãy giữ nguyên thư mục img của ứng dụng.'}
 }
 $('scan').onclick=scan;
 $('demo').onclick=async()=>{
   const request=++loadId;const ids=['DA_Annie19','DA_Ashe19','DA_Lulu19','DA_Syndra19','DA_Taric19','DA_Yorick19','DA_Zac19','DA_Ziggs19'];
   const demo=document.createElement('canvas');demo.width=8*69-5;demo.height=64;
   const g=demo.getContext('2d');g.fillStyle='#0e1723';g.fillRect(0,0,demo.width,64);
   (await Promise.all(ids.map(img))).forEach((im,i)=>g.drawImage(im,69*i,0,64,64));
   if(request!==loadId)return;$('slots').value='8';show(demo);await scan()
 };
 function present(){
  const uncertain=results.filter(r=>r.uncertain).length;
  $('notice').textContent=(uncertain?uncertain+' ô viền vàng cần kiểm tra. ':'')+'Bấm vào tên tướng để sửa nhận diện. Mỗi tướng chỉ tính một lần.';
  $('picks').innerHTML=results.map((r,i)=>'<div>'+(photo(r.id)||'<div class="portrait">?</div>')+'<select data-slot="'+i+'" class="'+(r.uncertain?'uncertain':'')+'"><option value="">Bỏ ô</option>'+pool.map(c=>'<option '+(r.id===c.id?'selected':'')+' value="'+safe(c.id)+'">'+safe(labels(c))+'</option>').join('')+'</select></div>').join('');
  const set=new Set(results.map(r=>r.id).filter(Boolean));
  const matches=ranked.comps.map(c=>{
   const have=c.units.filter(u=>set.has(u.id)).length;
   return {c,have,score:have/(set.size+c.units.length-have)};
  }).filter(x=>x.have>=Math.min(2,set.size)&&x.have>0).sort((a,b)=>b.score-a.score||b.c.count-a.c.count).slice(0,3);
  $('match').innerHTML='<div class="panel"><h3>Ba đội hình gần nhất trong mẫu xếp hạng</h3><p>So sánh theo tướng trùng nhau. Tỷ lệ top 4 tính trên cả nhóm đội hình.</p>'+
    (matches.length?matches.map(({c,have})=>'<div class="build"><div class="spacer"><b>'+safe(c.name)+'</b><p>Trùng '+have+'/'+c.units.length+' tướng · Top 4 '+pct(c.top4)+' · '+fmt(c.count)+' mẫu</p><small>Khác với bàn của bạn · '+(c.units.filter(u=>!set.has(u.id)).map(u=>safe(u.name)).join(', ')||'Không thiếu tướng')+'</small></div>'+rowOf(c.units.map(u=>u.id),false)+'</div>').join(''):'<p>Chưa đủ tướng khớp. Kiểm tra các ô vừa nhận diện.</p>')+'</div>';
 }
 $('picks').onchange=e=>{results[Number(e.target.dataset.slot)]={id:e.target.value,uncertain:false};present()};
}
