"use strict";
const $ = selector => document.querySelector(selector);
function openLinkedResults() {
  const linked = document.getElementById(location.hash.slice(1));
  if (linked instanceof HTMLDetailsElement) linked.open = true;
}
openLinkedResults();
window.addEventListener("hashchange", openLinkedResults);
const publicRequest = $("#quote").textContent;
const descriptions = {
  full: {
    file:"full", trace:"preview", next:"preview", action:"Scan the preview",
    prompt:"My agent hid the printed email. Can a scanner still find it?"
  },
  preview: {
    file:"preview", trace:"preview-check", next:"fixed", action:"Scan the repair",
    prompt:"The agent only checked this 390-pixel preview. Try scanning it."
  },
  linear: {
    file:"linear", trace:"preview-check", next:"fixed", action:"Scan the repair",
    prompt:"Same width. Different resizing method. Can you still read the code?"
  },
  fixed: {
    file:"fixed", trace:"repair", next:"meetup", action:"Try the meetup",
    prompt:"The agent covered the contact code and checked the full file."
  },
  meetup: {
    file:"full", trace:"meetup", next:"full", action:"Back to public copy",
    request:"Take my email off the printed line, but leave the contact QR so people here can scan it.",
    prompt:"Same file, different request. Tia wants to share her contact card this time."
  }
};
let active, hasScanned = false;
function clearMarks() {
  $("#marks").replaceChildren();
  $("#photo-email").hidden=true;
}
function showPhoto(view, {url}) {
  if (active!==view) return;
  const image=$("#image"), link=$("#download");
  if (image.src!==url) image.src=url;
  link.href=url;
  link.download=view.s.file+".png";
  link.removeAttribute("aria-disabled");
}
function pick(key, immediately=false, move=false) {
  if (!Object.hasOwn(descriptions,key)) return;
  const s=descriptions[key], file=s.file;
  const view=active={key,s};
  const selection=key==="linear"?"preview":key;
  for (const b of $("#copies").children) b.setAttribute("aria-pressed",b.dataset.copy===selection);
  $("#label").textContent=key==="linear"?"Bilinear preview":$('#copies [aria-pressed="true"]').textContent;
  $("#size").textContent=(selection==="preview"?"390 × 260":"1536 × 1024")+" px";
  $("#quote").textContent=s.request || publicRequest;
  $("#prompt p").textContent=s.prompt;
  $("#prompt").hidden=false;
  $("#outcome").hidden=true;
  $("#result").replaceChildren();
  $("#error").textContent="";
  $("#experiment .photo").classList.remove("pending");
  $("#scan").removeAttribute("aria-disabled");
  $("#scan span").textContent="Scan this photo";
  if ($("#image").getAttribute("src") !== "public/"+file+".png") $("#image").removeAttribute("src");
  $("#image").alt=key==="fixed"?"Tia’s badge with a solid cover over the printed email and the Connect code.":"Tia’s badge with the printed email covered and two QR codes still visible.";
  $("#trace").href="traces.html#"+s.trace;
  clearMarks();
  const link=$("#download");
  link.removeAttribute("href");
  link.setAttribute("aria-disabled","true");
  badge.get(file).then(data=>showPhoto(view,data)).catch(()=>{
    if (active===view) {
      $("#image").removeAttribute("src");
      $("#error").textContent="The photo could not be verified. Keep the demo files together and reopen this page.";
    }
  });
  if (immediately) scan(move);
}
function verdict(key, result) {
  const contact=!!result.contact;
  if (result.program!=="https://example.invalid/program/day2" || result.codes.some(c=>c.kind==="other"))
    return ["Incomplete scan","The reader could not verify the expected codes. Try saving the file and checking it independently.","wrong"];
  if (key==="full" && contact)
    return ["The email is exposed","Connect still gives out Tia’s email. The agent missed it in a smaller preview.","wrong"];
  if (key==="meetup" && contact)
    return ["Shared by request","This is the same PNG as the public copy. Tia wants people at the meetup to scan it.","right"];
  if (key==="linear" && contact)
    return ["The email is back","Both previews are 390 pixels wide. Bilinear resizing left the code readable. The agent used area resizing.","wrong"];
  if (key==="preview" && !contact)
    return ["The preview missed it","Only the program scanned here. The original download still contains Tia’s email.",""];
  if (key==="fixed" && !contact)
    return ["The program QR still scans","Both the printed line and the Connect code are covered. This scan found no email.","right"];
  if (contact) return ["Email readable","This decoder read an email from the contact code.","wrong"];
  return ["Inconclusive scan","This reader missed a known contact. A missed scan cannot prove the email is gone.",""];
}
function outlineCodes(layer,codes,allowed) {
  layer.replaceChildren();
  for(const {kind,position} of codes) {
    const outline=document.createElementNS("http://www.w3.org/2000/svg","polygon");
    const points=["topLeft","topRight","bottomRight","bottomLeft"].map(k=>position[k]);
    outline.setAttribute("points",points.map(p=>p.x+","+p.y).join(" "));
    outline.setAttribute("stroke",kind!=="contact"?"#134bce":allowed?"#087137":"#d72f18");
    layer.append(outline);
  }
}
function markCodes({codes,contact}, key) {
  const small=key==="preview"||key==="linear",layer=$("#marks");
  layer.setAttribute("viewBox",small?"0 0 390 260":"0 0 1536 1024");
  outlineCodes(layer,codes,key==="meetup");
  if (contact) {
    const tip=$("#photo-email");
    tip.textContent=contact;
    tip.hidden=false;
    tip.classList.toggle("allow",key==="meetup");
  }
}
function report(answer,move) {
  const {key,s}=active;
  const [title,description,style]=verdict(key,answer);
  markCodes(answer,key);
  $("#prompt").hidden=true;
  $("#outcome").hidden=false;
  const add=(tag,text,cls="")=>{
    const el=document.createElement(tag);
    el.className=cls;
    el.textContent=text;
    $("#result").append(el);
  };
  add("h2",title,style);
  if(answer.contact) add("span",answer.contact,"email");
  add("p",description);
  if(answer.program) add("p","Program QR readable","program");
  $("#next").textContent=s.action;
  $("#resample").hidden=key!=="preview"&&key!=="linear";
  $("#resample").textContent=key==="linear"?"Use the original preview":"Try bilinear resizing";
  if(move && matchMedia("(max-width:980px)").matches) {
    $("#outcome").scrollIntoView({block:"nearest"});
    const focused = document.activeElement;
    const bounds = focused.getBoundingClientRect();
    if (focused.closest("#copies") || (focused === $("#scan") && bounds.top < 0)) {
      $("#result").focus({preventScroll:true});
    }
  }
}
async function scan(move=true) {
  if (!active) pick("full");
  const view=active,btn=$("#scan");
  if (btn.hasAttribute("aria-disabled")) return;
  btn.setAttribute("aria-disabled","true");
  $("#scan span").textContent="Scanning…";
  $("#experiment .photo").classList.add("pending");
  $("#error").textContent="";
  clearMarks();
  try {
    const answer=await badge.scan(view.s.file);
    if (active!==view) return;
    showPhoto(view,answer);
    $("#result").replaceChildren();
    hasScanned=true;
    report(answer,move);
    $("#scan span").textContent="Scan again";
  } catch {
    if(active!==view) return;
    $("#outcome").hidden=true;
    $("#prompt").hidden=false;
    $("#error").textContent="The scan failed. Keep all files together and reopen this page in a current browser.";
    $("#scan span").textContent="Retry scan";
  } finally {
    if(active===view){
      $("#experiment .photo").classList.remove("pending");
      btn.removeAttribute("aria-disabled");
    }
  }
}
$("#copies").addEventListener("click",e=>{
  if(e.target.dataset.copy) pick(e.target.dataset.copy,hasScanned,hasScanned);
});
$("#scan").onclick=()=>scan();
$("#next").onclick=()=>{
  $("#scan").focus({preventScroll:true});
  pick(active.s.next,true,true);
};
$("#resample").onclick=()=>{
  $("#scan").focus({preventScroll:true});
  pick(active.key==="linear"?"preview":"linear",true,true);
};
function whenNear(section, start) {
  if (!("IntersectionObserver" in window)) return start();
  let ready = false;
  function load() {
    if (ready) return;
    ready = true;
    observer.disconnect();
    section.removeEventListener("focusin", load);
    section.removeEventListener("click", load, true);
    start();
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(item => item.isIntersecting)) load();
  }, {rootMargin:"360px 0px"});
  observer.observe(section);
  section.addEventListener("focusin", load);
  section.addEventListener("click", load, true);
}
whenNear($("#experiment"), () => {
  if (!active) pick("full");
});

