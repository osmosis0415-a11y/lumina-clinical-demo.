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
function shape(gray,w,h){
  const hist=new Uint32Array(256);
  let sum=0;for(const x of gray){hist[x]++;sum+=x}
  let threshold=0,best=0,count=0,total=0;
  for(let t=0;t<255;t++){
    count+=hist[t];total+=hist[t]*t;
    if(!count||count===gray.length)continue;
    const score=(sum*count-total*gray.length)**2/(count*(gray.length-count));
    if(score>best){threshold=t;best=score}
  }
  if(best<gray.length**2*12)throw Error("Use darker ink and a plain light background.");
  let l=w,r=0,top=h,bottom=0,ink=0;
  for(let i=0;i<gray.length;i++)if(gray[i]<=threshold){
    const x=i%w,y=Math.floor(i/w);
    ink++;l=Math.min(l,x);r=Math.max(r,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const W=r-l+1,H=bottom-top+1;
  if(W<12||H<6||ink<30||ink>W*H*.72)throw Error("Select one complete word with space around it.");
  const bins=new Float32Array(48*16);
  for(let y=top;y<=bottom;y++)for(let x=l;x<=r;x++)if(gray[y*w+x]<=threshold){
    const u=1+45*(x-l)/(W-1),v=1+13*(y-top)/(H-1);
    for(let a=Math.floor(u);a<=Math.ceil(u);a++)for(let b=Math.floor(v);b<=Math.ceil(v);b++)
      bins[b*48+a]+=(1-Math.abs(u-a))*(1-Math.abs(v-b));
  }
  const peak=Math.max(...bins);
  return {ratio:W/H,vec:Array.from(bins,x=>Math.round(255*Math.sqrt(x/peak)))};
}
function closest(s,bank){
  const ranks=new Map();
  for(const other of bank){
    let dot=0,a=0,b=0;
    for(let i=0;i<s.vec.length;i++){
      const x=s.vec[i],y=other.vec[i];dot+=x*y;a+=x*x;b+=y*y;
    }
    const score=dot/Math.sqrt(a*b)*Math.exp(-.18*Math.abs(Math.log(s.ratio/other.ratio)));
    ranks.set(other.label,Math.max(ranks.get(other.label)||0,score));
  }
  const sorted=[...ranks].sort((x,y)=>y[1]-x[1]);
  if(sorted.length<2)return {error:"Teach two different words before testing."};
  const [[label,score],[,runner]]=sorted;
  if(score<.78||score-runner<.055)return {error:"No clear match. Add another labeled example or try again."};
  return {label,score};
}

// Perspective and illumination processing. Coordinates are in source pixels.
function luminance(image){
  const a=image.data,out=new Uint8Array(image.width*image.height);
  for(let i=0,j=0;i<out.length;i++,j+=4)out[i]=255-(255-(a[j]*.299+a[j+1]*.587+a[j+2]*.114))*a[j+3]/255;
  return out;
}
function flatField(g,w,h){
  const integral=new Uint32Array((w+1)*(h+1)),out=new Uint8Array(w*h);
  const stride=w+1,r=Math.max(10,Math.round(Math.min(w,h)/32));
  for(let y=0;y<h;y++){
    let line=0;
    for(let x=0;x<w;x++){
      line+=g[y*w+x];integral[(y+1)*stride+x+1]=line+integral[y*stride+x+1];
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const l=Math.max(0,x-r),a=Math.max(0,y-r),b=Math.min(h,y+r+1),t=Math.min(w,x+r+1);
    const avg=(integral[b*stride+t]-integral[a*stride+t]-integral[b*stride+l]+integral[a*stride+l])/((t-l)*(b-a));
    out[y*w+x]=Math.max(0,Math.min(255,260-315*(avg-g[y*w+x])/Math.max(50,avg)));
  }
  return out;
}
function validQuad(q,w,h){
  return q.every(([x,y],i)=>{
    const [u,v]=q[(i+1)%4],[s,t]=q[(i+2)%4];
    return (u-x)*(t-v)-(v-y)*(s-u)>w*h*.015&&Math.hypot(u-x,v-y)>12;
  });
}
function boundaries(g,w,h){
  const hist=new Uint32Array(256);
  for(const v of g)hist[v]++;
  function quant(f){let n=g.length*f;for(let i=0;i<256;i++)if((n-=hist[i])<=0)return i}
  const lo=quant(.09),hi=quant(.85);
  if(hi-lo<36)return null;
  const cut=lo+.43*(hi-lo),visited=new Uint8Array(g.length),queue=new Int32Array(g.length);
  let max=0,result=null;
  for(let i=0;i<g.length;i++){
    if(visited[i]||g[i]<cut)continue;
    let end=1;queue[0]=i;visited[i]=1;
    const scores=[-Infinity,-Infinity,-Infinity,-Infinity],q=[];
    for(let j=0;j<end;j++){
      const k=queue[j],x=k%w,y=Math.floor(k/w);
      const v=[-x-y,x-y,x+y,y-x];
      for(let a=0;a<4;a++)if(v[a]>scores[a]){scores[a]=v[a];q[a]=[x,y]}
      for(const next of [k-w,k+w,x?k-1:-1,x<w-1?k+1:-1]){
        if(next>=0&&next<g.length&&!visited[next]&&g[next]>=cut){visited[next]=1;queue[end++]=next}
      }
    }
    if(end>max&&end>g.length*.22&&validQuad(q,w,h)){result=q;max=end}
  }
  if(!result||max>g.length*.94||result.filter(([x,y])=>(x<2||x>w-3)&&(y<2||y>h-3)).length>=3)return null;
  return result;
}
function rectify(image,q){
  const [[a,b],[c,d],[e,f],[g,h]]=q;
  const dx=a-c+e-g,dy=b-d+f-h,det=(c-e)*(h-f)-(g-e)*(d-f);
  const k=(dx*(h-f)-(g-e)*dy)/det,l=((c-e)*dy-dx*(d-f))/det;
  const w=Math.min(1600,Math.round(Math.max(Math.hypot(c-a,d-b),Math.hypot(e-g,f-h)))+1);
  const H=Math.min(1600,Math.round(Math.max(Math.hypot(g-a,h-b),Math.hypot(e-c,f-d)))+1);
  const out=new ImageData(w,H),src=image.data,s=image.width;
  for(let j=0;j<H;j++)for(let i=0;i<w;i++){
    const u=i/(w-1),v=j/(H-1),z=1+k*u+l*v;
    const x=Math.min(s-1,Math.max(0,(a+(c-a+c*k)*u+(g-a+g*l)*v)/z));
    const y=Math.min(image.height-1,Math.max(0,(b+(d-b+d*k)*u+(h-b+h*l)*v)/z));
    const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y;
    const base=4*(Y*s+X),right=X<s-1?4:0,down=Y<image.height-1?4*s:0;
    const o=4*(j*w+i);
    for(let m=0;m<4;m++){const p=base+m;
      out.data[o+m]=(1-fy)*((1-fx)*src[p]+fx*src[p+right])+fy*((1-fx)*src[p+down]+fx*src[p+right+down]);
    }
  }
  return out;
}
function tilt(g,w,h){
  const pts=[],step=Math.max(1,Math.floor(Math.max(w,h)/650));
  for(let y=4;y<h-4;y+=step)for(let x=4;x<w-4;x+=step)if(g[y*w+x]<145){pts.push(x,y)}
  if(pts.length<140||pts.length>600000)return 0;
  let best=0,angle=0,zero=0;
  for(let t=-24;t<=24;t++){
    const slope=Math.tan(t*Math.PI/720),bins=new Uint32Array(h+2*w+2);
    let energy=0;
    for(let i=0;i<pts.length;i+=2){const pos=Math.round((pts[i+1]-slope*pts[i]+w)/step);energy+=2*bins[pos]++ +1}
    if(!t)zero=energy;
    if(energy>best){best=energy;angle=t/4}
  }
  return best>zero*1.12?angle:0;
}
function segment(g,w,h){
  function runs(data,min,gap){
    const a=[];for(let i=0;i<data.length;i++)if(data[i]>=min){
      const last=a.at(-1);if(last&&i-last[1]<=gap)last[1]=i+1;else a.push([i,i+1]);
    }return a;
  }
  const rows=new Uint32Array(h);
  for(let i=0;i<g.length;i++)if(g[i]<170)rows[Math.floor(i/w)]++;
  const out=[];
  for(const [top,bottom] of runs(rows,Math.max(2,w*.002),Math.max(2,h*.003))){
    const height=bottom-top;if(height<5||height>h*.35)continue;
    const cols=new Uint32Array(w);
    for(let y=top;y<bottom;y++)for(let x=0;x<w;x++)if(g[y*w+x]<170)cols[x]++;
    const words=runs(cols,1,Math.max(3,height*.26)).filter(([a,b])=>b-a>=8).map(([a,b])=>{
      const x=Math.max(0,a-2),y=Math.max(0,top-2);
      return [x,y,Math.min(w,b+2)-x,Math.min(h,bottom+2)-y];
    });
    if(words.length)out.push(words);
  }
  return out;
}

function readMetadata(text){
  const kinds=[
    ["Admission note",/\b(?:admission (?:note|record|form|history)|initial assessment|history and physical)\b/i],
    ["Progress note",/\b(?:progress (?:notes?|report)|daily review|ward rounds?|follow[- ]up note)\b/i],
    ["Operation report",/\b(?:operati(?:ve|on) (?:note|record|report)|procedure report|surgical report)\b/i],
    ["Lab report",/\b(?:lab(?:oratory)? (?:report|results)|blood count|haematology report|hematology report|pathology report)\b/i],
    ["Discharge note",/\bdischarge (?:note|summary|report|letter)\b/i]
  ];
  const found=kinds.filter(([,re])=>re.test(text.split("\n").slice(0,6).join("\n")));
  const dates=new Set(),months="jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  let unclear=false;
  function add(y,m,d){
    y=+y;m=+m;d=+d;
    const dt=new Date(Date.UTC(y,m-1,d));
    if(y<1900||y>2199||dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d){unclear=true;return}
    dates.add(dt.toISOString().slice(0,10));
  }
  for(const line of text.split("\n")){
    if(/\b(?:dob|birth|born|expiry|expires|appointment|next visit)\b/i.test(line))continue;
    for(const [,y,m,d] of line.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g))add(y,m,d);
    for(const [,a,b,y] of line.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/g)){
      if(+a<=12&&+b<=12&&+a!==+b)unclear=true;
      else if(+b>12)add(y,a,b);else add(y,b,a);
    }
    for(const [,d,m,y] of line.matchAll(/\b(\d{1,2})[ -]([a-z]{3,9})[ ,.-]+(\d{4})\b/gi)){
      const month=months.indexOf(m.slice(0,3).toLowerCase());if(month>=0)add(y,month+1,d);
    }
    for(const [,m,d,y] of line.matchAll(/\b([a-z]{3,9})[ -](\d{1,2})[ ,.-]+(\d{4})\b/gi)){
      const month=months.indexOf(m.slice(0,3).toLowerCase());if(month>=0)add(y,month+1,d);
    }
  }
  return {kind:found.length===1?found[0][0]:"Other note",date:dates.size===1&&!unclear?[...dates][0]:"",
    note:(found.length>1?"Several document types found. ":"")+(unclear||dates.size>1?"Check the date manually.":dates.size?"Verify the suggested date.":"No clear date found.")};
}
function sortDated(list){
  return [...list].sort((a,b)=>(a.date||"~")<(b.date||"~")?-1:(a.date||"~")>(b.date||"~")?1:0);
}
async function profileKey(pass,salt){
  const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const encode64=bytes=>{
  let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);
};
const decode64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function sealProfile(pass,data){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await profileKey(pass,salt);
  const body=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(data)));
  return JSON.stringify({v:1,salt:encode64(salt),iv:encode64(iv),body:encode64(new Uint8Array(body))});
}
async function openProfile(pass,raw){
  const pack=JSON.parse(raw);
  if(pack.v!==1||raw.length>900000)throw Error();
  const key=await profileKey(pass,decode64(pack.salt));
  const bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv:decode64(pack.iv)},key,decode64(pack.body));
  const {examples,pairs}=JSON.parse(new TextDecoder().decode(bytes));
  if(!Array.isArray(examples)||examples.length>150||!examples.every(s=>typeof s.label==="string"&&/^[a-z]{3,32}$/.test(s.label)&&s.ratio>0&&s.ratio<300&&Number.isFinite(s.ratio)&&Array.isArray(s.vec)&&s.vec.length===768&&s.vec.includes(255)&&s.vec.every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error();
  if(!Array.isArray(pairs)||pairs.length>200||!pairs.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(w=>typeof w==="string"&&/^[a-zA-Z]{3,32}$/.test(w))))throw Error();
  return {examples,pairs};
}

