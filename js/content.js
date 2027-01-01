// Practice library. All guidance text is original, written for this app,
// informed by common public-domain techniques (4-7-8, box breathing,
// coherent breathing, MBSR-style body scan, sound meditation, etc.).

export const CATEGORIES = {
  breath: { name: 'Breathing', color: 'var(--c-breath)', hex: '#7FA7BF', blurb: 'Paced breathing to calm or steady you. A spoken cue marks each change.' },
  body: { name: 'Body scan', color: 'var(--c-body)', hex: '#A48AAE', blurb: 'Move attention through the body and let tension go.' },
  sound: { name: 'Sounds & senses', color: 'var(--c-sound)', hex: '#C3A55A', blurb: 'Use hearing and the other senses to arrive in the present.' },
  mind: { name: 'Mindfulness', color: 'var(--c-mind)', hex: '#86A383', blurb: 'Rest attention on the breath, on thoughts, or on the whole moment.' },
  visual: { name: 'Visualization', color: 'var(--c-visual)', hex: '#4F5FA8', blurb: 'Guided pictures in the mind: calm places, soothing light, a good day ahead.' },
  move: { name: 'Movement', color: 'var(--c-move)', hex: '#A8573A', blurb: 'Gentle stretching, shaking and walking, with attention on the body.' },
  affirm: { name: 'Affirmations', color: 'var(--c-affirm)', hex: '#C4918F', blurb: 'Short, kind phrases, said slowly, with time to let them land.' },
};

export const CATEGORY_ORDER = ['breath', 'body', 'sound', 'mind', 'visual', 'move', 'affirm'];

// Affirmation steps: each phrase is spoken, then repeated, with quiet after
// it for the listener to say it silently (minQuiet seconds at least). Later phrases join only in
// longer blocks (min = minutes needed).
const AFFIRM_HOW = 'I will say each phrase twice. Repeat it silently, in your own inner voice.';
function affirmSteps(intro, phrases, outro) {
  return [
    { w: 0.3, min: 0, echo: false, text: intro },
    ...phrases.map(([text, min]) => ({ w: 1, min, text, then: [{ after: 4, text }] })),
    { w: 0.4, min: 0, echo: false, text: outro },
  ];
}

// ---------------------------------------------------------------------------
// Reminder pools: spoken softly during long silences.
// ---------------------------------------------------------------------------
export const REMINDERS = {
  breath: [
    'If your mind has wandered, simply come back to the next breath.',
    'Let the breath be smooth and unforced.',
  ],
  body: [
    'If your mind has wandered, that is okay. Simply return to this part of the body.',
    'Breathe into this area, and let it soften on the out-breath.',
    'Notice without judging. Just sensation, coming and going.',
    'There is no right way to feel. Whatever is here is welcome.',
  ],
  sound: [
    'If you have drifted into thought, notice that, and come back to whatever you can hear right now.',
    'Let sounds come to you. There is no need to reach for them.',
    'Just hearing. Nothing else to do.',
    'Notice the very next sound, as if it were the first sound you ever heard.',
  ],
  mind: [
    'If your mind has wandered, notice where it went, and gently come back to the breath.',
    'Each time you come back is a moment of mindfulness. That is the practice.',
    'Let thoughts come and go, like clouds passing across the sky.',
    'Soften the body. Rest in this breath.',
    'Nothing to do, nowhere to go. Just this moment.',
  ],
  visual: [
    'If your mind has wandered, gently return to the scene.',
    'The picture can be clear or faint. How it feels matters more than how it looks.',
    'Breathe, and let yourself rest here.',
  ],
  move: [
    'Move gently, and stay within what feels good.',
    'Let the breath set the pace.',
    'Notice the feeling of the body, moving.',
  ],
  affirm: [
    'Let the last phrase echo quietly in your mind.',
    'If your mind has wandered, come back to the feeling of the words.',
    'Breathe in, and let the words sink a little deeper.',
  ],
};

