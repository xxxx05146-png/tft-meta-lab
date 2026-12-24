const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root='Thử nghiệm TFT/resources/app';
const wanted=require('./hashes.json');
// Undo automatic CRLF conversion on Windows before checking the shipped bytes.
for(const file of Object.keys(wanted).filter(f=>!f.startsWith('img/'))){
 const dest=path.join(root,file);
 fs.writeFileSync(dest,fs.readFileSync(dest,'utf8').replace(/\r\n/g,'\n'));
}
const queue=Object.keys(wanted).filter(f=>f.startsWith('img/'));
const {catalog}=require('../../data/initial.json');
fs.mkdirSync(root+'/img',{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function download(){
 while(queue.length){
  const key=queue.pop(),id=path.basename(key,'.png');
  const url=(catalog.units[id]??catalog.items[id]).icon;
  assert.equal(new URL(url).origin,'https://ddragon.leagueoflegends.com');
  for(let pass=0;pass<3;pass++){
   try{
    const r=await fetch(url,{signal:AbortSignal.timeout(18000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    const bytes=Buffer.from(await r.arrayBuffer());assert.equal(bytes.readUInt32BE(0),0x89504e47);
    fs.writeFileSync(root+'/'+key,bytes);break;
   }catch(e){if(pass===2)throw Error(key+' '+e.message);await new Promise(res=>setTimeout(res,1400))}
  }
 }
}
Promise.all(Array.from({length:6},download)).then(()=>{
 const different=Object.keys(wanted).filter(k=>hash(fs.readFileSync(root+'/'+k))!==wanted[k]);
 console.log('Compared app package with local build:',Object.keys(wanted).length,'files; differences:',different);
 assert.deepEqual(different,[]);
});
