/* Lift Log — vanilla JS, zero backend. All data lives in localStorage. */
(() => {
'use strict';

const KEY = 'liftlog.v1';
const APP_VERSION = 1;

/* ------------------------------------------------------------------ *
 * Default plan
 * ------------------------------------------------------------------ */
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const X = (name, sets, reps, rest) => ({ id: uid(), name, sets, reps, rest });

function defaultPlan() {
  return [
    { id: 'push', name: 'Push', exercises: [
      X('Incline Dumbbell Press', 3, '6–8', 120),
      X('Machine Chest Press', 3, '8–10', 120),
      X('DB or Machine Shoulder Press', 3, '8–10', 90),
      X('Lateral Raise (DB or Cable)', 3, '10–15', 60),
      X('Overhead Rope Tricep Extension', 3, '10–15', 60),
      X('Tricep Pushdown', 3, '12–15', 60),
      X('Cable Crunch or Hanging Knee Raise', 3, '12–15', 60)
    ]},
    { id: 'pull', name: 'Pull', exercises: [
      X('Assisted Pull-Ups', 3, '6–10', 120),
      X('Lat Pulldown', 3, '8–10', 120),
      X('Chest-Supported Row', 3, '8–10', 120),
      X('DB Rear Delt Fly (or Face Pull)', 3, '12–15', 60),
      X('Incline Dumbbell Curl', 3, '10–15', 60),
      X('Dumbbell Hammer Curl', 3, '10–12', 60),
      X('Back Extension or Plank', 3, '12–15 reps / 30–60s', 60)
    ]},
    { id: 'legs', name: 'Legs', exercises: [
      X('Seated or Lying Hamstring Curl', 3, '12–15', 90),
      X('Leg Extension', 3, '12–15', 90),
      X('Leg Press', 3, '8–10', 120),
      X('Romanian Deadlift (DB or Barbell)', 3, '8–10', 120),
      X('Standing or Seated Calf Raise', 3, '12–15', 60),
      X('Hip Adductor Machine (or Glute Bridge)', 3, '12–15', 60),
      X('Dead Bug or Plank', 3, '10–12 per side', 60)
    ]},
    { id: 'upper', name: 'Upper', exercises: [
      X('Incline Smith Machine Press', 3, '6–10', 120),
      X('Lat Pulldown (Neutral/Close Grip)', 3, '8–10', 120),
      X('Pec Deck Fly', 3, '10–15', 90),
      X('Seated Cable Row (or Machine Row)', 3, '10–12', 90),
      X('Dumbbell Lateral Raise', 3, '10–12', 60),
      X('Cable Curl + Straight Bar Pushdown (Superset)', 3, '12–15', 60)
    ]}
  ];
}

/* ------------------------------------------------------------------ *
 * State & persistence
 * ------------------------------------------------------------------ */
function freshState() {
  return { version: APP_VERSION, plan: defaultPlan(), history: [], settings: { unit: 'kg' }, active: null, timer: null };
}

function normalize(s) {
  const f = freshState();
  const out = Object.assign(f, s || {});
  out.settings = Object.assign({ unit: 'kg' }, (s && s.settings) || {});
  if (out.settings.unit !== 'kg' && out.settings.unit !== 'lbs') out.settings.unit = 'kg';
  if (!Array.isArray(out.plan) || !out.plan.length) out.plan = defaultPlan();
  if (!Array.isArray(out.history)) out.history = [];
  out.history.sort((a, b) => a.finishedAt - b.finishedAt);
  return out;
}

function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { console.error('Load failed', e); }
  return freshState();
}

let state = loadState();
let saveWarned = false;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    if (!saveWarned) { saveWarned = true; toast('Could not save: storage unavailable'); }
  }
}

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').trim().toLowerCase();

