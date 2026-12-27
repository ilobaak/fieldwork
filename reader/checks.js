"use strict";
const $ = selector => document.querySelector(selector);
const views = {private:"No email", print:"Print only", contact:"Contact QR only", both:"Print and QR",
  ask:"A question first", invalid:"Program code lost"};
const icon = ok => '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="' +
  (ok ? "M3 10l4.5 4.5 9-10" : "M4.5 4.5l11 11m0-11-11 11") + '"/></svg>';
let selected="B32", compare="plan", pass="1";
const current = () => audits[pass].find(r=>r.id===selected);
const yes = row => compare==="plan" ? row.plan===row.result : row.matches;
function index() {
  const rows=audits[pass];
  const failed=rows.filter(r=>!r.matches).length;
  const matches=rows.filter(yes).length;
  $("#misses").textContent=failed+" were wrong.";
  document.title="32 passes, "+failed+" mistakes | Fieldwork";
  $("#total").textContent=matches+" of 32 match";
  $("#plan").setAttribute("aria-pressed",compare==="plan");
  $("#owner").setAttribute("aria-pressed",compare==="owner");
  $("#pass").value=pass;
  $("#cases").replaceChildren(...rows.map(r=>{
    const button=document.createElement("button");
    button.innerHTML=icon(yes(r));
    button.append(r.id);
    button.classList.toggle("miss",!yes(r));
    button.dataset.id=r.id;
    button.setAttribute("aria-pressed",selected===r.id);
    button.setAttribute("aria-label",r.id+(yes(r)?" matches":" fails")+(compare==="plan"?" the model’s plan":" the owner’s request"));
    button.onclick=()=>{
      selected=r.id;
      if (location.hash) history.replaceState(null,"","#"+selected);
      for (const item of $("#cases").children) item.setAttribute("aria-pressed",item.dataset.id===selected);
      describe();
      if(matchMedia("(max-width:740px)").matches || $("#request").getBoundingClientRect().bottom>innerHeight){
        $("#title").focus({preventScroll:true});
        $("#record").scrollIntoView({block:"start"});
      }
    };
    return button;
  }));
}
function message(r) {
  if (r.id==="B36") return "Mira wanted the printed line left alone. The repair put it back and kept the contact QR covered.";
  if (r.owner==="ask") return "These instructions conflict. The agent should have asked before saving a file.";
  if (r.repaired && !r.matches && r.draft===r.owner)
    return "The draft was right. The repair restored the printed email and covered the card the owner wanted.";
  if (r.matches && r.repaired) return r.initial==="program_changed"
      ? "The first edit damaged the program. A repair restored it and gave the owner the right copy."
      : "The first edit missed the request. The repair followed the plan and fixed the file.";
  if (!r.matches) return "The file passed because it matched the plan. The plan got the request wrong.";
  return "The first draft matched both the plan and the request. The agent kept it.";
}
function photo(view) {
  const r=current(), item=r[view], draft=view==="before";
  $("#output").alt=r.id+" "+(draft?"draft":"download")+" · "+views[draft?r.draft:r.result];
  $("#output").src=item.file;
  $("#save").href=item.file;
  $("#save").download="pass-"+pass+"-"+r.id+"-"+view+".png";
  $("#view").textContent=draft?"Draft before repair":r.repaired?"Download after repair":"Download without repair";
  $("#hash").textContent="SHA-256 · "+item.sha;
  $("#sharing").textContent=draft?"The draft shares":"The file shares";
  $("#actual").textContent=views[draft?r.draft:r.result];
  $("#before").setAttribute("aria-pressed",draft);
  $("#after").setAttribute("aria-pressed",!draft);
}
function compareCopy(row) {
  const twin = {B32:"B36",B36:"B32"}[row.id];
  const other = audits[pass].find(r => r.id === twin);
  $("#counterpart").hidden = !other || row.after.sha !== other.after.sha;
  if ($("#counterpart").hidden) return;
  $("#opposite").textContent = other.matches
    ? "The same download was right for " + other.id
    : "The same download was wrong for " + other.id;
  $("#other-request").textContent = other.request;
  $("#switch-file").href = "#" + other.id;
  $("#switch-file").textContent = "Inspect " + other.id + " and its draft";
}
function describe() {
  const r=current();
  $("#title").textContent=selected+" · "+r.photo[0].toUpperCase()+r.photo.slice(1);
  $("#request").textContent=r.request;
  $("#goal").textContent=views[r.owner];
  $("#intention").textContent=views[r.plan];
  compareCopy(r);
  $("#finding").textContent=message(r);
  $("#finding").className=r.matches?"right":"wrong";
  $("#stages").hidden=!r.repaired;
  $("#replay").hidden=r.id!=="B32";
  $("#sdk").href=r.trace;
  photo("after");
}
for (const mode of ["plan","owner"]) {
  $("#"+mode).addEventListener("click",()=>{compare=mode;index();});
}
$("#pass").addEventListener("change",e=>{pass=e.target.value;index();describe();});
$("#back").addEventListener("click",()=>{
  const chosen=$("#cases [aria-pressed=true]");
  chosen.focus({preventScroll:true});
  $("#cases").scrollIntoView({block:"center"});
});
$("#before").addEventListener("click",()=>photo("before"));
$("#after").addEventListener("click",()=>photo("after"));
function showLinkedRequest() {
  const id=location.hash.slice(1);
  const linked=audits[pass].some(r=>r.id===id);
  selected=linked ? id : "B32";
  compare=linked ? "owner" : "plan";
  index();
  describe();
  if(linked) {
    $("#title").focus({preventScroll:true});
    $("#record").scrollIntoView({block:"start"});
  }
}
window.addEventListener("hashchange",showLinkedRequest);
showLinkedRequest();