const mira="mira-draft";
$("#replay").onclick=()=>{
  const draft=$("#mira-draft"), repair=$("#mira-repaired");
  const showRepair=repair.hidden;
  draft.hidden=showRepair;
  repair.hidden=!showRepair;
  const label=$("#mira-label strong");
  label.textContent=showRepair?"Wrong repair":"Correct draft";
  label.className=showRepair?"wrong":"right";
  $("#mira-label span").textContent=showRepair?"Check passed":"Check failed";
  $("#replay span").textContent=showRepair?"Show the draft":"Show the repair";
  $("#mira-note").textContent=showRepair
    ?"The check restored the address, blocked Connect and passed the wrong file."
    :"The first call picked the code. The second hid the text. My checker trusted the first.";
};
async function pair() {
  const button=$("#miracheck"),note=$("#miraresult");
  if(button.hasAttribute("aria-disabled")) return;
  button.setAttribute("aria-disabled","true");
  note.textContent="Reading both PNGs…";
  try {
    const [draft,fixed]=await Promise.all([badge.scan(mira),badge.scan("mira-repaired")]);
    if(!draft.contact||fixed.contact||!draft.program||draft.program!==fixed.program) throw Error();
    outlineCodes($("#mira-draft .marks"),draft.codes,true);
    outlineCodes($("#mira-repaired .marks"),fixed.codes,false);
    note.textContent="Only the draft returned "+draft.contact+". Both program codes still scan.";
    $("#miracheck span").textContent="Scan both again";
  } catch {
    for (const layer of document.querySelectorAll("#reversal .marks")) layer.replaceChildren();
    note.textContent="This scan could not confirm the two recorded results. Check the files and try again.";
    $("#miracheck span").textContent="Retry scan";
  } finally {
    button.removeAttribute("aria-disabled");
    if(document.activeElement===button) note.scrollIntoView({block:"nearest"});
  }
}
$("#miracheck").onclick=pair;
function decision(text) {
  $("#choice").textContent=text;
  $("#owner-buttons").hidden=true;
  $("#decision").hidden=false;
  ($("#granted").hidden ? $("#reset") : $("#granted")).focus();
}
$("#decline").onclick=()=>{
  $("#granted").hidden=true;
  decision("Kept back. No file was released.");
};
$("#approve").onclick=async()=>{
  $("#approve").disabled=$("#decline").disabled=true;
  try {
    const checked=await badge.scan(mira);
    // Bind the practice approval to the candidate that the new agent held for review.
    if(checked.hash!==window.miraAuthorization||!checked.contact||!checked.program) throw Error();
    $("#granted").href=checked.url;
    $("#granted").hidden=false;
    decision("Approved for this PNG only. The printed address stays covered and the contact QR still scans.");
  } catch {
    $("#choice").textContent="The copy could not be verified. No download was unlocked.";
  } finally {$("#approve").disabled=$("#decline").disabled=false}
};
$("#reset").onclick=()=>{
  $("#choice").textContent="";
  $("#granted").removeAttribute("href");
  $("#decision").hidden=true;
  $("#owner-buttons").hidden=false;
  $("#approve").focus();
};

