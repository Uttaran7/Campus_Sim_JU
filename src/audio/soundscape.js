const MUTE_KEY = 'ju_audio_muted';

/**
 * Zero-download procedural Web Audio campus soundscape:
 * breeze/birds, Indian brass bicycle bell (tring-tring), soft footsteps, and lighter click.
 */
export function createSoundscape() {
  let ctx = null;
  let master = null;
  let ambientGain = null;
  let rainGain = null;
  let chatterGain = null;
  let chatterLoading = false;
  let noiseBuffer = null;
  let muted = false;
  let started = false;
  let birdTimer = 0;
  let rainLevel = 0;
  let crowdLevel = 0;
  let oatJamActive = false;
  let oatJamGainScale = 0;
  let oatJamTimer = 0;
  let oatChordIdx = 0;

  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  const audioBtn = document.getElementById('audio-btn');
  function syncButton() {
    if (!audioBtn) return;
    audioBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
    audioBtn.classList.toggle('muted', muted);
  }
  syncButton();

  function ensureStarted() {
    if (started && ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.42;
      master.connect(ctx.destination);

      // Soft warm pink-ish breeze buffer (2 seconds looped)
      const sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, sr * 2, sr);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2) * 0.14;
      }

      const wind = ctx.createBufferSource();
      wind.buffer = noiseBuffer;
      wind.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.09;

      wind.connect(filter);
      filter.connect(ambientGain);
      ambientGain.connect(master);
      wind.start();

      // Monsoon rain hiss channel (silent until rainLevel > 0)
      const rainNoise = ctx.createBufferSource();
      rainNoise.buffer = noiseBuffer;
      rainNoise.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1200;
      rainFilter.Q.value = 0.7;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainNoise.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainNoise.start();

      // Real multi-voice human crowd chatter loop decoded from local M4A asset
      chatterGain = ctx.createGain();
      chatterGain.gain.value = 0;
      chatterGain.connect(master);
      if (!chatterLoading) {
        chatterLoading = true;
        fetch('/assets/audio/campus-chatter.m4a')
          .then((res) => (res.ok ? res.arrayBuffer() : null))
          .then((buf) => (buf && ctx ? ctx.decodeAudioData(buf) : null))
          .then((decoded) => {
            if (!decoded || !ctx || !chatterGain) return;
            const srcA = ctx.createBufferSource();
            srcA.buffer = decoded;
            srcA.loop = true;
            srcA.playbackRate.value = 1.0;
            srcA.connect(chatterGain);
            srcA.start(0, 0);

            const layerBGain = ctx.createGain();
            layerBGain.gain.value = 0.55;
            const srcB = ctx.createBufferSource();
            srcB.buffer = decoded;
            srcB.loop = true;
            srcB.playbackRate.value = 0.96;
            srcB.connect(layerBGain);
            layerBGain.connect(chatterGain);
            srcB.start(0, decoded.duration * 0.43);
          })
          .catch(() => {
            chatterLoading = false;
          });
      }

      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    ensureStarted();
  }

  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true, passive: true });

  function toggleMute() {
    ensureStarted();
    muted = !muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.42, ctx.currentTime, 0.04);
    }
    syncButton();
    return muted;
  }

  audioBtn?.addEventListener('click', () => toggleMute());

  function chirpBird(now) {
    if (!ctx || !master || muted) return;
    const base = 1850 + Math.random() * 900;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.035, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function ringBell() {
    if (!ensureStarted() || !ctx || !master || muted) return;
    const t0 = ctx.currentTime;
    for (let strike = 0; strike < 2; strike++) {
      const ts = t0 + strike * 0.11;
      for (const freq of [2180, 4340]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ts);
        g.gain.setValueAtTime(0.0001, ts);
        g.gain.linearRampToValueAtTime(freq < 3000 ? 0.16 : 0.08, ts + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.24);
        osc.connect(g);
        g.connect(master);
        osc.start(ts);
        osc.stop(ts + 0.26);
      }
    }
  }

  function playStep(sprint = false) {
    if (!started || !ctx || !master || !noiseBuffer || muted) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = sprint ? 260 : 190;
    const g = ctx.createGain();
    g.gain.setValueAtTime(sprint ? 0.065 : 0.04, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start(now, Math.random() * 1.2, 0.08);
  }

  function playLighter() {
    if (!ensureStarted() || !ctx || !master || !noiseBuffer || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(3400, now);
    osc.frequency.exponentialRampToValueAtTime(900, now + 0.03);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.04);

    // Subtle puff whoosh
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 850;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now + 0.04);
    ng.gain.linearRampToValueAtTime(0.055, now + 0.09);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(master);
    src.start(now + 0.04, 0.2, 0.36);
  }

  function playDogBark(excited = false) {
    if (!ensureStarted() || !ctx || !master || muted) return;
    const now = ctx.currentTime;
    const count = excited ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const ts = now + k * 0.16;
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const baseF = excited ? 340 : 280;
      osc.frequency.setValueAtTime(baseF, ts);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.45, ts + 0.03);
      osc.frequency.exponentialRampToValueAtTime(160, ts + 0.11);
      filt.type = 'bandpass';
      filt.frequency.value = 620;
      g.gain.setValueAtTime(0.001, ts);
      g.gain.linearRampToValueAtTime(0.11, ts + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.12);
      osc.connect(filt);
      filt.connect(g);
      g.connect(master);
      osc.start(ts);
      osc.stop(ts + 0.13);
    }
  }

  function playCatMeow(excited = false) {
    if (!ensureStarted() || !ctx || !master || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const f0 = excited ? 620 : 540;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.85, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  function setRainLevel(level) {
    rainLevel = Math.max(0, Math.min(1, level || 0));
    if (rainGain && ctx && started) {
      rainGain.gain.setTargetAtTime(rainLevel * 0.24, ctx.currentTime, 0.25);
    }
  }

  function playThunder() {
    if (!ensureStarted() || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    const rumble = ctx.createBufferSource();
    rumble.buffer = noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, t);
    lp.frequency.exponentialRampToValueAtTime(48, t + 2.2);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, t);
    rg.gain.linearRampToValueAtTime(0.32, t + 0.16);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(master);
    rumble.start(t);
    rumble.stop(t + 2.45);

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 1.4);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(0.18, t + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    sub.connect(sg);
    sg.connect(master);
    sub.start(t);
    sub.stop(t + 1.65);
  }

  function playTeaPour() {
    if (!ensureStarted() || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(1650, t + 0.42);
    bp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.48);
  }

  function playSnackCrunch() {
    if (!ensureStarted() || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const start = t + i * 0.11;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1850 + i * 420;
      hp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
      src.connect(hp);
      hp.connect(g);
      g.connect(master);
      src.start(start);
      src.stop(start + 0.09);
    }
  }

  function playGuitarChord(chordNotes, gainScale) {
    if (!ctx || !master || gainScale <= 0.02) return;
    const t = ctx.currentTime;
    for (let i = 0; i < chordNotes.length; i++) {
      const start = t + i * 0.045;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(chordNotes[i], start);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, start);
      lp.frequency.exponentialRampToValueAtTime(440, start + 0.72);
      const amp = 0.068 * gainScale;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(amp, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.78);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(start);
      osc.stop(start + 0.82);
    }
  }

  function playBassNote(freq, gainScale) {
    if (!ctx || !master || gainScale <= 0.02) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.095 * gainScale, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  function playCajonHit(isKick, gainScale) {
    if (!ctx || !master || gainScale <= 0.02) return;
    const t = ctx.currentTime;
    if (isKick) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(112, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.14);
      g.gain.setValueAtTime(0.11 * gainScale, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 0.19);
    } else if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1450;
      bp.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09 * gainScale, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.connect(bp);
      bp.connect(g);
      g.connect(master);
      src.start(t);
      src.stop(t + 0.09);
    }
  }

  function playCrowdCheer() {
    if (!ensureStarted() || !ctx || !noiseBuffer || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1050;
    bp.Q.value = 0.85;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 1.4);
  }

  function playShortTone(f0, f1, dur, gain, type = 'sine') {
    if (!ensureStarted() || !ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  const playPaddleHit = () => playShortTone(680, 390, 0.06, 0.14, 'triangle');
  const playTableBounce = () => playShortTone(920, 520, 0.045, 0.09, 'sine');
  const playCarromClack = () => playShortTone(1150, 420, 0.055, 0.14, 'triangle');
  const playPocketDrop = () => playShortTone(320, 140, 0.14, 0.16, 'sine');
  const playKickBall = () => playShortTone(145, 48, 0.14, 0.22, 'sine');
  const playGoalCheer = () => {
    playShortTone(523.25, 659.25, 0.22, 0.15, 'triangle');
    playCrowdCheer();
  };
  const playPassportStamp = () => {
    if (!ensureStarted() || !ctx || muted) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.07);
      g.gain.setValueAtTime(0.11, t + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.0005, t + idx * 0.07 + 0.22);
      osc.connect(g);
      g.connect(master);
      osc.start(t + idx * 0.07);
      osc.stop(t + idx * 0.07 + 0.24);
    });
  };

  function setOatJam(active, distToOat = 100) {
    oatJamActive = !!active;
    oatJamGainScale = oatJamActive ? Math.max(0, 1 - distToOat / 95) : 0;
  }

  const OAT_BAND = [
    { bass: 110.0, chord: [220.0, 261.63, 329.63, 440.0] },  // Am
    { bass: 87.31, chord: [174.61, 220.0, 261.63, 349.23] }, // F
    { bass: 130.81, chord: [196.0, 261.63, 329.63, 392.0] }, // C
    { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0] },   // G
    { bass: 146.83, chord: [220.0, 293.66, 349.23, 440.0] }, // Dm
    { bass: 82.41, chord: [164.81, 207.65, 246.94, 329.63] },// E7
  ];

  function setCrowdLevel(level) {
    crowdLevel = Math.max(0, Math.min(1, level || 0));
  }

  function update(dt, x, z, isNight = false) {
    if (!started || !ctx || muted || dt <= 0) return;
    birdTimer -= dt;
    if (birdTimer <= 0) {
      birdTimer = (isNight ? 7.0 : 2.6) + Math.random() * 4.5;
      if (!isNight && rainLevel < 0.35) {
        chirpBird(ctx.currentTime);
        if (Math.random() > 0.45) chirpBird(ctx.currentTime + 0.16);
      }
    }
    if (chatterGain) {
      const targetChatter = crowdLevel * (isNight ? 0.28 : 0.62) * (1 - rainLevel * 0.35);
      chatterGain.gain.setTargetAtTime(targetChatter, ctx.currentTime, 0.35);
    }
    if (oatJamActive && oatJamGainScale > 0.02) {
      oatJamTimer -= dt;
      if (oatJamTimer <= 0) {
        oatJamTimer = 0.278; // 108 BPM eighth-note live band step
        const step = oatChordIdx % 8;
        const bar = Math.floor(oatChordIdx / 8) % OAT_BAND.length;
        const harmony = OAT_BAND[bar];
        if (step === 0) {
          playGuitarChord(harmony.chord, oatJamGainScale);
          playBassNote(harmony.bass, oatJamGainScale);
          playCajonHit(true, oatJamGainScale);
        } else if (step === 2 || step === 6) {
          playCajonHit(false, oatJamGainScale);
        } else if (step === 3 || step === 4) {
          playBassNote(harmony.bass * 1.5, oatJamGainScale * 0.8);
          if (step === 4) playCajonHit(true, oatJamGainScale * 0.85);
        }
        oatChordIdx++;
      }
    } else {
      oatJamTimer = 0.05;
    }
    if (ambientGain) {
      const distGz = Math.hypot(x + 160.5, z + 112.5);
      const nearBoost = distGz < 35 ? 0.03 : 0;
      ambientGain.gain.setTargetAtTime(0.09 + nearBoost, ctx.currentTime, 0.25);
    }
  }

  return {
    toggleMute,
    isMuted: () => muted,
    ringBell,
    playStep,
    playLighter,
    playDogBark,
    playCatMeow,
    setRainLevel,
    playThunder,
    playTeaPour,
    playSnackCrunch,
    setCrowdLevel,
    getCrowdLevel: () => crowdLevel,
    setOatJam,
    playCrowdCheer,
    playPaddleHit,
    playTableBounce,
    playCarromClack,
    playPocketDrop,
    playKickBall,
    playGoalCheer,
    playPassportStamp,
    update,
  };
}
