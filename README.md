# Stillwell

A personal meditation app. Combine breathing, body scan, sounds, mindfulness and affirmations into sessions of any length, start a one-minute pause, and keep a log of every sit.

It is a plain web app (HTML, CSS, JavaScript, no build step) that installs on a phone or laptop and works fully offline.

## Run it on this Mac

```bash
cd "/Users/priya/Claude projects/Personal Meditation app" && python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://localhost:8765. Opening `index.html` directly as a file won't work, because browsers block the app's scripts and offline mode on `file://` pages.

## What's inside

| Practice type | Variants |
|---|---|
| Breathing | Box (4-4-4-4), 4-7-8, coherent (5.5/5.5), long exhale (4-6), physiological sigh (no rest between rounds), alternate nostril, humming bee breath |
| Body scan | Fixed lengths, each with its own script (longer means more detail, not longer silences): full body scan (5, 10, 15 or 20 min), quick check-in (1, 3 or 5 min), tense and release (5, 10 or 15 min), yoga nidra (10–30 min, brisk body tour then long rest), drift to sleep (ends with no closing words and no bell; the music fades over 40 s) |
| Sounds & senses | Sounds around you, quick listening, 5-4-3-2-1 grounding, savouring (tea or food) |
| Mindfulness | One-minute pause, mindful breathing (2–30 min), breath counting, thoughts as clouds, open awareness, loving-kindness, S.T.O.P., self-compassion break, letting worries rest, mantra, silent sitting |
| Visualization | A calm place, forest walk, light through the body, see the day go well (morning) |
| Movement | Seated stretch, shake and settle, mindful walking (eyes open) |
| Affirmations | One kind phrase (1–2 min), calm and safe, kindness to myself, steady confidence, gratitude, morning intention, letting the day go |

- **Sessions**: yours (most recently played first) and the ready-made ones (those that suit the time of day first). Each row has Start and a details button; the details sheet lists the practices and sound, with Start, Edit, Edit a copy and Delete.
- **Build**: pick a target length (5–45 min or any number, in one sideways-scrolling row), add practices, adjust minutes, reorder or remove them from the row's own buttons. "Suggest a mix" fills exactly the time you chose, and "Fit to N min" (shown only when you are off target) rescales what you picked. The session's sound folds into one line that shows the current choice. Breathing can be set by rounds instead of minutes (the block then lasts exactly as long as its rounds need, and Fit leaves it alone). Each type also has a "Surprise" choice that plays a different practice of that type each day, only from those that suit the time of day (Surprise breathing can be set by rounds too); Surprise leaves out practices that need props, space or the very end of a session (savouring, mindful walking, drift to sleep) (`pickDaily` in js/engine.js; the log records the one that played). Practices whose spoken words belong to a time of day (only Morning intention and Letting the day go) and ready-made sessions named for one carry a Morning or Evening tag; everything else, every breathing pattern included, suits any hour. The closing never says "into your day", since sessions also end at night; after an eyes-open practice it doesn't ask you to open your eyes, and after drift to sleep there is no closing at all. (`tod` in js/content.js; morning is 4:00–11:59, daytime 12:00–16:59, evening the rest). Each session can keep its own voice, music and nature sound, or follow Settings; the start screen can change them for one run.
- **Player**: one flowing session. Posture is set once at the start; between practices there is a single comfort check (no bell), and one shared closing at the end. Spoken guidance in a natural recorded voice (two female, one male, chosen in Settings). Breathing has no pings and no counting aloud: the first round says "Breathe in", "Hold", "Breathe out" at each change, then only a short "In", "Hold" or "Out". The count and the round ("Round 2 of 6" when set by rounds) show inside the circle. Background defaults to Warm pads music with Forest birds. A new version applies itself once it has downloaded, never in the middle of a session; Settings shows the version number (keep APP_VERSION in js/app.js in step with VERSION in sw.js). Affirmations and loving-kindness gently repeat the phrase every 15–20 seconds instead of leaving long silences. Background music (8 tracks) and nature sounds (6) can play together, softly under the voice, dipping while it speaks and fading out during sound practices. Pause, skip and end are all supported.
- **Today**: a 7-day dot row (tap it for the log), the one-minute pause, your sessions with the most recently played first, and up to three ready-made sessions that suit the time of day.
- **Log**: this week's minutes with one bar per day (compared with last week), and a month calendar shaded by minutes a day that pages back to your first entry. Tap a day or bar to see just that day. Entries are grouped by day for the month shown; tap one to see its practices, change how you felt or the note, or delete it. All-time totals and the longest run of days sit at the bottom. Export as CSV. The stored entries are unchanged (`stillwell.log`), so older logs show as before.
- **Reminder**: Settings, then Daily reminder, then Add to calendar. This creates a repeating calendar event with an alert, so it fires even when the app is closed.

