// All sound plays on the device: Web Audio bells and ambience, recorded
// natural voices (files cached for offline use), and built-in speech voices
// as a fallback. Nothing here waits on the network once the app is cached.
import { lineId } from './engine.js';

let ctx = null;
let master, bellBus, toneBus, ambBus, voiceBus, duckBus;

export const audioSettings = { bellVol: 0.8, ambVol: 0.4, natureVol: 0.6, voiceVol: 1, rate: 0.85, voiceURI: null };

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    bellBus = gain(audioSettings.bellVol, master);
    toneBus = gain(audioSettings.bellVol * 0.9, master);
    duckBus = gain(1, master); // background dips a little while the voice speaks
    ambBus = gain(0, duckBus);
    voiceBus = gain(audioSettings.voiceVol, master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  // iOS: speech must be started once from a user gesture
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  } catch (_) {}
}

export function applyVolumes() {
  if (!ctx) return;
  bellBus.gain.value = audioSettings.bellVol;
  toneBus.gain.value = audioSettings.bellVol * 0.9;
  voiceBus.gain.value = audioSettings.voiceVol;
  if (layers.music || layers.nature) ambBus.gain.setTargetAtTime(audioSettings.ambVol * bgDuck, ctx.currentTime, 0.3);
  if (layers.nature) layers.nature.gain.gain.setTargetAtTime(audioSettings.natureVol, ctx.currentTime, 0.3);
}

function gain(v, dest) {
  const g = ctx.createGain();
  g.gain.value = v;
  g.connect(dest);
  return g;
}

// ---------------------------------------------------------------------------
// Singing-bowl style bell: inharmonic partials with long exponential decay.
// ---------------------------------------------------------------------------
export function bell(kind = 'transition') {
  if (!ctx) return;
  const strikes = kind === 'end' ? 3 : 1;
  const base = kind === 'interval' ? 330 : kind === 'end' ? 196 : 220;
  for (let k = 0; k < strikes; k++) strike(base, ctx.currentTime + k * 3.2, kind === 'interval' ? 0.5 : 1);
}

function strike(f, t0, level) {
  const partials = [
    [1, 1, 7],
    [2.71, 0.45, 5],
    [5.15, 0.22, 3.2],
    [8.4, 0.1, 2],
  ];
  const out = ctx.createGain();
  out.gain.value = 0.35 * level;
  out.connect(bellBus);
  partials.forEach(([ratio, amp, decay]) => {
    [0, 1.8].forEach((detune) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * ratio + detune; // two close tones = gentle beating
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(amp * 0.5, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
      o.connect(g).connect(out);
      o.start(t0);
      o.stop(t0 + decay + 0.1);
    });
  });
}

// Breath-phase ping: a short, clear chime at each change, higher for in,
// lower for out. Pitched high enough (490-880 Hz, with an overtone) that a
// phone speaker plays it clearly over the music. `delay` schedules it on the
// audio clock, so it lands on time even when the page's timers are slow.
export function breathTone(p, delay = 0) {
  if (!ctx) return;
  const f = { in: 784, in2: 880, out: 587, hold: 659, 'hold-empty': 523, rest: 494 }[p];
  if (!f) return;
  if (ctx.state === 'suspended') ctx.resume();
  const t0 = ctx.currentTime + Math.max(0, delay) + 0.01;
  [[1, 0.6, 2.0], [2.76, 0.14, 0.7]].forEach(([ratio, amp, decay]) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * ratio;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    o.connect(g).connect(toneBus);
    o.start(t0);
    o.stop(t0 + decay + 0.05);
  });
}

// ---------------------------------------------------------------------------
// Background: two layers that can play together, music and nature sounds.
// Both are seamless loops (audio/music, audio/nature) made by
// tools/make_music.py, cached on the device like the voice recordings.
// ---------------------------------------------------------------------------
const lists = { music: [], nature: [] };
export async function loadBackgrounds() {
  await Promise.all(['music', 'nature'].map(async (kind) => {
    try {
      const r = await fetch(`audio/${kind}/manifest.json`);
      if (r.ok) lists[kind] = (await r.json()).tracks || [];
    } catch (_) {}
  }));
  return lists;
}
export const backgroundTracks = (kind) => lists[kind];
export const backgroundUrl = (kind, id) => `audio/${kind}/${id}.mp3`;
export const backgroundOptions = (kind) => [['none', 'None'], ...lists[kind].map((t) => [t.id, t.label])];