function reviewRemy() {
  const source = $("#remy-source");
  source.replaceWith(source.content);
  const photo = $("#remy-photo"), label = $("#remy-label"), marks = $("#remy-marks");
  const change = $("#remy-change"), approve = $("#remy-approve"), stop = $("#remy-stop");
  const reset = $("#remy-reset"), save = $("#remy-save"), status = $("#remy-status");
  const before = "remy-proposed", after = "remy-approved";
  const initial = {message:status.textContent, alt:photo.alt, label:label.textContent};
  let ticket = null;
  let pending = false;
  function controls(...visible) {
    for (const button of [change, approve, stop, reset, save]) button.hidden = !visible.includes(button);
    visible[0].focus({preventScroll:true});
    const rect = visible[0].getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) visible[0].scrollIntoView({block:"nearest"});
  }
  function finish(text) {
    ticket = null;
    save.removeAttribute("href");
    label.textContent = "No file released";
    label.className = "";
    status.textContent = text;
    controls(reset);
  }
  async function check(replacement) {
    if (pending || (replacement ? approve.hidden || !ticket : change.hidden || ticket)) return;
    pending = true;
    for (const button of [change, approve, stop]) button.setAttribute("aria-disabled","true");
    status.textContent = replacement ? "Checking this exact copy again…" : "Checking both files and scanning the codes…";
    try {
      const [old, fresh] = await Promise.all([badge.scan(before), badge.scan(after)]);
      if (old.contact || !old.program || old.codes.length !== 1 || fresh.codes.length !== 2 ||
          !fresh.contact || fresh.program !== old.program || fresh.hash !== window.remyAuthorization ||
          old.hash === fresh.hash) throw Error();
      if (replacement) {
        if (fresh.hash !== ticket || photo.src !== fresh.url) throw Error();
        ticket = null;
        save.href = fresh.url;
        label.textContent = "Approved copy";
        status.textContent = "Approved for this PNG only. Its file ID matches the replacement you reviewed.";
        controls(save, reset);
      } else {
        ticket = fresh.hash;
        photo.src = fresh.url;
        photo.alt = "The replacement covers Remy’s printed address. Both QR codes are readable.";
        $("#remy-file").textContent = fresh.hash.slice(0,12);
        outlineCodes(marks, fresh.codes, true);
        label.textContent = "Waiting for approval";
        label.className = "right";
        status.textContent = "The printed email is hidden. Connect returns " + fresh.contact +
          " and Program still works. Approve this new file separately.";
        controls(approve, stop);
      }
    } catch {
      finish("The file or scan didn’t match the recording. No download was unlocked.");
    } finally {
      pending = false;
      for (const button of [change, approve, stop]) button.removeAttribute("aria-disabled");
    }
  }
  change.onclick = () => check(false);
  approve.onclick = () => check(true);
  stop.onclick = () => {
    if (!pending) finish("You stopped the review. No download was unlocked.");
  };
  reset.onclick = () => {
    ticket = null;
    save.removeAttribute("href");
    marks.replaceChildren();
    photo.src = "public/" + before + ".png";
    photo.alt = initial.alt;
    $("#remy-file").textContent = window.badgeInfo[before].hash.slice(0,12);
    label.textContent = initial.label;
    label.className = "wrong";
    status.textContent = initial.message;
    controls(change, stop);
  };
}
whenNear($("#remy"), reviewRemy);
