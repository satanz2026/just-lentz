// Zwischenstand im Duell: rechnet während des Tanzens im Hintergrund, mit derselben Wertung wie am Ende.
importScripts('wertung.js');
let SF,tanz,asp,rechts,B=[];
onmessage=({data:d})=>{
  if(d.sf){SF=new Function(d.sf+';return SF')();({tanz,asp,rechts}=d);B=[];return}
  B.push(...d.neu);let r=null;
  try{const x=PW.duell(SF,tanz,[0,1].map(k=>B.map(b=>[b.t,b.l[k]])),asp,false,rechts);
    r=[0,1].map(p=>{const e=x.e.find(e=>e.part===p),l=e.sek.filter(Boolean).pop();return {punkte:e.punkte,s:l?l.s:null}})}catch(e){console.warn(e)}
  postMessage(r);
};
