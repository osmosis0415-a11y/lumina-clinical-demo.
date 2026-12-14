"use strict";
const assets=[["https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js","10FFF78484067759C43028A02A72D76D0B90EB17302BB23B58A9EC5410BC928B"],["https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js","38645599043239C0EB6DB08A6504A92DCDC292200535F3E9339CD77C4443B842"],["https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0/tesseract-core-lstm.wasm.js","775A35DF6F2AE100E02609443E6BD5CAFCD07983DD6175454CA4A432A7730687"],["https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz","45B4CB346724AC1774F1C36F42F182B887BCDB28EBE63E6FFF90AC41F3FCFF91"]];
let runtime;
async function loadEngine(){
  const urls=await Promise.all(assets.map(async ([url,digest],i)=>{
    let data;
    if(window.offlineAssets)data=Uint8Array.from(atob(window.offlineAssets[i]),c=>c.charCodeAt(0));
    else {
      const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",cache:"force-cache"});
      if(!response.ok)throw Error("Download failed");
      data=new Uint8Array(await response.arrayBuffer());
    }
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),v=>v.toString(16).padStart(2,"0")).join("");
    if(hash!==digest.toLowerCase())throw Error("Package integrity error");
    return URL.createObjectURL(new Blob([data],{type:i===3?"application/octet-stream":"application/javascript"}));
  }));
  await new Promise((ok,fail)=>{
    const script=document.createElement("script");script.onload=ok;script.onerror=fail;script.src=urls[0];document.head.append(script);
  });
  return {workerPath:urls[1],workerBlobURL:false,corePath:urls[2]+"#core.js",langPath:urls[3]+"#eng",cacheMethod:"none",errorHandler:()=>{}};
}

const generate=document.getElementById("generate"), draft=document.getElementById("draft"), summary=document.getElementById("summary");
const selected=()=>document.querySelector('input[name="resolution"]:checked')?.value;
const choices={omit:"Conflicting procedure entries withheld pending follow-up.",report:"In this fictional review, the operation report was accepted: sterilisation not performed."};
for(const input of document.querySelectorAll('input[name="resolution"]'))input.addEventListener("change",()=>{
  generate.disabled=!Object.hasOwn(choices,selected());draft.hidden=true;summary.textContent="";
});
generate.addEventListener("click",()=>{
  const v=selected();if(!Object.hasOwn(choices,v))return;
  summary.textContent=["FICTIONAL DEMO / NOT FOR CLINICAL USE","Admission: Observed after admission; initial monitoring recorded as reassuring.","Course: Emergency caesarean documented.","Investigations: Haemoglobin 10.4 g/dL (demo lab report).","Review: "+choices[v]].join("\n\n");
  draft.hidden=false;draft.scrollIntoView({block:"nearest"});
});
document.getElementById("print").addEventListener("click",()=>{if(!draft.hidden)window.print();});
if(!window.offlineAssets && "serviceWorker" in navigator && location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});