// ---------------------------------------------------------------------------
// Variants. Two kinds:
//   breathing: { pattern, intro, outro }  -> paced cycles drive the orb
//   scripted:  { steps: [{ text, w, min, then? }] } -> time is shared across
//              steps by weight; `min` = only included when block >= min minutes.
//              `then` = follow-up lines spoken `after` seconds into the step.
// ---------------------------------------------------------------------------
export const VARIANTS = [
  // ============================== BREATHING ===============================
  // Each phase: p (orb shape), s (seconds), say (spoken word that starts it),
  // n (counts spoken after it: "two, three, four"; 0 = phase word only).
  {
    id: 'box',
    cat: 'breath',
    name: 'Box breathing',
    blurb: 'In, hold, out, hold, four counts each. Steadies focus under pressure.',
    range: [1, 10],
    def: 2,
    intro: 'Box breathing. In, hold, out, and hold, for four counts each. Follow my count.',
    pattern: [
      { p: 'in', s: 5, say: 'Breathe in', n: 4 },
      { p: 'hold', s: 5, say: 'Hold', n: 4 },
      { p: 'out', s: 5, say: 'Breathe out', n: 4 },
      { p: 'hold-empty', s: 5, say: 'Hold', n: 4 },
    ],
    outro: 'Now let the breath return to its natural rhythm.',
  },
  {
    id: '478',
    cat: 'breath',
    name: '4-7-8 relaxing breath',
    blurb: 'In for 4, hold for 7, slowly out through the mouth for 8. Deeply calming at any time, and a good choice before sleep. If you feel lightheaded, breathe normally.',
    range: [2, 5],
    def: 2,
    intro: 'The four seven eight breath. In through the nose for four, hold for seven, and out through the mouth for eight.',
    pattern: [
      { p: 'in', s: 4, say: 'Breathe in', n: 4 },
      { p: 'hold', s: 7, say: 'Hold', n: 7 },
      { p: 'out', s: 8, say: 'Breathe out', n: 8 },
    ],
    outro: 'Now let go of the count. Let your breath find its own easy pace.',
  },
  {
    id: 'coherent',
    cat: 'breath',
    name: 'Coherent breathing',
    blurb: 'Slow, even breaths, five counts in and five out, about 5 breaths a minute. Linked with calmer heart rhythms.',
    range: [2, 20],
    def: 5,
    intro: 'Coherent breathing. Slow, even breaths, five counts in, and five counts out.',
    pattern: [
      { p: 'in', s: 6, say: 'Breathe in', n: 5 },
      { p: 'out', s: 6, say: 'Breathe out', n: 5 },
    ],
    outro: 'Now release the rhythm, and let the breath move on its own.',
  },
  {
    id: 'calm46',
    cat: 'breath',
    name: 'Long exhale (4-6)',
    blurb: 'In for 4, out for 6. A longer out-breath gently tells the body it is safe to slow down.',
    range: [1, 10],
    def: 3,
    intro: 'A long out-breath. In for four, and slowly out for six.',
    pattern: [
      { p: 'in', s: 4.4, say: 'Breathe in', n: 4 },
      { p: 'out', s: 6.6, say: 'Slowly out', n: 6 },
    ],
    outro: 'Now let the breath settle into its own natural rhythm.',
  },
  {
    id: 'sigh',
    cat: 'breath',
    name: 'Physiological sigh',
    blurb: 'Two inhales through the nose, then a long, slow sigh out. One of the quickest ways to release tension.',
    range: [1, 5],
    def: 1,
    intro: 'Two breaths in through the nose, then a long sigh out through the mouth.',
    pattern: [
      { p: 'in', s: 2.5, say: 'Breathe in', n: 0 },
      { p: 'in2', s: 1.5, say: 'And a little more', n: 0 },
      { p: 'out', s: 8, say: 'Long sigh out', n: 0 },
    ],
    outro: 'Now breathe normally. Notice the shoulders, a little lower than before.',
  },
  {
    id: 'nadi',
    cat: 'breath',
    name: 'Alternate nostril',
    blurb: 'Nadi shodhana. Breathe in one nostril and out the other, using your right thumb and ring finger. Balancing and settling.',
    range: [2, 10],
    def: 3,
    intro: 'Alternate nostril breathing. Raise your right hand. Close the right nostril with your thumb.',
    pattern: [
      { p: 'in', s: 5, say: 'In through the left', label: 'In, left', short: 'In, left', n: 0 },
      { p: 'out', s: 6, say: 'Close left, out through the right', label: 'Out, right', short: 'Out, right', n: 0 },
      { p: 'in', s: 5, say: 'In through the right', label: 'In, right', short: 'In, right', n: 0 },
      { p: 'out', s: 6, say: 'Close right, out through the left', label: 'Out, left', short: 'Out, left', n: 0 },
    ],
    outro: 'Lower your hand, and breathe naturally through both nostrils.',
  },

  {
    id: 'bee',
    cat: 'breath',
    name: 'Humming bee breath',
    blurb: 'Bhramari. Breathe in through the nose, then hum softly all the way out. The gentle buzz is soothing and quiets a busy mind.',
    range: [1, 5],
    def: 2,
    intro: 'Humming bee breath. Close your lips. Breathe in through the nose, then hum softly, like a bee, all the way out.',
    pattern: [
      { p: 'in', s: 4, say: 'Breathe in', n: 0 },
      { p: 'out', s: 7, say: 'Hum', short: 'Hum', n: 0 },
    ],
    outro: 'Now let the hum go, and listen to the quiet it leaves behind.',
  },

  // ============================== BODY SCAN ===============================
  // settle: true = posture and arrival lines, spoken only when this practice
  // opens the session. Later practices get one short comfort check instead.
  // Body scans come in fixed lengths, each with its own script: a line is
  // spoken when the chosen length is at least `min` (and at most `max`), so
  // longer scans are more detailed rather than just quieter.
  {
    id: 'scan-full',
    cat: 'body',
    name: 'Full body scan',
    blurb: 'A guided journey from the top of the head to the tips of the toes. Longer scans go slower and into more detail.',
    lengths: [5, 10, 15, 20],
    range: [5, 20],
    def: 10,
    steps: [
      { min: 0, settle: true, text: 'Find a position where you can be still, sitting or lying down, and let your eyes close.' },
      { min: 0, text: 'Take a slow breath in, and a long breath out.' },
      { min: 0, text: 'Feel the weight of your body, held by the chair, the bed, or the floor.' },
      { min: 10, text: 'There is nothing to fix here. Just notice what is there. Warmth, coolness, tingling, or nothing at all.' },
      { min: 10, text: 'Let the breath find its own easy rhythm. There is nothing you need to do.' },
      { min: 0, text: 'Bring your attention to the very top of your head.' },
      { min: 10, text: 'Notice the scalp. Perhaps a tingling, or warmth, or nothing at all.' },
      { min: 20, text: 'The back of the head, resting.' },
      { min: 20, text: 'The ears. Notice sounds arriving, without naming them.' },
      { min: 0, max: 5, text: 'Now the face. The forehead. The eyes, resting. Let the jaw soften.' },
      { min: 10, text: 'Now the forehead. Let it be smooth, and wide.' },
      { min: 10, text: 'The eyes, resting. The small muscles around them, letting go.' },
      { min: 10, text: 'The cheeks, and the nose. Feel the cool air as you breathe in.' },
      { min: 10, text: 'The mouth, and the jaw. Let the teeth part a little, and the jaw hang loose.' },
      { min: 10, text: 'The tongue, resting. The throat, soft and open.' },
      { min: 0, text: 'The neck, and the shoulders. On the next out-breath, let the shoulders drop, just a little.' },
      { min: 0, text: 'Notice any tightness in the shoulders. Breathe into it, and let it soften.' },
      { min: 0, max: 5, text: 'Let your awareness flow down both arms, to the hands, and each finger.' },
      { min: 10, text: 'Now the upper arms. Feel their weight, resting.' },
      { min: 10, text: 'The elbows, and the forearms.' },
      { min: 10, text: 'The wrists, and the hands. The palms, and the backs of the hands.' },
      { min: 10, text: 'And each finger. The thumbs, and all the fingers, right to the tips.' },
      { min: 15, text: 'Notice any tingling, or pulsing, in the hands.' },
      { min: 0, text: 'The chest. Feel it rise, and fall, with each breath.' },
      { min: 10, text: 'Feel the heartbeat, if you can. Or simply the warmth in the chest.' },
      { min: 0, text: 'The belly. Soft, moving with the breath.' },
      { min: 10, text: 'Let the belly be completely soft. Nothing to hold in.' },
      { min: 20, text: 'The upper back, between the shoulder blades.' },
      { min: 0, text: 'The back. Upper, middle, and lower. Feel where it meets the surface beneath you.' },
      { min: 15, text: 'Let the spine lengthen, and the muscles of the back spread and soften.' },
      { min: 20, text: 'If you find any tension, breathe into it. Let it be there, and let it soften.' },
      { min: 0, text: 'The hips, and the pelvis. Heavy, and supported.' },
      { min: 0, max: 5, text: 'Now down both legs. The thighs, the knees, the calves.' },
      { min: 10, text: 'Now the thighs. Large, strong muscles, letting go.' },
      { min: 10, text: 'The knees. The front of the knees, and the back.' },
      { min: 10, text: 'The calves, and the shins.' },
      { min: 20, text: 'The backs of the legs, resting on the surface beneath you.' },
      { min: 15, text: 'Notice how heavy the legs feel now.' },
      { min: 10, text: 'The ankles.' },
      { min: 0, text: 'And the feet. The heels, the soles, and each toe.' },
      { min: 15, text: 'Feel the whole foot, from the heel to the tips of the toes. Perhaps warmth, or the touch of the air.' },
      { min: 0, text: 'Now imagine the breath flowing through the whole body. In from the top of the head, and out through the soles of the feet.' },
      { min: 15, text: 'Notice any place that still feels tight. Send the breath there, and let it soften.' },
      { min: 20, text: 'Now let your attention travel slowly back up. The feet, the legs, the hips.',
        then: [{ after: 10, text: 'The belly, the chest, the back.' }, { after: 10, text: 'The arms, the neck, the face, and the top of the head.' }] },
      { w: 1.5, min: 0, text: 'Now feel the whole body at once, from head to toe. One body, breathing, here.' },
      { min: 15, text: 'Rest here, simply being in the body, whole and at ease.' },
    ],
  },
  {
    id: 'scan-quick',
    cat: 'body',
    name: 'Quick body check-in',
    blurb: 'Face, shoulders, belly, feet. A short reset you can do at your desk, in 1, 3 or 5 minutes.',
    lengths: [1, 3, 5],
    range: [1, 5],
    def: 3,
    steps: [
      { min: 0, settle: true, text: 'Sit comfortably, and take one slow breath.' },
      { min: 0, text: 'Now, a gentle check-in with the body.' },
      { min: 0, text: 'Notice your face. Soften the forehead, the eyes, and the jaw.' },
      { min: 5, text: 'Let the tongue rest, and the lips part slightly.' },
      { min: 0, text: 'Now the shoulders. Let them drop away from the ears.' },
      { min: 3, text: 'Roll them back once, if you like, and let them settle.' },
      { min: 3, text: 'Notice the hands. Let them rest, open and loose.' },
      { min: 5, text: 'Notice the chest, rising and falling.' },
      { min: 0, text: 'Notice the belly. Soft, moving with the breath.' },
      { min: 3, text: 'Let the breath drop down low, into the belly.' },
      { min: 5, text: 'Notice the back, supported and tall.' },
      { min: 5, text: 'Now the legs. Let them be heavy.' },
      { min: 0, text: 'Now your feet. Solid, and steady on the ground.' },
      { min: 5, text: 'Press the feet gently into the floor, then let go.' },
      { min: 0, text: 'Sense the whole body at once, breathing, here.' },
      { min: 3, text: 'Take one more slow breath, and notice how you feel now.' },
    ],
  },
  {
    id: 'pmr',
    cat: 'body',
    name: 'Tense and release',
    blurb: 'Progressive muscle relaxation. Gently tense each muscle group, then let it go, and feel the difference. Longer sessions cover more muscles.',
    lengths: [5, 10, 15],
    range: [5, 15],
    def: 5,
    steps: [
      { min: 0, settle: true, text: 'Sit or lie comfortably, and let your eyes close.' },
      { min: 0, text: 'Now we will gently tense each part of the body, and then release. Use only half your strength.' },
      { min: 10, text: 'Take a slow breath in, and let it all the way out.' },
      { min: 0, text: 'Make fists with both hands. Squeeze, and hold.', then: [{ after: 5, text: 'And release. Feel the warmth flowing in.' }] },
      { min: 10, text: 'Bend your hands back at the wrists, fingers pointing up. Feel the stretch in the forearms. Hold.', then: [{ after: 5, text: 'And release. Let the hands fall loose.' }] },
      { min: 0, text: 'Tighten your upper arms. Hold.', then: [{ after: 5, text: 'And let go. Let the arms go heavy.' }] },
      { min: 0, text: 'Lift your shoulders up towards your ears. Hold them there.', then: [{ after: 5, text: 'And drop them. Let them sink down.' }] },
      { min: 10, text: 'Gently press the back of your head backwards. Hold.', then: [{ after: 5, text: 'And release. Let the neck soften.' }] },
      { min: 0, max: 5, text: 'Scrunch up your whole face. Hold.', then: [{ after: 5, text: 'And release. Let the face go smooth and soft.' }] },
      { min: 10, text: 'Raise your eyebrows high, wrinkling the forehead. Hold.', then: [{ after: 5, text: 'And let go. Feel the forehead smooth out.' }] },
      { min: 10, text: 'Squeeze your eyes tightly shut. Hold.', then: [{ after: 5, text: 'And release. Let the eyes rest, soft and heavy.' }] },
      { min: 10, text: 'Clench your jaw, and press your lips together. Hold.', then: [{ after: 5, text: 'And release. Let the jaw hang loose.' }] },
      { min: 0, text: 'Take a deep breath in, and hold it.', then: [{ after: 4, text: 'And breathe out, letting the chest soften.' }] },
      { min: 15, text: 'Gently arch your back, just a little. Hold.', then: [{ after: 5, text: 'And release. Let the back sink down.' }] },
      { min: 0, text: 'Tighten the belly. Hold.', then: [{ after: 5, text: 'And release. Let the belly be soft.' }] },
      { min: 10, text: 'Squeeze the buttocks. Hold.', then: [{ after: 5, text: 'And let go. Feel the hips grow heavy.' }] },
      { min: 0, text: 'Squeeze your thighs. Hold.', then: [{ after: 5, text: 'And let go. Feel the legs grow heavy.' }] },
      { min: 10, text: 'Pull your toes up towards your face, and feel the calves stretch. Hold.', then: [{ after: 5, text: 'And release. Let the calves soften.' }] },
      { min: 0, text: 'Point your toes. Hold.', then: [{ after: 5, text: 'And release. Let the feet rest.' }] },
      { min: 10, text: 'Notice the difference. The tightness before, and the softness now.' },
      { min: 10, text: 'Now tense the whole body at once. Fists, arms, shoulders, face, belly, and legs. Hold.', then: [{ after: 5, text: 'And let everything go. Feel the softness spread through the whole body.' }] },
      { min: 15, text: 'Now, without tensing at all, go through the body once more, and let each part relax even further.' },
      { min: 15, text: 'The hands, and the arms. Heavier, and softer.' },
      { min: 15, text: 'The shoulders, the neck, and the face.' },
      { min: 15, text: 'The chest, and the belly, rising and falling.' },
      { min: 15, text: 'The hips, the legs, and the feet.' },
      { min: 15, text: 'If any part still feels tight, tense it gently once more, and let it go.' },
      { min: 15, text: 'With each out-breath, sink a little deeper into the softness.' },
      { w: 1.5, min: 0, text: 'Now let the whole body rest, heavy and loose. Simply enjoy this softness.' },
    ],
  },

  {
    id: 'nidra',
    cat: 'body',
    name: 'Yoga nidra',
    blurb: 'Deep rest lying down, also called non-sleep deep rest. Awareness moves quickly around the body, then the breath, then a calm image. Restores energy; fine to drift off.',
    range: [10, 30],
    def: 15,
    reminders: false, // the guidance itself keeps you company
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Lie down on your back, if you can, with your arms resting by your sides. Let the eyes close.' },
      { w: 0.4, min: 0, text: 'This is yoga nidra, a practice of deep rest. Your only task is to listen. If you drift off, that is fine.' },
      { w: 0.4, min: 0, text: 'Take a few slow breaths, and let the body grow heavy.' },
      { w: 0.8, min: 0, text: 'Now choose a short, positive phrase for yourself. Something like, I am at ease. Or, I am enough. Say it silently, three times.' },
      { w: 0.06, min: 0, text: 'Now awareness will move around the body. Simply feel each part as it is named.' },
      { w: 0.06, min: 0, text: 'The right hand. The thumb. The first finger. The second finger. The third finger. The little finger. The palm. The back of the hand. The wrist.' },
      { w: 0.06, min: 0, text: 'The right elbow. The upper arm. The shoulder. The right side of the body. The hip. The thigh. The knee. The shin. The ankle. The heel. The sole of the right foot. The toes.' },
      { w: 0.06, min: 0, text: 'The left hand. The thumb. The first finger. The second finger. The third finger. The little finger. The palm. The back of the hand. The wrist.' },
      { w: 0.06, min: 0, text: 'The left elbow. The upper arm. The shoulder. The left side of the body. The hip. The thigh. The knee. The shin. The ankle. The heel. The sole of the left foot. The toes.' },
      { w: 0.06, min: 12, text: 'The back of the body. Both shoulder blades. The whole spine. The lower back, resting. The back of the head.' },
      { w: 0.06, min: 0, text: 'The face. The forehead. Both eyebrows. The eyes. The cheeks. The nose. The lips. The jaw.' },
      { w: 1, min: 0, text: 'The whole body, all together. The whole body, resting.' },
      { w: 2.2, min: 0, text: 'Now notice the breath, without changing it. Count each out-breath backwards, starting from ten. If you lose count, simply begin again at ten.' },
      { w: 1.6, min: 15, text: 'Now feel heaviness. The whole body is heavy, sinking into the ground.', then: [{ after: 20, text: 'And now feel lightness. The body is light, as if it could float.' }] },
      { w: 2, min: 20, text: 'Picture a still lake. The water is smooth, reflecting the sky. You are resting on its shore, completely at peace.' },
      { w: 0.6, min: 0, text: 'Now return to your phrase. Say it silently, three times, and feel that it is true.' },
      { w: 2, min: 0, text: 'Notice the whole body again, lying here, breathing, deeply rested.' },
    ],
  },
  {
    id: 'sleep-down',
    cat: 'body',
    name: 'Drift to sleep',
    blurb: 'For lying in bed with the lights off. Slow breathing, a heavy, warm body and a slow count down. Ends without a bell, and the voice simply fades.',
    tod: ['evening'],
    range: [5, 30],
    def: 10,
    fadeOut: true, // when it ends a session: no closing words, no bell
    reminders: false,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Settle into bed, in whatever position is most comfortable for sleep. Let the eyes close.' },
      { w: 0.6, min: 0, text: 'There is nothing more to do today. This time is only for rest.' },
      { w: 1, min: 0, text: 'Let the breath slow down on its own. Each out-breath a little longer, and a little softer.' },
      { w: 0.8, min: 0, text: 'Feel the weight of your head, sinking into the pillow.' },
      { w: 0.8, min: 0, text: 'Let the face go slack. The jaw loose. The tongue resting.' },
      { w: 0.9, min: 0, text: 'The shoulders melt down into the bed. The arms grow heavy, too heavy to lift.' },
      { w: 0.8, min: 8, text: 'The chest and the belly rise and fall, slowly, all by themselves.' },
      { w: 0.9, min: 0, text: 'The hips, the legs and the feet. Heavy, and warm, and still.' },
      { w: 1.6, min: 10, text: 'Now count slowly down from ten, sinking a little deeper with each number. Ten.',
        then: ['Nine.', 'Eight.', 'Seven.', 'Six.', 'Five.', 'Four.', 'Three.', 'Two.', 'One.'].map((text) => ({ after: 7, text })) },
      { w: 0.8, min: 12, text: 'If thoughts come, let them float past. They can wait until morning.' },
      { w: 1.2, min: 0, text: 'Sleep will come in its own time. You do not need to try. Just rest, heavy and warm.' },
      { w: 1.4, min: 0, text: 'Let my voice fade now, and let yourself drift.' },
    ],
  },

  // ============================ SOUNDS & SENSES ===========================
  {
    id: 'sounds',
    cat: 'sound',
    name: 'Sounds around you',
    blurb: 'Let the sounds of wherever you are become the anchor: near, far, and the silence in between.',
    range: [2, 20],
    def: 5,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Settle into a comfortable position, and let your eyes close.' },
      { w: 0.6, min: 0, text: 'Now let sound become your anchor. Let sounds come to you, as if your ears were a wide open window.' },
      { w: 1, min: 0, text: 'Notice the sounds closest to you. Your own breath. The hum of the room.' },
      { w: 1, min: 0, text: 'Now let your listening reach farther. Sounds from outside. Distant, and faint.' },
      { w: 1, min: 4, text: 'See if you can hear without naming. Just pitch, loudness, and rhythm. Arriving, and fading.' },
      { w: 1, min: 6, text: 'Notice the spaces between sounds. The quiet they appear from, and dissolve back into.' },
      { w: 1, min: 10, text: 'If you like or dislike a sound, just notice that, and come back to listening.' },
      { w: 1.4, min: 0, text: 'Let all the sounds be here together, with you resting at the center, simply hearing.' },
    ],
  },
  {
    id: 'listen-quick',
    cat: 'sound',
    name: 'Quick listening',
    blurb: 'A minute or two of simply hearing what is around you. Easy to do anywhere.',
    range: [1, 3],
    def: 1,
    steps: [
      { w: 0.5, min: 0, text: 'Now, just listen.' },
      { w: 1, min: 0, text: 'What is the loudest sound you can hear? And the quietest?' },
      { w: 1, min: 0, text: 'Let sounds come and go, without needing to name them.' },
    ],
  },
  {
    id: 'grounding',
    cat: 'sound',
    name: '5-4-3-2-1 grounding',
    blurb: 'Eyes open. Notice five things you see, four you feel, three you hear, two you smell, one you taste. Great for anxious moments.',
    range: [2, 6],
    def: 3,
    steps: [
      { w: 0.4, min: 0, text: 'Let your eyes open gently. We will ground ourselves through the senses.' },
      { w: 1.2, min: 0, text: 'Find five things you can see. Colour, shape, light, and shadow.' },
      { w: 1.1, min: 0, text: 'Now four things you can feel. Your feet on the floor. The air on your skin.' },
      { w: 1, min: 0, text: 'Three things you can hear. Near, or far.' },
      { w: 0.8, min: 0, text: 'Two things you can smell. Or simply the air as you breathe in.' },
      { w: 0.7, min: 0, text: 'And one thing you can taste.' },
      { w: 0.6, min: 0, text: 'You are here, in this place, in this moment.' },
    ],
  },

  {
    id: 'savour',
    cat: 'sound',
    name: 'Savouring',
    blurb: 'Slowly enjoy a cup of tea or a small piece of food with every sense. Have it ready before you start.',
    range: [2, 8],
    def: 4,
    eyesOpen: true,
    steps: [
      { w: 0.4, min: 0, text: 'For this practice, hold a cup of tea, or a small piece of food, like a raisin or a slice of fruit.' },
      { w: 1, min: 0, text: 'Look at it as if for the first time. Its colour, its shape, the light on its surface.' },
      { w: 1, min: 0, text: 'Feel it in your hands. The weight, the warmth or the coolness, the texture.' },
      { w: 1, min: 0, text: 'Bring it close, and breathe in its smell. Notice what happens in your mouth, and in your body.' },
      { w: 1.2, min: 0, text: 'Now take one small sip, or one small bite. Let it rest on the tongue for a moment, and notice every taste.' },
      { w: 1, min: 0, text: 'Slowly chew, or swallow, following the sensations all the way down.' },
      { w: 0.8, min: 5, text: 'Pause. Notice the aftertaste, and any wish for more.' },
      { w: 1, min: 5, text: 'Think for a moment of everything that brought this to you. The sun, the rain, and the hands that grew it.' },
      { w: 0.6, min: 0, text: 'Take this slowness with you, into the next moment.' },
    ],
  },

  // ============================== MINDFULNESS =============================
  {
    id: 'pause1',
    cat: 'mind',
    name: 'One-minute pause',
    blurb: 'Three slow breaths, a check-in with body and mind, and back to your day. The quickest reset.',
    range: [1, 1],
    def: 1,
    quick: true,
    steps: [
      { w: 0.4, min: 0, settle: true, text: 'Let us take one minute. Wherever you are, let your body be still.' },
      { w: 1.2, min: 0, text: 'Take three slow breaths. In through the nose, and a long breath out.' },
      { w: 0.8, min: 0, text: 'Notice your body. Let the shoulders drop, and soften the face.' },
      { w: 0.8, min: 0, text: 'Notice your mind. Busy or calm, just let it be as it is.' },
    ],
  },
  {
    id: 'breath-aware',
    cat: 'mind',
    name: 'Mindful breathing',
    blurb: 'Rest attention on the natural breath. When the mind wanders, notice and return. The foundation of all practice.',
    range: [2, 30],
    def: 5,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Find a comfortable, upright position, and let your eyes close.' },
      { w: 1, min: 0, text: 'Now rest your attention on the breath, wherever you feel it most clearly.' },
      { w: 1, min: 0, text: 'No need to control it. Just feel each breath in, and each breath out.' },
      { w: 1.3, min: 3, text: 'When the mind wanders, and it will, simply notice, and gently come back to the breath.' },
      { w: 1.5, min: 8, text: 'See if you can feel one whole breath. The beginning, the middle, and the end.' },
      { w: 1.7, min: 12, text: 'Let the breath be an anchor. Thoughts may move like waves, while you rest here, steady.' },
    ],
  },
  {
    id: 'counting',
    cat: 'mind',
    name: 'Breath counting',
    blurb: 'Count each out-breath from one to ten, then start again. A simple, concrete way to train focus.',
    range: [3, 15],
    def: 5,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit comfortably, and let the eyes close.' },
      { w: 1, min: 0, text: 'Now silently count each out-breath, from one up to ten. Then begin again at one.' },
      { w: 1.6, min: 0, text: 'If you lose count, simply smile, and begin again at one.' },
      { w: 1.8, min: 8, text: 'Let the counting be light, like a whisper in the mind.' },
    ],
  },
  {
    id: 'clouds',
    cat: 'mind',
    name: 'Thoughts as clouds',
    blurb: 'Watch thoughts drift by without getting carried away. Light noting: thinking, planning, remembering.',
    range: [5, 20],
    def: 8,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Settle into stillness, and let your eyes close.' },
      { w: 1, min: 0, text: 'Now imagine your mind as a wide, open sky. Thoughts are clouds, drifting across it.' },
      { w: 1.2, min: 0, text: 'When a thought appears, you might name it softly. Planning. Remembering. Then let it drift on.' },
      { w: 1.3, min: 0, text: 'No need to push thoughts away, or follow them. Just watch them come, and go.' },
      { w: 1.5, min: 10, text: 'Some clouds are light, some are dark. All of them pass. The sky stays open.' },
    ],
  },
  {
    id: 'open',
    cat: 'mind',
    name: 'Open awareness',
    blurb: 'No single anchor. Rest in awareness of whatever arises: breath, body, sound, thought.',
    range: [5, 30],
    def: 10,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Find a comfortable, alert posture, and let the eyes close.' },
      { w: 0.8, min: 0, text: 'Begin by resting with the breath for a few moments.' },
      { w: 1, min: 0, text: 'Now widen your attention to the whole body, sensations coming and going.' },
      { w: 1, min: 0, text: 'Widen further, to include sounds, near and far.' },
      { w: 1.5, min: 0, text: 'Now let awareness be completely open. Whatever arises, let it be known, and let it go.' },
      { w: 1.7, min: 12, text: 'Rest as awareness itself. Like a mirror, holding on to nothing.' },
    ],
  },
  {
    id: 'kindness',
    cat: 'mind',
    name: 'Loving-kindness',
    blurb: 'Offer simple wishes of well-being to yourself, someone you love, and gradually to everyone. A minute or so of quiet with each.',
    range: [5, 20],
    def: 8,
    minQuiet: 25,
    echo: 18,
    steps: [
      { w: 0.2, min: 0, settle: true, echo: false, text: 'Sit comfortably. Rest a hand on your heart, if you like.' },
      { w: 1, min: 0, text: 'Begin with yourself. Picture yourself, just as you are.',
        then: [{ after: 3, text: 'May I be safe. May I be healthy. May I be happy. May I live with ease.' }, { after: 8, text: 'May I be safe. May I be healthy. May I be happy. May I live with ease.' }] },
      { w: 1, min: 0, text: 'Now bring to mind someone you love easily. See their face.',
        then: [{ after: 3, text: 'May you be safe. May you be healthy. May you be happy. May you live with ease.' }, { after: 8, text: 'May you be safe. May you be healthy. May you be happy. May you live with ease.' }] },
      { w: 1, min: 8, text: 'Now someone you see often, but do not really know.',
        then: [{ after: 3, text: 'May you be safe. May you be healthy. May you be happy. May you live with ease.' }] },
      { w: 1, min: 12, text: 'If you feel ready, someone who is difficult for you. Begin gently.',
        then: [{ after: 3, text: 'May you be safe. May you be at peace.' }, { after: 8, text: 'May you be safe. May you be at peace.' }] },
      { w: 1, min: 0, text: 'Finally, let these wishes spread out to everyone, everywhere.',
        then: [{ after: 3, text: 'May all beings be safe. May all beings be happy. May all beings live with ease.' }] },
      { w: 0.4, min: 0, echo: false, text: 'Let the words fall away, and rest in the warmth that remains.' },
    ],
  },
  {
    id: 'stop',
    cat: 'mind',
    name: 'S.T.O.P.',
    blurb: 'Stop, Take a breath, Observe, Proceed. A two-minute circuit breaker for a busy day.',
    range: [2, 3],
    def: 2,
    steps: [
      { w: 0.6, min: 0, text: 'S. Stop. Let the body be still.' },
      { w: 1, min: 0, text: 'T. Take a breath. One full breath in, and one full breath out.' },
      { w: 1.6, min: 0, text: 'O. Observe. What is here right now? Sensations. Emotions. Thoughts. Just notice.' },
      { w: 0.8, min: 0, text: 'P. Proceed. Carry this awareness into whatever comes next.' },
    ],
  },
  {
    id: 'silent',
    cat: 'mind',
    name: 'Silent sitting',
    blurb: 'Just a timer. A short opening, silence, and a bell to close. Use your own technique.',
    range: [1, 60],
    def: 10,
    silent: true,
    steps: [
      { w: 0.1, min: 0, text: 'Now, a time of silence.' },
      { w: 3, min: 0, text: '' },
    ],
  },

  {
    id: 'compassion',
    cat: 'mind',
    name: 'Self-compassion break',
    blurb: 'For a hard moment. Name it, remember that everyone struggles, and offer yourself kindness, hand on heart.',
    range: [2, 6],
    def: 3,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit comfortably, and take a slow breath.' },
      { w: 1, min: 0, text: 'Bring to mind something that is hard for you right now. Something small, to start with. Notice how it feels in the body.' },
      { w: 1, min: 0, text: 'Say to yourself, gently. This is a moment of struggle. This is hard.' },
      { w: 1, min: 0, text: 'Struggle is part of being human. Others feel this too. I am not alone.' },
      { w: 1.3, min: 0, text: 'Place a hand on your heart, or wherever feels soothing. Feel its warmth.', then: [{ after: 4, text: 'May I be kind to myself. May I give myself what I need.' }] },
      { w: 1, min: 4, text: 'If it helps, ask yourself. What would I say to a good friend who felt this way? Let yourself hear those words.' },
      { w: 1, min: 0, text: 'Rest here a moment, breathing, held by your own kindness.' },
    ],
  },
  {
    id: 'worry',
    cat: 'mind',
    name: 'Letting worries rest',
    blurb: 'Name a worry, feel where it sits in the body, decide if there is one small step to take, then set it down for now.',
    range: [3, 10],
    def: 5,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit comfortably, and let the breath slow down.' },
      { w: 0.9, min: 0, text: 'Let one worry come to mind. Name it simply, in a few words.' },
      { w: 1, min: 0, text: 'Where do you feel it in the body? Perhaps the chest, the stomach, or the throat. Breathe gently into that place.' },
      { w: 1.3, min: 0, text: 'Ask yourself. Is there something I can do about this right now?',
        then: [{ after: 6, text: 'If there is, choose one small step, and decide when you will take it. If there is not, this worry can be set down for now.' }] },
      { w: 1, min: 0, text: 'Imagine placing the worry in a box, and closing the lid. It will be there if you need it. You do not have to hold it now.' },
      { w: 0.9, min: 6, text: 'If another worry comes, notice it, name it, and place it in the box too.' },
      { w: 1, min: 0, text: 'Come back to the breath. Feel the body, a little lighter, a little more spacious.' },
    ],
  },
  {
    id: 'mantra',
    cat: 'mind',
    name: 'Mantra',
    blurb: 'Rest the mind on one soothing word, repeated silently. When thoughts pull you away, the word brings you back.',
    range: [3, 20],
    def: 8,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit tall and comfortable, and let the eyes close.' },
      { w: 0.6, min: 0, text: 'Choose a simple word to rest on. Calm. Peace. Or, one. Any word that feels soothing.' },
      { w: 1.2, min: 0, text: 'Begin to repeat the word silently, slowly, perhaps once with each out-breath.' },
      { w: 1.2, min: 0, text: 'Let the word become softer and quieter, until it is barely a whisper in the mind.' },
      { w: 1, min: 8, text: 'When you notice you have drifted into thinking, there is no problem. Simply return to the word.' },
      { w: 1.4, min: 0, text: 'Let the word repeat itself, without effort. Nothing else to do.' },
      { w: 1.4, min: 12, text: 'If the word fades into stillness, let it. Rest in the quiet. When thoughts return, return to the word.' },
    ],
  },

  // ============================== VISUALIZATION ===========================
  {
    id: 'safe-place',
    cat: 'visual',
    name: 'A calm place',
    blurb: 'Picture a place where you feel completely safe, using every sense, and leave with a simple way to return to it.',
    range: [3, 15],
    def: 6,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit or lie comfortably, and let the eyes close. Take a slow breath.' },
      { w: 1, min: 0, text: 'Imagine a place where you feel completely safe and at ease. It might be real, or one you create now.' },
      { w: 1, min: 0, text: 'Look around you. Notice the colours, the light, the shapes nearby and far away.' },
      { w: 1, min: 0, text: 'Listen. What can you hear in this place? Perhaps water, or wind, or simply quiet.' },
      { w: 1, min: 0, text: 'Feel the air on your skin. Is it warm, or cool? Notice what is beneath you.' },
      { w: 0.8, min: 5, text: 'Breathe in, and notice the scent of this place.' },
      { w: 1.2, min: 0, text: 'Here, nothing is needed from you. You are safe. Let the body soften even more.' },
      { w: 0.8, min: 8, text: 'Gently press your thumb and first finger together. Whenever you do this later, you can return here in a moment.' },
      { w: 1.4, min: 0, text: 'Rest here a while, simply enjoying this place.' },
    ],
  },
  {
    id: 'forest',
    cat: 'visual',
    name: 'Forest walk',
    blurb: 'A slow, imagined walk through a quiet forest to a clear stream. Pairs well with the forest birds or stream sound.',
    range: [5, 15],
    def: 8,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Find a comfortable position, and let the eyes close.' },
      { w: 1, min: 0, text: 'Imagine you are standing at the edge of a quiet forest. The air is fresh, and cool.' },
      { w: 1, min: 0, text: 'You begin to walk along a soft path. Feel the ground under your feet, springy with fallen leaves.' },
      { w: 1, min: 0, text: 'Sunlight filters down through the branches, making patterns of light around you.' },
      { w: 1, min: 0, text: 'Listen to the forest. Birds calling. Leaves moving in a gentle breeze.' },
      { w: 0.8, min: 8, text: 'Breathe in the smell of the trees, of the earth, and of green, growing things.' },
      { w: 1, min: 0, text: 'Ahead, you hear a stream. You walk to it, and watch the clear water flowing over smooth stones.' },
      { w: 0.8, min: 10, text: 'Find a place to sit beside the water. Feel the steadiness of the earth beneath you.' },
      { w: 1, min: 0, text: 'With each breath out, let a little more tension flow away with the stream.' },
      { w: 1.4, min: 0, text: 'Rest here, in the quiet of the forest, for as long as you like.' },
    ],
  },
  {
    id: 'light',
    cat: 'visual',
    name: 'Light through the body',
    blurb: 'Imagine a soft, warm light flowing from the top of the head down to the feet, relaxing everything it touches.',
    range: [4, 12],
    def: 6,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit or lie comfortably, and let the eyes close.' },
      { w: 1, min: 0, text: 'Imagine a soft, warm light just above your head. Choose any colour that feels soothing.' },
      { w: 1, min: 0, text: 'The light slowly flows into the top of your head, warming and softening everything it touches.' },
      { w: 1, min: 0, text: 'It flows down over the face, the eyes, and the jaw. Every muscle lets go.' },
      { w: 1, min: 0, text: 'Down through the neck and shoulders, and along both arms, into the hands.' },
      { w: 1, min: 0, text: 'It fills the chest, and the belly. With each breath, the light grows a little brighter.' },
      { w: 1, min: 0, text: 'Down through the hips, the legs, and into the feet.' },
      { w: 1, min: 8, text: 'Now the whole body is filled with warm light. Notice any place that still feels tight, and let the light gather there.' },
      { w: 1.4, min: 0, text: 'Rest in this glow, calm and warm, from head to toe.' },
    ],
  },
  {
    id: 'day-ahead',
    cat: 'visual',
    name: 'See the day go well',
    blurb: 'Picture the day ahead going calmly, meet one hard moment with patience in your mind first, and choose how you want to feel.',
    tod: ['morning'],
    range: [3, 8],
    def: 4,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit comfortably, and take a slow breath.' },
      { w: 1, min: 0, text: 'Picture the day ahead of you. Not every detail, just its general shape.' },
      { w: 1, min: 0, text: 'See yourself moving through it calmly, breathing steadily, unhurried.' },
      { w: 1.2, min: 0, text: 'Choose one moment that might be hard. See yourself meeting it with patience, and handling it well.' },
      { w: 1, min: 5, text: 'Now picture a moment of ease, or joy, later in the day. Let yourself feel it now.' },
      { w: 1, min: 0, text: 'Ask yourself. How do I want to feel today? Choose one word.' },
      { w: 0.8, min: 0, text: 'Carry that word with you, as you begin your day.' },
    ],
  },

  // ================================ MOVEMENT ==============================
  {
    id: 'stretch',
    cat: 'move',
    name: 'Seated stretch',
    blurb: 'Gentle neck, shoulder, back and side stretches in your chair, moving with the breath. Good for desk days.',
    range: [2, 8],
    def: 4,
    eyesOpen: true,
    steps: [
      { w: 0.4, min: 0, text: 'Sit near the front of your chair, feet flat on the floor, back tall. Move gently, and never into pain.' },
      { w: 1, min: 0, text: 'Breathe in, and lift the shoulders up towards the ears.', then: [{ after: 3, text: 'Breathe out, and let them drop. Twice more, at your own pace.' }] },
      { w: 0.8, min: 0, text: 'Now roll the shoulders slowly backwards, in big, easy circles.' },
      { w: 1.2, min: 0, text: 'Let the right ear move towards the right shoulder. Breathe into the left side of the neck.',
        then: [{ after: 12, text: 'Slowly come back to the centre. Now the left ear towards the left shoulder.' }] },
      { w: 0.8, min: 0, text: 'Lace your fingers, turn the palms out, and reach the arms forward. Let the upper back round.' },
      { w: 1.2, min: 4, text: 'Reach both arms up overhead. Breathe in, and lengthen. Breathe out, and lean gently to the right.',
        then: [{ after: 10, text: 'Back to the centre, and lean gently to the left.' }] },
      { w: 1, min: 3, text: 'Hands on your knees. Breathe in, and lift the chest. Breathe out, and round the back. Keep moving slowly with the breath.' },
      { w: 1.2, min: 5, text: 'Place your left hand on your right knee, and turn gently to the right. Breathe.',
        then: [{ after: 12, text: 'Come back to the centre, and turn to the left.' }] },
      { w: 0.8, min: 0, text: 'Now sit still, hands resting. Notice the warmth, and the space, in the body.' },
    ],
  },
  {
    id: 'shake',
    cat: 'move',
    name: 'Shake and settle',
    blurb: 'Shake out the hands, arms and whole body, then come to stillness. A quick way to release built-up tension.',
    range: [2, 5],
    def: 3,
    eyesOpen: true,
    steps: [
      { w: 0.4, min: 0, text: 'Stand up, if you can, with your feet hip-width apart, and the knees soft. Sitting works too.' },
      { w: 1, min: 0, text: 'Begin to gently shake your hands, as if shaking off water.' },
      { w: 1, min: 0, text: 'Let the shaking spread up into the arms and shoulders. Loose, and easy.' },
      { w: 1.2, min: 0, text: 'Add a gentle bounce in the knees, so the whole body shakes. Let the breath be free.' },
      { w: 1, min: 3, text: 'Shake out the legs, one at a time. Then let the whole body shake together again.' },
      { w: 1, min: 0, text: 'Now, slowly, let the shaking get smaller, and smaller, until you are completely still.' },
      { w: 1.2, min: 0, text: 'Stand quietly. Feel the tingling, the warmth, the energy moving through the body.' },
      { w: 0.6, min: 0, text: 'Take a slow breath in, and a long breath out.' },
    ],
  },
  {
    id: 'walking',
    cat: 'move',
    name: 'Mindful walking',
    blurb: 'Walk slowly, indoors or out, feeling each step. Eyes open; keep the phone in a pocket and listen.',
    range: [3, 20],
    def: 10,
    eyesOpen: true,
    steps: [
      { w: 0.4, min: 0, text: 'Find a place where you can walk slowly, back and forth, or along a path. Keep your eyes open, and your gaze soft.' },
      { w: 0.6, min: 0, text: 'Stand still for a moment. Feel the weight of your body through the feet.' },
      { w: 1.2, min: 0, text: 'Begin to walk, slower than usual. Notice each foot lifting, moving, and placing.' },
      { w: 1.2, min: 0, text: 'Feel the heel touch the ground, then the sole, then the toes.' },
      { w: 1, min: 6, text: 'If it helps, say silently. Lifting. Moving. Placing.' },
      { w: 1.2, min: 0, text: 'When the mind wanders, notice where it went, and come back to the feeling of the feet.' },
      { w: 1.2, min: 10, text: 'Now widen your attention. The movement of the arms. The air on your skin. The sounds around you.' },
      { w: 1, min: 10, text: 'Notice the colours and shapes around you, as if you have never seen them before.' },
      { w: 0.8, min: 0, text: 'Gradually come to a stop. Stand still, and feel the whole body, alive and steady.' },
    ],
  },

  // ============================== AFFIRMATIONS ============================
  {
    id: 'aff-one',
    cat: 'affirm',
    name: 'One kind phrase',
    blurb: 'A hand on the heart, one slow breath and two gentle phrases. A one-minute lift.',
    range: [1, 2],
    def: 1,
    quick: true,
    steps: affirmSteps(
      'Place a hand on your heart, if you like. Take one slow breath.',
      [['I am here. I am breathing. I am okay.', 0], ['May I be kind to myself today.', 0], ['I have everything I need for this moment.', 2]],
      'Take this feeling with you.'
    ),
  },
  {
    id: 'aff-calm',
    cat: 'affirm',
    name: 'Calm and safe',
    blurb: 'Steadying phrases for anxious or overwhelmed moments. Pairs well after slow breathing.',
    range: [2, 10],
    def: 3,
    steps: affirmSteps(
      'These are affirmations for calm. ' + AFFIRM_HOW,
      [
        ['I am safe in this moment.', 0],
        ['My breath is slow and steady.', 0],
        ['I can let my shoulders soften.', 0],
        ['I do not have to solve everything right now.', 0],
        ['This feeling will pass, like weather.', 3],
        ['I can meet whatever comes, one breath at a time.', 3],
        ['My body knows how to relax.', 4],
        ['I am allowed to rest.', 5],
        ['Underneath the noise, there is a calm place in me.', 6],
        ['I return to this breath, and I am here.', 0],
      ],
      'Let the phrases go now, and rest in the feeling they leave behind.'
    ),
  },
  {
    id: 'aff-self',
    cat: 'affirm',
    name: 'Kindness to myself',
    blurb: 'Self-compassion: speak to yourself the way you would speak to a dear friend.',
    range: [2, 10],
    def: 3,
    steps: affirmSteps(
      'These are affirmations of kindness, toward yourself. ' + AFFIRM_HOW,
      [
        ['I am doing the best I can.', 0],
        ['I am worthy of kindness, including my own.', 0],
        ['I can be gentle with myself today.', 0],
        ['My mistakes do not define me.', 0],
        ['I forgive myself for what I did not know.', 3],
        ['I treat myself the way I would treat a dear friend.', 3],
        ['It is okay to need care.', 4],
        ['I give myself permission to grow slowly.', 5],
        ['I am enough, just as I am.', 0],
      ],
      'Let the words go, and keep the warmth.'
    ),
  },
  {
    id: 'aff-confidence',
    cat: 'affirm',
    name: 'Steady confidence',
    blurb: 'Quiet self-trust before a hard conversation, a presentation or a big day.',
    range: [2, 10],
    def: 3,
    steps: affirmSteps(
      'These are affirmations for steady confidence. ' + AFFIRM_HOW,
      [
        ['I trust myself.', 0],
        ['I have handled hard things before, and I can do it again.', 0],
        ['I am prepared, and I am capable.', 0],
        ['I can feel nervous and still move forward.', 0],
        ['My voice matters.', 3],
        ['I focus on what I can control.', 3],
        ['Every step forward counts.', 4],
        ['I choose courage over comfort.', 5],
        ['I am learning and growing every day.', 0],
      ],
      'Let the phrases settle into the body. Notice how you are sitting now, a little taller.'
    ),
  },
  {
    id: 'aff-gratitude',
    cat: 'affirm',
    name: 'Gratitude',
    blurb: 'Bring a real example to mind for each phrase. Gently shifts attention to what is going well.',
    range: [2, 10],
    def: 3,
    steps: affirmSteps(
      'These are affirmations of gratitude. As you hear each phrase, let a real example come to mind. ' + AFFIRM_HOW,
      [
        ['I am grateful for this breath, and this body.', 0],
        ['I am grateful for the people who care about me.', 0],
        ['I notice the small good things in my day.', 0],
        ['There is beauty around me, when I slow down to see it.', 3],
        ['I am thankful for what hard times have taught me.', 3],
        ['I appreciate the comforts I often take for granted.', 4],
        ['Good things are already here in my life.', 5],
        ['I am grateful for this moment of quiet.', 0],
      ],
      'Let the gratitude linger, like warmth after sunlight.'
    ),
  },
  {
    id: 'aff-morning',
    tod: ['morning'],
    cat: 'affirm',
    name: 'Morning intention',
    blurb: 'Set the tone for the day ahead: patience, focus and an open mind.',
    range: [2, 8],
    def: 2,
    steps: affirmSteps(
      'These are affirmations to begin your day. ' + AFFIRM_HOW,
      [
        ['Today is a fresh start.', 0],
        ['I begin this day with a calm mind.', 0],
        ['I choose where my attention goes.', 0],
        ['I meet challenges with a steady breath.', 3],
        ['I will notice moments of joy today.', 3],
        ['I treat everyone I meet, including myself, with kindness.', 4],
        ['I am open to what this day brings.', 0],
      ],
      'Choose one of these phrases, and carry it with you into your day.'
    ),
  },
  {
    id: 'aff-sleep',
    tod: ['evening'],
    cat: 'affirm',
    name: 'Letting the day go',
    blurb: 'Soft, slow phrases for the end of the day. Good to finish a bedtime session.',
    range: [2, 10],
    def: 3,
    steps: affirmSteps(
      'These are affirmations for letting the day go. ' + AFFIRM_HOW,
      [
        ['The day is done, and I did enough.', 0],
        ['I release what I cannot change.', 0],
        ['My body is heavy, warm, and relaxed.', 0],
        ['Whatever is unfinished can wait for tomorrow.', 3],
        ['With each breath out, I let go a little more.', 3],
        ['My mind can rest now.', 4],
        ['Sleep comes easily when I stop trying.', 5],
        ['I am safe, and I am at ease.', 0],
      ],
      'Let the words dissolve, and let yourself drift.'
    ),
  },
];

