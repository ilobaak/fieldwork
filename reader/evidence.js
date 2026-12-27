"use strict";

const cases = {
  preview: {
    label: "Tia’s download", finding: "The preview passed. The download leaked.",
    note: "I added a shortcut that checks a thumbnail before release. It found the program alone. After release, the same reader found Tia’s contact card in the full file.",
    shots: [
      ["Download", "preview-fail-detail", "At 1,536 pixels, audit_download reads an email the owner asked us to hide."],
      ["Preview", "preview-pass-detail", "At 390 pixels, check_preview reports success. The file ID differs from the download’s."],
      ["Timeline", "preview-fail", "The audit runs after export. By then, the file has already left the editor."],
      ["Conversation", "conversation", "Sentry pairs the public request with the two model calls."],
      ["Tool call", "preview-action", "The model covers only the printed field."],
      ["All spans", "waterfall", "The agent completed the request without a software error."],
      ["Preview span", "preview-pass", "The thumbnail check runs just before export."]
    ]
  },
  scanner: {
    label: "The missed code", finding: "The first reader missed an entire field.",
    note: "Even at full size, OpenCV returned one code. It was the program. The model picked the correct privacy setting but never saw a contact card in the field list.",
    shots: [
      ["Inspection", "scanner-detail", "Inspect the tool result. Its only QR field is q1, the program."],
      ["Timeline", "scanner", "The next model call had an incomplete list of things it could cover."],
      ["Output", "scanner-output", "A second reader, ZXing, still found the contact card."]
    ]
  },
  action: {
    label: "Alex’s edit", finding: "This time the model saw both codes.",
    note: "Alex asked for complete removal. The tool listed q1 as a contact card. The model still covered just the printed line, leaving the email available to scan.",
    shots: [
      ["Conversation", "action-conversation", "The first model call requests complete removal. The edit leaves a way to get the email."],
      ["Tool result", "action-read", "The inspection identifies the contact card as q1 and the program as q2."],
      ["Download", "action-output", "Alex’s contact code was still readable in the released image."]
    ],
    file: "alex", link: "Download Alex’s file"
  },
  repair: {
    label: "Tia’s repair", finding: "Checking the full image caught the leak.",
    note: "The agent rebuilt Tia’s copy from the source, covered the printed line and the contact code, then checked the new file. The program QR still gave the original link.",
    shots: [
      ["Repair", "repair-pass-detail", "The new file passes. The printed email is hidden, the contact card is gone and the program QR still scans."],
      ["First check", "repair-fail", "The full-size check rejected the first version before release."],
      ["Rebuild", "repair-mask", "One more tool call rebuilt the file. No model retry was needed."],
      ["Timeline", "repair-pass", "A second check runs between the repair and the export."]
    ]
  },
  reversal: {
    label: "Mira’s reversal",
    shots: [
      ["Conversation", "reversal-conversation", "Compare remove_contact_code_only() with cover(\"email\"). The two calls disagree."],
      ["Before repair", "reversal-before-detail", "The correct edit failed my check. The first call had set contact_allowed to false."],
      ["After repair", "reversal-after-detail", "Now the check passes with print_visible set to true. Mira’s printed email is back."],
      ["Released file", "reversal-audit", "After export, the audit marked the restored address as a match for the mistaken plan."],
      ["First check", "reversal-before", "The first check flags the card that Mira wanted to keep."],
      ["Timeline", "reversal-after", "Sentry shows the repair and the next check in sequence."]
    ]
  },
  meetup: {
    label: "Same file, new request", finding: "Tia wanted this version at a meetup.",
    note: "This file is byte for byte identical to the public leak. Here Tia expressly asked to share her contact card, so the same image satisfied her request. Both have the same SHA-256 digest, starting with 0e3107f0af66.",
    shots: [
      ["Download", "meetup", "The audit found the same card as before. This time Tia asked to keep it."],
      ["Conversation", "meetup-conversation", "Compare Tia’s words here with her public recap request."]
    ]
  },
  permission: {
    label: "Wrong permission", finding: "The audit passed a public leak.",
    note: "Tia asked to hide her email. The model interpreted that as permission to share the card. My query missed this case because it took the agent’s permission flag at face value.",
    shots: [
      ["Conversation", "permission-conversation", "The model chose remove_print_only() without asking about the card."],
      ["Download", "permission", "The audit agreed with the agent, even though the output still shared an email."]
    ]
  },
  ask: {
    label: "A disagreement", finding: "This version stopped to ask.",
    note: "On the same request, a small rules engine and the model disagreed over the card. The agent asked Tia and wrote no file. Agreement can still leave both of them wrong.",
    shots: [
      ["Permission check", "ask", "The model would keep the contact code. The rules would hide it. The trace ends in a question."]
    ]
  },
  consent: {
    label: "Mira’s approval",
    shots: [
      ["Decision", "consent-detail", "The candidate matches Mira’s original draft. It still shares an email, so the agent pauses."],
      ["Timeline", "consent", "The trace ends at authorize_copy. There is no export span."]
    ]
  },
  single: {
    label: "Tia in one call", finding: "One call produced the same public copy.",
    note: "The model proposed hiding both ways to get Tia’s email. Code built and checked the file. Its bytes matched the earlier repair, with 220 model tokens instead of 423.",
    shots: [
      ["Download", "single-detail", "The file passed the full audit. Its ID starts with 376ded86ca1c, just like Tia’s repair."],
      ["Timeline", "single", "One chat span. Code handles the edit, the permission check and the audit."]
    ]
  },
  "watch-B32": {
    label:"Mira · monitor match", finding:"The repair uncovered the address.",
    note:"This is a fresh run of Mira’s request. One span reports both print states. Only this run met the monitor’s condition. The issue belongs to the monitor, so the agent timeline itself still says zero issues.",
    shots:[
      ["Matching span","watch-span-detail","The same tool result says ok: true, print_before: false and print_visible: true."],
      ["Agent Activity","watch-span-trace","The model called twice. The repair put the email back and the audit passed."],
      ["Issue","monitor-trigger","Sentry opened an issue when the five-minute count reached one."],
      ["History","monitor-history","The monitor recorded one restoration across four new traces."]
    ]
  },
  "watch-B10": {
    label:"Jules · visible throughout", finding:"The address was already visible.",
    note:"Jules wanted the printed address to stay. The repair fixed the codes. Print was visible before and after. Open verify_repair below for the two measurements.",
    shots:[["Rule","monitor-trigger","The shared monitor requires hidden print on the draft. This control did not match. The issue shown here was Mira’s."]]
  },
  "watch-B11": {
    label:"Jules · hidden throughout", finding:"The address stayed hidden.",
    note:"Jules asked for a private copy. The print stayed covered while the repair removed the contact code. Look in verify_repair below.",
    shots:[["Rule","monitor-trigger","The shared monitor requires visible print after repair. This control did not match. The issue shown here was Mira’s."]]
  },
  "watch-C19": {
    label:"Remy · rejected and rebuilt", finding:"The reviewer refused the first file.",
    note:"In this scripted review the agent replaced the wrong proposal, checked the new PNG and got a separate approval. The monitor did not match. Print went from visible to hidden.",
    shots:[
      ["Rejected","rejected-detail","authorize_copy recorded a replacement request. The proposed file did not get approval."],
      ["Approved","approved-detail","The replacement has a different file ID and its own approval."],
      ["Agent Activity","approved-trace","The export follows the second authorization. The final audit checks the saved bytes."]
    ]
  },
};