const buffers2 = new Map();
const layers = { music: null, nature: null };
let bgDuck = 1; // 0 during sound practices

function layerLevel(kind) {
  return kind === 'nature' ? audioSettings.natureVol : 1;
}

function setLayer(kind, id, fade = 6) {
  const old = layers[kind];
  if (old) {
    layers[kind] = null;
    const t = ctx.currentTime;
    old.gain.gain.cancelScheduledValues(t);
    old.gain.gain.setValueAtTime(old.gain.gain.value, t);
    old.gain.gain.linearRampToValueAtTime(0, t + 1.5);
    setTimeout(() => { try { old.src && old.src.stop(); } catch (_) {} }, 1700);
  }
  if (!id || id === 'none' || !lists[kind].some((x) => x.id === id)) return;
  const url = backgroundUrl(kind, id);
  if (!buffers2.has(url)) {
    buffers2.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(decode));
  }
  const layer = { id, src: null, gain: ctx.createGain() };
  layer.gain.gain.value = 0;
  layer.gain.connect(ambBus);
  layers[kind] = layer;
  buffers2.get(url).then((buf) => {
    if (layers[kind] !== layer) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    // start somewhere inside the loop, so each session sounds a little different
    src.connect(layer.gain);
    src.start(0, Math.random() * buf.duration);
    layer.src = src;
    const t = ctx.currentTime;
    layer.gain.gain.setValueAtTime(0, t);
    layer.gain.gain.linearRampToValueAtTime(layerLevel(kind), t + fade);
  }).catch(() => buffers2.delete(url));
}

// Start (or change) the background. bg = { music, nature } ids or 'none'.
export function startBackground(bg = {}) {
  if (!ctx) return;
  bgDuck = 1;
  const t = ctx.currentTime;
  ambBus.gain.cancelScheduledValues(t);
  ambBus.gain.setValueAtTime(ambBus.gain.value, t);
  ambBus.gain.linearRampToValueAtTime(audioSettings.ambVol, t + 1);
  for (const kind of ['music', 'nature']) {
    if (!layers[kind] || layers[kind].id !== bg[kind]) setLayer(kind, bg[kind]);
  }
}

// Fade the background out during "listen to the sounds around you" practices.
export function duckAmbience(on) {
  if (!ctx) return;
  bgDuck = on ? 0 : 1;
  ambBus.gain.setTargetAtTime(audioSettings.ambVol * bgDuck, ctx.currentTime, 1.2);
}

export function stopAmbience(fade = 2) {
  if (!ctx) return;
  const t = ctx.currentTime;
  ambBus.gain.cancelScheduledValues(t);
  ambBus.gain.setValueAtTime(ambBus.gain.value, t);
  ambBus.gain.linearRampToValueAtTime(0, t + fade);
  const old = { ...layers };
  layers.music = layers.nature = null;
  setTimeout(() => Object.values(old).forEach((l) => { try { l && l.src && l.src.stop(); } catch (_) {} }), fade * 1000 + 150);
}

// Lower the background by about 6 dB while the guide is speaking.
let ducked = false;
export function voiceDuck(on) {
  if (!ctx || on === ducked) return;
  ducked = on;
  duckBus.gain.setTargetAtTime(on ? 0.5 : 1, ctx.currentTime, on ? 0.25 : 1.2);
}

export function suspendAudio() {
  if (ctx && ctx.state === 'running') ctx.suspend();
}
export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

// ---------------------------------------------------------------------------
// Natural voices: one recorded MP3 per line, listed in voice/manifest.json.
// audioSettings.voiceURI is 'natural:<id>' for these, or a device voiceURI.
// ---------------------------------------------------------------------------
let manifest = null;
export async function loadVoices() {
  try {
    const r = await fetch('voice/manifest.json');
    if (r.ok) manifest = await r.json();
  } catch (_) {}
  return manifest;
}
export const naturalVoices = () => (manifest ? manifest.voices : []);
export const voiceManifest = () => manifest;

// The natural voice in use, or null when a device voice is chosen.
export function naturalVoice() {
  if (!manifest || !manifest.voices.length) return null;
  const want = audioSettings.voiceURI;
  if (want && !want.startsWith('natural:')) return null;
  const id = want ? want.slice(8) : manifest.voices[0].id;
  return manifest.voices.find((v) => v.id === id) || manifest.voices[0];
}

