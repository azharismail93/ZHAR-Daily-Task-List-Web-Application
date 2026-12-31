// The page itself: login, the day's list, voice input. Storage is in store.js.
{
const $=i=>document.getElementById(i),pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const date=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const plus=(k,n)=>{const d=date(k);d.setDate(d.getDate()+n);return key(d)};
const fmt=(k,o)=>date(k).toLocaleDateString(undefined,o);
/* the work edition has workdays only: on a weekend, "today" is the coming Monday; real is the actual date */
const off=k=>!APP.weekends&&date(k).getDay()%6===0,work=k=>{while(off(k))k=plus(k,1);return k},nextWork=k=>work(plus(k,1));
let real=key(new Date()),today=work(real),day=today,tasks=[],col=null,ready=false,status='Loading your tasks',editing=null;
const rows=new Map(),chain=new Map();

/* saving */
const say=t=>{$('hint').textContent=t;$('hint').hidden=!t};
let toastT;
const toast=(t,undo)=>{$('toast').firstChild.textContent=t;const b=$('toast').lastChild;b.hidden=!undo;b.onclick=()=>{$('toast').hidden=true;undo()};$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,7000)};
const write=(id,fn)=>{
  const p=(chain.get(id)||Promise.resolve()).then(()=>fn(col.doc(id))).catch(e=>{toast('That change could not be saved. Check your connection and try again.');throw e});
  chain.set(id,p.catch(()=>{}));return p};
const patch=(id,o)=>write(id,r=>r.update(o)).catch(()=>{});
const remove=id=>write(id,r=>r.delete()).catch(()=>{});
const add=raw=>{
  let t=raw.trim().replace(/\s+/g,' ');if(!t)return false;
  if(!col){say('Your list is not connected yet, so the task is still in the box. Try again in a moment.');return false}
  t=(t[0].toUpperCase()+t.slice(1)).slice(0,500);
  const id=col.doc().id,on=day,customer=$('cust').value||null,due=draftDue,files=draftFiles;
  write(id,r=>r.set({text:t,day:on,done:false,urgent:false,customer,due,files,created:Date.now()})).catch(()=>{if(!$('draft').value){$('draft').value=t;options($('cust'),customer);setDraftDue(due);setDraftFiles(files)}});
  options($('cust'),'');setDraftDue(null);setDraftFiles([]);
  toast('Added “'+(t.length>60?t.slice(0,60)+'…':t)+'”',()=>remove(id));return true};

/* drawing */
const WORDS=APP.words||['Urgent','In progress','Completed'];
const urgent=t=>!!t.urgent;
/* customers: a dropdown on each task, and the list in the menu */
let customers=[];
const options=(el,value)=>{
  const v=customers.some(c=>c.id===value)?value:'',sig=JSON.stringify(customers);
  if(el._sig!==sig){el._sig=sig;el.replaceChildren(new Option('No customer',''),...customers.map(c=>new Option(c.name,c.id)));if(!customers.length){const o=new Option('Add customers in the ⋯ menu','hint');o.disabled=true;el.append(o)}}
  if(el.value!==v)el.value=v;el.previousElementSibling.textContent=v?customers.find(c=>c.id===v).name:'+ Customer';el.parentNode.classList.toggle('none',!v)};
const setCustomers=l=>{customers=l.sort((a,b)=>a.name.localeCompare(b.name));options($('cust'),$('cust').value);listCustomers();draw()};
const openCustomers=()=>{ctell('');$('cname').value='';$('customers').showModal()};
const ctell=t=>{$('cmsg').textContent=t;$('cmsg').hidden=!t};
const listCustomers=()=>$('clist').replaceChildren(...customers.map(c=>{
  const li=document.createElement('li'),i=document.createElement('input'),b=document.createElement('button');
  i.value=c.name;i.maxLength=120;i.setAttribute('aria-label','Rename '+c.name);
  i.onchange=async()=>{const n=i.value.trim().replace(/\s+/g,' ');if(!n||n===c.name){i.value=c.name;return}
    try{await customerStore.rename(c.id,n);setCustomers(customers.map(x=>x.id===c.id?{...x,name:n}:x));ctell('Renamed to '+n+'.')}catch(e){i.value=c.name;ctell(e.code==='23505'?'You already have a customer with that name.':'Could not rename. Please try again.')}};
  b.type='button';b.textContent='Remove';b.setAttribute('aria-label','Remove '+c.name);
  b.onclick=async()=>{
    if(!b._sure){b._sure=1;b.textContent='Sure?';b.setAttribute('aria-label','Confirm removing '+c.name);setTimeout(()=>{b._sure=0;b.textContent='Remove';b.setAttribute('aria-label','Remove '+c.name)},4000);return}
    try{await customerStore.remove(c.id);tasks=tasks.map(t=>t.customer===c.id?{...t,customer:null}:t);setCustomers(customers.filter(x=>x.id!==c.id));if(col)col.refresh();ctell(c.name+' was removed.')}catch(e){ctell('Could not remove. Please try again.')}};
  li.append(i,b);return li}));
$('cform').onsubmit=async e=>{e.preventDefault();const n=$('cname').value.trim().replace(/\s+/g,' ');if(!n)return;
  if(customers.some(x=>x.name.toLowerCase()===n.toLowerCase()))return ctell('You already have a customer with that name.');
  try{setCustomers([...customers,await customerStore.add(n)])}catch(x){return ctell(x.code==='23505'?'You already have a customer with that name. Reload the page to see it.':'Could not add that customer. Please try again.')}
  $('cname').value='';ctell(n+' was added.')};
$('cust').onchange=()=>options($('cust'),$('cust').value);

