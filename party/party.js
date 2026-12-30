// Party-Modus: Mehrere tanzen nacheinander denselben Tanz vor einem Gerät, dazwischen steht die Rangliste groß auf dem Bildschirm.
// Benutzt das Spiel aus index.html (window.JLSPIEL). Namen und Punkte bleiben auf diesem Gerät und nur, solange die Seite offen ist.
{
const {$,S,R,SF,fmt,liste,person,pickDance,vorOpen,setPart,dirNow,refStart,refEnd,isSteps}=window.JLSPIEL;
const KEY='jl_party',MAX=20,ZEIT=10,FARBEN=['#3fe0ff','#ff7ac8','#f5a623','#7be38b','#b79bff','#ff9b6b'];
const LAENGEN=[['Kurz',45],['Mittel',90],['Ganzer Tanz',1e9]];
// spieler: [{name,punkte}], punkte: null = noch nicht getanzt, -1 = ausgelassen. dran: Nummer des Tänzers
const P={spieler:[],tanz:'',part:0,lang:45,laeuft:false,dran:-1,zuletzt:-1,ende:false};
const sichern=()=>{try{sessionStorage.setItem(KEY,JSON.stringify(P))}catch(e){}};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const knopf=(x,c,f)=>{const b=el('button',c,x);b.type='button';b.onclick=f;return b};
const farbe=i=>FARBEN[i%FARBEN.length];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const warte=async(f,ms)=>{const t=performance.now();while(!f()){if(performance.now()-t>ms)return false;await sleep(100)}return true};
const zahl=n=>String(n).replace(/\B(?=(\d{3})+$)/g,'.');

// ---------- Punkte: 0 bis 1000 ----------
// Die Punkte im Spiel sind absichtlich großzügig: Zwei gute Tänzer hätten beide volle Punkte, und die Rangliste wäre lauter Gleichstände.
// Darum zählt hier wie im Duell, wie genau jede Sekunde passt, ohne Serien-Bonus. Beim Linedance rechnet das der Baustein des Duells (PW).
const auf=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
function punkte(){
  const n=S.judged.length,moeglich=n+S.unseen.length;
  if(n<8||n<moeglich/2)return null; // zu wenig gesehen, um fair zu werten
  if(R.dance.kategorie==='Linedance'&&typeof PW!=='undefined'){
    const s=mitteln(S.party.spur),v=$('meV'),e=PW.duell(SF,R.dance,[s,s],v.videoWidth/v.videoHeight).e[0];
    return e.gezaehlt?Math.round(e.genau*10):null;
  }
  const d=dirNow(),w=S.judged.map(y=>y.r[d]).map(x=>x?Math.min(1,x.s/.8)*(isSteps()?.5+.5*auf(x.pose,0,.6):1):0);
  return Math.round(w.reduce((a,x)=>a+x,0)/w.length*1000);
}
// Alle Bilder einer Zehntelsekunde zu einem zusammenfassen, das glättet das Zittern der Erkennung
function mitteln(spur){
  const M=new Map();for(const [t,l] of spur){const k=Math.round(t*10);if(!M.has(k))M.set(k,[]);if(l)M.get(k).push(l)}
  return [...M].map(([k,L])=>[k/10,L.length?L[0].map((_,i)=>{const m=q=>L.reduce((a,l)=>a+(l[i][q]??1),0)/L.length;return {x:m('x'),y:m('y'),visibility:m('visibility')}}):null]);
}
// Plätze: gleiche Punkte, gleicher Platz
function rangliste(){
  const L=P.spieler.map((s,i)=>({...s,i})).filter(s=>s.punkte>=0&&s.punkte!=null).sort((a,b)=>b.punkte-a.punkte);
  L.forEach((s,k)=>s.platz=k&&L[k-1].punkte===s.punkte?L[k-1].platz:k+1);return L;
}
const naechster=()=>P.spieler.findIndex(s=>s.punkte==null);

// ---------- Bildschirme ----------
S.stumm=true; // kein Mikrofon nötig, es wird nichts aufgenommen
document.body.classList.add('party');document.title='Lentz Go! Party';
const box=el('div');box.id='party';document.body.append(box);
const wer=el('div');wer.id='pWer';document.querySelector('#game .hud').insertBefore(wer,document.querySelector('#game .sp'));
let bild=0; // zählt jeden Wechsel, damit Abläufe eines alten Bildschirms von selbst aufhören
function zeige(art,...teile){
  bild++;box.className=art;box.hidden=false;box.innerHTML='';
  const kopf=el('header','pkopf'),logo=document.querySelector('.logo').cloneNode(true);kopf.append(logo,el('span',null,'Party'));
  if(art!=='wahl')kopf.append(knopf('Party beenden','linkbtn',e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Wirklich beenden? Nochmal tippen';return}neu(false)}));
  else{const z=el('a','linkbtn','Zurück zum Spiel');z.href=location.pathname;kopf.append(z)}
  box.append(kopf,...teile);box.scrollTop=0;$('setup').inert=true;document.body.style.overflow='hidden';
  const h=box.querySelector('.haupt');if(h)h.focus({preventScroll:true}); // Enter genügt, um weiterzumachen
}
function vollbild(){if(!document.fullscreenElement)try{const p=document.documentElement.requestFullscreen?.();p&&p.catch(()=>{})}catch(e){}}
let wach=null;async function wachbleiben(){try{if(!wach||wach.released)wach=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&P.laeuft)wachbleiben()});
// Neue Runde. namen: Spieler behalten?
function neu(namen){
  P.spieler=namen?P.spieler.map(s=>({name:s.name,punkte:null})):[];Object.assign(P,{laeuft:false,dran:-1,zuletzt:-1,ende:false});sichern();
  if(!namen){S.party=null;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(S.cam){S.cam.getTracks().forEach(t=>t.stop());S.cam=null;S.mode=null}}
  wahl();
}
function dazu(name){
  name=name.trim().replace(/\s+/g,' ').slice(0,18);if(!name||P.spieler.length>=MAX)return false;
  let n=name,k=2;while(P.spieler.some(s=>s.name.toLowerCase()===n.toLowerCase()))n=name+' '+k++; // zwei Mias bleiben unterscheidbar
  P.spieler.push({name:n,punkte:null});sichern();return true;
}
function eingabe(text,danach){
  const f=el('form','pname'),i=el('input');i.type='text';i.maxLength=60;i.placeholder='Name';i.autocomplete='off';i.setAttribute('aria-label','Name');
  const b=el('button','btn',text);b.type='submit';f.append(i,b);
  // mehrere Namen auf einmal: mit Komma getrennt
  f.onsubmit=e=>{e.preventDefault();let ok=false;for(const n of i.value.split(','))ok=dazu(n)||ok;i.value='';if(ok)danach()};return f;
}

// 1. Wer tanzt, welcher Tanz, wie lange
let meldung='';
function wahl(){
  const tanz=liste().find(d=>d.datei===P.tanz);
  const li=el('div','spieler');
  P.spieler.forEach((s,i)=>{const c=el('span','sp1');c.style.setProperty('--c',farbe(i));c.append(el('b',null,s.name));const x=knopf('×','weg',()=>{P.spieler.splice(i,1);sichern();wahl()});x.setAttribute('aria-label',s.name+' entfernen');c.append(x);li.append(c)});
  if(!P.spieler.length)li.append(el('p','muted','Noch niemand dabei. Tipp die Namen nacheinander ein.'));
  const a=el('section','pk'),form=eingabe('Dazu',()=>{wahl();box.querySelector('.pname input').focus()});
  a.append(el('h2',null,'Wer tanzt mit?'),form,li);
  if(P.spieler.length>2)a.append(knopf('Reihenfolge mischen','linkbtn',()=>{const s=P.spieler;for(let i=s.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[s[i],s[j]]=[s[j],s[i]]}sichern();wahl()}));
  const b=el('section','pk'),g=el('div','ptaenze');
  for(const d of liste()){const k=knopf('','ptanz'+(d===tanz?' on':''),()=>{if(P.tanz!==d.datei)P.part=0;P.tanz=d.datei;sichern();wahl()});k.setAttribute('aria-pressed',d===tanz);
    const m=el('img');m.alt='';m.src='https://i.ytimg.com/vi/'+encodeURIComponent(d.youtube)+'/mqdefault.jpg';k.append(m,el('b',null,d.titel),el('small',null,d.kategorie));g.append(k)}
  b.append(el('h2',null,'Welcher Tanz?'),g);
  if(tanz&&tanz.kategorie==='Paartanz'){const z=el('div','seg');['Part 1','Part 2'].forEach((x,i)=>{const t=teile[tanz.datei];const k=knopf(t?t[i]:x,P.part===i?'on':'',()=>{P.part=i;sichern();wahl()});k.setAttribute('aria-pressed',P.part===i);z.append(k)});b.append(el('p','muted','Alle tanzen denselben Part, ohne Partner:'),z);partNamen(tanz)}
  const seg=el('div','seg');for(const [n,s] of LAENGEN){const k=knopf(n+(s<1e3?' ('+s+' s)':''),P.lang===s?'on':'',()=>{P.lang=s;sichern();wahl()});k.setAttribute('aria-pressed',P.lang===s);seg.append(k)}
  b.append(el('h2',null,'Wie lange tanzt jeder?'),seg);
  const fehlt=P.spieler.length<2?'Es braucht mindestens zwei Namen.':!tanz?'Wähl noch einen Tanz.':'';
  const los=knopf('Party starten','btn huge haupt',starten);los.disabled=!!fehlt;
  const u=el('div','unten');if(tanz)u.append(knopf('Tanz erst zusammen ansehen','btn alt',()=>vorschau(tanz)));u.append(los,el('p','muted',meldung||fehlt||P.spieler.length+' Tänzer, dieselbe Stelle für alle.'));
  const oben=box.className==='wahl'?box.scrollTop:0;meldung='';zeige('wahl',el('h1',null,'Wer tanzt am besten?'),a,b,u);box.scrollTop=oben;
}
const teile={};
async function partNamen(t){
  if(teile[t.datei])return;
  try{const h=localStorage.getItem('tz_token'),sat=/^\/app\/(lentz-go|just-lentz)\//.test(location.pathname),r=await fetch(sat?'/just-lentz/tanz/'+encodeURIComponent(t.datei):'taenze/'+t.datei,sat?{headers:{Authorization:'Bearer '+h}}:{});
    teile[t.datei]=(await r.json()).personen.map(p=>p.name);if(box.className==='wahl'&&P.tanz===t.datei)wahl()}catch(e){}
}
// Lädt den Tanz und kürzt ihn auf die gewählte Länge. Gezählt wird ab dem ersten Schritt, kurz vorher geht die Musik los.
async function laden(){
  const d=liste().find(x=>x.datei===P.tanz),b=[...document.querySelectorAll('.dance')].find(x=>x.dataset.id===P.tanz);if(!d||!b)return 'Der Tanz ist nicht mehr in der Liste.';
  $('speed').value='1';
  if(R.file!==d.datei||!R.dance||R.err)await pickDance(d,b);
  if(!R.dance)return 'Der Tanz konnte nicht geladen werden. Ist das Internet da?';
  const t=R.dance;if(!t.voll)t.voll={start:t.start,ende:t.ende};
  if(t.personen)setPart(P.part);
  const erst=t.voll.start?t.voll.start+8:Math.max(0,t.f.findIndex(x=>x&&x.length))/t.fps;
  t.start=Math.floor(t.voll.start||Math.max(0,erst-5));t.ende=Math.min(t.voll.ende||t.dauer,erst+P.lang);
  if(!await warte(()=>R.ok||R.err,20000))return 'Das Video lädt nicht. Prüf das Internet und versuch es nochmal.';
  return R.err||'';
}
async function vorschau(d){
  const n=bild,b=[...document.querySelectorAll('.dance')].find(x=>x.dataset.id===d.datei);if(!b)return;
  const f=await laden();if(n!==bild)return;if(f){meldung=f;wahl();return}
  vorOpen(d,b,box.querySelector('.haupt'));
  await warte(()=>$('vor').hidden,36e5);$('setup').inert=true;document.body.style.overflow='hidden';
}
async function starten(){
  vollbild();wachbleiben();meldung='';
  zeige('info',el('h1',null,'Gleich geht’s los'),el('p','muted','Kamera und Tanz werden vorbereitet. Erlaube die Kamera, wenn der Browser fragt.'));const n=bild;
  let f='';
  if(!S.cam||!S.cam.active||S.cam.getVideoTracks().some(t=>t.readyState!=='live')){S.mode=null;await $('camBtn').onclick();if(S.mode!=='cam')f='Die Kamera konnte nicht gestartet werden. Erlaube sie in den Einstellungen des Browsers und versuch es nochmal.'}
  f=f||await laden();
  if(!f&&!await warte(()=>!$('startBtn').disabled,60000))f='Die Bewegungserkennung ist nicht bereit. Lad die Seite neu, die Namen bleiben erhalten.';
  if(n!==bild)return;
  if(f){meldung=f;if(P.laeuft)rang();else wahl();return}
  P.laeuft=true;sichern();
  aufstellen(P.dran>=0&&P.spieler[P.dran]?P.dran:naechster());
}

// 2. Aufstellen: groß der Name und das Kamerabild. Ein Rahmen zeigt, wen das Spiel gerade sieht.
const ganz=l=>!!l&&[0,11,12,27,28].every(i=>(l[i].visibility??1)>=.5&&l[i].y>-.02&&l[i].y<1.01);
function aufstellen(i){
  if(i<0){siegerehrung();return}
  P.dran=i;sichern();S.party=null;
  const s=P.spieler[i],cv=el('canvas'),st=el('p','sicht'),z=el('div','zaehl'),r=el('div','kam');r.append(cv,z);
  const los=knopf('Bereit','btn huge haupt',()=>{vollbild();los.hidden=true;ab=performance.now()});let ab=0;
  const weg=knopf('Auslassen','btn alt',()=>{if(s.punkte==null)s.punkte=-1;P.dran=-1;sichern();rang()});
  const u=el('div','unten');u.append(los,weg);
  const t=el('h1',null,s.name);t.style.color=farbe(i);
  zeige('stell',el('p','ruf','Auf die Tanzfläche!'),t,r,st,u);
  const n=bild,v=$('meCv'),c=cv.getContext('2d');let gut=0;
  (function male(){
    if(n!==bild)return;requestAnimationFrame(male);
    if(cv.width!==v.width||cv.height!==v.height){cv.width=v.width;cv.height=v.height}c.drawImage(v,0,0);
    const l=person(),da=ganz(l);gut=da?gut+1:0;
    if(l){const q=[0,11,12,23,24,27,28].map(k=>l[k]),x=q.map(p=>1-p.x),y=q.map(p=>p.y),H=cv.height,W=cv.width,a=Math.min(...x)*W-24,b=Math.max(...x)*W+24,o=Math.max(4,(l[0].y-Math.abs((l[11].y+l[12].y)/2-l[0].y)*.9)*H-34),d=Math.min(H-4,Math.max(...y)*H+14);
      c.strokeStyle=farbe(i);c.lineWidth=5;c.strokeRect(a,o,b-a,d-o);c.font='800 24px "Barlow Condensed",sans-serif';const w=c.measureText(s.name).width+16;c.fillStyle=farbe(i);c.fillRect(a-2.5,o,w,30);c.fillStyle='#0b2147';c.textAlign='left';c.fillText(s.name,a+6,o+23)}
    const rest=ab?ZEIT-(performance.now()-ab)/1000:0;
    z.textContent=ab&&rest>0?Math.ceil(rest):'';
    st.textContent=da?'Super, ich sehe dich von Kopf bis Fuß.':l?'Geh ein Stück zurück, ich brauche dich von Kopf bis Fuß.':'Ich sehe noch niemanden.';st.classList.toggle('gut',da);
    if(ab&&rest<=0){ // erst losgehen, wenn die Person ganz zu sehen ist. Nach einer Weile trotzdem anbieten.
      if(gut>5){tanzen(i);return}
      if(rest<-6&&los.hidden){los.hidden=false;los.textContent='Trotzdem starten';los.onclick=()=>tanzen(i)}
    }
  })();
}

// 3. Tanzen: das normale Spiel, nur ohne Aufnahme und mit den Punkten erst am Ende
function tanzen(i){
  const s=P.spieler[i],L=rangliste().filter(x=>x.i!==i);
  wer.innerHTML='';const b=el('b',null,s.name);b.style.color=farbe(i);wer.append(b,el('span',null,L.length?'Zu schlagen: '+zahl(L[0].punkte)+' ('+L[0].name+')':'Punkte gibt es am Ende'));
  bild++;box.hidden=true;
  S.party={spur:[],fertig(){
    const rest=refEnd()-S.lastRt,zuFrueh=rest>2;let p=null;
    if(!zuFrueh)try{p=punkte()}catch(e){console.warn(e)}
    if(p==null){nochmal(i,zuFrueh);return}
    s.punkte=p;P.zuletzt=i;P.dran=-1;sichern();rang(true);
  }};
  leiser();$('startBtn').onclick();
}
// Bei gekürzten Tänzen die Musik zum Schluss ausblenden
function leiser(){
  const p=S.party;let lief=false;(function f(){if(S.party!==p||lief&&!S.running)return;requestAnimationFrame(f);if(!S.running)return;lief=true;const r=refEnd()-S.lastRt;if(S.lastRt&&r<2.5&&R.p&&R.p.setVolume)R.p.setVolume(Math.max(0,Math.round(r/2.5*100)))})();
}
function nochmal(i,frueh){
  const s=P.spieler[i],u=el('div','unten');
  u.append(knopf('Nochmal tanzen','btn huge haupt',()=>aufstellen(i)),knopf(s.punkte>=0&&s.punkte!=null?'Alte Punkte behalten':'Auslassen','btn alt',()=>{if(s.punkte==null)s.punkte=-1;P.dran=-1;sichern();rang()}));
  zeige('info',el('h1',null,frueh?'Runde gestoppt':'Das zählt noch nicht'),el('p','muted',frueh?s.name+' bekommt dafür keine Punkte und kann nochmal tanzen.':'Ich habe '+s.name+' zu selten ganz gesehen. Stellt das Gerät weiter weg oder geht ein Stück zurück, und die anderen treten aus dem Bild.'),u);
}

// 4. Rangliste zwischen den Runden
function reihe(s,neu){const r=el('li',neu?'neu':'');r.style.setProperty('--c',farbe(s.i));r.append(el('span','pl',s.platz?s.platz+'.':''),el('b',null,s.name),el('span','pt',s.platz?zahl(s.punkte):s.punkte===-1?'ausgelassen':'noch dran'));return r}
function hoch(e,n){if(matchMedia('(prefers-reduced-motion: reduce)').matches){e.textContent=zahl(n);return}const t=performance.now();e.textContent='0';(function f(){const k=Math.min(1,(performance.now()-t)/1400);e.textContent=zahl(Math.round(n*(1-(1-k)**3)));if(k<1)requestAnimationFrame(f)})()}
function liste2(L,neu){const o=el('ol','rang');L.forEach(s=>o.append(reihe(s,neu===s.i)));P.spieler.forEach((s,i)=>{if(s.punkte==null||s.punkte<0){const r=reihe({...s,i});r.classList.add('offen');o.append(r)}});if(P.spieler.length>7)o.classList.add('viele');return o}
function rang(frisch){
  const L=rangliste(),n=naechster(),z=frisch?P.zuletzt:-1,t=[],w=L.find(s=>s.i===z);S.party=null;
  if(w){const k=el('div','frisch'),h=el('h1',null,w.name);h.style.color=farbe(z);const p=el('div','gross');hoch(p,w.punkte);
    k.append(h,p,el('p',null,L.length<2?'von 1.000 Punkten. Wer kann das schlagen?':w.platz===1?'Neue Führung!':'Platz '+w.platz+' von '+L.length));t.push(k)}
  else t.push(el('h1',null,'Rangliste'));
  t.push(liste2(L,z));const u=el('div','unten');
  u.append(n>=0?knopf(P.spieler[n].name+' ist dran','btn huge haupt',()=>weiter(n)):knopf('Zur Siegerehrung','btn huge haupt',siegerehrung));
  if(w)u.append(knopf(w.name+' tanzt nochmal','btn alt',()=>weiter(z)));
  const d=el('details','spaet');d.append(el('summary',null,'Noch jemand dabei?'),eingabe('Dazu',()=>rang()));u.append(d);
  zeige('rang',...t,u);
}
// Nach einem Neuladen der Seite sind Kamera und Tanz weg, dann erst wieder vorbereiten
function weiter(i){vollbild();P.dran=i;if(S.cam&&S.cam.active&&R.ok&&R.file===P.tanz&&R.dance.voll)aufstellen(i);else starten()}

// 5. Siegerehrung
function siegerehrung(){
  const L=rangliste();P.ende=true;P.dran=-1;sichern();S.party=null;
  if(!L.length){P.ende=false;meldung='Niemand hat getanzt.';neu(true);return}
  const erste=L.filter(s=>s.platz===1),h=el('h1','sieger',erste.map(s=>s.name).join(' und '));
  const pod=el('div','podest');for(const s of [L[1],L[0],L[2]])if(s){const x=el('div','stufe s'+s.platz);x.style.setProperty('--c',farbe(s.i));if(s.platz===1)x.append(el('i','krone'));x.append(el('b',null,s.name),el('span',null,zahl(s.punkte)),el('em',null,s.platz));pod.append(x)}
  const u=el('div','unten');u.append(knopf('Neue Runde','btn huge haupt',()=>neu(true)));
  const spaet=P.spieler.findIndex(s=>s.punkte===-1);
  if(spaet>=0)u.append(knopf(P.spieler[spaet].name+' will doch noch','btn alt',()=>{P.spieler[spaet].punkte=null;P.ende=false;sichern();weiter(spaet)}));
  const t=[el('p','ruf',erste.length>1?'Gleichstand! Es gewinnen':'Es gewinnt'),h,pod];
  if(L.length>1&&L[1].platz===2&&L[0].punkte-L[1].punkte<40)t.push(el('p','knapp','Hauchdünn! '+erste[0].name+' und '+L[1].name+' waren praktisch gleich gut.')); // so genau misst die Erkennung nicht, siehe Duell (KNAPP)
  if(P.spieler.length>3){const o=liste2(L.filter((s,k)=>k>2));o.querySelectorAll('.offen').forEach(r=>{if(r.textContent.includes('noch dran'))r.remove()});t.push(o)}
  zeige('ende',...t,u);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)for(let i=0;i<60;i++){const k=el('i','konf');k.style.cssText=`left:${Math.random()*100}%;background:${FARBEN[i%6]};animation-delay:${(Math.random()*1.5).toFixed(2)}s;animation-duration:${(2.5+Math.random()*2).toFixed(2)}s;--x:${(Math.random()*160-80).toFixed(0)}px;--r:${(Math.random()*900).toFixed(0)}deg`;box.append(k);k.onanimationend=()=>k.remove()}
}

// Start: Baustein des Duells laden, auf die Tanzliste warten (in der Mitglieder-App erst nach der Anmeldung), dann eine unterbrochene Party fortsetzen
(async()=>{
  const j=el('script');j.src='paar-spiel/wertung.js';const da=new Promise(r=>{j.onload=j.onerror=r});document.head.append(j);
  zeige('info',el('h1',null,'Party'),el('p','muted','Wird geladen …'));
  await da;let n=bild;
  while(!liste().length){box.hidden=!$('login').hidden;$('setup').inert=box.hidden?false:true;document.body.style.overflow=box.hidden?'':'hidden';await sleep(200);const e=$('danceList').textContent;if(/konnte nicht|noch nicht|Noch keine/.test(e))box.querySelector('.muted').textContent=e}
  try{const a=JSON.parse(sessionStorage.getItem(KEY));if(a&&Array.isArray(a.spieler))Object.assign(P,a)}catch(e){}
  if(P.ende)siegerehrung();else if(P.laeuft&&P.spieler.length)rang();else wahl();
})();
}
