const STORAGE_KEY = 'simple-alarms';

let alarms = load();
let ringingId = null;
let audioCtx = null;
let ringingNode = null;

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(alarms));
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function render() {
  const list = document.getElementById('alarm-list');
  list.innerHTML = '';
  if (alarms.length === 0) {
    list.innerHTML = '<li style="color:#444;font-size:.9rem;padding:12px 0;">No alarms set.</li>';
    return;
  }
  const sorted = [...alarms].sort((a, b) => a.time.localeCompare(b.time));
  sorted.forEach(alarm => {
    const li = document.createElement('li');
    li.className = 'alarm-item' + (alarm.on ? '' : ' off');
    li.dataset.id = alarm.id;

    li.innerHTML = `
      <span class="alarm-time">${alarm.time}</span>
      <span class="alarm-label">${alarm.label ? escapeHtml(alarm.label) : ''}</span>
      <button class="alarm-toggle ${alarm.on ? 'on' : ''}" title="Toggle"></button>
      <button class="alarm-delete" title="Delete">✕</button>
    `;

    li.querySelector('.alarm-toggle').addEventListener('click', () => toggle(alarm.id));
    li.querySelector('.alarm-delete').addEventListener('click', () => remove(alarm.id));

    list.appendChild(li);
  });
}

function escapeHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function add() {
  const timeInput = document.getElementById('time-input');
  const labelInput = document.getElementById('label-input');
  const time = timeInput.value;
  if (!time) { timeInput.focus(); return; }
  alarms.push({ id: genId(), time, label: labelInput.value.trim(), on: true });
  save();
  render();
  labelInput.value = '';
  timeInput.value = '';
}

function toggle(id) {
  const a = alarms.find(x => x.id === id);
  if (a) { a.on = !a.on; save(); render(); }
}

function remove(id) {
  alarms = alarms.filter(x => x.id !== id);
  save();
  render();
}

// Ring
function playBeep() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  ringingNode = { osc, gain };
}

function stopBeep() {
  if (ringingNode) {
    try {
      ringingNode.gain.gain.setValueAtTime(0, audioCtx.currentTime);
      ringingNode.osc.stop(audioCtx.currentTime + 0.05);
    } catch {}
    ringingNode = null;
  }
}

function ring(alarm) {
  ringingId = alarm.id;
  document.getElementById('ring-time').textContent = alarm.time;
  document.getElementById('ring-label').textContent = alarm.label || '';
  document.getElementById('ring-overlay').classList.remove('hidden');
  playBeep();
}

function dismiss() {
  document.getElementById('ring-overlay').classList.add('hidden');
  stopBeep();
  if (ringingId) {
    const a = alarms.find(x => x.id === ringingId);
    if (a) { a.on = false; save(); render(); }
    ringingId = null;
  }
}

document.getElementById('dismiss-btn').addEventListener('click', dismiss);
document.getElementById('add-btn').addEventListener('click', add);
document.getElementById('time-input').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
document.getElementById('label-input').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });

// Tick
function tick() {
  if (ringingId) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = now.getSeconds();
  if (ss !== 0) return;
  const current = `${hh}:${mm}`;
  const match = alarms.find(a => a.on && a.time === current);
  if (match) ring(match);
}

setInterval(tick, 1000);
render();
