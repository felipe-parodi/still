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
  };

  /* ---------------- catalog & UI state ---------------- */
  let catalog = { clips: [], speakers: [], collections: [], meta: {} };
  let catalogLoadFailed = false;
  let swWaiting = null;
  let swReg = null;
  let toastTimer = null;
  let playerExpanded = false;
  let scrubbing = false;
  let shuffleOffset = 0;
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
    libSpeaker: 'all',
    libCollection: 'all',
  };

  /* ---------------- 60-second interactive breath pacer state ---------------- */
  const BREATH_PATTERNS = {
    sigh: {
      name: 'Physiological Sigh',
      desc: 'Double inhale through the nose, long slow exhale. Fastest vagal downshift.',
      phases: [
        { cue: 'Inhale', sec: 2.2, scale: 1.48 },
        { cue: 'Top up', sec: 1.1, scale: 1.72 },
        { cue: 'Long exhale', sec: 6.0, scale: 0.88 },
      ],
    },
    box: {
      name: 'Box Breathing',
      desc: 'Equal four-count rhythm to steady focus and quiet nervous chatter.',
      phases: [
        { cue: 'Inhale', sec: 4.0, scale: 1.65 },
        { cue: 'Hold', sec: 4.0, scale: 1.65 },
        { cue: 'Exhale', sec: 4.0, scale: 0.88 },
        { cue: 'Hold', sec: 4.0, scale: 0.88 },
      ],
    },
    calming: {
      name: '4 · 7 · 8 Wind-Down',
      desc: 'Extended exhale for evening decompression and pre-sleep calm.',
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
    wakeLock: null,
    dimmed: false,
  };
  let breathWakeLock = null;

  async function acquireBreathWakeLock() {
    if (!('wakeLock' in navigator) || breathWakeLock) return;
    try {
      breathWakeLock = await navigator.wakeLock.request('screen');
      breathWakeLock.addEventListener('release', () => { breathWakeLock = null; });
    } catch (_) {}
  }

  function releaseBreathWakeLock() {
    if (!breathWakeLock) return;
    try { breathWakeLock.release(); } catch (_) {}
    breathWakeLock = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (timer.status === 'running' || timer.status === 'prep') acquireTimerWakeLock();
    if (breathState && breathState.running) acquireBreathWakeLock();
  });

  function syncBodyModalLock() {
    const open = playerExpanded || !$('sheet-root').hidden || !$('dim-veil').hidden;
    document.body.classList.toggle('modal-open', open);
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
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function speakerTone(id) {
    let h = 0;
    const s = String(id || 'x');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0xffff;
    return h % 4;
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
    if (meta) meta.setAttribute('content', dark ? '#0f110f' : '#f5f1ea');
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

  /* ---------------- shared clip card markup ---------------- */
  function renderClipCard(c) {
    const pState = Player.state;
    const isCurrent = pState.clip && pState.clip.id === c.id;
    const fav = Store.isFavorite(c.id);
    const bounds = Player.windowBounds(c, false);
    const srcBadge = c.lockScreenReady
      ? '<span class="badge-src audio">Lock-screen</span>'
      : '<span class="badge-src yt">YouTube</span>';
    const exBadge = bounds.isExcerpt ? '<span class="badge-src excerpt">Clip</span>' : '';
    const customBadge = c.custom ? '<span class="badge-src excerpt">Mine</span>' : '';

    const ini = initials(c.speaker);
    const isPlayingCur = isCurrent && pState.status === 'playing';
    return `
      <article class="clip-card${isCurrent ? ' playing' : ''}" data-clip-id="${esc(c.id)}">
        <button class="clip-avatar tone-${speakerTone(c.speakerId)}"
                data-act="card-toggle" data-id="${esc(c.id)}" data-ini="${esc(ini)}"
                data-icon="${isPlayingCur ? 'pause' : 'ini'}"
                aria-label="${isPlayingCur ? 'Pause' : 'Play'} ${esc(c.title)}">
          ${isPlayingCur ? ICONS.pause : esc(ini)}
        </button>
        <div class="clip-main" data-act="play-clip" data-id="${esc(c.id)}" role="button" tabindex="0">
          <div class="clip-title">${esc(c.title)}</div>
          <div class="clip-meta">
            <span class="clip-speaker">${esc(c.speaker)}</span>
            <span>·</span>
            <span>${esc(practiceLabel(c.practice))}</span>
            ${srcBadge}${exBadge}${customBadge}
          </div>
        </div>
        <div class="clip-right">
          <span class="clip-dur">${Store.fmtDur(c.durationSec)}</span>
          <button class="clip-fav${fav ? ' on' : ''}" data-act="toggle-fav" data-id="${esc(c.id)}" aria-label="${fav ? 'Remove favorite' : 'Save favorite'}">
            ${ICONS.heart}
          </button>
        </div>
      </article>
    `;
  }

  /* ---------------- SCREEN 1: SIT (Quick Start) ---------------- */
  function getSitMatches() {
    return Store.matchClipsForDuration(allClips(), ui.sitBucket, {
      practice: ui.sitPractice,
      lockScreenOnly: ui.sitLockOnly,
      limit: 200,
      diversifySpeakers: true,
    });
  }

  function renderSit() {
    const el = $('screen-sit');
    const stats = Store.computeStats();
    const bucket = Store.bucketFor(ui.sitBucket);
    const matches = getSitMatches();
    const featured = matches.length ? matches[shuffleOffset % matches.length] : null;
    const spark = Store.dailySpark();

    // Daily slowdown ring SVG (22x22, r=8.5, circumference ~53.4)
    const ringCirc = 2 * Math.PI * 8.5;
    const ringOff = ringCirc * (1 - stats.todayPct / 100);
    const goalMet = stats.todayPct >= 100;
    const goalLabel = goalMet
      ? `${stats.todayMinutes}m · ${Math.max(1, stats.graceStreak)}d`
      : `${stats.todayMinutes}/${stats.dailyGoalMin}m${stats.graceStreak > 0 ? ` · ${stats.graceStreak}d` : ''}`;

    const updateHtml = swWaiting ? `
      <div class="update-banner">
        <span><strong>Update ready</strong> — new clips &amp; fixes</span>
        <button class="pill-btn accent" data-act="apply-update">Install</button>
      </div>` : '';

    // Top featured speakers for one-tap jump
    const counts = {};
    for (const c of allClips()) counts[c.speakerId] = (counts[c.speakerId] || 0) + 1;
    const speakerPills = (catalog.speakers || [])
      .filter(s => counts[s.id])
      .slice(0, 14)
      .map(s => `
        <button class="sp-pill" data-act="jump-speaker" data-speaker="${esc(s.id)}">
          <span class="sp-ini">${esc(initials(s.name))}</span>
          <span class="sp-name">${esc(s.name)}</span>
          <span class="sp-cnt">${counts[s.id]}</span>
        </button>
      `).join('');

    const sitPractices = [
      { id: 'all', label: 'All' },
      { id: 'guided', label: 'Guided' },
      { id: 'wonder', label: 'Wonder & Play' },
      { id: 'non-dual', label: 'Non-Dual' },
      { id: 'breath', label: 'Breath' },
      { id: 'reset', label: 'Reset' },
      { id: 'sleep-nsdr', label: 'Sleep / NSDR' },
      { id: 'talk', label: 'Talks' },
    ];

    const listHtml = catalogLoadFailed && !allClips().length
      ? `<div class="empty-state">Could not load the clip catalog (check connection).<br><button class="text-btn" data-act="retry-catalog">Retry</button></div>`
      : matches.length
        ? matches.slice(0, 8).map(renderClipCard).join('')
        : `<div class="empty-state">No clips match that exact combination.<br><button class="text-btn" data-act="sit-reset-filters">Reset filters</button></div>`;

    const rollPreviewHtml = featured ? `
      <div class="roll-preview" data-act="sit-play-pick" role="button" tabindex="0">
        <div class="roll-preview-text">
          <div class="roll-preview-kicker">
            <span>${esc(featured.speaker)}</span>
            <span>·</span>
            <span>${esc(practiceLabel(featured.practice))}</span>
            ${featured.lockScreenReady ? '<span>· Lock-screen</span>' : ''}
          </div>
          <div class="roll-preview-title">${esc(featured.title)}</div>
        </div>
        <span class="roll-preview-dur">${Store.fmtDur(featured.durationSec)}</span>
      </div>
    ` : '';

    // Recently played quick resume (if any)
    const recentClips = (Store.state.recent || [])
      .map(r => findClip(r.clipId))
      .filter(Boolean)
      .slice(0, 3);
    const recentHtml = recentClips.length ? `
      <section style="display:flex;flex-direction:column;gap:10px">
        <div class="sec-head">
          <span class="sec-title">Recently Played</span>
        </div>
        <div class="clip-list">${recentClips.map(renderClipCard).join('')}</div>
      </section>
    ` : '';

    el.innerHTML = `
      <header class="top-bar">
        <div>
          <h1>${esc(Store.greeting())}</h1>
          <div class="top-sub">Still · ${allClips().length} clips across ${(catalog.speakers || []).length} voices</div>
        </div>
        <div class="top-actions">
          <button class="streak-chip${goalMet ? ' met' : ''}" data-act="goto-practice" aria-label="Today slowdown progress">
            <svg class="goal-ring" viewBox="0 0 22 22">
              <circle class="bg" cx="11" cy="11" r="8.5"/>
              <circle class="fg" cx="11" cy="11" r="8.5" stroke-dasharray="${ringCirc.toFixed(1)}" stroke-dashoffset="${ringOff.toFixed(1)}"/>
            </svg>
            <span>${esc(goalLabel)}</span>
          </button>
          <button class="icon-btn" data-act="open-settings" aria-label="Settings">${ICONS.gear}</button>
        </div>
      </header>

      ${updateHtml}

      <section class="hero-card" aria-label="Choose session length">
        <div class="hero-prompt">
          <h2>How long do you have?</h2>
          <span>${esc(bucket.desc)}</span>
        </div>

        <div class="dur-grid" role="radiogroup" aria-label="Session duration">
          ${Store.DURATION_BUCKETS.map(b => `
            <button class="dur-pill${ui.sitBucket === b.id ? ' active' : ''}"
                    data-act="sit-bucket" data-bucket="${b.id}"
                    role="radio" aria-checked="${ui.sitBucket === b.id}">
              ${esc(b.label)}
            </button>
          `).join('')}
        </div>

        <div class="chip-row">
          <button class="chip${ui.sitLockOnly ? ' lock-on' : ''}" data-act="sit-lock-toggle">
            ${ICONS.lock}<span>Lock-screen</span>
          </button>
          ${sitPractices.map(p => `
            <button class="chip${ui.sitPractice === p.id ? ' active' : ''}"
                    data-act="sit-practice" data-practice="${p.id}">
              ${esc(p.label)}
            </button>
          `).join('')}
        </div>

        ${rollPreviewHtml}

        <div class="cta-row">
          <button class="primary-btn" data-act="sit-play-pick" ${featured ? '' : 'disabled'}>
            ${ICONS.play}
            <span>${featured ? `Play ${esc(bucket.label)} pick` : 'No match'}</span>
          </button>
          <button class="secondary-btn" data-act="sit-shuffle" aria-label="Roll another pick" ${matches.length > 1 ? '' : 'disabled'}>
            ${ICONS.shuffle}
            <span>Roll</span>
          </button>
        </div>
      </section>

      <section class="pacer-strip">
        <div>
          <h3>Only have 60 seconds?</h3>
          <p>Physiological sigh · Box · 4-7-8</p>
        </div>
        <button class="pill-btn accent" data-act="open-breath">Breathe</button>
      </section>

      <section style="display:flex;flex-direction:column;gap:10px">
        <div class="sec-head">
          <span class="sec-title">Ready for ${esc(bucket.label)}</span>
          ${matches.length > 8
            ? `<button class="text-btn" data-act="sit-see-all">All ${matches.length} clips →</button>`
            : `<span class="sec-meta">${matches.length} ${matches.length === 1 ? 'clip' : 'clips'}</span>`}
        </div>
        <div class="clip-list">${listHtml}</div>
      </section>

      <section style="display:flex;flex-direction:column;gap:10px">
        <div class="sec-head">
          <span class="sec-title">Voices</span>
          <button class="text-btn" data-act="goto-library">See all</button>
        </div>
        <div class="speaker-strip">${speakerPills}</div>
      </section>

      <section class="silent-strip">
        <div class="silent-strip-text">
          <h3>Or sit in silence</h3>
          <p>Offline singing bowl timer</p>
        </div>
        <div class="silent-btns">
          <button data-act="quick-silent" data-min="5">5m</button>
          <button data-act="quick-silent" data-min="10">10m</button>
          <button data-act="quick-silent" data-min="20">20m</button>
        </div>
      </section>

      ${recentHtml}

      <blockquote class="spark-card">
        “${esc(spark.text)}”
        <cite>— ${esc(spark.by)}</cite>
      </blockquote>
    `;
  }

  /* ---------------- SCREEN 2: LIBRARY ---------------- */
  function filterLibraryClips() {
    const q = ui.libQuery.trim().toLowerCase();
    const bucket = ui.libBucket !== 'all' ? Store.bucketFor(ui.libBucket) : null;
    const coll = ui.libCollection !== 'all'
      ? (catalog.collections || []).find(x => x.id === ui.libCollection)
      : null;

    return allClips().filter(c => {
      if (coll) {
        if (coll.clipIds && coll.clipIds.length) {
          if (!coll.clipIds.includes(c.id)) return false;
        } else if (coll.filter) {
          const f = coll.filter;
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
        const hay = `${c.title} ${c.speaker} ${c.tradition || ''} ${c.practice} ${c.description || ''} ${(c.moods || []).join(' ')} ${c.sourceName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderLibraryResultsOnly() {
    const wrap = $('lib-results-wrap');
    if (!wrap) return;
    const filtered = filterLibraryClips();
    const audioCount = filtered.filter(c => c.lockScreenReady).length;
    const hasFilters = ui.libQuery || ui.libBucket !== 'all' || ui.libSource !== 'all' || ui.libPractice !== 'all' || ui.libSpeaker !== 'all' || ui.libCollection !== 'all';
    const clearBtn = $('lib-clear-btn');
    if (clearBtn) clearBtn.hidden = !ui.libQuery;
    const collSec = $('lib-coll-sec');
    if (collSec) collSec.hidden = Boolean(ui.libQuery) || ui.libSpeaker !== 'all';

    wrap.innerHTML = `
      <div class="sec-head">
        <span class="sec-title">${filtered.length} ${filtered.length === 1 ? 'Clip' : 'Clips'}</span>
        <span class="sec-meta">${audioCount} lock-screen ready${hasFilters ? ' · <button class="text-btn" data-act="lib-reset">Reset</button>' : ''}</span>
      </div>
      <div class="clip-list">
        ${filtered.length ? filtered.map(renderClipCard).join('') : '<div class="empty-state">No clips match your filters.<br><button class="text-btn" data-act="lib-reset">Clear filters</button></div>'}
      </div>
    `;
  }

  function renderLibrary() {
    const el = $('screen-library');

    const counts = {};
    for (const c of allClips()) counts[c.speakerId] = (counts[c.speakerId] || 0) + 1;

    const speakersList = (catalog.speakers || []).filter(s => counts[s.id]);
    for (const c of (Store.state.customClips || [])) {
      if (!speakersList.some(s => s.id === c.speakerId)) {
        speakersList.unshift({ id: c.speakerId, name: c.speaker, tradition: c.tradition || 'Personal', bio: 'Added by you.' });
      }
    }

    const activeSpeaker = ui.libSpeaker !== 'all' ? speakersList.find(s => s.id === ui.libSpeaker) : null;

    el.innerHTML = `
      <header class="top-bar">
        <div>
          <h1>Library</h1>
          <div class="top-sub">${allClips().length} clips · ${speakersList.length} speakers</div>
        </div>
        <div class="top-actions">
          <button class="add-btn" data-act="open-add-clip">${ICONS.plus}<span>Add clip</span></button>
        </div>
      </header>

      <div class="search-row">
        <div class="search-box">
          ${ICONS.search}
          <input id="lib-search" type="search" placeholder="Sam Harris, Alan Watts, NSDR, breath…" value="${esc(ui.libQuery)}" autocomplete="off">
          <button id="lib-clear-btn" class="search-clear" data-act="lib-clear-q" aria-label="Clear search"${ui.libQuery ? '' : ' hidden'}>${ICONS.x}</button>
        </div>
      </div>

      <section id="lib-coll-sec" style="display:flex;flex-direction:column;gap:8px"${ui.libQuery || ui.libSpeaker !== 'all' ? ' hidden' : ''}>
        <div class="sec-head">
          <span class="sec-title">Collections</span>
          ${ui.libCollection !== 'all' ? '<button class="text-btn" data-act="lib-coll" data-coll="all">Clear</button>' : ''}
        </div>
        <div class="coll-strip">
          ${(catalog.collections || []).map(col => `
            <button class="coll-card${ui.libCollection === col.id ? ' active' : ''}" data-act="lib-coll" data-coll="${esc(col.id)}">
              <div class="coll-kicker">${esc(col.kicker || 'Curated')}</div>
              <div class="coll-title">${esc(col.title)}</div>
              <div class="coll-sub">${esc(col.subtitle)}</div>
            </button>
          `).join('')}
        </div>
      </section>

      <section style="display:flex;flex-direction:column;gap:8px">
        <div class="sec-head">
          <span class="sec-title">Speakers</span>
          ${ui.libSpeaker !== 'all' ? '<button class="text-btn" data-act="lib-speaker" data-speaker="all">All speakers</button>' : ''}
        </div>
        <div class="speaker-strip">
          <button class="sp-pill${ui.libSpeaker === 'all' ? ' active' : ''}" data-act="lib-speaker" data-speaker="all">
            <span class="sp-name">All</span>
            <span class="sp-cnt">${allClips().length}</span>
          </button>
          ${speakersList.map(s => `
            <button class="sp-pill${ui.libSpeaker === s.id ? ' active' : ''}" data-act="lib-speaker" data-speaker="${esc(s.id)}">
              <span class="sp-ini">${esc(initials(s.name))}</span>
              <span class="sp-name">${esc(s.name)}</span>
              <span class="sp-cnt">${counts[s.id] || 0}</span>
            </button>
          `).join('')}
        </div>
      </section>

      ${activeSpeaker ? `
        <div class="speaker-bio-card">
          <div class="speaker-bio-head">
            <h3>${esc(activeSpeaker.name)}</h3>
            <span class="sec-meta">${esc(activeSpeaker.tradition || '')}</span>
          </div>
          <p>${esc(activeSpeaker.bio || '')}</p>
        </div>
      ` : ''}

      <div style="display:flex;flex-direction:column;gap:7px">
        <div class="chip-row">
          <button class="chip${ui.libBucket === 'all' ? ' active' : ''}" data-act="lib-bucket" data-bucket="all">Any length</button>
          ${Store.DURATION_BUCKETS.map(b => `
            <button class="chip${ui.libBucket === b.id ? ' active' : ''}" data-act="lib-bucket" data-bucket="${b.id}">${esc(b.label)}</button>
          `).join('')}
        </div>
        <div class="chip-row">
          <button class="chip${ui.libSource === 'all' ? ' active' : ''}" data-act="lib-source" data-source="all">All sources</button>
          <button class="chip${ui.libSource === 'audio' ? ' lock-on' : ''}" data-act="lib-source" data-source="audio">${ICONS.lock}<span>Lock-screen audio</span></button>
          <button class="chip${ui.libSource === 'youtube' ? ' active' : ''}" data-act="lib-source" data-source="youtube">YouTube</button>
          ${(Store.state.customClips || []).length ? `<button class="chip${ui.libSource === 'custom' ? ' active' : ''}" data-act="lib-source" data-source="custom">My clips (${Store.state.customClips.length})</button>` : ''}
        </div>
        <div class="chip-row">
          <button class="chip${ui.libPractice === 'all' ? ' active' : ''}" data-act="lib-practice" data-practice="all">All styles</button>
          ${Store.PRACTICES.map(p => `
            <button class="chip${ui.libPractice === p.id ? ' active' : ''}" data-act="lib-practice" data-practice="${p.id}">${esc(p.label)}</button>
          `).join('')}
        </div>
      </div>

      <section id="lib-results-wrap" style="display:flex;flex-direction:column;gap:10px"></section>

      <section class="discovery-card">
        <div>
          <h3>Library of the Invisible College</h3>
          <p>Explore talks by Watts, McKenna, Campbell, RAW, Feynman &amp; Bateson on Organism.earth.</p>
        </div>
        <a class="pill-btn" href="https://www.organism.earth/library" target="_blank" rel="noopener noreferrer">Explore ↗</a>
      </section>
    `;

    renderLibraryResultsOnly();

    const input = $('lib-search');
    if (input) {
      input.addEventListener('input', e => {
        ui.libQuery = e.target.value;
        renderLibraryResultsOnly();
      });
    }
  }

  /* ---------------- SCREEN 3: OFFLINE SILENT TIMER ---------------- */
  async function acquireTimerWakeLock() {
    if (!('wakeLock' in navigator) || timer.wakeLock) return;
    try {
      timer.wakeLock = await navigator.wakeLock.request('screen');
      timer.wakeLock.addEventListener('release', () => { timer.wakeLock = null; });
    } catch (_) {}
  }

  function releaseTimerWakeLock() {
    if (!timer.wakeLock) return;
    try { timer.wakeLock.release(); } catch (_) {}
    timer.wakeLock = null;
  }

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

    acquireTimerWakeLock();
    timer.tickId = setInterval(tickSilentTimer, 250);
    renderTimer();
  }

  function beginTimerCountdown() {
    const cfg = Store.state.settings.timer;
    timer.status = 'running';
    timer.startedAt = Date.now();
    timer.endsAt = Date.now() + timer.remainingSec * 1000;
    Bell.strike(Store.state.settings.bellTone || 'bowl', 0.52);
    if (cfg.ambient && cfg.ambient !== 'none') {
      Bell.startAmbient(cfg.ambient, cfg.ambientVol || 0.22);
    }
  }

  function tickSilentTimer() {
    if (timer.status === 'prep') {
      const rem = Math.ceil((timer.prepEndsAt - Date.now()) / 1000);
      if (rem <= 0) {
        beginTimerCountdown();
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
      releaseTimerWakeLock();
      renderTimer();
    } else if (timer.status === 'running') {
      timer.remainingSec = Math.max(1, Math.ceil((timer.endsAt - Date.now()) / 1000));
      timer.pausedFrom = 'running';
      timer.status = 'paused';
      clearInterval(timer.tickId);
      timer.tickId = null;
      Bell.stopAmbient(400);
      releaseTimerWakeLock();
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
      acquireTimerWakeLock();
      clearInterval(timer.tickId);
      timer.tickId = setInterval(tickSilentTimer, 250);
      renderTimer();
    }
  }

  function finishSilentTimer(completedNaturally, quiet = false) {
    clearInterval(timer.tickId);
    timer.tickId = null;
    Bell.stopAmbient(700);
    releaseTimerWakeLock();

    const elapsed = completedNaturally ? timer.totalSec : Math.max(0, timer.totalSec - timer.remainingSec);
    timer.status = 'idle';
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
        toast('Silent sit saved to Practice');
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
    const disp = timer.status === 'prep' ? timer.prepRemainingSec : timer.remainingSec;
    if (clock) clock.textContent = Store.fmtDur(disp);
    if (wrap) wrap.classList.toggle('breathing', timer.status === 'running');
    if (phase) {
      phase.textContent = timer.status === 'prep' ? 'Get settled'
        : timer.status === 'running' ? 'In silence'
        : timer.status === 'paused' ? 'Paused' : 'Offline Ready';
    }
    if (arc) {
      const circ = 2 * Math.PI * 100;
      const frac = timer.status === 'running' || timer.status === 'paused'
        ? Math.max(0, Math.min(1, 1 - timer.remainingSec / Math.max(1, timer.totalSec)))
        : 0;
      arc.setAttribute('stroke-dashoffset', String(circ * (1 - frac)));
    }
    if (timer.dimmed) {
      $('dim-time').textContent = Store.fmtDur(disp);
      $('dim-label').textContent = timer.status === 'prep' ? 'Preparing…' : 'Silent Sit';
    }
  }

  function renderTimer() {
    const el = $('screen-timer');
    const cfg = Store.state.settings.timer;
    const tone = Store.state.settings.bellTone || 'bowl';
    const active = timer.status !== 'idle';
    const dispSec = active
      ? (timer.status === 'prep' ? timer.prepRemainingSec : timer.remainingSec)
      : (cfg.minutes || 10) * 60;
    const circ = 2 * Math.PI * 100;
    const frac = active && timer.status !== 'prep'
      ? Math.max(0, Math.min(1, 1 - timer.remainingSec / Math.max(1, timer.totalSec)))
      : 0;

    el.innerHTML = `
      <header class="top-bar">
        <div>
          <h1>Silent Timer</h1>
          <div class="top-sub">Works 100% offline · Web Audio bell</div>
        </div>
        <div class="top-actions">
          <button class="pill-btn" data-act="timer-preview-bell">${ICONS.bell}<span>Bell</span></button>
        </div>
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
            <div class="timer-clock" id="timer-clock">${Store.fmtDur(dispSec)}</div>
            <div class="timer-phase" id="timer-phase">${
              timer.status === 'prep' ? 'Get settled'
              : timer.status === 'running' ? 'In silence'
              : timer.status === 'paused' ? 'Paused' : 'Offline Ready'
            }</div>
          </div>
        </div>

        ${active ? `
          <div class="cta-row" style="width:100%;max-width:340px">
            <button class="primary-btn" data-act="timer-pause">
              ${timer.status === 'paused' ? ICONS.play : ICONS.pause}
              <span>${timer.status === 'paused' ? 'Resume' : 'Pause'}</span>
            </button>
            <button class="secondary-btn" data-act="timer-dim">${ICONS.moon}<span>Dim</span></button>
          </div>
          <button class="text-btn" data-act="timer-end" style="color:var(--muted)">End session</button>
        ` : `
          <button class="primary-btn" style="width:100%;max-width:300px" data-act="timer-start">
            ${ICONS.play}
            <span id="timer-start-lbl">Begin ${cfg.minutes} min sit</span>
          </button>
        `}
      </section>

      ${!active ? `
        <section class="card">
          <div class="dur-grid" id="timer-presets">
            ${[3, 5, 10, 15, 20, 30].map(m => `
              <button class="dur-pill${cfg.minutes === m ? ' active' : ''}" data-act="timer-min" data-min="${m}">${m}m</button>
            `).join('')}
          </div>

          <div class="setting-row">
            <span class="setting-lbl">Custom length</span>
            <span class="num sec-meta" id="timer-slider-val">${cfg.minutes} min</span>
          </div>
          <input class="slider" id="timer-slider" type="range" min="1" max="60" value="${cfg.minutes}" aria-label="Custom minutes">

          <div class="setting-row">
            <div><div class="setting-lbl">Preparation</div><div class="setting-sub">Before opening bell</div></div>
            <div class="seg">
              ${[0, 10, 30].map(s => `<button class="${cfg.prepSec === s ? 'active' : ''}" data-act="timer-prep" data-val="${s}">${s === 0 ? 'Off' : s + 's'}</button>`).join('')}
            </div>
          </div>

          <div class="setting-row">
            <div><div class="setting-lbl">Interval bell</div><div class="setting-sub">Gentle midpoint chime</div></div>
            <div class="seg">
              ${[[0, 'Off'], [-1, 'Half'], [5, '5m'], [10, '10m']].map(([v, lbl]) => `
                <button class="${cfg.intervalMin === v ? 'active' : ''}" data-act="timer-interval" data-val="${v}">${lbl}</button>
              `).join('')}
            </div>
          </div>

          <div class="setting-row">
            <div><div class="setting-lbl">Bell tone</div></div>
            <div class="seg">
              ${[['bowl', 'Bowl'], ['gong', 'Gong'], ['chime', 'Chime']].map(([v, lbl]) => `
                <button class="${tone === v ? 'active' : ''}" data-act="set-bell-tone" data-val="${v}">${lbl}</button>
              `).join('')}
            </div>
          </div>

          <div class="setting-row">
            <div><div class="setting-lbl">Ambient bed</div><div class="setting-sub">Offline Web Audio</div></div>
            <div class="seg">
              ${[['none', 'Quiet'], ['rain', 'Rain'], ['brown', 'Brown'], ['drone', 'Drone']].map(([v, lbl]) => `
                <button class="${cfg.ambient === v ? 'active' : ''}" data-act="timer-ambient" data-val="${v}">${lbl}</button>
              `).join('')}
            </div>
          </div>
        </section>
      ` : ''}
    `;

    const slider = $('timer-slider');
    if (slider) {
      slider.addEventListener('input', e => {
        const m = parseInt(e.target.value, 10);
        timer.totalSec = m * 60;
        timer.remainingSec = m * 60;
        const clock = $('timer-clock');
        const val = $('timer-slider-val');
        const lbl = $('timer-start-lbl');
        if (clock) clock.textContent = Store.fmtDur(m * 60);
        if (val) val.textContent = `${m} min`;
        if (lbl) lbl.textContent = `Begin ${m} min sit`;
        document.querySelectorAll('#timer-presets .dur-pill').forEach(b => {
          b.classList.toggle('active', parseInt(b.dataset.min, 10) === m);
        });
      });
      slider.addEventListener('change', e => {
        const m = parseInt(e.target.value, 10);
        Store.updateSettings({ timer: { minutes: m } });
      });
    }
  }

  /* ---------------- SCREEN 4: PRACTICE & SETTINGS ---------------- */
  function renderPractice() {
    const el = $('screen-practice');
    const stats = Store.computeStats();
    const favClips = (Store.state.favorites || []).map(findClip).filter(Boolean);
    const customClips = Store.state.customClips || [];
    const sessions = Store.state.sessions || [];
    const settings = Store.state.settings;

    const heatHtml = stats.heatmap.map(d => {
      const lvl = d.minutes === 0 ? '' : d.minutes < 8 ? ' l1' : d.minutes < 18 ? ' l2' : ' l3';
      return `<div class="hm-cell${lvl}" title="${d.date}: ${d.minutes} min"></div>`;
    }).join('');

    const catalogSpeakers = catalog.speakers || [];
    const exploredCount = catalogSpeakers.filter(s => stats.speakerIdCount[s.id]).length;
    const constellationHtml = catalogSpeakers.map(s => {
      const n = stats.speakerIdCount[s.id] || 0;
      return `
        <button class="const-pill${n ? ' lit' : ''}" data-act="jump-speaker" data-speaker="${esc(s.id)}">
          <span>${esc(s.name)}</span>
          ${n ? `<span class="cnt">${n}</span>` : ''}
        </button>
      `;
    }).join('');

    const updateHtml = swWaiting ? `
      <div class="update-banner">
        <span><strong>Update ready</strong> — tap to install v${Store.VERSION}+</span>
        <button class="pill-btn accent" data-act="apply-update">Install</button>
      </div>` : '';

    el.innerHTML = `
      <header class="top-bar">
        <div>
          <h1>Practice</h1>
          <div class="top-sub">Private on this device · v${Store.VERSION}</div>
        </div>
        <div class="top-actions">
          <button class="pill-btn" data-act="open-breath">60s Breath</button>
        </div>
      </header>

      ${updateHtml}

      <section class="card goal-bar-wrap">
        <div class="sec-head">
          <span class="sec-title">Today's Slowdown</span>
          <span class="sec-meta">${stats.todayMinutes} / ${stats.dailyGoalMin} min${stats.todayPct >= 100 ? ' · Goal met' : ''}</span>
        </div>
        <div class="goal-bar-track"><div class="goal-bar-fill" style="width:${stats.todayPct}%"></div></div>
        <div class="sec-meta" style="display:flex;justify-content:space-between">
          <span>This week: ${stats.weekDaysActive} / ${stats.weeklyDaysGoal} days active</span>
          <span>${stats.graceStreak > 0 ? `${stats.graceStreak}-day rhythm (1 rest day grace)` : 'Start today with 60s or 5m'}</span>
        </div>
      </section>

      <section class="stat-grid">
        <div class="stat-box"><div class="stat-val">${stats.graceStreak}</div><div class="stat-lbl">Rhythm</div></div>
        <div class="stat-box"><div class="stat-val">${stats.weekMinutes}m</div><div class="stat-lbl">7 Days</div></div>
        <div class="stat-box"><div class="stat-val">${stats.totalMinutes}m</div><div class="stat-lbl">Total</div></div>
        <div class="stat-box"><div class="stat-val">${stats.totalSits}</div><div class="stat-lbl">Sits</div></div>
      </section>

      <section class="card">
        <div class="sec-head">
          <span class="sec-title">Last 12 Weeks</span>
          <span class="sec-meta">${stats.bestStreak > 1 ? `Best daily streak ${stats.bestStreak}d` : 'One sit at a time'}</span>
        </div>
        <div class="heatmap" aria-label="12-week practice consistency">${heatHtml}</div>
      </section>

      ${catalogSpeakers.length ? `
        <section class="card">
          <div class="sec-head">
            <span class="sec-title">Voices Explored</span>
            <span class="sec-meta">${exploredCount} / ${catalogSpeakers.length} · tap any to listen</span>
          </div>
          <div class="constellation">${constellationHtml}</div>
        </section>
      ` : ''}

      ${favClips.length ? `
        <section style="display:flex;flex-direction:column;gap:10px">
          <div class="sec-head">
            <span class="sec-title">Saved Clips</span>
            <span class="sec-meta">${favClips.length}</span>
          </div>
          <div class="clip-list">${favClips.map(renderClipCard).join('')}</div>
        </section>
      ` : ''}

      <section class="card">
        <div class="sec-head">
          <span class="sec-title">My Custom Clips</span>
          <button class="text-btn" data-act="open-add-clip">+ Add</button>
        </div>
        ${customClips.length ? customClips.map(c => `
          <div class="session-item">
            <div style="min-width:0;flex:1;cursor:pointer" data-act="play-clip" data-id="${esc(c.id)}" role="button" tabindex="0">
              <div class="session-title">${esc(c.title)}</div>
              <div class="session-sub">${esc(c.speaker)} · ${Store.fmtDur(c.durationSec)} · ${c.lockScreenReady ? 'Audio' : 'YouTube'}</div>
            </div>
            <button class="icon-btn" data-act="del-custom-clip" data-id="${esc(c.id)}" aria-label="Delete custom clip">${ICONS.trash}</button>
          </div>
        `).join('') : '<div style="font-size:13.5px;color:var(--muted)">Paste any YouTube talk (even with start &amp; end times) or MP3 link to build your own shelf.</div>'}
      </section>

      <section class="card">
        <div class="sec-head">
          <span class="sec-title">Recent Sits</span>
          <span class="sec-meta">${sessions.length} logged</span>
        </div>
        ${sessions.length ? sessions.slice(0, 15).map(s => `
          <div class="session-item">
            <div style="min-width:0;flex:1">
              <div class="session-title">${esc(s.title)}${s.feeling ? ` <span class="badge-src audio" style="margin-left:5px">${esc(s.feeling)}</span>` : ''}</div>
              <div class="session-sub">${esc(s.speaker)} · ${Store.fmtMinLabel(s.durationSec)} · ${esc(relDate(s.completedAt))}</div>
              ${s.note ? `<div class="session-note">${esc(s.note)}</div>` : ''}
            </div>
            <button class="icon-btn" data-act="del-session" data-id="${esc(s.id)}" aria-label="Delete session">${ICONS.trash}</button>
          </div>
        `).join('') : '<div style="font-size:13.5px;color:var(--muted)">Completed guided clips, breath resets, and silent sits appear here automatically.</div>'}
      </section>

      <section class="card">
        <div class="sec-head">
          <span class="sec-title">Preferences</span>
        </div>
        <div class="setting-row">
          <div><div class="setting-lbl">Daily slowdown goal</div><div class="setting-sub">Fills the ring on Sit</div></div>
          <div class="seg">
            ${[5, 10, 15, 20].map(m => `
              <button class="${(settings.dailyGoalMin || 5) === m ? 'active' : ''}" data-act="set-daily-goal" data-val="${m}">${m}m</button>
            `).join('')}
          </div>
        </div>
        <div class="setting-row">
          <span class="setting-lbl">Appearance</span>
          <div class="seg">
            ${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, lbl]) => `
              <button class="${settings.theme === v ? 'active' : ''}" data-act="set-theme" data-val="${v}">${lbl}</button>
            `).join('')}
          </div>
        </div>
        <div class="setting-row">
          <div><div class="setting-lbl">Closing bell on clips</div><div class="setting-sub">Soft singing bowl when a clip ends</div></div>
          <button class="toggle${settings.clipClosingBell ? ' on' : ''}" data-act="toggle-closing-bell" aria-label="Closing bell on clips" aria-pressed="${settings.clipClosingBell}"></button>
        </div>
        <div class="setting-row">
          <div><div class="setting-lbl">Auto-dim YouTube</div><div class="setting-sub">Eyes-closed black veil while playing</div></div>
          <div class="seg">
            ${[[0, 'Off'], [25, '25s'], [45, '45s']].map(([v, lbl]) => `
              <button class="${settings.autoDimSec === v ? 'active' : ''}" data-act="set-autodim" data-val="${v}">${lbl}</button>
            `).join('')}
          </div>
        </div>
        <div class="setting-row">
          <div><div class="setting-lbl">Prefer lock-screen audio</div><div class="setting-sub">Rank direct MP3s higher on Sit</div></div>
          <button class="toggle${settings.preferAudio ? ' on' : ''}" data-act="toggle-prefer-audio" aria-label="Prefer lock-screen audio" aria-pressed="${settings.preferAudio}"></button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:4px">
          <button class="pill-btn" data-act="backup-export">Export backup</button>
          <button class="pill-btn" data-act="backup-import">Restore backup</button>
          <button class="pill-btn" data-act="check-update">Check updates</button>
        </div>
      </section>
    `;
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
    srcPill.textContent = clip.lockScreenReady ? `Lock-Screen · ${clip.sourceName}` : clip.sourceName;
    srcPill.classList.toggle('audio', !!clip.lockScreenReady);

    const fav = Store.isFavorite(clip.id);
    const favBtn = $('pl-fav-btn');
    setBtnIcon(favBtn, 'heart', ICONS.heart);
    favBtn.classList.toggle('fav-on', fav);

    // Audio vs YouTube stage
    const isAudio = clip.sourceType === 'audio';
    $('pl-audio-stage').hidden = !isAudio;
    $('pl-yt-stage').hidden = isAudio;
    if (isAudio) {
      $('pl-initials').textContent = initials(clip.speaker);
      $('pl-orb').classList.toggle('playing', isPlaying);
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
        ? `Playing full recording (${fullLabel})`
        : `Compiled highlight (${startStr}–${endStr})`;
      $('pl-full-toggle').textContent = pState.fullMode ? 'Back to highlight' : `Hear full (${fullLabel})`;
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
    $('sheet-root').hidden = false;
    syncBodyModalLock();
  }

  function stopBreathPacer() {
    if (!breathState) return;
    clearInterval(breathState.timerId);
    breathState = null;
    releaseBreathWakeLock();
  }

  function closeSheet() {
    stopBreathPacer();
    $('sheet-root').hidden = true;
    $('sheet').innerHTML = '';
    syncBodyModalLock();
    renderActiveTab();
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
      <div style="display:flex;align-items:center;justify-content:space-between">
        <h2>Slow Down</h2>
        <button class="icon-btn" data-act="sheet-close" aria-label="Close">${ICONS.x}</button>
      </div>
      <div class="seg" style="width:100%;justify-content:space-between">
        ${Object.entries(BREATH_PATTERNS).map(([k, p]) => `
          <button style="flex:1" class="${k === patternKey ? 'active' : ''}" data-act="breath-pattern" data-val="${k}">
            ${k === 'sigh' ? 'Sigh' : k === 'box' ? 'Box 4-4' : '4-7-8'}
          </button>
        `).join('')}
      </div>
      <p style="font-size:13px;color:var(--muted)">${esc(pat.desc)}</p>
      <div class="breath-stage">
        <div class="breath-orb-box">
          <div class="breath-ring-outer"></div>
          <div class="breath-orb" id="breath-orb">
            <span id="breath-sec" class="num" style="font-size:15px;font-weight:650">${Store.fmtDur(breathState.totalSec)}</span>
          </div>
        </div>
        <div class="breath-cue" id="breath-cue">Ready when you are</div>
        <div class="breath-sub" id="breath-sub">${esc(pat.name)} · ${durationMin} min</div>
      </div>
      <div class="setting-row">
        <span class="setting-lbl">Length</span>
        <div class="seg">
          ${[1, 2, 3].map(m => `<button class="${m === durationMin ? 'active' : ''}" data-act="breath-min" data-val="${m}">${m} min</button>`).join('')}
        </div>
      </div>
      <button class="primary-btn" id="breath-go" data-act="breath-toggle">${ICONS.play}<span>Begin ${durationMin}-min breath</span></button>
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
          durationSec: Math.max(60, elapsed),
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
    acquireBreathWakeLock();
    Bell.strike('chime', 0.35);
    const pat = BREATH_PATTERNS[breathState.patternKey];
    const now = Date.now();
    breathState.running = true;
    breathState.endsAt = now + breathState.totalSec * 1000;
    breathState.phaseIdx = 0;
    breathState.phaseEndsAt = now + pat.phases[0].sec * 1000;

    // Disable pattern & length selectors while actively pacing
    document.querySelectorAll('#sheet [data-act="breath-pattern"], #sheet [data-act="breath-min"]').forEach(b => {
      b.disabled = true;
    });

    const goBtn = $('breath-go');
    if (goBtn) goBtn.innerHTML = '<span>Finish early</span>';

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
      <h2>Add your own clip</h2>
      <p style="font-size:13.5px;color:var(--muted)">Paste any YouTube link (even with a start &amp; end time to save just a 5-minute clip) or a direct HTTPS MP3/podcast URL.</p>
      <form id="add-clip-form" style="display:flex;flex-direction:column;gap:12px">
        <div class="field">
          <label for="ac-url">YouTube or HTTPS audio URL</label>
          <input id="ac-url" type="url" required placeholder="https://youtu.be/... or https://.../meditation.mp3">
        </div>
        <div class="field">
          <label for="ac-title">Title</label>
          <input id="ac-title" type="text" required placeholder="e.g. 5-Minute Breathing Reset">
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ac-speaker">Speaker</label>
            <input id="ac-speaker" type="text" required placeholder="e.g. Sam Harris">
          </div>
          <div class="field">
            <label for="ac-practice">Style</label>
            <select id="ac-practice">
              ${Store.PRACTICES.map(p => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ac-start">Start (optional, mm:ss)</label>
            <input id="ac-start" type="text" placeholder="0:00">
          </div>
          <div class="field">
            <label for="ac-end">End / Length (mm:ss)</label>
            <input id="ac-end" type="text" placeholder="5:00">
          </div>
        </div>
        <div class="field">
          <label for="ac-desc">Short note (optional)</label>
          <input id="ac-desc" type="text" placeholder="Why this clip hits">
        </div>
        <div id="ac-err" style="color:var(--danger);font-size:13px" hidden></div>
        <div style="display:flex;gap:8px;padding-top:4px">
          <button type="submit" class="primary-btn" style="flex:1">Save &amp; Play</button>
          <button type="button" class="secondary-btn" data-act="sheet-close">Cancel</button>
        </div>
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
      const dur = endSec != null ? (endSec - startSec) : 300;
      const speakerId = speaker.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
      const created = Store.addCustomClip({
        title,
        speaker,
        speakerId,
        tradition: 'Personal Library',
        practice: $('ac-practice').value,
        moods: ['presence'],
        sourceType: parsed.sourceType,
        sourceName: parsed.sourceType === 'youtube' ? 'YouTube · Custom' : 'Direct Audio · Custom',
        sourceUrl: parsed.sourceUrl,
        videoId: parsed.videoId,
        audioUrl: parsed.audioUrl || null,
        thumbnail: parsed.thumbnail,
        durationSec: dur,
        sourceDurationSec: endSec || null,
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
      <h2>Sit complete</h2>
      <p style="font-size:14px;color:var(--muted)">${esc(speaker)} · ${esc(title)} · ${Store.fmtMinLabel(durationSec)}</p>
      <div class="field">
        <label>How do you feel now? (optional)</label>
        <div class="feeling-row" id="done-feelings">
          ${Store.FEELINGS.map(f => `<button type="button" class="feeling-pill" data-feel="${f.id}">${esc(f.label)}</button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label for="done-note">One-line note (optional)</label>
        <input id="done-note" type="text" placeholder="How did the mind feel?">
      </div>
      <div style="display:flex;gap:8px;padding-top:4px">
        <button class="primary-btn" style="flex:1" id="done-save">Done</button>
      </div>
    `);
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
      renderActiveTab();
      toast('Logged to Practice');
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
        shuffleOffset = 0;
        renderSit();
        break;
      case 'sit-practice':
        ui.sitPractice = actEl.dataset.practice;
        shuffleOffset = 0;
        renderSit();
        break;
      case 'sit-lock-toggle':
        ui.sitLockOnly = !ui.sitLockOnly;
        shuffleOffset = 0;
        renderSit();
        break;
      case 'sit-reset-filters':
        ui.sitPractice = 'all';
        ui.sitLockOnly = false;
        shuffleOffset = 0;
        renderSit();
        break;
      case 'sit-shuffle': {
        const m = getSitMatches();
        if (m.length > 1) {
          shuffleOffset = (shuffleOffset + 1) % m.length;
          renderSit();
        }
        break;
      }
      case 'sit-play-pick': {
        const m = getSitMatches();
        const clip = m.length ? m[shuffleOffset % m.length] : null;
        if (clip) openAndPlayClip(clip);
        break;
      }
      case 'quick-silent':
        switchTab('timer');
        startSilentTimer(parseInt(actEl.dataset.min, 10));
        break;
      case 'jump-speaker':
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
        ui.libBucket = ui.sitBucket;
        ui.libPractice = ui.sitPractice;
        ui.libSource = ui.sitLockOnly ? 'audio' : 'all';
        ui.libSpeaker = 'all';
        ui.libCollection = 'all';
        ui.libQuery = '';
        switchTab('library');
        break;
      case 'goto-practice':
      case 'open-settings':
        switchTab('practice');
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
      case 'toggle-fav': {
        e.stopPropagation();
        const on = Store.toggleFavorite(actEl.dataset.id);
        toast(on ? 'Saved to Favorites' : 'Removed from Favorites');
        renderActiveTab();
        syncPlayerUI();
        break;
      }
      case 'lib-clear-q':
        ui.libQuery = '';
        renderLibrary();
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
        toast('Custom clip removed');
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
        if (Player.state.clip) {
          const on = Store.toggleFavorite(Player.state.clip.id);
          toast(on ? 'Saved to Favorites' : 'Removed from Favorites');
          syncPlayerUI();
          renderActiveTab();
        }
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
      case 'set-daily-goal':
        Store.updateSettings({ dailyGoalMin: parseInt(actEl.dataset.val, 10) });
        renderPractice();
        break;
      case 'set-theme':
        Store.updateSettings({ theme: actEl.dataset.val });
        applyTheme();
        renderPractice();
        break;
      case 'toggle-closing-bell':
        Store.updateSettings({ clipClosingBell: !Store.state.settings.clipClosingBell });
        renderPractice();
        break;
      case 'set-autodim':
        Store.updateSettings({ autoDimSec: parseInt(actEl.dataset.val, 10) });
        renderPractice();
        break;
      case 'toggle-prefer-audio':
        Store.updateSettings({ preferAudio: !Store.state.settings.preferAudio });
        renderPractice();
        break;
      case 'backup-export': {
        exportBackupFile();
        break;
      }
      case 'backup-import':
        $('restore-file').click();
        break;
      case 'check-update':
        checkForUpdates();
        break;
      case 'apply-update':
        if (swWaiting) swWaiting.postMessage({ type: 'SKIP_WAITING' });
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
      renderActiveTab();
      toast('Backup restored');
    } catch (err) {
      toast(err.message || 'Could not restore backup');
    }
  });

  // Player events
  Player.subscribe(pState => {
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
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    // Only reload on controllerchange when upgrading an already-controlled page (never on first install!)
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').then(reg => {
      swReg = reg;
      if (reg.waiting) {
        swWaiting = reg.waiting;
        if (ui.tab === 'sit' || ui.tab === 'practice') renderActiveTab();
      }
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            swWaiting = w;
            if (ui.tab === 'sit' || ui.tab === 'practice') renderActiveTab();
            toast('Update ready — tap Install');
          }
        });
      });
    }).catch(() => {});

    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
  }

  async function checkForUpdates() {
    if (!swReg) { toast(`Up to date (v${Store.VERSION})`); return; }
    try {
      await swReg.update();
      if (swReg.waiting) {
        swWaiting = swReg.waiting;
        swWaiting.postMessage({ type: 'SKIP_WAITING' });
        toast('Updating…');
      } else if (swReg.installing) {
        toast('Downloading update…');
      } else {
        toast(`Up to date (v${Store.VERSION})`);
      }
    } catch (_) {
      toast('Offline — cannot check updates');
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