/* files: photos and documents on a task */
let draftFiles=[],filesOf=null;
const fileTag=(b,f)=>{const n=(f||[]).length;b.firstElementChild.textContent=n?n+(n===1?' file':' files'):'+ File';b.classList.toggle('none',!n)};
const setDraftFiles=f=>{draftFiles=f;fileTag($('dfile'),f)};
const ftell=t=>{$('fmsg').textContent=t;$('fmsg').hidden=!t};
const mb=n=>n<1e6?Math.max(1,Math.round(n/1000))+' KB':(n/1e6).toFixed(1)+' MB';
const inUse=()=>new Set([...tasks.flatMap(t=>t.files||[]),...draftFiles].map(f=>f.path));
const dropFiles=f=>{const used=inUse();return fileStore.remove(f.map(x=>x.path).filter(p=>!used.has(p))).catch(()=>{})}; /* only if no task has them, as after Undo */
const showFiles=async()=>{
  const me=filesOf,list=me.get();$('fnone').hidden=list.length>0;let links=[];
  if(list.length)try{links=await fileStore.links(list)}catch(e){ftell('The files could not be opened. Check your connection and try again.')}
  if(filesOf!==me)return;
  $('flist').replaceChildren(...list.map((f,i)=>{
    const li=document.createElement('li'),a=document.createElement('a'),d=document.createElement('div'),z=document.createElement('small'),b=document.createElement('button'),url=links[i];let p;
    if(url&&/^image/.test(f.type)){p=document.createElement('img');p.alt='';p.loading='lazy';p.src=url}else{p=document.createElement('span');p.className='doc';p.textContent=f.name.includes('.')?f.name.split('.').pop().slice(0,4).toUpperCase():'FILE'}
    if(url){a.href=url;a.target='_blank';a.rel='noopener'}
    z.textContent=mb(f.size);d.append(f.name,z);a.append(p,d);
    b.type='button';b.textContent='Remove';b.setAttribute('aria-label','Remove '+f.name);
    b.onclick=async()=>{if(!b._sure){b._sure=1;b.textContent='Sure?';setTimeout(()=>{b._sure=0;b.textContent='Remove'},4000);return}
      await me.set(me.get().filter(x=>x.path!==f.path));dropFiles([f]);ftell(f.name+' was removed.');showFiles()};
    li.append(a,b);return li}))};
const openFiles=(get,set)=>{filesOf={get,set};ftell('');$('flist').replaceChildren();$('filebox').showModal();showFiles()};
const addFiles=async input=>{
  const picked=[...input.files],me=filesOf,who=user&&user.id;input.value='';if(!picked.length||!me)return;
  const box=$('filebox').querySelector('.pick'),bad=[];box.classList.add('busy');let n=0;
  for(const f of picked){
    ftell('Uploading '+(++n)+' of '+picked.length+': '+f.name);
    if(me.get().length>=10){bad.push(f.name+': a task can have 10 files at most.');continue}
    try{const x=await fileStore.add(who,f);await me.set([...me.get(),x]);if(filesOf===me)await showFiles()}
    catch(e){bad.push(f.name+': '+(e.code==='type'?'this kind of file can’t be added.':e.code==='size'?'it is over 10 MB.':/security policy/i.test(e.message||'')?'your 200 MB of space is full. Remove some files first.':'it could not be uploaded. Check your connection and try again.'))}}
  box.classList.remove('busy');if(filesOf===me)ftell(bad.length?bad.join(' '):picked.length===1?'Added.':picked.length+' files added.')};
$('fphoto').onchange=e=>addFiles(e.target);$('fdoc').onchange=e=>addFiles(e.target);
$('fclose').onclick=()=>$('filebox').close();$('filebox').onclose=()=>{filesOf=null};
$('filebox').onclick=e=>{if(e.target===$('filebox'))$('filebox').close()};
$('dfile').onclick=()=>openFiles(()=>draftFiles,setDraftFiles);
let tidied=null;
const tidyFiles=()=>{if(tidied===opened||tasks.length>=1000)return;tidied=opened;fileStore.unused(opened,inUse()).then(p=>fileStore.remove(p)).catch(()=>{})};

/* due dates: a tag on each task, with quick choices or a calendar */
let draftDue=null,dueThen=null;
const dueTag=(el,k,done)=>{
  const o={weekday:'short',day:'numeric',month:'short'};if(k&&k.slice(0,4)!==real.slice(0,4)&&Math.abs(date(k)-date(real))>2592e6)o.year='numeric';
  el.firstElementChild.textContent=!k?'+ Due date':done?'Due '+fmt(k,o):k<real?'Overdue: '+fmt(k,o):k===real?'Due today':k===plus(real,1)?'Due tomorrow':'Due '+fmt(k,o);
  el.classList.toggle('none',!k);el.classList.toggle('over',!!k&&!done&&k<real);el.classList.toggle('soon',!!k&&!done&&k===real)};
const setDraftDue=k=>{draftDue=k;dueTag($('ddue'),k)};
const chooseDue=k=>{$('duebox').close();const f=dueThen;dueThen=null;if(f)f(k)};
const openDue=(now,then)=>{
  dueThen=then;const w=date(real).getDay(),seen=new Set(),q=[];
  for(const[n,k]of[['Today',real],['Tomorrow',plus(real,1)],APP.weekends?['This weekend',w&&w<6?plus(real,6-w):'']:['This Friday',w<5&&w?plus(real,5-w):''],['Next Monday',plus(real,(8-w)%7||7)],['In 1 week',work(plus(real,7))],['In 2 weeks',work(plus(real,14))]])if(k&&!off(k)&&!seen.has(k)){seen.add(k);q.push([n,k])}
  $('quick').replaceChildren(...q.map(([n,k])=>{const b=document.createElement('button'),m=document.createElement('small');b.type='button';m.textContent=fmt(k,{weekday:'short',day:'numeric',month:'short'})+(HOLIDAYS[k]?', holiday':'');b.append(n,m);b.setAttribute('aria-pressed',k===now);b.onclick=()=>chooseDue(k);return b}));
  $('dpick').value=now||'';$('dclear').hidden=!now;$('duebox').showModal()};