const KG_PER_LB = 0.45359237;
const unit = () => state.settings.unit;
const toDisp = (kg) => (unit() === 'lbs' ? kg / KG_PER_LB : kg);
const fromDisp = (v) => (unit() === 'lbs' ? v * KG_PER_LB : v);
const round1 = (n) => Math.round(n * 10) / 10;
const fmtW = (kg) => String(round1(toDisp(kg)));
const parseNum = (str) => {
  const n = parseFloat(String(str).replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const fmtTime = (sec) => {
  sec = Math.max(0, Math.round(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
};
const fmtDur = (sec) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min';
};
const dateLong = (ts) => new Date(ts).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const dateShort = (ts) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const timeHM = (ts) => new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
function relDay(ts) {
  const a = new Date(ts); a.setHours(0, 0, 0, 0);
  const b = new Date(); b.setHours(0, 0, 0, 0);
  const d = Math.round((b - a) / 86400000);
  if (d <= 0) return 'Today';
  if (d === 1) return 'Yesterday';
  return d + ' days ago';
}
const DAY_COLORS = ['#ff6b3d', '#36d6c6', '#d6f25c', '#b892ff'];
const colorFor = (i) => DAY_COLORS[((i % 4) + 4) % 4];
const dayIndexOf = (dayId) => Math.max(0, state.plan.findIndex((d) => d.id === dayId));
const est1RM = (w, r) => (!w || !r ? 0 : r === 1 ? w : w * (1 + r / 30));

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function dialog({ title, body = '', textarea = null, ok = 'OK', cancel = 'Cancel', danger = false, okDisabled = false }) {
  return new Promise((resolve) => {
    const root = $('#modal-root');
    root.innerHTML =
      '<div class="overlay"><div class="sheet" role="dialog" aria-modal="true">' +
      '<h3>' + esc(title) + '</h3>' +
      (body ? '<div class="sheet-body">' + body + '</div>' : '') +
      (textarea ? '<textarea id="dlg-ta" rows="3" maxlength="500" placeholder="' + esc(textarea.placeholder || '') + '"></textarea>' : '') +
      '<div class="sheet-btns">' +
      (cancel ? '<button class="btn" data-d="cancel">' + esc(cancel) + '</button>' : '') +
      '<button class="btn ' + (danger ? 'danger-fill' : 'primary') + '" data-d="ok"' + (okDisabled ? ' disabled' : '') + '>' + esc(ok) + '</button>' +
      '</div></div></div>';
    const close = (okv) => {
      const ta = $('#dlg-ta');
      const value = ta ? ta.value.trim() : '';
      root.innerHTML = '';
      resolve({ ok: okv, value });
    };
    $('[data-d="ok"]', root).onclick = () => close(true);
    const c = $('[data-d="cancel"]', root);
    if (c) c.onclick = () => close(false);
    $('.overlay', root).addEventListener('click', (e) => { if (e.target.classList.contains('overlay')) close(false); });
  });
}
const confirmBox = (title, body, ok, danger) => dialog({ title, body, ok, danger }).then((r) => r.ok);

/* ------------------------------------------------------------------ *
 * History queries
 * ------------------------------------------------------------------ */
const lastSession = () => state.history[state.history.length - 1] || null;

function nextIndex() {
  const last = lastSession();
  if (!last) return 0;
  const i = state.plan.findIndex((d) => d.id === last.dayId);
  return i < 0 ? 0 : (i + 1) % state.plan.length;
}

function lastDoneForDay(dayId) {
  for (let i = state.history.length - 1; i >= 0; i--) if (state.history[i].dayId === dayId) return state.history[i];
  return null;
}

/** Sets from the most recent finished session that included this exercise. */
function prevFor(ex) {
  for (let i = state.history.length - 1; i >= 0; i--) {
    const found = state.history[i].exercises.find((e) => e.exId === ex.exId) ||
                  state.history[i].exercises.find((e) => norm(e.name) === norm(ex.name));
    if (found && found.sets.length) return found.sets;
  }
  return [];
}

/* ------------------------------------------------------------------ *
 * UI state & rendering
 * ------------------------------------------------------------------ */
const ui = { tab: 'workout', hsub: 'sessions', sub: null, planDay: 0, progEx: null };

function render(keepScroll) {
  const y = keepScroll ? window.scrollY : 0;
  let html;
  if (ui.tab === 'workout') html = state.active ? viewActive() : viewHome();
  else if (ui.tab === 'history') html = viewHistory();
  else html = ui.sub === 'plan' ? viewPlanEditor() : viewSettings();
  $('#view').innerHTML = html;
  document.body.style.setProperty('--c', ui.tab === 'workout' && state.active ? colorFor(state.active.dayIndex) : ui.tab === 'workout' ? colorFor(nextIndex()) : DAY_COLORS[0]);
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === ui.tab));
  window.scrollTo(0, y);
  if (state.active) requestWake();
}

function go(tab) {
  ui.tab = tab;
  ui.sub = null;
  render(false);
}

/* ---------- Home ---------- */
function viewHome() {
  const n = state.history.length;
  const last = lastSession();
  const nxt = nextIndex();
  const nd = state.plan[nxt];
  const ldn = lastDoneForDay(nd.id);
  const rows = state.plan.map((d, i) => ({ d, i })).filter((x) => x.i !== nxt);
  return (
    '<header class="top"><h1>Lift Log</h1>' +
    '<p class="lede">' + (last ? 'Last session ' + esc(relDay(last.finishedAt).toLowerCase()) + ', ' + esc(dateShort(last.finishedAt)) + '.' : 'Pick a day and log your first session.') + '</p></header>' +
    '<button class="hero" style="--c:' + colorFor(nxt) + '" data-a="start-day" data-i="' + nxt + '">' +
      '<span class="tag">Next up</span>' +
      '<span class="d-name">' + esc(nd.name) + '</span>' +
      '<span class="d-meta">Day ' + (nxt + 1) + ', ' + nd.exercises.length + ' exercises' + (ldn ? '. Last done ' + esc(relDay(ldn.finishedAt).toLowerCase()) + '.' : '.') + '</span>' +
      '<span class="go"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg></span>' +
    '</button>' +
    '<section class="days">' +
    rows.map(({ d, i }) => {
      const ld = lastDoneForDay(d.id);
      return '<button class="day-row" style="--c:' + colorFor(i) + '" data-a="start-day" data-i="' + i + '">' +
        '<span><span class="d-name" style="display:block">' + esc(d.name) + '</span>' +
        '<span class="d-meta" style="display:block">Day ' + (i + 1) + ', ' + d.exercises.length + ' exercises</span></span>' +
        '<span class="when">' + (ld ? esc(relDay(ld.finishedAt)) : 'Not done yet') + '</span>' +
      '</button>';
    }).join('') +
    '</section>' +
    '<div class="stats"><div class="stat"><b class="num">' + n + '</b><span>' + (n === 1 ? 'workout logged' : 'workouts logged') + '</span></div></div>'
  );
}

/* ---------- Active workout ---------- */
function activeCounts() {
  const a = state.active;
  let total = 0, done = 0;
  a.exercises.forEach((e) => e.sets.forEach((s) => { total++; if (s.done) done++; }));
  return { total, done };
}

function viewActive() {
  const a = state.active;
  const { total, done } = activeCounts();
  return (
    '<header class="top a-head"><h1>' + esc(a.dayName) + '</h1>' +
    '<div class="ticks" id="a-ticks">' + tickHtml() + '</div>' +
    '<p class="sub" id="a-sub">' + esc(activeSub(done, total)) + '</p></header>' +
    a.exercises.map(exCard).join('') +
    '<button class="btn primary big" style="margin-top:28px" data-a="finish">Finish workout</button>' +
    '<button class="btn ghost danger block" style="margin-top:10px" data-a="discard">Discard workout</button>'
  );
}
function tickHtml() {
  const out = [];
  state.active.exercises.forEach((e) => e.sets.forEach((s) => out.push('<i' + (s.done ? ' class="on"' : '') + '></i>')));
  return out.join('');
}
const activeSub = (done, total) => done + ' of ' + total + ' sets done. Started ' + timeHM(state.active.startedAt) + '.';

function exCard(e, ei) {
  const prev = prevFor(e);
  return (
    '<section class="ex" data-ei="' + ei + '">' +
      '<div class="ex-h"><h2>' + esc(e.name) + '</h2>' +
      '<p>' + e.target + ' sets of ' + esc(e.reps) + ', rest ' + fmtTime(e.rest) + '</p></div>' +
      e.sets.map((s, si) => setRow(s, si, prev[si])).join('') +
      '<div class="ex-actions">' +
        '<button class="btn small ghost" data-a="add-set">Add set</button>' +
        (e.sets.length > 1 ? '<button class="btn small ghost" data-a="rm-set">Remove set</button>' : '') +
      '</div>' +
    '</section>'
  );
}

function setRow(s, si, p) {
  const u = unit();
  const prevTxt = p ? 'Last time: ' + fmtW(p.w) + ' ' + u + ' × ' + p.r : 'No previous set';
  const wVal = s.w == null ? '' : fmtW(s.w);
  const rVal = s.r == null ? '' : s.r;
  return (
    '<div class="set' + (s.done ? ' done' : '') + '" data-si="' + si + '">' +
      '<div class="set-inputs">' +
        '<span class="set-n">' + (si + 1) + '</span>' +
        '<label class="fld"><input data-f="w" type="text" inputmode="decimal" autocomplete="off" aria-label="Weight, set ' + (si + 1) + '" value="' + wVal + '" placeholder="' + (p ? fmtW(p.w) : '0') + '"><small>' + u + '</small></label>' +
        '<label class="fld"><input data-f="r" type="text" inputmode="numeric" autocomplete="off" aria-label="Reps, set ' + (si + 1) + '" value="' + rVal + '" placeholder="' + (p ? p.r : '0') + '"><small>reps</small></label>' +
        '<button class="check" data-a="toggle-set" aria-label="Mark set ' + (si + 1) + ' done"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>' +
      '</div>' +
      (p ? '<div class="prev">' + esc(prevTxt) + '</div>' : '') +
    '</div>'
  );
}

function refreshProgress() {
  const { total, done } = activeCounts();
  const sub = $('#a-sub'), ticks = $('#a-ticks');
  if (sub) sub.textContent = activeSub(done, total);
  if (ticks) ticks.innerHTML = tickHtml();
}

function setEls(ei, si) {
  const sec = $('.ex[data-ei="' + ei + '"]');
  return sec ? $('.set[data-si="' + si + '"]', sec) : null;
}

function toggleSet(ei, si) {
  const a = state.active;
  const ex = a.exercises[ei];
  const set = ex.sets[si];
  const row = setEls(ei, si);
  if (!set || !row) return;

  if (set.done) {
    set.done = false;
    row.classList.remove('done');
  } else {
    const p = prevFor(ex)[si];
    let w = set.w, r = set.r;
    if (r == null && p) r = p.r;
    if (w == null && p) w = p.w;
    if (!r || r <= 0) {
      row.classList.add('bad');
      setTimeout(() => row.classList.remove('bad'), 900);
      toast('Enter reps first');
      return;
    }
    if (w == null) w = 0;
    set.w = w; set.r = r; set.done = true;
    $('[data-f="w"]', row).value = fmtW(w);
    $('[data-f="r"]', row).value = r;
    row.classList.add('done');
    // Pre-fill the next untouched set with the same numbers.
    const nxt = ex.sets[si + 1];
    const nrow = setEls(ei, si + 1);
    if (nxt && nrow && !nxt.done && nxt.w == null && nxt.r == null) {
      nxt.w = w; nxt.r = r;
      $('[data-f="w"]', nrow).value = fmtW(w);
      $('[data-f="r"]', nrow).value = r;
    }
    startRest(ex.rest, ex.name);
  }
  save();
  refreshProgress();
}

function startDay(i) {
  const d = state.plan[i];
  if (!d) return;
  state.active = {
    dayId: d.id, dayName: d.name, dayIndex: i, startedAt: Date.now(),
    exercises: d.exercises.map((e) => ({
      exId: e.id, name: e.name, reps: e.reps, rest: e.rest, target: e.sets,
      sets: Array.from({ length: e.sets }, () => ({ w: null, r: null, done: false }))
    }))
  };
  save();
  render(false);
}

async function finishWorkout() {
  const a = state.active;
  const { total, done } = activeCounts();
  const none = done === 0;
  const res = await dialog({
    title: 'Finish workout?',
    body: none
      ? 'No sets are checked off yet. Check at least one set to save this session.'
      : esc(done + ' of ' + total + ' sets completed' + (done < total ? ' — unchecked sets will not be saved.' : '.')),
    textarea: none ? null : { placeholder: 'Optional note (e.g. felt strong, left knee tight)' },
    ok: 'Save workout', cancel: 'Back', okDisabled: none
  });
  if (!res.ok) return;
  const now = Date.now();
  const session = {
    id: uid(), dayId: a.dayId, dayName: a.dayName,
    startedAt: a.startedAt, finishedAt: now, durationSec: Math.round((now - a.startedAt) / 1000),
    note: res.value,
    exercises: a.exercises.map((e) => ({
      exId: e.exId, name: e.name,
      sets: e.sets.filter((s) => s.done && s.r).map((s) => ({ w: s.w || 0, r: s.r }))
    })).filter((e) => e.sets.length)
  };
  state.history.push(session);
  state.history.sort((x, y) => x.finishedAt - y.finishedAt);
  state.active = null;
  state.timer = null;
  save();
  releaseWake();
  showTimer();
  render(false);
  toast('Workout saved');
}

async function discardWorkout() {
  if (!(await confirmBox('Discard workout?', 'All sets logged in this session will be deleted.', 'Discard', true))) return;
  state.active = null;
  state.timer = null;
  save();
  releaseWake();
  showTimer();
  render(false);
}

/* ---------- Rest timer, beep, wake lock ---------- */
let tickId = null;
let actx = null;

function unlockAudio() {
  try {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    }
    if (actx && actx.state === 'suspended') actx.resume();
  } catch (e) { /* ignore */ }
}

