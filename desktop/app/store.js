'use strict';
const bundleKey='tft-meta-bundle-3';
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,140}$/.test(x);
function checkSnapshot(s,baseline){
  const ok=(v,msg='Dữ liệu thiếu hoặc sai cấu trúc')=>{if(!v)throw Error(msg)};
  const unique=(a,n)=>Array.isArray(a)&&a.length>0&&a.length===n&&new Set(a.map(x=>x.id)).size===n;
  const m=s.manifest,r=s.ranked,g=s['academy-guides'],us=s['unit-stats'],it=s['item-stats'];
  ok(m.set===19&&m.channel==='live'&&m.live.queue===1100&&r.set===19&&r.channel==='live'&&r.id==='metatft-live'&&r.clusterVersion===m.clusterVersion,'Sai mùa hoặc hàng chờ');
  ok(/^19\.\d+$/.test(m.live.patch)&&m.live.patch===r.patch&&m.statsUpdatedAt===r.asOf&&Number.isFinite(Date.parse(r.asOf)),'Sai phiên bản');
  ok(r.total===m.totalPlayerObservations&&Number.isSafeInteger(r.total)&&r.total>0);
  for(const x of [m.live.unitStats,m.live.itemStats]){
    ok(x.sourceSamples.length>0&&x.sourceSamples.every(a=>a.patch===r.patch&&a.count>0)&&Number.isFinite(Date.parse(x.sourceUpdatedAt)));
  }
  if(baseline){
    const old=baseline.manifest;
    ok(Number(r.patch.split('.')[1])>=Number(old.live.patch.split('.')[1])&&Date.parse(r.asOf)>=Date.parse(old.statsUpdatedAt)
      &&['unitStats','itemStats'].every(k=>Date.parse(m.live[k].sourceUpdatedAt)>=Date.parse(old.live[k].sourceUpdatedAt)),'Bản lưu mới hơn nguồn');
  }
  const champ=id=>validId(id)&&Object.hasOwn(U,id),itemId=id=>validId(id)&&Object.hasOwn(I,id);
  function verify(row,comp=false){
    const d=row.distribution;
    ok(validId(row.id)&&Array.isArray(d)&&d.length===8&&d.every(n=>Number.isSafeInteger(n)&&n>=0));
    const sum=d.reduce((a,b)=>a+b,0);
    ok(row.count===sum&&sum>0);
    const near=(expected,value)=>Number.isFinite(value)&&Math.abs(expected-value)<1e-8;
    ok(near(d.reduce((a,b,i)=>a+b*(i+1),0)/sum,comp?row.place:row.averagePlace)&&
       near(d.slice(0,4).reduce((a,b)=>a+b,0)/sum,comp?row.top4:row.topFourRate)&&
       near(d[0]/sum,comp?row.win:row.firstPlaceRate),'Sai thống kê hạng');
    if(comp)ok(near(8*sum/r.total,row.playRate)&&sum<=r.total);
  }
  ok(unique(r.comps,m.counts.compositions)&&unique(us,m.counts['unit-stats'])&&unique(it,m.counts['item-stats'])&&unique(g,m.counts['academy-guides']));
  for(const c of r.comps){
    verify(c,true);
    ok(typeof c.name==='string'&&c.name&&typeof c.style==='string'&&c.units.length&&c.units.every(x=>champ(x.id)&&typeof x.name==='string'));
  }
  for(const x of us){verify(x);ok(champ(x.id)&&x.commonItems.every(itemId))}
  for(const x of it){verify(x);ok(itemId(x.id)&&x.commonHolders.every(champ))}
  for(const a of g){
    ok(validId(a.id)&&a.set===19&&champ(a.carry)&&typeof a.strategy==='string'&&typeof a.name==='string'&&typeof a.tier==='string'&&a.openingItems.every(itemId)&&a.augments.every(id=>typeof id==="string"&&/^[A-Za-z0-9_+-]{1,140}$/.test(id)));
    ok(a.finalBoard.length>0&&new Set(a.finalBoard.map(u=>u.boardIndex)).size===a.finalBoard.length);
    ok(a.finalBoard.every(u=>Number.isInteger(u.boardIndex)&&u.boardIndex>=0&&u.boardIndex<28&&u.items.every(itemId)));
    ok([...a.finalBoard,...a.earlyBoard,...a.maxCap].every(u=>champ(u.champion)&&Array.isArray(u.items)&&u.items.every(itemId)));
    ok(['S','A','B','C','X'].includes(a.tier));
  }
  return s;
}
function bestSnapshot(){
 try{
   const saved=JSON.parse(localStorage.getItem(bundleKey));
   if(saved)return checkSnapshot(saved,DATA);
 }catch{}
 return DATA;
}
async function downloadSnapshot(current,fetcher=fetch){
 const owner='xxxx05146-png/tft-meta-lab';
 const signal=AbortSignal.timeout(32000);
 async function json(url){
    const response=await fetcher(url,{signal,cache:'no-store',credentials:'omit',redirect:'error'});
    if(!response.ok)throw Error('HTTP '+response.status);
    const text=await response.text();if(text.length>4000000)throw Error('Tệp quá lớn');
    return JSON.parse(text);
 }
 const {object}=await json('https://api.github.com/repos/'+owner+'/git/ref/heads/main');
 if(!/^[0-9a-f]{40}$/.test(object?.sha))throw Error('Không xác định được bản dữ liệu');
 const root='https://raw.githubusercontent.com/'+owner+'/'+object.sha+'/';
 const load=t=>json(root+'database/set-19/live/'+t+'.json');
 const manifest=await load('manifest');
 if(manifest.set!==19||manifest.channel!=='live')throw Error('Nguồn khác mùa');
 if(Date.parse(manifest.statsUpdatedAt)<Date.parse(current.ranked.asOf))return null;
 if(current.revision===object.sha)return null;
 const [d,g,u,i]=await Promise.all([json(root+'data/initial.json'),load('academy-guides'),load('unit-stats'),load('item-stats')]);
 const ranked=d.datasets.find(x=>x.id==='metatft-live');
 return checkSnapshot({revision:object.sha,manifest,ranked,'academy-guides':g,'unit-stats':u,'item-stats':i},current);
}
