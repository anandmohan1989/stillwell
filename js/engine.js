// Turns a list of blocks into one flowing, timed session for the player.
//
// Flow rules (from studying well-regarded guided recordings):
// - posture and arrival lines only once, at the start of the session;
// - between practices: no bell, one short comfort check, then straight in;
// - breathing is counted aloud ("Breathe in, two, three, four"), one cue
//   per change, no extra tones while the voice is counting;
// - one closing for the whole session, with room to come back slowly.
import { VARIANT_BY_ID, REMINDERS, surprisePool, partOfDay, suitsTime } from './content.js';

const CLOSING_SHORT = 'Gently, come back.';
const CLOSING_MID = 'Take this calm with you. When you are ready, gently open your eyes.';
const CLOSING_LONG = [
  ['Now let go of any practice, and simply rest.', 7],
  ['Feel your whole body, here, breathing.', 7],
  ['Notice the sounds around you, and the space you are in.', 6],
  [CLOSING_MID, 4], // no 'into your day': sessions also end at night
];
// for a session that ends eyes-open (walking, stretching, savouring)
const CLOSING_OPEN = 'Take this calm with you, into whatever comes next.';
const CHECKS = [
  'Check that you are still comfortable.',
  'Make sure you are still comfortable, and settle again.',
  'Notice if your body needs to adjust. Then settle again.',
];
export const COUNT_WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const BREATH_SHORT_OUTRO = 'Now breathe naturally.';
const WORDS_CAPTION = 'Keep going, following the voice and the circle.';
const COUNTED_ROUNDS = 1; // rounds that get the full phase words
export const VOICE_SAMPLE = 'Take a slow breath in. And let it go.';

// When a recorded voice is in use, the real length of each clip is known;
// the player hands that lookup in here so the timeline is exact.
let lengthOf = null;
export function setSpeechLengths(fn) {
  lengthOf = fn;
}

// Speech length (seconds): the recording's real length when there is one,
// otherwise a rough estimate for a device voice at the given rate.
export function estSpeech(text, rate = 0.85) {
  if (!text) return 0;
  const known = lengthOf && lengthOf(text);
  if (known) return known;
  const words = text.trim().split(/\s+/).length;
  const sentences = (text.match(/[.!?]/g) || []).length;
  return words / (2.9 * rate) + sentences * 0.35;
}

// Older settings names for the breathing cues.
export function cueMode(v) {
  // no pings any more: every older setting becomes 'count, then words'
  return v === 'count' || v === 'voice' ? 'count' : 'count-then-words';
}

// The closing fits how the last practice ends: Drift to sleep simply fades
// (no words, no bell); eyes-open practices don't ask you to open your eyes.
function closingFor(totalSec, rate, last = {}) {
  if (last.fadeOut) return { lines: [], sec: 3, fade: true };
  const end = last.eyesOpen ? CLOSING_OPEN : CLOSING_MID;
  if (totalSec <= 90) return { lines: [[CLOSING_SHORT, 2]], sec: estSpeech(CLOSING_SHORT, rate) + 3 };
  if (totalSec < 240) return { lines: [[end, 3]], sec: estSpeech(end, rate) + 4 };
  const lines = [...CLOSING_LONG.slice(0, -1), [end, 4]];
  const sec = lines.reduce((a, [t, g]) => a + estSpeech(t, rate) + g, 0) + 1;
  return { lines, sec };
}

/**
 * @param blocks [{ v, min }]
 * @param opts { rate, breathCues: 'count-then-words' | 'count', intervalMin }
 * @returns { total, blocks: [{ start, end, v, cat, name }], events: [...] }
 *   event: { at, type: 'speak'|'bell'|'phase'|'block'|'caption', ... }
 */