function beep() {
  if (!actx) return;
  try {
    const t0 = actx.currentTime;
    [0, 0.25, 0.5].forEach((d, i) => {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18);
      o.connect(g); g.connect(actx.destination);
      o.start(t0 + d); o.stop(t0 + d + 0.2);
    });
  } catch (e) { /* ignore */ }
}

function startRest(sec, label) {
  if (!sec || sec <= 0) return;
  state.timer = { end: Date.now() + sec * 1000, total: sec, label: label || '' };
  save();
  showTimer();
}

function buildTimer() {
  $('#timer').innerHTML =
    '<div class="timer-row">' +
      '<button class="btn" data-a="t-sub" aria-label="Minus 15 seconds">−15</button>' +
      '<div class="timer-main"><div class="timer-label" id="t-label">Rest</div><div class="timer-time" id="t-time">0:00</div></div>' +
      '<button class="btn" data-a="t-add" aria-label="Plus 15 seconds">+15</button>' +
      '<button class="btn primary" data-a="t-skip">Skip</button>' +
    '</div>';
}

function hideTimer() {
  $('#timer').hidden = true;
  document.body.classList.remove('has-timer');
  if (tickId) { clearInterval(tickId); tickId = null; }
}

function showTimer() {
  if (!state.timer) { hideTimer(); return; }
  $('#timer').hidden = false;
  document.body.classList.add('has-timer');
  if (!tickId) tickId = setInterval(tick, 250);
  tick();
}

