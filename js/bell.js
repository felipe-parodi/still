'use strict';
/* ============================================================
   Still — Web Audio Bell & Offline Ambient Synthesizer
   Physically-inspired Tibetan singing bowl, temple gong, crystal chime,
   plus offline soundscapes (soft rain, warm brown noise, harmonic drone).
   Handles iOS Safari 'interrupted' AudioContext state, iOS 17+ audioSession
   playback routing (plays even with hardware mute switch on), and caches
   synthesized noise buffers.
   ============================================================ */
window.StillBell = (() => {
  let ctx = null;
  let ambientNodes = null;
  let currentAmbient = 'none';
  let currentAmbientVol = 0.22;
  const noiseCache = new Map();

  function setPlaybackAudioSession() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {}
  }

  function ensureContext() {
    setPlaybackAudioSession();
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    // iOS Safari transitions AudioContext to 'suspended' OR 'interrupted' after lock/calls/Siri
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return;
    try {
      const buf = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    } catch (_) {}
  }

  /* Synthesize a resonant bronze singing bowl / temple bell / crystal chime. */
  function strike(tone = 'bowl', volume = 0.55, delaySec = 0) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + 0.02 + Math.max(0, delaySec);

    const presets = {
      bowl: {
        base: 220,
        dur: 6.5,
        filterStart: 2400,
        filterEnd: 520,
        partials: [
          { r: 1.0, detune: 0, gain: 0.42, decay: 6.4 },
          { r: 1.0, detune: 1.35, gain: 0.24, decay: 5.8 },
          { r: 2.756, detune: 0, gain: 0.20, decay: 4.1 },
          { r: 2.756, detune: 2.1, gain: 0.11, decay: 3.6 },
          { r: 5.404, detune: 0, gain: 0.055, decay: 2.1 },
        ],
      },
      gong: {
        base: 130.81,
        dur: 8.0,
        filterStart: 1400,
        filterEnd: 320,
        partials: [
          { r: 1.0, detune: 0, gain: 0.46, decay: 7.8 },
          { r: 1.0, detune: 0.85, gain: 0.26, decay: 7.2 },
          { r: 2.0, detune: 0, gain: 0.16, decay: 4.8 },
          { r: 2.98, detune: 1.6, gain: 0.11, decay: 3.5 },
          { r: 4.22, detune: 0, gain: 0.045, decay: 1.9 },
        ],
      },
      chime: {
        base: 528,
        dur: 4.8,
        filterStart: 4200,
        filterEnd: 1200,
        partials: [
          { r: 1.0, detune: 0, gain: 0.34, decay: 4.6 },
          { r: 1.0, detune: 1.8, gain: 0.18, decay: 4.2 },
          { r: 2.0, detune: 0, gain: 0.12, decay: 2.9 },
          { r: 3.01, detune: 0, gain: 0.04, decay: 1.6 },
        ],
      },
    };

    const p = presets[tone] || presets.bowl;
    const master = c.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(Math.max(0.05, Math.min(1, volume)), now + 0.022);
    master.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(p.filterStart, now);
    filter.frequency.exponentialRampToValueAtTime(p.filterEnd, now + p.dur * 0.85);
    filter.Q.value = 0.7;

    filter.connect(master);
    master.connect(c.destination);

    // Subtle soft felt mallet transient
    const clickBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.03), c.sampleRate);
    const clickData = clickBuf.getChannelData(0);
    for (let i = 0; i < clickData.length; i++) {
      clickData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.005));
    }
    const clickSrc = c.createBufferSource();
    clickSrc.buffer = clickBuf;
    const clickFilter = c.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.value = p.base * 2.2;
    clickFilter.Q.value = 1.5;
    const clickGain = c.createGain();
    clickGain.gain.value = 0.08 * volume;
    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(c.destination);
    clickSrc.start(now);

    for (const part of p.partials) {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.base * part.r + part.detune, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(part.gain, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, now + part.decay);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + part.decay + 0.08);
    }
  }

  /* Double soft strike scheduled on Web Audio hardware clock */
  function strikeEnd(tone = 'bowl', volume = 0.5) {
    strike(tone, volume, 0);
    strike(tone, volume * 0.65, 1.45);
  }

  /* Cached looping noise buffer (4 seconds, cross-faded seamlessly) */
  function makeNoiseBuffer(c, mode) {
    const key = `${c.sampleRate}:${mode}`;
    if (noiseCache.has(key)) return noiseCache.get(key);
    const len = c.sampleRate * 4;
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buf.getChannelData(ch);
      if (mode === 'brown') {
        let last = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.02 * white) / 1.02;
          out[i] = last * 3.1;
        }
      } else {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
          b6 = white * 0.115926;
        }
      }
      const fade = 2048;
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        out[i] = out[i] * t + out[len - fade + i] * (1 - t);
      }
    }
    noiseCache.set(key, buf);
    return buf;
  }

  function stopAmbient(fadeMs = 600) {
    currentAmbient = 'none';
    if (!ambientNodes || !ctx) {
      ambientNodes = null;
      return;
    }
    const { gain, stop } = ambientNodes;
    ambientNodes = null;
    const now = ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeMs / 1000);
      setTimeout(() => { try { stop(); } catch (_) {} }, fadeMs + 80);
    } catch (_) {
      try { stop(); } catch (__) {}
    }
  }

  function startAmbient(type, volume = currentAmbientVol) {
    currentAmbientVol = volume;
    if (!type || type === 'none') {
      stopAmbient(500);
      return;
    }
    if (currentAmbient === type && ambientNodes) {
      setAmbientVolume(volume);
      return;
    }
    stopAmbient(350);
    const c = ensureContext();
    if (!c) return;
    currentAmbient = type;

    const master = c.createGain();
    const now = c.currentTime;
    const target = Math.max(0.01, Math.min(0.6, volume));
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(target, now + 1.1);
    master.connect(c.destination);

    const disposers = [];

    if (type === 'rain' || type === 'brown') {
      const src = c.createBufferSource();
      src.buffer = makeNoiseBuffer(c, type === 'brown' ? 'brown' : 'pink');
      src.loop = true;

      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = type === 'brown' ? 280 : 1450;

      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = type === 'brown' ? 35 : 180;

      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      lfo.frequency.value = type === 'rain' ? 0.09 : 0.05;
      lfoGain.gain.value = type === 'rain' ? 260 : 45;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(master);
      src.start(now);
      lfo.start(now);
      disposers.push(() => { src.stop(); lfo.stop(); master.disconnect(); });
    } else if (type === 'drone') {
      const freqs = [136.1, 204.15, 272.2, 136.6];
      const gains = [0.28, 0.14, 0.08, 0.18];
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 460;
      lp.connect(master);
      const oscs = freqs.map((f, i) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.value = gains[i];
        osc.connect(g);
        g.connect(lp);
        osc.start(now);
        return osc;
      });
      disposers.push(() => { oscs.forEach(o => o.stop()); master.disconnect(); });
    }

    ambientNodes = {
      type,
      gain: master,
      stop: () => disposers.forEach(fn => fn()),
    };
  }

  function setAmbientVolume(volume) {
    currentAmbientVol = volume;
    if (!ambientNodes || !ctx) return;
    const now = ctx.currentTime;
    ambientNodes.gain.gain.setTargetAtTime(Math.max(0.0001, Math.min(0.6, volume)), now, 0.12);
  }

  function getAmbient() {
    return currentAmbient;
  }

  return {
    unlock,
    strike,
    strikeEnd,
    startAmbient,
    stopAmbient,
    setAmbientVolume,
    getAmbient,
  };
})();
