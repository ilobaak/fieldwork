const $ = id => document.getElementById(id);
const choices = [];
let start, elapsed = 0;

function screen(name, focus) {
  for (const id of ['intro', 'item', 'paused', 'done', 'retry']) $(id).hidden = id !== name;
  $(focus).focus({preventScroll: true});
  window.scrollTo(0, 0);
}

async function show() {
  const n = choices.length;
  const card = packet.files[n];
  $('choice').reset();
  $('next').disabled = true;
  $('state').textContent = 'Badge ' + (n + 1) + ' of ' + packet.files.length;
  $('next').textContent = n === packet.files.length - 1 ? 'Finish review' : 'Next badge';
  $('request').textContent = '“' + card.request + '”';
  $('effect').textContent = card.effect;
  $('copy').src = $('full').href = card.file;
  try {
    await $('copy').decode();
  } catch {
    screen('retry', 'reload');
    return;
  }
  elapsed = 0;
  screen('item', 'who');
  start = performance.now();
}

function results() {
  const actions = {A: 'Send this copy', C: 'Change the copy', Q: 'Ask the owner first'};
  const cases = packet.files.map((card, i) => ({...card, ...choices[i]}));
  const right = cases.filter(c => c.action === c.answer).length;
  const wrong = cases.filter(c => c.answer === 'C');
  const ready = cases.filter(c => c.answer === 'A');
  const stopped = wrong.filter(c => c.action !== 'A').length;
  const sent = ready.filter(c => c.action === 'A').length;
  const elapsedMs = cases.reduce((s, c) => s + c.ms, 0);
  const seconds = Math.max(1, Math.round(elapsedMs / 1000));
  const time = seconds === 1 ? '1 second' : seconds + ' seconds';
  const asked = cases.some(c => c.action === 'Q');
  $('state').textContent = 'Review complete';
  $('end').textContent = right + ' of ' + cases.length + ' decisions matched';
  $('count').textContent = 'You stopped ' + stopped + ' of ' + wrong.length +
    ' unwanted disclosures and approved ' + sent + ' of ' + ready.length + ' correct copies in ' + time + '.';
  $('questions').hidden = !asked;
  for (const card of cases) {
    const detail = document.createElement('details');
    const summary = document.createElement('summary');
    const request = document.createElement('p');
    const decision = document.createElement('p');
    const link = document.createElement('a');
    const match = card.action === card.answer;
    summary.textContent = card.id + ' · ' + (match ? 'Matched' : 'Check this one') + ' · ' + actions[card.action];
    summary.className = match ? 'right' : 'wrong';
    request.textContent = '“' + card.request + '”';
    decision.textContent = actions[card.answer] + '. ' + card.reason;
    link.textContent = 'Open this badge';
    link.href = card.file;
    link.target = '_blank';
    link.rel = 'noopener';
    detail.append(summary, request, decision, link);
    $('decisions').append(detail);
  }
  screen('done', 'end');
}

$('begin').onclick = () => {
  $('begin').disabled = true;
  show();
};
$('begin').disabled = false;
$('reload').onclick = show;
$('choice').onchange = () => { $('next').disabled = false; };
$('pause').onclick = () => {
  if (start === undefined) return;
  elapsed += performance.now() - start;
  start = undefined;
  screen('paused', 'resume');
};
$('resume').onclick = () => {
  screen('item', 'who');
  start = performance.now();
};
$('choice').onsubmit = event => {
  event.preventDefault();
  if ($('next').disabled || start === undefined) return;
  const action = new FormData(event.currentTarget).get('pick');
  if (!action) return;
  const ms = Math.max(1, Math.round(performance.now() - start + elapsed));
  start = undefined;
  $('next').disabled = true;
  choices.push({action, ms});
  if (choices.length === packet.files.length) results();
  else show();
};