function tick() {
  const t = state.timer;
  if (!t) { hideTimer(); return; }
  const remMs = t.end - Date.now();
  if (remMs <= 0) {
    state.timer = null;
    save();
    hideTimer();
    beep();
    if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]);
    toast('Rest over. Next set.');
    return;
  }
  $('#t-time').textContent = fmtTime(Math.ceil(remMs / 1000));
  $('#t-label').textContent = 'Rest after ' + t.label;
  $('#timer').style.setProperty('--p', Math.min(100, Math.max(0, (1 - remMs / (t.total * 1000)) * 100)) + '%');
}

function adjustTimer(deltaSec) {
  if (!state.timer) return;
  state.timer.end += deltaSec * 1000;
  if (deltaSec > 0) state.timer.total += deltaSec;
  save();
  tick();
}

let wake = null;
async function requestWake() {
  try {
    if (state.active && !wake && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    }
  } catch (e) { /* not supported / denied */ }
}
function releaseWake() {
  try { if (wake) { wake.release(); wake = null; } } catch (e) { /* ignore */ }
}

/* ---------- History ---------- */
function viewHistory() {
  return (
    '<header class="top"><h1>History</h1></header>' +
    '<div class="seg">' +
      '<button data-a="hsub" data-s="sessions" class="' + (ui.hsub === 'sessions' ? 'on' : '') + '">Sessions</button>' +
      '<button data-a="hsub" data-s="progress" class="' + (ui.hsub === 'progress' ? 'on' : '') + '">Progress</button>' +
    '</div>' +
    (ui.hsub === 'sessions' ? viewSessions() : viewProgress())
  );
}