export function buildTimeline(blocks, opts = {}) {
  const rate = opts.rate ?? 0.85;
  const mode = cueMode(opts.breathCues);
  const events = [];
  const outBlocks = [];
  const valid = blocks.filter((b) => VARIANT_BY_ID[b.v]);
  const totalSec = valid.reduce((a, b) => a + Math.round(b.min * 60), 0);
  const lastV = valid.length ? pickDaily(valid[valid.length - 1], valid.length - 1, opts.date) : null;
  const closing = closingFor(totalSec, rate, lastV || {});
  const short = totalSec <= 90;
  let t = 0;

  valid.forEach((b, i) => {
    const variant = pickDaily(b, i, opts.date);
    const start = t;
    const check = i === 0 ? null : CHECKS[(i - 1) % CHECKS.length];
    const lead = i === 0 ? (short ? 3 : 4) : 1 + estSpeech(check, rate) + 2.5;
    const reserveEnd = i === valid.length - 1 ? closing.sec : 1.5;
    const rounds = isRounds(b) ? b.rounds : 0;
    const ctx = { rate, mode, first: i === 0, short: b.min <= 1, rounds };
    // a breathing block set by rounds lasts exactly as long as its rounds need
    const dur = rounds ? Math.ceil(lead + breathingSec(variant, rounds, ctx) + reserveEnd) : Math.round(b.min * 60);
    outBlocks.push({ start, end: start + dur, v: variant.id, cat: variant.cat, name: variant.name, min: dur / 60, rounds, surprise: !!VARIANT_BY_ID[b.v].surprise });
    const bi = outBlocks.length - 1;
    events.push({ at: start, type: 'block', index: bi });

    if (i === 0) events.push({ at: start, type: 'bell', kind: 'start' });
    // one short comfort check instead of re-settling
    else events.push({ at: start + 1, type: 'speak', text: check, block: bi });
    const avail = Math.max(10, dur - lead - reserveEnd);
    const local =
      variant.cat === 'breath' && variant.pattern ? breathingEvents(variant, avail, ctx) : scriptedEvents(variant, avail, b.min, ctx);
    local.forEach((e) => events.push({ ...e, at: start + lead + e.at, block: bi }));
    t = start + dur;
  });

  const total = t;
  if (total > 0) {
    let at = total - closing.sec + 0.5;
    for (const [text, gap] of closing.lines) {
      events.push({ at, type: 'speak', text, block: outBlocks.length - 1, closing: true });
      at += estSpeech(text, rate) + gap;
    }
    if (!closing.fade) events.push({ at: total, type: 'bell', kind: 'end' });
  }

  // optional interval bells, kept away from speech-heavy moments
  const iv = (opts.intervalMin || 0) * 60;
  if (iv > 0) {
    for (let at = iv; at < total - closing.sec - 10; at += iv) {
      const nearStart = outBlocks.some((b) => Math.abs(b.start - at) < 20);
      if (!nearStart) events.push({ at, type: 'bell', kind: 'interval' });
    }
  }

  events.sort((a, b) => a.at - b.at || order(a) - order(b));
  return { total, blocks: outBlocks, events, fadeOut: !!closing.fade };
}

function order(e) {
  return { block: 0, bell: 1, phase: 2, speak: 3 }[e.type] ?? 4;
}

// ---------------------------------------------------------------------------
// Breathing: intro, counted rounds, then the outro.
// Exactly one word per phase change, no pings and no counting aloud:
// "Breathe in", "Hold", "Breathe out" in the first round, then just
// "In", "Hold", "Out". The count shows on screen.
// ---------------------------------------------------------------------------
// A "Surprise" block becomes a real practice of its type that suits the time
// of day: the same one all morning (or afternoon, or evening), a different one
// the next day. Practices that suit the block's length are preferred.
export function pickDaily(b, i = 0, date = new Date()) {
  const v = VARIANT_BY_ID[b.v];
  if (!v || !v.surprise) return v;
  const pool = surprisePool(v.cat);
  // set by rounds: any practice that allows that many rounds; else by minutes
  const fits = isRounds(b)
    ? pool.filter((p) => p.pattern && maxRounds(p) >= b.rounds)
    : pool.filter((p) => p.range[0] <= b.min && b.min <= p.range[1]);
  // and only what suits the time of day (no bedtime phrases in the morning)
  const part = partOfDay(date);
  const timely = (l) => l.filter((p) => suitsTime(p, part));
  const list = [timely(fits), fits, timely(pool), pool].find((l) => l.length);
  const day = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  return list[parseInt(lineId(`${day}:${part}:${v.cat}:${i}`), 16) % list.length];
}