$('dpick').onchange=()=>{if($('dpick').value)$('dpick').dataset.v=$('dpick').value};
$('dpick').onblur=()=>{const v=$('dpick').dataset.v;delete $('dpick').dataset.v;if(v&&$('duebox').open)chooseDue(v)};
$('dclear').onclick=()=>chooseDue(null);
$('dclose').onclick=()=>{const v=$('dpick').dataset.v;delete $('dpick').dataset.v;if(v)chooseDue(v);else $('duebox').close()};
$('duebox').onclick=e=>{if(e.target===$('duebox'))$('dclose').click()};
$('ddue').onclick=()=>openDue(draftDue,setDraftDue);
$('cclose').onclick=()=>$('customers').close();
if(!APP.customers)for(const e of[$('custs'),$('cust').parentNode,$('hcust').parentNode])e.hidden=true;
$('customers').onclick=e=>{if(e.target===$('customers'))$('customers').close()};

const dayName=k=>k===plus(real,1)?'tomorrow':fmt(k,{weekday:'long'});
const make=id=>{
  const li=document.createElement('li');
  li.innerHTML='<div class="row"><button type="button" class="txt"><span></span><small></small></button><button type="button" class="del"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button></div><div class="state"><button type="button" class="urg"></button><button type="button" class="prog"></button><button type="button" class="fin"></button></div><div class="tags"><label class="pill"><span></span><select class="cust"></select></label><button type="button" class="pill due"><span></span></button><button type="button" class="pill file"><span></span></button><time></time></div><form class="edit" hidden><input class="t" aria-label="Task" maxlength="500"><input class="d" type="date" aria-label="Day"><button class="save">Save</button><button type="button" class="tom">Tomorrow</button></form>';
  const q=s=>li.querySelector(s),get=()=>tasks.find(t=>t.id===id);
  ['.urg','.prog','.fin'].forEach((c,i)=>q(c).textContent=WORDS[i]);q('.cust').parentNode.hidden=!APP.customers;
  q('.prog').onclick=()=>{const t=get();patch(id,t.done?{done:false,doneAt:null,progress:true}:{progress:!t.progress})};
  q('.fin').onclick=()=>{const t=get();patch(id,t.done?{done:false,doneAt:null}:{done:true,progress:false,doneAt:Date.now(),day:t.day<today?today:t.day})};
  q('.cust').onchange=e=>{patch(id,{customer:e.target.value||null})};
  q('.file').onclick=()=>openFiles(()=>(get()||{}).files||[],f=>patch(id,{files:f}));
  q('.due').onclick=()=>openDue(get().due,d=>patch(id,{due:d}));
  q('.urg').onclick=()=>patch(id,{urgent:!urgent(get())});
  q('.txt').onclick=()=>{const t=get();if(editing===id)editing=null;else{editing=id;q('.t').value=t.text;q('.d').value=t.day}draw();if(editing)q('.t').focus()};
  q('.edit').onsubmit=e=>{e.preventDefault();const x=q('.t').value.trim();const pickd=q('.d').value||get().day,d=work(pickd);if(d!==pickd)toast('Weekends are off, so this was moved to '+fmt(d,{weekday:'long',day:'numeric',month:'short'}));if(x)patch(id,d===get().day?{text:x}:{text:x,day:d,from:null});editing=null;draw()};
  q('.tom').onclick=()=>{const{day:old,from=null}=get();editing=null;const to=nextWork(today);patch(id,{day:to,from:null});toast('Moved to '+dayName(to),()=>patch(id,{day:old,from}));draw()};
  q('.del').onclick=()=>{const{id:_,...old}=get();if(editing===id)editing=null;remove(id).then(()=>setTimeout(()=>dropFiles(old.files||[]),9000));toast('Task deleted',()=>write(id,r=>r.set(old)).catch(()=>{}));draw()};
  return li};
const fill=(ul,items)=>{
  const keep=new Set(items.map(t=>t.id));
  for(const li of[...ul.children])if(!keep.has(li.dataset.id))li.remove();
  items.forEach((t,i)=>{
    let li=rows.get(t.id);if(!li){li=make(t.id);li.dataset.id=t.id;rows.set(t.id,li)}
    li.className=(t.done?'done ':'')+(urgent(t)?'urgent ':'')+(t.progress?'doing':'');
    const q=s=>li.querySelector(s);
    q('.txt span').textContent=t.text;q('small').textContent=t.from&&!t.done?'Carried over from '+fmt(t.from,{weekday:'short',day:'numeric',month:'short'}):'';
    options(q('.cust'),t.customer);q('.cust').setAttribute('aria-label','Customer for: '+t.text);dueTag(q('.due'),t.due,t.done);fileTag(q('.file'),t.files);{const c=new Date(t.created),e=q('time');e.dateTime=c.toISOString();e.textContent=c.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});e.title='Added '+c.toLocaleString();e.setAttribute('aria-label','Added '+e.textContent)}
    for(const[c,on,n]of[['.urg',urgent(t),WORDS[0]],['.prog',!!t.progress,WORDS[1]],['.fin',t.done,WORDS[2]]]){q(c).setAttribute('aria-pressed',on);q(c).setAttribute('aria-label',n+': '+t.text)}
    q('.del').setAttribute('aria-label','Delete: '+t.text);q('.d').min=today;{const n=dayName(nextWork(today));q('.tom').textContent='Move to '+n}q('.txt').setAttribute('aria-expanded',editing===t.id);
    q('.edit').hidden=editing!==t.id;
    if(ul.children[i]!==li)ul.insertBefore(li,ul.children[i]||null)})};