// Times of day. A practice is tagged only when its spoken words belong to a
// time ("begin your day", "the day is done"); everything else suits any hour.
// Ready-made sessions named for a time ("Before sleep") are tagged too.
// Surprise blocks pick from what suits the hour.
export const TIME_OF_DAY = { morning: 'Morning', day: 'Daytime', evening: 'Evening' };
export function partOfDay(date = new Date()) {
  const h = date.getHours();
  return h >= 4 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'day' : 'evening';
}
export const suitsTime = (v, part) => !v.tod || v.tod.includes(part);

export const VARIANT_BY_ID = Object.fromEntries(VARIANTS.map((v) => [v.id, v]));

// "Surprise me": a block that plays a different practice of its type each
// day. These are not practices themselves; the engine swaps in a real one
// (see pickDaily in engine.js). One-minute-only and silent practices are left out.
const SURPRISE_NAMES = { breath: 'Surprise breathing', body: 'Surprise body scan', sound: 'Surprise sounds', mind: 'Surprise mindfulness', visual: 'Surprise visualization', move: 'Surprise movement', affirm: 'Surprise affirmations' };
// left out: one-minute-only and silent practices, ones that need props or space
// (savouring, walking), and Drift to sleep, which only makes sense at the very end
const SURPRISE_SKIP = new Set(['pause1', 'silent', 'savour', 'walking', 'sleep-down']);
export const surprisePool = (cat) => VARIANTS.filter((v) => v.cat === cat && !SURPRISE_SKIP.has(v.id));
export const SURPRISE = Object.fromEntries(CATEGORY_ORDER.map((cat) => {
  const pool = surprisePool(cat);
  const lo = Math.min(...pool.map((v) => v.range[0]));
  const hi = Math.max(...pool.map((v) => v.range[1]));
  const v = {
    id: `any:${cat}`, cat, surprise: true, name: SURPRISE_NAMES[cat],
    blurb: `A different ${CATEGORIES[cat].name.toLowerCase()} practice each day, chosen to suit the time of day.`,
    range: [lo, hi], def: Math.max(lo, Math.min(hi, cat === 'breath' ? 3 : 5)),
  };
  VARIANT_BY_ID[v.id] = v;
  return [cat, v];
}));

