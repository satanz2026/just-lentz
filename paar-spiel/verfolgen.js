// Duell: wer sind die beiden Tänzer, und wer ist wer? Anders als PAAR.Tracker wird erst am Ende über die ganze Aufnahme
// entschieden. So bleibt die Zuordnung bei den Tänzern, auch wenn jemand zuschaut oder kurz verdeckt ist.
// bilder: Liste [{t,ds}] mit allen erkannten Personen je Bild. Ergebnis je Bild {t,ds,p:[Person 0, Person 1],unsure,swap}, Person 0 beginnt links.
const VF=(()=>{
const cdist=(a,b)=>Math.min(1,Math.hypot(...a.map((z,i)=>z-b[i]))),med=l=>l.slice().sort((a,b)=>a-b)[l.length>>1];
const weit=(a,b)=>Math.hypot(a.c[0]-b.c[0],a.c[1]-b.c[1])/Math.max(a.h,b.h);
// Sichere kurze Stücke: dieselbe Person in aufeinanderfolgenden Bildern
function stuecke(bilder){
  const alle=[];let offen=[];
  bilder.forEach(({t,ds},i)=>{
    const frei=new Set(ds.filter(d=>d.s>.3)),L=[];
    for(const s of offen)for(const d of frei){const l=s.d[s.d.length-1],e=weit(l,d)+Math.abs(Math.log(l.h/d.h))*.5+cdist(l.col,d.col)*.5;if(e<.45)L.push({s,d,e})}
    L.sort((a,b)=>a.e-b.e);const belegt=new Set();
    for(const {s,d} of L){if(belegt.has(s)||!frei.has(d))continue;belegt.add(s);frei.delete(d);s.d.push(d);s.i.push(i);s.t=t}
    for(const d of frei){const s={d:[d],i:[i],t};offen.push(s);alle.push(s)}
    offen=offen.filter(s=>t-s.t<.45);
  });
  return alle.filter(s=>s.d.length>=8);
}
// Wie viel jemand mit den Füßen geht, in Körperhöhen. Zuschauer stehen oder sitzen.
function geht(s){let w=0;for(let j=3;j<s.d.length;j+=3){const a=s.d[j-3],b=s.d[j];for(const k of [15,16])if(a.pt[k][2]>.3&&b.pt[k][2]>.3)w+=Math.min(.5,Math.max(0,Math.hypot(a.pt[k][0]-b.pt[k][0],a.pt[k][1]-b.pt[k][1])/b.h-.03))}return w}
// Dasselbe für jede Stelle: wie viel wird in den 4 Sekunden ringsum gegangen? Unterscheidet Tänzer und Zuschauer mit ähnlicher Kleidung.
function regung(s,R){const n=s.d.length,w=[0];for(let j=3;j<n;j+=3)w.push(w[w.length-1]+geht({d:s.d.slice(j-3,j+1)}));
  s.d.forEach((d,j)=>{const a=Math.max(0,Math.floor(j/3)-7),b=Math.min(w.length-1,a+14);R.set(d,b>a?(w[b]-w[a])/(b-a):0)})}
const farbe=s=>s.d[0].col.map((z,i)=>med(s.d.map(d=>d.col[i])));
// Bester Weg einer Person durch die ganze Aufnahme. Lücken sind erlaubt, Sprünge zu jemand anderem sind teuer.
function weg(bilder,col,R,viel,weg0){
  const B=bilder.map(({ds},i)=>ds.filter(d=>!weg0||weg0[i]!==d).map(d=>({d,e:1-2*Math.max(0,cdist(d.col,col)-.1)-.5*(1-d.s)+.6*Math.min(1,(R.get(d)||0)/viel)-.3,v:-Infinity,von:null})));
  let top={v:0,x:null};
  B.forEach((L,i)=>{
    for(const n of L){n.v=n.e+Math.max(0,top.v-25);n.von=top.v>25?top.x:null; // neu ansetzen nach langer Lücke
      for(let j=i-1;j>=0&&j>=i-40;j--)for(const m of B[j]){const dt=Math.min(.5,bilder[i].t-bilder[j].t),z=m.v+n.e-15*Math.max(0,weit(m.d,n.d)-.12-.5*dt)-Math.abs(Math.log(m.d.h/n.d.h));if(z>n.v){n.v=z;n.von=m}}
      n.i=i}
    for(const n of L)if(n.v>top.v)top={v:n.v,x:n};
  });
  const p=bilder.map(()=>null);for(let n=top.x;n;n=n.von)p[n.i]=n.d;return p;
}
// Beide Wege zusammen betrachten: Jeder für sich kann bei ähnlicher Kleidung zum anderen hinüberspringen. Gemeinsam fällt das auf,
// weil dann beide gleichzeitig springen müssten. Für jedes Bild: so lassen oder tauschen, mit den kleinsten Wegen über die ganze Aufnahme.
function entwirren(bilder,a,b,ca,cb){
  const cost=(l,d,t,c)=>{if(!d)return 0;let z=.4*cdist(d.col,c);if(l){const e=weit(l.d,d),dt=Math.min(.6,t-l.t);z+=6*Math.max(0,e-.05-.5*dt)+e+.5*Math.abs(Math.log(l.d.h/d.h))}return z};
  let Z=[{v:0,l:[null,null],w:null},{v:.001,l:[null,null],w:null}];
  bilder.forEach(({t},i)=>{
    Z=[0,1].map(s=>{const p=s?[b[i],a[i]]:[a[i],b[i]];let n=null;
      for(const z of Z){const v=z.v+cost(z.l[0],p[0],t,ca)+cost(z.l[1],p[1],t,cb);if(!n||v<n.v)n={v,z}}
      return {v:n.v,s,l:p.map((d,k)=>d?{d,t}:n.z.l[k]),w:n.z}})});
  let z=Z[0].v<=Z[1].v?Z[0]:Z[1];for(let i=bilder.length-1;i>=0;i--,z=z.w)if(z.s)[a[i],b[i]]=[b[i],a[i]];
}
// asp: Breite durch Höhe des Bildes; dann wird auch geprüft, welche Füße und Arme sicher erkannt sind
function zwei(bilder,asp){
  const S=stuecke(bilder);for(const s of S){s.g=geht(s);s.col=farbe(s)}
  // Kurze Stücke derselben Person zusammenzählen (gleiche Kleidung, ähnlicher Platz), dann die beiden nehmen, die am meisten tanzen
  S.sort((a,b)=>b.g-a.g);const P=[],platz=s=>med(s.d.map(d=>d.c[0]/d.h));
  for(const s of S){const x=platz(s),o=P.find(q=>cdist(q.col,s.col)<.3&&Math.abs(q.x-x)<.9&&!s.i.some(i=>q.i.has(i)));if(o){o.g+=s.g;s.i.forEach(i=>o.i.add(i))}else P.push({g:s.g,col:s.col,x,i:new Set(s.i)})}
  P.sort((a,b)=>b.g-a.g);if(P.length<2)return null;
  // Der zweite Weg darf die Person des ersten nicht benutzen
  const R=new Map();for(const s of S)regung(s,R);const viel=q=>Math.max(.005,q.g/q.i.size*3);
  let a=weg(bilder,P[0].col,R,viel(P[0])),b=weg(bilder,P[1].col,R,viel(P[1]),a);
  entwirren(bilder,a,b,P[0].col,P[1].col);
  const X=l=>{const o=[];for(let i=0;i<l.length&&o.length<15;i++)if(a[i]&&b[i])o.push(l[i].c[0]);return o.length?med(o):0};
  if(X(a)>X(b))[a,b]=[b,a];
  const gleich=cdist(P[0].col,P[1].col)<.3;
  let vor=null;return bilder.map(({t,ds},i)=>{const m=a[i],n=b[i],nah=m&&n&&Math.abs(m.c[0]-n.c[0])<.3*Math.max(m.h,n.h);const x={t,ds,p:[m,n],swap:false,unsure:!!(nah&&gleich)};return vor=asp?PAAR.rate(x,vor,asp):x});
}
return {zwei,stuecke,geht};
})();
if(typeof module!=='undefined')module.exports=VF;