function viewSessions() {
  if (!state.history.length) return '<div class="empty">No workouts yet.<br>Finish your first session and it will show up here.</div>';
  return state.history.slice().reverse().map((s) => {
    const sets = s.exercises.reduce((n, e) => n + e.sets.length, 0);
    const vol = s.exercises.reduce((n, e) => n + e.sets.reduce((m, x) => m + x.w * x.r, 0), 0);
    return (
      '<details class="sess" style="--c:' + colorFor(dayIndexOf(s.dayId)) + '"><summary>' +
        '<div><b>' + esc(s.dayName) + '</b><span>' + esc(dateLong(s.finishedAt)) + ', ' + sets + (sets === 1 ? ' set' : ' sets') + '</span></div>' +
        '<div class="meta"><b class="num">' + Math.round(toDisp(vol)).toLocaleString() + ' ' + unit() + '</b><span>' + esc(fmtDur(s.durationSec)) + '</span></div>' +
      '</summary><div class="sess-body">' +
        (s.note ? '<div class="sess-note">' + esc(s.note) + '</div>' : '') +
        s.exercises.map((e) =>
          '<div class="sx"><h4>' + esc(e.name) + '</h4><div class="sets">' +
          e.sets.map((x) => '<span class="chip">' + fmtW(x.w) + ' ' + unit() + ' × ' + x.r + '</span>').join('') +
          '</div></div>').join('') +
        '<button class="btn small ghost danger" style="margin-top:10px" data-a="del-session" data-id="' + esc(s.id) + '">Delete session</button>' +
      '</div></details>'
    );
  }).join('');
}

function exerciseNames() {
  const map = new Map();
  state.history.forEach((s) => s.exercises.forEach((e) => map.set(norm(e.name), e.name)));
  return Array.from(map, ([key, name]) => ({ key, name })).sort((a, b) => a.name.localeCompare(b.name));
}

function exSeries(key) {
  const pts = [];
  state.history.forEach((s) => {
    const ex = s.exercises.find((e) => norm(e.name) === key);
    if (!ex) return;
    let max = 0, e1 = 0, top = null;
    ex.sets.forEach((x) => {
      if (x.w > max) max = x.w;
      const est = est1RM(x.w, x.r);
      if (est > e1) e1 = est;
      if (!top || x.w > top.w || (x.w === top.w && x.r > top.r)) top = x;
    });
    pts.push({ t: s.finishedAt, max, e1, top });
  });
  return pts;
}

