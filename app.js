{
const C=window.COURSE,AUD=window.AUDIO||{},$=(q,e=document)=>e.querySelector(q),app=$('#app'),PRE=!!window.PREVIEW;
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const DAY=864e5,today=()=>{const d=new Date;d.setHours(0,0,0,0);return Math.round((d.getTime()-d.getTimezoneOffset()*6e4)/DAY)};
/* ---------- stan w telefonie ---------- */
const KEY='pt-kurs-v1';
let S={done:{},srs:{},own:[],set:{reader:null,rate:1},cur:null,own_n:0};
try{const x=JSON.parse(localStorage.getItem(KEY));if(x)S={...S,...x,set:{...S.set,...x.set}}}catch(e){}
if(!['k','m','iphone'].includes(S.set.reader))S.set.reader=null;
const rdr=()=>S.set.reader==='m'?'m':'k';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
try{navigator.storage?.persist?.()}catch(e){}
/* ---------- dźwięk ---------- */
const pl=$('#player'),SY=window.speechSynthesis;
let voice=null,chunks={},playId=0,utt=null,playUrl=null;
function pickVoice(){
  const v=(SY?.getVoices()||[]).filter(v=>/^pt[-_]PT/i.test(v.lang));
  voice=v.find(x=>/joana/i.test(x.name))||v[0]||null;
}
pickVoice();SY?.addEventListener?.('voiceschanged',pickVoice);
const SILENT='data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
let unlocked=false;const nch=v=>Object.values(AUD[v]||{}).reduce((m,a)=>Math.max(m,a[0]),0);
function unlock(){ // iPhone pozwala odtwarzać dźwięk dopiero po dotknięciu ekranu
  if(unlocked)return;unlocked=true;
  pl.src=SILENT;pl.play().catch(()=>{unlocked=false});
  warm();
}
const warm=()=>{const v=rdr();if(S.set.reader!=='iphone')for(let i=nch(v);i;i--)chunk(v+'-'+i).catch(()=>{})};
const chunk=n=>chunks[n]??=fetch(n+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>{ // indeks liczy od pierwszej ramki dźwięku, a przed nią może stać metryczka pliku (ID3 z informacją o pochodzeniu)
  const h=new Uint8Array(b,0,10);return h[0]===73&&h[1]===68&&h[2]===51?b.slice(10+(h[6]<<21|h[7]<<14|h[8]<<7|h[9])):b}).catch(e=>{delete chunks[n];throw e});
function stop(){playId++;try{SY?.cancel()}catch(e){}pl.onended=pl.onerror=null;pl.pause()}
function playUrlNow(url,rate,id){return new Promise((ok,no)=>{
  if(id!==playId)return ok();
  pl.onended=ok;pl.onerror=no;pl.src=url;pl.playbackRate=rate;pl.play().catch(no)})}
async function sayRec(t,rate,id){
  const v=rdr(),a=AUD[v]?.[t];if(!a)throw 0;
  const buf=await chunk(v+'-'+a[0]);if(id!==playId)return;
  if(playUrl)URL.revokeObjectURL(playUrl);
  playUrl=URL.createObjectURL(new Blob([buf.slice(a[1],a[1]+a[2])],{type:'audio/mpeg'}));
  return playUrlNow(playUrl,rate,id);
}
function sayTTS(t,rate,id){return new Promise((ok,no)=>{
  utt=new SpeechSynthesisUtterance(t);utt.lang='pt-PT';utt.voice=voice;utt.rate=rate;
  let on=false;utt.onstart=()=>on=true;utt.onend=ok;utt.onerror=e=>/cancel|interrupt/.test(e.error)?ok():no();
  SY.speak(utt);setTimeout(()=>{if(!on&&id===playId&&!SY.speaking){no()}},2500)})}
async function say(t,slow){
  stop();const id=playId,rate=(slow?.65:1)*S.set.rate;
  if(!voice)pickVoice();
  const rec=S.set.reader!=='iphone'||!voice,has=!!AUD[rdr()]?.[t];
  try{await (rec&&has?sayRec(t,rate,id):voice?sayTTS(t,rate*.95,id):Promise.reject())}
  catch(e){if(id!==playId)return;try{await (rec?(voice?sayTTS(t,rate,id):Promise.reject()):sayRec(t,rate,id))}catch(e){if(id===playId)flash('Nie udało się odtworzyć dźwięku. Dotknij „Posłuchaj” jeszcze raz.')}}
}
/* ---------- nagrywanie siebie ---------- */
let mr=null,mine=null,recTimer=0;
const canRec=!PRE&&!!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);
function dropMine(){if(mine)URL.revokeObjectURL(mine);mine=null}
async function record(btn,text){
  if(mr){mr.stop();return}
  stop();dropMine();btn.disabled=true;
  let st;try{st=await navigator.mediaDevices.getUserMedia({audio:true})}
  catch(e){btn.disabled=false;return flash('Brak zgody na mikrofon. Włączysz ją w Ustawieniach iPhone’a, w sekcji Safari, pozycja Mikrofon.')}
  if(!btn.isConnected){st.getTracks().forEach(t=>t.stop());return}
  const parts=[],m=mr=new MediaRecorder(st);
  m.ondataavailable=e=>parts.push(e.data);
  m.onstop=()=>{clearTimeout(recTimer);st.getTracks().forEach(t=>t.stop());mr=null;
    if(!btn.isConnected)return;
    mine=URL.createObjectURL(new Blob(parts,{type:m.mimeType}));
    btn.textContent='Nagraj jeszcze raz';btn.classList.remove('rec');const c=$('#cmp');if(c){c.hidden=false;$('#ci').hidden=false}};
  m.start();btn.disabled=false;btn.textContent='Zatrzymaj nagranie';btn.classList.add('rec');
  recTimer=setTimeout(()=>mr===m&&m.stop(),15000);
}
async function compare(t){stop();const id=playId;try{await playUrlNow(mine,1,id)}catch(e){return flash('Nie udało się odtworzyć nagrania.')}
  if(id!==playId)return;await new Promise(r=>setTimeout(r,350));if(id===playId)say(t)}
