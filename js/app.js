import { CATEGORIES, CATEGORY_ORDER, VARIANTS, VARIANT_BY_ID, PRESETS, QUICK, SURPRISE, TIME_OF_DAY, partOfDay } from './content.js';
import { buildTimeline, totalMinutes, suggestBlocks, fitBlocks, clamp, setSpeechLengths, VOICE_SAMPLE, isRounds, roundsMinutes, maxRounds, cycleSec, pickDaily, canRounds, snapLength, stepLength } from './engine.js';
import * as A from './audio.js';

// ===========================================================================
// Storage (everything lives on this device)
// ===========================================================================
const KEYS = { settings: 'stillwell.settings', routines: 'stillwell.routines', log: 'stillwell.log' };
const load = (k, d) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; }
};
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const DEFAULT_SETTINGS = {
  voiceURI: null, rate: 0.85, voiceVol: 1, bellVol: 0.8, ambVol: 0.4, natureVol: 0.6,
  breathCues: 'count-then-words', intervalMin: 0, music: 'pads', nature: 'birds', keepAwake: true,
  reminderTime: '07:00', reminderMin: 15, voiceV: 2, flowV: 6,
};
let settings = { ...DEFAULT_SETTINGS, ...load(KEYS.settings, {}) };
// v2 adds recorded natural voices: move everyone onto them once.
if (settings.voiceV !== 2) settings = { ...settings, voiceURI: null, voiceV: 2 };
// v3: counted breathing and background music on by default
if (!(settings.flowV >= 3)) {
  const nature = { rain: 'rain', ocean: 'waves' }[settings.ambience] || 'none';
  settings = { ...settings, music: 'pads', nature, flowV: 3 };
  delete settings.ambience;
}
// v5: forest birds as the nature sound for everyone (can be turned off in Settings)
if (settings.flowV < 5) settings = { ...settings, nature: 'birds', flowV: 5 };
// v6: no pings; count the first round, then say the phase word at each change
if (settings.flowV < 6) settings = { ...settings, breathCues: settings.breathCues === 'count' ? 'count' : 'count-then-words', flowV: 6 };
save(KEYS.settings, settings);
const bgOf = (o) => ({ music: o.music, nature: o.nature });
let routines = load(KEYS.routines, []);
let log = load(KEYS.log, []);

function saveSettings() { save(KEYS.settings, settings); syncAudioSettings(); }
function saveRoutines() { save(KEYS.routines, routines); }
function saveLog() { save(KEYS.log, log); }
function syncAudioSettings() {
  Object.assign(A.audioSettings, {
    bellVol: settings.bellVol, ambVol: settings.ambVol, natureVol: settings.natureVol, voiceVol: settings.voiceVol,
    rate: settings.rate, voiceURI: settings.voiceURI,
  });
  A.applyVolumes();
}
syncAudioSettings();

// ===========================================================================
// Helpers
// ===========================================================================
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtMin = (m) => (m < 1 ? `${Math.round(m * 60)} sec` : `${Math.round(m * 10) / 10} min`);
const fmtClock = (sec) => {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};
const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const allRoutines = () => [...routines, ...PRESETS.map((p) => ({ ...p, builtIn: true }))];
const findRoutine = (id) => allRoutines().find((r) => r.id === id);

function stripHTML(blocks, { target = 0, cls = '' } = {}) {
  const total = totalMinutes(blocks);
  const span = Math.max(total, target) || 1;
  const segs = blocks
    .map((b) => {
      const v = VARIANT_BY_ID[b.v];
      return v ? `<span class="seg ${v.cat}" style="flex:${b.min / span} 1 0" title="${esc(v.name)}, ${fmtMin(b.min)}"></span>` : '';
    })
    .join('');
  const gap = target > total ? `<span class="gap" style="flex:${(target - total) / span} 1 0"></span>` : '';
  return `<div class="strip ${cls} ${target && total > target ? 'over' : ''}" aria-hidden="true">${segs}${gap}</div>`;
}

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>',
  skip: '<svg viewBox="0 0 24 24"><path d="M5 5v14l10-7zM17 5h2.5v14H17z"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  more: '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  ear: '<svg viewBox="0 0 24 24"><path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0"/></svg>',
  wifiOff: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M14 10.3A10 10 0 0 1 19 13M2 9.5a15 15 0 0 1 4.5-2.8M10.5 5.1A15 15 0 0 1 22 9.5"/><circle cx="12" cy="20" r="1"/></svg>',
};

const MOODS = [
  { v: 1, label: 'Tense', mouth: 'M8.5 16.5q3.5-3 7 0' },
  { v: 2, label: 'Restless', mouth: 'M8.5 16h7' },
  { v: 3, label: 'Okay', mouth: 'M8.5 15.5q3.5 1.2 7 0' },
  { v: 4, label: 'Calm', mouth: 'M8.5 15q3.5 3 7 0' },
  { v: 5, label: 'Peaceful', mouth: 'M8 14.5q4 4.5 8 0' },
];
const moodFace = (m) => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="9" cy="10" r=".6" fill="currentColor"/><circle cx="15" cy="10" r=".6" fill="currentColor"/><path d="${m.mouth}"/></svg>`;

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 2600);
}

// ===========================================================================
// Router
// ===========================================================================
const routes = { today: renderToday, build: renderBuild, sessions: renderSessions, log: renderLog, settings: renderSettings };
function currentRoute() {
  const [, name = 'today', arg] = location.hash.split('/');
  return { name: routes[name] ? name : 'today', arg };
}
function render() {
  const { name, arg } = currentRoute();
  document.querySelectorAll('.tabs a').forEach((a) => (a.dataset.tab === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  routes[name](arg);
}
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

// ===========================================================================
// Stats
// ===========================================================================
const startOfWeek = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const minLevel = (m) => (m <= 0 ? 0 : m < 5 ? 1 : m < 10 ? 2 : m < 20 ? 3 : 4);
const WEEK_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
// "7 h 26 min" for long totals, "12 min" or "40 sec" for short ones
const fmtLong = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${Math.round(m % 60) ? ` ${Math.round(m % 60)} min` : ''}` : fmtMin(Math.round(m * 10) / 10));

function stats() {
  const days = new Map();
  log.forEach((e) => {
    const k = dayKey(e.start);
    days.set(k, (days.get(k) || 0) + e.actualSec / 60);
  });
  let streak = 0;
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
  // longest run of days in a row, ever
  let longest = 0, run = 0, prev = null;
  [...days.keys()].sort().forEach((k) => {
    const t = new Date(k + 'T12:00');
    run = prev && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run); prev = t;
  });
  // this week runs from Monday, so it matches the week bars in the log
  const wk = startOfWeek();
  const week = [...Array(7)].map((_, i) => days.get(dayKey(addDays(wk, i))) || 0);
  const lastWeek = [...Array(7)].map((_, i) => days.get(dayKey(addDays(wk, i - 7))) || 0);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const totalMin = log.reduce((a, e) => a + e.actualSec / 60, 0);
  return {
    days, streak, longest, week, weekMin: Math.round(sum(week)), lastWeekMin: Math.round(sum(lastWeek)),
    weekDays: week.filter((m) => m > 0).length, totalMin, sessions: log.length, today: days.has(dayKey(new Date())),
  };
}

// when each saved or ready-made session was last played
function lastPlayed() {
  const out = new Map();
  log.forEach((e) => { if (e.routineId && !(out.get(e.routineId) > e.start)) out.set(e.routineId, e.start); });
  return out;
}

// ===========================================================================
// Today
// ===========================================================================
function renderToday() {
  const h = new Date().getHours();
  const hello = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const part = partOfDay();
  const s = stats();
  let line;
  if (!log.length) line = 'Start small. One minute counts.';
  else if (s.streak > 1) line = `${s.streak} days in a row`;
  else if (s.today) line = 'You have sat today';
  else if (s.weekMin) line = `${fmtLong(s.weekMin)} this week`;
  else line = 'A good moment to pause';
  const todayIdx = (new Date().getDay() + 6) % 7;
  const week = log.length ? `
    <a class="weekline" href="#/log" aria-label="${esc(line)}. ${s.weekDays} of 7 days this week. Open your log.">
      <span class="wdots" aria-hidden="true">${s.week.map((m, i) => `<i class="${m > 0 ? 'on' : ''} ${i === todayIdx ? 'now' : ''} ${i > todayIdx ? 'later' : ''}"></i>`).join('')}</span>
      <span>${esc(line)}</span>
    </a>` : `<p class="streakline">${esc(line)}</p>`;

  // your sessions, the most recently played first
  const used = lastPlayed();
  const mine = [...routines].sort((a, b) => (used.get(b.id) || '').localeCompare(used.get(a.id) || '')).slice(0, 3);
  // ready-made sessions that suit this time of day
  const fits = PRESETS.filter((p) => !p.tod || p.tod.includes(part));
  const suggested = [...fits.filter((p) => p.tod), ...fits.filter((p) => !p.tod)].slice(0, 3);
  const when = { morning: 'this morning', day: 'this afternoon', evening: 'this evening' }[part];

  view.innerHTML = `
    <header class="today-head">
      <h1 class="greet">${hello}</h1>
      ${week}
    </header>

    <section class="hero" aria-label="Quick one-minute meditation">
      <button class="ripple" data-action="quick" data-v="pause1" aria-label="Start a one-minute pause">
        <span class="label"><span class="big">One minute</span><span class="sub">Tap to begin</span></span>
      </button>
      <div class="quickpick" role="group" aria-label="Other one-minute practices">
        ${QUICK.filter((q) => q.v !== 'pause1').map((q) => `<button class="chip" data-action="quick" data-v="${q.v}"><span class="dot ${VARIANT_BY_ID[q.v].cat}"></span>${q.label}</button>`).join('')}
      </div>
    </section>

    ${mine.length ? `
      <div class="sec-head"><h2>Your sessions</h2>${routines.length > 3 ? `<a href="#/sessions" class="link">All ${routines.length}</a>` : ''}</div>
      <div class="routines">${mine.map((r) => routineRow(r, { used })).join('')}</div>` : ''}

    <div class="sec-head"><h2>For ${when}</h2><a href="#/sessions" class="link">All ready-made</a></div>
    <div class="routines">${suggested.map((p) => routineRow({ ...p, builtIn: true }, { used })).join('')}</div>

    ${mine.length ? '' : `
      <div class="invite">
        <p><b>Make it yours.</b> Combine breathing, body scan, sounds, mindfulness and affirmations to fit the time you have.</p>
        <a class="btn sm" href="#/build">Build a session</a>
      </div>`}
  `;
}

