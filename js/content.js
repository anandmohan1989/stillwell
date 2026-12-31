// Practice library. All guidance text is original, written for this app,
// informed by common public-domain techniques (4-7-8, box breathing,
// coherent breathing, MBSR-style body scan, sound meditation, etc.).

export const CATEGORIES = {
  breath: { name: 'Breathing', color: 'var(--c-breath)', hex: '#7FA7BF' , blurb: 'Paced breathing to calm or steady you. A ping marks each change.' },
  body: { name: 'Body scan', color: 'var(--c-body)', hex: '#A48AAE' , blurb: 'Move attention through the body and let tension go.' },
  sound: { name: 'Sounds & senses', color: 'var(--c-sound)', hex: '#C3A55A' , blurb: 'Use hearing and the other senses to arrive in the present.' },
  mind: { name: 'Mindfulness', color: 'var(--c-mind)', hex: '#86A383' , blurb: 'Rest attention on the breath, on thoughts, or on the whole moment.' },
  affirm: { name: 'Affirmations', color: 'var(--c-affirm)', hex: '#C4918F' , blurb: 'Short, kind phrases, said slowly, with time to let them land.' },
};

export const CATEGORY_ORDER = ['breath', 'body', 'sound', 'mind', 'affirm'];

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
    // an unusual rhythm, so the short cues are spoken every round, not just the first
    cueEvery: true,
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
      { p: 'in', s: 5, say: 'In through the left', label: 'In, left', n: 0 },
      { p: 'out', s: 6, say: 'Close left, out through the right', label: 'Out, right', n: 0 },
      { p: 'in', s: 5, say: 'In through the right', label: 'In, right', n: 0 },
      { p: 'out', s: 6, say: 'Close right, out through the left', label: 'Out, left', n: 0 },
    ],
    outro: 'Lower your hand, and breathe naturally through both nostrils.',
  },

  // ============================== BODY SCAN ===============================
  // settle: true = posture and arrival lines, spoken only when this practice
  // opens the session. Later practices get one short comfort check instead.
  {
    id: 'scan-full',
    cat: 'body',
    name: 'Full body scan',
    blurb: 'A slow journey from the top of the head to the tips of the toes, noticing whatever is there.',
    range: [5, 30],
    def: 10,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Find a position where you can be still, sitting or lying down, and let your eyes close.' },
      { w: 0.8, min: 0, text: 'Feel the weight of your body, held by the chair, the bed, or the floor.' },
      { w: 0.6, min: 8, text: 'There is nothing to fix here. Just notice what is there. Warmth, coolness, tingling, or nothing at all.' },
      { w: 0.8, min: 12, text: 'Bring your attention to the very top of your head.' },
      { w: 1, min: 0, text: 'Now the face. The forehead. The eyes, resting. Let the jaw soften.' },
      { w: 1, min: 0, text: 'The neck, and the shoulders. On the next out-breath, let the shoulders drop, just a little.' },
      { w: 1, min: 8, text: 'Let your awareness flow down both arms, to the hands, and each finger.' },
      { w: 1, min: 0, text: 'The chest. Feel it rise, and fall, with each breath.' },
      { w: 1, min: 0, text: 'The belly. Soft, moving with the breath.' },
      { w: 1, min: 12, text: 'The back. Upper, middle, and lower. Feel where it meets the surface beneath you.' },
      { w: 0.8, min: 8, text: 'The hips, and the pelvis. Heavy, and supported.' },
      { w: 1, min: 0, text: 'Now down both legs. The thighs, the knees, the calves.' },
      { w: 1, min: 0, text: 'And the feet. The heels, the soles, and each toe.' },
      { w: 1.8, min: 0, text: 'Now feel the whole body at once, from head to toe. One body, breathing, here.' },
    ],
  },
  {
    id: 'scan-quick',
    cat: 'body',
    name: 'Quick body check-in',
    blurb: 'Four stops: head, shoulders, belly, feet. A short reset you can do at your desk.',
    range: [1, 5],
    def: 3,
    steps: [
      { w: 0.3, min: 0, settle: true, text: 'Sit comfortably, and take one slow breath.' },
      { w: 0.3, min: 0, text: 'Now, a gentle check-in with the body.' },
      { w: 1, min: 0, text: 'Notice your face. Soften the forehead, the eyes, and the jaw.' },
      { w: 1, min: 0, text: 'Now the shoulders. Let them drop away from the ears.' },
      { w: 1, min: 0, text: 'Notice the belly. Soft, moving with the breath.' },
      { w: 1, min: 0, text: 'Now your feet. Solid, and steady on the ground.' },
      { w: 1.2, min: 0, text: 'Sense the whole body at once, breathing, here.' },
    ],
  },
  {
    id: 'pmr',
    cat: 'body',
    name: 'Tense and release',
    blurb: 'Progressive muscle relaxation. Gently tense each muscle group, then let it go, and feel the difference.',
    range: [4, 15],
    def: 6,
    steps: [
      { w: 0.4, min: 0, text: 'Now we will gently tense each part of the body, and then release. Use only half your strength.' },
      { w: 1, min: 0, text: 'Make fists with both hands. Squeeze, and hold.', then: [{ after: 5, text: 'And release. Feel the warmth flowing in.' }] },
      { w: 1, min: 0, text: 'Tighten your upper arms. Hold.', then: [{ after: 5, text: 'And let go. Let the arms go heavy.' }] },
      { w: 1, min: 0, text: 'Lift your shoulders up towards your ears. Hold them there.', then: [{ after: 5, text: 'And drop them. Let them sink down.' }] },
      { w: 1, min: 0, text: 'Scrunch up your whole face. Hold.', then: [{ after: 5, text: 'And release. Let the face go smooth and soft.' }] },
      { w: 1, min: 8, text: 'Take a deep breath in, and hold it.', then: [{ after: 4, text: 'And breathe out, letting the chest soften.' }] },
      { w: 1, min: 0, text: 'Tighten the belly. Hold.', then: [{ after: 5, text: 'And release. Let the belly be soft.' }] },
      { w: 1, min: 8, text: 'Squeeze your thighs. Hold.', then: [{ after: 5, text: 'And let go. Feel the legs grow heavy.' }] },
      { w: 1, min: 0, text: 'Point your toes. Hold.', then: [{ after: 5, text: 'And release. Let the feet rest.' }] },
      { w: 1.6, min: 0, text: 'Now let the whole body rest, heavy and loose. Simply enjoy this softness.' },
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
const SURPRISE_NAMES = { breath: 'Surprise breathing', body: 'Surprise body scan', sound: 'Surprise sounds', mind: 'Surprise mindfulness', affirm: 'Surprise affirmations' };
const SURPRISE_SKIP = new Set(['pause1', 'silent']);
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
      { v: 'scan-full', min: 8 },
      { v: 'sounds', min: 5 },
    ],
  },
  {
    id: 'p-sleep',
    tod: ['evening'],
    name: 'Before sleep',
    note: 'Long exhales, progressive relaxation, a full body scan.',
    blocks: [
      { v: 'calm46', min: 3 },
      { v: 'pmr', min: 6 },
      { v: 'scan-full', min: 11 },
    ],
  },
  {
    id: 'p-kind-morning',
    tod: ['morning'],
    name: 'Kind morning',
    note: 'Wake the breath, check in with the body, set an intention.',
    blocks: [
      { v: 'box', min: 2 },
      { v: 'scan-quick', min: 2 },
      { v: 'breath-aware', min: 3 },
      { v: 'aff-morning', min: 3 },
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