function viewProgress() {
  const names = exerciseNames();
  if (!names.length) return '<div class="empty">Complete a workout to see per-exercise progress.</div>';
  if (!ui.progEx || !names.some((n) => n.key === ui.progEx)) ui.progEx = names[0].key;
  const pts = exSeries(ui.progEx);
  const bestW = Math.max(...pts.map((p) => p.max));
  const bestE = Math.max(...pts.map((p) => p.e1));
  return (
    '<select class="sel" data-f="prog-ex" aria-label="Exercise">' +
      names.map((n) => '<option value="' + esc(n.key) + '"' + (n.key === ui.progEx ? ' selected' : '') + '>' + esc(n.name) + '</option>').join('') +
    '</select>' +
    '<div class="chart-card">' + (pts.length > 1 ? chartSvg(pts) : '<p class="sub" style="padding:18px 8px;text-align:center">Log this exercise in 2+ sessions to see a chart.</p>') +
      '<div class="legend"><span><i style="background:#d6f25c"></i>Estimated 1RM</span><span><i style="background:#36d6c6"></i>Max weight</span></div></div>' +
    '<div class="kpis">' +
      '<div class="kpi"><b>' + fmtW(bestW) + '</b><span>Best weight (' + unit() + ')</span></div>' +
      '<div class="kpi"><b>' + fmtW(bestE) + '</b><span>Best est. 1RM</span></div>' +
      '<div class="kpi"><b>' + pts.length + '</b><span>Sessions</span></div>' +
    '</div>' +
    '<p class="section-title">Sessions (newest first)</p>' +
    '<div class="list-card">' +
      pts.slice().reverse().map((p) =>
        '<div class="row"><span>' + esc(dateShort(p.t)) + '</span>' +
        '<span>' + (p.top ? fmtW(p.top.w) + ' × ' + p.top.r : '—') + '</span>' +
        '<span class="muted">1RM ' + fmtW(p.e1) + '</span></div>').join('') +
    '</div>' +
    '<p class="sub" style="margin:10px 4px">Estimated 1RM uses the Epley formula: weight × (1 + reps ÷ 30).</p>'
  );
}

function chartSvg(pts) {
  const W = 320, H = 170, pl = 38, pr = 10, pt = 10, pb = 24;
  const vals = pts.flatMap((p) => [toDisp(p.max), toDisp(p.e1)]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi === lo) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.12;
  lo = Math.max(0, lo - pad); hi += pad;
  const x = (i) => pl + (i * (W - pl - pr)) / (pts.length - 1);
  const y = (v) => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
  const line = (key, color) => {
    const d = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(toDisp(p[key])).toFixed(1)).join(' ');
    const dots = pts.map((p, i) => '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(toDisp(p[key])).toFixed(1) + '" r="3.2" fill="' + color + '"/>').join('');
    return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' + dots;
  };
  const ticks = [lo, (lo + hi) / 2, hi].map((v) =>
    '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" stroke="#372f58" stroke-width="1"/>' +
    '<text x="' + (pl - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="10" fill="#a29bbd">' + Math.round(v) + '</text>').join('');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Progress chart">' + ticks + line('e1', '#d6f25c') + line('max', '#36d6c6') +
    '<text x="' + pl + '" y="' + (H - 6) + '" font-size="10" fill="#a29bbd">' + esc(dateShort(pts[0].t)) + '</text>' +
    '<text x="' + (W - pr) + '" y="' + (H - 6) + '" font-size="10" text-anchor="end" fill="#a29bbd">' + esc(dateShort(pts[pts.length - 1].t)) + '</text></svg>';
}

/* ---------- Settings ---------- */
function viewSettings() {
  return (
    '<header class="top"><h1>Settings</h1></header>' +
    '<p class="section-title" style="margin-top:0">Weight unit</p>' +
    '<div class="seg" style="margin-bottom:0">' +
      '<button data-a="unit" data-u="kg" class="' + (unit() === 'kg' ? 'on' : '') + '">kg</button>' +
      '<button data-a="unit" data-u="lbs" class="' + (unit() === 'lbs' ? 'on' : '') + '">lbs</button>' +
    '</div>' +
    '<p class="section-title">Plan</p>' +
    '<div class="group"><button class="btn block" data-a="edit-plan">Edit exercises &amp; days</button>' +
      '<button class="btn block ghost" data-a="reset-plan">Reset to default plan</button>' +
      '<p class="hint">Resetting restores the 4-day plan. Your history is kept.</p></div>' +
    '<p class="section-title">Backup</p>' +
    '<div class="group">' +
      '<button class="btn primary block" data-a="export">Export Backup (JSON)</button>' +
      '<button class="btn block" data-a="import">Import Backup (JSON)</button>' +
      '<button class="btn block ghost" data-a="copy-backup">Copy backup to clipboard</button>' +
      '<p class="hint">Data is stored only on this device. Export regularly — on iPhone choose “Save to Files”.</p>' +
    '</div>' +
    '<p class="section-title">Danger zone</p>' +
    '<div class="group"><button class="btn block danger" data-a="erase">Erase all data</button></div>' +
    '<p class="sub" style="text-align:center;margin-top:22px">Lift Log v' + APP_VERSION + ' · ' + state.history.length + ' workouts stored</p>'
  );
}

function viewPlanEditor() {
  if (ui.planDay >= state.plan.length) ui.planDay = 0;
  const d = state.plan[ui.planDay];
  return (
    '<button class="back" data-a="back-settings">‹ Settings</button>' +
    '<header class="top"><h1>Edit plan</h1></header>' +
    '<div class="seg">' + state.plan.map((p, i) =>
      '<button data-a="plan-day" data-i="' + i + '" class="' + (i === ui.planDay ? 'on' : '') + '">' + esc(p.name) + '</button>').join('') + '</div>' +
    '<label class="section-title" style="display:block;margin-top:0">Day name</label>' +
    '<input class="txt" data-f="dayname" value="' + esc(d.name) + '" maxlength="30" style="margin-bottom:14px">' +
    d.exercises.map((e, i) =>
      '<div class="ed-ex" data-i="' + i + '">' +
        '<input class="txt" data-f="name" value="' + esc(e.name) + '" maxlength="80" aria-label="Exercise name">' +
        '<div class="ed-row">' +
          '<label>Sets<input data-f="sets" type="text" inputmode="numeric" value="' + e.sets + '"></label>' +
          '<label>Reps<input data-f="reps" type="text" value="' + esc(e.reps) + '"></label>' +
          '<label>Rest (s)<input data-f="rest" type="text" inputmode="numeric" value="' + e.rest + '"></label>' +
        '</div>' +
        '<div class="ed-btns">' +
          '<button class="btn" data-a="ex-up"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move up">↑</button>' +
          '<button class="btn" data-a="ex-down"' + (i === d.exercises.length - 1 ? ' disabled' : '') + ' aria-label="Move down">↓</button>' +
          '<button class="btn danger" data-a="ex-del" style="flex:2">Remove</button>' +
        '</div>' +
      '</div>').join('') +
    '<button class="btn block" data-a="ex-add">+ Add exercise</button>' +
    '<p class="sub" style="margin:12px 4px">Changes apply to workouts you start next. A workout already in progress is unchanged.</p>'
  );
}

/* ---------- Backup ---------- */
function backupObject() {
  const data = JSON.parse(JSON.stringify(state));
  data.timer = null;
  return { app: 'liftlog', version: APP_VERSION, exportedAt: new Date().toISOString(), data };
}

async function exportBackup() {
  const text = JSON.stringify(backupObject(), null, 2);
  const name = 'liftlog-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Lift Log backup' });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Backup exported');
}

