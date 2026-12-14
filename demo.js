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
