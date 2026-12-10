/* ==========================================================
   js/effects.js — Punchline Reveal Visual Effects Engine
   (💥 衝撃: 集中線＋振動 / 🎉 お祝い: 紙吹雪 / 👻 ホラー: 暗転)
   ========================================================== */
(function (global) {
  'use strict';

  let rafId = null;
  let activeTimeouts = [];

  const fxCanvas = document.getElementById('fx-canvas');
  const fxBackdrop = document.getElementById('fx-backdrop');
  const fxCtx = fxCanvas ? fxCanvas.getContext('2d') : null;

  function resizeFxCanvas() {
    if (!fxCanvas) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.floor(global.innerWidth * dpr);
    fxCanvas.height = Math.floor(global.innerHeight * dpr);
    if (fxCtx) {
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function stopAll(opts) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    activeTimeouts.forEach(clearTimeout);
    activeTimeouts = [];

    if (fxCanvas) {
      fxCanvas.hidden = true;
      if (fxCtx) {
        fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      }
    }
    if (fxBackdrop) {
      fxBackdrop.hidden = true;
      fxBackdrop.className = 'fx-backdrop';
    }

    document.body.classList.remove('fx-mode-horror');

    if (opts && opts.targetCard) {
      opts.targetCard.classList.remove('is-shaking', 'fx-mode-horror');
    }
    if (opts && opts.stampEl) {
      opts.stampEl.hidden = true;
      opts.stampEl.className = 'stage-stamp';
      opts.stampEl.textContent = '';
    }
  }

  // --- 💥 IMPACT: Animated Manga Speed Lines (集中線) ---
  function startSpeedLines(centerX, centerY, durationMs) {
    if (!fxCanvas || !fxCtx) return;
    resizeFxCanvas();
    fxCanvas.hidden = false;

    const w = global.innerWidth;
    const h = global.innerHeight;
    const maxR = Math.hypot(w, h) * 0.9;
    const innerBase = Math.min(w, h) * 0.24;
    const lineCount = 58;
    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      fxCtx.clearRect(0, 0, w, h);

      // Fade out gently near end
      let alpha = 1;
      if (progress > 0.72) {
        alpha = 1 - (progress - 0.72) / 0.28;
      }

      // Flash white on very first frames
      if (progress < 0.08) {
        fxCtx.fillStyle = 'rgba(255, 255, 255, ' + (0.65 * (1 - progress / 0.08)) + ')';
        fxCtx.fillRect(0, 0, w, h);
      }

      fxCtx.save();
      fxCtx.translate(centerX, centerY);
      fxCtx.fillStyle = 'rgba(20, 20, 28, ' + (0.86 * alpha) + ')';

      // Slight jitter every few frames for hand-drawn manga energy
      const jitterSeed = Math.floor(elapsed / 55);
      for (let i = 0; i < lineCount; i++) {
        const pseudo = Math.sin(i * 12.9898 + jitterSeed * 78.233) * 43758.5453;
        const frac = pseudo - Math.floor(pseudo);
        const angle = (i / lineCount) * Math.PI * 2 + (frac - 0.5) * 0.04;
        const innerR = innerBase * (0.78 + frac * 0.55);
        const halfSpread = 0.008 + frac * 0.018;

        fxCtx.beginPath();
        fxCtx.moveTo(Math.cos(angle) * innerR, Math.sin(angle) * innerR);
        fxCtx.lineTo(Math.cos(angle - halfSpread) * maxR, Math.sin(angle - halfSpread) * maxR);
        fxCtx.lineTo(Math.cos(angle + halfSpread) * maxR, Math.sin(angle + halfSpread) * maxR);
        fxCtx.closePath();
        fxCtx.fill();
      }
      fxCtx.restore();

      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        fxCtx.clearRect(0, 0, w, h);
        fxCanvas.hidden = true;
        rafId = null;
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  // --- 🎉 CELEBRATE: Dual Cracker Confetti & Streamers ---
  function startConfetti(durationMs) {
    if (!fxCanvas || !fxCtx) return;
    resizeFxCanvas();
    fxCanvas.hidden = false;

    const w = global.innerWidth;
    const h = global.innerHeight;
    const palette = ['#EF4444', '#FFD43B', '#2563EB', '#10B981', '#EC4899', '#F97316', '#8B5CF6'];

    const particles = [];
    function spawnBurst(originX, originY, angleMin, angleMax, count) {
      for (let i = 0; i < count; i++) {
        const angle = angleMin + Math.random() * (angleMax - angleMin);
        const speed = 7 + Math.random() * 13;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          w: 7 + Math.random() * 7,
          h: 4 + Math.random() * 6,
          color: palette[Math.floor(Math.random() * palette.length)],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          tiltPhase: Math.random() * Math.PI * 2,
          drag: 0.982
        });
      }
    }

    // Left & right cracker bursts!
    spawnBurst(w * 0.08, h * 0.85, -Math.PI * 0.45, -Math.PI * 0.12, 65);
    spawnBurst(w * 0.92, h * 0.85, -Math.PI * 0.88, -Math.PI * 0.55, 65);

    // Second celebratory burst slightly later
    activeTimeouts.push(setTimeout(function () {
      spawnBurst(w * 0.5, h * 0.35, -Math.PI, 0, 50);
    }, 320));

    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      fxCtx.clearRect(0, 0, w, h);
      const fadeAlpha = progress > 0.78 ? 1 - (progress - 0.78) / 0.22 : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + 0.26; // gravity
        p.x += p.vx + Math.sin(elapsed * 0.005 + p.tiltPhase) * 0.7;
        p.y += p.vy;
        p.rot += p.vRot;

        fxCtx.save();
        fxCtx.globalAlpha = Math.max(0, fadeAlpha);
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);
        fxCtx.scale(1, Math.cos(elapsed * 0.012 + p.tiltPhase));
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        fxCtx.restore();
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        fxCtx.clearRect(0, 0, w, h);
        fxCanvas.hidden = true;
        rafId = null;
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  // --- 👻 HORROR: Eerie Static & Floating Ash ---
  function startHorrorParticles(durationMs) {
    if (!fxCanvas || !fxCtx) return;
    resizeFxCanvas();
    fxCanvas.hidden = false;

    const w = global.innerWidth;
    const h = global.innerHeight;
    const motes = [];
    for (let i = 0; i < 42; i++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1 + Math.random() * 2.5,
        vy: -0.25 - Math.random() * 0.5,
        vx: (Math.random() - 0.5) * 0.4,
        alpha: 0.15 + Math.random() * 0.45
      });
    }

    const startTime = performance.now();

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      fxCtx.clearRect(0, 0, w, h);
      const envelope = progress < 0.2 ? progress / 0.2 : (progress > 0.85 ? (1 - progress) / 0.15 : 1);

      // Subtle scanline glitch flicker
      if (Math.random() < 0.08) {
        const y = Math.random() * h;
        fxCtx.fillStyle = 'rgba(220, 38, 38, ' + (0.09 * envelope) + ')';
        fxCtx.fillRect(0, y, w, 2 + Math.random() * 6);
      }

      // Drifting eerie ash motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -10) m.y = h + 10;
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;

        fxCtx.beginPath();
        fxCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        fxCtx.fillStyle = 'rgba(255, 190, 190, ' + (m.alpha * envelope) + ')';
        fxCtx.fill();
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        fxCtx.clearRect(0, 0, w, h);
        fxCanvas.hidden = true;
        rafId = null;
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  // --- Unified Trigger ---
  function playEffect(effect, options) {
    const opts = options || {};
    const stageEl = opts.stageEl;
    const targetCard = opts.targetCard;
    const stampEl = opts.stampEl;
    const isModal = Boolean(opts.isModal);

    stopAll({ targetCard: targetCard, stampEl: stampEl });

    // Compute artwork center on screen for radial effects
    let cx = global.innerWidth / 2;
    let cy = global.innerHeight / 2;
    if (stageEl) {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }
    }

    if (global.OekakiSound) {
      global.OekakiSound.playEffectSound(effect);
    }

    if (effect === 'celebrate') {
      if (stampEl) {
        stampEl.textContent = '🎉 パァン!! 🎉';
        stampEl.className = 'stage-stamp stamp-celebrate';
        stampEl.hidden = false;
      }
      startConfetti(3200);
    } else if (effect === 'horror') {
      if (!isModal) {
        document.body.classList.add('fx-mode-horror');
        if (fxBackdrop) {
          fxBackdrop.className = 'fx-backdrop mode-horror';
          fxBackdrop.hidden = false;
        }
      } else if (targetCard) {
        targetCard.classList.add('fx-mode-horror');
      }

      if (stampEl) {
        stampEl.textContent = '……見えた……？';
        stampEl.className = 'stage-stamp stamp-horror';
        stampEl.hidden = false;
      }
      startHorrorParticles(4500);
    } else {
      // Default: 'impact' (💥 ドーン!!)
      if (targetCard) {
        // Restart shake animation cleanly
        targetCard.classList.remove('is-shaking');
        void targetCard.offsetWidth;
        targetCard.classList.add('is-shaking');
      }
      if (stampEl) {
        stampEl.textContent = 'ドーン!!';
        stampEl.className = 'stage-stamp stamp-impact';
        stampEl.hidden = false;
      }
      startSpeedLines(cx, cy, 1800);
    }
  }

  global.addEventListener('resize', resizeFxCanvas);

  global.OekakiFX = {
    playEffect,
    stopAll
  };
})(window);