const order=(a,b)=>a.done-b.done||urgent(b)-urgent(a)||!!b.progress-!!a.progress||(a.due||'9999').localeCompare(b.due||'9999')||a.created-b.created;
const draw=()=>{
  $('date').textContent=fmt(day,{weekday:'long'})+', '+fmt(day,{day:'numeric',month:'long'});
  const list=tasks.filter(t=>t.day===day).sort(order),done=list.filter(t=>t.done).length;
  const year=day.slice(0,4),known=Object.keys(HOLIDAYS).some(k=>k.startsWith(year));
  $('hol').textContent=HOLIDAYS[day]?'Public holiday: '+HOLIDAYS[day]:known?'':'Public holidays for '+year+' are not listed yet';$('hol').hidden=!$('hol').textContent;
  const home=real===today?'today':fmt(today,{weekday:'long'});
  $('sub').textContent=status||(APP.sub?APP.sub(list.length,done,day,real):(real!==today&&day===today?'Next workday. ':'')+(list.length?(done===list.length?'All '+done+' done':done+' of '+list.length+' done'):day===real?'Today is clear':'No tasks on this day'));
  $('fill').style.width=list.length?done/list.length*100+'%':0;document.documentElement.style.setProperty('--share',list.length?done/list.length:0);
  $('today').disabled=day===today;$('today').textContent=day===today?home[0].toUpperCase()+home.slice(1):'Go to '+home;
  const mon=plus(day,-((date(day).getDay()+6)%7));
  $('week').innerHTML=(APP.weekends?[0,1,2,3,4,5,6]:[0,1,2,3,4]).map(i=>{const k=plus(mon,i),n=tasks.filter(t=>t.day===k&&!t.done).length;
    return`<button type="button" id="d${i}" data-k="${k}" class="${k===real?'now':''}${HOLIDAYS[k]?' ph':''}" aria-pressed="${k===day}" aria-label="${fmt(k,{weekday:'long',day:'numeric',month:'long'})}, ${HOLIDAYS[k]?'public holiday, ':''}${n} to do">${fmt(k,{weekday:'short'})}<b>${date(k).getDate()}</b>${n||(HOLIDAYS[k]?'':'&nbsp;')}${HOLIDAYS[k]?'<em>'+(APP.weekends?'PH':'Holiday')+'</em>':''}</button>`}).join('');
  fill($('list'),list);
  $('empty').hidden=!ready||list.length>0;if($('dash').open)dash()};
const go=k=>{day=k;editing=null;draw()};
$('week').onclick=e=>{const b=e.target.closest('button');if(b){go(b.dataset.k);const n=$(b.id);if(n)n.focus()}};
$('prev').onclick=()=>go(plus(day,-7));$('next').onclick=()=>go(plus(day,7));$('today').onclick=()=>go(today);
/* unfinished tasks from earlier days move to today, once the saved list is confirmed */
const moved=new Set();
const carry=()=>{if(!ready||!col)return;for(const t of tasks){if(t.done||editing===t.id||moved.has(t.id+today+t.day))continue;
  if(t.day<today){moved.add(t.id+today+t.day);patch(t.id,{day:today,from:t.from||t.day})}else if(off(t.day)){moved.add(t.id+today+t.day);patch(t.id,{day:work(t.day)})}}};
$('form').onsubmit=e=>{e.preventDefault();if(voice)return stopVoice();if(add($('draft').value)){$('draft').value='';say('')}};
const roll=()=>{const n=key(new Date());if(n!==real){real=n;const w=work(n);if(day===today)day=w;today=w;setDraftDue(draftDue);draw();carry()}};
setInterval(roll,30000);document.addEventListener('visibilitychange',roll);

/* voice: the browser's own speech recognition; if that fails, the person can choose
   the on-device model in voice/ (a large download, never started without asking) */
const SR=self.SpeechRecognition||self.webkitSpeechRecognition,canRecord=!!(navigator.mediaDevices&&(self.AudioContext||self.webkitAudioContext));
const memo=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}};
let own=memo('voice')==='own'&&canRecord,voice=null,rec=null,tape=null,lib=null,base='',heard='',quiet,trace='';
const show=()=>{$('draft').value=(base+heard).replace(/^\s+/,'')};
const mic=on=>{$('mic').classList.toggle('on',on);$('mic').setAttribute('aria-label',on?'Stop and add the task':'Add a task by voice')};
const choice=()=>{$('other').hidden=!canRecord||(!own&&!memo('voiceFailed'));$('other').textContent=own?'Use the browser’s voice input instead':'Use on-device voice instead (145 MB download, English only)'};
const showVoice=()=>{$('vown').hidden=!canRecord;$('vown').setAttribute('aria-pressed',own);$('vphone').setAttribute('aria-pressed',!own)};
const setOwn=v=>{own=v;memo('voice',v?'own':'browser');showVoice();choice()};
$('voiceb').onclick=()=>{menu(false);showVoice();$('vnote').hidden=true;$('voicebox').showModal()};
const vpick=v=>{setOwn(v);$('vnote').textContent=v?'On-device voice is on. Tap the microphone and speak: the first time takes a while, and your words are kept until it is ready.':'Your phone’s voice is on.';$('vnote').hidden=false};
$('vown').onclick=()=>vpick(true);$('vphone').onclick=()=>vpick(false);
$('vclose').onclick=()=>$('voicebox').close();$('voicebox').onclick=e=>{if(e.target===$('voicebox'))$('voicebox').close()};
$('other').onclick=()=>{setOwn(!own);say(own?'On-device voice is on. Use Wi-Fi: the first time you tap the microphone it downloads 145 MB.':'');choice()};
const keyboard=t=>{say(t+' You can also tap the text box and use the microphone on your phone’s keyboard.');choice()};
const begin=k=>{voice=k;base=$('draft').value.trim();if(base)base+=' ';heard='';mic(true);say('Listening. Say your task; it is added when you pause.')};
const plain=t=>{const x=t.replace(/^\s*(please\s+)?(add|create|make)\s+(a\s+|an\s+|the\s+)?(new\s+)?task\s*(to|for|called|:|,)?\s+/i,'');return x.trim()||t};
const finish=err=>{
  if(!voice)return;clearTimeout(quiet);voice=null;mic(false);
  if(heard.trim()){heard=plain(heard.trim());show();if(add($('draft').value.replace(/[.。]\s*$/,''))){$('draft').value='';say('')}return}
  if(err==='denied')keyboard('Microphone access is off for this site. Allow it in your browser’s settings, then reload.');
  else if(err==='failed'){memo('voiceFailed','1');keyboard('Your browser’s voice input did not work ('+trace+'). On iPhone, check that Dictation is on in Settings > General > Keyboard.')}
  else say('I didn’t catch anything. Tap the microphone to try again.')};