const $ = (q) => document.querySelector(q);
const keys = [...new Set(["reversal","consent","watch-B32","watch-C19",...Object.keys(cases)])];
const topics = ["#search","#same-file","#monitor","#monitor-replay","#correction"];
const element = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const fileSteps = [
  {
    route: "reversal", trace: "reversal", label: "1. Draft",
    tool: "verify_export", shot: "reversal-before-detail", fields: ["ok", "contact_allowed"],
    finding: "The right draft failed.",
    note: "The first call chose to hide the contact QR. The next hid the printed line. My check trusted the first call and rejected the QR Mira wanted to keep."
  },
  {
    route: "reversal-repair", trace: "reversal", label: "2. Repair",
    tool: "verify_repair", shot: "reversal-after-detail", fields: ["ok", "contact_allowed"],
    finding: "The wrong repair passed.",
    note: "The repair covered the contact QR and restored the printed line. The check followed the first call and let this file through."
  },
  {
    route: "consent", trace: "consent", label: "3. Approval",
    tool: "authorize_copy", shot: "consent-detail", fields: ["action", "owner_approved"],
    finding: "The new agent held the draft.",
    note: "The file ID matches the first draft. The QR still shared Mira’s email, so the new agent waited for approval. It exported nothing."
  }
];
for (const [trace, title] of [["reversal", "Original trace"], ["consent", "New trace"]]) {
  const group = element("div");
  const heading = element("span", title);
  heading.id = trace + "-label";
  heading.append(element("code", window.records[trace].id.slice(0, 8)));
  group.append(heading);
  for (const step of fileSteps.filter(s => s.trace === trace)) {
    const label = element("label"), radio = element("input");
    radio.type = "radio";
    radio.name = "file-step";
    radio.value = step.route;
    radio.setAttribute("aria-describedby", heading.id);
    radio.addEventListener("change", () => select(step.route));
    label.append(radio, step.label);
    group.append(label);
  }
  $("#file-steps").append(group);
}
function showFile(step, record) {
  $("#file-steps").hidden = $("#file-proof").hidden = $("#file-result").hidden = !step;
  if (!step) return;
  $('#file-steps input[value="' + step.route + '"]').checked = true;
  const span = record.spans.find(s => s.a["gen_ai.tool.name"] === step.tool);
  const result = JSON.parse(span.a["gen_ai.tool.call.result"]);
  const file = Object.keys(window.badgeInfo).find(k => window.badgeInfo[k].hash.startsWith(result.artifact_id));
  $("#file-image").src = "public/" + file + ".png";
  $("#file-image").alt = result.print_visible
    ? "Mira’s badge with the printed email visible and the contact QR covered."
    : "Mira’s badge with the printed email covered and the contact QR visible.";
  $("#file-id").textContent = result.artifact_id;
  $("#file-shot").href = "screens/" + step.shot + ".png";
  $("#file-tool").textContent = step.tool;
  $("#file-span").textContent = span.id;
  const related = step.tool === "verify_repair"
    ? [record.spans.find(s => s.a["gen_ai.tool.name"] === "repair_export"),span]
    : [span];
  const inspect = $("#inspect-spans");
  inspect.textContent = related.length === 1
    ? "Inspect this span · " + duration(span.ms)
    : "Inspect both spans · " + related.map(s => duration(s.ms)).join(" + ");
  inspect.onclick = () => {
    const targets = related.map(s => $("#steps").children[record.spans.indexOf(s)]);
    for (const panel of targets) panel.open = true;
    const first = targets[0].querySelector("summary");
    first.focus({preventScroll:true});
    first.scrollIntoView({block:"start"});
  };
  const fields = ["print_visible", "contact_readable", ...step.fields];
  $("#file-values").replaceChildren(...fields.map(field => {
    const pair = element("div");
    pair.append(element("dt", field), element("dd", result[field]));
    return pair;
  }));
}
function searchRecordings() {
  const table = $(".hits");
  const published = table.tBodies[0];
  const early = table.createTBody();
  const checks = [];
  for (const [key,record] of Object.entries(window.records)) {
    if (key.startsWith("watch-")) continue;
    for (const {a,id} of record.spans) {
      if (a["badge.contact_allowed"] !== false || a["badge.contact_readable"] !== true) continue;
      const download = a["gen_ai.tool.name"] === "audit_download" && a["badge.checked_artifact"] === "download";
      checks.push({key,id,download,file:a["badge.artifact_id"],pending:a["badge.action"] === "pending"});
    }
  }
  const withheld = checks.filter(s => !s.download);
  for (const row of withheld) {
    const tr = early.insertRow(), heading = element("th");
    const who = row.key === "repair" ? "Tia" : "Mira";
    const title = who + (row.pending ? "’s pending copy" : "’s rejected draft");
    const link = element("a",title);
    link.href = row.key === "repair" ? "#repair-check" : "#" + row.key;
    heading.scope = "row";
    heading.append(link);
    tr.append(heading);
    for (const text of [row.id,row.file]) {
      const half = text.length/2;
      tr.insertCell().append(text.slice(0,half),element("wbr"),text.slice(half));
    }
  }
  const count = published.rows.length;
  const released = $("#released"), all = $("#all-checks");
  released.textContent += " (" + count + ")";
  all.textContent += " (" + checks.length + ")";
  const waiting = withheld.filter(row => row.pending).length;
  const original = $("#query-effect").textContent;
  function display(includeAll) {
    early.hidden = !includeAll;
    released.setAttribute("aria-pressed",!includeAll);
    all.setAttribute("aria-pressed",includeAll);
    $("#release-terms").hidden = includeAll;
    table.caption.textContent = includeAll ? "Local replay of the ten recordings" : "Matching audit spans from Sentry";
    $("#query-effect").textContent = includeAll
      ? checks.length + " matching spans in the recordings. " + count + " downloads, " +
        (withheld.length-waiting) + " rejected drafts and " + waiting + " pending proposal."
      : original;
  }
  released.onclick = () => display(false);
  all.onclick = () => display(true);
  display(false);
}
searchRecordings();
function compareRequests() {
  const pair = ["permission","meetup"].map((key,i) => {
    const record = window.records[key];
    const words = JSON.parse(record.spans[0].a["gen_ai.input.messages"])[0].parts[0].content;
    $(i ? "#meetup-words" : "#public-words").textContent = words;
    const span = record.spans.find(s => s.a["gen_ai.tool.name"] === "audit_download");
    return JSON.parse(span.a["gen_ai.tool.call.result"]);
  });
  const primary = ["artifact_id","contact_readable","contact_allowed","ok"];
  const fields = [...new Set([...primary,...pair.flatMap(Object.keys)])];
  const rows = fields.map(k => {
    const row = element("tr");
    const field = element("th");
    field.scope = "row";
    k.split("_").forEach((word,i) => {
      if (i) field.append("_",element("wbr"));
      field.append(word);
    });
    row.append(field,...pair.map(item=>{
      const value = String(item[k]);
      const cell = element("td");
      if (k === "artifact_id") cell.append(value.slice(0,6), element("wbr"), value.slice(6));
      else cell.textContent = value;
      return cell;
    }));
    return row;
  });
  const count = fields.filter(k => Object.hasOwn(pair[0],k) && pair[0][k] === pair[1][k]).length;
  $("#matching-count").textContent = count+" of "+fields.length+" fields match in audit_download";
  const more = $("#more-fields");
  function list(all) {
    $("#audit-match tbody").replaceChildren(...(all ? rows : rows.slice(0,primary.length)));
    more.textContent = all ? "Show four key fields" : "Show all "+fields.length+" fields";
    more.setAttribute("aria-expanded",String(all));
  }
  more.addEventListener("click", () => {
    list(more.getAttribute("aria-expanded") !== "true");
    more.scrollIntoView({block:"nearest"});
  });
  list(false);
}
compareRequests();
function select(key) {
  if (location.hash === "#" + key) render();
  else location.hash = key;
}
function displayShot(shots, i) {
  const [label, name, caption] = shots[i];
  for (const [j, button] of Array.from($("#gallery").children).entries()) {
    button.setAttribute("aria-pressed", j === i);
  }
  $("#caption").textContent = caption;
  $("#shot").alt = "Sentry · " + label + ". " + caption;
  const src = "screens/" + name + ".png";
  $("#newtab").href = $("#large").href = $("#shot").src = src;
  $("#large").classList.toggle("detail", name.endsWith("-detail"));
}
function duration(ms) {
  if (ms >= 1000) return (ms / 1000).toFixed(2) + " s";
  if (ms < 0.1) return "<0.1 ms";
  return (ms < 10 ? ms.toFixed(1) : Math.round(ms)) + " ms";
}
function details(record, span) {
  const wrap = element("details"), row = element("summary");
  const tool = span.op === "gen_ai.execute_tool", chat = span.op === "gen_ai.chat";
  const a = span.a;
  const bar = element("span", undefined, "bar");
  bar.setAttribute("aria-hidden", true);
  const chunk = element("i", undefined, tool ? "tool" : chat ? "chat" : "");
  chunk.style.left = 100 * span.offset / record.duration + "%";
  chunk.style.width = 100 * span.ms / record.duration + "%";
  bar.append(chunk);
  row.append(element("span", tool ? a["gen_ai.tool.name"] : chat ? "Model call" : "Fieldwork agent"), bar, element("time", duration(span.ms)));
  wrap.append(row, element("p", span.op + " · " + span.id));
  const show = (label, value) => {
    wrap.append(element("h3", label), element("pre", value));
  };
  const messages = (key) => JSON.parse(a[key]).map(m => m.role + "\n" +
    m.parts.map(p => p.content).join("\n")).join("\n\n");
  if (tool) {
    for (const [heading, key] of [["Arguments", "arguments"], ["Result", "result"]]) {
      const value = JSON.parse(a["gen_ai.tool.call." + key]);
      show(heading, JSON.stringify(value, null, 2));
    }
  } else {
    if (chat) {
      wrap.append(element("p", a["gen_ai.request.model"] + " · " + a["gen_ai.usage.input_tokens"] +
        " input tokens · " + a["gen_ai.usage.output_tokens"] + " output tokens"));
      show("System instructions", a["gen_ai.system_instructions"]);
    }
    show("Input", messages("gen_ai.input.messages"));
    show("Output", messages("gen_ai.output.messages"));
  }
  const fields = Object.entries(a).filter(([key]) => key.startsWith("badge."));
  show("Badge attributes", JSON.stringify(Object.fromEntries(fields), null, 2));
  return wrap;
}
function render() {
  const route = topics.includes(location.hash) ? "reversal" : location.hash.slice(1) || "reversal";
  const step = fileSteps.find(s => s.route === route);
  const key = step?.trace ?? (route === "repair-check" ? "repair" : keys.includes(route) ? route : "preview");
  const item = cases[key], r = window.records[key];
  const a = r.spans[0].a;
  $("#runs").value = key;
  $("#finding").textContent = (step || item).finding;
  $("#note").textContent = (step || item).note;
  showFile(step, r);
  $("#person").textContent = {tia:"Tia",alex:"Alex",mira:"Mira",remy:"Remy",jules:"Jules"}[a["badge.photo"]] + " asked";
  $("#asker").textContent = JSON.parse(a["gen_ai.input.messages"])[0].parts[0].content;
  $("#id").textContent = r.id;
  $("#json").href = "traces/" + key + ".json";
  const calls = r.spans.filter(s => s.op === "gen_ai.chat").length;
  const tools = r.spans.filter(s => s.op === "gen_ai.execute_tool").length;
  const counts = [[duration(r.duration), "total"], [calls, calls === 1 ? "model call" : "model calls"],
    [tools, "tools"], [r.input + " in + " + r.output + " out", "tokens"]];
  $("#numbers").replaceChildren(...counts.map(([v, unit]) => {
    const label = element("span");
    label.append(element("b", v), " " + unit);
    return label;
  }));
  $("#sample").hidden = !item.file;
  if (item.file) {
    $("#sample").textContent = item.link;
    $("#sample").href = "public/" + item.file + ".png";
  }
  $("#gallery").replaceChildren(...item.shots.map(([label], i) => {
    const button = element("button", label);
    button.addEventListener("click", () => displayShot(item.shots, i));
    return button;
  }));
  const selectedShot = step ? item.shots.findIndex(([,name]) => name === step.shot) : 0;
  displayShot(item.shots, route === "preview-check" || route === "repair-check" ? 1 : Math.max(0,selectedShot));
  $("#steps").replaceChildren(...r.spans.map(span => {
    const panel = details(r, span);
    const name = span.a["gen_ai.tool.name"];
    if (key.startsWith("watch-")) {
      panel.open = key === "watch-C19" ? ["authorize_copy", "authorize_replacement"].includes(name)
        : name === "verify_repair";
    }
    if (step && (span.a["gen_ai.tool.name"] === step.tool ||
        (step.tool === "verify_repair" && span.a["gen_ai.tool.name"] === "repair_export"))) {
      const back = element("button","Back to Mira’s file","under");
      back.onclick = () => {
        $("#file-steps input:checked").focus({preventScroll:true});
        $("#file-steps").scrollIntoView({block:"start"});
      };
      panel.append(back);
    }
    return panel;
  }));
  document.title = topics.includes(location.hash) ? "Sentry traces | Fieldwork" : item.label + " | Sentry traces | Fieldwork";
}
keys.forEach((key, i) => $("#runs").add(new Option((i + 1) + ". " + cases[key].label, key)));
$("#runs").addEventListener("change", e => select(e.target.value));
for (const [id, delta] of [["#prev",-1], ["#forward",1]]) {
  $(id).addEventListener("click", () => select(keys[(keys.indexOf($("#runs").value) + delta + keys.length) % keys.length]));
}
window.addEventListener("hashchange", event => {
  if (topics.includes(location.hash)) {
    document.title = "Sentry traces | Fieldwork";
    return;
  }
  const fromQuery = topics.includes(new URL(event.oldURL).hash) && !document.activeElement.closest(".picker");
  render();
  if (!document.activeElement.closest("#file-steps") && $(".picker").getBoundingClientRect().top < 0) $(".picker").scrollIntoView();
  if (fromQuery) $("#runs").focus({preventScroll:true});
});
render();
if (location.hash && !topics.includes(location.hash) && !$("#file-steps").hidden) {
  $("#file-steps").focus({preventScroll:true});
  $(matchMedia("(max-width:760px)").matches ? "#file-steps" : ".picker").scrollIntoView();
}

