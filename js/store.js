'use strict';
/* ============================================================
   Still — Local State, Practice Log, Smart Matcher & URL Parser
   Zero accounts, zero tracking. Everything stays on this phone
   (localStorage), with one-tap JSON backup export/import.
   ============================================================ */
window.StillStore = (() => {
  const VERSION = '1.2.1'; // keep in sync with sw.js
  const KEY = 'still:v1';
  const LANGUAGES = [
    { id: 'en', label: 'English', search: 'English inglés' },
    { id: 'es', label: 'Español', search: 'Español Spanish castellano' },
  ];
  function clipLanguage(value) {
    return LANGUAGES.some(l => l.id === value) ? value : 'en';
  }
  function preferredLanguage(value) {
    return value === 'both' ? value : clipLanguage(value);
  }

  const DURATION_BUCKETS = [
    { id: '3',  label: '~3m',  target: 180,  min: 60,   max: 255,      desc: 'Quick breath & reset' },
    { id: '5',  label: '5m',   target: 300,  min: 225,  max: 420,      desc: 'Five-minute sit' },
    { id: '10', label: '10m',  target: 600,  min: 421,  max: 780,      desc: 'Daily anchor' },
    { id: '15', label: '15m',  target: 900,  min: 781,  max: 1080,     desc: 'Unhurried depth' },
    { id: '20', label: '20m',  target: 1200, min: 1081, max: 1500,     desc: 'Deep practice' },
    { id: '30', label: '30m+', target: 2100, min: 1501, max: Infinity, desc: 'Immersion & talks' },
  ];

  const PRACTICES = [
    { id: 'guided',     label: 'Guided Sit' },
    { id: 'wonder',     label: 'Wonder & Play' },
    { id: 'non-dual',   label: 'Non-Dual' },
    { id: 'breath',     label: 'Breath' },
    { id: 'reset',      label: 'Reset' },
    { id: 'body-scan',  label: 'Body Scan' },
    { id: 'sleep-nsdr', label: 'Sleep & NSDR' },
    { id: 'metta',      label: 'Metta' },
    { id: 'walking',    label: 'Walking' },
    { id: 'talk',       label: 'Dharma & Talks' },
  ];

  const FEELINGS = [
    { id: 'clearer', label: 'Clearer' },
    { id: 'lighter', label: 'Lighter' },
    { id: 'calm',    label: 'Calm' },
    { id: 'curious', label: 'Curious' },
    { id: 'rested',  label: 'Rested' },
  ];

  const SPARKS = [
    { text: 'You do not listen to music to get to the end of the song.', by: 'Alan Watts' },
    { text: 'Notice how much happens when you stop trying to control what happens next.', by: 'Sam Harris' },
    { text: 'The moment you look at a thought, it stops pretending to be reality.', by: 'Anthony de Mello' },
    { text: 'The beauty of a flower is not diminished by knowing its cells — it only gets deeper.', by: 'Richard Feynman' },
    { text: 'Let the mind play instead of treating it like a problem to solve.', by: 'James Low' },
    { text: 'Flow with whatever may happen and let your mind be free.', by: 'Zhuangzi' },
    { text: 'We are all just walking each other home.', by: 'Ram Dass' },
    { text: 'Hold your reality tunnels lightly; certainty is heavier than curiosity.', by: 'Robert Anton Wilson' },
    { text: 'Ways of looking are not fixed — you can always loosen the frame.', by: 'Rob Burbea' },
    { text: 'Time is the substance I am made of — a river that sweeps me along, and I am the river.', by: 'Jorge Luis Borges' },
  ];

  function defaults() {
    return {
      v: 2,
      settings: {
        theme: 'auto',          // auto | light | dark
        bellTone: 'bowl',       // bowl | gong | chime
        clipClosingBell: true,
        autoDimSec: 25,         // 0 | 25 | 45
        preferAudio: false,
        languages: 'en',
        playbackRate: 1,
        dailyGoalMin: 5,        // 5 | 10 | 15 | 20
        weeklyDaysGoal: 5,
        timer: {
          minutes: 10,
          prepSec: 10,
          intervalMin: 0,
          ambient: 'none',
          ambientVol: 0.22,
        },
      },
      sessions: [],             // { id, clipId, title, speaker, speakerId, durationSec, completedAt, mode, feeling, note }
      favorites: [],            // clipIds
      recent: [],               // { clipId, playedAt, positionSec }
      customClips: [],          // user-added clips (same schema)
      lastBucket: '5',
    };
  }

  /* Records from storage or a backup file are untrusted: drop anything that would crash stats/rendering */
  function cleanSessions(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter(x => x && typeof x === 'object' && Number.isFinite(Number(x.completedAt)))
      .map(x => ({
        ...x,
        id: String(x.id || ('s_' + Number(x.completedAt).toString(36))),
        title: String(x.title || 'Sit'),
        speaker: String(x.speaker || ''),
        completedAt: Number(x.completedAt),
        durationSec: Math.max(0, Number(x.durationSec) || 60),
      }));
  }
  function cleanIds(list) {
    return Array.isArray(list) ? list.filter(x => typeof x === 'string') : [];
  }
  function cleanRecent(list) {
    return Array.isArray(list) ? list.filter(x => x && typeof x === 'object' && typeof x.clipId === 'string') : [];
  }

  function load() {
    const base = defaults();
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return base;
      const d = JSON.parse(raw);
      return {
        ...base,
        ...d,
        settings: {
          ...base.settings,
          ...(d.settings || {}),
          languages: preferredLanguage(d.settings?.languages),
          timer: { ...base.settings.timer, ...((d.settings && d.settings.timer) || {}) },
        },
        sessions: cleanSessions(d.sessions),
        favorites: cleanIds(d.favorites),
        recent: cleanRecent(d.recent),
        customClips: Array.isArray(d.customClips) ? d.customClips.map(sanitizeCustomClip).filter(Boolean) : [],
      };
    } catch (_) {
      return base;
    }
  }

  let state = load();
  let saveTimer = null;
  let storageFailed = false;

  function save(now = false) {
    clearTimeout(saveTimer);
    saveTimer = null;
    const write = () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
        storageFailed = false;
      } catch (_) {
        storageFailed = true;
      }
    };
    if (now) write();
    else saveTimer = setTimeout(write, 180);
  }

  // Flush any debounced save before iOS suspends or closes the PWA
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', () => { if (saveTimer) save(true); });
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && saveTimer) save(true);
      });
    }
  }

  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (_) {}

  function safeHttpUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    try {
      const u = new URL(raw);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.toString() : '';
    } catch (_) {
      return '';
    }
  }

  /* ---------------- date & formatting helpers ---------------- */
  const pad2 = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
    return `${m}:${pad2(s)}`;
  }

  function fmtMinLabel(sec) {
    const m = Math.max(1, Math.round((sec || 0) / 60));
    return `${m} min`;
  }

  function timeOfDay(now = new Date()) {
    const h = now.getHours();
    if (h >= 5 && h < 12) return 'morning';
    if (h >= 12 && h < 17) return 'afternoon';
    if (h >= 17 && h < 21) return 'evening';
    return 'night';
  }

  function greeting(now = new Date()) {
    const tod = timeOfDay(now);
    if (tod === 'morning') return 'Good morning';
    if (tod === 'afternoon') return 'Good afternoon';
    if (tod === 'evening') return 'Good evening';
    return 'Quiet night';
  }

  function dailySpark(now = new Date()) {
    const dayNum = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    return SPARKS[Math.abs(dayNum) % SPARKS.length];
  }

  /* ---------------- stats & streak computation ---------------- */
  function computeStats(now = new Date()) {
    const sessions = state.sessions;
    const totalSec = sessions.reduce((a, s) => a + (s.durationSec || 0), 0);
    const totalMinutes = Math.round(totalSec / 60);
    const totalSits = sessions.length;

    // Group minutes by local YYYY-MM-DD
    const byDay = {};
    const byDaySec = {};
    for (const s of sessions) {
      const d = new Date(s.completedAt);
      if (isNaN(d.getTime())) continue;
      const k = ymd(d);
      byDaySec[k] = (byDaySec[k] || 0) + (s.durationSec || 60);
      byDay[k] = Math.max(1, Math.round(byDaySec[k] / 60));
    }

    const todayKey = ymd(now);
    const todayMinutes = Math.round((byDaySec[todayKey] || 0) / 60);
    const dailyGoalMin = state.settings.dailyGoalMin || 5;
    const todayPct = Math.min(100, Math.round(((byDaySec[todayKey] || 0) / (dailyGoalMin * 60)) * 100));

    // Current streak: counts consecutive days ending today or yesterday
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yestKey = ymd(yest);
    let currentStreak = 0;
    let cursor = byDay[todayKey] ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : byDay[yestKey] ? yest : null;
    while (cursor) {
      const k = ymd(cursor);
      if (byDay[k]) {
        currentStreak++;
        cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
      } else {
        break;
      }
    }

    // Humane grace streak: counts active days tolerating a single 1-day rest gap
    let graceStreak = 0;
    const twoDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2);
    let gCursor = byDay[todayKey] ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
      : byDay[yestKey] ? yest
      : byDay[ymd(twoDaysAgo)] ? twoDaysAgo : null;
    let skipped = 0;
    while (gCursor) {
      const k = ymd(gCursor);
      if (byDay[k]) {
        graceStreak++;
        skipped = 0;
      } else if (skipped < 1) {
        skipped++;
      } else {
        break;
      }
      gCursor = new Date(gCursor.getFullYear(), gCursor.getMonth(), gCursor.getDate() - 1);
    }

    // Best streak across all history (active days, tolerating single rest days)
    const daysSorted = Object.keys(byDay).sort();
    let bestStreak = 0;
    let run = 0;
    let prevDate = null;
    for (const k of daysSorted) {
      const [yy, mm, dd] = k.split('-').map(Number);
      const cur = new Date(yy, mm - 1, dd);
      if (prevDate) {
        const diff = Math.round((cur - prevDate) / 86400000);
        run = diff <= 2 ? run + 1 : 1; // same one-rest-day grace as graceStreak
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prevDate = cur;
    }

    // Last 7 calendar days (today + prior 6 days, anchored at local midnight)
    let weekSec = 0;
    let weekSits = 0;
    const weekActiveSet = new Set();
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    for (const s of sessions) {
      if (s.completedAt >= weekStart) {
        weekSec += s.durationSec || 0;
        weekSits++;
        const d = new Date(s.completedAt);
        if (!isNaN(d.getTime())) weekActiveSet.add(ymd(d));
      }
    }

    // 12-week (84 day) heatmap ending today
    const heatmap = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const k = ymd(d);
      heatmap.push({ date: k, minutes: byDay[k] || 0 });
    }

    // Speakers & feelings explored
    const speakerCount = {};
    const speakerIdCount = {};
    const feelingCounts = {};
    for (const s of sessions) {
      const name = s.speaker || 'Silent Timer';
      speakerCount[name] = (speakerCount[name] || 0) + 1;
      if (s.speakerId && s.speakerId !== 'silent' && s.speakerId !== 'breath') {
        speakerIdCount[s.speakerId] = (speakerIdCount[s.speakerId] || 0) + 1;
      }
      if (s.feeling) feelingCounts[s.feeling] = (feelingCounts[s.feeling] || 0) + 1;
    }
    const topSpeakers = Object.entries(speakerCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }));

    return {
      totalMinutes,
      totalSits,
      todayMinutes,
      dailyGoalMin,
      todayPct,
      currentStreak,
      graceStreak,
      bestStreak,
      weekMinutes: Math.round(weekSec / 60),
      weekSits,
      weekDaysActive: weekActiveSet.size,
      weeklyDaysGoal: state.settings.weeklyDaysGoal || 5,
      satToday: !!byDay[todayKey],
      heatmap,
      topSpeakers,
      speakerIdCount,
      feelingCounts,
    };
  }

  /* ---------------- mutations ---------------- */
  function logSession({ clipId = null, title, speaker = 'Silent Timer', speakerId = 'silent', durationSec, mode = 'clip', feeling = '', note = '' }) {
    const entry = {
      id: 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      clipId,
      title: title || 'Silent Sit',
      speaker,
      speakerId,
      durationSec: Math.max(30, Math.round(durationSec || 0)),
      completedAt: Date.now(),
      mode,
      feeling: (feeling || '').trim(),
      note: (note || '').trim(),
    };
    state.sessions.unshift(entry);
    if (state.sessions.length > 1000) state.sessions.length = 1000;
    save(true);
    return entry;
  }

  function updateSessionNote(sessionId, note, feeling = null) {
    const s = state.sessions.find(x => x.id === sessionId);
    if (!s) return false;
    if (note != null) s.note = String(note).trim();
    if (feeling != null) s.feeling = String(feeling).trim();
    save(true);
    return true;
  }

  function deleteSession(sessionId) {
    const idx = state.sessions.findIndex(x => x.id === sessionId);
    if (idx < 0) return false;
    state.sessions.splice(idx, 1);
    save(true);
    return true;
  }

  function toggleFavorite(clipId) {
    const i = state.favorites.indexOf(clipId);
    let fav;
    if (i >= 0) {
      state.favorites.splice(i, 1);
      fav = false;
    } else {
      state.favorites.unshift(clipId);
      fav = true;
    }
    save(true);
    return fav;
  }

  function isFavorite(clipId) {
    return state.favorites.includes(clipId);
  }

  function markRecent(clipId, positionSec = 0) {
    state.recent = state.recent.filter(r => r.clipId !== clipId);
    state.recent.unshift({ clipId, playedAt: Date.now(), positionSec: Math.max(0, Math.floor(positionSec)) });
    if (state.recent.length > 40) state.recent.length = 40;
    save();
  }

  function getRecentEntry(clipId) {
    return state.recent.find(r => r.clipId === clipId) || null;
  }

  function addCustomClip(clip) {
    const clean = {
      ...clip,
      language: clipLanguage(clip.language ?? state.settings.languages),
      id: clip.id || ('custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5)),
      custom: true,
      verifiedAt: ymd(new Date()),
    };
    state.customClips.unshift(clean);
    save(true);
    return clean;
  }

  function removeCustomClip(clipId) {
    state.customClips = state.customClips.filter(c => c.id !== clipId);
    state.favorites = state.favorites.filter(id => id !== clipId);
    state.recent = state.recent.filter(r => r.clipId !== clipId);
    save(true);
  }

  function updateSettings(patch) {
    state.settings = {
      ...state.settings,
      ...patch,
      timer: patch.timer ? { ...state.settings.timer, ...patch.timer } : state.settings.timer,
    };
    save(true);
  }

  function exportBackup() {
    return JSON.stringify({
      app: 'still',
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: state,
    }, null, 2);
  }

  function sanitizeCustomClip(c) {
    if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id) return null;
    const srcUrl = safeHttpUrl(c.sourceUrl);
    if (!srcUrl) return null;
    const isAudio = c.sourceType === 'audio';
    const audioUrl = isAudio ? safeHttpUrl(c.audioUrl) : null;
    if (isAudio && !audioUrl) return null;
    return {
      ...c,
      language: clipLanguage(c.language),
      moods: Array.isArray(c.moods) ? c.moods.filter(m => typeof m === 'string') : [],
      sourceUrl: srcUrl,
      audioUrl,
      thumbnail: c.thumbnail ? safeHttpUrl(c.thumbnail) || null : null,
      custom: true,
    };
  }

  function importBackup(jsonText) {
    const parsed = JSON.parse(jsonText);
    const payload = parsed && parsed.app === 'still' && parsed.data ? parsed.data : parsed;
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.sessions)) {
      throw new Error('Not a valid Still backup file');
    }
    const base = defaults();
    const rawSettings = {
      ...base.settings,
      ...(payload.settings || {}),
      languages: preferredLanguage(payload.settings?.languages),
      timer: { ...base.settings.timer, ...((payload.settings && payload.settings.timer) || {}) },
    };
    rawSettings.dailyGoalMin = Math.max(1, Math.min(180, Number(rawSettings.dailyGoalMin) || 5));
    rawSettings.weeklyDaysGoal = Math.max(1, Math.min(7, Number(rawSettings.weeklyDaysGoal) || 5));
    rawSettings.playbackRate = Math.max(0.5, Math.min(2, Number(rawSettings.playbackRate) || 1));
    rawSettings.timer.minutes = Math.max(1, Math.min(120, Number(rawSettings.timer.minutes) || 10));

    state = {
      ...base,
      ...payload,
      settings: rawSettings,
      sessions: cleanSessions(payload.sessions),
      favorites: cleanIds(payload.favorites),
      recent: cleanRecent(payload.recent),
      customClips: Array.isArray(payload.customClips)
        ? payload.customClips.map(sanitizeCustomClip).filter(Boolean)
        : [],
    };
    save(true);
    return state;
  }

  /* ---------------- Smart Duration & Time-of-Day Matcher ---------------- */
  function bucketFor(bucketId) {
    return DURATION_BUCKETS.find(b => b.id === String(bucketId)) || DURATION_BUCKETS[1];
  }

  function matchClipsForDuration(allClips, bucketId, opts = {}) {
    const { practice = 'all', lockScreenOnly = false, now = new Date(), limit = 12, diversifySpeakers = true } = opts;
    const bucket = bucketFor(bucketId);
    const tod = timeOfDay(now);
    const todTags = {
      morning:   ['morning', 'clarity', 'presence', 'focus', 'waking-up'],
      afternoon: ['reset', 'clarity', 'focus', 'breath', 'stress'],
      evening:   ['evening', 'letting-go', 'calm', 'reflection', 'perspective'],
      night:     ['sleep', 'nsdr', 'evening', 'letting-go', 'calm', 'body-scan'],
    }[tod] || [];

    const recentCutoff = now.getTime() - 48 * 3600 * 1000;
    const recentIds = new Set(state.recent.filter(r => r.playedAt > recentCutoff).map(r => r.clipId));

    const language = state.settings.languages;
    const eligible = c => {
      if (language !== 'both' && (c.language || 'en') !== language) return false;
      if (lockScreenOnly && !c.lockScreenReady) return false;
      return !(practice && practice !== 'all' && c.practice !== practice);
    };
    let pool = allClips.filter(c => eligible(c) && c.durationSec >= bucket.min && c.durationSec <= bucket.max);
    // A thin bucket (e.g. Spanish ~3m has one clip) borrows the nearest neighbours in the same language
    if (pool.length < 3 && practice === 'all') {
      pool = allClips.filter(c => eligible(c) && c.durationSec > 0
        && Math.abs(c.durationSec - bucket.target) <= Math.max(240, bucket.target * 0.55));
    }

    const featuredSpeakers = new Set([
      'sam-harris', 'alan-watts', 'anthony-de-mello', 'rob-burbea',
      'thomas-metzinger', 'james-low', 'john-vervaeke', 'ram-dass',
      'richard-feynman', 'ajahn-brahm', 'terence-mckenna', 'tara-brach',
    ]);

    const scored = pool.map(c => {
      const dist = Math.abs(c.durationSec - bucket.target) / Math.max(180, bucket.target);
      let score = 100 - dist * 42;
      if (featuredSpeakers.has(c.speakerId)) score += 7;
      if (c.guidanceLevel === 'guided' || c.guidanceLevel === 'lightly-guided') score += 6;
      if (state.settings.preferAudio && c.lockScreenReady) score += 14;
      if (c.lockScreenReady) score += 4;
      const moods = Array.isArray(c.moods) ? c.moods : [];
      if (moods.some(m => todTags.includes(m)) || (tod === 'night' && c.practice === 'sleep-nsdr')) score += 10;
      if (recentIds.has(c.id)) score -= 18;
      if (state.favorites.includes(c.id)) score += 3;
      return { clip: c, score };
    });

    scored.sort((a, b) => b.score - a.score);

    if (!diversifySpeakers) return scored.slice(0, limit).map(x => x.clip);

    // Greedily diversify speakers in the top showcase so users see Sam Harris, Alan Watts, Tara Brach, etc.
    const out = [];
    const seenSpeaker = {};
    const deferred = [];
    for (const item of scored) {
      const sp = item.clip.speakerId || item.clip.speaker;
      const n = seenSpeaker[sp] || 0;
      if (n < 1 || out.length >= 6) {
        out.push(item.clip);
        seenSpeaker[sp] = n + 1;
      } else {
        deferred.push(item.clip);
      }
      if (out.length >= limit) break;
    }
    for (const c of deferred) {
      if (out.length >= limit) break;
      out.push(c);
    }
    return out;
  }

  /* ---------------- URL Parser for Custom Clips ---------------- */
  function parseTimestamp(str) {
    if (str == null || str === '') return null;
    if (typeof str === 'number') return Math.max(0, Math.floor(str));
    const s = String(str).trim();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    // mm:ss or hh:mm:ss
    if (/^\d+:\d{1,2}(:\d{1,2})?$/.test(s)) {
      const parts = s.split(':').map(Number);
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    // YouTube 1h2m3s syntax
    const m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (m && (m[1] || m[2] || m[3])) {
      return (parseInt(m[1] || 0, 10) * 3600) + (parseInt(m[2] || 0, 10) * 60) + parseInt(m[3] || 0, 10);
    }
    return null;
  }

  function parseMediaUrl(rawUrl) {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed) return { ok: false, error: 'Paste a YouTube or direct audio URL.' };
    let u;
    try {
      u = new URL(trimmed.startsWith('http') ? trimmed : 'https://' + trimmed);
    } catch (_) {
      return { ok: false, error: 'That does not look like a valid URL.' };
    }
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    // YouTube detection
    let videoId = null;
    if (host === 'youtu.be') {
      videoId = u.pathname.slice(1).split('/')[0];
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') videoId = u.searchParams.get('v');
      else if (u.pathname.startsWith('/shorts/')) videoId = u.pathname.split('/')[2];
      else if (u.pathname.startsWith('/embed/')) videoId = u.pathname.split('/')[2];
      else if (u.pathname.startsWith('/live/')) videoId = u.pathname.split('/')[2];
    }
    if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      const startSec = parseTimestamp(u.searchParams.get('t') || u.searchParams.get('start')) || 0;
      const endSec = parseTimestamp(u.searchParams.get('end'));
      return {
        ok: true,
        sourceType: 'youtube',
        videoId,
        sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        startSec,
        endSec,
        lockScreenReady: false,
      };
    }

    // Direct HTTPS audio detection
    if (u.protocol !== 'https:') {
      return { ok: false, error: 'Audio links must use https:// for iPhone playback.' };
    }
    const lowerPath = u.pathname.toLowerCase();
    const looksAudioExt = /\.(mp3|m4a|aac|wav|mp4|oga|opus|ogg)$/i.test(lowerPath);
    const looksAudioHost = /(libsyn|podbean|buzzsprout|simplecast|cloudfront|archive\.org\/download|dharmaseed\.org\/talks|audiodharma|dhammatalks|megaphone|anchor\.fm|transistor\.fm|captivate\.fm|acast\.com)/i.test(u.href);
    if (!looksAudioExt && !looksAudioHost) {
      return { ok: false, error: 'Paste a YouTube link or a direct HTTPS .mp3 / .m4a audio URL (not a webpage).' };
    }
    return {
      ok: true,
      sourceType: 'audio',
      videoId: null,
      audioUrl: u.toString(),
      sourceUrl: u.toString(),
      thumbnail: null,
      startSec: 0,
      endSec: null,
      lockScreenReady: true,
    };
  }

  return {
    VERSION,
    LANGUAGES,
    DURATION_BUCKETS,
    PRACTICES,
    FEELINGS,
    get state() { return state; },
    get storageFailed() { return storageFailed; },
    save,
    safeHttpUrl,
    fmtDur,
    fmtMinLabel,
    timeOfDay,
    greeting,
    dailySpark,
    computeStats,
    logSession,
    updateSessionNote,
    deleteSession,
    toggleFavorite,
    isFavorite,
    markRecent,
    getRecentEntry,
    addCustomClip,
    removeCustomClip,
    updateSettings,
    exportBackup,
    importBackup,
    bucketFor,
    matchClipsForDuration,
    parseTimestamp,
    parseMediaUrl,
  };
})();