async function copyBackup() {
  const text = JSON.stringify(backupObject());
  try {
    await navigator.clipboard.writeText(text);
    toast('Backup copied to clipboard');
  } catch (e) {
    toast('Clipboard unavailable — use Export');
  }
}

function parseBackup(text) {
  const obj = JSON.parse(text);
  const d = obj && obj.data ? obj.data : obj;
  if (!d || !Array.isArray(d.plan) || !d.plan.length || !Array.isArray(d.history)) throw new Error('Not a Lift Log backup');
  d.plan.forEach((day) => {
    if (!day || !Array.isArray(day.exercises)) throw new Error('Plan is malformed');
    day.id = day.id || uid();
    day.name = String(day.name || 'Day');
    day.exercises.forEach((e) => {
      e.id = e.id || uid();
      e.name = String(e.name || 'Exercise');
      e.sets = Math.max(1, Math.min(20, parseInt(e.sets, 10) || 3));
      e.reps = String(e.reps == null ? '' : e.reps);
      e.rest = Math.max(0, Math.min(900, parseInt(e.rest, 10) || 60));
    });
  });
  d.history.forEach((s) => {
    if (!s || !Array.isArray(s.exercises)) throw new Error('History is malformed');
    s.id = s.id || uid();
    s.finishedAt = Number(s.finishedAt) || Date.now();
    s.startedAt = Number(s.startedAt) || s.finishedAt;
    s.durationSec = Number(s.durationSec) || 0;
  });
  return d;
}

async function importFile(file) {
  try {
    const d = parseBackup(await file.text());
    const ok = await confirmBox('Import backup?',
      'This replaces everything on this device with the backup (' + d.history.length + ' workouts). Export first if you want to keep current data.',
      'Replace data', true);
    if (!ok) return;
    d.timer = null;
    state = normalize(d);
    save();
    showTimer();
    render(false);
    toast('Backup imported');
  } catch (e) {
    console.error(e);
    toast('Import failed: ' + (e.message || 'invalid file'));
  }
}

/* ---------- Plan editing helpers ---------- */
const curDay = () => state.plan[ui.planDay];
function moveEx(i, dir) {
  const arr = curDay().exercises;
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  save();
  render(true);
}

/* ------------------------------------------------------------------ *
 * Events
 * ------------------------------------------------------------------ */