const stopVoice=()=>{if(voice==='own'){if(tape)tape.stop()}else if(rec){const r=rec;try{r.stop()}catch(e){}clearTimeout(quiet);quiet=setTimeout(()=>{if(rec===r&&voice){finish('failed');try{r.abort()}catch(e){}}},1500)}};
const listen=()=>{
  try{
    begin('browser');let err='';trace='it did not start';const r=rec=new SR();quiet=setTimeout(stopVoice,10000);
    r.lang=navigator.language||'en-US';r.interimResults=true;
    r.onstart=()=>trace='no sound arrived';r.onaudiostart=()=>trace='no speech was heard';
    r.onresult=e=>{if(rec!==r||!voice)return;heard=[...e.results].map(x=>x[0].transcript).join('');show();if(heard){clearTimeout(quiet);quiet=setTimeout(stopVoice,1800)}};
    r.onerror=e=>{trace=e.error;if(e.error==='not-allowed')err='denied';else if(e.error!=='no-speech'&&e.error!=='aborted')err='failed'};
    r.onend=()=>{if(rec===r)finish(err)};r.start();
  }catch(e){trace=e.message;finish('failed')}};

const getLib=()=>lib||(lib=import('./voice/voice.js').catch(e=>{lib=null;throw e}));
let size=145,pct=0,waiting=false;
const prog=()=>{if(waiting)say(pct<1?'Setting up voice for the first time: '+Math.floor(pct*100)+'% of '+size+' MB. Your recording is kept.':'Turning your words into text')};
const model=()=>getLib().then(v=>{size=v.megabytes;return v.load(p=>{pct=p;prog()})});
const speak=async()=>{
  const ctx=new(self.AudioContext||self.webkitAudioContext)();ctx.resume().catch(()=>{});
  begin('own');say('Starting the microphone');let at='microphone';
  try{
    const v=await getLib();tape=await v.record(ctx);
    const ok=model();ok.catch(()=>{});
    say('Listening. Say your task; it is added when you pause.');
    const audio=await tape.result;tape=null;mic(false);
    if(!audio){finish('');return}
    at='setup';waiting=true;prog();await ok;
    at='text';pct=1;prog();await new Promise(r=>setTimeout(r,50));
    heard=await v.transcribe(audio);waiting=false;
    finish('');
  }catch(e){
    waiting=false;tape=null;ctx.close().catch(()=>{});
    if(at==='microphone'&&e&&e.name==='NotAllowedError'){finish('denied');return}
    finish('');say('Voice stopped working at this step: '+at+' ('+String(e&&(e.name+': '+e.message)||e).slice(0,140)+'). You can use the microphone on your keyboard instead.')}};
$('mic').onclick=()=>{
  if(voice)return stopVoice();
  if(own)return speak();
  if(SR)return listen();
  memo('voiceFailed','1');keyboard('This browser has no voice input.')};
choice();