let ft;function flash(m){const f=$('#flash');if(!f)return;f.textContent=m;clearTimeout(ft);ft=setTimeout(()=>f.textContent='',7000)}
/* ---------- powtórki rozłożone w czasie ---------- */
const GAP=[1,3,7,14,30];
function grade(key,g){const o=S.srs[key]||{b:0};
  const b=g===2?Math.min(o.b+1,5):g===1?o.b:0;
  S.srs[key]={b,d:today()+(g===2?GAP[b-1]:1)};}
const item=k=>{const[r,i]=k.split(':');
  if(r==='s'){const x=C.S[i];return x&&{pl:x.pl,pt:x.pt,say:x.pt,n:x.n}}
  if(r==='w'){const x=C.W[i];return x&&{pl:x.pl,pt:x.pt,say:x.say||x.pt,word:1}}
  if(r==='o'){const x=S.own.find(o=>o.id==i);return x&&{pl:x.pl,pt:x.pt,say:x.pt,own:1}}
  if(r==='y'){const[a,b]=i.split('.'),x=C.L[a-1].say[b];return x&&{pl:x.pl,pt:x.pt,say:x.pt,n:x.n}}};
const due=(kinds,max,skip=[])=>Object.entries(S.srs).filter(([k,v])=>kinds.includes(k[0])&&v.d<=today()&&!skip.includes(k)&&(k[0]==='e'?C.E[k.slice(2)]:item(k))).sort((a,b)=>a[1].d-b[1].d||a[1].b-b[1].b).slice(0,max).map(x=>x[0]);
/* ---------- budowa sesji ---------- */
const ST=['Słuchaj i powtarzaj','Przypomnij sobie','Gramatyka','Słówka','Powiedz po portugalsku'];
function build(n){
  const L=C.L[n-1],q=[],sk=L.s.map(i=>'s:'+i);
  if(!L.rev)L.s.forEach(i=>q.push({c:'listen',g:0,i}));
  sk.forEach(k=>q.push({c:'recall',g:1,k}));
  due(['s','o'],L.rev?6:3,sk).forEach(k=>q.push({c:'recall',g:1,k,old:1}));
  if(L.tip)q.push({c:'tip',g:2,n});
  L.v.slice(0,2).forEach(v=>q.push({c:'conj',g:2,v}));
  L.e.forEach(i=>q.push({c:'ex',g:2,i}));
  due(['e'],L.rev?4:2,L.e.map(i=>'e:'+i)).forEach(k=>q.push({c:'ex',g:2,i:k.slice(2),old:1}));
  L.nw.forEach(i=>q.push({c:'new',g:3,i}));
  const wk=(L.nw.length?L.nw:shuf(L.rw).slice(0,10)).map(i=>'w:'+i);
  shuf(wk).forEach(k=>q.push({c:'recall',g:3,k}));
  due(['w'],L.rev?4:3,wk).forEach(k=>q.push({c:'recall',g:3,k,old:1}));
  L.say.forEach((_,i)=>q.push({c:'recall',g:4,k:'y:'+n+'.'+i,opt:1}));
  return q}
