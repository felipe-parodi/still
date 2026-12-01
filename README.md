# Still

A calm, ad-free meditation and slowing-down PWA for iPhone. Add it to your Home Screen once — pick how many minutes you have (`~3m`, `5m`, `10m`, `15m`, `20m`, `30m+`), roll a pick or browse **148 verified clips across 45 voices**, or sit in silence offline with a synthesized Tibetan singing bowl.

Zero accounts, zero tracking, zero ads. Your history, favorites, custom clips, and settings stay on your phone (with JSON export/import backup).

## What's in it

- **"How long do you have?" launchpad (`Sit`)**: One tap for `~3m`, `5m`, `10m`, `15m`, `20m`, or `30m+`, optional **Lock-screen audio only** toggle, style pills (*Guided*, *Wonder & Play*, *Non-Dual*, *Breath*, *Reset*, *Sleep / NSDR*, *Talks*), and a **Roll** button to flip through matched picks across speakers.
- **148 verified clips across 45 voices (`Library`)**:
  - **63 direct HTTPS MP3 streams** (Internet Archive, Dharma Seed, UCLA Mindful, AudioDharma, Dhammatalks, De Mello Spirituality Center, Pathways with Joseph Campbell, BSWA, Tara Brach, Making Sense, Effortless Mindfulness) — native `<audio>` playback with **iOS Lock-Screen & AirPods controls**.
  - **85 embeddable YouTube clips** — Sam Harris (Waking Up), Alan Watts, Anthony de Mello, Rob Burbea, Thomas Metzinger, James Low, John Vervaeke, Ram Dass, Terence McKenna, Richard Feynman, Robert Anton Wilson, Joseph Campbell, Ajahn Brahm, Douglas Hofstadter, Jorge Luis Borges, Zhuangzi, Duncan Trussell, Andrew Huberman (10/20/30m NSDR), Loch Kelly, Jon Kabat-Zinn, Rupert Spira, Adyashanti, Henry Shukman, Shinzen Young, Thich Nhat Hanh, Yongey Mingyur Rinpoche, and more.
  - **Curated highlights**: Selected talks open straight to a chapter-verified segment (e.g., Sam Harris *Deconstructing the Self*, James Low *Let the Mind Play*, Henry Shukman *Be Still*) with a one-tap **"Hear full talk"** toggle.
  - **Eyes-Closed OLED Dim Mode & Wake Lock**: Keeps the screen gently blacked out while YouTube clips or the silent timer play so iOS doesn't lock mid-sit.
  - **Add Your Own Clip**: Paste any YouTube URL (with optional start/end timestamps) or HTTPS MP3 link right on your phone.
- **60-Second Breath Pacer**: One-tap Physiological Sigh, Box 4-4, or 4-7-8 visual pacer for when you only have a minute to downshift.
- **100% Offline Silent Timer (`Timer`)**: Custom duration (1–60 min), prep countdown, interval bells, synthesized Web Audio singing bowl / temple gong / crystal chime, and offline ambient sound beds (soft rain, warm brown noise, harmonic drone).
- **Encouraging, Low-Friction Tracking (`Practice`)**: Today's slowdown ring (configurable `5 / 10 / 15 / 20 min` goal), humane rhythm streak (1 rest-day grace), 12-week heatmap, **Voices Explored** constellation, optional 1-tap post-sit feeling shift & note, and JSON backup export/import.

## Install on iPhone

Once deployed to GitHub Pages (e.g. `https://pipeparodi.com/still/`):
1. Open the URL in **Safari**.
2. Tap **Share → Add to Home Screen → Add**.
3. Open **Still** from the Home Screen icon (Safari tabs and Home Screen PWAs keep separate `localStorage` on iOS).

## Deploy to GitHub Pages (`pipeparodi.com/still/`)

Matches the `sudoku` deployment model — static files on `main`, zero build step:

```sh
gh repo create felipe-parodi/still --public --source=. --remote=origin --push
gh api repos/felipe-parodi/still/pages -X POST -f source='{"branch":"main","path":"/"}'
```

**Remember:** Bump `VERSION` in both `sw.js` and `js/store.js` before pushing updates so installed phones see the update banner.

## Develop & Verify

```sh
# Preview locally
python3 -m http.server 8651          # http://localhost:8651/

# Unit tests (matcher, streaks, URL parser, catalog invariants)
node tools/test/unit.test.js

# End-to-end tests (iPhone SE & iPhone 13 WebKit + live browser audio)
node tools/test/e2e.test.js
# Or against a live local server (also exercises Service Worker offline reload):
STILL_URL=http://localhost:8651/ node tools/test/e2e.test.js

# Re-verify every clip URL live (YouTube oEmbed/embed/thumb + HTTPS Range GET + ffprobe)
python3 tools/verify_catalog.py

# Regenerate icons from icons/icon.svg
node tools/make_icons.js
```