// Real length (seconds) of the recording of a line, if there is one.
export function recordedLength(text) {
  const v = naturalVoice();
  const c = v && manifest.clips[lineId(text)];
  return (c && c[v.id]) || null;
}

const buffers = new Map(); // url -> Promise<AudioBuffer>
const clipUrl = (v, text) => `voice/${v.id}/${lineId(text)}.mp3`;

function decode(data) {
  // callback form for older Safari
  return new Promise((res, rej) => ctx.decodeAudioData(data, res, rej));
}

// Fetch and decode a line ahead of time (the player calls this a few seconds early).
export function prepareSpeech(text) {
  const v = naturalVoice();
  if (!ctx || !v || !recordedLength(text)) return null;
  const url = clipUrl(v, text);
  if (!buffers.has(url)) {
    buffers.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(decode));
    while (buffers.size > 24) buffers.delete(buffers.keys().next().value);
  }
  return buffers.get(url);
}

let playing = []; // scheduled sources
let busyUntil = 0; // ctx time when the last queued line ends

function playRecorded(text, token) {
  const p = prepareSpeech(text);
  if (!p) return false;
  p.then((buf) => {
    if (token !== speakToken) return;
    const now = ctx.currentTime;
    const at = Math.max(now + 0.02, busyUntil);
    if (at - now > 6) return; // too far behind; skip rather than pile up
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(voiceBus);
    src.start(at);
    busyUntil = at + buf.duration + 0.2;
    playing.push(src);
    src.onended = () => { playing = playing.filter((s) => s !== src); };
  }).catch(() => {
    buffers.delete(clipUrl(naturalVoice(), text));
    if (token === speakToken) speakDevice(text);
  });
  return true;
}

// True while a line is (or is about to be) spoken.
export function isSpeaking() {
  if (naturalVoice() && ctx) return ctx.currentTime < busyUntil;
  return !!(window.speechSynthesis && speechSynthesis.speaking);
}

// Recorded speech pauses with the audio clock, so a pause can keep its place.
export const speechKeepsPlace = () => !!naturalVoice();

// ---------------------------------------------------------------------------
// Speech. Prefers voices installed on the device (work offline).
// ---------------------------------------------------------------------------
export function listVoices() {
  const all = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = all.filter((v) => /^en/i.test(v.lang));
  // leave out novelty voices (Bells, Zarvox and the like)
  const usable = (en.length ? en : all).filter((v) => score(v) > -5);
  return usable.sort((a, b) => Number(b.localService) - Number(a.localService) || score(b) - score(a));
}

function score(v) {
  const n = v.name.toLowerCase();
  let s = 0;
  if (/premium|enhanced|natural|neural/.test(n)) s += 5;
  if (/samantha|serena|karen|moira|tessa|daniel|kate|ava|allison|susan|zoe|isha|veena|rishi/.test(n)) s += 3;
  if (/en-in|en-gb|en-au/i.test(v.lang)) s += 1;
  if (/compact|novelty|bad news|good news|bahh|bells|bubbles|cellos|zarvox|whisper|jester|trinoids|organ|boing|albert|fred|junior|ralph|wobble|superstar|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/.test(n)) s -= 10;
  return s;
}

export function pickVoice() {
  const voices = listVoices();
  if (audioSettings.voiceURI) {
    const v = voices.find((x) => x.voiceURI === audioSettings.voiceURI);
    if (v) return v;
  }
  return voices.find((v) => v.localService) || voices[0] || null;
}

let speakToken = 0;
export function speak(text) {
  if (!text) return;
  if (naturalVoice() && playRecorded(text, speakToken)) return;
  speakDevice(text);
}

function speakDevice(text) {
  if (!window.speechSynthesis) return;
  const voice = pickVoice();
  // Short utterances avoid Chrome's long-utterance cut-off bug.
  const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part.trim());
    if (voice) u.voice = voice;
    u.lang = voice ? voice.lang : 'en-GB';
    u.rate = audioSettings.rate;
    u.pitch = 0.95;
    u.volume = audioSettings.voiceVol;
    speechSynthesis.speak(u);
  });
}

export function stopSpeech() {
  speakToken++;
  playing.forEach((s) => { try { s.stop(); } catch (_) {} });
  playing = [];
  busyUntil = 0;
  if (window.speechSynthesis) speechSynthesis.cancel();
}