// Ready-made sessions. Users can start, duplicate or edit them.
export const PRESETS = [
  {
    id: 'p-morning',
    tod: ['morning'],
    name: 'Morning clarity',
    note: 'Wake up the breath, check in with the body, settle the mind.',
    blocks: [
      { v: 'box', min: 2 },
      { v: 'scan-quick', min: 3 },
      { v: 'breath-aware', min: 5 },
    ],
  },
  {
    id: 'p-unwind',
    tod: ['evening'],
    name: 'Unwind after work',
    note: 'Release the day: slow breathing, body scan, then listening.',
    blocks: [
      { v: '478', min: 2 },
      { v: 'scan-full', min: 10 },
      { v: 'sounds', min: 3 },
    ],
  },
  {
    id: 'p-sleep',
    tod: ['evening'],
    name: 'Before sleep',
    note: 'Long exhales, progressive relaxation, then drift off. Ends without a bell.',
    blocks: [
      { v: 'calm46', min: 3 },
      { v: 'pmr', min: 5 },
      { v: 'sleep-down', min: 12 },
    ],
  },
  {
    id: 'p-kind-morning',
    tod: ['morning'],
    name: 'Kind morning',
    note: 'Wake the breath, check in with the body, set an intention.',
    blocks: [
      { v: 'box', min: 2 },
      { v: 'scan-quick', min: 3 },
      { v: 'breath-aware', min: 2 },
      { v: 'aff-morning', min: 3 },
    ],
  },
  {
    id: 'p-desk',
    name: 'Desk reset',
    note: 'Loosen the body, sigh out the tension, then steady the mind.',
    blocks: [
      { v: 'stretch', min: 3 },
      { v: 'sigh', min: 1 },
      { v: 'counting', min: 3 },
    ],
  },
  {
    id: 'p-rest',
    name: 'Deep rest',
    note: 'Yoga nidra: twenty minutes of lying-down rest that restores energy.',
    blocks: [
      { v: 'nidra', min: 20 },
    ],
  },
  {
    id: 'p-focus',
    name: 'Focus in five',
    note: 'A quick reset before deep work.',
    blocks: [
      { v: 'box', min: 2 },
      { v: 'counting', min: 3 },
    ],
  },
  {
    id: 'p-anxious',
    name: 'Anxious moment',
    note: 'Sigh it out, then ground through the senses.',
    blocks: [
      { v: 'sigh', min: 1 },
      { v: 'grounding', min: 3 },
      { v: 'calm46', min: 2 },
    ],
  },
];

// Quick one-minute options shown on the home screen.
export const QUICK = [
  { v: 'pause1', label: 'Pause' },
  { v: 'sigh', label: 'Sigh' },
  { v: 'box', label: 'Box breath' },
  { v: 'listen-quick', label: 'Listen' },
  { v: 'aff-one', label: 'Kind phrase' },
];
