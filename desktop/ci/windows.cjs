const { _electron: electron }=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path');
const executablePath=path.resolve('Thử nghiệm TFT/TFT-Meta-Lab.exe');
const rounds=Number(process.env.ROUNDS||5);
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
   console.log('GLOBAL_KEYS',registered);
   await page.locator('[data-tab=review]').evaluate(el=>el.click());
   await page.locator('#demo').evaluate(el=>el.click());
   await page.waitForFunction(()=>document.querySelector('#match').textContent.includes('8/8'));
   await page.locator('[data-tab=meta]').evaluate(el=>el.click());
   const rows=await page.locator('.statsRow').count();assert.ok(rows>35);
   console.log('MATCH_8_OF_8',i+1,'rows',rows-1,'errors',errors);
   assert.deepEqual(errors,[]);
  }finally{await app.close()}
 }
 console.log('WINDOWS_PASS',rounds,'launches',panels,'panels');
})().catch(e=>{console.error(e);process.exitCode=1});