// Breathing set by rounds rather than minutes.
// whether a practice can be set by rounds: paced breathing, or Surprise breathing
export const canRounds = (v) => !!v && (!!v.pattern || (v.surprise && v.cat === 'breath'));
export const isRounds = (b) => b.rounds > 0 && canRounds(VARIANT_BY_ID[b.v]);
export const cycleSec = (v) => v.pattern.reduce((s, p) => s + p.s, 0);
// seconds a breathing practice needs for `rounds` rounds: intro, rounds, outro
function breathingSec(v, rounds, { rate, short }) {
  const outro = short ? BREATH_SHORT_OUTRO : v.outro;
  return estSpeech(v.intro, rate) + 2 + rounds * cycleSec(v) + 0.8 + estSpeech(outro, rate) + 2;
}
// minutes a rounds block takes on its own, for planning in Build
export function roundsMinutes(v, rounds, rate = 0.85) {
  return Math.round(((5 + breathingSec(v, rounds, { rate, short: false }) + 1.5) / 60) * 10) / 10;
}
// the most rounds that keep a practice within its longest allowed length
export const maxRounds = (v) => (v.surprise
  ? Math.max(...surprisePool(v.cat).filter((p) => p.pattern).map(maxRounds))
  : Math.max(1, Math.floor((v.range[1] * 60 - 25) / cycleSec(v))));

function breathingEvents(v, avail, { rate, mode, short, rounds }) {
  const ev = [];
  const outro = short ? BREATH_SHORT_OUTRO : v.outro;
  const introLen = estSpeech(v.intro, rate) + 2;
  const outroLen = estSpeech(outro, rate) + 2;
  ev.push({ at: 0, type: 'speak', text: v.intro });

  const cycleLen = v.pattern.reduce((s, p) => s + p.s, 0);
  let at = introLen;
  const stopBy = avail - outroLen;
  let cycle = 0;
  const counted = v.cueEvery ? Infinity : COUNTED_ROUNDS; // rounds with the full phase words
  const emit = (ph, idx) => {
    const voiced = cycle < counted;
    if (idx === 0 && cycle === counted && cycle > 0) ev.push({ at: at + 0.1, type: 'caption', text: WORDS_CAPTION });
    ev.push({ at, type: 'phase', p: ph.p, s: ph.s, label: ph.label || phaseLabel(ph.p), cycle, of: rounds || 0, n: ph.n || 0 });
    if (!voiced && ph.say) ev.push({ at: at + 0.02, type: 'speak', text: shortWord(ph), cue: true });
    // no counting aloud: the count only shows on screen
    if (voiced && ph.say) ev.push({ at: at + 0.02, type: 'speak', text: ph.say, cue: true });
    at += ph.s;
  };
  if (rounds) {
    // exactly the rounds asked for
    while (cycle < rounds) { v.pattern.forEach(emit); cycle++; }
  } else {
    while (at + cycleLen <= stopBy || cycle === 0) {
      v.pattern.forEach(emit);
      cycle++;
    }
    // Use the time left with a part round that ends on an out-breath,
    // rather than a long gap before the outro.
    let lastOut = -1;
    let t = at;
    v.pattern.forEach((ph, i) => { t += ph.s; if (t <= stopBy && ph.p === 'out') lastOut = i; });
    if (lastOut >= 0) v.pattern.slice(0, lastOut + 1).forEach(emit);
  }
  ev.push({ at, type: 'phase', p: 'free', s: 4, label: '' });
  ev.push({ at: at + 0.8, type: 'speak', text: outro });
  return ev;
}

// After the first round: just "In", "Hold", "Out" (or a practice's own short word)
export function shortWord(ph) {
  return ph.short || { in: 'In', in2: 'A little more', hold: 'Hold', 'hold-empty': 'Hold', out: 'Out', rest: 'Rest' }[ph.p] || ph.say;
}

function phaseLabel(p) {
  return { in: 'Breathe in', in2: 'A little more', hold: 'Hold', 'hold-empty': 'Hold', out: 'Breathe out', rest: 'Rest' }[p] || '';
}