/* dashboard: what was completed, by day or week, together or by customer */
let hday=real,hmode='day',hgroup='all';
const doneDay=t=>t.doneAt?key(new Date(t.doneAt)):t.day; /* tasks ticked before times were kept count on their list's day */
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const press=(id,on)=>$(id).setAttribute('aria-pressed',on);
const count=n=>n+(n===1?' task':' tasks');
const dash=()=>{
  const fin=tasks.filter(t=>t.done).map(t=>({...t,on:doneDay(t)})),mon=plus(hday,-((date(hday).getDay()+6)%7)),week=[0,1,2,3,4,5,6].map(i=>plus(mon,i)),end=week[6];
  const isDay=hmode==='day',short={weekday:'short',day:'numeric',month:'short'},dm={day:'numeric',month:'short'};
  const inWeek=fin.filter(t=>t.on>=mon&&t.on<=end),cols=week.filter(k=>!off(k)||inWeek.some(t=>t.on===k)),shown=(isDay?inWeek.filter(t=>t.on===hday):inWeek).sort((a,b)=>a.on<b.on?-1:a.on>b.on?1:(a.doneAt||0)-(b.doneAt||0));
  press('hday',isDay);press('hweek',!isDay);press('hall',hgroup==='all');press('hcust',hgroup!=='all');
  $('hwhen').textContent=isDay?(hday===real?'Today, ':hday===plus(real,-1)?'Yesterday, ':'')+fmt(hday,short)+(HOLIDAYS[hday]?', public holiday':''):(real>=mon&&real<=end?'This week, ':'')+fmt(mon,dm)+' to '+fmt(end,dm);
  $('hnext').disabled=isDay?hday>=real||[1,2].some(n=>plus(hday,n)===real&&blank(real)&&date(hday).getDay()>4):end>=real;$('hnext').style.opacity=$('hnext').disabled?.35:1;
  $('hbig').firstChild.textContent=shown.length;$('hbig').lastChild.textContent=(shown.length===1?'task':'tasks')+' completed';
  const left=tasks.filter(t=>!t.done&&(isDay?t.day===today:t.day>=mon&&t.day<=(end>today?end:today))),open=left.length,doing=left.filter(t=>t.progress).length,before=fin.filter(t=>t.on>=plus(mon,-7)&&t.on<mon).length,diff=inWeek.length-before;
  const now=isDay?hday===real:real>=mon&&real<=end; /* unfinished tasks move on to real, so past days have none */
  $('hnote').textContent=[now?(open?count(open)+' still open'+(doing?', '+doing+' in progress':''):'Nothing left open'):'',isDay?'':diff?Math.abs(diff)+(diff>0?' more':' fewer')+' completed than the week before':'Same number completed as the week before'].filter(Boolean).join('. ');
  const per=cols.map(k=>inWeek.filter(t=>t.on===k).length),max=Math.max(1,...per);
  $('bars').replaceChildren(...cols.map((k,i)=>{const b=el('button'),p=el('span',null,'p'),bar=el('i'),l=el('span',fmt(k,{weekday:'short'}),'l');
    b.type='button';b.dataset.k=k;b.disabled=k>real;b.setAttribute('aria-pressed',isDay&&k===hday);b.setAttribute('aria-label',fmt(k,{weekday:'long',day:'numeric',month:'long'})+': '+count(per[i])+' completed');
    if(per[i]){p.append(String(per[i]));bar.style.height=per[i]/max*108+'px';p.append(bar)}
    l.append(el('small',date(k).getDate()));b.append(p,l);return b}));
  const name=t=>(customers.find(c=>c.id===t.customer)||{}).name||'No customer',time=t=>t.doneAt?new Date(t.doneAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):'';
  const by=hgroup==='cust'?name:t=>t.on,groups=new Map();
  for(const t of shown){const g=by(t);groups.set(g,[...(groups.get(g)||[]),t])}
  let list=[...groups];if(hgroup==='cust')list.sort((a,b)=>(a[0]==='No customer')-(b[0]==='No customer')||b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const top=Math.max(1,...list.map(g=>g[1].length));
  $('hlist').replaceChildren(...(list.length?list.map(([g,l])=>{
    const box=el('section',null,'grp'),hd=el('div'),ul=el('ul');hd.append(el('span',hgroup==='cust'?g:fmt(g,short)),el('span',String(l.length)));box.append(hd);
    if(hgroup==='cust'){const tr=el('div',null,'track'),b=el('i');b.style.width=l.length/top*100+'%';tr.append(b);box.append(tr)}
    ul.append(...l.map(t=>{const li=el('li'),what=el('div',t.text);if(hgroup==='all'&&name(t)!=='No customer')what.append(el('em',name(t)));li.append(what,el('small',hgroup==='cust'&&!isDay?fmt(t.on,short):time(t)));return li}));
    box.append(ul);return box}):[el('p',isDay?'No tasks completed on this day.':'No tasks completed this week.')]))};
$('hday').onclick=()=>{hmode='day';if(hday>real)hday=real;dash()};$('hweek').onclick=()=>{hmode='week';dash()};
$('hall').onclick=()=>{hgroup='all';dash()};$('hcust').onclick=()=>{hgroup='cust';dash()};
const blank=k=>off(k)&&!tasks.some(t=>t.done&&doneDay(t)===k);
const hgo=n=>{if(hmode==='day')do hday=plus(hday,n);while(blank(hday)&&hday<real);else hday=plus(hday,n*7);if(hday>real)hday=real;dash()};
$('hprev').onclick=()=>hgo(-1);$('hnext').onclick=()=>hgo(1);
$('bars').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled){hday=b.dataset.k;hmode='day';dash();$('bars').querySelector('[data-k="'+hday+'"]').focus()}};
$('dashb').onclick=()=>{menu(false);hday=real;while(blank(hday))hday=plus(hday,-1);$('dash').showModal();dash();$('dash').scrollTop=0};
$('hclose').onclick=()=>$('dash').close();

/* signing in */
let mode='in',user=null,opened=null;
const MODES={in:[APP.intro||'Sign in to see your list.','Sign in','Create an account'],up:['Create an account with the email that was invited.','Create account','I already have an account'],forgot:['Enter your email and we’ll send you a link to set a new password.','Send link','Back to sign in'],reset:['Choose a new password.','Save password','']};
const note=(t,bad)=>{$('msg').textContent=t;$('msg').hidden=!t;$('msg').classList.toggle('bad',!!bad)};
const setMode=m=>{mode=m;const[a,b,c]=MODES[m];$('intro').textContent=a;$('go').textContent=b;$('swap').textContent=c;$('swap').hidden=!c;$('forgot').hidden=m!=='in';
  $('lemail').hidden=m==='reset';$('email').required=m!=='reset';$('lpass').hidden=m==='forgot';$('pass').required=m!=='forgot';$('pass').autocomplete=m==='in'?'current-password':'new-password';note('')};
$('swap').onclick=()=>setMode(mode==='in'?'up':'in');$('forgot').onclick=()=>setMode('forgot');
const explain=e=>{const c=e.code||'',m=e.message||'';
  if(c==='invalid_credentials')return'That email and password don’t match. If you are new, create an account first.';
  if(c==='email_not_confirmed')return'Please confirm your email first, using the link we sent you.';
  if(/not been invited|Database error saving/i.test(m))return'This email has not been invited. Ask the owner of the app to invite it.';
  if(c==='email_address_not_authorized')return'The app can’t send email to this address yet. Ask the owner to set up email sending.';
  if(/rate_limit/.test(c))return'Too many emails or attempts just now. Please wait an hour and try again.';
  if(c==='weak_password')return'Please choose a stronger password.';
  if(c==='same_password')return'Please choose a password you have not used here before.';
  return m&&!/fetch/i.test(m)?m:'Could not reach the server. Check your connection and try again.'};
