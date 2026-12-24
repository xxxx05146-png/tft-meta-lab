const { _electron: electron }=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path');
const executablePath=path.resolve('Thử nghiệm TFT/TFT-Meta-Lab.exe');
const rounds=Number(process.env.ROUNDS||50);
(async()=>{
 let last,panels=0;
 for(let i=0;i<rounds;i++){
  const app=await electron.launch({executablePath,args:['--user-data-dir='+path.resolve('profile')],timeout:40000});
  try{
   const page=await app.firstWindow();page.setDefaultTimeout(12000);
   const errors=[];app.context().on('weberror',e=>errors.push(String(e.error())));
   await page.locator('.guide').first().waitFor();
   const n=await page.locator('.guide').count();
   console.log('WINDOWS_START',i+1,await app.evaluate(({app})=>[process.platform,process.arch,process.versions.electron,app.getVersion()]),n);
   assert.ok(n>20);
   if(i===0){
     await page.waitForFunction(()=>document.querySelector('#syncState').textContent.includes('Đã'),null,{timeout:50000});
     console.log('AUTO_SYNC',await page.locator('#syncState').textContent());
     const result=await page.evaluate(async()=>{
       const prev=structuredClone(bundle);prev.ranked.asOf='2020-01-01';prev.manifest.statsUpdatedAt='2020-01-01';prev.revision=null;
       for(const k of ['unitStats','itemStats'])prev.manifest.live[k].sourceUpdatedAt='2020-01-01';
       const remote=await downloadSnapshot(prev);
       return [remote.revision,remote.ranked.asOf,remote.ranked.total,remote['unit-stats'].length,remote['item-stats'].length];
     });
     console.log('GITHUB_REMOTE_VALIDATED',JSON.stringify(result));
     const icons=await page.evaluate(async()=>{
       for(const id of DATA.icons){const im=new Image();im.src=path(id);await im.decode();if(!im.naturalWidth)throw Error(id)}
       return DATA.icons.length;
     });
     console.log('IMAGES_DECODED',icons);
   }
   if(i===1||i===2){
     assert.ok(await page.evaluate(()=>!!checkSnapshot(bundle).ranked.total));
     console.log('CACHE_RECOVERY_OK',i);
   }
   if(last)assert.equal(await page.evaluate(()=>localStorage.getItem('lab-pin-v1')),last);
   await page.locator('.guide').nth(i%n).evaluate(b=>b.click());
   last=await page.locator('.guide.chosen').getAttribute('data-id');
   const panel=async(id,click,selector)=>{
    const winPromise=app.waitForEvent('window',{timeout:15000});
    await page.locator(click).evaluate(b=>b.click());
    const p=await winPromise;
    await p.locator(selector).first().waitFor({state:'attached',timeout:10000});
    assert.equal(await p.locator('#float > b').textContent(),await page.locator('#detail h1').textContent());
    console.log('panel',id,await p.locator(selector).count());panels++;
   };
   await panel('board','#pin','.cell');
   await panel('items','[data-pop=items]','.build');
   const registered=await app.evaluate(({globalShortcut})=>['Alt+Q','Alt+W'].map(k=>globalShortcut.isRegistered(k)));
   assert.deepEqual(registered,[true,true]);
   console.log('GLOBAL_KEYS',registered);
   assert.equal(await page.locator('.cell').count(),28);
   const native=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().filter(w=>w.isAlwaysOnTop()).length);
   assert.equal(native,2);
   await page.evaluate(()=>{document.querySelectorAll('[data-tab=metrics]')[0].click()});
   assert.equal(await page.locator('.metricRow').count(),95);
   await page.selectOption('#table','item-stats');
   assert.ok(await page.locator('.metricRow').count()>130);
   if(i===0){
     for(const id of ['board','items']){
       const visible=()=>app.evaluate(({BrowserWindow},id)=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('view='+id)).isVisible(),id);
       assert.ok(await visible());
       await page.locator('[data-pop='+id+']').evaluate(b=>b.click());await page.waitForTimeout(220);
       assert.equal(await visible(),false);
       await page.locator('[data-pop='+id+']').evaluate(b=>b.click());await page.waitForTimeout(220);
       assert.ok(await visible());
     }
     console.log('NATIVE_TOGGLE_OK');
   }
   await page.locator('[data-tab=review]').evaluate(el=>el.click());
   await page.locator('#demo').evaluate(el=>el.click());
   await page.waitForFunction(()=>document.querySelector('#match').textContent.includes('8/8'));
   await page.locator('[data-tab=meta]').evaluate(el=>el.click());
   const rows=await page.locator('.statsRow').count();assert.ok(rows>35);
   console.log('MATCH_8_OF_8',i+1,'rows',rows-1,'errors',errors);
   if(i<2)await page.evaluate(idx=>localStorage.setItem('tft-meta-bundle-3',idx===0?'{':JSON.stringify({'academy-guides':[]})),i);
   if(i===2){
     await app.context().setOffline(true);
     await page.locator('#update').evaluate(b=>b.click());
     await page.waitForFunction(()=>!document.querySelector('#update').disabled);
     assert.ok(await page.locator('.guide').count()>20);
     console.log('OFFLINE_OK',await page.locator('#syncState').textContent());
   }
   assert.deepEqual(errors,[]);
  }finally{await app.close()}
 }
 console.log('WINDOWS_PASS',rounds,'launches',panels,'panels');
})().catch(e=>{console.error(e);process.exitCode=1});