// ---------------------------------------------------------------------------
// Guided practices: steps share the time by weight, silence grows with it.
// ---------------------------------------------------------------------------
// Practices with fixed lengths: the script for the longest length that fits.
export const levelOf = (v, minutes) => (v.lengths ? [...v.lengths].reverse().find((l) => l <= minutes) ?? v.lengths[0] : minutes);
// nearest allowed length, and the next one up or down, for Build
export function snapLength(v, min) {
  if (!v.lengths) return min;
  return v.lengths.reduce((a, l) => (Math.abs(l - min) < Math.abs(a - min) ? l : a), v.lengths[0]);
}
export function stepLength(v, min, dir) {
  const L = dir > 0 ? v.lengths.find((l) => l > min) : [...v.lengths].reverse().find((l) => l < min);
  return L ?? min;
}

function scriptedEvents(v, avail, minutes, { rate, first }) {
  const level = levelOf(v, minutes);
  let steps = v.steps.filter((s) => (s.min || 0) <= level && (s.max == null || level <= s.max) && (first || !s.settle));
  const thenLen = (s) => (s.then || []).reduce((a, f) => a + f.after + estSpeech(f.text, rate), 0);
  const lenOf = (s) => estSpeech(s.text, rate) + thenLen(s) + 1;
  const minQuiet = v.minQuiet ?? (v.cat === 'affirm' ? 8 : 0);
  const echo = v.echo ?? (v.cat === 'affirm' ? 14 : 0);

  // drop optional steps (highest `min` first) until the speech fits and
  // every step keeps at least minQuiet seconds of silence after it
  const fits = () => {
    const speech = steps.reduce((a, s) => a + lenOf(s), 0);
    return speech <= avail && (avail - speech) / steps.length >= minQuiet;
  };
  while (!fits() && steps.length > 2) {
    let drop = -1;
    let best = -1;
    steps.forEach((s, i) => {
      if (i === 0 || i === steps.length - 1) return;
      if ((s.min || 0) >= best) { best = s.min || 0; drop = i; }
    });
    if (drop < 0) break;
    steps = steps.filter((_, i) => i !== drop);
  }

  const speech = steps.reduce((a, s) => a + lenOf(s), 0);
  const silence = Math.max(0, avail - speech);
  const W = steps.reduce((a, s) => a + (s.w || 1), 0);
  const pool = v.silent || v.reminders === false ? [] : REMINDERS[v.cat] || [];
  let ri = Math.floor(Math.random() * Math.max(1, pool.length));
  const ev = [];
  let at = 0;

  steps.forEach((s) => {
    const len = lenOf(s);
    const slot = len + (silence * (s.w || 1)) / W;
    if (s.text) ev.push({ at, type: 'speak', text: s.text });
    let ft = at + estSpeech(s.text, rate);
    for (const f of s.then || []) {
      ft += f.after;
      ev.push({ at: ft, type: 'speak', text: f.text });
      ft += estSpeech(f.text, rate);
    }

    // practices with `echo`: softly repeat the phrase every `echo` seconds
    // of silence, rather than leaving long gaps
    const quiet = slot - len;
    if (echo) {
      const phrase = s.then && s.then.length ? s.then[s.then.length - 1].text : s.text;
      const plen = estSpeech(phrase, rate);
      let et = ft + echo;
      while (s.echo !== false && phrase && et + plen + echo * 0.8 <= at + slot) {
        ev.push({ at: et, type: 'speak', text: phrase, echo: true });
        et += plen + echo;
      }
    } else if (pool.length && quiet > 90) {
      const n = Math.floor(quiet / 90);
      for (let k = 1; k <= n; k++) {
        ev.push({ at: at + len + (quiet * k) / (n + 1), type: 'speak', text: pool[ri % pool.length], reminder: true });
        ri++;
      }
    }
    at += slot;
  });
  return ev;
}

export function totalMinutes(blocks) {
  return blocks.reduce((a, b) => a + b.min, 0);
}