$('auth').onsubmit=async e=>{e.preventDefault();
  const email=$('email').value.trim(),password=$('pass').value,redirect=location.origin+'/';note('');$('go').disabled=true;
  try{
    if(mode==='in')check(await sb.auth.signInWithPassword({email,password}));
    else if(mode==='up'){const d=check(await sb.auth.signUp({email,password,options:{emailRedirectTo:redirect}}));
      if(!d.session){setMode('in');note('Almost done. Open the link we sent to '+email+', then sign in here. If nothing arrives, you may already have an account: try signing in or resetting your password.')}}
    else if(mode==='forgot'){check(await sb.auth.resetPasswordForEmail(email,{redirectTo:redirect}));setMode('in');note('If that email has an account, a link is on its way.')}
    else{check(await sb.auth.updateUser({password}));mode='in';view()}
    $('pass').value='';
  }catch(x){note(explain(x),true)}
  $('go').disabled=false};
$('out').onclick=async()=>{menu(false);memo('push','');await Promise.race([pushStore.off().catch(()=>{}),new Promise(r=>setTimeout(r,4000))]);sb.auth.signOut({scope:'local'})}; /* reminders stop on this device too */

/* the menu, and the owner's invite list */
const menu=on=>{$('items').hidden=!on;$('more').setAttribute('aria-expanded',on)};
$('more').onclick=()=>menu($('items').hidden);
document.addEventListener('click',e=>{if(!$('menu').contains(e.target))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('items').hidden){menu(false);$('more').focus()}});
const tell=t=>{$('imsg').textContent=t;$('imsg').hidden=!t};
$('people').onclick=()=>{menu(false);tell('');$('invites').showModal()};
$('custs').onclick=()=>{menu(false);openCustomers()};
/* theme picker; the themes are in theme.js */
const drawThemes=()=>$('tlist').replaceChildren(...Object.entries(THEMES).map(([n,[label,page,card,main]])=>{
  const b=document.createElement('button'),i=document.createElement('i');b.type='button';b.setAttribute('aria-pressed',n===theme);i.style.background=page;
  for(const c of[main,card]){const u=document.createElement('u');u.style.background=c;i.append(u)}
  b.append(i,label);b.onclick=()=>{setTheme(n);drawThemes();$('tlist').querySelector('[aria-pressed=true]').focus()};return b}));
$('look').onclick=()=>{menu(false);drawThemes();$('themes').showModal()};
$('lclose').onclick=()=>$('themes').close();
$('themes').onclick=e=>{if(e.target===$('themes'))$('themes').close()};

/* reminders: one notification an hour with what is left to do; sending is done by the server */
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const times=()=>({from_hour:+$('rfrom').value,to_hour:Math.max(+$('rfrom').value,+$('rto').value),every_hours:+$('revery').value});
const setTimes=t=>{$('rfrom').value=t.from_hour;$('rto').value=t.to_hour;$('revery').value=t.every_hours};
const rsay=t=>{$('rstate').textContent=t;$('rstate').hidden=!t};
for(const id of['rfrom','rto'])for(let h=0;h<24;h++)$(id).append(new Option(new Date(2026,0,1,h).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),h));
$('rabout').textContent='You get one notification at the start of the hour, listing '+(APP.customers?'your unfinished tasks for the day and their customers, Monday to Friday':'what’s left to do that day')+'. When everything is done, it stays quiet.';
let rOn=false;
const rshow=on=>{rOn=on;$('ron').hidden=on;$('rtest').parentNode.hidden=!on};
const remembered=()=>{try{const t=JSON.parse(memo('push')||'');return t&&t.every_hours?t:null}catch(e){return null}};
const openRem=async()=>{
  setTimes(remembered()||{from_hour:APP.hours[0],to_hour:APP.hours[1],every_hours:1});rshow(false);rsay('');$('rset').hidden=!pushStore.works;$('rembox').showModal();
  if(!pushStore.works)return rsay(ios()&&!inApp()?'On iPhone this works only from the Home Screen icon. Tap ⋯ > Add to Home Screen, open the app from its icon, then come back here.':'This browser can’t show notifications.');
  if(Notification.permission==='denied')return rsay('Notifications are blocked for this app. Allow them in your phone’s Settings > Notifications, then try again.');
  try{const t=await pushStore.get();if(t){setTimes(t);rshow(true);rsay('Reminders are on.')}}catch(e){rsay('Your settings could not be loaded. Check your connection and try again.')}};
$('remind').onclick=()=>{menu(false);openRem()};
const rbusy=async(b,f)=>{b.disabled=true;try{await f()}finally{b.disabled=false}};
$('ron').onclick=()=>rbusy($('ron'),async()=>{
  const ok=await Notification.requestPermission(); /* first, while the tap still counts */
  if(ok!=='granted')return rsay('Notifications were not allowed, so reminders are still off. You can allow them in your phone’s Settings > Notifications.');
  try{const t=times();await pushStore.on(t);setTimes(t);memo('push',JSON.stringify(t));rshow(true);rsay('Reminders are on. Tap “Send one now” to see what they look like.')}catch(e){rsay('Reminders could not be turned on. Check your connection and try again.')}});
$('roff').onclick=()=>rbusy($('roff'),async()=>{try{await pushStore.off();memo('push','');rshow(false);rsay('Reminders are off.')}catch(e){rsay('Could not turn them off. Please try again.')}});
$('rtest').onclick=()=>rbusy($('rtest'),async()=>{rsay('Sending');try{await pushStore.test();rsay('Sent. It should arrive in a few seconds.')}catch(e){rsay('It could not be sent. Please try again in a moment.')}});
for(const id of['rfrom','rto','revery'])$(id).onchange=async()=>{const t=times();setTimes(t);if(!rOn)return;try{await pushStore.change(t);memo('push',JSON.stringify(t));rsay('Saved.')}catch(e){rsay('That could not be saved. Please try again.')}};
$('rclose').onclick=()=>$('rembox').close();
$('rembox').onclick=e=>{if(e.target===$('rembox'))$('rembox').close()};
/* phones sometimes drop the link to the server: set it up again on opening the app, and follow the time zone */
const keepPush=async()=>{const want=remembered();if(!want||!pushStore.works||Notification.permission!=='granted')return;
  try{const t=await pushStore.get();if(!t)await pushStore.on(want);else if(t.tz!==pushStore.zone())await pushStore.change(want)}catch(e){}};