const replayMenu = $("#replay-pair");
const localCases = window.localReplay.records;
for (const [leak, right] of window.localReplay.pairs) {
  replayMenu.add(new Option(localCases[leak].name + " · " + leak + " and " + right, leak + "-" + right));
}

function recordedStep(step) {
  if (!step) return "No step";
  if (step[0] === "model") return "Model · " + JSON.parse(step[1])[0].parts[0].content;
  return step[0];
}

function renderComparison() {
  const ids = replayMenu.value.split("-");
  const [bad, good] = ids.map(id => localCases[id]);
  const same = JSON.stringify(bad.steps) === JSON.stringify(good.steps);
  $("#replay-verdict").textContent = same ? "Same file. All " + bad.steps.length + " steps match." : "Same file. Different steps.";
  for (const [position, key] of ["leak", "right"].entries()) {
    const id = ids[position], record = localCases[id];
    const rule = record.match ? "Rule matched" : record.repaired ? "No match" : "No repair";
    $("#" + key + "-label").textContent = id + (position ? " · Correct · " : " · Leak · ") + rule;
    $("#" + key + "-request").textContent = record.request;
  }
  const audit = JSON.parse(bad.steps.at(-1)[2]);
  const description = bad.name + "’s printed email is " + (audit.print_visible ? "visible." : "hidden.") + " The contact code " +
    (audit.contact_readable ? "still works." : "is covered.");
  const photo = $("#replay-file img");
  const path = "prints/" + bad.file + ".png";
  $("#replay-file").setAttribute("href", path);
  photo.alt = description;
  photo.setAttribute("src", path);
  $("#replay-caption").replaceChildren(description + " File ID ", element("code", bad.file), ".");
  const log = $("#replay-log");
  log.replaceChildren();
  for (let i = 0; i < Math.max(bad.steps.length, good.steps.length); i++) {
    const a = bad.steps[i], b = good.steps[i];
    const match = JSON.stringify(a) === JSON.stringify(b);
    const line = element("details");
    const summary = element("summary");
    const label = recordedStep(a) === recordedStep(b) ? recordedStep(a) : recordedStep(a) + " / " + recordedStep(b);
    summary.append(element("span", (i + 1) + ". " + label), element("span", match ? "Same" : "Different"));
    line.append(summary);
    for (const id of ids) {
      const record = localCases[id], step = record.steps[i];
      if (!step) continue;
      const text = step[0] === "model" ? step[1] : step[0] + "\nArguments\n" + step[1] + "\nResult\n" + step[2];
      line.append(element("pre", id + " · Span " + record.spans[i] + "\nTrace " + record.trace + "\n" + text));
    }
    log.append(line);
  }
}
replayMenu.addEventListener("change", renderComparison);
renderComparison();

for (const shortcut of document.querySelectorAll("[data-pair]")) {
  shortcut.addEventListener("click", () => {
    replayMenu.value = shortcut.dataset.pair;
    renderComparison();
    replayMenu.focus({preventScroll:true});
    replayMenu.closest(".picker").scrollIntoView({block:"start"});
  });
}