const shuf=a=>{a=[...a];for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}return a};
/* ---------- sprawdzanie wpisanej odpowiedzi ---------- */
const nrm=t=>t.toLowerCase().normalize('NFC').replace(/[’`´]/g,"'").replace(/\([^)]*\)/g,'').replace(/[.,!?;:„”"…]/g,' ').replace(/\s+/g,' ').trim();
const bare=t=>nrm(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const PRO=/^(eu|tu|nós|nos) /;
function check(inp,answers,word){
  if(!nrm(inp))return null;
  let c=[];answers.forEach(a=>{c.push(a);if(word)a.split(' / ').forEach(x=>c.push(x))});
  if(c.some(a=>nrm(a)===nrm(inp)))return 2;
  if(!word&&c.some(a=>nrm(a).replace(PRO,'')===nrm(inp).replace(PRO,'')))return 2;
  if(word&&c.some(a=>nrm(a).replace(/^(o|a|os|as) /,'')===nrm(inp)))return 1.5;
  if(c.some(a=>bare(a)===bare(inp)))return 1;
  return 0}
const MSG={2:['ok','Dobrze!'],1.5:['ok','Dobrze, pamiętaj też o rodzajniku.'],1:['err','Prawie. Sprawdź akcenty.'],0:['err','Inaczej niż w kursie. Porównaj z odpowiedzią poniżej.']};
/* ---------- ekrany ---------- */
const tiles=(()=>{ // wzór azulejos
  let s='';for(let y=0;y<2;y++)for(let x=0;x<14;x++)s+=`<use href="#t" x="${x*66}" y="${y*66}"/>`;
  return `<svg class="tiles" viewBox="0 0 924 132" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><g id="t"><rect width="66" height="66" fill="#fff"/><path d="M0 0h22A22 22 0 0 1 0 22zM66 0v22A22 22 0 0 1 44 0zM66 66H44A22 22 0 0 1 66 44zM0 66V44A22 22 0 0 1 22 66z" fill="#1a4fa3"/><path d="M0 0h11A11 11 0 0 1 0 11zM66 0v11A11 11 0 0 1 55 0zM66 66H55A11 11 0 0 1 66 55zM0 66V55A11 11 0 0 1 11 66z" fill="#ffc928"/><path d="M33 7c9 9 9 17 0 26-9-9-9-17 0-26zM33 59c9-9 9-17 0-26-9 9-9 17 0 26zM7 33c9-9 17-9 26 0-9 9-17 9-26 0zM59 33c-9-9-17-9-26 0 9 9 17 9 26 0z" fill="#1a4fa3"/><path d="M33 14c4 6 4 12 0 19-4-7-4-13 0-19zM33 52c4-6 4-12 0-19-4 7-4 13 0 19zM14 33c6-4 12-4 19 0-7 4-13 4-19 0zM52 33c-6-4-12-4-19 0 7 4 13 4 19 0z" fill="#8fb3ea"/><circle cx="33" cy="33" r="5" fill="#ffc928"/><path d="M.5.5h65v65H.5z" fill="none" stroke="#b9cbea"/></g></defs>${s}</svg>`})();
let offline=PRE?'preview':'wait';
const OFF={preview:'To podgląd. Nagrywanie siebie i działanie bez internetu włączą się dopiero w wersji zainstalowanej na telefonie.',wait:'Pobieram kurs na telefon (ok. 26 MB). Zostań na tym ekranie, aż zobaczysz, że jest gotowy.',ok:'Kurs jest zapisany w telefonie i działa bez internetu.',err:'Nie udało się zapisać kursu w telefonie. Sprawdź internet, zamknij aplikację i otwórz ją ponownie.'};
const ios=/iPhone|iPad/.test(navigator.userAgent),standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches;
function home(){
  leave();
  const nd=C.L.filter(l=>S.done[l.n]).length,nx=C.L.find(l=>!S.done[l.n]),cur=S.cur&&S.cur.n?C.L[S.cur.n-1]:null,go=cur||nx,d=due(['s','w','o'],99).length;
  app.innerHTML=`<header class="hero">${tiles}<div class="wrap">
  ${go?`<div><p>Sesja ${go.n} z ${C.L.length}</p><h1>${esc(go.t)}</h1></div><div class="bar" role="img" aria-label="Zrobione ${nd} z ${C.L.length}"><i style="width:${nd/C.L.length*100}%"></i></div><button class="pri" id="go">${cur?'Kontynuuj sesję':nd?'Zacznij następną sesję':'Zacznij pierwszą sesję'}</button>`:`<div><h1>Parabéns! Cały kurs zrobiony.</h1><p>Możesz powtarzać dowolne sesje.</p></div>`}
  </div></header><div class="wrap home">
  ${ios&&!standalone&&!PRE?`<div class="note"><h2>Najpierw dodaj aplikację do ekranu</h2><p>W Safari dotknij Udostępnij, potem „Do ekranu początkowego”. Dalej otwieraj kurs już tylko z nowej ikony, bo tam zapisują się postępy.</p></div>`:''}
  ${S.set.reader?'':`<section class="note"><h2>Kto ma czytać na tym telefonie?</h2><p>Dotknij, aby posłuchać i wybrać. Zmienisz to później w ustawieniach.</p><div class="row"><button class="rd" data-r="k">▶︎ Głos kobiecy</button><button class="rd" data-r="m">▶︎ Głos męski</button></div></section>`}
  <p class="note" id="off">${OFF[offline]}</p>
  ${d?`<section><h2>Do powtórzenia dzisiaj: ${d}</h2><p class="stage">Część z nich wróci też w następnej sesji.</p><button id="due" style="margin-top:10px;width:100%">Powtórz teraz ${Math.min(d,15)}</button></section>`:''}
  ${[1,2,3,4,5,6].map(w=>`<section class="week"><h2>Tydzień ${w}</h2>${C.L.filter(l=>l.w===w).map(l=>`<button class="ses ${S.done[l.n]?'done':''} ${go===l?'next':''}" data-n="${l.n}"><b>${S.done[l.n]?'✓':l.n}</b><span>${esc(l.t)}</span></button>`).join('')}</section>`).join('')}
  <div class="row"><button id="own">Moje zdania (${S.own.length})</button><button id="set">Głos i ustawienia</button></div></div>`;
  const b=$('#go');if(b)b.onclick=()=>{unlock();cur?run():detail(go.n,true)};
  if($('#due'))$('#due').onclick=()=>{unlock();start(0,due(['s','w','o'],15).map(k=>({c:'recall',g:1,k})))};
  app.querySelectorAll('.ses').forEach(b=>b.onclick=()=>detail(+b.dataset.n));
  app.querySelectorAll('.rd').forEach(b=>b.onclick=()=>{S.set.reader=b.dataset.r;save();unlock();warm();app.querySelectorAll('.rd').forEach(x=>x.setAttribute('aria-pressed',x===b));say('Nós vamos andar na praia.')});
  $('#own').onclick=own;$('#set').onclick=settings;scrollTo(0,0)}
function page(title,body,back=home){leave();app.innerHTML=`<div class="top"><div class="wrap"><button class="x" id="bk" aria-label="Wróć">‹</button><h2>${esc(title)}</h2></div></div><div class="wrap home">${body}<p id="flash" class="err" role="status"></p></div>`;$('#bk').onclick=back;scrollTo(0,0)}
function detail(n,now){const L=C.L[n-1];if(now)return start(n,build(n));
  const busy=S.cur&&S.cur.n===n;
  page('Sesja '+n,`<h1>${esc(L.t)}</h1><p>${L.s.length} zdań, ${L.e.length} ćwiczeń, ${L.nw.length?L.nw.length+' nowych słówek':'powtórka słówek z tygodnia'}. Około 10–15 minut.</p><button class="pri" id="st">${busy?'Kontynuuj':S.done[n]?'Zrób jeszcze raz':'Zacznij'}</button>
  ${L.lw.length?`<section><h2>Słówka z lekcji</h2><p class="stage">Te już były na zajęciach. Możesz je powtórzyć osobno.</p><button id="lw" style="width:100%;margin-block:10px">Powtórz 10 z ${L.lw.length}</button>${L.lw.map(i=>`<div class="own"><div>${esc(C.W[i].pt)}<small>${esc(C.W[i].pl)}</small></div><button data-say="${i}" aria-label="Posłuchaj">▶︎</button></div>`).join('')}</section>`:''}`);
  $('#st').onclick=()=>{unlock();busy?run():start(n,build(n))};
  if($('#lw'))$('#lw').onclick=()=>{unlock();start(0,shuf([...L.lw]).sort((a,b)=>(S.srs['w:'+a]?.b||0)-(S.srs['w:'+b]?.b||0)).slice(0,10).map(i=>({c:'recall',g:3,k:'w:'+i})))};
  app.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>{unlock();const w=C.W[b.dataset.say];say(w.say||w.pt)})}
function start(n,q){if(!q.length)return home();
  if(n||!S.cur||!S.cur.n)S.cur={n,q,p:0,ok:0,all:0};else S.side={n,q,p:0,ok:0,all:0};
  save();run()}
const act=()=>S.side||S.cur;
function leave(){stop();if(mr){const m=mr;mr=null;try{m.stop()}catch(e){}}dropMine();if(S.side){delete S.side;save()}else if(S.cur&&!S.cur.n&&!inRun){S.cur=null;save()}inRun=false}
let inRun=false;
function next(){stop();if(mr){try{mr.stop()}catch(e){}}dropMine();const R=act();R.p++;save();R.p>=R.q.length?finish():run()}
// Cofnięcie o jedną kartę: jeśli była oceniona, ocena i jej skutki znikają, a kartę robi się od nowa.
function back(){const R=act();if(!R||!R.p)return;stop();if(mr){try{mr.stop()}catch(e){}}dropMine();
  const c=R.q[--R.p],u=c.u;
  if(u){if(u.s)S.srs[u.k]=u.s;else delete S.srs[u.k];R.all--;if(u.g===2)R.ok--;
    if(u.g===0){const j=R.q.findIndex((x,i)=>i>R.p&&x.re&&x.c===c.c&&x.k===c.k&&x.i===c.i);if(j>0)R.q.splice(j,1)}
    delete c.u}
  save();run()}
function quit(){inRun=false;if(!S.side&&S.cur&&!S.cur.n)S.cur=null;home()}
function finish(){const R=act();inRun=false;
  if(R.n)S.done[R.n]=today();
  const ok=R.ok,all=R.all;if(S.side)delete S.side;else S.cur=null;save();
  app.innerHTML=`<header class="hero" style="flex:1;display:flex;flex-direction:column">${tiles}<div class="wrap" style="flex:1;align-content:center"><h1>${R.n?'Sesja '+R.n+' zrobiona':'Powtórka zrobiona'}</h1><p>Umiem: ${ok} z ${all}. Reszta wróci w kolejnych sesjach.</p><button class="pri" id="h">Wróć do kursu</button>${R.n?'<button class="link" id="ad" style="color:#fff">Dodaj własne zdanie</button>':''}</div></header>`;
  $('#h').onclick=home;if($('#ad'))$('#ad').onclick=own}
/* ---------- karty ---------- */
function run(){
  const R=act();if(!R||R.p>=R.q.length)return home();inRun=true;const c=R.q[R.p];
  const shell=(body,foot)=>{app.innerHTML=`<div class="top"><div class="wrap"><button class="x" id="q" aria-label="Przerwij i wróć">×</button><div class="bar" role="img" aria-label="Karta ${R.p+1} z ${R.q.length}"><i style="width:${R.p/R.q.length*100}%"></i></div><button class="link" id="bc" ${R.p?'':'disabled'}>‹ Cofnij</button></div></div><div class="wrap card"><p class="stage">${ST[c.g]}${c.old?', powtórka':''}${c.opt?' (dla chętnych)':''}</p>${body}<p id="flash" class="err" role="status"></p></div><div class="foot wrap">${foot}</div>`;$('#q').onclick=quit;$('#bc').onclick=()=>{unlock();back()};scrollTo(0,0)};
  const tools=t=>`<div class="tools"><button id="pl">▶︎ Posłuchaj</button><button id="sl">Wolniej</button>${canRec&&t?`<button id="rc">Nagraj siebie</button><button id="cmp" hidden>Porównaj</button>`:''}</div>${canRec&&t?'<p class="stage" id="ci" hidden>„Porównaj” odtworzy najpierw Ciebie, potem lektora. Nagranie nie opuszcza telefonu i znika, gdy przejdziesz dalej.</p>':''}`;
  const wire=t=>{$('#pl').onclick=()=>{unlock();say(t)};$('#sl').onclick=()=>{unlock();say(t,1)};if($('#rc')){$('#rc').onclick=e=>record(e.currentTarget,t);$('#cmp').onclick=()=>compare(t)}};
  if(c.c==='listen'){const s=C.S[c.i];shell(`<p class="pt" lang="pt-PT">${esc(s.pt)}</p><p class="pl">${esc(s.pl)}</p>${tools(1)}<p class="stage">Posłuchaj, potem powtórz na głos dwa razy.</p>`,`<button class="pri" id="nx">Dalej</button>`);wire(s.pt);$('#nx').onclick=next;say(s.pt)}
  else if(c.c==='new'){const w=C.W[c.i];shell(`<p class="pt" lang="pt-PT">${esc(w.pt)}</p><p class="pl">${esc(w.pl)}</p>${tools(1)}<div class="note"><p lang="pt-PT"><b>${esc(w.ex)}</b></p><p>${esc(w.exl)}</p><button class="link" id="ex" style="justify-self:start">▶︎ Posłuchaj zdania</button></div>`,`<button class="pri" id="nx">Dalej</button>`);wire(w.say||w.pt);$('#ex').onclick=()=>{unlock();say(w.ex)};$('#nx').onclick=next;say(w.say||w.pt)}
  else if(c.c==='tip'){shell(`<h1>${esc(C.L[c.n-1].t)}</h1><p style="font-size:20px;line-height:1.5">${esc(C.L[c.n-1].tip)}</p>`,`<button class="pri" id="nx">Dalej</button>`);$('#nx').onclick=next}
  else if(c.c==='conj'){const v=C.V[c.v],P=['eu','tu','ele, ela, você','nós','eles, elas, vocês'];let open=0;
    shell(`<div><h1 lang="pt-PT">${esc(v.inf)}</h1><p class="pl">${esc(v.pl)}${v.past?'':', czas teraźniejszy'}</p></div><table lang="pt-PT">${P.map((p,i)=>`<tr><td>${p}</td><td><span class="blank" data-i="${i}"></span></td></tr>`).join('')}</table>`,`<p class="stage">Powiedz odmianę na głos, potem odkryj.</p><button class="pri" id="nx">Pokaż odmianę</button>`);
    $('#nx').onclick=()=>{if(open)return next();open=1;app.querySelectorAll('[data-i]').forEach(b=>b.outerHTML=esc(v.f[b.dataset.i]));app.querySelector('.foot .stage').remove();$('.card').insertAdjacentHTML('beforeend',tools(1));wire(v.say);$('#nx').textContent='Dalej';unlock();say(v.say)}}
  else if(c.c==='ex'){const e=C.E[c.i];let k=0;const parts=esc(e.p).split('___'),q=parts.join('<span class="blank"></span>'),full=e.a?parts.map((p,i)=>p+(i<e.a.length?`<mark>${esc(e.a[i])}</mark>`:'')).join(''):`<mark>${esc(e.f)}</mark>`;
    const ans=e.a?[e.a.join(' '),e.f,...(e.acc||[]).length?combos(e.a,e.acc):[]]:[e.f];
    ask({q:`${e.i?`<p>${esc(e.i)}</p>`:''}<p class="big" lang="pt-PT">${q}</p><p class="pl">${esc(e.pl)}</p>${e.h?`<p class="stage">Czasownik: <b lang="pt-PT">${esc(e.h)}</b></p>`:''}`,a:`${e.i?`<p class="pl" lang="pt-PT">${esc(e.p)}</p>`:''}<p class="pt" lang="pt-PT">${full}</p><p class="pl">${esc(e.pl)}</p>`,ans,say:e.f,key:'e:'+c.i,opts:e.a&&e.o})}
  else{const x=item(c.k);if(!x)return next();
    ask({q:`<p class="big">${esc(x.pl)}</p>`,a:`<p class="pt" lang="pt-PT">${esc(x.pt)}</p>${x.n?`<p class="stage">${esc(x.n)}</p>`:''}<p class="pl">${esc(x.pl)}</p>`,ans:[x.pt],say:x.say,key:c.k,word:x.word})}
  function ask(o){
    shell(o.q+`<div id="hint"></div>`,`<p class="stage">Powiedz na głos, potem sprawdź.</p><button class="pri" id="sh">Pokaż odpowiedź</button><div class="row"><button id="ty">Wpisz</button>${o.opts?'<button id="hi">Podpowiedź</button>':''}</div>`);
    const reveal=(typed)=>{const r=typed==null?null:check(typed,o.ans,o.word);
      shell((r!=null?`<p class="${MSG[r][0]}">${MSG[r][1]}${r<2?`<br><span style="font-weight:500;color:var(--soft)">Twoja odpowiedź: ${esc(typed)}</span>`:''}</p>`:'')+o.a+tools(1),`<div class="g3"><button class="no" data-g="0">Nie umiem</button><button data-g="1">Prawie</button><button class="yes" data-g="2">Umiem</button></div>`);
      if(r!=null)$(`[data-g="${r>=1.5?2:r===1?1:0}"]`).classList.add('sug');
      wire(o.say);say(o.say);
      app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{const g=+b.dataset.g;
        if(!c.re){const u={k:o.key,s:S.srs[o.key]||null,g};if(o.key[0]!=='y'&&(o.key[0]!=='e'||g<2||S.srs[o.key]))grade(o.key,g);R.all++;if(g===2)R.ok++;
          if(g===0){let j=R.p+1;while(j<R.q.length&&R.q[j].g===c.g)j++;R.q.splice(j,0,{...c,re:1})}c.u=u}
        next()})};
    $('#sh').onclick=()=>{unlock();reveal()};
    if($('#hi'))$('#hi').onclick=e=>{$('#hint').innerHTML=`<div class="opts" lang="pt-PT">${[...new Set(o.opts)].map(x=>`<span>${esc(x)}</span>`).join('')}</div>`;e.currentTarget.disabled=true};
    $('#ty').onclick=()=>{$('.foot').innerHTML=`<form id="f" class="foot" style="padding:0;position:static"><input type="text" id="in" lang="pt-PT" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="${o.opts?'Brakujące słowo':'Po portugalsku'}" aria-label="Twoja odpowiedź"><button class="pri">Sprawdź</button></form>`;
      const i=$('#in');i.focus();$('#f').onsubmit=ev=>{ev.preventDefault();unlock();if(i.value.trim())reveal(i.value)}}}
}
function combos(a,acc){let r=[[]];a.forEach((x,i)=>{const o=[x,...(acc[i]||[])];r=r.flatMap(p=>o.map(y=>[...p,y]))});return r.map(p=>p.join(' '))}
/* ---------- własne zdania ---------- */
function own(){
  page('Moje zdania',`<p>Dodane zdania wrócą w powtórkach. Aplikacja nie sprawdza, czy są poprawne po portugalsku.</p>
  <form id="nf" class="home" style="padding:0;gap:14px"><label>Po polsku<input type="text" id="npl" autocomplete="off"></label><label>Po portugalsku<input type="text" id="npt" lang="pt-PT" autocapitalize="sentences" autocomplete="off" autocorrect="off"></label><button class="pri">Dodaj zdanie</button></form>
  <section>${S.own.map(o=>`<div class="own"><div>${esc(o.pt)}<small>${esc(o.pl)}</small></div><button data-p="${o.id}" aria-label="Posłuchaj">▶︎</button><button data-d="${o.id}">Usuń</button></div>`).join('')}</section>`);
  $('#nf').onsubmit=e=>{e.preventDefault();const a=$('#npl').value.trim(),b=$('#npt').value.trim();if(!a||!b)return flash('Wpisz zdanie w obu językach.');
    const id=++S.own_n;S.own.unshift({id,pl:a,pt:b});S.srs['o:'+id]={b:0,d:today()};save();own()};
  app.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{unlock();say(S.own.find(o=>o.id==b.dataset.p).pt)});
  app.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{if(b.dataset.sure){S.own=S.own.filter(o=>o.id!=b.dataset.d);delete S.srs['o:'+b.dataset.d];save();own()}else{b.dataset.sure=1;b.textContent='Na pewno?'}})}
/* ---------- ustawienia ---------- */
function settings(){pickVoice();
  const vo=[['k','Głos kobiecy','Nagrania zapisane razem z kursem.'],['m','Głos męski','Nagrania zapisane razem z kursem.'],['iphone','Głos z telefonu',voice?'Wybrany: '+voice.name:'Ten telefon nie udostępnia portugalskiego głosu, więc grają nagrania.']],ra=[[.8,'Wolno'],[1,'Normalnie'],[1.15,'Szybciej']];
  page('Głos i ustawienia',`<section class="seg"><h2>Kto czyta</h2>${vo.map(([k,a,b])=>`<button data-v="${k}" aria-pressed="${(S.set.reader||'k')===k}">${a}<br><span style="font-weight:400;font-size:15px">${esc(b)}</span></button>`).join('')}<p class="stage">Własne zdania zawsze czyta głos z telefonu.</p></section>
  <section class="seg"><h2>Tempo</h2><div class="g3">${ra.map(([k,a])=>`<button data-r="${k}" style="text-align:center" aria-pressed="${S.set.rate===k}">${a}</button>`).join('')}</div></section>
  <button id="t">▶︎ Posłuchaj próbki</button><p class="stage">Jeśli nic nie słychać, sprawdź głośność i przełącznik wyciszenia z boku telefonu.</p>
  <p class="stage">Nagrania: tiny-voca PT-PT, José Rui, licencja Apache 2.0.</p><section class="seg"><h2>Postępy</h2><p>Są zapisane tylko w tym telefonie. Usunięcie ikony aplikacji kasuje postępy.</p><button id="rs">Wyzeruj postępy</button></section>`);
  const te=()=>{unlock();say('Nós vamos andar na praia.')};
  app.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{S.set.reader=b.dataset.v;save();unlocked&&warm();settings();te()});
  app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{S.set.rate=+b.dataset.r;save();settings();te()});
  $('#t').onclick=te;$('#rs').onclick=e=>{const b=e.currentTarget;if(b.dataset.sure){S={...S,done:{},srs:Object.fromEntries(S.own.map(o=>['o:'+o.id,{b:0,d:today()}])),cur:null};save();home()}else{b.dataset.sure=1;b.textContent='Na pewno? Dotknij jeszcze raz, aby wyzerować.'}}}
/* ---------- praca bez internetu ---------- */
const setOff=x=>{offline=x;const o=$('#off');if(o)o.textContent=OFF[x]};
if(!PRE){if('serviceWorker'in navigator){
  navigator.serviceWorker.register('sw.js').then(r=>{const w=r.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='redundant'&&!r.active)setOff('err')})}).catch(()=>{if(!navigator.serviceWorker.controller)setOff('err')});
  navigator.serviceWorker.ready.then(()=>setOff('ok'));
}else setOff('err')}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stop();if(mr)try{mr.stop()}catch(e){}}});
if(S.side){delete S.side}if(S.cur&&!S.cur.n)S.cur=null;
home();
}
