// Findet beide Personen in einzelnen Bildern. Mehrere davon arbeiten nebeneinander, damit die Auswertung schneller fertig ist.
importScripts('../paartanz-test/erkennung/ort.wasm.min.js','../paartanz-test/erkennung/paar.js');
let T=new PAAR.Tracker();
const bereit=PAAR.load(new URL('../paartanz-test/erkennung/',location.href).href);
bereit.then(()=>postMessage({k:'bereit'}),e=>postMessage({k:'fehler',text:String(e&&e.message||e)}));
onmessage=async e=>{
  const {i,bild,t,neu}=e.data;let ds=[];
  try{
    await bereit;if(neu)T=new PAAR.Tracker(); // hier nur für den Bildausschnitt, wer wer ist entscheidet am Ende die Seite
    const b=await createImageBitmap(bild);ds=await PAAR.find(b,b.width,b.height,T);b.close();T.step(ds,t);
  }catch(x){console.warn(x);return postMessage({k:'bild',i,ds:[],text:String(x&&x.message||x)})}
  postMessage({k:'bild',i,ds});
};