Scripts are original, written for this app. They follow well-known public techniques (UCLA MARC-style breath, sound and body practice; Dr Weil's 4-7-8; box breathing; resonance breathing at about 5.5 breaths a minute).

## Offline

- After the first visit over http(s), a service worker stores every file on the device (`sw.js`).
- A whole session is planned when you press Begin and timed by the device clock. Bells and background sounds are generated on the device. No network is used during a meditation.
- Speech uses recordings stored in `voice/` (about 16 MB for both voices). The app saves them all to the device in the background the first time it is opened online; Settings shows the progress. Device voices are still available as a fallback, and Settings marks any that need the internet.
- Sessions, log and settings live in this browser's storage on this device. Use Settings, then Export backup, to keep a copy or move to another device.

## Getting it on your phone

Offline mode and keep-screen-on only work from an **https** address (or localhost), so the app needs to be hosted somewhere. Free options: GitHub Pages, Netlify, Cloudflare Pages. Upload this folder as is. Then on the phone, open the address and use **Add to Home Screen** (Safari: Share menu; Chrome: menu). From then on it opens like an app and runs with no connection.

Tips: keep the screen on during a session. "Keep screen on" in Settings does this where the browser supports it. Locking the phone pauses web apps.

## Editing content

All practices and ready-made sessions are in `js/content.js`.
- Breathing variants have a `pattern` of phases (seconds).
- Guided variants have `steps`. Each step's `w` sets its share of the time. Its `min` means the step is only included when the practice is at least that many minutes long.

After changing files, change `VERSION` in `sw.js` so installed copies pick up the update.

## Natural voices

Every spoken line is recorded ahead of time with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), an open-source voice model that runs on this Mac, and saved as an MP3 named after the line (`voice/<voice>/<line id>.mp3`). `voice/manifest.json` lists each recording's length, so the session timeline is exact.

After editing any script text, record the new lines (existing ones are skipped, removed ones deleted), then bump `VERSION` in `sw.js`:

```bash
~/.cache/stillwell-voice/.venv/bin/python -I tools/record_voices.py
```

Setup steps for a new machine, and the voice and speed settings, are at the top of `tools/record_voices.py`. Lines that have no recording yet are read by the device voice instead. To compare voices, `--samples samples` writes a short clip for each voice in `SAMPLE_VOICES`; to switch, change `model` in `VOICES`, bump `FX_VERSION`, and run the script with `--force`. Each recording is slowed slightly, given longer pauses between sentences, warmed and placed in a soft room (`calm_fx`).

## ElevenLabs voices (paid, optional)

`tools/record_elevenlabs.py` records the same lines with ElevenLabs voices, with no reverb or tone shaping, only longer pauses between sentences and even loudness. One credit per character: about 11,600 per voice for the whole app, so two voices fit the Starter plan's 30,000 a month. The script prints the cost and sends nothing until you add `--yes`, and it skips lines that already have a recording.

The API key lives in `~/.cache/stillwell-voice/elevenlabs.key`, outside the app folder, because the app folder is served to the browser. Recordings are kept on this Mac; the app never contacts ElevenLabs.

## Music and nature sounds

`audio/music/` (8 loops) and `audio/nature/` (6 loops) are composed by `tools/make_music.py`: everything is synthesised on this Mac, nothing is downloaded, so there are no licences to worry about. Each loop is seamless. Rebuild with `~/.cache/stillwell-voice/.venv/bin/python -I tools/make_music.py build`, or `samples` for 45-second previews in `samples/`.

The `tools/` and `samples/` folders aren't needed by the app and can be left out when hosting it.