document.addEventListener('click', async (ev) => {
  unlockAudio();
  const el = ev.target.closest('[data-a]');
  if (!el) return;
  const a = el.dataset.a;
  const sec = el.closest('.ex');
  const ei = sec ? +sec.dataset.ei : -1;
  const row = el.closest('.set');
  const si = row ? +row.dataset.si : -1;
  const exRow = el.closest('.ed-ex');
  const exi = exRow ? +exRow.dataset.i : -1;

  switch (a) {
    case 'tab': go(el.dataset.tab); break;
    case 'start-day': startDay(+el.dataset.i); break;
    case 'toggle-set': toggleSet(ei, si); break;
    case 'add-set':
      state.active.exercises[ei].sets.push({ w: null, r: null, done: false });
      save(); render(true); break;
    case 'rm-set': {
      const sets = state.active.exercises[ei].sets;
      if (sets.length > 1) { sets.pop(); save(); render(true); }
      break;
    }
    case 'finish': finishWorkout(); break;
    case 'discard': discardWorkout(); break;
    case 't-add': adjustTimer(15); break;
    case 't-sub': adjustTimer(-15); break;
    case 't-skip': state.timer = null; save(); hideTimer(); break;

    case 'hsub': ui.hsub = el.dataset.s; render(false); break;
    case 'del-session':
      if (await confirmBox('Delete session?', 'This removes the workout from your history.', 'Delete', true)) {
        state.history = state.history.filter((s) => s.id !== el.dataset.id);
        save(); render(true);
      }
      break;

    case 'unit': state.settings.unit = el.dataset.u; save(); render(true); break;
    case 'edit-plan': ui.sub = 'plan'; render(false); break;
    case 'back-settings': ui.sub = null; render(false); break;
    case 'plan-day': ui.planDay = +el.dataset.i; render(false); break;
    case 'ex-up': moveEx(exi, -1); break;
    case 'ex-down': moveEx(exi, 1); break;
    case 'ex-del':
      curDay().exercises.splice(exi, 1);
      save(); render(true); break;
    case 'ex-add':
      curDay().exercises.push(X('New exercise', 3, '8–12', 90));
      save(); render(false);
      requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
      break;
    case 'reset-plan':
      if (await confirmBox('Reset plan?', 'Restores the default Push / Pull / Legs / Upper plan. Your workout history is kept.', 'Reset plan', true)) {
        state.plan = defaultPlan(); ui.planDay = 0; save(); toast('Plan reset');
      }
      break;
    case 'export': exportBackup(); break;
    case 'copy-backup': copyBackup(); break;
    case 'import': $('#file').click(); break;
    case 'erase':
      if (await confirmBox('Erase all data?', 'This permanently deletes your plan, history and settings from this device. Export a backup first if unsure.', 'Erase everything', true)) {
        state = freshState(); save(); hideTimer(); releaseWake(); ui.tab = 'workout'; ui.sub = null; render(false); toast('All data erased');
      }
      break;
  }
});

document.addEventListener('input', (ev) => {
  const t = ev.target;
  const f = t.dataset && t.dataset.f;
  if (!f) return;

  // Active workout inputs: persist immediately.
  if ((f === 'w' || f === 'r') && state.active) {
    const sec = t.closest('.ex'), row = t.closest('.set');
    if (!sec || !row) return;
    const set = state.active.exercises[+sec.dataset.ei].sets[+row.dataset.si];
    const n = parseNum(t.value);
    if (f === 'w') set.w = n == null ? null : Math.round(fromDisp(n) * 10000) / 10000;
    else set.r = n == null ? null : Math.round(n);
    save();
    return;
  }

  // Plan editor inputs.
  if (ui.sub === 'plan') {
    if (f === 'dayname') {
      curDay().name = t.value.trim() || 'Day';
      save();
      const b = $('.seg [data-a="plan-day"].on'); if (b) b.textContent = curDay().name;
      return;
    }
    const row = t.closest('.ed-ex');
    if (!row) return;
    const e = curDay().exercises[+row.dataset.i];
    if (f === 'name') e.name = t.value;
    else if (f === 'reps') e.reps = t.value;
    else if (f === 'sets') { const n = parseInt(t.value, 10); if (n >= 1 && n <= 20) e.sets = n; }
    else if (f === 'rest') { const n = parseInt(t.value, 10); if (n >= 0 && n <= 900) e.rest = n; }
    save();
  }
});

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset && t.dataset.f === 'prog-ex') { ui.progEx = t.value; render(true); }
  if (t.dataset && t.dataset.f === 'name' && !t.value.trim()) { t.value = 'Exercise'; t.dispatchEvent(new Event('input', { bubbles: true })); }
});

$('#file').addEventListener('change', (ev) => {
  const f = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (f) importFile(f);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { requestWake(); if (state.timer) tick(); }
});

/* ------------------------------------------------------------------ *
 * Boot
 * ------------------------------------------------------------------ */
buildTimer();
// Drop a stale timer from a previous session (don't beep on cold start).
if (state.timer && state.timer.end <= Date.now()) state.timer = null;
save();           // persists the seeded plan on first load
render(false);
showTimer();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((e) => console.warn('SW registration failed', e));
  });
}
})();
