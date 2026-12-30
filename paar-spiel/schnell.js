// Duell: schnelle Erkennung für den Zwischenstand beim Tanzen, mit MediaPipe wie im Spiel, eine Erkennung je Tänzer.
// MediaPipe sieht zuverlässig nur eine Person. Darum bekommt jede Erkennung ein Bild, in dem alles außer dem Platz ihres Tänzers grau ist.
// Die endgültigen Punkte kommen weiter aus paar.js, das beide genauer auseinanderhält.
const SCHNELL=(()=>{
let L=null;
// modell: Adresse der Modelldatei. Fehlt sie, liegt das Modell als Text neben der Erkennung
async function load(basis,modell){
  const {FilesetResolver,PoseLandmarker}=await import(basis+'vision_bundle.mjs'),r=await fetch(modell||basis+'pose_lite.b64.txt');if(!r.ok)throw new Error('Modell '+r.status);
  let u;if(modell)u=new Uint8Array(await r.arrayBuffer());else{const s=atob((await r.text()).trim());u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i)}
  const files=await FilesetResolver.forVisionTasks(basis+'wasm'),mk=d=>PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer:u.slice(),delegate:d},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.5,minTrackingConfidence:.5});
  try{L=[await mk('GPU'),await mk('GPU')]}catch(e){console.warn('GPU nicht verfügbar',e);L=[await mk('CPU'),await mk('CPU')]}
}
let uhr=0;
// x: Hüfte der beiden im Kamerabild in Bildhöhen, 0 steht links. Beide werden laufend nachgeführt; setze() korrigiert sie.
function neu(){
  const H=540,cv=document.createElement('canvas'),g=cv.getContext('2d');let x=[null,null];
  return {x,setze(a){x[0]=a[0];x[1]=a[1]},
    schritt(v){
      const a=v.videoWidth/v.videoHeight,W=Math.round(H*a);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
      const m=x[0]!=null&&x[1]!=null?(x[0]+x[1])/2:a/2,r=[null,null];
      for(const k of [0,1]){
        const l=Math.max(0,k?m:0,x[k]==null?0:x[k]-.5),e=Math.min(a,k?a:m,x[k]==null?a:x[k]+.5);
        g.fillStyle='#777';g.fillRect(0,0,W,H);if(e>l)g.drawImage(v,l/a*v.videoWidth,0,(e-l)/a*v.videoWidth,v.videoHeight,l*H,0,(e-l)*H,H);
        uhr=Math.max(uhr+1,Math.round(performance.now()));
        const q=L[k].detectForVideo(cv,uhr).landmarks[0];if(!q)continue;
        const h=(q[23].x+q[24].x)/2*a;if(h<l-.05||h>e+.05)continue;x[k]=h;r[k]=q.map(p=>({x:p.x,y:p.y,visibility:p.visibility}));
      }
      return r;
    }};
}
return {load,neu,bereit:()=>!!L};
})();