const byId=id=>document.getElementById(id);
if(byId("workspace")){
  if(byId("capture"))setupCapture();
  const switchView=()=>{
    const dev=location.hash==="#development";
    const capture=!!byId("capture")&&!dev&&location.hash!=="#workspace";
    if(byId("capture"))byId("capture").hidden=!capture;
    byId("workspace").hidden=dev||capture;
    window.scrollTo(0,0);
    byId("development").hidden=!dev;
    for(const a of document.querySelectorAll("nav a"))a.setAttribute("aria-current",a.hash===(dev?"#development":capture?"#capture":"#workspace")?"page":"false");
  };
  addEventListener("hashchange",switchView); switchView();
  byId("reset").onclick=()=>{
    for(const input of document.querySelectorAll('input[name="resolution"]'))input.checked=false;
    summary.textContent="";draft.hidden=true;generate.disabled=true;
    byId("evidence").scrollIntoView({block:"start"});
  };
  const update=byId("update");
  update.onclick=()=>location.reload();
  async function check(){
    if(window.offlineAssets||document.hidden||!update.hidden||!navigator.onLine)return;
    try{
      const response=await fetch("./index.html",{cache:"no-store"});
      if(!response.ok)return;
      const version=(await response.text()).match(/data-build="([\w.-]+)"/)?.[1];
      if(version&&version!==document.body.dataset.build)update.hidden=false;
    }catch{}
  }
  setInterval(check,60000);document.addEventListener("visibilitychange",check);
}
function setupCapture(){
  let pages=[],index=0,mode="begin",serial=0,busy=false,nextCase=false;
  const show=(id,visible)=>byId(id).hidden=!visible;
  const action=(id,fn)=>byId(id).onclick=fn;
  const message=text=>byId("notice").textContent=text;
  const tools=["snap","browse","sample","review","discard","remove","earlier","later","rotate"];
  const dict=new Map(),edit=byId("revision"),status=byId("ocrStatus");
  const word=/^[a-zA-Z]{3,32}$/;
  const tokens=s=>s.match(/[\p{L}\p{M}\p{N}_]+/gu)||[];
  function button(parent,label,fn){
    const b=document.createElement("button");b.type="button";b.className="soft";b.textContent=label;b.onclick=fn;byId(parent).append(b);
  }
  function dictionary(){
    byId("entries").replaceChildren();
    byId("dictLabel").textContent="Correction dictionary · "+dict.size+" saved in this tab";
    byId("saveDict").disabled=byId("forget").disabled=!dict.size;
    for(const [a,b] of dict)button("entries",a+" → "+b+" ×",()=>{dict.delete(a);dictionary()});
    hints();
  }
  function hints(){
    for(const id of ["learn","suggest"])byId(id).replaceChildren();
    const p=pages[index];if(!p||p.raw===undefined||mode!=="check")return;
    const before=tokens(p.raw),now=tokens(p.text);
    const seen=new Set();
    for(const hit of p.text.matchAll(/[\p{L}\p{M}\p{N}_]+/gu)){
      const a=hit[0],b=dict.get(a);
      if(!b||seen.has(a)||!before.includes(a))continue;
      seen.add(a);
      button("suggest","Use once · "+a+" → "+b,()=>{
        edit.setRangeText(b,hit.index,hit.index+a.length,"select");edit.oninput();edit.focus();
      });
      if(seen.size===10)break;
    }
    if(before.length!==now.length||dict.size>=200)return;
    const changes=new Map();
    before.forEach((a,i)=>{
      const b=now[i];
      if(word.test(a)&&word.test(b)&&a!==b&&dict.get(a)!==b&&!changes.has(a)&&changes.size<10)changes.set(a,b);
    });
    for(const [a,b] of changes)button("learn","Remember · "+a+" → "+b,()=>{dict.set(a,b);dictionary()});
  }
  function resetApproval(p){
    p.ok=false;byId("approve").textContent="Mark reviewed";byId("approve").className="wide";
    byId("checked").textContent="Unchecked";byId("finish").disabled=true;
    byId("caption").textContent=pages.filter(x=>x.ok).length+" of "+pages.length+" pages reviewed.";
    const chip=byId("strip").children[index];if(chip){chip.textContent=index+1;chip.setAttribute("aria-label","Page "+(index+1))}
  }
  edit.oninput=()=>{const p=pages[index];p.text=edit.value;resetApproval(p);hints()};
  function syncText(p){
    const ready=mode==="check"&&p?.raw!==undefined;
    byId("surface").classList.remove("zoom");
    show("editor",ready);show("recognize",!ready);
    edit.value=ready?p.text:"";byId("original").textContent=ready?p.raw:"";
    status.textContent=ready?(p.raw?"Check the reading below. Tap the image to zoom.":"No print detected. Type a transcription or retake the page."):
      window.offlineAssets?"Runs locally using the bundled English engine.":"First use downloads verified Tesseract.js files from jsDelivr. Images stay in this tab.";
    byId("saveText").disabled=!pages.some(x=>x.text?.trim());
    hints();
  }
  const surface=byId("surface");surface.tabIndex=0;surface.title="Toggle image zoom";
  surface.onclick=()=>surface.classList.toggle("zoom");
  surface.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();surface.click()}};
  action("recognize",async()=>{
    const p=pages[index];if(busy||!p)return;
    busy=true;draw();
    const controls=["recognize","back","kind","finish","approve"];
    for(const id of controls)byId(id).disabled=true;
    status.textContent="Preparing English OCR…";
    let worker,timer,cancelled=false,failed=false;
    try{
      await Promise.race([(async()=>{
        runtime??=loadEngine();
        const settings=await runtime;
        if(cancelled)return;
        worker=await Tesseract.createWorker("eng",1,{...settings,logger:m=>{
          if(!cancelled&&m.status==="recognizing text")status.textContent="Reading page · "+Math.round(m.progress*100)+"%";
        }});
        if(cancelled){worker.terminate();return}
        const r=await worker.recognize(p.canvas);
        if(!cancelled&&pages.includes(p)){p.text=p.raw=r.data.text.trim();p.ok=false}
      })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("timeout")),90000)})]);
    }catch{failed=true;runtime=null}
    finally{
      clearTimeout(timer);cancelled=true;worker?.terminate();busy=false;
      for(const id of controls)byId(id).disabled=false;
      draw();
      if(failed)status.textContent="Could not read this page. Check the connection or try a smaller image. No text was accepted.";
    }
  });
  function download(name,data,type){
    const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([data],{type}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  }
  action("saveText",()=>{
    if(mode==="done"&&pages.every(p=>p.ok))download("lumina-review.txt",pages.map((p,i)=>"Page "+(i+1)+" · "+p.kind+"\n"+(p.text?.trim()||"[No transcription]")).join("\n\n"),"text/plain");
  });
  action("forget",()=>{dict.clear();byId("dictNote").textContent="Word pairs cleared.";dictionary()});
  action("saveDict",()=>download("lumina-words.json",JSON.stringify([...dict]),"application/json"));
  action("loadDict",()=>byId("dictFile").click());
  byId("dictFile").onchange=async e=>{
    const f=e.target.files[0];e.target.value="";if(!f)return;
    try{
      if(f.size>30000)throw Error();
      const items=JSON.parse(await f.text());
      if(!Array.isArray(items)||items.length>200||!items.every(pair=>Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(w=>typeof w==="string"&&word.test(w))))throw Error();
      for(const [a,b] of items)if(!dict.has(a)&&dict.size<200)dict.set(a,b);
      byId("dictNote").textContent="Imported new pairs. Existing entries kept.";dictionary();
    }catch{byId("dictNote").textContent="Choose a Lumina word dictionary with up to 200 pairs."}
  };
  dictionary();
  function draw(){
    const n=pages.length,p=pages[index],done=pages.filter(x=>x.ok).length;
    syncText(p);
    show("begin",mode==="begin");show("session",mode!=="begin");
    show("addPane",mode==="add");show("viewer",!!p&&mode!=="done");
    show("checkPane",mode==="check");show("complete",mode==="done");
    byId("stage").textContent=mode==="check"?"Review images":mode==="done"?"Review complete":"Capture documents";
    byId("caption").textContent=mode==="add"?n+" of 12 pages added. Keep all four corners visible.":done+" of "+n+" pages reviewed.";
    byId("caseNumber").textContent="Case "+String(serial).padStart(3,"0");
    byId("surface").replaceChildren();byId("strip").replaceChildren();
    for(const id of tools)byId(id).disabled=busy;
    byId("review").disabled=busy||!n;
    byId("sample").disabled=busy||n>10;
    for(const id of ["snap","browse"])byId(id).disabled=busy||n>=12;
    byId("order").replaceChildren();if(!p)return;
    if(mode==="done"){
      byId("order").replaceChildren(...pages.map(item=>{
        const li=document.createElement("li");li.textContent=item.kind+" · "+item.canvas.width+" × "+item.canvas.height;return li;
      }));return;
    }
    byId("pageName").textContent="Page "+(index+1)+" of "+n;
    byId("checked").textContent=p.ok?"Reviewed":"Unchecked";
    byId("surface").append(p.canvas);
    pages.forEach((item,i)=>{
      const b=document.createElement("button");b.textContent=(i+1)+(item.ok?" ✓":"");
      b.setAttribute("aria-label","Page "+(i+1)+(item.ok?", reviewed":""));
      b.setAttribute("aria-pressed",String(i===index)); b.disabled=busy;
      b.onclick=()=>{index=i;draw()};byId("strip").append(b);
      if(index===i)byId("strip").scrollLeft=Math.max(0,b.offsetLeft-byId("strip").offsetLeft-85);
    });
    byId("kind").value=p.kind;
    byId("earlier").disabled=busy||!index;byId("later").disabled=busy||index===n-1;
    byId("approve").textContent=p.ok?"Mark unchecked":"Mark reviewed";
    byId("approve").className=p.ok?"wide soft":"wide";
    byId("finish").disabled=done!==n;
  }
  function step(s){mode=s;message("");draw();byId("stage").focus({preventScroll:true});window.scrollTo(0,0)}
  function start(){serial++;step("add")}
  function free(p){p.canvas.width=p.canvas.height=0}
  function clear(){
    pages.forEach(free);pages=[];index=0;
    if(nextCase)start();else step("begin")
  }
  function ask(again){nextCase=again;if(pages.length)byId("confirmClear").showModal();else clear()}
  action("newCase",start);action("discard",()=>ask(false));action("another",()=>ask(true));
  action("cancelClear",()=>byId("confirmClear").close());
  action("yesClear",()=>{byId("confirmClear").close();clear()});
  function sheet(w,h){
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Document preview");
    return canvas;
  }
  function add(canvas,kind="Other note"){pages.push({canvas,kind,ok:false});index=pages.length-1}
  action("sample",()=>{
    message("");
    for(const kind of ["Admission note","Progress note"]){
      const c=sheet(800,1000),ctx=c.getContext("2d");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,800,1000);ctx.fillStyle="#125c57";
      ctx.font="bold 30px sans-serif";ctx.fillText("LUMINA    /    FICTIONAL SAMPLE",60,100);
      ctx.font="bold 52px sans-serif";ctx.fillText(kind,60,210);
      ctx.fillRect(60,252,670,3);ctx.fillStyle="#213b45";ctx.font="36px Georgia";
      const lines=kind==="Admission note"?["Day 1","Admitted for observation.","Monitoring started."]:["Day 2","Observation complete.","Review planned before discharge."];
      lines.forEach((line,i)=>ctx.fillText(line,60,350+i*86));
      ctx.font="26px sans-serif";ctx.fillText("Training document only",60,930);
      add(c,kind);
    }
    index--;draw();
  });
  async function ingest(input){
    const files=Array.from(input.files);input.value="";
    if(!files.length||busy)return;
    busy=true;draw();let skipped=0,first=pages.length;
    try{
      for(const file of files){
        if(pages.length>=12||file.size>12000000||!/^image\/(jpeg|png|webp)$/i.test(file.type)){skipped++;continue}
        message("Preparing page "+(pages.length+1)+"…");
        let bitmap;
        try{
          bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});
          const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
          const c=sheet(Math.max(1,Math.round(bitmap.width*ratio)),Math.max(1,Math.round(bitmap.height*ratio)));
          c.getContext("2d").drawImage(bitmap,0,0,c.width,c.height);add(c);
        }catch{skipped++}finally{bitmap?.close()}
      }
    }finally{
      if(pages.length>first)index=first;
      busy=false;draw();message(skipped?skipped+" skipped. Check page limit, size and format. Use a readable JPEG, PNG or WebP.":"");
    }
  }
  for(const [button,input] of [["snap","camera"],["browse","files"]]){
    action(button,()=>byId(input).click());byId(input).onchange=e=>ingest(e.target);
  }
  action("rotate",()=>{
    const p=pages[index],c=sheet(p.canvas.height,p.canvas.width),ctx=c.getContext("2d");
    ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(p.canvas,0,0);free(p);p.canvas=c;delete p.text;delete p.raw;p.ok=false;draw();
  });
  for(const [id,offset] of [["earlier",-1],["later",1]])action(id,()=>{
    const target=index+offset;[pages[index],pages[target]]=[pages[target],pages[index]];
    index=target;pages.forEach(p=>p.ok=false);draw();message("Order changed. Check the pages again.");
  });
  action("remove",()=>{
    free(pages.splice(index,1)[0]);index=Math.max(0,Math.min(index,pages.length-1));
    message("");if(!pages.length)step("add");else draw();
  });
  action("back",()=>step("add"));
  action("review",()=>{index=Math.max(0,pages.findIndex(p=>!p.ok));step("check")});
  byId("kind").onchange=e=>{pages[index].kind=e.target.value;pages[index].ok=false;draw()};
  action("approve",()=>{
    const p=pages[index];p.ok=!p.ok;message("");
    if(p.ok){
      const next=pages.findIndex(item=>!item.ok);if(next>=0)index=next;
    }
    draw();
    if(matchMedia("(max-width:740px)").matches&&pages.some(x=>!x.ok))byId("viewer").scrollIntoView();
  });
  action("finish",()=>{if(pages.length&&pages.every(p=>p.ok))step("done")});
  action("edit",()=>{index=0;step("check")});
  addEventListener("pagehide",()=>{pages.forEach(free);pages=[];dict.clear();dictionary();mode="begin";index=0;draw()});
  draw();
}