function setupCapture(){
  let pages=[],index=0,mode="begin",serial=0,busy=false,nextCase=false;
  const show=(id,visible)=>byId(id).hidden=!visible;
  const action=(id,fn)=>byId(id).onclick=fn;
  const message=text=>byId("notice").textContent=text;
  const tools=["profiles","regions","scan","restore","snap","browse","sample","review","discard","remove","earlier","later","rotate"];
  const dict=new Map(),edit=byId("revision"),status=byId("ocrStatus");
  const word=/^[a-zA-Z]{3,32}$/;
  const tokens=s=>s.match(/[\p{L}\p{M}\p{N}_]+/gu)||[];
  function button(parent,label,fn){
    const b=document.createElement("button");b.type="button";b.className="soft";b.textContent=label;b.onclick=fn;byId(parent).append(b);
  }
  function dictionary(){
    profileChanged();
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
  edit.oninput=()=>{const p=pages[index];p.text=edit.value;metadata(p);resetApproval(p);hints()};
  function syncText(p){
    const ready=mode==="check"&&p?.raw!==undefined;
    byId("surface").classList.remove("zoom");
    show("editor",ready);show("recognize",!ready||!!p?.manual);
    edit.value=ready?p.text:"";byId("original").textContent=ready?p.raw:"";
    status.textContent=ready?(p.manual?"Handwritten text added manually. Verify it against the page.":p.raw?"Check the reading below. Tap the image to zoom.":"No print detected. Type a transcription or retake the page."):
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
    const controls=["profiles","readInk","docDate","timeline","penOpen","recognize","back","kind","finish","approve"];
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
        const r=await worker.recognize(p.canvas,{},{text:true,blocks:true});
        if(!cancelled&&pages.includes(p)){p.flags=flagged(r.data);p.raw=r.data.text.trim();p.text=[p.raw,p.manual?p.text:""].filter(Boolean).join("\n");delete p.manual;p.ok=false}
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
    if(mode==="done"&&pages.every(p=>p.ok))download("lumina-review.txt",pages.map((p,i)=>"Page "+(i+1)+" · "+(p.date||"Undated")+" · "+p.kind+"\n"+(p.text?.trim()||"[No transcription]")).join("\n\n"),"text/plain");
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
  const lab=byId("penLab"),pad=byId("pad"),pick=byId("pick"),target=byId("targetWord");
  let bank=[],crop=false,source=null,box=null,drag=null,guess="";
  const say=s=>byId("answer").textContent=s;
  let activeProfile="",vaultBusy=false,version=0,savedVersion=0;
  const vault=byId("vault"),slot=byId("slot"),secret=byId("secret"),repeat=byId("repeat"),note=byId("vaultNote");
  const storeName=()=>"lumina.demo.learning.v1."+slot.value;
  const wipeSecret=()=>{secret.value=repeat.value=""};
  const refreshProfile=()=>{
    byId("profileLabel").textContent=(activeProfile?"Profile "+activeProfile+(savedVersion===version?" · Saved":" · Unsaved changes"):"Temporary learning")+" · "+bank.length+" samples · "+dict.size+" corrections";
  };
  function profileChanged(){
    version++;refreshProfile();
  }
  function vaultState(){
    let stored=false,allowed=true;
    try{stored=!!localStorage.getItem(storeName());allowed=!!window.crypto?.subtle}catch{allowed=false}
    byId("vaultSummary").textContent=allowed?(stored?"Encrypted profile saved here.":"Empty slot.")+" Active learning contains "+bank.length+" samples and "+dict.size+" word pairs.":"Secure local storage unavailable in this browser.";
    show("repeatBox",!stored);
    byId("unlock").disabled=byId("deleteProfile").disabled=!stored||!allowed||vaultBusy;
    byId("saveProfile").disabled=!allowed||vaultBusy||(!bank.length&&!dict.size)||(stored&&activeProfile!==slot.value);
    byId("lock").disabled=vaultBusy||!(bank.length||dict.size||activeProfile);
    slot.disabled=secret.disabled=repeat.disabled=byId("closeVault").disabled=vaultBusy;
    if(stored&&slot.value!==activeProfile&&!vaultBusy&&!note.textContent)note.textContent="Unlock this profile before updating it.";
    refreshProfile();
  }
  action("profiles",()=>{wipeSecret();note.textContent="";if(activeProfile)slot.value=activeProfile;vaultState();vault.showModal()});
  slot.onchange=()=>{wipeSecret();note.textContent="";vaultState()};
  vault.oncancel=e=>{if(vaultBusy)e.preventDefault()};
  vault.onclose=wipeSecret;action("closeVault",()=>vault.close());
  function loadLearning(examples,pairs,which){
    bank=examples;dict.clear();for(const [a,b] of pairs)dict.set(a,b);
    activeProfile=which;inventory();dictionary();savedVersion=version;
    for(const p of pages)delete p.ink;
    byId("dictNote").textContent="";draw();refreshProfile();
  }
  action("lock",()=>{
    if((!activeProfile||version!==savedVersion)&&(bank.length||dict.size)&&!confirm("Discard unsaved word examples and corrections from this tab?"))return;
    loadLearning([],[],"");wipeSecret();note.textContent="Active learning cleared. Saved profiles remain.";vaultState();
  });
  let epoch=0;
  async function manageProfile(task){
    if(vaultBusy)return;
    const pass=secret.value,id=slot.value,k=storeName(),stamp=epoch;
    if(pass.trim().length<12){note.textContent="Use at least 12 non-blank characters.";return}
    let stored;try{stored=localStorage.getItem(k)}catch{note.textContent="Local storage is unavailable.";return}
    if(task==="save"&&!stored&&pass!==repeat.value){note.textContent="Passphrases do not match.";return}
    if(task==="save"&&stored&&activeProfile!==id){note.textContent="Unlock the saved profile before changing it.";return}
    if(task==="open"&&(bank.length||dict.size)&&!confirm("Replace the active examples and word pairs with the saved profile? Unsaved changes will be lost."))return;
    if(task==="delete"&&!confirm("Delete saved Profile "+id+" from this browser? This cannot be undone."))return;
    vaultBusy=true;wipeSecret();note.textContent="Processing locally…";vaultState();
    try{
      const old=stored?await openProfile(pass,stored):null;
      if(stamp!==epoch)return;
      if(task==="save"){
        const sealed=await sealProfile(pass,{examples:bank,pairs:[...dict]});
        if(stamp!==epoch)return;
        if(localStorage.getItem(k)!==stored)throw Error("changed");
        localStorage.setItem(k,sealed);activeProfile=id;savedVersion=version;note.textContent="Profile "+id+" saved encrypted on this device.";
      }else if(task==="open"&&old){
        loadLearning(old.examples,old.pairs,id);note.textContent="Profile "+id+" unlocked.";
      }else if(task==="delete"&&old){
        if(localStorage.getItem(k)!==stored)throw Error("changed");
        localStorage.removeItem(k);if(activeProfile===id)activeProfile="";
        note.textContent="Saved copy removed. Active examples stay in this tab until cleared.";
      }else note.textContent="No saved profile found.";
    }catch(e){note.textContent=e.name==="QuotaExceededError"?"Storage full. No profile saved.":e.message==="changed"?"Profile changed in another tab. Reopen it first.":"Could not open or save. Check your passphrase and browser storage."}
    finally{vaultBusy=false;vaultState()}
  }
  action("unlock",()=>manageProfile("open"));action("saveProfile",()=>manageProfile("save"));action("deleteProfile",()=>manageProfile("delete"));
  addEventListener("pagehide",()=>{epoch++;activeProfile="";wipeSecret();if(vault.open)vault.close();byId("sortedList").replaceChildren();if(byId("timeDialog").open)byId("timeDialog").close()});
  refreshProfile();

  dictionary();
  function invalidate(){
    guess="";show("append",false);say("Test this sample or label it to teach Lumina.");
  }
  function redrawPick(){
    if(!source)return;
    const ctx=pick.getContext("2d");ctx.drawImage(source.canvas,0,0);
    if(box){ctx.strokeStyle="#0e9879";ctx.lineWidth=Math.max(2,pick.width/180);ctx.strokeRect(...box)}
  }
  function blank(){
    const ctx=pad.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,pad.width,pad.height);
    box=null;drag=null;target.value="";invalidate();redrawPick();
  }
  function setTool(useCrop){
    crop=useCrop&&!!source;show("pick",crop);show("pad",!crop);
    byId("drawMode").className=crop?"plain":"";byId("cropMode").className=crop?"":"plain";
    byId("penHelp").textContent=crop?"Drag a tight box around one word on a light background.":"Write one word with a finger, stylus or mouse.";
    blank();
  }
  function openLab(p){
    source=p;show("cropMode",!!p);
    if(p){pick.width=p.canvas.width;pick.height=p.canvas.height}
    setTool(!!p);lab.showModal();lab.scrollTop=0;
  }
  action("practice",()=>openLab(null));action("penOpen",()=>openLab(pages[index]));
  action("penClose",()=>lab.close());
  lab.onclose=()=>{source=null;pick.width=pick.height=1;blank()};
  action("drawMode",()=>setTool(false));action("cropMode",()=>setTool(true));action("erase",blank);
  for(const canvas of [pad,pick]){
    function point(e){
      const b=canvas.getBoundingClientRect();
      return [Math.min(canvas.width,Math.max(0,Math.round((e.clientX-b.left)*canvas.width/b.width))),Math.min(canvas.height,Math.max(0,Math.round((e.clientY-b.top)*canvas.height/b.height)))];
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary)return;
      invalidate();canvas.setPointerCapture(e.pointerId);drag=point(e);
      if(crop){box=null;redrawPick()}
    };
    canvas.onpointermove=e=>{
      if(!drag||!e.isPrimary)return;
      const [x,y]=point(e),[a,b]=drag;
      if(crop){box=[Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];redrawPick()}
      else{
        const ctx=pad.getContext("2d");ctx.lineCap="round";ctx.lineWidth=6;ctx.strokeStyle="#142d38";
        ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y);ctx.stroke();drag=[x,y];
      }
    };
    canvas.onpointerup=e=>{canvas.onpointermove(e);drag=null};
    canvas.onpointercancel=()=>{drag=null};
  }
  function feature(){
    if(crop&&(!box||box[2]<12||box[3]<6))throw Error("Drag around a word first.");
    const canvas=crop?source.canvas:pad;
    const [x,y,w,h]=crop?box:[0,0,pad.width,pad.height];
    const pixels=canvas.getContext("2d").getImageData(x,y,w,h).data,gray=new Uint8Array(w*h);
    for(let i=0;i<gray.length;i++){
      const j=i*4;gray[i]=255-(255-(pixels[j]*.299+pixels[j+1]*.587+pixels[j+2]*.114))*pixels[j+3]/255;
    }
    return shape(gray,w,h);
  }
  function inventory(){
    profileChanged();
    invalidate();byId("templates").replaceChildren();
    const labels=new Set(bank.map(s=>s.label));
    byId("modelCount").textContent="My examples · "+labels.size+(labels.size===1?" word · ":" words · ")+bank.length+(bank.length===1?" sample":" samples");
    byId("exportPen").disabled=byId("forgetPen").disabled=!bank.length;
    for(const name of labels)button("templates",name+" ("+bank.filter(s=>s.label===name).length+") ×",()=>{
      bank=bank.filter(s=>s.label!==name);inventory();say("Removed examples for "+name+".");
    });
  }
  function insert(s){
    if(bank.length>=150||bank.some(t=>t.vec.every((v,i)=>v===s.vec[i])))return false;
    bank.push(s);return true;
  }
  action("teach",()=>{
    const label=target.value.trim().toLowerCase();
    invalidate();if(!/^[a-z]{3,32}$/.test(label)){say("Enter 3–32 English letters, without numbers or punctuation.");return}
    try{
      const sample=feature();
      if(!insert({...sample,label})){say("Duplicate sample or 150-example limit reached. Try a fresh example.");return}
      blank();inventory();say("Learned “"+label+"”. Try a different example.");
    }catch(e){say(e.message)}
  });
  action("predict",()=>{
    invalidate();
    try{
      const result=closest(feature(),bank);
      if(result.error){say(result.error);return}
      guess=result.label;say("Possible match: "+guess+". Check the original before using this word.");
      show("append",!!source);
    }catch(e){say(e.message)}
  });
  action("append",()=>{
    if(!source||!guess||source!==pages[index]||busy)return;
    if(source.raw===undefined){source.raw="";source.text="";source.manual=true}
    source.text+=(source.text&&!/\s$/.test(source.text)?" ":"")+guess;
    source.ok=false;lab.close();draw();edit.focus();
  });
  action("exportPen",()=>download("lumina-handwriting.json",JSON.stringify({format:"lumina-pen-1",samples:bank}),"application/json"));
  action("importPen",()=>byId("penFile").click());
  byId("penFile").onchange=async e=>{
    const f=e.target.files[0];e.target.value="";if(!f)return;
    try{
      if(f.size>550000)throw Error();
      const data=JSON.parse(await f.text());
      if(data.format!=="lumina-pen-1"||!Array.isArray(data.samples)||data.samples.length>150||
        !data.samples.every(s=>typeof s.label==="string"&&/^[a-z]{3,32}$/.test(s.label)&&Number.isFinite(s.ratio)&&s.ratio>0&&s.ratio<300&&Array.isArray(s.vec)&&s.vec.length===768&&s.vec.includes(255)&&s.vec.every(n=>Number.isInteger(n)&&n>=0&&n<=255)))throw Error();
      let n=0;for(const {label,ratio,vec} of data.samples)if(insert({label,ratio,vec}))n++;
      inventory();say("Added "+n+" examples. Duplicates and examples over the limit were skipped.");
    }catch{say("Use a valid Lumina handwriting file with up to 150 examples.")}
  };
  action("forgetPen",()=>{bank=[];inventory();say("All handwriting examples cleared.")});
  inventory();
  addEventListener("pagehide",()=>{bank=[];if(lab.open)lab.close();inventory()});

  const scanner=byId("scanner"),edges=byId("edges"),result=byId("result");
  let corners=[],active=-1,scanSource=null,regions=[],line=0;
  const pixels=c=>c.getContext("2d").getImageData(0,0,c.width,c.height);
  function outline(){
    const ctx=edges.getContext("2d");ctx.drawImage(scanSource,0,0);
    const radius=Math.max(edges.width,edges.height)/36;
    ctx.lineWidth=radius/4;ctx.strokeStyle="#006d57";ctx.fillStyle="#31d9af26";
    ctx.beginPath();for(const [x,y] of corners)ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle="#81ffcd";for(const [x,y] of corners){ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.fill();ctx.stroke()}
  }
  function preview(){
    if(!scanSource)return;
    const valid=validQuad(corners,edges.width,edges.height);
    byId("useScan").disabled=!valid;
    if(!valid){byId("measure").textContent="Open the outline into a larger rectangle with no crossed edges.";return}
    const image=rectify(pixels(scanSource),corners),w=image.width,h=image.height;
    const corrected=flatField(luminance(image),w,h);
    if(byId("light").checked)for(let i=0;i<corrected.length;i++){
      image.data[4*i]=image.data[4*i+1]=image.data[4*i+2]=corrected[i];image.data[4*i+3]=255;
    }
    const degrees=byId("deskew").checked?tilt(corrected,w,h):0;
    const sourcePage=sheet(w,h);sourcePage.getContext("2d").putImageData(image,0,0);
    const angle=-degrees*Math.PI/180,s=Math.abs(Math.sin(angle)),c=Math.cos(angle);
    result.width=Math.ceil(w*c+h*s);result.height=Math.ceil(h*c+w*s);
    const ctx=result.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,result.width,result.height);
    ctx.translate(result.width/2,result.height/2);ctx.rotate(angle);ctx.drawImage(sourcePage,-w/2,-h/2);
    sourcePage.width=0;
    byId("measure").textContent=result.width+" × "+result.height+" px · "+(degrees?"Straightened by "+Math.abs(degrees)+"°":"No additional rotation");
  }
  function setCorners(auto){
    const w=edges.width,h=edges.height;
    let found=null;
    if(auto){
      const scale=Math.min(1,400/Math.max(w,h)),small=sheet(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
      small.getContext("2d").drawImage(scanSource,0,0,small.width,small.height);
      const q=boundaries(luminance(pixels(small)),small.width,small.height);
      if(q)found=q.map(([x,y])=>[x*(w-1)/(small.width-1),y*(h-1)/(small.height-1)]);
    }
    corners=found||[[0,0],[w-1,0],[w-1,h-1],[0,h-1]];
    byId("edgeInfo").textContent=found?"Page edges estimated. Check that no writing is cut off.":auto?"No clear border detected. The full image is selected.":"Full image selected. Drag a corner to adjust.";
    outline();preview();
  }
  const coord=e=>{
    const b=edges.getBoundingClientRect();
    return [Math.max(0,Math.min(edges.width-1,(e.clientX-b.left)*edges.width/b.width)),Math.max(0,Math.min(edges.height-1,(e.clientY-b.top)*edges.height/b.height))];
  };
  edges.onpointerdown=e=>{
    if(!e.isPrimary)return;
    const [x,y]=coord(e),ds=corners.map(([u,v])=>Math.hypot(x-u,y-v));
    active=ds.indexOf(Math.min(...ds));edges.setPointerCapture(e.pointerId);
  };
  edges.onpointermove=e=>{if(active>=0&&e.isPrimary){corners[active]=coord(e);outline()}};
  edges.onpointercancel=edges.onpointerup=e=>{if(e.isPrimary){active=-1;preview()}};
  action("fullPage",()=>setCorners(false));action("autoPage",()=>setCorners(true));
  byId("light").onchange=byId("deskew").onchange=preview;
  action("scan",()=>{
    scanSource=pages[index].canvas;edges.width=scanSource.width;edges.height=scanSource.height;
    show("warnScan",true);scanner.showModal();scanner.scrollTop=0;setCorners(true);
  });
  scanner.onclose=()=>{active=-1;scanSource=null;edges.width=result.width=1};
  action("closeScan",()=>scanner.close());
  function resetPage(p){delete p.ink;delete p.fixedDate;delete p.fixedKind;delete p.date;p.kind="Other note";delete p.text;delete p.raw;delete p.manual;delete p.flags;p.ok=false;draw();message("Image changed. Review this page again.")}
  action("useScan",()=>{
    const p=pages[index];if(scanSource!==p.canvas||!validQuad(corners,edges.width,edges.height))return;
    const copy=sheet(result.width,result.height);copy.getContext("2d").drawImage(result,0,0);
    if(!p.original)p.original=p.canvas;else p.canvas.width=0;
    p.canvas=copy;scanner.close();resetPage(p);
  });
  action("restore",()=>{
    const p=pages[index];if(!p.original)return;
    if(p.text&&!confirm("Restoring clears this page’s transcript. Continue?"))return;
    p.canvas.width=0;p.canvas=p.original;delete p.original;resetPage(p);
  });
  function snippet(canvas,rect,dest){
    const [x,y,w,h]=rect;
    const scale=Math.min(3,440/w,100/h);
    dest.width=Math.max(1,Math.round(w*scale));dest.height=Math.max(1,Math.round(h*scale));
    dest.getContext("2d").drawImage(canvas,x,y,w,h,0,0,dest.width,dest.height);
  }
  function paintLine(){
    const p=pages[index],words=regions[line];byId("chips").replaceChildren();
    byId("prevLine").disabled=line===0;byId("nextLine").disabled=line>=regions.length-1;
    byId("segInfo").textContent=words?"Line "+(line+1)+" of "+regions.length+" · Select a word to test or teach. Boxes are estimates.":"No separate words found. Use Practice handwriting to select one manually.";
    surface.replaceChildren(p.canvas);if(!words)return;
    const view=sheet(p.canvas.width,p.canvas.height),ctx=view.getContext("2d");
    ctx.drawImage(p.canvas,0,0);ctx.lineWidth=Math.max(1,view.width/420);ctx.strokeStyle="#008060";
    surface.replaceChildren(view);
    words.forEach((rect,i)=>{
      ctx.strokeRect(...rect);
      const b=document.createElement("button"),c=sheet(1,1);
      b.className="soft";b.setAttribute("aria-label","Select word "+(i+1));snippet(p.canvas,rect,c);b.append(c);
      b.onclick=()=>{openLab(p);box=rect.slice();redrawPick();say("Check the selection. Redraw it if needed, then test or teach the word.")};
      byId("chips").append(b);
    });
  }
  action("regions",()=>{
    if(!byId("regionTray").hidden){draw();return}
    const c=pages[index].canvas;
    regions=segment(flatField(luminance(pixels(c)),c.width,c.height),c.width,c.height);
    line=0;byId("regions").textContent="Hide words";show("regionTray",true);paintLine();
  });
  action("prevLine",()=>{if(line>0){line--;paintLine()}});
  action("nextLine",()=>{if(line<regions.length-1){line++;paintLine()}});
  function flagged(data){
    const list=[];let pos=0;
    for(const block of data.blocks||[])for(const par of block.paragraphs||[])for(const row of par.lines||[])for(const item of row.words||[]){
      const text=item.text.trim();if(!text)continue;
      const at=data.text.trim().indexOf(text,pos);if(at>=0)pos=at+text.length;
      if(!item.bbox||(!/\d/.test(text)&&item.confidence>=80))continue;
      const {x0,y0,x1,y1}=item.bbox;
      list.push({text,at,rect:[x0,y0,x1-x0,y1-y0],score:Math.round(item.confidence)});
    }
    return list;
  }
  function showFlags(p){
    const flags=p?.flags||[];show("flags",!!flags.length);
    byId("flagButtons").replaceChildren();byId("flagNote").textContent="";
    show("detailCrop",false);byId("detailCrop").width=1;
    byId("flagTitle").textContent="Check original readings ("+flags.length+")";
    flags.forEach(({text,at,rect,score})=>button("flagButtons",text+" · "+score,()=>{
      const crop=byId("detailCrop");snippet(p.canvas,rect,crop);show("detailCrop",true);
      const exact=at>=0&&edit.value.slice(0,at+text.length)===p.raw.slice(0,at+text.length);
      byId("flagNote").textContent=exact?"Compare the selected text with this image.":"The text has changed or moved. Locate this reading manually.";
      if(exact){edit.focus({preventScroll:true});edit.setSelectionRange(at,at+text.length)}
    }));
  }
  function syncScan(p){
    regions=[];byId("chips").replaceChildren();show("regionTray",false);
    byId("regions").textContent="Find words";show("regions",mode==="check");
    show("restore",!!p?.original);showFlags(mode==="check"?p:null);
  }

  const previewInk=byId("inkPreview"),inkWords=byId("inkWords"),inkInfo=byId("matchInfo");
  function inkText(p){
    return p.ink.lines.map(row=>row.map(cell=>cell.accepted||"[?]").join(" ")).join("\n");
  }
  function renderInk(p){
    inkWords.replaceChildren();previewInk.textContent="";inkInfo.textContent="";
    show("matches",!!p?.ink);show("inkActions",false);
    if(!p?.ink)return;
    const lines=p.ink.lines;
    if(!lines.length){inkInfo.textContent=p.ink.error;return}
    show("inkActions",true);
    const cells=lines.flat();
    const update=()=>{
      const accepted=cells.filter(c=>c.accepted).length;
      inkInfo.textContent=lines.length+" lines · "+cells.length+" regions · "+cells.filter(c=>c.label).length+(cells.filter(c=>c.label).length===1?" possible match · ":" possible matches · ")+accepted+" checked. Tap a suggestion to accept it. Tap an unknown word to teach it, then run matching again.";
      previewInk.textContent=inkText(p);
      byId("acceptInk").disabled=!accepted;
    };
    lines.forEach((row,i)=>{
      const wrap=document.createElement("div");wrap.setAttribute("aria-label","Line "+(i+1));
      row.forEach((cell,j)=>{
        const b=document.createElement("button"),c=sheet(1,1),name=document.createElement("span");
        snippet(p.canvas,cell.rect,c);b.append(c,name);
        const paint=()=>{
          name.textContent=cell.accepted?"✓ "+cell.accepted:cell.label||"Teach";
          b.className=cell.accepted?"":cell.label?"soft":"plain";
          b.setAttribute("aria-label","Line "+(i+1)+" word "+(j+1)+" "+name.textContent);
        };
        const train=()=>{openLab(p);box=cell.rect.slice();redrawPick();say("Check this region and label the word. Run matching again after teaching.")};
        b.onclick=()=>{
          if(!cell.label){train();return}
          cell.accepted=cell.accepted?"":cell.label;paint();update();
        };
        paint();wrap.append(b);
        if(cell.label){
          const fix=document.createElement("button");fix.className="plain";fix.textContent="Edit";
          fix.setAttribute("aria-label","Teach alternative for "+cell.label);fix.onclick=train;wrap.append(fix);
        }
      });
      inkWords.append(wrap);
    });
    update();
  }
  action("readInk",()=>{
    const p=pages[index];if(!p||busy)return;
    if(p.ink?.lines.flat().some(c=>c.accepted)&&!confirm("Run again and clear unappended checks?"))return;
    const c=p.canvas,ctx=c.getContext("2d"),regions=segment(flatField(luminance(pixels(c)),c.width,c.height),c.width,c.height);
    const total=regions.reduce((n,row)=>n+row.length,0);
    p.ink={lines:[],error:"No separate words detected. Adjust the scan or select a word manually."};
    if(total>800)p.ink.error="Too many regions. Crop the page or reduce shadows and try again.";
    else{
      const trained=new Set(bank.map(s=>s.label)).size>=2;
      p.ink.lines=regions.map(row=>row.map(rect=>{
        let label="";
        if(trained){
          try{const g=luminance(ctx.getImageData(...rect));label=closest(shape(g,rect[2],rect[3]),bank).label||""}catch{}
        }
        return {rect,label,accepted:""};
      }));
    }
    renderInk(p);
    if(total&&total<=800&&new Set(bank.map(s=>s.label)).size<2)inkInfo.textContent="Teach at least two different words or unlock a profile. "+total+" regions found. Select a crop to start.";
  });
  action("acceptInk",()=>{
    const p=pages[index];if(!p?.ink?.lines.flat().some(c=>c.accepted))return;
    if(p.raw===undefined){p.manual=true;p.raw="";p.text=""}
    p.text+=(p.text?"\n":"")+inkText(p);p.ok=false;delete p.ink;draw();edit.focus();
  });
  function metadata(p){
    const guess=readMetadata(p.text||"");
    if(!p.fixedKind)p.kind=guess.kind;
    if(!p.fixedDate)p.date=guess.date;
    byId("metaNote").textContent=(p.fixedKind?"Type set manually. ":p.kind!=="Other note"?"Type suggested from heading. ":"")+(p.fixedDate?"Date set manually.":guess.note);
    byId("kind").value=p.kind;byId("docDate").value=p.date||"";
  }
  function showCaseTools(p){
    renderInk(mode==="check"?p:null);byId("docDate").value="";
    if(mode==="check"&&p)metadata(p);
    byId("timeline").disabled=busy||pages.length<2;
  }
  byId("docDate").onchange=e=>{
    const p=pages[index];if(e.target.value&&!e.target.validity.valid){e.target.value=p.date||"";message("Choose a year from 1900 to 2199.");return}
    p.date=e.target.value;p.fixedDate=true;p.ok=false;draw();
  };
  const timeDialog=byId("timeDialog");
  action("timeline",()=>{
    const ordered=sortDated(pages);
    byId("sortedList").replaceChildren(...ordered.map(p=>{
      const li=document.createElement("li");li.textContent=(p.date||"Undated")+" · "+p.kind+" · Page "+(pages.indexOf(p)+1);return li;
    }));
    byId("applyTime").disabled=ordered.every((p,i)=>p===pages[i]);timeDialog.showModal();
  });
  action("cancelTime",()=>timeDialog.close());
  action("applyTime",()=>{
    pages=sortDated(pages);index=0;pages.forEach(p=>p.ok=false);timeDialog.close();draw();message("Order updated. Review each page in the new order.");
  });
  timeDialog.onclose=()=>byId("sortedList").replaceChildren();

  function draw(){
    const n=pages.length,p=pages[index],done=pages.filter(x=>x.ok).length;
    syncText(p);syncScan(p);showCaseTools(p);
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
        const li=document.createElement("li");li.textContent=(item.date||"Undated")+" · "+item.kind+" · "+item.canvas.width+" × "+item.canvas.height;return li;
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
  function free(p){if(p.original)p.original.width=0;p.canvas.width=p.canvas.height=0}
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
      const lines=kind==="Admission note"?["14 December 2026","Admitted for observation.","Monitoring started."]:["15 December 2026","Observation complete.","Review planned before discharge."];
      lines.forEach((line,i)=>ctx.fillText(line,60,350+i*86));
      ctx.font="26px sans-serif";ctx.fillText("Training document only",60,930);
      add(c);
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
    if(pages[index].text&&!confirm("Rotating clears this page’s transcript. Continue?"))return;
    const p=pages[index],c=sheet(p.canvas.height,p.canvas.width),ctx=c.getContext("2d");
    ctx.translate(c.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(p.canvas,0,0);p.canvas.width=0;p.canvas=c;resetPage(p);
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
  byId("kind").onchange=e=>{pages[index].fixedKind=true;pages[index].kind=e.target.value;pages[index].ok=false;draw()};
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
  addEventListener("pagehide",()=>{if(scanner.open)scanner.close();pages.forEach(free);pages=[];dict.clear();dictionary();mode="begin";index=0;draw()});
  draw();
}
