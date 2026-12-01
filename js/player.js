'use strict';
/* ============================================================
   Still — Unified Dual-Engine Media Player
   - Engine A: Direct HTML5 <audio> (iOS Lock-Screen + AirPods MediaSession)
   - Engine B: YouTube IFrame Player API (youtube-nocookie, playsinline,
     Wake Lock + Eyes-Closed OLED Dim Mode)
   - Monotonic loadSeq guards against async rapid-switch race conditions;
     supports clipped segments [startSec..endSec] with "Hear full talk",
     sleep timer with volume/bell handling, closing singing bowl, and ambient layer.
   ============================================================ */
window.StillPlayer = (() => {
  const listeners = new Set();
  let audioEl = null;
  let audioLoadSeq = 0;
  let audioInitialSeekDone = false;
  let ytPlayer = null;
  let ytReadyPromise = null;
  let ytPollTimer = null;
  let wakeLock = null;
  let sleepTimerId = null;
  let sleepEndsAt = 0;
  let sleepMode = 'off'; // 'off' | 'end' | number (minutes)
  let autoDimTimer = null;
  let isExpanded = false;
  let autoStartWanted = false;
  let loadSeq = 0;
  let listenedSec = 0;
  let lastTickMs = 0;
  let loggedThisClip = false;

  const st = {
    clip: null,
    status: 'idle',      // idle | loading | playing | paused | ended | error
    currentSec: 0,       // relative to active window [0 .. durationSec]
    durationSec: 0,      // effective window duration
    fullMode: false,     // if clip is an excerpt, user can toggle full source talk
    playbackRate: 1,
    ambient: 'none',
    ambientVol: 0.16,
    dimmed: false,
    errorMsg: '',
    sleepMode: 'off',
    sleepRemainingSec: 0,
  };

  function emit() {
    const snap = { ...st };
    for (const fn of listeners) {
      try { fn(snap); } catch (_) {}
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ---------------- Wake Lock ---------------- */
  async function acquireWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      if (wakeLock) return;
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (_) { /* unsupported or low battery */ }
  }

  function releaseWakeLock() {
    if (!wakeLock) return;
    try { wakeLock.release(); } catch (_) {}
    wakeLock = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && st.status === 'playing' && st.clip && st.clip.sourceType === 'youtube') {
      acquireWakeLock();
    }
  });

  /* ---------------- Window math ---------------- */
  function windowBounds(clip = st.clip, fullMode = st.fullMode) {
    if (!clip) return { start: 0, end: 0, dur: 0, isExcerpt: false };
    const clipStart = Math.max(0, clip.startSec || 0);
    const srcDur = clip.sourceDurationSec || 0;
    const explicitEnd = clip.endSec != null && clip.endSec > clipStart ? clip.endSec : null;
    const clipEnd = explicitEnd != null ? explicitEnd : srcDur;
    const isExcerpt = clipStart > 0 || (explicitEnd != null && srcDur > 0 && explicitEnd < srcDur - 15);
    if (fullMode || !isExcerpt) {
      const fullDur = srcDur || (clipEnd || clip.durationSec || 0);
      return { start: 0, end: fullDur, dur: fullDur, isExcerpt };
    }
    const dur = clipEnd > clipStart ? (clipEnd - clipStart) : (clip.durationSec || 0);
    return { start: clipStart, end: clipEnd, dur: Math.max(1, dur), isExcerpt };
  }

  /* ---------------- Auto-dim for YouTube / Eyes-Closed ---------------- */
  function clearAutoDim() {
    clearTimeout(autoDimTimer);
    autoDimTimer = null;
  }

  function scheduleAutoDim() {
    clearAutoDim();
    const sec = window.StillStore ? window.StillStore.state.settings.autoDimSec : 0;
    if (!sec || !isExpanded || !st.clip || st.clip.sourceType !== 'youtube' || st.status !== 'playing' || st.dimmed) return;
    autoDimTimer = setTimeout(() => {
      if (isExpanded && st.status === 'playing' && st.clip && st.clip.sourceType === 'youtube') {
        st.dimmed = true;
        emit();
      }
    }, sec * 1000);
  }

  function setExpanded(flag) {
    isExpanded = !!flag;
    if (!isExpanded) {
      clearAutoDim();
      if (st.dimmed) { st.dimmed = false; emit(); }
    } else {
      scheduleAutoDim();
    }
  }

  function setDimmed(flag) {
    st.dimmed = !!flag;
    if (!st.dimmed) scheduleAutoDim();
    else clearAutoDim();
    emit();
  }

  /* ---------------- Sleep timer ---------------- */
  function restoreAudioLevels() {
    if (audioEl) audioEl.volume = 1;
    if (ytPlayer && ytPlayer.setVolume) {
      try { ytPlayer.setVolume(100); } catch (_) {}
    }
    if (window.StillBell && st.ambient && st.ambient !== 'none') {
      window.StillBell.setAmbientVolume(st.ambientVol);
    }
  }

  function clearSleepTimer() {
    clearInterval(sleepTimerId);
    sleepTimerId = null;
    sleepEndsAt = 0;
    sleepMode = 'off';
    st.sleepMode = 'off';
    st.sleepRemainingSec = 0;
    restoreAudioLevels();
  }

  function setSleepTimer(mode) {
    clearSleepTimer();
    sleepMode = mode;
    st.sleepMode = mode;
    if (mode === 'off' || mode === 'end') {
      emit();
      return;
    }
    const mins = Number(mode);
    if (!mins || mins <= 0) {
      st.sleepMode = 'off';
      emit();
      return;
    }
    sleepEndsAt = Date.now() + mins * 60 * 1000;
    st.sleepRemainingSec = mins * 60;
    sleepTimerId = setInterval(() => {
      const rem = Math.max(0, Math.ceil((sleepEndsAt - Date.now()) / 1000));
      st.sleepRemainingSec = rem;
      if (rem <= 4 && rem > 0) {
        const frac = rem / 4;
        if (audioEl && st.clip && st.clip.sourceType === 'audio') audioEl.volume = frac;
        if (ytPlayer && ytPlayer.setVolume && st.clip && st.clip.sourceType === 'youtube') {
          try { ytPlayer.setVolume(Math.round(frac * 100)); } catch (_) {}
        }
        if (window.StillBell && st.ambient && st.ambient !== 'none') {
          window.StillBell.setAmbientVolume(Math.max(0.005, st.ambientVol * frac));
        }
      }
      if (rem <= 0) {
        clearSleepTimer();
        pause();
      }
      emit();
    }, 500);
    emit();
  }

  /* ---------------- MediaSession (iOS Lock Screen & AirPods) ---------------- */
  function makeArtworkUrl(clip) {
    if (clip.thumbnail) return clip.thumbnail;
    return new URL('icons/icon-512.png', location.href).href;
  }

  function clearMediaSession() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
    } catch (_) {}
  }

  function updateMediaSession(clip) {
    if (!('mediaSession' in navigator) || !clip) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: clip.title,
        artist: clip.speaker,
        album: 'Still — Meditation',
        artwork: [
          { src: makeArtworkUrl(clip), sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => play());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-15));
      navigator.mediaSession.setActionHandler('seekforward', () => seekBy(15));
      navigator.mediaSession.setActionHandler('seekto', details => {
        if (details && typeof details.seekTime === 'number') {
          const b = windowBounds();
          seekTo(Math.max(0, details.seekTime - b.start));
        }
      });
    } catch (_) {}
  }

  function syncMediaPosition() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!st.clip || st.clip.sourceType !== 'audio' || !audioEl) return;
    const dur = audioEl.duration;
    if (!dur || !isFinite(dur) || dur <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: audioEl.playbackRate || 1,
        position: Math.min(dur, Math.max(0, audioEl.currentTime || 0)),
      });
    } catch (_) {}
  }

  /* ---------------- Direct HTML5 Audio Engine ---------------- */
  function applyInitialAudioSeek() {
    if (!audioEl || !st.clip || st.clip.sourceType !== 'audio' || audioInitialSeekDone) return;
    const b = windowBounds();
    if (b.start > 0 && audioEl.currentTime < b.start - 0.5) {
      try {
        audioEl.currentTime = b.start;
        audioInitialSeekDone = true;
      } catch (_) { /* retry on canplay */ }
    } else {
      audioInitialSeekDone = true;
    }
  }

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    audioEl = document.createElement('audio');
    audioEl.preload = 'metadata';
    audioEl.setAttribute('playsinline', '');
    audioEl.setAttribute('webkit-playsinline', '');
    audioEl.style.display = 'none';
    document.body.appendChild(audioEl);

    const isStale = () => audioLoadSeq !== loadSeq || !st.clip || st.clip.sourceType !== 'audio';

    audioEl.addEventListener('loadedmetadata', () => {
      if (isStale()) return;
      if (isFinite(audioEl.duration) && audioEl.duration > 0) {
        if (!st.clip.sourceDurationSec) st.clip.sourceDurationSec = Math.round(audioEl.duration);
        if (!st.clip.durationSec) st.clip.durationSec = Math.round(audioEl.duration);
      }
      const b = windowBounds();
      st.durationSec = b.dur || Math.round(audioEl.duration || 0);
      applyInitialAudioSeek();
      audioEl.playbackRate = st.playbackRate;
      syncMediaPosition();
      emit();
    });

    audioEl.addEventListener('canplay', () => {
      if (isStale()) return;
      applyInitialAudioSeek();
    });

    audioEl.addEventListener('durationchange', () => {
      if (isStale()) return;
      if (isFinite(audioEl.duration) && audioEl.duration > 0) {
        if (!st.clip.sourceDurationSec) st.clip.sourceDurationSec = Math.round(audioEl.duration);
        const b = windowBounds();
        if (b.dur > 0) st.durationSec = b.dur;
        syncMediaPosition();
        emit();
      }
    });

    audioEl.addEventListener('playing', () => {
      if (isStale()) return;
      st.status = 'playing';
      st.errorMsg = '';
      lastTickMs = performance.now();
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      if (st.ambient && st.ambient !== 'none' && window.StillBell) {
        window.StillBell.startAmbient(st.ambient, st.ambientVol);
      }
      syncMediaPosition();
      emit();
    });

    audioEl.addEventListener('pause', () => {
      if (isStale()) return;
      if (st.status !== 'ended' && st.status !== 'error') st.status = 'paused';
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      if (window.StillBell) window.StillBell.stopAmbient(450);
      if (window.StillStore && st.clip) {
        window.StillStore.markRecent(st.clip.id, st.currentSec);
      }
      emit();
    });

    audioEl.addEventListener('waiting', () => {
      if (isStale()) return;
      if (st.status === 'playing') {
        st.status = 'loading';
        emit();
      }
    });

    audioEl.addEventListener('timeupdate', () => {
      if (isStale()) return;
      const nowMs = performance.now();
      if (st.status === 'playing' && lastTickMs > 0) {
        listenedSec += Math.min(2, Math.max(0, (nowMs - lastTickMs) / 1000));
      }
      lastTickMs = nowMs;

      const b = windowBounds();
      const rawT = audioEl.currentTime || 0;
      st.currentSec = Math.max(0, Math.min(b.dur || rawT, rawT - b.start));
      if (!st.durationSec && isFinite(audioEl.duration)) st.durationSec = Math.round(audioEl.duration);

      // Stop cleanly at end of curated excerpt ONLY while actively playing (never during paused scrub)
      if (st.status === 'playing' && b.isExcerpt && !st.fullMode && b.end > b.start && rawT >= b.end - 0.15) {
        audioEl.pause();
        handleClipEnded();
        return;
      }
      emit();
    });

    audioEl.addEventListener('ended', () => {
      if (isStale()) return;
      handleClipEnded();
    });

    audioEl.addEventListener('error', () => {
      if (isStale()) return;
      st.status = 'error';
      st.errorMsg = 'Could not stream this audio right now. Check connection or open the source link.';
      if (window.StillBell) window.StillBell.stopAmbient(300);
      emit();
    });

    return audioEl;
  }

  /* ---------------- YouTube IFrame API Engine ---------------- */
  function loadYouTubeAPI() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytReadyPromise) return ytReadyPromise;
    ytReadyPromise = new Promise((resolve, reject) => {
      let settled = false;
      let to = null;
      const finish = (ok, val) => {
        if (settled) return;
        settled = true;
        clearTimeout(to);
        if (ok) resolve(val);
        else { ytReadyPromise = null; reject(val); }
      };
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        finish(true, window.YT);
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => finish(false, new Error('YouTube could not be loaded (offline or blocked).'));
      document.head.appendChild(tag);
      to = setTimeout(() => {
        if (!(window.YT && window.YT.Player)) {
          finish(false, new Error('YouTube player timed out. Check your internet connection.'));
        }
      }, 12000);
    });
    return ytReadyPromise;
  }

  function stopYtPoll() {
    clearInterval(ytPollTimer);
    ytPollTimer = null;
  }

  function destroyYtPlayer() {
    stopYtPoll();
    if (ytPlayer) {
      try { ytPlayer.destroy(); } catch (_) {}
      ytPlayer = null;
    }
    const host = document.getElementById('yt-mount');
    if (host) host.innerHTML = '';
  }

  function startYtPoll(seq) {
    stopYtPoll();
    ytPollTimer = setInterval(() => {
      if (seq !== loadSeq || !ytPlayer || !st.clip || st.clip.sourceType !== 'youtube' || st.status !== 'playing') {
        if (st.status !== 'playing') stopYtPoll();
        return;
      }
      try {
        const rawT = ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : 0;
        const b = windowBounds();
        const nowMs = performance.now();
        if (lastTickMs > 0) {
          listenedSec += Math.min(2, Math.max(0, (nowMs - lastTickMs) / 1000));
        }
        lastTickMs = nowMs;

        st.currentSec = Math.max(0, Math.min(b.dur || rawT, rawT - b.start));
        if (b.isExcerpt && !st.fullMode && b.end > b.start && rawT >= b.end - 0.35) {
          stopYtPoll();
          try { ytPlayer.pauseVideo(); } catch (_) {}
          handleClipEnded();
          return;
        }
        emit();
      } catch (_) {}
    }, 350);
  }

  async function mountYouTube(clip, autoStart, seq) {
    const host = document.getElementById('yt-mount');
    if (!host) return;
    destroyYtPlayer();
    const mountDiv = document.createElement('div');
    mountDiv.id = 'yt-iframe-target';
    host.appendChild(mountDiv);

    st.status = 'loading';
    autoStartWanted = !!autoStart;
    emit();

    let YT;
    try {
      YT = await loadYouTubeAPI();
    } catch (err) {
      if (seq !== loadSeq) return;
      st.status = 'error';
      st.errorMsg = err.message || 'YouTube is unavailable offline.';
      emit();
      return;
    }

    if (seq !== loadSeq) return;
    const b = windowBounds(clip, st.fullMode);

    const playerVars = {
      enablejsapi: 1,
      origin: location.origin,
      playsinline: 1,
      rel: 0,
      modestbranding: 1,
      iv_load_policy: 3,
      fs: 0,
      controls: 1,
      start: Math.floor(b.start),
    };
    if (b.isExcerpt && !st.fullMode && b.end > b.start) {
      playerVars.end = Math.ceil(b.end);
    }

    ytPlayer = new YT.Player('yt-iframe-target', {
      host: 'https://www.youtube-nocookie.com',
      videoId: clip.videoId,
      width: '100%',
      height: '100%',
      playerVars,
      events: {
        onReady: e => {
          if (seq !== loadSeq) return;
          try {
            const d = e.target.getDuration();
            if (d && d > 0 && !clip.sourceDurationSec) {
              clip.sourceDurationSec = Math.round(d);
              st.durationSec = windowBounds(clip, st.fullMode).dur;
            }
            if (st.playbackRate !== 1 && e.target.setPlaybackRate) {
              e.target.setPlaybackRate(st.playbackRate);
            }
          } catch (_) {}
          st.status = 'paused';
          if (autoStartWanted) {
            try { e.target.playVideo(); } catch (_) {}
          }
          emit();
        },
        onStateChange: e => {
          if (seq !== loadSeq) return;
          const S = YT.PlayerState;
          if (e.data === S.PLAYING) {
            st.status = 'playing';
            st.errorMsg = '';
            lastTickMs = performance.now();
            acquireWakeLock();
            scheduleAutoDim();
            startYtPoll(seq);
            if (st.ambient && st.ambient !== 'none' && window.StillBell) {
              window.StillBell.startAmbient(st.ambient, st.ambientVol);
            }
            emit();
          } else if (e.data === S.PAUSED) {
            stopYtPoll();
            if (st.status !== 'ended') st.status = 'paused';
            clearAutoDim();
            releaseWakeLock();
            if (window.StillBell) window.StillBell.stopAmbient(450);
            if (window.StillStore && st.clip) {
              window.StillStore.markRecent(st.clip.id, st.currentSec);
            }
            emit();
          } else if (e.data === S.BUFFERING) {
            st.status = 'loading';
            emit();
          } else if (e.data === S.ENDED) {
            stopYtPoll();
            handleClipEnded();
          }
        },
        onError: e => {
          if (seq !== loadSeq) return;
          stopYtPoll();
          const code = e && e.data;
          st.status = 'error';
          clearAutoDim();
          releaseWakeLock();
          if (code === 101 || code === 150) {
            st.errorMsg = 'This video disabled embedded playback. Tap "Open source" below.';
          } else if (code === 100) {
            st.errorMsg = 'This video is no longer available on YouTube.';
          } else {
            st.errorMsg = 'YouTube playback failed. Check your connection or open in YouTube.';
          }
          emit();
        },
      },
    });
  }

  /* ---------------- Completion & Logging ---------------- */
  let onCompleteCallback = null;
  function onComplete(fn) { onCompleteCallback = fn; }

  function handleClipEnded() {
    if (st.status === 'ended' || !st.clip) return;
    const silentSleepEnd = sleepMode === 'end';
    clearAutoDim();
    clearSleepTimer();
    stopYtPoll();
    releaseWakeLock();
    st.dimmed = false;
    st.status = 'ended';
    st.currentSec = st.durationSec;
    if (window.StillBell) {
      window.StillBell.stopAmbient(800);
      const settings = window.StillStore && window.StillStore.state.settings;
      if (!silentSleepEnd && (!settings || settings.clipClosingBell)) {
        window.StillBell.strikeEnd(settings ? settings.bellTone : 'bowl', 0.48);
      }
    }
    let logged = null;
    if (!loggedThisClip && st.clip && window.StillStore) {
      loggedThisClip = true;
      const minsSec = Math.max(60, Math.round(Math.max(listenedSec, st.durationSec * 0.85)));
      logged = window.StillStore.logSession({
        clipId: st.clip.id,
        title: st.clip.title,
        speaker: st.clip.speaker,
        speakerId: st.clip.speakerId,
        durationSec: minsSec,
        mode: 'clip',
      });
    }
    emit();
    if (typeof onCompleteCallback === 'function' && st.clip && logged) {
      onCompleteCallback({ clip: st.clip, session: logged });
    }
  }

  /* ---------------- Public Controls ---------------- */
  function load(clip, opts = {}) {
    const { autoPlay = true } = opts;
    if (!clip) return;
    if (window.StillBell) window.StillBell.unlock();

    // Advance load generation BEFORE pausing previous engines so async events from old clip are ignored
    loadSeq++;
    const seq = loadSeq;
    audioInitialSeekDone = false;

    clearAutoDim();
    clearSleepTimer();
    releaseWakeLock();
    if (audioEl) {
      audioEl.pause();
      audioEl.volume = 1;
    }
    destroyYtPlayer();
    if (window.StillBell) window.StillBell.stopAmbient(250);

    st.clip = clip;
    st.fullMode = false;
    st.dimmed = false;
    st.errorMsg = '';
    st.currentSec = 0;
    st.playbackRate = window.StillStore ? (window.StillStore.state.settings.playbackRate || 1) : 1;
    const b = windowBounds(clip, false);
    st.durationSec = b.dur;
    st.status = 'loading';
    autoStartWanted = !!autoPlay;
    listenedSec = 0;
    lastTickMs = 0;
    loggedThisClip = false;

    if (window.StillStore) window.StillStore.markRecent(clip.id, 0);
    emit();

    if (clip.sourceType === 'audio') {
      const el = ensureAudioEl();
      audioLoadSeq = seq;
      el.src = clip.audioUrl;
      el.load();
      updateMediaSession(clip);
      if (autoPlay) {
        const p = el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (seq === loadSeq && st.status === 'loading') {
              st.status = 'paused';
              emit();
            }
          });
        }
      } else {
        st.status = 'paused';
        emit();
      }
    } else if (clip.sourceType === 'youtube') {
      clearMediaSession();
      mountYouTube(clip, autoPlay, seq);
    }
  }

  function play() {
    if (!st.clip) return;
    if (window.StillBell) window.StillBell.unlock();
    autoStartWanted = true;
    if (st.status === 'ended') {
      seekTo(0);
      loggedThisClip = false;
    }
    if (st.clip.sourceType === 'audio' && audioEl) {
      const b = windowBounds();
      try {
        if (audioEl.readyState >= 1) {
          if (audioEl.currentTime < b.start || (b.isExcerpt && !st.fullMode && b.end > b.start && audioEl.currentTime >= b.end - 0.3)) {
            audioEl.currentTime = b.start;
          }
        }
      } catch (_) {}
      st.status = 'loading';
      emit();
      const seq = loadSeq;
      const p = audioEl.play();
      if (p && p.catch) {
        p.catch(() => {
          if (seq === loadSeq) {
            st.status = 'paused';
            emit();
          }
        });
      }
    } else if (st.clip.sourceType === 'youtube') {
      if (ytPlayer && ytPlayer.playVideo) {
        try { ytPlayer.playVideo(); } catch (_) {}
      } else {
        mountYouTube(st.clip, true, loadSeq);
      }
    }
  }

  function pause() {
    if (!st.clip) return;
    autoStartWanted = false;
    clearAutoDim();
    stopYtPoll();
    releaseWakeLock();
    if (st.clip.sourceType === 'audio' && audioEl) {
      audioEl.pause();
    } else if (st.clip.sourceType === 'youtube' && ytPlayer && ytPlayer.pauseVideo) {
      try { ytPlayer.pauseVideo(); } catch (_) {}
    }
    if (window.StillBell) window.StillBell.stopAmbient(400);
    if (st.status !== 'ended' && st.status !== 'error') st.status = 'paused';
    emit();
  }

  function togglePlay() {
    if (st.status === 'playing' || st.status === 'loading') pause();
    else play();
  }

  function seekTo(relativeSec) {
    if (!st.clip) return;
    const b = windowBounds();
    const clamped = Math.max(0, Math.min(b.dur || 0, relativeSec));
    const absSec = b.start + clamped;
    st.currentSec = clamped;
    if (st.clip.sourceType === 'audio' && audioEl) {
      try { audioEl.currentTime = absSec; } catch (_) {}
      syncMediaPosition();
    } else if (st.clip.sourceType === 'youtube' && ytPlayer && ytPlayer.seekTo) {
      try { ytPlayer.seekTo(absSec, true); } catch (_) {}
    }
    emit();
  }

  function seekBy(deltaSec) {
    seekTo(st.currentSec + deltaSec);
  }

  function setRate(rate) {
    st.playbackRate = rate;
    if (window.StillStore) window.StillStore.updateSettings({ playbackRate: rate });
    if (audioEl && st.clip && st.clip.sourceType === 'audio') {
      audioEl.playbackRate = rate;
      syncMediaPosition();
    }
    if (ytPlayer && ytPlayer.setPlaybackRate && st.clip && st.clip.sourceType === 'youtube') {
      try { ytPlayer.setPlaybackRate(rate); } catch (_) {}
    }
    emit();
  }

  function toggleFullMode() {
    if (!st.clip) return;
    const prevBounds = windowBounds(st.clip, st.fullMode);
    const absPos = prevBounds.start + st.currentSec;
    st.fullMode = !st.fullMode;
    const nextBounds = windowBounds(st.clip, st.fullMode);
    st.durationSec = nextBounds.dur;

    // Clamp absolute position inside the new window so returning to highlight never jumps past end
    const maxAbs = nextBounds.end > nextBounds.start ? Math.max(nextBounds.start, nextBounds.end - 1) : absPos;
    const targetAbs = Math.max(nextBounds.start, Math.min(maxAbs, absPos));
    st.currentSec = Math.max(0, targetAbs - nextBounds.start);

    if (st.clip.sourceType === 'audio' && audioEl) {
      if (Math.abs((audioEl.currentTime || 0) - targetAbs) > 0.5) {
        try { audioEl.currentTime = targetAbs; } catch (_) {}
      }
      syncMediaPosition();
    } else if (st.clip.sourceType === 'youtube' && ytPlayer) {
      const wasPlaying = st.status === 'playing';
      const payload = {
        videoId: st.clip.videoId,
        startSeconds: Math.floor(targetAbs),
        ...(st.fullMode ? {} : (nextBounds.end > nextBounds.start ? { endSeconds: Math.ceil(nextBounds.end) } : {})),
      };
      try {
        if (wasPlaying && ytPlayer.loadVideoById) ytPlayer.loadVideoById(payload);
        else if (ytPlayer.cueVideoById) ytPlayer.cueVideoById(payload);
      } catch (_) {}
    }
    emit();
  }

  function setAmbient(type, vol = st.ambientVol) {
    st.ambient = type;
    st.ambientVol = vol;
    if (st.status === 'playing' && window.StillBell) {
      if (type === 'none') window.StillBell.stopAmbient(400);
      else window.StillBell.startAmbient(type, vol);
    }
    emit();
  }

  function markDoneNow() {
    if (!st.clip) return null;
    pause();
    if (loggedThisClip) return { alreadyLogged: true };
    if (window.StillStore) {
      loggedThisClip = true;
      // Credit actual listened/scrubbed time (min 60s), never blindly full 45 min if ended at 1 min
      const rawSec = Math.max(listenedSec, st.currentSec);
      const sec = Math.max(60, Math.round(rawSec > 10 ? rawSec : Math.min(st.durationSec || 60, 300)));
      return window.StillStore.logSession({
        clipId: st.clip.id,
        title: st.clip.title,
        speaker: st.clip.speaker,
        speakerId: st.clip.speakerId,
        durationSec: sec,
        mode: 'clip',
      });
    }
    return null;
  }

  function close() {
    loadSeq++;
    autoStartWanted = false;
    isExpanded = false;
    clearAutoDim();
    clearSleepTimer();
    stopYtPoll();
    releaseWakeLock();
    clearMediaSession();
    destroyYtPlayer();
    if (audioEl) {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audioEl.load();
    }
    if (window.StillBell) window.StillBell.stopAmbient(250);
    st.clip = null;
    st.status = 'idle';
    st.dimmed = false;
    st.errorMsg = '';
    emit();
  }

  return {
    get state() { return { ...st }; },
    windowBounds,
    subscribe,
    onComplete,
    load,
    play,
    pause,
    togglePlay,
    seekTo,
    seekBy,
    setRate,
    toggleFullMode,
    setAmbient,
    setExpanded,
    setDimmed,
    setSleepTimer,
    markDoneNow,
    close,
  };
})();
