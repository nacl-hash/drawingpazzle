/* ==========================================================
   js/templates.js — 7 Procedural Canvas Background Templates
   (Zero external image assets — 100% Canvas 2D drawing)
   ========================================================== */
(function (global) {
  'use strict';

  const TEMPLATES = [
    {
      id: 'plain',
      name: '無地',
      shortName: '無地',
      lockedByDefault: false,
      isDark: false
    },
    {
      id: 'celebration',
      name: 'お祝いカード',
      shortName: 'お祝い',
      lockedByDefault: false,
      isDark: false
    },
    {
      id: 'letter',
      name: 'ラブレター',
      shortName: '手紙',
      lockedByDefault: false,
      isDark: false
    },
    {
      id: 'news',
      name: '号外ニュース',
      shortName: '速報',
      lockedByDefault: false,
      isDark: false
    },
    {
      id: 'wanted',
      name: '指名手配書',
      shortName: 'WANTED',
      lockedByDefault: false,
      isDark: false
    },
    {
      id: 'blackboard',
      name: '黒板',
      shortName: '黒板',
      lockedByDefault: false,
      isDark: true
    },
    {
      id: 'award',
      name: '金の賞状',
      shortName: '金の賞状',
      lockedByDefault: true,
      isDark: false
    }
  ];

  const VALID_IDS = new Set(TEMPLATES.map(function (t) { return t.id; }));

  function getTemplate(id) {
    for (let i = 0; i < TEMPLATES.length; i++) {
      if (TEMPLATES[i].id === id) return TEMPLATES[i];
    }
    return TEMPLATES[0];
  }

  function normalizeTemplateId(id) {
    return VALID_IDS.has(id) ? id : 'plain';
  }

  // Deterministic pseudo-random helper so Canvas redraws never flicker
  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  // --- Shared Mini Shape Helpers ---
  function drawStar(ctx, cx, cy, outerR, innerR, points, fillStyle) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / points - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function drawHeart(ctx, cx, cy, r, fillStyle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.35);
    ctx.bezierCurveTo(-r * 0.1, -r * 0.25, -r, -r * 0.25, -r, r * 0.25);
    ctx.bezierCurveTo(-r, r * 0.72, -r * 0.3, r * 0.98, 0, r * 1.2);
    ctx.bezierCurveTo(r * 0.3, r * 0.98, r, r * 0.72, r, r * 0.25);
    ctx.bezierCurveTo(r, -r * 0.25, r * 0.1, -r * 0.25, 0, r * 0.35);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  }

  function drawCracker(ctx, x, y, scale, flipX) {
    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    ctx.scale(scale, scale);

    // Party cone
    ctx.beginPath();
    ctx.moveTo(-18, 16);
    ctx.lineTo(8, -14);
    ctx.lineTo(18, -2);
    ctx.closePath();
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Stripes on cone
    ctx.beginPath();
    ctx.moveTo(-6, 3);
    ctx.lineTo(4, 12);
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Confetti pop streaks
    const burstColors = ['#F472B6', '#60A5FA', '#34D399', '#FBBF24'];
    const rays = [
      [14, -18, 28, -28],
      [20, -10, 36, -14],
      [8, -22, 14, -36],
      [22, 0, 35, 4]
    ];
    for (let i = 0; i < rays.length; i++) {
      ctx.beginPath();
      ctx.moveTo(rays[i][0], rays[i][1]);
      ctx.lineTo(rays[i][2], rays[i][3]);
      ctx.strokeStyle = burstColors[i % burstColors.length];
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==========================================================
  // Template Renderers
  // ==========================================================

  // 1. plain: 無地
  function drawPlain(ctx, size) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
  }

  // 2. celebration: お祝いカード風
  function drawCelebration(ctx, size) {
    // Soft pastel cream background
    ctx.fillStyle = '#FFFDF5';
    ctx.fillRect(0, 0, size, size);

    const pad = size * 0.045;
    const innerPad = size * 0.072;

    // Outer pastel pink frame
    ctx.strokeStyle = '#F9A8D4';
    ctx.lineWidth = size * 0.022;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

    // Inner dashed sky-blue frame
    ctx.save();
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = Math.max(2, size * 0.008);
    ctx.setLineDash([size * 0.024, size * 0.016]);
    ctx.strokeRect(innerPad, innerPad, size - innerPad * 2, size - innerPad * 2);
    ctx.restore();

    // Top bunting flags (left & right corners)
    const flagColors = ['#F472B6', '#FBBF24', '#60A5FA', '#34D399', '#A78BFA'];
    const flagCount = 5;
    for (let side = 0; side < 2; side++) {
      ctx.save();
      if (side === 1) {
        ctx.translate(size, 0);
        ctx.scale(-1, 1);
      }
      ctx.beginPath();
      ctx.moveTo(pad, size * 0.16);
      ctx.quadraticCurveTo(size * 0.17, size * 0.14, size * 0.34, pad);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(1.5, size * 0.005);
      ctx.stroke();

      for (let i = 0; i < flagCount; i++) {
        const t = (i + 0.5) / flagCount;
        const bx = pad + (size * 0.34 - pad) * t;
        const by = size * 0.16 * (1 - t) + pad * t + Math.sin(t * Math.PI) * size * 0.012;
        const fw = size * 0.026;
        const fh = size * 0.042;
        ctx.beginPath();
        ctx.moveTo(bx - fw, by - fw * 0.3);
        ctx.lineTo(bx + fw, by - fw * 0.6);
        ctx.lineTo(bx + fw * 0.25, by + fh);
        ctx.closePath();
        ctx.fillStyle = flagColors[i % flagColors.length];
        ctx.fill();
      }
      ctx.restore();
    }

    // Corner stars
    drawStar(ctx, size * 0.11, size * 0.11, size * 0.036, size * 0.016, 5, '#FBBF24');
    drawStar(ctx, size * 0.89, size * 0.11, size * 0.036, size * 0.016, 5, '#F472B6');
    drawStar(ctx, size * 0.17, size * 0.095, size * 0.018, size * 0.008, 4, '#60A5FA');
    drawStar(ctx, size * 0.83, size * 0.095, size * 0.018, size * 0.008, 4, '#34D399');

    // Bottom corner crackers
    const crackerScale = size / 512;
    drawCracker(ctx, size * 0.13, size * 0.88, crackerScale * 0.95, false);
    drawCracker(ctx, size * 0.87, size * 0.88, crackerScale * 0.95, true);

    // Subtle pastel confetti dots around edges
    const dots = [
      [0.42, 0.06, '#F472B6'], [0.50, 0.055, '#FBBF24'], [0.58, 0.06, '#60A5FA'],
      [0.35, 0.935, '#34D399'], [0.50, 0.94, '#F472B6'], [0.65, 0.935, '#FBBF24']
    ];
    for (let i = 0; i < dots.length; i++) {
      ctx.beginPath();
      ctx.arc(dots[i][0] * size, dots[i][1] * size, size * 0.011, 0, Math.PI * 2);
      ctx.fillStyle = dots[i][2];
      ctx.fill();
    }
  }

  // 3. letter: ラブレター風
  function drawLetter(ctx, size) {
    // Warm blush stationery paper
    ctx.fillStyle = '#FFF7F9';
    ctx.fillRect(0, 0, size, size);

    // Soft pink frame
    const pad = size * 0.045;
    ctx.strokeStyle = '#FBCFE8';
    ctx.lineWidth = Math.max(2, size * 0.014);
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

    // Horizontal ruled lines (便箋の罫線)
    const lineStart = size * 0.18;
    const lineEnd = size * 0.88;
    const lineCount = 8;
    const step = (lineEnd - lineStart) / (lineCount - 1);
    const marginX = size * 0.1;

    ctx.strokeStyle = '#F9C8DC';
    ctx.lineWidth = Math.max(1, size * 0.004);
    for (let i = 0; i < lineCount; i++) {
      const y = lineStart + step * i;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(size - marginX, y);
      ctx.stroke();
    }

    // Top subtle decorative divider + centered heart
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = Math.max(1.2, size * 0.0045);
    ctx.beginPath();
    ctx.moveTo(size * 0.22, size * 0.105);
    ctx.lineTo(size * 0.43, size * 0.105);
    ctx.moveTo(size * 0.57, size * 0.105);
    ctx.lineTo(size * 0.78, size * 0.105);
    ctx.stroke();

    // Main center-top heart
    drawHeart(ctx, size * 0.5, size * 0.078, size * 0.036, '#FB7185');

    // Bottom-right wax seal style mini heart
    ctx.beginPath();
    ctx.arc(size * 0.86, size * 0.87, size * 0.052, 0, Math.PI * 2);
    ctx.fillStyle = '#FCE7F3';
    ctx.fill();
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = Math.max(1.5, size * 0.005);
    ctx.stroke();
    drawHeart(ctx, size * 0.86, size * 0.848, size * 0.025, '#EC4899');
  }

  // 4. news: 号外ニュース風
  function drawNews(ctx, size) {
    // Crisp TV / Newsprint off-white
    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(0, 0, size, size);

    // Subtle news screen grid/frame
    const topBandH = size * 0.175;
    const botBandH = size * 0.085;

    // Top vivid red breaking-news band
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#B91C1C');
    grad.addColorStop(0.5, '#DC2626');
    grad.addColorStop(1, '#B91C1C');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, topBandH);

    // Gold accent stripe below top band
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, topBandH, size, size * 0.015);

    // Left "号外" white/yellow tag
    const tagX = size * 0.045;
    const tagY = size * 0.036;
    const tagW = size * 0.21;
    const tagH = size * 0.102;
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(tagX, tagY, tagW, tagH);

    ctx.fillStyle = '#B91C1C';
    ctx.font = '900 ' + Math.round(size * 0.066) + 'px "M PLUS Rounded 1c", "Yu Gothic UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('号外', tagX + tagW / 2, tagY + tagH / 2 + size * 0.003);

    // Bold white "速 報" title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 ' + Math.round(size * 0.105) + 'px "M PLUS Rounded 1c", "Yu Gothic UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('速　報', size * 0.56, topBandH * 0.52);

    // Small LIVE dot on top-right
    ctx.beginPath();
    ctx.arc(size * 0.89, topBandH * 0.5, size * 0.018, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();

    // Bottom dark ticker bar
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, size - botBandH, size, botBandH);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(0, size - botBandH, size * 0.22, botBandH);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 ' + Math.round(size * 0.038) + 'px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEWS', size * 0.11, size - botBandH / 2 + size * 0.002);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 ' + Math.round(size * 0.034) + 'px "M PLUS Rounded 1c", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('■ 緊急ニュースが入りました ■', size * 0.26, size - botBandH / 2 + size * 0.002);

    // Thin outer border
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = Math.max(2, size * 0.012);
    ctx.strokeRect(0, 0, size, size);
  }

  // 5. wanted: 指名手配書風
  function drawWanted(ctx, size) {
    // Aged sepia parchment radial gradient
    const bgGrad = ctx.createRadialGradient(
      size * 0.5, size * 0.5, size * 0.1,
      size * 0.5, size * 0.5, size * 0.75
    );
    bgGrad.addColorStop(0, '#F3E3C3');
    bgGrad.addColorStop(0.72, '#E2C697');
    bgGrad.addColorStop(1, '#C49F68');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Deterministic subtle aged paper speckles
    for (let i = 0; i < 90; i++) {
      const px = hash01(i * 3 + 1) * size;
      const py = hash01(i * 3 + 2) * size;
      const pr = (0.002 + hash01(i * 3 + 3) * 0.005) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 58, 28, 0.10)' : 'rgba(255, 248, 230, 0.18)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    const ink = '#3E2513';
    const pad = size * 0.045;

    // Outer & inner Western double border
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(2.5, size * 0.014);
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);

    ctx.lineWidth = Math.max(1.2, size * 0.005);
    ctx.strokeRect(pad + size * 0.018, pad + size * 0.018, size - (pad + size * 0.018) * 2, size - (pad + size * 0.018) * 2);

    // "WANTED" bold serif header
    ctx.fillStyle = ink;
    ctx.font = '900 ' + Math.round(size * 0.125) + 'px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WANTED', size * 0.5, size * 0.145);

    // Divider line under WANTED
    ctx.beginPath();
    ctx.moveTo(size * 0.11, size * 0.215);
    ctx.lineTo(size * 0.89, size * 0.215);
    ctx.lineWidth = Math.max(1.5, size * 0.007);
    ctx.strokeStyle = ink;
    ctx.stroke();

    // Inner portrait frame box (gives a natural place to draw!)
    ctx.strokeStyle = 'rgba(62, 37, 19, 0.45)';
    ctx.lineWidth = Math.max(1, size * 0.004);
    ctx.strokeRect(size * 0.11, size * 0.24, size * 0.78, size * 0.58);

    // Footer text
    ctx.fillStyle = ink;
    ctx.font = '900 ' + Math.round(size * 0.046) + 'px Georgia, "Times New Roman", serif';
    ctx.fillText('★ DEAD OR ALIVE ★', size * 0.5, size * 0.885);
  }

  // 6. blackboard: 黒板風
  function drawBlackboard(ctx, size) {
    const frameW = size * 0.068;

    // Wood frame base
    const woodGrad = ctx.createLinearGradient(0, 0, size, size);
    woodGrad.addColorStop(0, '#B57B48');
    woodGrad.addColorStop(0.5, '#925B30');
    woodGrad.addColorStop(1, '#754420');
    ctx.fillStyle = woodGrad;
    ctx.fillRect(0, 0, size, size);

    // Outer wood outline
    ctx.strokeStyle = '#532E14';
    ctx.lineWidth = Math.max(2, size * 0.01);
    ctx.strokeRect(0, 0, size, size);

    // Deep chalkboard green area
    const boardGrad = ctx.createRadialGradient(
      size * 0.5, size * 0.48, size * 0.08,
      size * 0.5, size * 0.5, size * 0.65
    );
    boardGrad.addColorStop(0, '#275E49');
    boardGrad.addColorStop(1, '#193E30');
    ctx.fillStyle = boardGrad;
    ctx.fillRect(frameW, frameW, size - frameW * 2, size - frameW * 2);

    // Subtle deterministic chalk dust clouds
    for (let i = 0; i < 18; i++) {
      const cx = frameW + hash01(i * 5 + 10) * (size - frameW * 2);
      const cy = frameW + hash01(i * 5 + 11) * (size - frameW * 2);
      const cr = (0.04 + hash01(i * 5 + 12) * 0.08) * size;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner recessed frame shadow
    ctx.strokeStyle = '#102A20';
    ctx.lineWidth = Math.max(2, size * 0.012);
    ctx.strokeRect(frameW, frameW, size - frameW * 2, size - frameW * 2);

    // Cute chalk sticks resting on bottom ledge
    const ledgeY = size - frameW * 0.66;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(size * 0.66, ledgeY, size * 0.095, frameW * 0.34);
    ctx.fillStyle = '#FCA5A5';
    ctx.fillRect(size * 0.78, ledgeY + frameW * 0.04, size * 0.07, frameW * 0.3);

    // Mini blackboard eraser on left ledge
    ctx.fillStyle = '#334155';
    ctx.fillRect(size * 0.14, ledgeY - frameW * 0.12, size * 0.12, frameW * 0.46);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(size * 0.14, ledgeY - frameW * 0.12, size * 0.12, frameW * 0.16);
  }

  // 7. award: 金の賞状風 (Unlockable!)
  function drawAward(ctx, size) {
    // Rich ivory certificate paper
    const paperGrad = ctx.createRadialGradient(
      size * 0.5, size * 0.5, size * 0.05,
      size * 0.5, size * 0.5, size * 0.72
    );
    paperGrad.addColorStop(0, '#FFFDF5');
    paperGrad.addColorStop(1, '#F9F0D0');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, size, size);

    // Metallic gold gradient for ornate frame
    const goldGrad = ctx.createLinearGradient(0, 0, size, size);
    goldGrad.addColorStop(0, '#B47B0A');
    goldGrad.addColorStop(0.28, '#FACC15');
    goldGrad.addColorStop(0.5, '#FEF08A');
    goldGrad.addColorStop(0.75, '#D97706');
    goldGrad.addColorStop(1, '#925B05');

    // Thick outer gold border
    const pad1 = size * 0.042;
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = Math.max(4, size * 0.032);
    ctx.strokeRect(pad1, pad1, size - pad1 * 2, size - pad1 * 2);

    // Dark gold hairline borders around the thick band
    ctx.strokeStyle = '#925B05';
    ctx.lineWidth = Math.max(1, size * 0.005);
    const padOut = pad1 - size * 0.016;
    const padIn = pad1 + size * 0.016;
    ctx.strokeRect(padOut, padOut, size - padOut * 2, size - padOut * 2);
    ctx.strokeRect(padIn, padIn, size - padIn * 2, size - padIn * 2);

    // Decorative inner diamond-dot filigree border
    const pad2 = size * 0.088;
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = Math.max(1.2, size * 0.0055);
    ctx.strokeRect(pad2, pad2, size - pad2 * 2, size - pad2 * 2);

    // Ornate corner medallions
    const corners = [
      [pad2, pad2],
      [size - pad2, pad2],
      [pad2, size - pad2],
      [size - pad2, size - pad2]
    ];
    for (let i = 0; i < corners.length; i++) {
      ctx.beginPath();
      ctx.arc(corners[i][0], corners[i][1], size * 0.028, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = '#925B05';
      ctx.lineWidth = Math.max(1, size * 0.005);
      ctx.stroke();
      drawStar(ctx, corners[i][0], corners[i][1], size * 0.018, size * 0.008, 4, '#FFFDF5');
    }

    // Top classical crest sparkles + "表 彰 状" header
    drawStar(ctx, size * 0.25, size * 0.165, size * 0.022, size * 0.009, 4, '#EAB308');
    drawStar(ctx, size * 0.75, size * 0.165, size * 0.022, size * 0.009, 4, '#EAB308');

    ctx.fillStyle = '#854D0E';
    ctx.font = '900 ' + Math.round(size * 0.095) + 'px "Yu Mincho", "Hiragino Mincho ProN", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('表 彰 状', size * 0.5, size * 0.168);

    // Subtle gold underline below 表彰状
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = Math.max(1.2, size * 0.0045);
    ctx.beginPath();
    ctx.moveTo(size * 0.28, size * 0.225);
    ctx.lineTo(size * 0.72, size * 0.225);
    ctx.stroke();

    // Red traditional square stamp (印) in bottom-right
    const stampSize = size * 0.082;
    const stampX = size * 0.805;
    const stampY = size * 0.805;
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
    ctx.lineWidth = Math.max(1.5, size * 0.006);
    ctx.strokeRect(stampX, stampY, stampSize, stampSize);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
    ctx.font = '900 ' + Math.round(stampSize * 0.62) + 'px "Yu Mincho", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('極', stampX + stampSize / 2, stampY + stampSize / 2 + size * 0.003);
  }

  // --- Main Entry Point ---
  function drawBackground(ctx, templateId, size) {
    const id = normalizeTemplateId(templateId);
    ctx.save();
    switch (id) {
      case 'celebration':
        drawCelebration(ctx, size);
        break;
      case 'letter':
        drawLetter(ctx, size);
        break;
      case 'news':
        drawNews(ctx, size);
        break;
      case 'wanted':
        drawWanted(ctx, size);
        break;
      case 'blackboard':
        drawBlackboard(ctx, size);
        break;
      case 'award':
        drawAward(ctx, size);
        break;
      case 'plain':
      default:
        drawPlain(ctx, size);
        break;
    }
    ctx.restore();
  }

  global.OekakiTemplates = {
    TEMPLATES: TEMPLATES,
    getTemplate: getTemplate,
    normalizeTemplateId: normalizeTemplateId,
    drawBackground: drawBackground
  };
})(window);