// Simple "make one for me": share a target length across the four practice types.
export function suggestBlocks(targetMin) {
  const t = Math.round(targetMin);
  if (t <= 1) return [{ v: 'pause1', min: 1 }];
  if (t === 2) return [{ v: 'sigh', min: 1 }, { v: 'listen-quick', min: 1 }];
  if (t === 3) return [{ v: 'sigh', min: 1 }, { v: 'breath-aware', min: 2 }];
  if (t <= 9) {
    // breathe, check in with the body (1, 3 or 5 min), then listen: exactly t minutes
    const scan = t >= 8 ? 5 : t >= 5 ? 3 : 1;
    const listen = t - scan >= 4 ? 2 : 1;
    return [{ v: 'box', min: t - scan - listen }, { v: 'scan-quick', min: scan }, { v: 'listen-quick', min: listen }];
  }
  const breath = Math.max(2, Math.round(targetMin * 0.15));
  const sound = Math.max(2, Math.round(targetMin * 0.2));
  const body = Math.max(3, Math.round(targetMin * 0.35));
  const mind = Math.max(2, targetMin - breath - sound - body);
  const mix = [
    { v: targetMin >= 15 ? 'coherent' : 'calm46', min: breath },
    { v: 'scan-full', min: [...VARIANT_BY_ID['scan-full'].lengths].reverse().find((l) => l <= Math.max(5, body)) },
    { v: 'sounds', min: sound },
    { v: 'breath-aware', min: mind },
  ].map((b) => ({ ...b, min: Math.min(b.min, VARIANT_BY_ID[b.v].range[1]) }));
  // past an hour, finish with silent sitting for the rest
  if (targetMin > 60) mix.push({ v: 'silent', min: Math.min(VARIANT_BY_ID.silent.range[1], targetMin - 60) });
  return fitBlocks(mix, targetMin); // land on the length asked for
}

// Scale blocks to hit a target length, honouring each practice's allowed range.
export function fitBlocks(blocks, targetMin) {
  if (!blocks.length) return blocks;
  const cur = totalMinutes(blocks);
  if (cur === targetMin) return blocks;
  // practices set by rounds keep their length; the others share what is left
  const isFixed = (b) => isRounds(b) || !!VARIANT_BY_ID[b.v].lengths;
  const fixed = blocks.filter(isFixed).reduce((a, b) => a + b.min, 0);
  const flexCur = cur - fixed;
  const flexTarget = Math.max(0, targetMin - fixed);
  const out = blocks.map((b) => {
    if (isFixed(b) || flexCur <= 0) return { ...b };
    const [lo, hi] = VARIANT_BY_ID[b.v].range;
    return { ...b, min: clamp(Math.round((b.min * flexTarget) / flexCur), lo, hi) };
  });
  // nudge one minute at a time until we hit the target (or can't)
  let diff = Math.round(targetMin - totalMinutes(out));
  let guard = 200;
  // (fixed-length practices move a whole length, and only when nothing else can)
  const nextMin = (b, step) => {
    const v = VARIANT_BY_ID[b.v];
    if (v.lengths) return stepLength(v, b.min, step);
    return b.min + step;
  };
  while (diff !== 0 && guard--) {
    const step = Math.sign(diff);
    const ok = (i) => {
      if (isRounds(out[i])) return false;
      const [lo, hi] = VARIANT_BY_ID[out[i].v].range;
      const n = nextMin(out[i], step);
      return n !== out[i].min && n >= lo && n <= hi && Math.abs(n - out[i].min) <= Math.abs(diff);
    };
    const order = out.map((b, i) => i).sort((a, b) => (step > 0 ? out[a].min - out[b].min : out[b].min - out[a].min));
    const idx = order.find((i) => ok(i) && !VARIANT_BY_ID[out[i].v].lengths) ?? order.find(ok);
    if (idx === undefined) break;
    const n = nextMin(out[idx], step);
    diff -= n - out[idx].min;
    out[idx].min = n;
  }
  return out;
}

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Every line the app can speak, for recording the natural voices.
export function allSpokenLines() {
  const out = new Set([CLOSING_SHORT, CLOSING_MID, CLOSING_OPEN, ...CLOSING_LONG.map((c) => c[0]), ...CHECKS, BREATH_SHORT_OUTRO, VOICE_SAMPLE]);
  const add = (t) => t && out.add(t);
  for (const v of Object.values(VARIANT_BY_ID)) {
    add(v.intro); add(v.outro);
    (v.pattern || []).forEach((p) => { add(p.say); if (!v.cueEvery) add(shortWord(p)); });
    (v.steps || []).forEach((s) => { add(s.text); (s.then || []).forEach((f) => add(f.text)); });
  }
  Object.values(REMINDERS).flat().forEach(add);
  return [...out];
}

// Stable short id for a line (FNV-1a over UTF-8). Recording files are named by it.
export function lineId(text) {
  const bytes = new TextEncoder().encode(text.trim().replace(/\s+/g, ' '));
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
}
