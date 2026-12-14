"use strict";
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
if("serviceWorker" in navigator && location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});

const byId=id=>document.getElementById(id);
if(byId("workspace")){
  const switchView=()=>{
    const dev=location.hash==="#development";
    byId("workspace").hidden=dev;
    byId("development").hidden=!dev;
    for(const a of document.querySelectorAll("nav a"))a.setAttribute("aria-current",a.hash===(dev?"#development":"#workspace")?"page":"false");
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
    if(document.hidden||!update.hidden||!navigator.onLine)return;
    try{
      const response=await fetch("./index.html",{cache:"no-store"});
      if(!response.ok)return;
      const version=(await response.text()).match(/data-build="([\w.-]+)"/)?.[1];
      if(version&&version!==document.body.dataset.build)update.hidden=false;
    }catch{}
  }
  setInterval(check,60000);document.addEventListener("visibilitychange",check);
}
