// Zwei Personen im Bild finden (RTMO-t mit ONNX Runtime Web) und über die Zeit auseinanderhalten.
// Gemeinsam genutzt von paartanz-test/ und paar-spiel/. Läuft in der Seite und im Worker; vorher ort.wasm.min.js laden.
const PAAR=(()=>{
const SIZE=416;let model=null;

// ---------- Erkennung: mehrere Personen, je 17 Körperpunkte ----------
// basis: Adresse des Ordners erkennung/ mit / am Ende
async function load(basis){
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=basis;
  const parts=await Promise.all([0,1].map(async i=>{const r=await fetch(`${basis}rtmo-t.${i}.b64.txt`);if(!r.ok)throw new Error('Modell '+r.status);return r.text()}));
  const s=atob(parts.map(x=>x.trim()).join('')),w=new Uint8Array(s.length);for(let i=0;i<s.length;i++)w[i]=s.charCodeAt(i);
  model=await ort.InferenceSession.create(w,{executionProviders:['wasm']});
  await detect(inp,SIZE,SIZE,null); // einmal warmlaufen
}
const inp=typeof document==='undefined'?new OffscreenCanvas(SIZE,SIZE):document.createElement('canvas');inp.width=inp.height=SIZE;const ic=inp.getContext('2d',{willReadFrequently:true});
// Koordinaten: x und y in Bildhöhen (y von 0 bis 1), damit Abstände in beide Richtungen gleich zählen
async function detect(src,W,H,roi){
  const a=W/H,q=roi||{x:a/2-Math.max(a,1)/2,y:.5-Math.max(a,1)/2,s:Math.max(a,1)};
  ic.imageSmoothingQuality='high';ic.fillStyle='#727272';ic.fillRect(0,0,SIZE,SIZE);
  const k=SIZE/q.s;ic.drawImage(src,-q.x*k,-q.y*k,a*k,k);
  // Das Modell erwartet Blau, Grün, Rot hintereinander, Werte 0 bis 255
  const px=ic.getImageData(0,0,SIZE,SIZE).data,N=SIZE*SIZE,x=new Float32Array(3*N),out=[];
  for(let i=0;i<N;i++){x[i]=px[i*4+2];x[N+i]=px[i*4+1];x[2*N+i]=px[i*4]}
  const r=await model.run({[model.inputNames[0]]:new ort.Tensor('float32',x,[1,3,SIZE,SIZE])});
  const [box,kp]=model.outputNames.map(n=>r[n]),n=box.dims[1];
  for(let p=0;p<n;p++){
    const score=box.data[p*5+4];if(score<.15)continue;
    const pt=[];for(let j=0;j<17;j++){const o=(p*17+j)*3;pt.push([q.x+kp.data[o]/SIZE*q.s,q.y+kp.data[o+1]/SIZE*q.s,kp.data[o+2]])}
    const mid=(m,n)=>[(pt[m][0]+pt[n][0])/2,(pt[m][1]+pt[n][1])/2];
    const hip=mid(11,12),sh=mid(5,6),an=mid(15,16);
    const h=Math.max(.08,Math.hypot(an[0]-sh[0],an[1]-sh[1])*1.2);
    out.push({s:score,pt,c:hip,h,col:colour(px,q,sh,hip,an,h)});
  }
  return out.sort((m,n)=>n.s-m.s).filter((m,i,l)=>!l.slice(0,i).some(n=>same(m,n)));
}
// Erst der Ausschnitt um das Paar; fehlt dort jemand, noch einmal das ganze Bild
async function find(src,W,H,T){
  const roi=T.roi(W/H),d=await detect(src,W,H,roi);if(!roi||d.length>1)return d;
  const e=await detect(src,W,H,null);return e.length>1?e:d;
}
// Dieselbe Person doppelt gemeldet?
const same=(m,n)=>{let s=0;for(const j of [5,6,11,12,13,14,15,16])s+=Math.hypot(m.pt[j][0]-n.pt[j][0],m.pt[j][1]-n.pt[j][1]);return s/8<.05*Math.max(m.h,n.h)};
// Kleidungsfarbe an Oberkörper und Beinen, Merkmal zum Auseinanderhalten
function colour(px,q,sh,hip,an,h){
  const res=[];
  for(const [m,n,f] of [[sh,hip,.45],[hip,an,.25]]){
    const X=m[0]+(n[0]-m[0])*f,Y=m[1]+(n[1]-m[1])*f,r=.05*h;let s=[0,0,0],c=0;
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const x=Math.round((X+i/3*r-q.x)/q.s*SIZE),y=Math.round((Y+j/3*r-q.y)/q.s*SIZE);if(x<0||y<0||x>=SIZE||y>=SIZE)continue;const o=(y*SIZE+x)*4;s[0]+=px[o];s[1]+=px[o+1];s[2]+=px[o+2];c++}
    res.push(...s.map(z=>c?z/c/255:.5));
  }
  return res;
}

// ---------- Verfolgung: wer ist wer? ----------
const cdist=(a,b)=>Math.min(1,Math.hypot(...a.map((z,i)=>z-b[i])));
class Tracker{
  constructor(){this.t=[null,null];this.sus=0;this.full=0}
  roi(a){ // Ausschnitt um das Paar, damit die Füße größer im Bild sind
    const [m,n]=this.t;if(!m||!n)return null;
    const miss=Math.max(m.miss,n.miss);if(miss>4&&(this.full=!this.full))return null;
    if(miss>30)return null;
    let x0=9,y0=9,x1=-9,y1=-9;for(const t of this.t)for(const p of t.d.pt){if(p[2]<.15)continue;x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
    const s=Math.max(x1-x0,y1-y0)*1.35;if(!(s>.2)||s>=Math.max(a,1))return null;
    return {x:(x0+x1)/2-s/2,y:(y0+y1)/2-s/2,s};
  }
  step(ds,time){
    const t=this.t;let swap=false,unsure=false;
    if(!t[0]||!t[1]){
      // Start: zwei ähnlich große Personen nah beieinander, links ist Person 1. Zuschauer weiter hinten sind kleiner.
      const c=ds.filter(d=>d.s>.2),big=Math.max(0,...c.map(d=>d.h));let two=[],top=-9;
      for(const m of c)for(const n of c){if(m===n||Math.min(m.h,n.h)<.7*big)continue;const z=m.h+n.h-.3*Math.hypot(m.c[0]-n.c[0],m.c[1]-n.c[1]);if(z>top){top=z;two=[m,n]}}
      if(!two.length)return {p:[c.find(d=>d.h===big)||null,null],swap,unsure};
      two.sort((a,b)=>a.c[0]-b.c[0]);two.forEach((d,i)=>t[i]={d,c:d.c,v:[0,0],col:d.col.slice(),miss:0,time});
      return {p:two,swap,unsure};
    }
    const cost=(k,d)=>{const T=t[k],dt=Math.min(1,time-T.time),px=T.c[0]+T.v[0]*Math.min(dt,.3),py=T.c[1]+T.v[1]*Math.min(dt,.3);
      const e=Math.hypot(d.c[0]-px,d.c[1]-py)/T.d.h,size=Math.abs(Math.log(d.h/T.d.h));
      if(e>.35+1.2*dt||size>.4+.05*T.miss)return 9;return e+1.5*cdist(T.col,d.col)+.3*size+.5*(1-d.s)};
    // günstigste Zuordnung; „nicht gefunden“ kostet 1,1 und nach einer Lücke mehr, damit niemand dauerhaft verloren bleibt
    const none=T=>1.1+Math.min(1,T.miss*.1);
    const L=[null,...ds],all=[];
    for(const a of L)for(const b of L){if(a&&a===b)continue;const s=(a?cost(0,a):none(t[0]))+(b?cost(1,b):none(t[1]));if(s<9)all.push({a,b,s})}
    all.sort((m,n)=>m.s-n.s);const best=all[0];let p=[best.a,best.b];
    const near=Math.hypot(t[0].c[0]-t[1].c[0],t[0].c[1]-t[1].c[1])<.3*Math.max(t[0].d.h,t[1].d.h);
    if(p[0]&&p[1]){const o=cost(0,p[1])+cost(1,p[0]);if(near&&o-best.s<.12)unsure=true}
    else if(near&&(p[0]||p[1])){const d=p[0]||p[1];if(Math.abs(cost(0,d)-cost(1,d))<.08)unsure=true}
    // Passt die Kleidung mehrmals hintereinander besser zur anderen Person, wurde vorher vertauscht
    if(p[0]&&p[1]){
      const own=cdist(t[0].col,p[0].col)+cdist(t[1].col,p[1].col),oth=cdist(t[0].col,p[1].col)+cdist(t[1].col,p[0].col);
      const apart=Math.abs(p[0].c[0]-p[1].c[0])>.2*Math.max(p[0].h,p[1].h);
      this.sus=apart&&own-oth>.25?this.sus+1:0;
      if(this.sus>=3){p=[p[1],p[0]];swap=true;this.sus=0;for(const T of t)T.v=[0,0]}
    }
    p.forEach((d,k)=>{const T=t[k];if(!d){T.miss++;return}
      const dt=Math.max(.03,time-T.time);
      if(!swap&&T.miss<3)T.v=[0,1].map(i=>.5*T.v[i]+.5*(d.c[i]-T.c[i])/dt);else T.v=[0,0];
      const apart=p[0]&&p[1]&&Math.abs(p[0].c[0]-p[1].c[0])>.3*d.h;
      if(apart&&!this.sus)T.col=T.col.map((z,i)=>z*.95+d.col[i]*.05);
      T.c=d.c;T.d=d;T.miss=0;T.time=time});
    return {p,swap,unsure};
  }
}
// Zustand je Person: 2 sicher, 1 unsicher, 0 verloren
function rate(fr,prev,a){
  fr.fuss=[0,0];fr.arm=[0,0];
  fr.p.forEach((d,k)=>{
    if(!d)return;const o=fr.p[1-k],q=prev&&prev.p[k];
    const part=(ids,min)=>{let st=2;for(const j of ids){const [x,y,s]=d.pt[j];
      if(s<.15||x<0||x>a||y<0||y>1)return 0;
      if(s<min)st=1;
      // Liegt der Punkt auf demselben Punkt der anderen Person, ist nicht klar, wem er gehört
      if(o&&ids.some(i=>o.pt[i][2]>.15&&Math.hypot(o.pt[i][0]-x,o.pt[i][1]-y)<.05*d.h))st=1;
      // Sprünge, die kein Mensch schafft
      if(q&&fr.t-prev.t<.25&&Math.hypot(q.pt[j][0]-x,q.pt[j][1]-y)>.55*d.h)st=1}
      return st};
    fr.fuss[k]=part([15,16],.3);fr.arm[k]=part([7,8,9,10],.25);
    // Stehen beide dicht zusammen, müssen auch die Füße etwa auf gleicher Höhe sein, sonst sitzt die Figur zu hoch
    if(o&&Math.abs(o.c[0]-d.c[0])<.5*d.h&&Math.max(o.pt[15][1],o.pt[16][1])-Math.max(d.pt[15][1],d.pt[16][1])>.2*o.h)fr.fuss[k]=Math.min(1,fr.fuss[k]);
    if(fr.unsure){fr.fuss[k]=Math.min(1,fr.fuss[k]);fr.arm[k]=Math.min(1,fr.arm[k])}
  });
  return fr;
}
return {load,detect,find,Tracker,rate};
})();