// Small tags for practices and sessions that suit a time of day.
function todTags(tod) {
  if (!tod || !tod.length) return '';
  return `<span class="sr-only">, suits </span><span class="tod-tags">${tod.map((t) => `<span class="tod tod-${t}">${TIME_OF_DAY[t]}</span>`).join('<span class="sr-only"> or </span>')}</span>`;
}

// "today", "yesterday", "3 days ago", or a date
function ago(iso) {
  const d = new Date(iso); d.setHours(0, 0, 0, 0);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((t - d) / 864e5);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 7) return `${n} days ago`;
  return `on ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}

// One session in a list. Tap it (or the dots) for details and actions; the round button starts it.
function routineRow(r, { used = lastPlayed() } = {}) {
  const total = totalMinutes(r.blocks);
  const played = used.get(r.id);
  const meta = r.builtIn && r.note
    ? `${fmtMin(total)}. ${r.note}`
    : `${fmtMin(total)}, ${plural(r.blocks.length, 'practice')}.${played ? ` Played ${ago(played)}.` : ''}`;
  return `
    <div class="routine">
      <div class="r-main" data-action="open-routine" data-id="${r.id}">
        <h3>${esc(r.name)}${todTags(r.tod)}</h3>
        <p class="meta">${esc(meta)}</p>
      </div>
      <div class="actions">
        <button class="icon-btn" data-action="open-routine" data-id="${r.id}" aria-label="More for ${esc(r.name)}">${ICON.more}</button>
        <button class="play" data-action="prestart" data-id="${r.id}" aria-label="Start ${esc(r.name)}">${ICON.play}</button>
      </div>
      ${stripHTML(r.blocks)}
    </div>`;
}

// A session in full, with everything you can do to it.
function openRoutine(id) {
  const r = findRoutine(id);
  if (!r) return;
  const played = lastPlayed().get(r.id);
  const total = totalMinutes(r.blocks);
  openSheet(`
    <h2>${esc(r.name)}${todTags(r.tod)}</h2>
    <p class="muted">${esc(r.builtIn && r.note ? `${fmtMin(total)}. ${r.note}` : `${fmtMin(total)}, ${plural(r.blocks.length, 'practice')}.${played ? ` Last played ${ago(played)}.` : ' Not played yet.'}`)}</p>
    <div class="stack">
      ${stripHTML(r.blocks, { cls: 'tall' })}
      <ul class="practice-list">${r.blocks.map((b, i) => { const v = VARIANT_BY_ID[b.v]; if (!v) return ''; const name = v.surprise ? `${v.name} (now: ${pickDaily(b, i).name})` : v.name; return `<li><span class="dot ${v.cat}"></span><span>${esc(name)}</span><span class="muted">${blockLen(b)}</span></li>`; }).join('')}</ul>
      <p class="muted small">${esc(soundSummary(r.sound))}</p>
    </div>
    <div class="sheet-actions">
      <button class="btn block" data-action="prestart" data-id="${r.id}">Start</button>
      <div class="row">
        ${r.builtIn ? '' : `<button class="btn quiet sm" data-action="edit" data-id="${r.id}">Edit</button>`}
        <button class="btn quiet sm" data-action="dup" data-id="${r.id}">Edit a copy</button>
        ${r.builtIn ? '' : `<button class="btn danger sm" data-action="del" data-id="${r.id}">Delete</button>`}
      </div>
    </div>`);
}

// ===========================================================================
// Build
// ===========================================================================
let draft = null;
let buildCat = 'breath';
function newDraft() { return { id: null, name: '', target: 15, blocks: [], sound: {} }; }

// ---------------------------------------------------------------------------
// Sound for one session: its own voice, music and nature sound, or 'default'
// to follow Settings. Saved with the session; the start screen can change
// them for a single run.
// ---------------------------------------------------------------------------
const SAME = 'default';
function soundOf(routine) {
  const s = (routine && routine.sound) || {};
  const pick = (k, fallback) => (s[k] && s[k] !== SAME ? s[k] : fallback);
  return { voice: pick('voice', settings.voiceURI), music: pick('music', settings.music), nature: pick('nature', settings.nature) };
}
function soundOptions(kind) {
  if (kind === 'voice') return A.naturalVoices().map((v) => [`natural:${v.id}`, v.label]);
  return A.backgroundOptions(kind);
}
function settingsLabel(kind) {
  if (kind === 'voice') { const n = A.naturalVoice(); return n ? n.label : 'device voice'; }
  const o = A.backgroundOptions(kind).find(([v]) => v === settings[kind]);
  return o ? o[1] : 'None';
}
// withSame: first option follows Settings (used in Build)
function soundSelect(kind, current, withSame) {
  const opts = soundOptions(kind);
  if (withSame) opts.unshift([SAME, `Same as Settings (${settingsLabel(kind)})`]);
  const sel = opts.some(([v]) => v === current) ? current : opts[0] && opts[0][0];
  return opts.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
}

function soundLabel(kind, value) {
  if (!value || value === SAME) return null;
  const o = soundOptions(kind).find(([v]) => v === value);
  return o ? o[1] : null;
}
// "Sound: Deep male voice, soft piano, rain." or "Sound as in Settings."
function soundSummary(sound = {}) {
  const kinds = ['voice', 'music', 'nature'];
  if (!kinds.some((k) => soundLabel(k, sound[k]))) return 'Sound as in Settings.';
  const [v, m, n] = kinds.map((k) => soundLabel(k, sound[k]) || settingsLabel(k));
  const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  return `Sound: ${v}, ${m === 'None' ? 'no music' : lc(m)}, ${n === 'None' ? 'no nature sounds' : lc(n)}.`;
}

function renderBuild(arg) {
  if (arg && (!draft || draft.id !== arg)) {
    const r = routines.find((x) => x.id === arg);
    if (r) draft = { id: r.id, name: r.name, target: r.target || totalMinutes(r.blocks), blocks: r.blocks.map((b) => ({ ...b })), sound: { ...(r.sound || {}) } };
  }
  if (!draft) draft = newDraft();
  const total = totalMinutes(draft.blocks);
  const diff = total - draft.target;
  const status = !draft.blocks.length
    ? 'Add practices below to fill your time.'
    : diff === 0 ? 'Right on time.'
    : diff < 0 ? `${fmtMin(-diff)} left to plan.`
    : `${fmtMin(diff)} over your target.`;

  const targets = [5, 10, 15, 20, 30, 45];
  const custom = !targets.includes(draft.target);
  const snd = draft.sound || {};
  view.innerHTML = `
    <input class="name-input" id="d-name" placeholder="Name this session" value="${esc(draft.name)}" maxlength="60" aria-label="Session name">
    <p class="muted small" style="margin-top:6px">${draft.id ? 'Editing a saved session.' : 'Pick a length, then add practices in the order you want them.'}</p>

    <section class="planner" aria-label="Session plan">
      <div class="plan-top">
        <p class="total"><b>${fmtMin(total)}</b> of ${fmtMin(draft.target)}</p>
        <span class="plan-status ${diff > 0 ? 'over' : ''}">${status}</span>
      </div>
      <div class="scroll-row targets" role="group" aria-label="Target length">
        ${targets.map((t) => `<button class="chip" data-action="target" data-t="${t}" aria-pressed="${draft.target === t}">${t} min</button>`).join('')}
        <label class="chip other" ${custom ? 'aria-pressed="true"' : ''}>
          <input id="d-target" type="number" inputmode="numeric" min="1" max="120" value="${custom ? draft.target : ''}" placeholder="Other" aria-label="Custom length in minutes"> min
        </label>
      </div>
      ${stripHTML(draft.blocks, { target: draft.target, cls: 'tall' })}

      ${draft.blocks.length ? `<div class="blocks">${draft.blocks.map(blockRow).join('')}</div>` : '<p class="plan-empty">Add practices from the list below, or let the app suggest a mix for this length.</p>'}

      <div class="plan-actions">
        <button class="btn quiet sm" data-action="suggest">${draft.blocks.length ? 'Suggest instead' : 'Suggest a mix'}</button>
        ${draft.blocks.length && diff ? `<button class="btn quiet sm" data-action="fit">Fit to ${draft.target} min</button>` : ''}
        ${draft.blocks.length ? '<button class="link" data-action="clear">Clear all</button>' : ''}
      </div>
    </section>

    <details class="sound-box" ${draft.soundOpen ? 'open' : ''}>
      <summary><span class="lbl">Sound for this session</span><span class="sum">${esc(soundSummary(snd).replace(/^Sound: /, ''))}</span></summary>
      <div class="sound-pick">
        <div class="field"><label class="lbl" for="d-voice">Voice</label><select id="d-voice" class="input" data-snd="voice">${soundSelect('voice', snd.voice, true)}</select></div>
        <div class="two-col">
          <div class="field"><label class="lbl" for="d-music">Music</label><select id="d-music" class="input" data-snd="music">${soundSelect('music', snd.music, true)}</select></div>
          <div class="field"><label class="lbl" for="d-nature">Nature sounds</label><select id="d-nature" class="input" data-snd="nature">${soundSelect('nature', snd.nature, true)}</select></div>
        </div>
        <p class="muted small">Saved with this session. The start screen can still change them for one run.</p>
      </div>
    </details>

    <h2>Add a practice</h2>
    <div class="scroll-row cat-tabs" role="tablist" aria-label="Practice type">
      ${CATEGORY_ORDER.map((c) => `<button class="chip" role="tab" data-action="cat" data-c="${c}" aria-pressed="${buildCat === c}" aria-selected="${buildCat === c}"><span class="dot ${c}"></span>${CATEGORIES[c].name}</button>`).join('')}
    </div>
    <p class="muted small cat-blurb">${esc(CATEGORIES[buildCat].blurb || '')}</p>
    <div class="variants">
      ${[SURPRISE[buildCat], ...VARIANTS.filter((v) => v.cat === buildCat)].map(variantRow).join('')}
    </div>

    <div class="bar-bottom">
      <button class="btn quiet" data-action="save-draft" ${draft.blocks.length ? '' : 'disabled'}>${draft.id ? 'Save changes' : 'Save session'}</button>
      <button class="btn" data-action="start-draft" ${draft.blocks.length ? '' : 'disabled'}>Start</button>
    </div>
  `;
  $('.sound-box').addEventListener('toggle', (e) => (draft.soundOpen = e.target.open));
  // keep the chosen length and practice type in view in their scrolling rows
  // (sideways only, so the page itself never jumps)
  view.querySelectorAll('.scroll-row [aria-pressed="true"]').forEach((el) => {
    const row = el.parentElement;
    row.scrollLeft = el.offsetLeft - row.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
  });
  $('#d-name').addEventListener('input', (e) => (draft.name = e.target.value));
  view.querySelectorAll('select[data-snd]').forEach((el) => el.addEventListener('change', () => {
    draft.sound = { ...(draft.sound || {}), [el.dataset.snd]: el.value };
    $('.sound-box .sum').textContent = soundSummary(draft.sound).replace(/^Sound: /, '');
  }));
  $('#d-target').addEventListener('change', (e) => {
    const n = clamp(parseInt(e.target.value, 10) || 0, 1, 120);
    if (n) { draft.target = n; renderBuild(); }
  });
}

// how a practice is shown in lists: "2 min", or "10 rounds" for breathing by rounds
const blockLen = (b) => (isRounds(b) ? plural(b.rounds, 'round') : fmtMin(b.min));

function blockRow(b, i) {
  const v = VARIANT_BY_ID[b.v];
  const [lo, hi] = v.range;
  const byRounds = isRounds(b);
  const unit = canRounds(v)
    ? `<div class="unit-seg" role="group" aria-label="Set ${esc(v.name)} by">
        <button data-action="unit" data-u="min" data-i="${i}" aria-pressed="${!byRounds}">Minutes</button>
        <button data-action="unit" data-u="rounds" data-i="${i}" aria-pressed="${byRounds}">Rounds</button>
      </div>`
    : '';
  const stepper = v.lengths && !byRounds
    ? `<div class="unit-seg lengths" role="group" aria-label="Length of ${esc(v.name)}">
        ${v.lengths.map((l) => `<button data-action="len" data-l="${l}" data-i="${i}" aria-pressed="${b.min === l}">${l} min</button>`).join('')}
      </div>`
    : byRounds
    ? `<div class="stepper" role="group" aria-label="Rounds of ${esc(v.name)}">
          <button data-action="dec" data-i="${i}" ${b.rounds <= 1 ? 'disabled' : ''} aria-label="One round less">&minus;</button>
          <output>${plural(b.rounds, 'round')}</output>
          <button data-action="inc" data-i="${i}" ${b.rounds >= maxRounds(v) ? 'disabled' : ''} aria-label="One round more">+</button>
        </div>`
    : `<div class="stepper" role="group" aria-label="Length of ${esc(v.name)}">
          <button data-action="dec" data-i="${i}" ${b.min <= lo ? 'disabled' : ''} aria-label="One minute less">&minus;</button>
          <output>${b.min} min</output>
          <button data-action="inc" data-i="${i}" ${b.min >= hi ? 'disabled' : ''} aria-label="One minute more">+</button>
        </div>`;
  const sub = v.surprise
    ? (byRounds ? `Suits the time of day, about ${fmtMin(b.min)} now` : 'A different one each day, to suit the time of day')
    : byRounds ? `${CATEGORIES[v.cat].name}, about ${fmtMin(b.min)}` : CATEGORIES[v.cat].name;
  return `
    <div class="block-row">
      <span class="dot ${v.cat}"></span>
      <div class="b-head"><div class="name">${esc(v.name)}${todTags(v.tod)}</div><div class="cat">${sub}</div></div>
      <div class="b-acts">
        <button class="icon-btn" data-action="mvup" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(v.name)} up">${ICON.up}</button>
        <button class="icon-btn" data-action="mvdown" data-i="${i}" ${i === draft.blocks.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(v.name)} down">${ICON.down}</button>
        <button class="icon-btn" data-action="rm" data-i="${i}" aria-label="Remove ${esc(v.name)}">${ICON.x}</button>
      </div>
      <div class="tools">${unit}${stepper}</div>
    </div>`;
}

function variantRow(v) {
  const [lo, hi] = v.range;
  const range = v.lengths ? `${v.lengths.slice(0, -1).join(', ')} or ${v.lengths[v.lengths.length - 1]} min`
    : lo === hi ? `${lo} min` : `${lo} to ${hi} min`;
  return `
    <div class="variant">
      <div>
        <h3>${esc(v.name)}${todTags(v.tod)}</h3>
        <p>${esc(v.blurb)}</p>
        <span class="range">${range}</span>
      </div>
      <div class="row" style="gap:4px">
        <button class="icon-btn" data-action="try" data-v="${v.id}" aria-label="Try ${esc(v.name)} on its own for ${v.def} min" title="Try on its own">${ICON.play}</button>
        <button class="btn sm" data-action="add" data-v="${v.id}">Add</button>
      </div>
    </div>`;
}

function addVariant(id) {
  const v = VARIANT_BY_ID[id];
  const [lo, hi] = v.range;
  const left = draft.target - totalMinutes(draft.blocks);
  let min = left >= lo && left < v.def ? left : v.def;
  // fixed lengths: the longest that fits what is left, else the usual one
  if (v.lengths) min = [...v.lengths].reverse().find((l) => l <= left && l <= v.def) ?? v.def;
  draft.blocks.push({ v: id, min: clamp(min, lo, hi) });
  toast(`Added ${v.name}, ${min} min`);
  renderBuild();
}

function saveDraft() {
  if (!draft.blocks.length) return null;
  const name = draft.name.trim() || `My ${Math.round(totalMinutes(draft.blocks))}-minute session`;
  const now = new Date().toISOString();
  if (draft.id) {
    const r = routines.find((x) => x.id === draft.id);
    Object.assign(r, { name, blocks: draft.blocks, target: draft.target, sound: { ...(draft.sound || {}) }, updated: now });
  } else {
    const r = { id: uid('r'), name, blocks: draft.blocks, target: draft.target, sound: { ...(draft.sound || {}) }, created: now, updated: now };
    routines.unshift(r);
    draft.id = r.id;
  }
  draft.name = name;
  saveRoutines();
  return routines.find((x) => x.id === draft.id);
}

// ===========================================================================
// Sessions
// ===========================================================================
function renderSessions() {
  const used = lastPlayed();
  // the ones you play most recently first, then the newest
  const mine = [...routines].sort((a, b) => (used.get(b.id) || '').localeCompare(used.get(a.id) || '') || (b.created || '').localeCompare(a.created || ''));
  const part = partOfDay();
  const presets = [...PRESETS.filter((p) => p.tod && p.tod.includes(part)), ...PRESETS.filter((p) => !p.tod), ...PRESETS.filter((p) => p.tod && !p.tod.includes(part))];
  view.innerHTML = `
    <div class="spread"><h1>Sessions</h1><a class="btn sm" href="#/build" data-action="new">New session</a></div>
    <div class="sec-head"><h2>Yours</h2>${routines.length ? `<span class="muted small">${plural(routines.length, 'session')}</span>` : ''}</div>
    ${mine.length ? `<div class="routines">${mine.map((r) => routineRow(r, { used })).join('')}</div>` : `
      <div class="invite">
        <p><b>No saved sessions yet.</b> Build one from scratch, or open a ready-made session below and edit a copy.</p>
        <a class="btn sm" href="#/build" data-action="new">Build a session</a>
      </div>`}
    <div class="sec-head"><h2>Ready-made</h2><span class="muted small">Suited to now first</span></div>
    <div class="routines">${presets.map((p) => routineRow({ ...p, builtIn: true }, { used })).join('')}</div>
  `;
}

// ===========================================================================
// Log
// ===========================================================================
let logMonth = null; // first day of the month the calendar shows
let logDay = null; // a day picked on the week bars or calendar, else the whole month
const longDate = (k) => {
  const d = new Date(k + 'T12:00');
  if (k === dayKey(new Date())) return 'Today';
  if (k === dayKey(Date.now() - 864e5)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
};
const monthName = (d) => d.toLocaleDateString(undefined, { month: 'long', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

function renderLog() {
  if (!log.length) {
    view.innerHTML = `
      <h1>Log</h1>
      <div class="empty" style="margin-top:22px"><p>Every session you finish is logged here, with the date, time, practices and how you felt.</p><a class="btn" href="#/today">Meditate now</a></div>`;
    return;
  }
  const s = stats();
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const todayK = dayKey(now);
  if (!logMonth) logMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const selK = logDay || todayK;

  // --- this week: one bar a day, Monday first
  const wk = startOfWeek();
  const top = Math.max(10, ...s.week); // a quiet week still shows its shape
  const diff = s.weekMin - s.lastWeekMin;
  const compare = !s.lastWeekMin ? '' : diff > 0 ? ` ${fmtLong(diff)} more than last week.` : diff < 0 ? ` ${fmtLong(-diff)} less than last week.` : ' The same as last week.';
  const streak = s.streak > 1 ? ` ${s.streak} days in a row.` : '';
  const bars = s.week.map((m, i) => {
    const d = addDays(wk, i), k = dayKey(d);
    const later = d > now;
    const name = d.toLocaleDateString(undefined, { weekday: 'long' });
    return `<button class="wbar ${k === todayK ? 'now' : ''}" data-action="log-day" data-k="${k}" ${later ? 'disabled' : ''} aria-pressed="${k === selK}" aria-label="${name}: ${m ? fmtLong(m) : 'no sessions'}">
      <span class="col"><span class="val">${k === selK && m ? Math.round(m) : ''}</span><i style="height:${m ? Math.max(5, (m / top) * 100) : 0}%"></i></span>
      <span class="wd">${WEEK_LETTERS[i]}</span>
    </button>`;
  }).join('');

  // --- the month calendar
  const y = logMonth.getFullYear(), mo = logMonth.getMonth();
  const first = new Date(y, mo, 1), daysIn = new Date(y, mo + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const firstEver = new Date(log.reduce((a, e) => (e.start < a ? e.start : a), log[0].start));
  const canPrev = first > new Date(firstEver.getFullYear(), firstEver.getMonth(), 1);
  const canNext = first < new Date(now.getFullYear(), now.getMonth(), 1);
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span></span>');
  for (let n = 1; n <= daysIn; n++) {
    const d = new Date(y, mo, n), k = dayKey(d);
    const m = s.days.get(k) || 0;
    const label = `${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}: ${m ? fmtLong(m) : 'no sessions'}`;
    cells.push(d > now
      ? `<span class="cd later">${n}</span>`
      : `<button class="cd ${k === todayK ? 'now' : ''}" data-l="${minLevel(m)}" data-action="log-day" data-k="${k}" aria-pressed="${k === logDay}" aria-label="${label}">${n}</button>`);
  }

  // --- the month's entries (or one day's), newest first
  const inMonth = log.filter((e) => { const d = new Date(e.start); return d.getFullYear() === y && d.getMonth() === mo; });
  const shown = (logDay ? log.filter((e) => dayKey(e.start) === logDay) : inMonth).sort((a, b) => b.start.localeCompare(a.start));
  const byDay = new Map();
  shown.forEach((e) => { const k = dayKey(e.start); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); });
  const monthMin = inMonth.reduce((a, e) => a + e.actualSec / 60, 0);
  const monthDays = new Set(inMonth.map((e) => dayKey(e.start))).size;
  const moodCount = new Map();
  inMonth.forEach((e) => e.mood && moodCount.set(e.mood, (moodCount.get(e.mood) || 0) + 1));
  const topMood = [...moodCount].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
  const monthLine = inMonth.length
    ? `${plural(inMonth.length, 'session')}, ${fmtLong(monthMin)}, on ${plural(monthDays, 'day')}.${topMood ? ` Afterwards you most often felt ${MOODS.find((m) => m.v === topMood[0]).label.toLowerCase()}.` : ''}`
    : `No sessions in ${monthName(logMonth)}.`;

  view.innerHTML = `
    <div class="spread"><h1>Log</h1><button class="btn quiet sm" data-action="export-csv">Export CSV</button></div>

    <section class="lg-week" aria-label="This week">
      <p class="lg-big"><b>${fmtLong(s.weekMin)}</b> this week</p>
      <p class="lg-sub">${s.weekDays ? `On ${plural(s.weekDays, 'day')}.` : 'Nothing yet this week.'}${compare}${streak}</p>
      <div class="wbars">${bars}</div>
    </section>

    <section class="lg-cal" aria-label="Calendar">
      <div class="cal-head">
        <h2>${monthName(logMonth)}</h2>
        <div class="row" style="gap:2px">
          <button class="icon-btn" data-action="log-month" data-d="-1" ${canPrev ? '' : 'disabled'} aria-label="Previous month">${ICON.left}</button>
          <button class="icon-btn" data-action="log-month" data-d="1" ${canNext ? '' : 'disabled'} aria-label="Next month">${ICON.right}</button>
        </div>
      </div>
      <p class="lg-sub">${esc(monthLine)}</p>
      <div class="cal-grid" role="group" aria-label="Days in ${monthName(logMonth)}">
        ${WEEK_LETTERS.map((l) => `<span class="wh" aria-hidden="true">${l}</span>`).join('')}
        ${cells.join('')}
      </div>
      <div class="cal-key" aria-hidden="true"><span>Minutes a day</span>
        <i data-l="1"></i>under 5 <i data-l="2"></i>5 to 9 <i data-l="3"></i>10 to 19 <i data-l="4"></i>20 or more
      </div>
    </section>

    ${logDay ? `<div class="sec-head"><h2>${esc(longDate(logDay))}</h2><button class="link" data-action="log-day" data-k="">All of ${monthName(logMonth)}</button></div>` : ''}
    ${shown.length ? [...byDay].map(([k, list]) => `
      <section class="day">${logDay ? '' : `<h3>${esc(longDate(k))}</h3>`}
        <div class="entries">${list.map(entryRow).join('')}</div>
      </section>`).join('') : `<p class="muted" style="margin-top:18px">${logDay ? 'No sessions on this day.' : ''}</p>`}

    <p class="lg-all">All time: ${plural(s.sessions, 'session')}, ${fmtLong(s.totalMin)}. Longest run: ${plural(s.longest, 'day')} in a row.</p>
  `;
}

function entryRow(e) {
  const t = new Date(e.start).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const mins = Math.round(e.actualSec / 60 * 10) / 10;
  const mood = MOODS.find((m) => m.v === e.mood);
  const practices = e.blocks.map((b) => VARIANT_BY_ID[b.v]?.name).filter(Boolean).join(', ');
  return `
    <button class="entry" data-action="open-entry" data-id="${e.id}">
      <time datetime="${e.start}">${t}</time>
      <span class="body">
        <span class="what">${esc(e.name)}</span>
        <span class="detail">${e.completed ? '' : 'Ended early. '}${esc(practices)}</span>
        ${e.note ? `<span class="note">${esc(e.note)}</span>` : ''}
      </span>
      <span class="side">
        <span class="mins">${fmtMin(mins)}</span>
        ${mood ? `<span class="face" title="${mood.label}">${moodFace(mood)}<span class="sr-only">Felt ${mood.label}</span></span>` : ''}
      </span>
    </button>`;
}

// One entry in full: change how you felt or the note, or delete it.
function openEntry(id) {
  const e = log.find((x) => x.id === id);
  if (!e) return;
  const d = new Date(e.start);
  const t = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const mins = Math.round(e.actualSec / 60 * 10) / 10;
  const len = e.completed ? fmtMin(mins) : `${fmtMin(mins)} of ${Math.round(e.plannedSec / 60)} min, ended early`;
  let mood = e.mood || null;
  openSheet(`
    <h2>${esc(e.name)}</h2>
    <p class="muted">${esc(longDate(dayKey(d)))}, ${t}. ${len}.</p>
    <div class="stack">
      ${stripHTML(e.blocks, { cls: 'tall' })}
      <ul class="practice-list">${e.blocks.map((b) => { const v = VARIANT_BY_ID[b.v]; return v ? `<li><span class="dot ${v.cat}"></span><span>${esc(v.name)}</span><span class="muted">${blockLen(b)}</span></li>` : ''; }).join('')}</ul>
      <span class="lbl">How you felt afterwards</span>
      <div class="moods" id="e-moods">${MOODS.map((m) => `<button data-mood="${m.v}" aria-pressed="${m.v === mood}">${moodFace(m)}<span>${m.label}</span></button>`).join('')}</div>
      <textarea class="input" id="e-note" placeholder="A note for your log (optional)">${esc(e.note || '')}</textarea>
    </div>
    <div class="bar">
      <button class="btn danger" id="e-del">Delete entry</button>
      <button class="btn" id="e-save">Save</button>
    </div>`,
  (sh) => {
    sh.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => {
      const v = Number(b.dataset.mood);
      mood = mood === v ? null : v; // tap again to clear
      sh.querySelectorAll('[data-mood]').forEach((x) => x.setAttribute('aria-pressed', Number(x.dataset.mood) === mood));
    }));
    $('#e-save', sh).addEventListener('click', () => {
      e.mood = mood;
      e.note = $('#e-note', sh).value.trim();
      saveLog(); closeSheet(); render(); toast('Entry updated');
    });
    $('#e-del', sh).addEventListener('click', () => {
      confirmSheet({ title: 'Delete this log entry?', body: 'This cannot be undone.', ok: 'Delete entry' }, () => {
        log = log.filter((x) => x.id !== id); saveLog(); render(); toast('Entry deleted');
      });
    });
  });
}

function exportCSV() {
  const rows = [['date', 'time', 'session', 'planned_min', 'actual_min', 'completed', 'mood', 'practices', 'note']];
  [...log].sort((a, b) => a.start.localeCompare(b.start)).forEach((e) => {
    const d = new Date(e.start);
    rows.push([
      dayKey(d), d.toTimeString().slice(0, 5), e.name, (e.plannedSec / 60).toFixed(1), (e.actualSec / 60).toFixed(1),
      e.completed ? 'yes' : 'no', MOODS.find((m) => m.v === e.mood)?.label || '',
      e.blocks.map((b) => `${VARIANT_BY_ID[b.v]?.name} (${isRounds(b) ? `${b.rounds} rounds` : `${b.min}m`})`).join('; '), e.note || '',
    ]);
  });
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  download(`stillwell-log-${dayKey(new Date())}.csv`, csv, 'text/csv');
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ===========================================================================
// Settings
// ===========================================================================
function renderSettings() {
  const voices = A.listVoices();
  const natural = A.naturalVoices();
  const nat = A.naturalVoice();
  const chosen = nat ? null : A.pickVoice();
  const segBtns = (key, opts) => `<div class="seg-ctl" role="group">${opts.map(([v, l]) => `<button data-action="set" data-k="${key}" data-val="${v}" aria-pressed="${String(settings[key]) === String(v)}">${l}</button>`).join('')}</div>`;
  const offlineReady = 'serviceWorker' in navigator && navigator.serviceWorker.controller;

  view.innerHTML = `
    <h1>Settings</h1>
    <div class="offline-note">${ICON.wifiOff}<div id="s-offline">${offlineReady ? 'Checking…' : OFFLINE_PENDING}</div></div>

    <h2>Voice</h2>
    <div class="group">
      <div class="setting">
        <label class="lbl" for="s-voice">Guide voice</label>
        <select id="s-voice" class="input">
          ${natural.length ? `<optgroup label="Natural voices, recorded">${natural.map((v) => `<option value="natural:${esc(v.id)}" ${nat && nat.id === v.id ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</optgroup>` : ''}
          ${voices.length ? `<optgroup label="Device voices">${voices.map((v) => `<option value="${esc(v.voiceURI)}" ${chosen && chosen.voiceURI === v.voiceURI ? 'selected' : ''}>${esc(v.name)}${v.name.includes('(') ? '' : ` (${esc(v.lang)})`}${v.localService ? '' : ', needs internet'}</option>`).join('')}</optgroup>` : ''}
        </select>
        <p>${nat ? 'Natural voices are recordings stored in the app, so they play the same with or without internet.' : 'Device voices are generated by your phone or computer and can sound robotic. Ones marked "needs internet" can stall on a slow connection.'}</p>
        <div><button class="btn quiet sm" data-action="test-voice">Play a sample</button></div>
      </div>
      ${nat ? '' : `<div class="setting">
        <div class="spread"><label class="lbl" for="s-rate">Speaking pace</label><span class="small muted">${settings.rate.toFixed(2)}x</span></div>
        <input id="s-rate" type="range" min="0.6" max="1.1" step="0.05" value="${settings.rate}" data-k="rate">
      </div>`}
      <div class="setting">
        <label class="lbl" for="s-vv">Voice volume</label>
        <input id="s-vv" type="range" min="0" max="1" step="0.05" value="${settings.voiceVol}" data-k="voiceVol">
      </div>
    </div>

    <h2>Sound</h2>
    <div class="group">
      <div class="setting">
        <div class="spread"><label class="lbl" for="s-bv">Bell volume</label><button class="btn ghost sm" data-action="test-bell">Ring</button></div>
        <input id="s-bv" type="range" min="0" max="1" step="0.05" value="${settings.bellVol}" data-k="bellVol">
      </div>
      <div class="setting">
        <label class="lbl" for="s-music">Music</label>
        <select id="s-music" class="input" data-bg="music">${backgroundSelect('music', settings.music)}</select>
      </div>
      <div class="setting">
        <label class="lbl" for="s-nature">Nature sounds</label>
        <select id="s-nature" class="input" data-bg="nature">${backgroundSelect('nature', settings.nature)}</select>
        <p>Music and nature sounds can play together. Both sit softly under the voice and dip a little while the guide speaks. They fade out during sound practices, so you can hear your surroundings.</p>
        <div><button class="btn quiet sm" data-action="test-amb">Listen</button></div>
      </div>
      <div class="setting">
        <label class="lbl" for="s-av">Background volume</label>
        <input id="s-av" type="range" min="0" max="1" step="0.05" value="${settings.ambVol}" data-k="ambVol">
      </div>
      <div class="setting">
        <label class="lbl" for="s-nv">Nature sounds, compared with the music</label>
        <input id="s-nv" type="range" min="0" max="1" step="0.05" value="${settings.natureVol}" data-k="natureVol">
      </div>
    </div>

    <h2>Timer</h2>
    <div class="group">
      <div class="setting">
        <label class="lbl" for="s-iv">Interval bell</label>
        <select id="s-iv" class="input" data-k="intervalMin">
          ${[[0, 'Off'], [1, 'Every minute'], [2, 'Every 2 min'], [5, 'Every 5 min'], [10, 'Every 10 min']].map(([v, l]) => `<option value="${v}" ${settings.intervalMin === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <p>A soft, higher bell during the session to bring you back.</p>
      </div>
      <div class="setting">
        <div class="spread"><div><span class="lbl">Keep screen on</span><p>Stops the phone from locking mid-session, which would pause the timer.</p></div>
        <input type="checkbox" class="switch" data-k="keepAwake" ${settings.keepAwake ? 'checked' : ''} aria-label="Keep screen on"></div>
      </div>
    </div>

    <h2>Daily reminder</h2>
    <div class="group">
      <div class="setting">
        <div class="row">
          <div class="field" style="flex:1"><label for="s-rt">Time</label><input id="s-rt" class="input" type="time" value="${settings.reminderTime}" data-k="reminderTime"></div>
          <div class="field" style="flex:1"><label for="s-rm">Block out</label>
            <select id="s-rm" class="input" data-k="reminderMin">${[5, 10, 15, 20, 30].map((m) => `<option value="${m}" ${settings.reminderMin === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></div>
        </div>
        <p>Adds a repeating daily event with an alert to your calendar app. The alert comes from your calendar, so it works even when this app is closed.</p>
        <div><button class="btn sm" data-action="ics">Add to calendar</button></div>
      </div>
    </div>

    <h2>Your data</h2>
    <div class="group">
      <div class="setting">
        <p>Everything is stored only in this browser on this device. Export a backup now and then, or to move to another device.</p>
        <div class="row wrap">
          <button class="btn quiet sm" data-action="backup">Export backup</button>
          <label class="btn quiet sm">Import backup<input type="file" accept="application/json,.json" id="s-import" hidden></label>
          <button class="btn danger sm" data-action="erase">Erase everything</button>
        </div>
      </div>
    </div>
    <p class="muted small" style="margin-top:28px">Guidance is general wellbeing practice, not medical advice. If a breathing exercise makes you dizzy, return to normal breathing.</p>
    <p class="muted small">App version ${APP_VERSION}</p>
  `;

  showOffline();
  view.querySelectorAll('select[data-bg]').forEach((el) => el.addEventListener('change', () => {
    settings[el.dataset.bg] = el.value; saveSettings();
    if (window.__ambTest) A.startBackground(bgOf(settings));
  }));
  $('#s-voice').addEventListener('change', (e) => { settings.voiceURI = e.target.value; saveSettings(); renderSettings(); });
  view.querySelectorAll('input[type="range"][data-k]').forEach((el) =>
    el.addEventListener('input', () => {
      settings[el.dataset.k] = parseFloat(el.value);
      saveSettings();
      if (el.dataset.k === 'rate') el.previousElementSibling.lastElementChild.textContent = `${settings.rate.toFixed(2)}x`;
    }));
  view.querySelectorAll('select[data-k]').forEach((el) =>
    el.addEventListener('change', () => { settings[el.dataset.k] = parseInt(el.value, 10); saveSettings(); }));
  $('#s-rt').addEventListener('change', (e) => { settings.reminderTime = e.target.value; saveSettings(); });
  view.querySelector('.switch[data-k]').addEventListener('change', (e) => { settings.keepAwake = e.target.checked; saveSettings(); });
  $('#s-import').addEventListener('change', importBackup);
}

const OFFLINE_READY = 'Ready to use offline. Sessions, voices, bells, background sounds and your log all run on this device.';
const OFFLINE_PENDING = 'Sessions run entirely on this device. Offline mode turns on after the app is opened once from a web address (not a file).';
const offlineText = (st) =>
  !st.app ? OFFLINE_PENDING
    : st.missing ? `The app works offline. Saving the voice recordings to this device: ${st.total - st.missing} of ${st.total}. Keep the app open on Wi-Fi to finish.`
      : OFFLINE_READY;
const showOffline = () => checkOffline().then((st) => { const el = $('#s-offline'); if (el) el.textContent = offlineText(st); });

// URLs of every recording, for all natural voices.
function voiceUrls() {
  const m = A.voiceManifest();
  if (!m) return [];
  const out = [new URL('voice/manifest.json', location.href).href];
  for (const [id, c] of Object.entries(m.clips)) for (const v of m.voices) if (c[v.id]) out.push(new URL(`voice/${v.id}/${id}.mp3`, location.href).href);
  for (const kind of ['music', 'nature']) {
    if (!A.backgroundTracks(kind).length) continue;
    out.push(new URL(`audio/${kind}/manifest.json`, location.href).href);
    for (const t of A.backgroundTracks(kind)) out.push(new URL(A.backgroundUrl(kind, t.id), location.href).href);
  }
  return out;
}

async function checkOffline() {
  const st = { app: false, total: 0, missing: 0 };
  try {
    if (!('caches' in window)) return st;
    const keys = await caches.keys();
    const k = keys.find((x) => /^stillwell-v\d+$/.test(x));
    st.app = !!(k && (await (await caches.open(k)).match('./js/app.js')));
    const want = voiceUrls();
    const have = new Set((await (await caches.open('stillwell-voice')).keys()).map((r) => r.url));
    st.total = want.length;
    st.missing = want.filter((u) => !have.has(u)).length;
  } catch (_) {}
  return st;
}

// Save every recording to the device, a few at a time, while online.
// When a voice is re-recorded (its rev changes) its old files are replaced.
let caching = false;
async function cacheVoices() {
  const m = A.voiceManifest();
  if (caching || !m || !('caches' in window) || !location.protocol.startsWith('http')) return;
  caching = true;
  try {
    const cache = await caches.open('stillwell-voice');
    const revs = load('stillwell.voiceRevs', {});
    for (const v of m.voices) {
      if (revs[v.id] && revs[v.id] !== v.rev) {
        for (const r of await cache.keys()) if (r.url.includes(`/voice/${v.id}/`)) await cache.delete(r);
      }
      revs[v.id] = v.rev;
    }
    save('stillwell.voiceRevs', revs);
    const have = new Set((await cache.keys()).map((r) => r.url));
    const todo = voiceUrls().filter((u) => !have.has(u) || u.endsWith('manifest.json'));
    if (!todo.length) return;
    for (let i = 0; i < todo.length; i += 6) {
      await Promise.all(todo.slice(i, i + 6).map((u) => fetch(u, { cache: 'no-cache' }).then((r) => r.ok && cache.put(u, r)).catch(() => {})));
      if (i % 60 === 0) showOffline();
    }
  } finally {
    caching = false;
    showOffline();
  }
}

function makeICS() {
  const [hh, mm] = settings.reminderTime.split(':').map(Number);
  const d = new Date(); d.setHours(hh, mm, 0, 0);
  if (d < new Date()) d.setDate(d.getDate() + 1);
  const p = (n) => String(n).padStart(2, '0');
  const local = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(hh)}${p(mm)}00`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stillwell//Meditation reminder//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:stillwell-daily-${Date.now()}@stillwell.local`, `DTSTAMP:${stamp}`,
    `DTSTART:${local}`, `DURATION:PT${settings.reminderMin}M`, 'RRULE:FREQ=DAILY',
    'SUMMARY:Meditate', 'DESCRIPTION:Time to sit. Open Stillwell and start a session.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Time to meditate', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

function exportBackup() {
  download(`stillwell-backup-${dayKey(new Date())}.json`, JSON.stringify({ app: 'stillwell', version: 1, exported: new Date().toISOString(), settings, routines, log }, null, 2), 'application/json');
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  file.text().then((txt) => {
    try {
      const data = JSON.parse(txt);
      if (data.app !== 'stillwell') throw new Error('not a backup');
      const ids = new Set(routines.map((r) => r.id));
      (data.routines || []).forEach((r) => !ids.has(r.id) && routines.push(r));
      const lids = new Set(log.map((x) => x.id));
      (data.log || []).forEach((x) => !lids.has(x.id) && log.push(x));
      saveRoutines(); saveLog();
      toast(`Imported ${plural((data.routines || []).length, 'session')} and ${plural((data.log || []).length, 'log entry')}`.replace('entrys', 'entries'));
      render();
    } catch (_) {
      toast('That file is not a Stillwell backup. Choose a file made with Export backup.');
    }
  });
}

// ===========================================================================
// Sheets
// ===========================================================================
function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="scrim" data-action="close-sheet"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  const sheet = $('.sheet', root);
  onMount && onMount(sheet);
  const first = sheet.querySelector('button, input, textarea');
  first && first.focus({ preventScroll: true });
}
function closeSheet() { $('#sheet-root').innerHTML = ''; }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#sheet-root').innerHTML) closeSheet(); });

function confirmSheet({ title, body, ok, danger = true }, fn) {
  openSheet(`<h2>${esc(title)}</h2><p class="muted">${esc(body)}</p>
    <div class="bar"><button class="btn quiet" data-action="close-sheet">Cancel</button><button class="btn ${danger ? 'danger' : ''}" id="cf-ok">${esc(ok)}</button></div>`,
  (s) => $('#cf-ok', s).addEventListener('click', () => { closeSheet(); fn(); }));
}

function backgroundSelect(kind, current) {
  const opts = A.backgroundOptions(kind);
  const sel = opts.some(([v]) => v === current) ? current : 'none';
  return opts.map(([v, l]) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
}

function prestart(routine) {
  const snd = soundOf(routine);
  const total = totalMinutes(routine.blocks);
  const draw = (s) => {
    s.innerHTML = `
      <h2>${esc(routine.name)}</h2>
      <p class="muted">${fmtMin(total)}, ${plural(routine.blocks.length, 'practice')}</p>
      <div style="margin-top:14px">${stripHTML(routine.blocks, { cls: 'tall' })}</div>
      <div class="stack">
        ${routine.blocks.map((b, i) => { const v = VARIANT_BY_ID[b.v]; const name = v.surprise ? `${v.name}: now, ${pickDaily(b, i).name}` : v.name; return `<div class="row"><span class="dot ${v.cat}"></span><span style="flex:1">${esc(name)}</span><span class="muted small">${blockLen(b)}</span></div>`; }).join('')}
      </div>
      <div class="stack" style="margin-top:22px">
        ${A.naturalVoices().length ? `<div class="field"><label class="lbl" for="ps-voice">Voice</label><select id="ps-voice" class="input" data-bg="voice">${soundSelect('voice', snd.voice)}</select></div>` : ''}
        <div class="two-col">
          <div class="field"><label class="lbl" for="ps-music">Music</label><select id="ps-music" class="input" data-bg="music">${soundSelect('music', snd.music)}</select></div>
          <div class="field"><label class="lbl" for="ps-nature">Nature sounds</label><select id="ps-nature" class="input" data-bg="nature">${soundSelect('nature', snd.nature)}</select></div>
        </div>
      </div>
      <p class="muted small" style="margin-top:14px">Find a comfortable seat. Headphones help. Keep the screen on and the app open.</p>
      <div class="bar"><button class="btn quiet" data-action="close-sheet">Not now</button><button class="btn" id="begin">Begin</button></div>`;
    s.querySelectorAll('select[data-bg]').forEach((el) => el.addEventListener('change', () => { snd[el.dataset.bg] = el.value; }));
    $('#begin', s).addEventListener('click', () => { closeSheet(); startSession(routine, { bg: { music: snd.music, nature: snd.nature }, voice: snd.voice }); });
  };
  openSheet('', draw);
}

// ===========================================================================
// Player
// ===========================================================================
// keep in step with VERSION in sw.js
const APP_VERSION = 17;
const P = { on: false };
let updateReady = false;
const playerEl = $('#player');

function startSession(routine, { bg = bgOf(settings), voice = null } = {}) {
  A.unlockAudio();
  syncAudioSettings();
  // this session's own voice (Settings are restored when it ends)
  if (voice) A.audioSettings.voiceURI = voice;
  setSpeechLengths(A.recordedLength);
  const tl = buildTimeline(routine.blocks, { rate: settings.rate, breathCues: settings.breathCues, intervalMin: settings.intervalMin });
  Object.assign(P, {
    on: true, routine, tl, idx: 0, elapsed: 0, since: performance.now(), paused: false,
    block: -1, phase: null, caption: '', lastSpoken: null, bg, startedAt: new Date().toISOString(), endArmed: false,
  });
  playerEl.innerHTML = `
    <div class="top"><b>${esc(routine.name)}</b><span class="remaining" id="p-rem">${fmtClock(tl.total)}</span></div>
    <div class="stage">
      <div class="orb-wrap idle" id="p-orbwrap">
        <div class="orb-track"></div>
        <div class="orb" id="p-orb"></div>
        <div class="orb-text"><span class="phase" id="p-phase"></span><span class="count" id="p-count"></span><span class="round" id="p-round"></span></div>
      </div>
      <p class="caption" id="p-cap"></p>
    </div>
    <div class="bottom">
      <div class="now"><b id="p-block"></b><span id="p-blockleft"></span></div>
      <div class="ptrack">${stripHTML(routine.blocks)}<div class="fill" id="p-fill">${stripHTML(routine.blocks)}</div></div>
      <div class="controls">
        <button data-action="p-end" id="p-end"><span class="ctl-ico">${ICON.stop}</span><span>End</span></button>
        <button class="main" data-action="p-toggle" id="p-toggle" aria-label="Pause"><span class="ctl-ico">${ICON.pause}</span></button>
        <button data-action="p-skip"><span class="ctl-ico">${ICON.skip}</span><span>Skip</span></button>
      </div>
    </div>`;
  playerEl.hidden = false;
  document.body.style.overflow = 'hidden';
  clearTimeout(window.__ambTest); window.__ambTest = null;
  A.startBackground(bg);
  wake(true);
  clearInterval(P.timer);
  P.timer = setInterval(tick, 200);
  tick();
}

const elapsedNow = () => P.elapsed + (P.paused ? 0 : (performance.now() - P.since) / 1000);

function tick() {
  if (!P.on) return;
  const e = elapsedNow();
  const ev = P.tl.events;
  while (P.idx < ev.length && ev[P.idx].at <= e) {
    fire(ev[P.idx], e - ev[P.idx].at);
    P.idx++;
  }
  // load the next few recorded lines a little before they are due
  for (let i = P.idx; i < ev.length && ev[i].at < e + 12; i++) if (ev[i].type === 'speak') A.prepareSpeech(ev[i].text);
  // UI
  const total = P.tl.total;
  $('#p-rem').textContent = `${fmtClock(total - e)} left`;
  $('#p-fill').style.clipPath = `inset(0 ${100 - Math.min(100, (e / total) * 100)}% 0 0)`;
  const b = P.tl.blocks[P.block];
  if (b) $('#p-blockleft').textContent = `${fmtClock(b.end - e)}`;
  if (P.phase && P.phase.p !== 'free') {
    // count up with the voice: 1, 2, 3, 4
    const n = P.phase.n || Math.round(P.phase.s);
    const k = Math.min(n, Math.floor(((e - P.phase.at) / P.phase.s) * n) + 1);
    $('#p-count').textContent = n > 1 ? k : '';
  }
  A.voiceDuck(A.isSpeaking());
  if (e >= total + 0.5) finish(true);
}

function fire(ev, late) {
  switch (ev.type) {
    case 'block': {
      P.block = ev.index;
      const b = P.tl.blocks[ev.index];
      playerEl.dataset.cat = b.cat;
      $('#p-block').textContent = b.name;
      A.duckAmbience(b.cat === 'sound');
      if (b.cat !== 'breath') setIdle();
      break;
    }
    case 'bell':
      if (late < 3) A.bell(ev.kind);
      break;
    case 'phase':
      setPhase(ev, late);
      break;
    case 'caption':
      setCaption(ev.text);
      break;
    case 'speak':
      if (!ev.cue) setCaption(ev.text);
      if (late < 6) {
        // a count that would overlap the voice is simply left out: never a second sound
        if (!(ev.cue && A.isSpeaking())) A.speak(ev.text);
        P.lastSpoken = { text: ev.text, at: ev.at };
      }
      break;
  }
}
const lastPhaseKind = () => (P.phase ? P.phase.p : 'in');

const SCALE = { in: 0.92, in2: 1, hold: null, 'hold-empty': null, out: 0.5, rest: null, free: 0.52 };
function setPhase(ev, late = 0) {
  if (ev.cycle === 0 && ev === firstPhaseOfBlock(ev)) setCaption('');
  P.phase = ev;
  const wrap = $('#p-orbwrap'), orb = $('#p-orb');
  if (ev.p === 'free') { setIdle(); return; }
  wrap.classList.remove('idle');
  const target = SCALE[ev.p];
  if (target != null) {
    orb.style.transitionDuration = `${Math.max(0.2, ev.s - late)}s`;
    orb.style.transform = `scale(${target})`;
  }
  $('#p-phase').textContent = ev.label;
  // which round you are on; "of 6" when the practice is set by rounds
  $('#p-round').textContent = `Round ${ev.cycle + 1}${ev.of ? ` of ${ev.of}` : ''}`;
}
function firstPhaseOfBlock(ev) {
  return P.tl.events.find((x) => x.type === 'phase' && x.block === ev.block);
}
function setIdle() {
  P.phase = null;
  const wrap = $('#p-orbwrap'), orb = $('#p-orb');
  if (!wrap) return;
  orb.style.transitionDuration = '1.5s';
  orb.style.transform = '';
  wrap.classList.add('idle');
  $('#p-phase').textContent = '';
  $('#p-count').textContent = '';
  $('#p-round').textContent = '';
}

function setCaption(text) {
  if (text === P.caption) return;
  P.caption = text;
  const cap = $('#p-cap');
  cap.classList.add('fade');
  setTimeout(() => { cap.textContent = text; cap.classList.remove('fade'); }, 450);
}

function togglePause() {
  if (!P.on) return;
  const btn = $('#p-toggle');
  if (!P.paused) {
    P.elapsed = elapsedNow();
    P.paused = true;
    // a recorded line freezes with the audio clock and carries on after
    if (!A.speechKeepsPlace()) A.stopSpeech();
    A.suspendAudio();
    const orb = $('#p-orb');
    orb.style.transform = getComputedStyle(orb).transform;
    orb.style.transitionDuration = '0s';
    btn.innerHTML = `<span class="ctl-ico">${ICON.play}</span>`;
    btn.setAttribute('aria-label', 'Resume');
    setCaption('Paused. Take your time.');
  } else {
    P.paused = false;
    P.since = performance.now();
    A.resumeAudio();
    const e = elapsedNow();
    if (P.phase) setPhase(P.phase, e - P.phase.at);
    if (!A.speechKeepsPlace() && P.lastSpoken && e - P.lastSpoken.at < 12) A.speak(P.lastSpoken.text);
    if (P.lastSpoken) setCaption(P.lastSpoken.text);
    btn.innerHTML = `<span class="ctl-ico">${ICON.pause}</span>`;
    btn.setAttribute('aria-label', 'Pause');
  }
}

function skipBlock() {
  if (!P.on) return;
  const next = P.tl.blocks[P.block + 1];
  const to = next ? next.start : Math.max(elapsedNow(), P.tl.total - 12);
  A.stopSpeech();
  P.elapsed = to;
  P.since = performance.now();
  while (P.idx < P.tl.events.length && P.tl.events[P.idx].at < to) {
    const ev = P.tl.events[P.idx];
    if (ev.type === 'block') fire(ev, 99);
    P.idx++;
  }
  if (P.paused) togglePause();
  tick();
}

function armEnd() {
  if (!P.on) return;
  const btn = $('#p-end');
  if (P.endArmed) return finish(false);
  P.endArmed = true;
  btn.lastElementChild.textContent = 'Tap again';
  setTimeout(() => { if (P.on) { P.endArmed = false; btn.lastElementChild.textContent = 'End'; } }, 3000);
}

function finish(completed) {
  if (!P.on) return;
  const actual = Math.min(elapsedNow(), P.tl.total);
  P.on = false;
  clearInterval(P.timer);
  syncAudioSettings(); // back to the voice chosen in Settings
  if (!completed) { A.stopSpeech(); A.bell('transition'); }
  A.stopAmbience(completed ? (P.tl.fadeOut ? 40 : 6) : 2); // a sleep ending fades out slowly
  wake(false);

  if (actual < 20) {
    closePlayer();
    toast('Session ended before 20 seconds, so it was not logged.');
    return;
  }
  const entry = {
    id: uid('l'), start: P.startedAt, end: new Date().toISOString(), name: P.routine.name,
    routineId: P.routine.id || null, // what was actually played: a surprise block is logged as the practice it became
    blocks: P.tl.blocks.map((b) => (b.rounds ? { v: b.v, min: Math.round(b.min * 10) / 10, rounds: b.rounds } : { v: b.v, min: b.min })),
    plannedSec: P.tl.total, actualSec: Math.round(actual), completed,
  };
  log.push(entry);
  saveLog();

  playerEl.innerHTML = `
    <div class="top"><b>${esc(P.routine.name)}</b><span></span></div>
    <div class="stage">
      <div class="done">
        <h1>${completed ? 'Well done.' : 'Session ended.'}</h1>
        <p class="muted" style="color:#93A39A">${completed ? `You meditated for ${fmtMin(Math.round(actual / 6) / 10)}.` : `You sat for ${fmtClock(actual)}. That still counts.`} It's saved in your log.</p>
      </div>
      <div style="width:100%;max-width:440px;display:grid;gap:14px">
        <span class="lbl" style="color:var(--night-text);text-align:center">How do you feel now?</span>
        <div class="moods" id="p-moods">${MOODS.map((m) => `<button data-mood="${m.v}" aria-pressed="false" style="color:var(--night-text);border-color:#33413C">${moodFace(m)}<span>${m.label}</span></button>`).join('')}</div>
        <textarea class="input" id="p-note" placeholder="A note for your log (optional)" style="background:var(--night-2);border-color:#33413C;color:var(--night-text)"></textarea>
      </div>
    </div>
    <div class="bottom"><button class="btn block" id="p-done" style="background:var(--night-text);color:var(--night)">Save and close</button></div>`;
  let mood = null;
  playerEl.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => {
    mood = Number(b.dataset.mood);
    playerEl.querySelectorAll('[data-mood]').forEach((x) => {
      const on = x === b;
      x.setAttribute('aria-pressed', on);
      x.style.background = on ? 'var(--night-text)' : 'transparent';
      x.style.color = on ? 'var(--night)' : 'var(--night-text)';
    });
  }));
  $('#p-done').addEventListener('click', () => {
    entry.mood = mood;
    entry.note = $('#p-note').value.trim();
    saveLog();
    closePlayer();
    toast('Saved to your log');
  });
}

function closePlayer() {
  playerEl.hidden = true;
  playerEl.innerHTML = '';
  document.body.style.overflow = '';
  if (updateReady) { location.reload(); return; } // a new version arrived during the session
  render();
}

// Screen wake lock keeps timers and audio running.
let wakeLock = null;
async function wake(on) {
  try {
    if (on && settings.keepAwake && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (_) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && P.on) { wake(true); tick(); }
});

// ===========================================================================
// Event delegation
// ===========================================================================
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  const id = el.dataset.id;
  const i = Number(el.dataset.i);

  switch (a) {
    case 'close-sheet': if (e.target === el || el.tagName === 'BUTTON') closeSheet(); break;
    case 'quick': {
      const v = VARIANT_BY_ID[el.dataset.v];
      startSession({ id: null, name: `One minute: ${v.name}`, blocks: [{ v: v.id, min: 1 }] }, { bg: bgOf(settings) });
      break;
    }
    case 'prestart': { const r = findRoutine(id); closeSheet(); if (r) prestart(r); break; }
    case 'try': {
      const v = VARIANT_BY_ID[el.dataset.v];
      prestart({ id: null, name: v.name, blocks: [{ v: v.id, min: v.def }] });
      break;
    }
    // --- build
    case 'new': draft = newDraft(); break;
    case 'target': draft.target = Number(el.dataset.t); renderBuild(); break;
    case 'cat': buildCat = el.dataset.c; renderBuild(); break;
    case 'add': addVariant(el.dataset.v); break;
    case 'inc': case 'dec': {
      const b = draft.blocks[i];
      const v = VARIANT_BY_ID[b.v];
      const [lo, hi] = v.range;
      if (isRounds(b)) {
        b.rounds = clamp(b.rounds + (a === 'inc' ? 1 : -1), 1, maxRounds(v));
        b.min = roundsMinutes(pickDaily(b, i), b.rounds, settings.rate); // Surprise: today's pick
      } else if (v.lengths) b.min = stepLength(v, snapLength(v, b.min), a === 'inc' ? 1 : -1);
      else b.min = clamp(b.min + (a === 'inc' ? 1 : -1), lo, hi);
      renderBuild();
      break;
    }
    case 'len': {
      // practices with fixed lengths (body scans): 1, 3 or 5 min and so on
      draft.blocks[i].min = Number(el.dataset.l);
      renderBuild();
      break;
    }
    case 'unit': {
      // breathing can be set by minutes or by rounds
      const b = draft.blocks[i];
      const v = VARIANT_BY_ID[b.v];
      const [lo, hi] = v.range;
      if (el.dataset.u === 'rounds' && !isRounds(b)) {
        const today = pickDaily(b, i); // Surprise: today's pick sets the round length
        b.rounds = clamp(Math.round((b.min * 60 - 25) / cycleSec(today.pattern ? today : VARIANT_BY_ID.box)), 1, maxRounds(v));
        b.min = roundsMinutes(pickDaily(b, i), b.rounds, settings.rate);
      } else if (el.dataset.u === 'min' && isRounds(b)) {
        delete b.rounds;
        b.min = clamp(Math.max(1, Math.round(b.min)), lo, hi);
      }
      renderBuild();
      break;
    }
    case 'mvup': case 'mvdown': {
      const j = a === 'mvup' ? i - 1 : i + 1;
      [draft.blocks[i], draft.blocks[j]] = [draft.blocks[j], draft.blocks[i]];
      renderBuild();
      break;
    }
    case 'rm': draft.blocks.splice(i, 1); renderBuild(); break;
    case 'suggest': draft.blocks = suggestBlocks(draft.target); renderBuild(); break;
    case 'fit': draft.blocks = fitBlocks(draft.blocks, draft.target); renderBuild(); break;
    case 'clear': draft = { ...newDraft(), target: draft.target, sound: draft.sound }; renderBuild(); break;
    case 'save-draft': { const r = saveDraft(); if (r) { toast(`Saved "${r.name}"`); location.hash = '#/sessions'; draft = null; } break; }
    case 'start-draft': {
      const r = saveDraft();
      if (r) prestart(r);
      break;
    }
    // --- sessions
    case 'edit': closeSheet(); draft = null; location.hash = `#/build/${id}`; break;
    case 'dup': {
      const r = findRoutine(id);
      closeSheet();
      draft = { id: null, name: `${r.name} (copy)`, target: totalMinutes(r.blocks), blocks: r.blocks.map((b) => ({ ...b })), sound: { ...(r.sound || {}) } };
      location.hash = '#/build';
      break;
    }
    case 'del': {
      const r = routines.find((x) => x.id === id);
      closeSheet();
      confirmSheet({ title: `Delete "${r.name}"?`, body: 'The session is removed from this device. Your log entries for it stay.', ok: 'Delete session' }, () => {
        routines = routines.filter((x) => x.id !== id); saveRoutines(); render(); toast('Session deleted');
      });
      break;
    }
    // --- log
    case 'open-entry': openEntry(id); break;
    case 'open-routine': openRoutine(id); break;
    case 'log-day': {
      const k = el.dataset.k;
      logDay = !k || k === logDay ? null : k;
      if (logDay) { const d = new Date(logDay + 'T12:00'); logMonth = new Date(d.getFullYear(), d.getMonth(), 1); }
      renderLog();
      if (logDay) document.querySelector('.sec-head')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'log-month': {
      logMonth = new Date(logMonth.getFullYear(), logMonth.getMonth() + Number(el.dataset.d), 1);
      logDay = null;
      renderLog();
      break;
    }
    case 'export-csv': exportCSV(); break;
    // --- settings
    case 'set': {
      const k = el.dataset.k;
      settings[k] = el.dataset.val;
      saveSettings();
      renderSettings();
      break;
    }
    case 'test-voice': A.unlockAudio(); syncAudioSettings(); A.stopSpeech(); A.speak(VOICE_SAMPLE); break;
    case 'test-amb':
      A.unlockAudio(); syncAudioSettings(); A.startBackground(bgOf(settings));
      clearTimeout(window.__ambTest);
      window.__ambTest = setTimeout(() => { window.__ambTest = null; if (!P.on) A.stopAmbience(3); }, 20000);
      break;
    case 'test-bell': A.unlockAudio(); syncAudioSettings(); A.bell('transition'); break;
    case 'ics': download('stillwell-daily-reminder.ics', makeICS(), 'text/calendar'); toast('Open the downloaded file to add the reminder'); break;
    case 'backup': exportBackup(); break;
    case 'erase':
      confirmSheet({ title: 'Erase everything?', body: 'Deletes all your saved sessions, your whole log and your settings from this device. Export a backup first if you might want them. This cannot be undone.', ok: 'Erase everything' }, () => {
        Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
        settings = { ...DEFAULT_SETTINGS }; routines = []; log = [];
        syncAudioSettings(); render(); toast('All data erased');
      });
      break;
    // --- player
    case 'p-toggle': togglePause(); break;
    case 'p-skip': skipBlock(); break;
    case 'p-end': armEnd(); break;
  }
});

document.addEventListener('keydown', (e) => {
  if (!P.on || e.target.matches('input, textarea')) return;
  if (e.code === 'Space') { e.preventDefault(); togglePause(); }
});

// Voices load asynchronously in most browsers.
if (window.speechSynthesis) {
  speechSynthesis.onvoiceschanged = () => { if (currentRoute().name === 'settings' && !$('#sheet-root').innerHTML) renderSettings(); };
}

// Offline support
// A new version takes over as soon as it has downloaded. The page then
// reloads to use it, but never in the middle of a session: in that case it
// waits until the player is closed (updateReady, declared with P).
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install: this page is already current
    if (P.on || !playerEl.hidden) updateReady = true;
    else location.reload();
  });
}
// ask the browser not to clear our data under storage pressure
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

render();
// natural voices: read the list of recordings, then save them all for offline use
Promise.all([A.loadVoices(), A.loadBackgrounds()]).then(() => {
  // screens drawn before the lists arrived get their voice and sound choices now
  if (!$('#sheet-root').innerHTML) {
    if (currentRoute().name === 'settings') renderSettings();
    if (currentRoute().name === 'build') renderBuild();
  }
  setTimeout(cacheVoices, 1500);
});
window.addEventListener('online', () => cacheVoices());
