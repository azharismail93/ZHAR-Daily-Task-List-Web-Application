import fs from 'fs';import vm from 'vm';import assert from 'assert';
const src=fs.readFileSync(new URL('../web/sw.js',import.meta.url),'utf8');
for(const ios of [true,false]){let shown=[],log=[];const h={};
 const reg={getNotifications:async()=>[...shown],showNotification:async(title,o)=>{const n={title,...o,close(){shown=shown.filter(x=>x!==n)}};if(!ios)shown=shown.filter(x=>x.tag!==o.tag);shown.unshift(n);log.push(o.silent)}};
 const self={addEventListener:(k,f)=>h[k]=f,registration:reg,clients:{},skipWaiting(){}};vm.runInNewContext(src,{self,Date,Promise});
 const push=async t=>{let p;h.push({data:{json:()=>({title:t,body:'b'})},waitUntil:x=>p=x});await p;await new Promise(r=>setTimeout(r,3))};
 if(ios)shown=[{title:'old',tag:'tasks',close(){shown=shown.filter(x=>x!==this)}},{title:'older',tag:'tasks',close(){shown=shown.filter(x=>x!==this)}}];
 await push('1');assert.equal(shown.length,1);assert.equal(shown[0].title,'1');await push('2');assert.equal(shown.length,1);assert.equal(shown[0].title,'2');shown=[];await push('3');
 assert.deepEqual(log,[ios,true,false]);reg.getNotifications=async()=>{throw 1};await push('4');assert.equal(shown[0].title,'4');console.log(ios?'iPhone':'others','ok',log)}