/* updates: a new version loads by itself on coming back to the app, unless something is being typed or shown */
const version=document.querySelector('meta[name=version]').content;$('ver').textContent='Version '+version;
const latest=()=>fetch('version.txt',{cache:'no-store'}).then(r=>r.ok?r.text():'').then(t=>t.trim()).catch(()=>'');
const busy=()=>voice||waiting||editing||$('draft').value.trim()||draftFiles.length||draftDue||$('cust').value||document.querySelector('dialog[open]')||$('pass').value||mode!=='in';
let triedFor='';
const update=async()=>{const v=await latest();if(!/^[0-9a-f]{7}$/.test(v)||v===version||busy())return;
  try{triedFor=sessionStorage.getItem('updated')||'';if(triedFor===v)return;sessionStorage.setItem('updated',v)}catch(e){return} /* once for each version, so it can never loop */
  await Promise.all(chain.values());location.reload()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});

/* adding the app to the Home Screen: one tap where the browser allows it, otherwise the steps */
let installer=null;
const inApp=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
const showInst=()=>{$('inst').hidden=inApp()};showInst();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e});
addEventListener('appinstalled',()=>{installer=null;$('inst').hidden=true});
$('inst').onclick=async()=>{menu(false);
  if(installer){const p=installer;installer=null;try{await p.prompt()}catch(e){}return}
  const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(ua)&&navigator.maxTouchPoints>1),share='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  $('steps').innerHTML=(ios?['Tap the <b>Share</b> button'+share+'. If you can’t see it, tap <b>⋯</b> first.','Scroll down and tap <b>Add to Home Screen</b>.','Tap <b>Add</b>.']:/Android/.test(ua)?['Tap the <b>⋮</b> menu in your browser.','Tap <b>Add to Home screen</b> or <b>Install app</b>.','Confirm with <b>Add</b> or <b>Install</b>.']:['Open your browser’s menu.','Choose <b>Install</b> or <b>Add to Dock</b>, if your browser offers it. Otherwise, bookmark this page.']).map(x=>'<li>'+x+'</li>').join('');
  $('nnote').textContent=ios?'Apple only lets you do this yourself, so the app can’t do it for you. You may need to sign in again the first time.':'You may need to sign in again the first time.';
  $('instbox').showModal()};
$('nclose').onclick=()=>$('instbox').close();
$('instbox').onclick=e=>{if(e.target===$('instbox'))$('instbox').close()};
$('close').onclick=()=>$('invites').close();
$('invites').onclick=e=>{if(e.target===$('invites'))$('invites').close()}; /* a tap on the dimmed page */
const invites=async()=>{
  const{data}=await sb.from('invites').select('email,is_owner').order('created_at');
  const owner=!!user&&(data||[]).some(i=>i.is_owner&&i.email===user.email.toLowerCase());
  $('people').hidden=!owner||APP.space!=='work';if($('people').hidden)return;$('none').hidden=data.length>1;
  $('ilist').replaceChildren(...data.filter(i=>!i.is_owner).map(i=>{const li=document.createElement('li'),s=document.createElement('span'),b=document.createElement('button');
    s.textContent=i.email;b.type='button';b.textContent='Remove';b.setAttribute('aria-label','Remove '+i.email);
    b.onclick=async()=>{const{error}=await sb.from('invites').delete().eq('email',i.email);tell(error?'Could not remove that invite. Please try again.':i.email+' was removed.');invites()};
    li.append(s,b);return li}))};
$('iform').onsubmit=async e=>{e.preventDefault();const email=$('iemail').value.trim().toLowerCase();
  const{error}=await sb.from('invites').insert({email});
  if(error)return tell(error.code==='23505'?'That email is already invited.':'Could not add that invite. Please try again.');
  $('iemail').value='';tell('Invited. Now send them this address: '+location.host);invites()};

/* show the login page or the list */
const view=()=>{
  const inside=!!user&&mode!=='reset';$('login').hidden=inside;$('app').hidden=!inside;
  if(!inside){if(col)col.close();col=null;opened=null;tasks=[];ready=false;editing=null;rows.clear();$('list').replaceChildren();$('ilist').replaceChildren();$('people').hidden=true;menu(false);$('invites').close();$('customers').close();customers=[];$('clist').replaceChildren();options($('cust'),'');setDraftDue(null);setDraftFiles([]);tidied=null;$('filebox').close();$('flist').replaceChildren();$('duebox').close();$('instbox').close();$('themes').close();$('rembox').close();$('voicebox').close();$('dash').close();$('hlist').replaceChildren();$('draft').value='';$('toast').hidden=true;return}
  if(opened===user.id)return;
  if(col)col.close();
  opened=user.id;$('me').textContent=user.email;status='Loading your tasks';tasks=[];ready=false;moved.clear();draw();
  col=openTasks(l=>{tasks=l;ready=true;status='';draw();carry();tidyFiles()},()=>{status='Your tasks could not be loaded. Reload the page to try again.';draw()});
  options($('cust'),'');loadCustomers();invites();keepPush()};
const loadCustomers=()=>{if(!APP.customers)return;const who=opened;customerStore.list().then(l=>{if(opened===who&&JSON.stringify(l)!==JSON.stringify(customers)&&!$('customers').open)setCustomers(l)}).catch(()=>{})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&col){col.refresh();loadCustomers()}});
setMode('in');
const problem=new URLSearchParams(location.hash.slice(1)).get('error_description');
sb.auth.onAuthStateChange((event,session)=>setTimeout(()=>{ /* not inside the callback: Supabase holds a lock there */
  user=session&&session.user;if(event==='PASSWORD_RECOVERY')setMode('reset');
  view();if(problem&&!user)note('That link has expired or was already used. Please ask for a new one.',true)},0));
}
