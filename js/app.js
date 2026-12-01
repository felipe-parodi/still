'use strict';
/* ============================================================
   Still — Main App Controller
   Four calm screens (Sit, Library, Timer, Practice), full-screen
   dual-engine player, offline silent bell studio, and local log.
   ============================================================ */
(() => {
  const Store = window.StillStore;
  const Bell = window.StillBell;
  const Player = window.StillPlayer;

  const $ = id => document.getElementById(id);

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M7.5 5.2v13.6L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.4s-7.4-4.7-9.2-9C1.4 7.8 3.7 4.6 7 4.6c2 0 3.7 1.1 5 2.7 1.3-1.6 3-2.7 5-2.7 3.3 0 5.6 3.2 4.2 6.8-1.8 4.3-9.2 9-9.2 9z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24"><path d="M16 4h4v4M4 20l16-16M16 20h4v-4M4 4l5.5 5.5M14.5 14.5L20 20"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.8"/><path d="M16.2 16.2L20.5 20.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8.5 11V7.8a3.5 3.5 0 0 1 7 0V11"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6.5 16.5h11l-1.3-2.2V10a4.2 4.2 0 0 0-8.4 0v4.3z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20.2 14.4A8.2 8.2 0 0 1 9.6 3.8a8.4 8.4 0 1 0 10.6 10.6z"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9.5 4h5M6.5 7l1 13h9l1-13"/></svg>',
    loader: '<svg viewBox="0 0 24 24" class="spin"><path d="M12 3a9 9 0 1 0 9 9"/></svg>',
    chev: '<svg viewBox="0 0 24 24" class="chev"><path d="M9 5l7 7-7 7"/></svg>',
    audio: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="13.5" width="4" height="6.5" rx="1.6"/><rect x="16.5" y="13.5" width="4" height="6.5" rx="1.6"/></svg>',
    wind: '<svg viewBox="0 0 24 24"><path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.8M9.5 3h5"/></svg>',
  };

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function fmtMinutes(min) {
    min = Math.max(0, Math.round(min || 0));
    if (min < 60) return `${min}<small>m</small>`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}<small>h</small> ${m}<small>m</small>` : `${h}<small>h</small>`;
  }

  function goalRing(pct, r = 9) {
    const circ = 2 * Math.PI * r;
    const off = circ * (1 - Math.max(0, Math.min(100, pct)) / 100);
    const size = (r + 2.5) * 2;
    return `<svg class="goal-ring" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle class="bg" cx="${size / 2}" cy="${size / 2}" r="${r}"/>
      <circle class="fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}"${pct <= 0 ? ' style="opacity:0"' : ''}/>
    </svg>`;
  }

  /** Set --pct on a range input so the track shows filled progress (WebKit has no ::range-progress). */
  function paintRange(el) {
    if (!el) return;
    const min = Number(el.min) || 0;
    const max = Number(el.max) || 100;
    const pct = max > min ? ((Number(el.value) - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--pct', `${Math.max(0, Math.min(100, pct)).toFixed(2)}%`);
  }

  /* ---------------- catalog & UI state ---------------- */
  let catalog = { clips: [], speakers: [], collections: [], meta: {} };
  let catalogLoadFailed = false;
  let swWaiting = null;
  let reloadPending = false;
  let updateConfirmed = false;
  let swReg = null;
  let toastTimer = null;
  let playerExpanded = false;
  let scrubbing = false;
  let pickedClipId = null; // Sit pick pinned by id: re-scoring after a play must not shift it
  let lastSyncedCardKey = '';

  const ui = {
    tab: 'sit',
    sitBucket: Store.state.lastBucket || '5',
    sitPractice: 'all',
    sitLockOnly: false,
    libQuery: '',
    libBucket: 'all',
    libSource: 'all',        // all | audio | youtube | custom
    libPractice: 'all',
    libLanguage: 'all',
    libSort: 'all',
    libSpeaker: 'all',
    libCollection: 'all',
  };

  /* ---------------- 60-second interactive breath pacer state ---------------- */
  const BREATH_PATTERNS = {
    sigh: {
      name: 'Physiological Sigh',
      desc: 'Breathe in through your nose, take a second small sip of air, then breathe out slowly.',
      phases: [
        { cue: 'Inhale', sec: 2.2, scale: 1.48 },
        { cue: 'Top up', sec: 1.1, scale: 1.72 },
        { cue: 'Long exhale', sec: 6.0, scale: 0.88 },
      ],
    },
    box: {
      name: 'Box Breathing',
      desc: 'Inhale, hold, exhale, and hold again for four counts each.',
      phases: [
        { cue: 'Inhale', sec: 4.0, scale: 1.65 },
        { cue: 'Hold', sec: 4.0, scale: 1.65 },
        { cue: 'Exhale', sec: 4.0, scale: 0.88 },
        { cue: 'Hold', sec: 4.0, scale: 0.88 },
      ],
    },
    calming: {
      name: '4 · 7 · 8 Wind-Down',
      desc: 'Breathe in for four counts, hold for seven, and breathe out for eight.',
      phases: [
        { cue: 'Inhale', sec: 4.0, scale: 1.65 },
        { cue: 'Hold', sec: 7.0, scale: 1.65 },
        { cue: 'Exhale', sec: 8.0, scale: 0.86 },
      ],
    },
  };
  let breathState = null; // { patternKey, totalSec, endsAt, phaseIdx, phaseEndsAt, rafId, timerId, running }

  /* ---------------- silent timer state ---------------- */
  const timer = {
    status: 'idle',          // idle | prep | running | paused
    pausedFrom: 'running',   // 'prep' | 'running'
    totalSec: (Store.state.settings.timer.minutes || 10) * 60,
    remainingSec: (Store.state.settings.timer.minutes || 10) * 60,
    prepRemainingSec: 0,
    endsAt: 0,
    prepEndsAt: 0,
    startedAt: 0,
    lastIntervalIndex: 0,
    tickId: null,
    dimmed: false,
  };
  let screenLock = null;
  let lockPending = false;
  let lockWanted = false;

  async function syncWakeLock() {
    if (!navigator.wakeLock) return;
    const p = Player.state;
    const wanted = !document.hidden && (['running', 'prep'].includes(timer.status)
      || !!breathState?.running || (p.clip?.sourceType === 'youtube' && p.status === 'playing'));
    if (wanted === lockWanted) return;
    lockWanted = wanted;
    if (!wanted) {
      screenLock?.release().catch(() => {});
      screenLock = null;
    } else if (!lockPending) {
      lockPending = true;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (!lockWanted) lock.release().catch(() => {});
        else {
          screenLock = lock;
          // iOS can drop the lock on its own (low power, call); forget it so the next sync asks again
          lock.addEventListener('release', () => { if (screenLock === lock) { screenLock = null; lockWanted = false; } });
        }
      } catch (_) {} finally { lockPending = false; }
    }
  }
  document.addEventListener('visibilitychange', syncWakeLock);

  let topOverlay = null;
  let returnFocus = null;
  function syncBodyModalLock() {
    const overlay = !$('dim-veil').hidden ? $('dim-veil')
      : !$('sheet-root').hidden ? $('sheet') : !$('player-sheet').hidden ? $('player-sheet') : null;
    if (topOverlay === overlay) return;
    if (!topOverlay) returnFocus = document.activeElement;
    topOverlay = overlay;
    document.body.classList.toggle('modal-open', !!overlay);
    for (const id of ['app', 'tabbar', 'mini-player', 'player-sheet', 'sheet-root']) {
      const el = $(id);
      if (el) el.inert = !!overlay && !el.contains(overlay);
    }
    if (overlay) overlay.focus({ preventScroll: true });
    else {
      const original = returnFocus?.isConnected && returnFocus !== document.body ? returnFocus : null;
      const opener = returnFocus?.dataset.act;
      const replacement = opener && $('screen-' + ui.tab).querySelector(`[data-act="${CSS.escape(opener)}"]`);
      (original || replacement || document.querySelector('#tabbar [aria-current]'))?.focus({ preventScroll: true });
      returnFocus = null;
    }
  }

  function setBtnIcon(btn, key, html) {
    if (!btn || btn.dataset.icon === key) return;
    btn.dataset.icon = key;
    btn.innerHTML = html;
  }

  function syncActiveClipCards(pState) {
    const cid = pState.clip ? pState.clip.id : '';
    const playing = pState.status === 'playing';
    const key = `${cid}:${playing ? 1 : 0}`;
    if (key === lastSyncedCardKey) return;
    lastSyncedCardKey = key;
    document.querySelectorAll('.clip-card').forEach(card => {
      const id = card.dataset.clipId;
      const isCur = id === cid;
      card.classList.toggle('playing', isCur);
      const av = card.querySelector('.clip-avatar');
      if (av) {
        const spIni = av.dataset.ini || '';
        const targetKey = isCur && playing ? 'pause' : 'ini';
        setBtnIcon(av, targetKey, targetKey === 'pause' ? ICONS.pause : esc(spIni));
        av.setAttribute('aria-label', (targetKey === 'pause' ? 'Pause ' : 'Play ') + card.querySelector('.clip-title').textContent);
      }
    });
  }

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function allClips() {
    return [...(Store.state.customClips || []), ...(catalog.clips || [])];
  }

  function findClip(id) {
    return allClips().find(c => c.id === id) || null;
  }

  function speakerInfo(speakerId) {
    return (catalog.speakers || []).find(s => s.id === speakerId) || null;
  }

  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function applyTheme() {
    const t = Store.state.settings.theme || 'auto';
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    const dark = t === 'dark' || (t === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = $('meta-theme-color');
    if (meta) meta.setAttribute('content', dark ? '#000000' : '#f2f2ef');
  }
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  }

  function practiceLabel(id) {
    const p = Store.PRACTICES.find(x => x.id === id);
    return p ? p.label : (id || 'Guided');
  }

  function relDate(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const tStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (sameDay) return `Today · ${tStr}`;
    if (d.toDateString() === yest.toDateString()) return `Yesterday · ${tStr}`;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ` · ${tStr}`;
  }

  /* ---------------- shared clip row markup ---------------- */
  function renderClipCard(c) {
    const pState = Player.state;
    const isCurrent = pState.clip && pState.clip.id === c.id;
    const fav = Store.isFavorite(c.id);
    const srcBadge = c.lockScreenReady
      ? `<span class="badge-src audio" title="Plays with the screen locked" aria-label="Lock-screen audio">${ICONS.audio}</span>`
      : '';
    const ini = initials(c.speaker);
    const isPlayingCur = isCurrent && pState.status === 'playing';
    return `
      <article class="clip-card${isCurrent ? ' playing' : ''}" data-clip-id="${esc(c.id)}">
        <button class="clip-avatar"
                data-act="card-toggle" data-id="${esc(c.id)}" data-ini="${esc(ini)}"
                data-icon="${isPlayingCur ? 'pause' : 'ini'}"
                aria-label="${isPlayingCur ? 'Pause' : 'Play'} ${esc(c.title)}">
          ${isPlayingCur ? ICONS.pause : esc(ini)}
        </button>
        <div class="clip-main" data-act="play-clip" data-id="${esc(c.id)}" role="button" tabindex="0">
          <div class="clip-title">${esc(c.title)}</div>
          <div class="clip-meta">
            ${srcBadge}<span>${esc(c.speaker)} · ${esc(c.custom ? 'Yours' : practiceLabel(c.practice))}</span>
          </div>
        </div>
        <div class="clip-right">
          <span class="clip-dur">${c.durationSec ? Store.fmtMinLabel(c.durationSec) : '—'}</span>
          <button class="clip-fav${fav ? ' on' : ''}" data-act="toggle-fav" data-id="${esc(c.id)}" aria-label="${fav ? 'Remove from saved' : 'Save'}" aria-pressed="${fav}">
            ${ICONS.heart}
          </button>
        </div>
      </article>
    `;
  }

  // Updates surface as the global #update-btn pill at the top (see registerSW), not inline
  function updateBannerHtml() { return ''; }

  // Something the user would lose on reload: a sit in progress, a loaded clip, or an open sheet (form, note)
  function isBusy() {
    const p = Player.state;
    return timer.status !== 'idle'
      || !!(p.clip && ['playing', 'loading', 'paused'].includes(p.status))
      || !!(breathState && breathState.running)
      || !$('sheet-root').hidden;
  }

  /* ---------------- SCREEN 1: SIT (Quick Start) ---------------- */
  function getSitMatches() {
    return Store.matchClipsForDuration(allClips(), ui.sitBucket, {
      practice: ui.sitPractice,
      lockScreenOnly: ui.sitLockOnly,
      limit: Infinity,
      diversifySpeakers: true,
    });
  }

  function currentPick(matches) {
    if (!matches.length) return null;
    return matches.find(c => c.id === pickedClipId) || matches[0];
  }

  const SIT_STYLES = [
    { id: 'all', label: 'Any style' },
    { id: 'guided', label: 'Guided' },
    { id: 'wonder', label: 'Wonder' },
    { id: 'non-dual', label: 'Non-dual' },
    { id: 'breath', label: 'Breath' },
    { id: 'reset', label: 'Reset' },
    { id: 'sleep-nsdr', label: 'Sleep' },
    { id: 'talk', label: 'Talks' },
  ];

  function renderSit() {
    const el = $('screen-sit');
    const stats = Store.computeStats();
    const bucket = Store.bucketFor(ui.sitBucket);
    const matches = getSitMatches();
    const featured = currentPick(matches);
    const rest = matches.filter(c => c !== featured);
    const spark = Store.dailySpark();
    const now = new Date();
    const dateLine = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

    let body;
    if (catalogLoadFailed && !allClips().length) {
      body = `<div class="group empty-state">Couldn't load the clips. Check your connection.<br><button class="text-btn" data-act="retry-catalog">Try again</button></div>`;
    } else if (!featured) {
      body = `<div class="group empty-state">No clips fit this length and these settings.<br>
        ${ui.sitPractice !== 'all' || ui.sitLockOnly
          ? '<button class="text-btn" data-act="sit-reset-filters">Clear style and audio filters</button>'
          : '<button class="text-btn" data-act="open-settings">Change languages</button>'}</div>`;
    } else {
      const audioNote = featured.lockScreenReady ? `<span class="badge-src audio">${ICONS.audio}</span><span>Audio</span>` : '<span>Video</span>';
      body = `
        <section class="pick" aria-label="Suggested clip">
          <div class="pick-body" data-act="sit-play-pick" role="button" tabindex="0">
            <div class="pick-kicker">
              <span class="who">${esc(featured.speaker)}</span>
              <span>·</span><span>${Store.fmtMinLabel(featured.durationSec)}</span>
              <span>·</span>${audioNote}
            </div>
            <div class="pick-title">${esc(featured.title)}</div>
            ${featured.description ? `<div class="pick-desc">${esc(featured.description)}</div>` : ''}
          </div>
          <div class="cta-row">
            <button class="primary-btn" data-act="sit-play-pick">${ICONS.play}<span>Play</span></button>
            <button class="secondary-btn square" data-act="sit-shuffle" aria-label="Suggest another" title="Suggest another" ${matches.length > 1 ? '' : 'disabled'}>${ICONS.shuffle}</button>
          </div>
        </section>
        ${rest.length ? `
          <section class="stack">
            <div class="sec-head">
              <span class="sec-title">More around ${esc(bucket.label.replace('~', ''))}</span>
              ${rest.length > 5 ? `<button class="text-btn" data-act="sit-see-all">See all ${matches.length}</button>` : ''}
            </div>
            <div class="clip-list">${rest.slice(0, 5).map(renderClipCard).join('')}</div>
          </section>` : ''}
      `;
    }

    const recentClips = (Store.state.recent || [])
      .map(r => findClip(r.clipId))
      .filter(Boolean)
      .slice(0, 3);

    el.innerHTML = `
      <header class="top-bar">
        <div>
          <div class="eyebrow">${esc(dateLine)}</div>
          <h1>Sit</h1>
        </div>
        <div class="top-actions">
          <button class="today-ring" data-act="goto-practice" aria-label="Today: ${stats.todayMinutes} of ${stats.dailyGoalMin} minutes">
            ${goalRing(stats.todayPct)}
            <span>${stats.todayMinutes}m</span>
          </button>
        </div>
      </header>

      ${updateBannerHtml()}

      <section class="stack" aria-label="Choose session length">
        <div class="sec-head"><span class="sec-title">How long do you have?</span></div>
        <div class="seg full lg" role="radiogroup" aria-label="Session length">
          ${Store.DURATION_BUCKETS.map(b => `
            <button class="${ui.sitBucket === b.id ? 'active' : ''}"
                    data-act="sit-bucket" data-bucket="${b.id}"
                    role="radio" aria-checked="${ui.sitBucket === b.id}">${esc(b.label)}</button>
          `).join('')}
        </div>
        <div class="chip-row">
          ${SIT_STYLES.map(p => `
            <button class="chip${ui.sitPractice === p.id ? ' active' : ''}" data-act="sit-practice" data-practice="${p.id}" aria-pressed="${ui.sitPractice === p.id}">${esc(p.label)}</button>
          `).join('')}
          <button class="chip${ui.sitLockOnly ? ' lock-on' : ''}" data-act="sit-lock-toggle" aria-pressed="${ui.sitLockOnly}" title="Only clips that keep playing with the screen locked">
            ${ICONS.audio}<span>Audio only</span>
          </button>
        </div>
      </section>

      ${body}

      <section class="stack">
        <div class="sec-head"><span class="sec-title">Without a voice</span></div>
        <div class="group">
          <button class="row tap" data-act="open-breath">
            <span class="row-icon">${ICONS.wind}</span>
            <span class="row-main">
              <span class="row-title">Breathe for a minute</span>
              <span class="row-sub">Sigh, box, or 4-7-8 pacing</span>
            </span>
            ${ICONS.chev}
          </button>
          <div class="row">
            <span class="row-icon">${ICONS.timer}</span>
            <span class="row-main">
              <span class="row-title">Silent timer</span>
              <span class="row-sub">Bells only, works offline</span>
            </span>
            <span class="mini-btns">
              <button data-act="quick-silent" data-min="5" aria-label="Start a 5-minute silent sit">5</button>
              <button data-act="quick-silent" data-min="10" aria-label="Start a 10-minute silent sit">10</button>
              <button data-act="quick-silent" data-min="20" aria-label="Start a 20-minute silent sit">20</button>
            </span>
          </div>
        </div>
      </section>

      ${recentClips.length ? `
        <section class="stack">
          <div class="sec-head"><span class="sec-title">Recently played</span></div>
          <div class="clip-list">${recentClips.map(renderClipCard).join('')}</div>
        </section>` : ''}

      <figure class="quote">
        <p>“${esc(spark.text)}”</p>
        <cite>${esc(spark.by)}</cite>
      </figure>
    `;
  }

  /* ---------------- SCREEN 2: LIBRARY ---------------- */
  const searchText = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const languageOptions = Store.LANGUAGES.map(l => [l.id, l.label]);

  function filterLibraryClips() {
    const q = searchText(ui.libQuery.trim());
    const bucket = ui.libBucket !== 'all' ? Store.bucketFor(ui.libBucket) : null;
    const coll = ui.libCollection !== 'all'
      ? (catalog.collections || []).find(x => x.id === ui.libCollection)
      : null;

    const filtered = allClips().filter(c => {
      const language = c.language || 'en';
      if (ui.libLanguage !== 'all' && language !== ui.libLanguage) return false;
      if (coll) {
        if (coll.clipIds && coll.clipIds.length) {
          if (!coll.clipIds.includes(c.id)) return false;
        } else if (coll.filter) {
          const f = coll.filter;
          if (f.language && language !== f.language) return false;
          if (f.speakerIds && !f.speakerIds.includes(c.speakerId)) return false;
          if (f.practices && !f.practices.includes(c.practice)) return false;
          if (f.maxDur && c.durationSec > f.maxDur) return false;
          if (f.minDur && c.durationSec < f.minDur) return false;
          if (f.lockScreenReady && !c.lockScreenReady) return false;
        }
      }
      if (ui.libSpeaker !== 'all' && c.speakerId !== ui.libSpeaker) return false;
      if (ui.libPractice !== 'all' && c.practice !== ui.libPractice) return false;
      if (ui.libSource === 'audio' && !c.lockScreenReady) return false;
      if (ui.libSource === 'youtube' && c.sourceType !== 'youtube') return false;
      if (ui.libSource === 'custom' && !c.custom) return false;
      if (bucket && (c.durationSec < bucket.min || c.durationSec > bucket.max)) return false;
      if (q) {
        const lang = Store.LANGUAGES.find(l => l.id === language);
        const hay = searchText(`${c.title} ${c.speaker} ${c.tradition || ''} ${c.practice} ${c.description || ''} ${(c.moods || []).join(' ')} ${c.sourceName || ''} ${lang?.search || language}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (ui.libSort !== 'all') {
      filtered.sort((a, b) => Number(b.language === ui.libSort) - Number(a.language === ui.libSort));
    }
    return filtered;
  }

  function renderLibraryResultsOnly() {
    const wrap = $('lib-results-wrap');
    if (!wrap) return;
    const filtered = filterLibraryClips();
    const hasFilters = ui.libQuery || ui.libBucket !== 'all' || ui.libSource !== 'all' || ui.libPractice !== 'all' || ui.libSpeaker !== 'all' || ui.libCollection !== 'all' || ui.libLanguage !== 'all';
    const clearBtn = $('lib-clear-btn');
    if (clearBtn) clearBtn.hidden = !ui.libQuery;
    const collSec = $('lib-coll-sec');
    if (collSec) collSec.hidden = Boolean(ui.libQuery) || ui.libSpeaker !== 'all';

    wrap.innerHTML = `
      <div class="sec-head">
        <span class="sec-title">${hasFilters ? `${filtered.length} ${filtered.length === 1 ? 'clip' : 'clips'}` : 'All clips'}</span>
        ${hasFilters ? '<button class="text-btn" data-act="lib-reset">Clear filters</button>' : `<span class="sec-meta">${filtered.length}</span>`}
      </div>
      ${filtered.length
        ? `<div class="clip-list">${filtered.map(renderClipCard).join('')}</div>`
        : '<div class="group empty-state">Nothing matches.<br><button class="text-btn" data-act="lib-reset">Clear filters</button></div>'}
    `;
  }

  function chipSelect(filter, value, allLabel, options) {
    const set = value !== 'all';
    return `
      <label class="chip-select${set ? ' set' : ''}">
        <span>${esc(set ? ((options.find(o => o[0] === value) || [0, allLabel])[1]) : allLabel)}</span>
        <select data-filter="${filter}" aria-label="${esc(allLabel)}">
          <option value="all"${set ? '' : ' selected'}>${esc(allLabel)}</option>
          ${options.map(([v, l]) => `<option value="${esc(v)}"${value === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}
        </select>
      </label>`;
  }

  function renderLibrary() {
    const el = $('screen-library');

    const counts = {};
    const clips = allClips();
    for (const c of clips) {
      if (ui.libLanguage === 'all' || (c.language || 'en') === ui.libLanguage) {
        counts[c.speakerId] = (counts[c.speakerId] || 0) + 1;
      }
    }

    const speakersList = (catalog.speakers || []).filter(s => counts[s.id] || s.id === ui.libSpeaker);
    for (const c of (Store.state.customClips || [])) {
      if ((counts[c.speakerId] || c.speakerId === ui.libSpeaker) && !speakersList.some(s => s.id === c.speakerId)) {
        speakersList.unshift({ id: c.speakerId, name: c.speaker, tradition: c.tradition || 'Personal', bio: 'Added by you.' });
      }
    }
    const activeSpeaker = ui.libSpeaker !== 'all' ? speakersList.find(s => s.id === ui.libSpeaker) : null;
    // Keep the selected speaker visible at the front of the strip
    const stripSpeakers = activeSpeaker ? [activeSpeaker, ...speakersList.filter(s => s !== activeSpeaker)] : speakersList;
    const customCount = (Store.state.customClips || []).length;
    const sourceOpts = [['audio', 'Audio only'], ['youtube', 'Video']];
    if (customCount) sourceOpts.push(['custom', `Added by me (${customCount})`]);

    el.innerHTML = `
      <header class="top-bar">
        <div>
          <div class="eyebrow">${clips.length} clips · ${new Set(clips.map(c => c.speakerId)).size} voices</div>
          <h1>Library</h1>
        </div>
        <div class="top-actions">
          <button class="icon-btn tinted" data-act="open-add-clip" aria-label="Add your own clip" title="Add your own clip">${ICONS.plus}</button>
        </div>
      </header>

      <div class="stack-sm">
        <div class="search-box">
          ${ICONS.search}
          <input id="lib-search" type="search" aria-label="Search library" placeholder="Search titles, voices, moods" value="${esc(ui.libQuery)}" autocomplete="off" enterkeyhint="search">
          <button id="lib-clear-btn" class="search-clear" data-act="lib-clear-q" aria-label="Clear search"${ui.libQuery ? '' : ' hidden'}>${ICONS.x}</button>
        </div>
        <div class="chip-row" style="margin-top:4px">
          ${chipSelect('libBucket', ui.libBucket, 'Any length', Store.DURATION_BUCKETS.map(b => [b.id, b.label]))}
          ${chipSelect('libLanguage', ui.libLanguage, 'Any language', languageOptions)}
          ${chipSelect('libPractice', ui.libPractice, 'Any style', Store.PRACTICES.map(p => [p.id, p.label]))}
          ${chipSelect('libSource', ui.libSource, 'Audio & video', sourceOpts)}
          ${chipSelect('libSort', ui.libSort, 'Catalog order', languageOptions.map(([id, label]) => [id, label + ' first']))}
        </div>
      </div>

      <section id="lib-coll-sec" class="stack"${ui.libQuery || ui.libSpeaker !== 'all' ? ' hidden' : ''}>
        <div class="sec-head">
          <span class="sec-title">Collections</span>
          ${ui.libCollection !== 'all' ? '<button class="text-btn" data-act="lib-coll" data-coll="all">Show all</button>' : ''}
        </div>
        <div class="coll-strip">
          ${(catalog.collections || []).map(col => `
            <button class="coll-card${ui.libCollection === col.id ? ' active' : ''}" data-act="lib-coll" data-coll="${esc(col.id)}" aria-pressed="${ui.libCollection === col.id}">
              <span class="coll-kicker">${esc(col.kicker || 'Curated')}</span>
              <span class="coll-title">${esc(col.title)}</span>
              <span class="coll-sub">${esc(col.subtitle)}</span>
            </button>
          `).join('')}
        </div>
      </section>

      <section class="stack">
        <div class="sec-head">
          <span class="sec-title">Voices</span>
          ${ui.libSpeaker !== 'all' ? '<button class="text-btn" data-act="lib-speaker" data-speaker="all">Everyone</button>' : ''}
        </div>
        <div class="chip-row">
          ${stripSpeakers.map(s => `
            <button class="chip${ui.libSpeaker === s.id ? ' active' : ''}" data-act="lib-speaker" data-speaker="${esc(s.id)}">
              <span>${esc(s.name)}</span><span class="cnt">${counts[s.id] || 0}</span>
            </button>
          `).join('')}
        </div>
        ${activeSpeaker ? `
          <div class="speaker-bio">
            ${activeSpeaker.tradition ? `<span class="trad">${esc(activeSpeaker.tradition)}</span>` : ''}
            <h3>${esc(activeSpeaker.name)}</h3>
            ${activeSpeaker.bio ? `<p>${esc(activeSpeaker.bio)}</p>` : ''}
          </div>` : ''}
      </section>

      <section id="lib-results-wrap" class="stack"></section>

      <p class="foot-link">More talks by Watts, McKenna, Campbell and Feynman at
        <a href="https://www.organism.earth/library" target="_blank" rel="noopener noreferrer">organism.earth</a></p>
    `;

    renderLibraryResultsOnly();

    const input = $('lib-search');
    if (input) {
      input.addEventListener('input', e => {
        ui.libQuery = e.target.value;
        renderLibraryResultsOnly();
      });
      input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
    }
    el.querySelectorAll('select[data-filter]').forEach(sel => {
      sel.addEventListener('change', () => {
        ui[sel.dataset.filter] = sel.value;
        if (sel.dataset.filter === 'libLanguage') {
          renderLibrary();
          $('screen-library').querySelector('[data-filter="libLanguage"]').focus({ preventScroll: true });
        } else {
          sel.previousElementSibling.textContent = sel.selectedOptions[0].textContent;
          sel.parentElement.classList.toggle('set', sel.value !== 'all');
          renderLibraryResultsOnly();
        }
      });
    });
  }

  /* ---------------- SCREEN 3: OFFLINE SILENT TIMER ---------------- */
  function startSilentTimer(overrideMinutes = null) {
    Bell.unlock();
    // Pause any active or loading clip so silent timer doesn't clash
    if (Player.state.status === 'playing' || Player.state.status === 'loading') Player.pause();

    const cfg = Store.state.settings.timer;
    const mins = overrideMinutes != null ? overrideMinutes : (cfg.minutes || 10);
    if (overrideMinutes != null) Store.updateSettings({ timer: { minutes: mins } });

    clearInterval(timer.tickId);
    timer.totalSec = mins * 60;
    timer.remainingSec = timer.totalSec;
    timer.lastIntervalIndex = 0;
    timer.dimmed = false;

    const prep = cfg.prepSec || 0;
    if (prep > 0) {
      timer.status = 'prep';
      timer.pausedFrom = 'prep';
      timer.prepRemainingSec = prep;
      timer.prepEndsAt = Date.now() + prep * 1000;
    } else {
      beginTimerCountdown();
    }

    syncWakeLock();
    timer.tickId = setInterval(tickSilentTimer, 250);
    renderTimer();
  }

  function beginTimerCountdown(startedAt = Date.now()) {
    const cfg = Store.state.settings.timer;
    timer.status = 'running';
    timer.startedAt = startedAt;
    timer.endsAt = startedAt + timer.totalSec * 1000;
    timer.remainingSec = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    if (!timer.remainingSec) { finishSilentTimer(true); return; }
    Bell.strike(Store.state.settings.bellTone || 'bowl', 0.52);
    if (cfg.ambient && cfg.ambient !== 'none') {
      Bell.startAmbient(cfg.ambient, cfg.ambientVol || 0.22);
    }
  }

  function tickSilentTimer() {
    if (timer.status === 'prep') {
      const rem = Math.ceil((timer.prepEndsAt - Date.now()) / 1000);
      if (rem <= 0) {
        beginTimerCountdown(timer.prepEndsAt);
      } else {
        timer.prepRemainingSec = rem;
      }
      updateTimerLiveDom();
      return;
    }

    if (timer.status !== 'running') return;
    const rem = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    timer.remainingSec = rem;

    // Interval bell check
    const cfg = Store.state.settings.timer;
    const elapsed = timer.totalSec - rem;
    if (cfg.intervalMin === -1) {
      // Halfway bell
      if (timer.lastIntervalIndex === 0 && elapsed >= timer.totalSec / 2 && rem > 10) {
        timer.lastIntervalIndex = 1;
        Bell.strike(Store.state.settings.bellTone || 'bowl', 0.36);
      }
    } else if (cfg.intervalMin > 0) {
      const step = cfg.intervalMin * 60;
      const idx = Math.floor(elapsed / step);
      if (idx > timer.lastIntervalIndex && rem > 10) {
        timer.lastIntervalIndex = idx;
        Bell.strike(Store.state.settings.bellTone || 'bowl', 0.36);
      }
    }

    updateTimerLiveDom();

    if (rem <= 0) {
      finishSilentTimer(true);
    }
  }

  function pauseSilentTimer() {
    if (timer.status === 'prep') {
      timer.prepRemainingSec = Math.max(1, Math.ceil((timer.prepEndsAt - Date.now()) / 1000));
      timer.pausedFrom = 'prep';
      timer.status = 'paused';
      clearInterval(timer.tickId);
      timer.tickId = null;
      syncWakeLock();
      renderTimer();
    } else if (timer.status === 'running') {
      timer.remainingSec = Math.max(1, Math.ceil((timer.endsAt - Date.now()) / 1000));
      timer.pausedFrom = 'running';
      timer.status = 'paused';
      clearInterval(timer.tickId);
      timer.tickId = null;
      Bell.stopAmbient(400);
      syncWakeLock();
      renderTimer();
    } else if (timer.status === 'paused') {
      Bell.unlock();
      if (timer.pausedFrom === 'prep') {
        timer.status = 'prep';
        timer.prepEndsAt = Date.now() + timer.prepRemainingSec * 1000;
      } else {
        timer.status = 'running';
        timer.endsAt = Date.now() + timer.remainingSec * 1000;
        const cfg = Store.state.settings.timer;
        if (cfg.ambient && cfg.ambient !== 'none') Bell.startAmbient(cfg.ambient, cfg.ambientVol || 0.22);
      }
      syncWakeLock();
      clearInterval(timer.tickId);
      timer.tickId = setInterval(tickSilentTimer, 250);
      renderTimer();
    }
  }

  function finishSilentTimer(completedNaturally, quiet = false) {
    clearInterval(timer.tickId);
    timer.tickId = null;
    Bell.stopAmbient(700);

    const elapsed = completedNaturally ? timer.totalSec : Math.max(0, timer.totalSec - timer.remainingSec);
    timer.status = 'idle';
    syncWakeLock();
    timer.dimmed = false;
    $('dim-veil').hidden = true;
    syncBodyModalLock();
    const mins = Store.state.settings.timer.minutes || 10;
    timer.totalSec = mins * 60;
    timer.remainingSec = timer.totalSec;

    if (completedNaturally) {
      Bell.strikeEnd(Store.state.settings.bellTone || 'bowl', 0.55);
    }
    if (completedNaturally || elapsed >= 60) {
      const logged = Store.logSession({
        clipId: null,
        title: `Silent Sit (${Math.max(1, Math.round(elapsed / 60))}m)`,
        speaker: 'Silent Timer',
        speakerId: 'silent',
        durationSec: Math.max(60, elapsed),
        mode: 'timer',
      });
      if (quiet) {
        toast('Silent sit saved');
      } else {
        openCompletionSheet({
          title: logged.title,
          speaker: 'Silent Timer',
          durationSec: logged.durationSec,
          session: logged,
        });
      }
    }
    renderTimer();
    if (ui.tab === 'practice') renderPractice();
  }

  function updateTimerLiveDom() {
    const clock = $('timer-clock');
    const arc = $('timer-arc');
    const phase = $('timer-phase');
    const wrap = document.querySelector('#screen-timer .timer-ring-wrap');
    const disp = timerDisplaySeconds();
    if (clock) clock.textContent = timerClockText(disp);
    if (wrap) wrap.classList.toggle('breathing', timer.status === 'running');
    if (phase) phase.textContent = timerPhaseLabel();
    if (arc) {
      const circ = 2 * Math.PI * 100;
      const frac = timer.status === 'running' || timer.status === 'paused'
        ? Math.max(0, Math.min(1, 1 - timer.remainingSec / Math.max(1, timer.totalSec)))
        : 0;
      arc.setAttribute('stroke-dashoffset', String(circ * (1 - frac)));
    }
    if (timer.dimmed) {
      $('dim-time').textContent = Store.fmtDur(disp);
      $('dim-label').textContent = timer.status === 'prep' ? 'Settle in' : 'Silent sit';
    }
  }

  function timerDisplaySeconds() {
    return timer.status === 'prep' || (timer.status === 'paused' && timer.pausedFrom === 'prep')
      ? timer.prepRemainingSec : timer.remainingSec;
  }

  function timerPhaseLabel() {
    return timer.status === 'prep' ? 'Settle in'
      : timer.status === 'running' ? 'Sitting'
      : timer.status === 'paused' ? 'Paused' : 'minutes';
  }

  function timerClockText(sec) {
    // Idle shows whole minutes ("10"), active shows m:ss
    return timer.status === 'idle' ? String(Math.round(sec / 60)) : Store.fmtDur(sec);
  }

  const segRow = (label, sub, act, current, opts) => `
    <div class="row wrap">
      <div class="row-main"><div class="row-title">${label}</div>${sub ? `<div class="row-sub">${sub}</div>` : ''}</div>
      <div class="seg" role="group" aria-label="${label}">
        ${opts.map(([v, lbl]) => `<button class="${current === v ? 'active' : ''}" aria-pressed="${current === v}" data-act="${act}" data-val="${v}">${lbl}</button>`).join('')}
      </div>
    </div>`;

  function renderTimer() {
    const el = $('screen-timer');
    const cfg = Store.state.settings.timer;
    const tone = Store.state.settings.bellTone || 'bowl';
    const active = timer.status !== 'idle';
    const dispSec = active
      ? timerDisplaySeconds()
      : (cfg.minutes || 10) * 60;
    const circ = 2 * Math.PI * 100;
    const frac = active && timer.status !== 'prep'
      ? Math.max(0, Math.min(1, 1 - timer.remainingSec / Math.max(1, timer.totalSec)))
      : 0;

    el.innerHTML = `
      <header class="top-bar">
        <div><h1>Timer</h1></div>
      </header>

      <section class="timer-stage">
        <div class="timer-ring-wrap${timer.status === 'running' ? ' breathing' : ''}">
          <svg class="timer-svg" viewBox="0 0 220 220">
            <circle class="timer-track" cx="110" cy="110" r="100"/>
            <circle class="timer-arc" id="timer-arc" cx="110" cy="110" r="100"
                    stroke-dasharray="${circ.toFixed(1)}"
                    stroke-dashoffset="${(circ * (1 - frac)).toFixed(1)}"/>
          </svg>
          <div class="timer-center">
            <div class="timer-clock" id="timer-clock">${timerClockText(dispSec)}</div>
            <div class="timer-phase" id="timer-phase">${timerPhaseLabel()}</div>
          </div>
        </div>

        <div class="timer-actions">
          ${active ? `
            <div class="cta-row">
              <button class="primary-btn" data-act="timer-pause">
                ${timer.status === 'paused' ? ICONS.play : ICONS.pause}
                <span>${timer.status === 'paused' ? 'Resume' : 'Pause'}</span>
              </button>
              <button class="secondary-btn square" data-act="timer-dim" aria-label="Dim the screen" title="Dim the screen">${ICONS.moon}</button>
            </div>
            <button class="text-btn" data-act="timer-end" style="color:var(--muted)">End early</button>
          ` : `
            <button class="primary-btn" data-act="timer-start">
              ${ICONS.play}
              <span id="timer-start-lbl">Start</span>
            </button>
          `}
        </div>
      </section>

      ${!active ? `
        <section class="stack">
          <div class="group">
            <div class="row-block">
              <div class="seg full" id="timer-presets">
                ${[3, 5, 10, 15, 20, 30].map(m => `
                  <button class="${cfg.minutes === m ? 'active' : ''}" data-act="timer-min" data-min="${m}">${m}</button>
                `).join('')}
              </div>
              <div class="slider-row">
                <input class="slider" id="timer-slider" type="range" min="1" max="60" value="${cfg.minutes}" aria-label="Minutes">
                <span class="num" id="timer-slider-val">${cfg.minutes} min</span>
              </div>
            </div>
          </div>
        </section>

        <section class="stack">
          <div class="sec-head"><span class="sec-title">Bells</span></div>
          <div class="group">
            ${segRow('Tone', '', 'set-bell-tone', tone, [['bowl', 'Bowl'], ['gong', 'Gong'], ['chime', 'Chime']])}
            ${segRow('Settle-in time', 'Before the first bell', 'timer-prep', cfg.prepSec, [[0, 'None'], [10, '10s'], [30, '30s']])}
            ${segRow('Interval', 'A soft bell partway through', 'timer-interval', cfg.intervalMin, [[0, 'Off'], [-1, 'Half'], [5, '5m'], [10, '10m']])}
          </div>
        </section>

        <section class="stack">
          <div class="sec-head"><span class="sec-title">Background</span></div>
          <div class="group">
            ${segRow('Sound', '', 'timer-ambient', cfg.ambient || 'none', [['none', 'None'], ['rain', 'Rain'], ['brown', 'Brown'], ['drone', 'Drone']])}
          </div>
          <p class="caption">Everything here is generated on your phone, so the timer works with no connection.</p>
        </section>
      ` : ''}
    `;

    const slider = $('timer-slider');
    if (slider) {
      paintRange(slider);
      slider.addEventListener('input', e => {
        const m = parseInt(e.target.value, 10);
        paintRange(slider);
        timer.totalSec = m * 60;
        timer.remainingSec = m * 60;
        const clock = $('timer-clock');
        const val = $('timer-slider-val');
        if (clock) clock.textContent = String(m);
        if (val) val.textContent = `${m} min`;
        document.querySelectorAll('#timer-presets button').forEach(b => {
          b.classList.toggle('active', parseInt(b.dataset.min, 10) === m);
        });
      });
      slider.addEventListener('change', e => {
        const m = parseInt(e.target.value, 10);
        Store.updateSettings({ timer: { minutes: m } });
      });
    }
  }

  /* ---------------- SCREEN 4: PRACTICE ---------------- */
  function renderPractice() {
    const el = $('screen-practice');
    const stats = Store.computeStats();
    const favClips = (Store.state.favorites || []).map(findClip).filter(Boolean);
    const customClips = Store.state.customClips || [];
    const sessions = Store.state.sessions || [];

    // Heatmap: pad the front so each row is a weekday (Sun..Sat) and columns are calendar weeks
    const first = stats.heatmap.length ? new Date(stats.heatmap[0].date + 'T00:00:00') : new Date();
    const pad = first.getDay();
    const todayKey = stats.heatmap.length ? stats.heatmap[stats.heatmap.length - 1].date : '';
    const heatHtml = '<div class="hm-cell pad"></div>'.repeat(pad) + stats.heatmap.map(d => {
      const lvl = d.minutes === 0 ? '' : d.minutes < 8 ? ' l1' : d.minutes < 18 ? ' l2' : ' l3';
      return `<div class="hm-cell${lvl}${d.date === todayKey ? ' today' : ''}" title="${d.date}: ${d.minutes} min"></div>`;
    }).join('');
    const heatCols = Math.ceil((pad + stats.heatmap.length) / 7);
    const firstLbl = `${MONTHS[first.getMonth()]} ${first.getDate()}`;

    const catalogSpeakers = catalog.speakers || [];
    const exploredCount = catalogSpeakers.filter(s => stats.speakerIdCount[s.id]).length;
    const constellationHtml = catalogSpeakers
      .filter(s => stats.speakerIdCount[s.id])
      .sort((a, b) => (stats.speakerIdCount[b.id] || 0) - (stats.speakerIdCount[a.id] || 0))
      .map(s => {
        const n = stats.speakerIdCount[s.id] || 0;
        return `
          <button class="const-pill${n ? ' lit' : ''}" data-act="jump-speaker" data-speaker="${esc(s.id)}">
            <span>${esc(s.name)}</span>${n ? `<span class="cnt">${n}</span>` : ''}
          </button>`;
      }).join('');

    const goalMet = stats.todayPct >= 100;
    const feelingLabel = id => (Store.FEELINGS.find(f => f.id === id) || {}).label || id;

    el.innerHTML = `
      <header class="top-bar">
        <div><h1>Practice</h1></div>
        <div class="top-actions">
          <button class="icon-btn" data-act="open-settings" aria-label="Settings" title="Settings">${ICONS.gear}</button>
        </div>
      </header>

      ${updateBannerHtml()}

      <section class="group summary" aria-label="Summary">
        <div class="summary-top">
          ${goalRing(stats.todayPct, 22)}
          <div>
            <div class="summary-today">${stats.todayMinutes} min today</div>
            <div class="summary-goal">${goalMet ? `Daily goal of ${stats.dailyGoalMin} min reached` : `${Math.max(0, stats.dailyGoalMin - stats.todayMinutes)} min to your ${stats.dailyGoalMin}-min goal`}</div>
          </div>
        </div>
        <div class="stat-grid">
          <div class="stat-box"><div class="stat-val">${stats.graceStreak}<small> ${stats.graceStreak === 1 ? 'day' : 'days'}</small></div><div class="stat-lbl">Streak</div></div>
          <div class="stat-box"><div class="stat-val">${fmtMinutes(stats.weekMinutes)}</div><div class="stat-lbl">Past 7 days</div></div>
          <div class="stat-box"><div class="stat-val">${fmtMinutes(stats.totalMinutes)}</div><div class="stat-lbl">${stats.totalSits} ${stats.totalSits === 1 ? 'sit' : 'sits'} total</div></div>
        </div>
      </section>
      <p class="caption" style="margin-top:-18px">Streaks forgive a single rest day.${stats.bestStreak > stats.graceStreak ? ` Longest so far: ${stats.bestStreak} days.` : ''}</p>

      <section class="stack">
        <div class="sec-head"><span class="sec-title">Last 12 weeks</span></div>
        <div class="group heat-wrap">
          <div class="heatmap" style="grid-template-columns:repeat(${heatCols}, 1fr)" aria-label="Minutes per day, last 12 weeks">${heatHtml}</div>
          <div class="heat-legend"><span>${firstLbl}</span><span>Today</span></div>
        </div>
      </section>

      ${favClips.length ? `
        <section class="stack">
          <div class="sec-head"><span class="sec-title">Saved</span><span class="sec-meta">${favClips.length}</span></div>
          <div class="clip-list">${favClips.map(renderClipCard).join('')}</div>
        </section>
      ` : ''}

      <section class="stack">
        <div class="sec-head"><span class="sec-title">Recent sits</span>${sessions.length > 15 ? `<span class="sec-meta">${sessions.length} total</span>` : ''}</div>
        ${sessions.length ? `<div class="group">${sessions.slice(0, 15).map(s => `
          <div class="row">
            <div class="row-main">
              <div class="row-title">${esc(s.title)}</div>
              <div class="row-sub">${esc(s.speaker)} · ${Store.fmtMinLabel(s.durationSec)} · ${esc(relDate(s.completedAt))}${s.feeling ? ` · ${esc(feelingLabel(s.feeling))}` : ''}</div>
              ${s.note ? `<div class="session-note">${esc(s.note)}</div>` : ''}
            </div>
            <button class="icon-btn" data-act="del-session" data-id="${esc(s.id)}" aria-label="Delete this sit" style="color:var(--subtle)">${ICONS.trash}</button>
          </div>`).join('')}</div>`
        : '<div class="group empty-state">Finished clips, breathing and silent sits show up here.</div>'}
      </section>

      ${catalogSpeakers.length ? `
        <section class="stack">
          <div class="sec-head"><span class="sec-title">Voices heard</span><span class="sec-meta">${exploredCount} of ${catalogSpeakers.length}</span></div>
          ${exploredCount ? `<div class="constellation">${constellationHtml}</div>` : ''}
          ${exploredCount < catalogSpeakers.length ? `<p class="caption">${exploredCount ? `${catalogSpeakers.length - exploredCount} more` : `${catalogSpeakers.length} voices`} waiting in the <button class="text-btn" style="font-size:inherit;padding:0" data-act="goto-library">Library</button>.</p>` : ''}
        </section>
      ` : ''}

      <section class="stack">
        <div class="sec-head">
          <span class="sec-title">Your clips</span>
          <button class="text-btn" data-act="open-add-clip">Add</button>
        </div>
        ${customClips.length ? `<div class="group">${customClips.map(c => `
          <div class="row">
            <div class="row-main" style="cursor:pointer" data-act="play-clip" data-id="${esc(c.id)}" role="button" tabindex="0">
              <div class="row-title">${esc(c.title)}</div>
              <div class="row-sub">${esc(c.speaker)} · ${Store.fmtMinLabel(c.durationSec)} · ${c.lockScreenReady ? 'Audio' : 'Video'}</div>
            </div>
            <button class="icon-btn" data-act="del-custom-clip" data-id="${esc(c.id)}" aria-label="Delete this clip" style="color:var(--subtle)">${ICONS.trash}</button>
          </div>`).join('')}</div>`
        : '<p class="caption">Paste a YouTube link (with start and end times if you like) or an MP3 URL to keep it here.</p>'}
      </section>
    `;
  }

  /* ---------------- SETTINGS SHEET ---------------- */
  function settingsSheetHtml() {
    const settings = Store.state.settings;
    const toggleRow = (label, sub, act, on) => `
      <div class="row">
        <div class="row-main"><div class="row-title">${label}</div>${sub ? `<div class="row-sub">${sub}</div>` : ''}</div>
        <button class="toggle${on ? ' on' : ''}" data-act="${act}" role="switch" aria-checked="${!!on}" aria-label="${label}"></button>
      </div>`;
    return `
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <h2>Settings</h2>
        <button class="icon-btn" data-act="sheet-close" aria-label="Close">${ICONS.x}</button>
      </div>
      <div class="group">
        ${segRow('Daily goal', '', 'set-daily-goal', settings.dailyGoalMin || 5, [[5, '5m'], [10, '10m'], [15, '15m'], [20, '20m']])}
        ${segRow('Appearance', '', 'set-theme', settings.theme || 'auto', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}
      </div>
      <div class="group">
        ${segRow('Languages', 'For suggested clips on Sit', 'set-languages', settings.languages, [...languageOptions, ['both', 'Both']])}
        ${toggleRow('Bell when a clip ends', '', 'toggle-closing-bell', settings.clipClosingBell)}
        ${toggleRow('Prefer audio', 'Suggest clips that play with the screen locked', 'toggle-prefer-audio', settings.preferAudio)}
        ${segRow('Dim during video', 'Black screen after a few seconds', 'set-autodim', settings.autoDimSec, [[0, 'Off'], [25, '25s'], [45, '45s']])}
      </div>
      <div class="group">
        <button class="row tap" data-act="backup-export"><span class="row-main"><span class="row-title" style="color:var(--accent)">Export backup</span></span></button>
        <button class="row tap" data-act="backup-import"><span class="row-main"><span class="row-title" style="color:var(--accent)">Restore from backup</span></span></button>
        <button class="row tap" data-act="check-update"><span class="row-main"><span class="row-title" style="color:var(--accent)">Check for updates</span></span></button>
      </div>
      <p class="caption" style="text-align:center">Still ${esc(Store.VERSION)} · No accounts. Your history stays on this phone.</p>
    `;
  }

  function openSettingsSheet() {
    $('sheet').innerHTML = settingsSheetHtml();
    $('sheet').dataset.kind = 'settings';
    $('sheet').setAttribute('aria-label', 'Settings');
    $('sheet-root').hidden = false;
    syncBodyModalLock();
  }

  function refreshSettingsSheet() {
    if ($('sheet').dataset.kind === 'settings' && !$('sheet-root').hidden) {
      const top = $('sheet').scrollTop;
      const control = document.activeElement.dataset;
      $('sheet').innerHTML = settingsSheetHtml();
      $('sheet').scrollTop = top;
      if (control.act) {
        const controls = $('sheet').querySelectorAll('[data-act]');
        [...controls].find(b => b.dataset.act === control.act && b.dataset.val === control.val)?.focus({ preventScroll: true });
      }
    }
  }

  /* ---------------- PLAYER SHEET & MINI-PLAYER SYNC ---------------- */
  function syncPlayerUI(pState = Player.state) {
    const clip = pState.clip;
    const sheet = $('player-sheet');
    const mini = $('mini-player');
    const veil = $('dim-veil');

    if (!clip) {
      sheet.hidden = true;
      mini.hidden = true;
      document.body.classList.remove('has-mini');
      if (timer.status === 'idle') veil.hidden = true;
      syncBodyModalLock();
      syncActiveClipCards(pState);
      return;
    }

    // Mini-player visibility
    const showMini = !playerExpanded;
    mini.hidden = !showMini;
    sheet.hidden = !playerExpanded;
    document.body.classList.toggle('has-mini', showMini);

    // Dim veil (if player is dimmed)
    if (pState.dimmed && playerExpanded) {
      veil.hidden = false;
      const rem = Math.max(0, (pState.durationSec || 0) - (pState.currentSec || 0));
      $('dim-time').textContent = Store.fmtDur(rem);
      $('dim-label').textContent = `${clip.speaker} · ${clip.title}`;
    } else if (!timer.dimmed) {
      veil.hidden = true;
    }
    syncBodyModalLock();
    syncActiveClipCards(pState);

    const isPlaying = pState.status === 'playing';
    const isLoading = pState.status === 'loading';
    const pct = pState.durationSec > 0 ? Math.min(100, (pState.currentSec / pState.durationSec) * 100) : 0;

    // Mini-player fields
    $('mini-title').textContent = clip.title;
    $('mini-sub').textContent = `${clip.speaker} · ${Store.fmtDur(Math.max(0, pState.durationSec - pState.currentSec))} left`;
    $('mini-dot').classList.toggle('playing', isPlaying);
    setBtnIcon($('mini-toggle'), isPlaying ? 'pause' : 'play', isPlaying ? ICONS.pause : ICONS.play);
    $('mini-progress-fill').style.width = `${pct.toFixed(1)}%`;

    // Full player fields
    const srcPill = $('pl-source-pill');
    const srcKey = `${clip.id}:${clip.lockScreenReady ? 1 : 0}`;
    if (srcPill.dataset.key !== srcKey) {
      srcPill.dataset.key = srcKey;
      srcPill.innerHTML = `${clip.lockScreenReady ? ICONS.audio : ''}<span>${esc(clip.sourceName || '')}</span>`;
      srcPill.title = clip.lockScreenReady ? 'Keeps playing with the screen locked' : '';
    }

    const fav = Store.isFavorite(clip.id);
    const favBtn = $('pl-fav-btn');
    setBtnIcon(favBtn, 'heart', ICONS.heart);
    favBtn.classList.toggle('fav-on', fav);
    favBtn.setAttribute('aria-pressed', String(fav));
    favBtn.setAttribute('aria-label', fav ? 'Remove from saved' : 'Save clip');

    // Audio vs YouTube stage
    const isAudio = clip.sourceType === 'audio';
    $('pl-audio-stage').hidden = !isAudio;
    $('pl-yt-stage').hidden = isAudio;
    if (isAudio) {
      $('pl-initials').textContent = initials(clip.speaker);
      $('pl-orb').classList.toggle('playing', isPlaying);
    } else {
      const poster = $('pl-yt-poster');
      const url = Store.safeHttpUrl(clip.thumbnail);
      if (url && poster.getAttribute('src') !== url) poster.src = url;
      poster.hidden = !url || !(isLoading || pState.status === 'error');
      $('pl-yt-note').textContent = isLoading ? 'Loading video…'
        : pState.status === 'error' ? '' : 'Tap the video to play. The moon dims the screen.';
    }

    $('pl-speaker').textContent = clip.speaker;
    $('pl-tradition').textContent = clip.tradition || '';
    $('pl-title').textContent = clip.title;
    $('pl-desc').textContent = clip.description || '';

    // Excerpt toggle
    const bounds = Player.windowBounds(clip, false);
    const exRow = $('pl-excerpt-row');
    if (bounds.isExcerpt) {
      exRow.hidden = false;
      const startStr = Store.fmtDur(clip.startSec || 0);
      const endStr = Store.fmtDur(clip.endSec || clip.sourceDurationSec || bounds.end);
      const fullLabel = clip.sourceDurationSec ? Store.fmtMinLabel(clip.sourceDurationSec) : 'full';
      $('pl-excerpt-lbl').textContent = pState.fullMode
        ? `Full recording · ${fullLabel}`
        : `Excerpt · ${startStr}–${endStr}`;
      $('pl-full-toggle').textContent = pState.fullMode ? 'Excerpt only' : 'Play full talk';
    } else {
      exRow.hidden = true;
    }

    const safeSrc = Store.safeHttpUrl(clip.sourceUrl) || '#';

    // Error state
    const errBox = $('pl-error');
    if (pState.status === 'error') {
      errBox.hidden = false;
      $('pl-error-msg').textContent = pState.errorMsg || 'Playback error.';
      $('pl-error-link').href = safeSrc;
    } else {
      errBox.hidden = true;
    }

    // Scrubber (keep timestamps synced with drag while scrubbing)
    const range = $('pl-range');
    if (!scrubbing) {
      range.max = String(Math.max(1, Math.round(pState.durationSec || 1)));
      range.value = String(Math.round(pState.currentSec || 0));
      paintRange(range);
      $('pl-cur').textContent = Store.fmtDur(pState.currentSec);
      $('pl-rem').textContent = '-' + Store.fmtDur(Math.max(0, (pState.durationSec || 0) - (pState.currentSec || 0)));
    }

    // Play/Pause (only replace innerHTML on actual state transition — prevents iOS dropped taps & spinner reset)
    const playIconKey = isLoading ? 'loader' : (isPlaying ? 'pause' : 'play');
    setBtnIcon($('pl-play-btn'), playIconKey, isLoading ? ICONS.loader : (isPlaying ? ICONS.pause : ICONS.play));

    // Utility buttons
    $('pl-rate-val').textContent = `${Number(pState.playbackRate || 1).toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}×`;
    const ambLabels = { none: 'Off', rain: 'Rain', brown: 'Brown', drone: 'Drone' };
    $('pl-amb-val').textContent = ambLabels[pState.ambient] || 'Off';
    $('pl-rate-btn').classList.toggle('on', (pState.playbackRate || 1) !== 1);
    $('pl-amb-btn').classList.toggle('on', pState.ambient && pState.ambient !== 'none');

    const sleepLbl = pState.sleepMode === 'off' ? 'Off'
      : pState.sleepMode === 'end' ? 'End'
      : Store.fmtDur(pState.sleepRemainingSec);
    $('pl-sleep-val').textContent = sleepLbl;
    $('pl-sleep-btn').classList.toggle('on', pState.sleepMode !== 'off');

    $('pl-ext-link').href = safeSrc;
  }

  /* ---------------- BOTTOM SHEETS (Add Clip, Completion, Breath Pacer) ---------------- */
  function openSheet(html) {
    $('sheet').innerHTML = `<div class="sheet-handle"></div>${html}`;
    $('sheet').dataset.kind = '';
    $('sheet').setAttribute('aria-label', $('sheet').querySelector('h2')?.textContent || 'Dialog');
    $('sheet-root').hidden = false;
    syncBodyModalLock();
  }

  function stopBreathPacer() {
    if (!breathState) return;
    clearInterval(breathState.timerId);
    breathState = null;
    syncWakeLock();
  }

  function closeSheet() {
    stopBreathPacer();
    const kind = $('sheet').dataset.kind;
    $('sheet-root').hidden = true;
    $('sheet').innerHTML = '';
    if (kind === 'settings' || kind === 'completion') renderActiveTab();
    syncBodyModalLock();
  }

  function openBreathSheet(patternKey = 'sigh', durationMin = 1) {
    stopBreathPacer();
    const pat = BREATH_PATTERNS[patternKey] || BREATH_PATTERNS.sigh;
    breathState = {
      patternKey,
      durationMin,
      totalSec: durationMin * 60,
      remainingSec: durationMin * 60,
      running: false,
      phaseIdx: 0,
      phaseEndsAt: 0,
      endsAt: 0,
      timerId: null,
    };

    openSheet(`
      <div class="sheet-head">
        <h2>Breathe</h2>
        <button class="icon-btn" data-act="sheet-close" aria-label="Close">${ICONS.x}</button>
      </div>
      <div class="seg full" role="group" aria-label="Breathing pattern">
        ${Object.entries(BREATH_PATTERNS).map(([k, p]) => `
          <button class="${k === patternKey ? 'active' : ''}" aria-pressed="${k === patternKey}" data-act="breath-pattern" data-val="${k}">
            ${k === 'sigh' ? 'Sigh' : k === 'box' ? 'Box' : '4-7-8'}
          </button>
        `).join('')}
      </div>
      <p class="caption" style="text-align:center;min-height:2.8em">${esc(pat.desc)}</p>
      <div class="breath-stage">
        <div class="breath-orb-box">
          <div class="breath-ring-outer"></div>
          <div class="breath-orb" id="breath-orb">
            <span id="breath-sec" class="num">${Store.fmtDur(breathState.totalSec)}</span>
          </div>
        </div>
        <div class="breath-cue" id="breath-cue" role="status">${esc(pat.name)}</div>
        <div class="breath-sub" id="breath-sub">Breathe with the cues</div>
      </div>
      <div class="group">
        <div class="row">
          <div class="row-main"><div class="row-title">Length</div></div>
          <div class="seg" role="group" aria-label="Practice length">
            ${[1, 2, 3].map(m => `<button class="${m === durationMin ? 'active' : ''}" aria-pressed="${m === durationMin}" data-act="breath-min" data-val="${m}">${m} min</button>`).join('')}
          </div>
        </div>
      </div>
      <button class="primary-btn" id="breath-go" data-act="breath-toggle">${ICONS.play}<span>Start</span></button>
    `);
  }

  function toggleBreathPacer() {
    if (!breathState) return;
    if (breathState.running) {
      const elapsed = Math.max(0, breathState.totalSec - breathState.remainingSec);
      stopBreathPacer();
      $('sheet-root').hidden = true;
      $('sheet').innerHTML = '';
      syncBodyModalLock();
      if (elapsed >= 30) {
        const logged = Store.logSession({
          title: 'Breath Reset',
          speaker: 'Breath Pacer',
          speakerId: 'breath',
          durationSec: elapsed,
          mode: 'timer',
        });
        openCompletionSheet({ title: logged.title, speaker: 'Breath Pacer', durationSec: logged.durationSec, session: logged });
      } else {
        renderActiveTab();
      }
      return;
    }

    // Pause any competing audio or silent timer
    if (Player.state.status === 'playing' || Player.state.status === 'loading') Player.pause();
    if (timer.status !== 'idle') finishSilentTimer(false, true);

    Bell.unlock();
    Bell.strike('chime', 0.35);
    const pat = BREATH_PATTERNS[breathState.patternKey];
    const now = Date.now();
    breathState.running = true;
    syncWakeLock();
    breathState.endsAt = now + breathState.totalSec * 1000;
    breathState.phaseIdx = 0;
    breathState.phaseEndsAt = now + pat.phases[0].sec * 1000;

    // Disable pattern & length selectors while actively pacing
    document.querySelectorAll('#sheet [data-act="breath-pattern"], #sheet [data-act="breath-min"]').forEach(b => {
      b.disabled = true;
    });

    const goBtn = $('breath-go');
    if (goBtn) {
      goBtn.innerHTML = '<span>Stop</span>';
      goBtn.className = 'secondary-btn';
    }

    const applyPhase = () => {
      if (!breathState) return;
      const p = pat.phases[breathState.phaseIdx];
      const orb = $('breath-orb');
      const cue = $('breath-cue');
      if (cue) cue.textContent = p.cue;
      if (orb) {
        orb.style.transitionDuration = `${Math.max(0.4, p.sec * 0.92).toFixed(2)}s`;
        orb.style.transform = `scale(${p.scale})`;
      }
    };
    applyPhase();

    breathState.timerId = setInterval(() => {
      if (!breathState || !breathState.running) return;
      const t = Date.now();
      const rem = Math.max(0, Math.ceil((breathState.endsAt - t) / 1000));
      breathState.remainingSec = rem;
      const secEl = $('breath-sec');
      if (secEl) secEl.textContent = Store.fmtDur(rem);

      if (rem <= 0) {
        const dur = breathState.totalSec;
        const pName = pat.name;
        stopBreathPacer();
        Bell.strike('bowl', 0.42);
        const logged = Store.logSession({
          title: `${pName} (${Math.round(dur / 60)}m)`,
          speaker: 'Breath Pacer',
          speakerId: 'breath',
          durationSec: dur,
          mode: 'timer',
        });
        openCompletionSheet({ title: logged.title, speaker: 'Breath Pacer', durationSec: dur, session: logged });
        renderActiveTab();
        return;
      }

      if (t >= breathState.phaseEndsAt) {
        breathState.phaseIdx = (breathState.phaseIdx + 1) % pat.phases.length;
        const nextP = pat.phases[breathState.phaseIdx];
        breathState.phaseEndsAt = t + nextP.sec * 1000;
        applyPhase();
      }
    }, 120);
  }

  function openAddClipSheet() {
    openSheet(`
      <div class="sheet-head">
        <h2>Add a clip</h2>
        <button class="icon-btn" data-act="sheet-close" aria-label="Close">${ICONS.x}</button>
      </div>
      <p class="sheet-lede">A YouTube link or a direct MP3 link. Add start and end times to keep just one part.</p>
      <form id="add-clip-form" style="display:flex;flex-direction:column;gap:12px">
        <div class="field">
          <label for="ac-url">Link</label>
          <input id="ac-url" type="url" required inputmode="url" autocapitalize="off" autocorrect="off" placeholder="https://youtu.be/…">
        </div>
        <div class="field">
          <label for="ac-title">Title</label>
          <input id="ac-title" type="text" required placeholder="Morning sit">
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ac-speaker">Speaker</label>
            <input id="ac-speaker" type="text" required placeholder="Who's speaking">
          </div>
          <div class="field">
            <label for="ac-practice">Style</label>
            <select id="ac-practice">
              ${Store.PRACTICES.map(p => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="ac-language">Language</label>
          <select id="ac-language">
            ${languageOptions.map(([id, label]) => `<option value="${id}"${id === Store.state.settings.languages ? ' selected' : ''}>${label}</option>`).join('')}
          </select>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ac-start">Start</label>
            <input id="ac-start" type="text" inputmode="numeric" placeholder="0:00">
          </div>
          <div class="field">
            <label for="ac-end">End</label>
            <input id="ac-end" type="text" inputmode="numeric" placeholder="Optional">
          </div>
        </div>
        <div class="field">
          <label for="ac-desc">Note</label>
          <input id="ac-desc" type="text" placeholder="Optional">
        </div>
        <div id="ac-err" class="form-err" role="alert" hidden></div>
        <button type="submit" class="primary-btn">Save and play</button>
      </form>
    `);

    const form = $('add-clip-form');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const parsed = Store.parseMediaUrl($('ac-url').value);
      const errEl = $('ac-err');
      if (!parsed.ok) {
        errEl.textContent = parsed.error;
        errEl.hidden = false;
        return;
      }
      const title = $('ac-title').value.trim();
      const speaker = $('ac-speaker').value.trim();
      if (!title || !speaker) {
        errEl.textContent = 'Enter both a title and speaker name.';
        errEl.hidden = false;
        return;
      }
      const startRaw = $('ac-start').value.trim();
      const endRaw = $('ac-end').value.trim();
      const parsedStart = startRaw ? Store.parseTimestamp(startRaw) : null;
      const parsedEnd = endRaw ? Store.parseTimestamp(endRaw) : null;
      if (startRaw && parsedStart == null) {
        errEl.textContent = 'Start time must look like 1:30 or 90.';
        errEl.hidden = false;
        return;
      }
      if (endRaw && parsedEnd == null) {
        errEl.textContent = 'End time must look like 5:00 or 300.';
        errEl.hidden = false;
        return;
      }
      const startSec = parsedStart ?? parsed.startSec ?? 0;
      const endSec = parsedEnd ?? parsed.endSec ?? null;
      if (endSec != null && endSec <= startSec) {
        errEl.textContent = 'End time must be after start time.';
        errEl.hidden = false;
        return;
      }
      // Unknown length stays 0 until the player reads the real duration from the media
      const dur = endSec != null ? (endSec - startSec) : 0;
      const speakerId = catalog.speakers.find(s => searchText(s.name) === searchText(speaker))?.id
        || searchText(speaker).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
      const created = Store.addCustomClip({
        title,
        speaker,
        speakerId,
        tradition: 'Personal Library',
        language: $('ac-language').value,
        practice: $('ac-practice').value,
        moods: ['presence'],
        sourceType: parsed.sourceType,
        sourceName: parsed.sourceType === 'youtube' ? 'YouTube · Custom' : 'Direct Audio · Custom',
        sourceUrl: parsed.sourceUrl,
        videoId: parsed.videoId,
        audioUrl: parsed.audioUrl || null,
        thumbnail: parsed.thumbnail,
        durationSec: dur,
        sourceDurationSec: null,
        startSec,
        endSec,
        description: $('ac-desc').value.trim() || `Added to your personal library (${speaker}).`,
        guidanceLevel: 'guided',
        lockScreenReady: parsed.lockScreenReady,
      });
      closeSheet();
      toast('Saved to your library');
      renderActiveTab();
      openAndPlayClip(created);
    });
  }

  function openCompletionSheet({ title, speaker, durationSec, session }) {
    let chosenFeeling = '';
    openSheet(`
      <h2>${Store.fmtMinLabel(durationSec)} logged</h2>
      <p class="sheet-lede">${esc(title)}${speaker && speaker !== title ? ` · ${esc(speaker)}` : ''}</p>
      <div class="field">
        <label>How do you feel?</label>
        <div class="feeling-row" id="done-feelings">
          ${Store.FEELINGS.map(f => `<button type="button" class="feeling-pill" data-feel="${f.id}">${esc(f.label)}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label for="done-note">Note</label>
        <input id="done-note" type="text" placeholder="Optional">
      </div>
      <button class="primary-btn" id="done-save">Done</button>
    `);
    $('sheet').dataset.kind = 'completion';
    $('done-feelings').addEventListener('click', e => {
      const btn = e.target.closest('[data-feel]');
      if (!btn) return;
      chosenFeeling = chosenFeeling === btn.dataset.feel ? '' : btn.dataset.feel;
      $('done-feelings').querySelectorAll('[data-feel]').forEach(b => {
        b.classList.toggle('active', b.dataset.feel === chosenFeeling);
      });
    });
    $('done-save').addEventListener('click', () => {
      const note = ($('done-note').value || '').trim();
      if ((note || chosenFeeling) && session && session.id) {
        Store.updateSessionNote(session.id, note, chosenFeeling);
      }
      closeSheet();
      toast('Saved');
    });
  }

  /* ---------------- navigation & actions ---------------- */
  function switchTab(tab) {
    ui.tab = tab;
    for (const t of ['sit', 'library', 'timer', 'practice']) {
      $('screen-' + t).hidden = t !== tab;
    }
    document.querySelectorAll('#tabbar button').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    renderActiveTab();
    window.scrollTo(0, 0);
  }

  function renderActiveTab() {
    if (ui.tab === 'sit') renderSit();
    else if (ui.tab === 'library') renderLibrary();
    else if (ui.tab === 'timer') renderTimer();
    else if (ui.tab === 'practice') renderPractice();
  }

  function toggleSavedClip(id) {
    const on = Store.toggleFavorite(id);
    if (ui.tab === 'library') {
      const button = $('lib-results-wrap').querySelector(`[data-act="toggle-fav"][data-id="${CSS.escape(id)}"]`);
      if (button) {
        button.classList.toggle('on', on);
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', on ? 'Remove from saved' : 'Save');
      }
    } else renderActiveTab();
    syncPlayerUI();
    toast(on ? 'Saved' : 'Removed from saved');
  }

  function openAndPlayClip(clip) {
    if (!clip) return;
    if (timer.status !== 'idle') finishSilentTimer(false, true);
    scrubbing = false;
    playerExpanded = true;
    Player.setExpanded(true);
    if (Player.state.clip && Player.state.clip.id === clip.id && Player.state.status !== 'error') {
      syncPlayerUI();
      return;
    }
    Player.load(clip, { autoPlay: true });
    syncPlayerUI();
  }

  /* ---------------- global click delegation ---------------- */
  document.addEventListener('click', e => {
    const tabBtn = e.target.closest('#tabbar button[data-tab]');
    if (tabBtn) {
      switchTab(tabBtn.dataset.tab);
      return;
    }

    const actEl = e.target.closest('[data-act]');
    if (!actEl) return;
    const act = actEl.dataset.act;

    switch (act) {
      case 'sit-bucket':
        ui.sitBucket = actEl.dataset.bucket;
        Store.state.lastBucket = ui.sitBucket;
        Store.save();
        pickedClipId = null;
        renderSit();
        break;
      case 'sit-practice':
        ui.sitPractice = actEl.dataset.practice;
        pickedClipId = null;
        renderSit();
        break;
      case 'sit-lock-toggle':
        ui.sitLockOnly = !ui.sitLockOnly;
        pickedClipId = null;
        renderSit();
        break;
      case 'sit-reset-filters':
        ui.sitPractice = 'all';
        ui.sitLockOnly = false;
        pickedClipId = null;
        renderSit();
        break;
      case 'sit-shuffle': {
        const m = getSitMatches();
        if (m.length > 1) {
          const cur = currentPick(m);
          const i = cur ? m.indexOf(cur) : -1;
          pickedClipId = m[(i + 1) % m.length].id;
          renderSit();
        }
        break;
      }
      case 'sit-play-pick': {
        const m = getSitMatches();
        const clip = currentPick(m);
        if (clip) openAndPlayClip(clip);
        break;
      }
      case 'quick-silent':
        switchTab('timer');
        if (timer.status !== 'idle') break;
        startSilentTimer(parseInt(actEl.dataset.min, 10));
        break;
      case 'jump-speaker':
        ui.libLanguage = 'all';
        ui.libSpeaker = actEl.dataset.speaker;
        ui.libCollection = 'all';
        ui.libQuery = '';
        ui.libBucket = 'all';
        ui.libPractice = 'all';
        ui.libSource = 'all';
        switchTab('library');
        break;
      case 'goto-library':
        switchTab('library');
        break;
      case 'sit-see-all':
        ui.libLanguage = Store.state.settings.languages === 'both' ? 'all' : Store.state.settings.languages;
        ui.libBucket = ui.sitBucket;
        ui.libPractice = ui.sitPractice;
        ui.libSource = ui.sitLockOnly ? 'audio' : 'all';
        ui.libSpeaker = 'all';
        ui.libCollection = 'all';
        ui.libQuery = '';
        switchTab('library');
        break;
      case 'goto-practice':
        switchTab('practice');
        break;
      case 'open-settings':
        openSettingsSheet();
        break;
      case 'card-toggle': {
        e.stopPropagation();
        const c = findClip(actEl.dataset.id);
        if (!c) break;
        if (Player.state.clip && Player.state.clip.id === c.id && Player.state.status !== 'error') {
          Player.togglePlay();
        } else {
          openAndPlayClip(c);
        }
        break;
      }
      case 'play-clip': {
        const c = findClip(actEl.dataset.id);
        if (c) openAndPlayClip(c);
        break;
      }
      case 'retry-catalog':
        loadCatalog();
        break;
      case 'dim-wake':
        timer.dimmed = false;
        Player.setDimmed(false);
        $('dim-veil').hidden = true;
        syncBodyModalLock();
        break;
      case 'toggle-fav':
        toggleSavedClip(actEl.dataset.id);
        break;
      case 'lib-clear-q':
        ui.libQuery = '';
        $('lib-search').value = '';
        renderLibraryResultsOnly();
        $('lib-search').focus();
        break;
      case 'lib-coll':
        ui.libCollection = ui.libCollection === actEl.dataset.coll ? 'all' : actEl.dataset.coll;
        ui.libSpeaker = 'all';
        renderLibrary();
        break;
      case 'lib-speaker':
        ui.libSpeaker = actEl.dataset.speaker;
        ui.libCollection = 'all';
        renderLibrary();
        break;
      case 'lib-bucket':
        ui.libBucket = actEl.dataset.bucket;
        renderLibrary();
        break;
      case 'lib-source':
        ui.libSource = actEl.dataset.source;
        renderLibrary();
        break;
      case 'lib-practice':
        ui.libPractice = actEl.dataset.practice;
        renderLibrary();
        break;
      case 'lib-reset':
        ui.libLanguage = 'all';
        ui.libSort = 'all';
        ui.libQuery = '';
        ui.libBucket = 'all';
        ui.libSource = 'all';
        ui.libPractice = 'all';
        ui.libSpeaker = 'all';
        ui.libCollection = 'all';
        renderLibrary();
        break;
      case 'open-add-clip':
        openAddClipSheet();
        break;
      case 'del-custom-clip':
        if (Player.state.clip && Player.state.clip.id === actEl.dataset.id) {
          playerExpanded = false;
          Player.close();
        }
        Store.removeCustomClip(actEl.dataset.id);
        toast('Clip removed');
        renderActiveTab();
        break;
      case 'del-session':
        Store.deleteSession(actEl.dataset.id);
        renderPractice();
        break;

      // Player actions
      case 'player-open':
        playerExpanded = true;
        Player.setExpanded(true);
        syncPlayerUI();
        break;
      case 'player-min':
        playerExpanded = false;
        Player.setExpanded(false);
        syncPlayerUI();
        break;
      case 'player-close':
        playerExpanded = false;
        Player.setExpanded(false);
        Player.close();
        renderActiveTab();
        break;
      case 'player-toggle':
        Player.togglePlay();
        break;
      case 'player-back':
        Player.seekBy(-15);
        break;
      case 'player-fwd':
        Player.seekBy(15);
        break;
      case 'player-retry':
        if (Player.state.clip) Player.load(Player.state.clip, { autoPlay: true });
        break;
      case 'player-fav':
        if (Player.state.clip) toggleSavedClip(Player.state.clip.id);
        break;
      case 'player-dim':
        Player.setDimmed(true);
        break;
      case 'player-speaker':
        if (Player.state.clip) {
          const spId = Player.state.clip.speakerId;
          playerExpanded = false;
          Player.setExpanded(false);
          syncPlayerUI();
          ui.libSpeaker = spId;
          ui.libLanguage = 'all';
          ui.libCollection = 'all';
          ui.libQuery = '';
          ui.libBucket = 'all';
          ui.libPractice = 'all';
          ui.libSource = 'all';
          switchTab('library');
        }
        break;
      case 'player-full-toggle':
        Player.toggleFullMode();
        break;
      case 'player-rate': {
        const rates = [0.75, 1, 1.25, 1.5];
        const cur = Player.state.playbackRate || 1;
        const idx = rates.indexOf(cur);
        const next = rates[(idx >= 0 ? idx + 1 : 1) % rates.length];
        Player.setRate(next);
        toast(`Speed ${next}×`);
        break;
      }
      case 'player-ambient': {
        const order = ['none', 'rain', 'brown', 'drone'];
        const cur = Player.state.ambient || 'none';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        Bell.unlock();
        Player.setAmbient(next, 0.14);
        toast(next === 'none' ? 'Ambient off' : `Ambient: ${next}`);
        break;
      }
      case 'player-sleep': {
        const modes = ['off', 'end', 5, 10, 15, 30];
        const cur = Player.state.sleepMode;
        const next = modes[(modes.indexOf(cur) + 1) % modes.length];
        Player.setSleepTimer(next);
        toast(next === 'off' ? 'Sleep timer off' : next === 'end' ? 'Quiet stop at end (no bell)' : `Sleep timer: ${next} min`);
        break;
      }
      case 'player-done': {
        const clip = Player.state.clip;
        const logged = Player.markDoneNow();
        if (logged && logged.alreadyLogged) {
          toast('Already logged for this sit');
        } else if (clip && logged) {
          playerExpanded = false;
          Player.setExpanded(false);
          syncPlayerUI();
          openCompletionSheet({ title: clip.title, speaker: clip.speaker, durationSec: logged.durationSec, session: logged });
        }
        break;
      }

      // Silent Timer actions
      case 'timer-preview-bell':
        Bell.unlock();
        Bell.strike(Store.state.settings.bellTone || 'bowl', 0.52);
        break;
      case 'timer-min': {
        const m = parseInt(actEl.dataset.min, 10);
        Store.updateSettings({ timer: { minutes: m } });
        timer.totalSec = m * 60;
        timer.remainingSec = m * 60;
        renderTimer();
        break;
      }
      case 'timer-prep':
        Store.updateSettings({ timer: { prepSec: parseInt(actEl.dataset.val, 10) } });
        renderTimer();
        break;
      case 'timer-interval':
        Store.updateSettings({ timer: { intervalMin: parseInt(actEl.dataset.val, 10) } });
        renderTimer();
        break;
      case 'timer-ambient': {
        const v = actEl.dataset.val;
        Store.updateSettings({ timer: { ambient: v } });
        renderTimer();
        break;
      }
      case 'set-bell-tone':
        Store.updateSettings({ bellTone: actEl.dataset.val });
        Bell.unlock();
        Bell.strike(actEl.dataset.val, 0.45);
        renderActiveTab();
        break;
      case 'timer-start':
        startSilentTimer();
        break;
      case 'timer-pause':
        pauseSilentTimer();
        break;
      case 'timer-dim':
        timer.dimmed = true;
        $('dim-veil').hidden = false;
        syncBodyModalLock();
        updateTimerLiveDom();
        break;
      case 'timer-end':
        finishSilentTimer(false);
        break;

      // Breath pacer actions
      case 'open-breath':
        openBreathSheet('sigh', 1);
        break;
      case 'breath-pattern':
        if (breathState && breathState.running) break;
        openBreathSheet(actEl.dataset.val, breathState ? breathState.durationMin : 1);
        break;
      case 'breath-min':
        if (breathState && breathState.running) break;
        openBreathSheet(breathState ? breathState.patternKey : 'sigh', parseInt(actEl.dataset.val, 10));
        break;
      case 'breath-toggle':
        toggleBreathPacer();
        break;

      // Settings & Backup
      case 'set-languages':
        Store.updateSettings({ languages: actEl.dataset.val });
        pickedClipId = null;
        refreshSettingsSheet();
        break;
      case 'set-daily-goal':
        Store.updateSettings({ dailyGoalMin: parseInt(actEl.dataset.val, 10) });
        refreshSettingsSheet();
        break;
      case 'set-theme':
        Store.updateSettings({ theme: actEl.dataset.val });
        applyTheme();
        refreshSettingsSheet();
        break;
      case 'toggle-closing-bell':
        Store.updateSettings({ clipClosingBell: !Store.state.settings.clipClosingBell });
        refreshSettingsSheet();
        break;
      case 'set-autodim':
        Store.updateSettings({ autoDimSec: parseInt(actEl.dataset.val, 10) });
        refreshSettingsSheet();
        break;
      case 'toggle-prefer-audio':
        Store.updateSettings({ preferAudio: !Store.state.settings.preferAudio });
        refreshSettingsSheet();
        break;
      case 'backup-export': {
        exportBackupFile();
        break;
      }
      case 'backup-import':
        if (!window.confirm('Restoring replaces your current history, saved clips and settings on this phone. Continue?')) break;
        $('restore-file').click();
        break;
      case 'check-update':
        checkForUpdates();
        break;
      case 'apply-update':
        if (!swWaiting && !reloadPending) break;
        if (isBusy() && !window.confirm('Updating restarts Still. Update now?')) break;
        updateConfirmed = true;
        $('update-btn').disabled = true;
        $('update-btn').textContent = 'Updating…';
        if (reloadPending) location.reload();
        else swWaiting.postMessage({ type: 'SKIP_WAITING' });
        break;
      case 'sheet-close':
        closeSheet();
        break;
    }
  });

  async function exportBackupFile() {
    const json = Store.exportBackup();
    const filename = `still-backup-${new Date().toISOString().slice(0, 10)}.json`;
    // Prefer Web Share API with File on iOS standalone PWA (download links silently no-op in iOS standalone)
    try {
      if (navigator.share && navigator.canShare) {
        const file = new File([json], filename, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Still Backup' });
          toast('Backup shared');
          return;
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast('Backup exported');
  }

  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.matches('[role="button"][data-act]')) {
      e.preventDefault();
      e.target.click();
    } else if (e.key === 'Escape') {
      if (!$('dim-veil').hidden) $('dim-veil').click();
      else if (!$('sheet-root').hidden) closeSheet();
      else if (playerExpanded) { playerExpanded = false; Player.setExpanded(false); syncPlayerUI(); }
    }
  });

  // Scrubber interaction (always release scrubbing flag on pointer/touch end, cancel, or blur)
  const rangeEl = $('pl-range');
  rangeEl.addEventListener('input', () => {
    scrubbing = true;
    const v = Number(rangeEl.value);
    const dur = Player.state.durationSec || 0;
    paintRange(rangeEl);
    $('pl-cur').textContent = Store.fmtDur(v);
    $('pl-rem').textContent = '-' + Store.fmtDur(Math.max(0, dur - v));
  });
  const endScrub = commit => {
    if (!scrubbing) return;
    scrubbing = false;
    if (commit) Player.seekTo(Number(rangeEl.value));
    else syncPlayerUI();
  };
  rangeEl.addEventListener('change', () => endScrub(true));
  rangeEl.addEventListener('pointerup', () => endScrub(true));
  rangeEl.addEventListener('touchend', () => endScrub(true));
  rangeEl.addEventListener('pointercancel', () => endScrub(false));
  rangeEl.addEventListener('touchcancel', () => endScrub(false));
  rangeEl.addEventListener('blur', () => endScrub(false));

  // Restore backup file picker
  $('restore-file').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const txt = await file.text();
      Store.importBackup(txt);
      applyTheme();
      if (!$('sheet-root').hidden) closeSheet();
      renderActiveTab();
      toast('Backup restored');
    } catch (err) {
      toast(err.message || 'Could not restore backup');
    }
  });

  // Player events
  Player.subscribe(pState => {
    syncWakeLock();
    syncPlayerUI(pState);
  });

  Player.onComplete(({ clip, session }) => {
    playerExpanded = false;
    Player.setExpanded(false);
    syncPlayerUI();
    openCompletionSheet({
      title: clip.title,
      speaker: clip.speaker,
      durationSec: (session && session.durationSec) || clip.durationSec,
      session,
    });
    renderActiveTab();
  });

  /* ---------------- Service Worker registration & updates ---------------- */
  // A new version installs in the background. When idle, take it right away (the
  // reload is instant from cache); mid-sit, show the "Update" pill at the top instead.
  function offerUpdate(w) {
    if (!w || !navigator.serviceWorker.controller) return; // first install: nothing to replace
    swWaiting = w;
    if (!isBusy()) {
      w.postMessage({ type: 'SKIP_WAITING' });
      return;
    }
    showUpdateButton();
  }

  function showUpdateButton() {
    $('update-btn').hidden = false;
    document.body.classList.add('has-update');
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    // Only reload on controllerchange when upgrading an already-controlled page (never on first install!)
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').then(reg => {
      swReg = reg;
      if (reg.waiting) offerUpdate(reg.waiting);
      // a waiting worker can surface just after register resolves
      setTimeout(() => { if (reg.waiting) offerUpdate(reg.waiting); }, 4000);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed') offerUpdate(w);
        });
      });
      // Home-screen apps resume from memory instead of relaunching, which skips
      // the browser's own update check, so check on every return to the app.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (reg.waiting) offerUpdate(reg.waiting);
        reg.update().catch(() => {});
      });
    }).catch(() => {});

    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) { hadController = true; return; }
      if (reloading) return;
      // Another open tab can activate the worker while this one is in a sit.
      if (isBusy() && !updateConfirmed) {
        reloadPending = true;
        showUpdateButton();
        return;
      }
      reloading = true;
      location.reload();
    });
  }

  async function checkForUpdates() {
    if (!swReg) { toast('Update checks are unavailable here.'); return; }
    try {
      await swReg.update();
      if (swReg.waiting) {
        offerUpdate(swReg.waiting);
        if (isBusy()) toast('Update ready. Tap Update at the top.');
      } else if (swReg.installing) {
        toast('Downloading update…');
      } else {
        toast(`Up to date (v${Store.VERSION})`);
      }
    } catch (_) {
      toast('Offline, can’t check for updates');
    }
  }

  /* ---------------- bootstrap ---------------- */
  async function loadCatalog() {
    try {
      const res = await fetch('./data/catalog.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      catalog = await res.json();
      catalogLoadFailed = false;
    } catch (_) {
      catalogLoadFailed = true;
      catalog = { clips: [], speakers: [], collections: [], meta: {} };
    }
    renderActiveTab();
  }

  async function init() {
    applyTheme();
    await loadCatalog();
    syncPlayerUI();
    registerSW();
  }

  // Debug / E2E test hook (matches Sudoku's __sudoku convention)
  window.__still = {
    get state() { return Store.state; },
    get catalog() { return catalog; },
    get ui() { return ui; },
    get player() { return Player.state; },
    get timer() { return timer; },
    Store,
    Player,
    Bell,
    switchTab,
    openAndPlayClip,
  };

  init();
})();
