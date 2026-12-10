/* ==========================================================
   js/sound.js — Zero-Asset Web Audio API Sound Synthesizer
   ========================================================== */
(function (global) {
  'use strict';

  let ctx = null;
  let muted = false;

  function getContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, durationSec) {
    const sampleRate = audioCtx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function isMuted() {
    return muted;
  }

  function setMuted(val) {
    muted = Boolean(val);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  // Crisp tile select click
  function playTap() {
    const ac = getContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Snappy tile swap pop
  function playSwap() {
    const ac = getContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.085);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Quick undo blip
  function playUndo() {
    const ac = getContext();
    if (!ac) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.08);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  // 💥 IMPACT ("ドーン!!") — Deep taiko boom + punch + noise slam
  function playImpact() {
    const ac = getContext();
    if (!ac) return;
    const now = ac.currentTime;

    // 1. Sub-bass boom
    const boomOsc = ac.createOscillator();
    const boomGain = ac.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(165, now);
    boomOsc.frequency.exponentialRampToValueAtTime(34, now + 0.55);

    boomGain.gain.setValueAtTime(0.85, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    boomOsc.connect(boomGain);
    boomGain.connect(ac.destination);
    boomOsc.start(now);
    boomOsc.stop(now + 1.0);

    // 2. Crunchy mid punch (sawtooth through lowpass)
    const punchOsc = ac.createOscillator();
    const punchFilter = ac.createBiquadFilter();
    const punchGain = ac.createGain();
    punchOsc.type = 'sawtooth';
    punchOsc.frequency.setValueAtTime(120, now);
    punchOsc.frequency.exponentialRampToValueAtTime(42, now + 0.25);

    punchFilter.type = 'lowpass';
    punchFilter.frequency.setValueAtTime(700, now);
    punchFilter.frequency.exponentialRampToValueAtTime(120, now + 0.35);

    punchGain.gain.setValueAtTime(0.4, now);
    punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    punchOsc.connect(punchFilter);
    punchFilter.connect(punchGain);
    punchGain.connect(ac.destination);
    punchOsc.start(now);
    punchOsc.stop(now + 0.45);

    // 3. Impact noise burst
    const noise = ac.createBufferSource();
    noise.buffer = createNoiseBuffer(ac, 0.35);
    const noiseFilter = ac.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(480, now);
    noiseFilter.Q.value = 0.8;

    const noiseGain = ac.createGain();
    noiseGain.gain.setValueAtTime(0.55, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ac.destination);
    noise.start(now);
    noise.stop(now + 0.35);
  }

  // 🎉 CELEBRATE — Cracker pop + happy fanfare arpeggio + sparkle
  function playCelebrate() {
    const ac = getContext();
    if (!ac) return;
    const now = ac.currentTime;

    // 1. Cracker POP!
    const popNoise = ac.createBufferSource();
    popNoise.buffer = createNoiseBuffer(ac, 0.14);
    const popFilter = ac.createBiquadFilter();
    popFilter.type = 'highpass';
    popFilter.frequency.setValueAtTime(900, now);

    const popGain = ac.createGain();
    popGain.gain.setValueAtTime(0.6, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    popNoise.connect(popFilter);
    popFilter.connect(popGain);
    popGain.connect(ac.destination);
    popNoise.start(now);
    popNoise.stop(now + 0.14);

    // 2. Cheerful rising fanfare (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (freq, i) {
      const t = now + 0.06 + i * 0.075;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'square';

      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;

      osc.frequency.setValueAtTime(freq, t);
      const dur = i === notes.length - 1 ? 0.55 : 0.18;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });

    // 3. High sparkle chimes
    [1318.5, 1567.98, 2093.0].forEach(function (freq, i) {
      const t = now + 0.34 + i * 0.06;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  // 👻 HORROR — Unsettling detuned drone + eerie pitch drop + low thud
  function playHorror() {
    const ac = getContext();
    if (!ac) return;
    const now = ac.currentTime;

    // 1. Creepy dissonant tritone drone slowly bending down
    const freqs = [110, 155.56, 226]; // A2 + D#3 + slightly sharp A3
    freqs.forEach(function (f, idx) {
      const osc = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const gain = ac.createGain();

      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.88, now + 2.1);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.linearRampToValueAtTime(180, now + 2.1);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.12, now + 0.7);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 2.35);
    });

    // 2. Eerie high metallic shimmer
    const hiOsc = ac.createOscillator();
    const hiGain = ac.createGain();
    hiOsc.type = 'sine';
    hiOsc.frequency.setValueAtTime(1480, now + 0.2);
    hiOsc.frequency.exponentialRampToValueAtTime(1120, now + 1.9);

    hiGain.gain.setValueAtTime(0.001, now + 0.2);
    hiGain.gain.linearRampToValueAtTime(0.055, now + 0.8);
    hiGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);

    hiOsc.connect(hiGain);
    hiGain.connect(ac.destination);
    hiOsc.start(now + 0.2);
    hiOsc.stop(now + 2.05);

    // 3. Sudden creepy low thud partway through
    const thudTime = now + 0.75;
    const thudOsc = ac.createOscillator();
    const thudGain = ac.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(88, thudTime);
    thudOsc.frequency.exponentialRampToValueAtTime(28, thudTime + 0.4);
    thudGain.gain.setValueAtTime(0.55, thudTime);
    thudGain.gain.exponentialRampToValueAtTime(0.001, thudTime + 0.55);

    thudOsc.connect(thudGain);
    thudGain.connect(ac.destination);
    thudOsc.start(thudTime);
    thudOsc.stop(thudTime + 0.6);
  }

  function playEffectSound(effect) {
    if (effect === 'celebrate') {
      playCelebrate();
    } else if (effect === 'horror') {
      playHorror();
    } else {
      playImpact();
    }
  }

  global.OekakiSound = {
    isMuted,
    setMuted,
    toggleMute,
    playTap,
    playSwap,
    playUndo,
    playImpact,
    playCelebrate,
    playHorror,
    playEffectSound
  };
})(window);
