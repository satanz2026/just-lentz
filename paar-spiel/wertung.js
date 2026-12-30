// Paarwertung: beide Tänzer bekommen eigene Punkte (Baustein SF aus index.html), dazu kommt eine gemeinsame Wertung.
// Duell: beide tanzen denselben Tanz nebeneinander, dann gibt es statt der gemeinsamen Wertung einen Sieger.
// Ohne Bildschirm testbar. spuren: zwei Listen [Zeit in der Vorlage, Körperpunkte oder null], tanz: Tanzdatei mit `personen`.
const PW=(()=>{
const J=[['Perfekt',.8,100],['Super',.66,70],['Gut',.5,40],['OK',.33,15],['Daneben',-1,0]]; // wie im Spiel
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),up=(x,a,b)=>clamp((x-a)/(b-a),0,1),mean=l=>l.length?l.reduce((a,x)=>a+x,0)/l.length:0;
const sterne=a=>a>=85?5:a>=65?4:a>=45?3:a>=25?2:1,stufe=s=>J.find(j=>s>=j[1]);

function vorlage(tanz){
  const cache=tanz.personen.map(()=>new Map()),asp=tanz.w/tanz.h;
  const bild=(p,i)=>{if(cache[p].has(i))return cache[p].get(i);const f=tanz.personen[p].f[i];let lm=null;
    if(f&&f.length){lm=Array.from({length:33},()=>({x:0,y:0,visibility:0}));tanz.punkte.forEach((k,j)=>lm[k]={x:f[j*3]/1000,y:f[j*3+1]/1000,visibility:f[j*3+2]/9})}
    cache[p].set(i,lm);return lm};
  return {asp,at:(p,t)=>bild(p,Math.round((t+(tanz.versatz||0))*tanz.fps))};
}
// 17 Punkte der Erkennung in die 33 Punkte des Spiels umrechnen, wie bei der Tanzdatei
const PKT=[[0,0],[5,11],[6,12],[7,13],[8,14],[9,15],[10,16],[11,23],[12,24],[13,25],[14,26],[15,27],[16,28]];
function punkte(x,k,asp){const d=x.p[k];if(!d)return null;const l=Array.from({length:33},()=>({x:0,y:0,visibility:0}));
  for(const [j,m] of PKT){const p=d.pt[j];l[m]={x:p[0]/asp,y:p[1],visibility:p[2]>=.25&&(j<15||x.fuss[k]===2)?1:0}}return l}
// Schritte einer Person mit einem Part vergleichen
function einzeln(SF,V,part,spur,asp,ende,mirror,start){
  const S=SF.session({refAt:t=>[V.at(part,t),V.asp],mirror});for(const [t,lm] of spur)S.addMe(t,lm,asp);
  const ts=[];for(let t=Math.floor(start||0);t+1<=ende;t++){S.judge(t,t+1);ts.push(t)}
  const sek=[];S.final(ts).forEach((x,i)=>sek[ts[i]]=x[0]);for(let i=0;i<sek.length;i++)sek[i]=sek[i]||null;
  return {part,sek,...zaehle(sek)};
}
function zaehle(sek){
  const ok=sek.filter(x=>x&&!x.unseen);let serie=0,best=0,punkte=0;const zahl=J.map(()=>0);
  for(const x of ok){const j=stufe(x.s);zahl[J.indexOf(j)]++;serie=j[2]>=40?serie+1:0;best=Math.max(best,serie);punkte+=Math.round(j[2]*(1+Math.min(serie,10)/10))}
  const avg=mean(ok.map(x=>stufe(x.s)[2])),g=k=>mean(ok.map(x=>x.gs[k]));
  return {punkte,best,zahl,avg,sterne:sterne(avg),gezaehlt:ok.length,verdeckt:sek.filter(x=>x&&x.unseen).length,
    fit:mean(ok.map(x=>x.fit)),s:mean(ok.map(x=>x.s)),lag:ok.length?ok[0].lag:0,weg:g('weg'),fuss:g('fuss'),takt:g('takt')};
}
// Wo steht Person 2 von Person 1 aus gesehen? Seitlich und näher/weiter weg, in Rumpflängen
function abstand(SF,a,b,ra,rb){const p=SF.feet(a,ra),q=SF.feet(b,rb);if(!p||!q)return null;const l=(p.len+q.len)/2;return l>.01?[(q.h[0]-p.h[0])/l,Math.log(q.len/p.len)*4]:null}
function zueinander(SF,V,spuren,parts,asp,lag,ende){
  const B=new Map();spuren[1].forEach(([t,lm])=>B.set(Math.round(t*10),lm));
  let rr=0,mm=0,rx=0,rz=0,n=0;
  for(const [t,lm] of spuren[0]){if(t<0||t>ende)continue;const m=abstand(SF,lm,B.get(Math.round(t*10)),asp,asp),r=abstand(SF,V.at(parts[0],t-lag),V.at(parts[1],t-lag),V.asp,V.asp);if(!m||!r)continue;
    for(const i of [0,1]){rr+=r[i]*r[i];mm+=m[i]*m[i]}rx+=r[0]*m[0];rz+=r[1]*m[1];n++}
  // Das Paar darf wie in der Vorlage stehen oder andersherum (von der anderen Seite gefilmt)
  return n<50?null:(Math.abs(rx+rz))*2/(rr+mm);
}
function paar(SF,V,spuren,e,asp,ende){
  let n=0,sum=0;const sek=e[0].sek.map((x,i)=>{const y=e[1].sek[i];if(!x||!y||x.unseen||y.unseen)return null;const s=Math.min(x.s,y.s);n++;sum+=stufe(s)[2];return s});
  if(n<10)return null;
  const beide=sum/n/100,messbar=e[0].fit>=.25&&e[1].fit>=.25,d=e[0].lag-e[1].lag;
  const gleich=messbar?1-up(Math.abs(d),.15,.6):0,z=zueinander(SF,V,spuren,e.map(x=>x.part),asp,messbar?(e[0].lag+e[1].lag)/2:.2,ende),zu=z==null?0:up(z,.3,.7);
  const avg=100*(.5*beide+.25*gleich+.25*zu);
  return {sek,beide,gleich,zu,z,messbar,d,avg,sterne:sterne(avg),punkte:Math.round(avg*10),gezaehlt:n};
}
// Wer tanzt welchen Part? Beide Möglichkeiten rechnen und die bessere nehmen; tausch erzwingt die eine oder andere.
function auswerten(SF,tanz,spuren,asp,tausch){
  const V=vorlage(tanz),ende=Math.min(tanz.dauer,Math.max(...spuren.map(s=>s.length?s[s.length-1][0]:0)));
  const mach=t=>{const e=spuren.map((s,i)=>einzeln(SF,V,t?1-i:i,s,asp,ende));return {tausch:t,e,wert:e[0].fit+e[1].fit+e[0].s+e[1].s}};
  let r;if(tausch==null){const a=mach(false),b=mach(true);r=a.wert>=b.wert?a:b;r.sicher=Math.abs(a.wert-b.wert)}else r=mach(tausch);
  r.paar=paar(SF,V,spuren,r.e,asp,ende);return r;
}
// Körperdrehung aus Schultern und Hüfte: 1 zeigt mit der einen Seite zur Kamera, -1 mit der anderen, 0 steht seitlich
function drehung(l,asp){
  if(!l||[11,12,23,24].some(i=>l[i].visibility<.5))return null;const y=(l[11].y+l[12].y-l[23].y-l[24].y)/2,x=(l[11].x+l[12].x-l[23].x-l[24].x)/2*asp,t=Math.hypot(x,y);
  return t>.01?clamp(((l[11].x-l[12].x)+.8*(l[23].x-l[24].x))*asp/t/1.2,-1,1):null;
}
// Zu welcher Seite schaut der Körper? Die Nase steht auf dieser Seite der Schultern
const blick=l=>l&&l[0].x<(l[11].x+l[12].x)/2?-1:1;
// Genauere Wertung fürs Duell. Die Sterne aus dem Spiel sind absichtlich großzügig: Zwei gute Tänzer haben dort beide fast volle Punkte.
// Hier zählt für jede Sekunde, wie genau die Schritte der letzten 4 Sekunden passen (60 %) und ob der Körper gedreht ist wie in der Vorlage (40 %).
function fein(V,sek,spur,asp){
  const M=new Map(spur.map(([t,l])=>[Math.round(t*10),l])),lag=(sek.find(x=>x&&!x.unseen)||{lag:0}).lag;
  const D=sek.map((x,t)=>{const o=[];if(x&&!x.unseen)for(let i=t*10;i<t*10+10;i++){const a=drehung(M.get(i),asp),b=drehung(V.at(0,i/10-lag),V.asp);if(a!=null&&b!=null)o.push([a,b,blick(V.at(0,i/10-lag))])}return o});
  // Wer der Vorlage gegenübersteht, dreht sich genau andersherum
  const alle=D.flat(),z=alle.reduce((a,[m,v])=>a+m*v,0)<0?-1:1;
  // Wer seitlich neben der Kamera steht, wird schräg gefilmt und sieht in jeder Sekunde um denselben Winkel verdreht aus. Das ist kein Fehler:
  // Der feste Winkel (höchstens 25 Grad), der über den ganzen Tanz am besten passt, wird abgezogen. Falsches Drehen bleibt falsch.
  const fehl=([m,v,b],p)=>Math.abs(Math.cos(Math.acos(clamp(z*v,-1,1))*b+p)-m);let p=0;
  if(D.filter(o=>o.length>2).length>=20){let best=1e9;for(let g=0;g<=25;g++)for(const w of [g,-g]){const f=alle.reduce((a,o)=>a+fehl(o,w*Math.PI/180),0);if(f<best-1e-9){best=f;p=w*Math.PI/180}}}
  return sek.map((x,t)=>{if(!x||x.unseen)return null;const o=D[t],schritt=up(x.pose,.1,.8),dreh=o.length>2?1-up(mean(o.map(q=>fehl(q,p))),.2,.7):null;
    return {...x,schritt,dreh,s:Math.min(1,x.s/.8)*(dreh==null?schritt:.6*schritt+.4*dreh)}});
}
// Duell: beide tanzen dieselbe Vorlage. Verglichen werden nur Sekunden, in denen beide zu sehen sind,
// damit niemand verliert, weil er gerade verdeckt war. rechts: Person 1 der Erkennung steht auf dem Bildschirm rechts
function duell(SF,tanz,spuren,asp,tausch,rechts){
  const V=vorlage(einTanz(tanz)),ende=Math.min(tanz.ende||1e9,tanz.dauer,Math.max(...spuren.map(s=>s.length?s[s.length-1][0]:0)));
  const roh=spuren.map(s=>einzeln(SF,V,0,s,asp,ende,true,tanz.start)),da=roh[0].sek.map((x,i)=>{const y=roh[1].sek[i];return !!(x&&y&&!x.unseen&&!y.unseen)});
  const e=roh.map((x,k)=>{const g=x.sek.map((s,i)=>da[i]?s:null),sek=fein(V,g,spuren[k],asp),ok=sek.filter(Boolean),q=n=>mean(ok.map(y=>y[n]).filter(y=>y!=null));
    // Punkte ohne Serien-Bonus, sonst entscheidet, wo ein Fehler passiert, und nicht, wie viele es sind
    return {part:!!tausch!==!!rechts?1-k:k,...zaehle(g),sek,punkte:ok.reduce((a,y)=>a+Math.round(y.s*100),0),genau:q('s')*100,schritt:q('schritt'),dreh:q('dreh')}});
  const n=da.filter(Boolean).length,von=roh[0].sek.filter((x,i)=>x||roh[1].sek[i]).length,r={tausch:!!tausch,e,paar:null,gemeinsam:n,anteil:von?n/von:0,sieger:null,vor:null};
  const w=e[0].punkte>=e[1].punkte?0:1;r.schwach=e[w].avg<25;
  if(n>=10&&!r.schwach&&e[w].genau-e[1-w].genau>=KNAPP){r.sieger=w;
    const u=['schritt','dreh','takt'].map(q=>[q,e[w][q]-e[1-w][q]]).sort((a,b)=>b[1]-a[1])[0];if(u[1]>.04)r.vor=u[0]}
  return r;
}
const KNAPP=3,einTanz=t=>({...t,personen:[{f:t.f}]});
// Geladenes Video: an welcher Stelle beginnt der Tanz? Grob über das ganze Video suchen. Ergebnis: Vorlagenzeit = Videozeit + d
function anfang(SF,tanz,spuren,asp){
  if(!tanz.personen)return anfangDuell(SF,tanz,spuren,asp);
  const V=vorlage(tanz),T=Math.max(...spuren.map(s=>s.length?s[s.length-1][0]:0));let best=null;
  for(let d=-Math.max(0,T-15);d<=tanz.dauer-15;d+=2.4){
    const a=Math.max(0,Math.floor(d)),b=Math.min(tanz.dauer,T+d);if(b-a<15)continue;
    const f=[0,1].map(i=>[0,1].map(p=>{const S=SF.session({refAt:t=>[V.at(p,t),V.asp]});for(const [t,lm] of spuren[i])if(t+d>=a-1.5&&t+d<=b)S.addMe(t+d,lm,asp);S.judge(a,b);const x=S.final([Math.floor((a+b)/2)])[0][0];return x&&!x.unseen&&x.fit>0?{v:x.fit,lag:x.lag}:{v:0,lag:0}}));
    for(const t of [0,1]){const x=f[0][t],y=f[1][1-t],v=(x.v+y.v)*Math.min(1,(b-a)/40);if(!best||v>best.v)best={v,d:d-(x.v>=y.v?x.lag:y.lag)+.2}}
  }
  return best;
}
// Im Duell reicht es, wenn einer von beiden zur Vorlage passt. Linedance wiederholt sich, darum muss der größte Teil des Videos zum Tanz passen.
function anfangDuell(SF,tanz,spuren,asp){
  const V=vorlage(einTanz(tanz)),T=Math.max(...spuren.map(s=>s.length?s[s.length-1][0]:0)),von=tanz.start||0,bis=Math.min(tanz.ende||1e9,tanz.dauer),voll=Math.min(T,bis-von);let best=null;
  for(let d=von-Math.max(0,T-15);d<=bis-15;d+=2.4){
    const a=Math.max(von,Math.floor(d)),b=Math.min(bis,T+d);if(b-a<15||b-a<.6*voll)continue;
    for(const s of spuren){const S=SF.session({refAt:t=>[V.at(0,t),V.asp],mirror:true});for(const [t,lm] of s)if(t+d>=a-1.5&&t+d<=b)S.addMe(t+d,lm,asp);S.judge(a,b);
      const x=S.final([Math.floor((a+b)/2)])[0][0];if(!x||x.unseen)continue;const v=x.fit*Math.min(1,(b-a)/voll);if(!best||v>best.v)best={v,d:d-x.lag+.2}}
  }
  return best;
}
return {auswerten,punkte,duell,drehung,anfang,vorlage,J,stufe,sterne,abstand,zueinander};
})();
if(typeof module!=='undefined')module.exports=PW;
