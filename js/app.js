/* ==========================================================
   js/app.js — お絵描きパズル Main Application Controller
   ========================================================== */
(function (global) {
  'use strict';

  const Templates = global.OekakiTemplates;
  const Codec = global.OekakiCodec;
  const Sound = global.OekakiSound;
  const FX = global.OekakiFX;

  const MIN_POINT_DIST = 2.8; // In 0..255 logical coordinates
  const PUZZLE_SOURCE_SIZE = 480; // Divisible evenly by both 3 (160) and 4 (120)
  const STORAGE_KEY_CREATED = 'hasCreatedPuzzle';
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 4;
  const ZOOM_STEP = 0.5;

  // --- App State ---
  const createState = {
    strokes: [],
    currentStroke: null,
    activeColor: 0,
    activeSize: 0,
    bg: 'plain',
    gridSize: 3,
    effect: 'impact',
    message: '',
    isDrawing: false,
    drawPointerId: null,
    drawStartedAt: 0,
    lastToken: '',
    lastBg: 'plain'
  };

  const viewTransform = {
    zoom: 1,
    panX: 0,
    panY: 0,
    panMode: false
  };

  // Multi-touch & Pan gesture tracking
  const activePointers = new Map(); // pointerId -> { x, y }
  let isPinching = false;
  let pinchState = null;
  let isSinglePanning = false;
  let singlePanState = null;

  const playState = {
    puzzle: null,       // { strokes, gridSize, effect, message }
    tiles: [],          // Original ordered tiles: { id, canvas, visualHash }
    expectedHashes: [], // visualHash per slot for blank-tile-safe win check
    board: [],          // Current slot -> tile object
    selectedSlot: null,
    moves: 0,
    startTime: null,
    elapsedMs: 0,
    timerId: null,
    solved: false
  };

  // --- DOM Elements ---
  const el = {
    // Header
    btnHome: document.getElementById('btn-home'),
    btnSound: document.getElementById('btn-sound'),
    soundIcon: document.getElementById('sound-icon'),

    // Views
    viewCreate: document.getElementById('view-create'),
    viewPlay: document.getElementById('view-play'),
    viewError: document.getElementById('view-error'),

    // Create View
    drawFrame: document.getElementById('draw-frame'),
    drawCanvas: document.getElementById('draw-canvas'),
    drawPlaceholder: document.getElementById('draw-placeholder'),
    zoomBadge: document.getElementById('zoom-badge'),
    btnZoomOut: document.getElementById('btn-zoom-out'),
    btnZoomReset: document.getElementById('btn-zoom-reset'),
    btnZoomIn: document.getElementById('btn-zoom-in'),
    btnPanMode: document.getElementById('btn-pan-mode'),
    btnUndo: document.getElementById('btn-undo'),
    btnClear: document.getElementById('btn-clear'),
    colorBtns: document.querySelectorAll('.color-btn'),
    sizeBtns: document.querySelectorAll('.size-btn'),
    colorDots: [
      document.getElementById('color-dot-0'),
      document.getElementById('color-dot-1'),
      document.getElementById('color-dot-2')
    ],
    colorName0: document.getElementById('color-name-0'),
    templateList: document.getElementById('template-list'),
    templateCurrentName: document.getElementById('template-current-name'),
    toastContainer: document.getElementById('toast-container'),
    gridBtns: document.querySelectorAll('.seg-btn'),
    effectBtns: document.querySelectorAll('.effect-btn'),
    inputMessage: document.getElementById('input-message'),
    msgCount: document.getElementById('msg-count'),
    btnPreview: document.getElementById('btn-preview'),
    btnPublish: document.getElementById('btn-publish'),
    createError: document.getElementById('create-error'),

    // Play View
    playInstruction: document.getElementById('play-instruction'),
    statMoves: document.getElementById('stat-moves'),
    statTime: document.getElementById('stat-time'),
    puzzleCard: document.getElementById('puzzle-card'),
    puzzleStage: document.getElementById('puzzle-stage'),
    puzzleGrid: document.getElementById('puzzle-grid'),
    solvedCanvas: document.getElementById('solved-canvas'),
    stageStamp: document.getElementById('stage-stamp'),
    revealMessageBox: document.getElementById('reveal-message-box'),
    revealMessageText: document.getElementById('reveal-message-text'),
    playResultActions: document.getElementById('play-result-actions'),
    resultSummary: document.getElementById('result-summary'),
    btnReplyDraw: document.getElementById('btn-reply-draw'),
    btnShareResultX: document.getElementById('btn-share-result-x'),
    btnReplayFx: document.getElementById('btn-replay-fx'),
    btnReplayPuzzle: document.getElementById('btn-replay-puzzle'),
    playFooterHint: document.getElementById('play-footer-hint'),
    btnMakeOwnEarly: document.getElementById('btn-make-own-early'),

    // Error View
    btnErrorCreate: document.getElementById('btn-error-create'),

    // Share Modal
    modalShare: document.getElementById('modal-share'),
    btnCloseShare: document.getElementById('btn-close-share'),
    shareUrlInput: document.getElementById('share-url-input'),
    btnCopyUrl: document.getElementById('btn-copy-url'),
    copyFeedback: document.getElementById('copy-feedback'),
    btnShareX: document.getElementById('btn-share-x'),
    btnShareLine: document.getElementById('btn-share-line'),
    btnTestPlay: document.getElementById('btn-test-play'),

    // Preview Modal
    modalPreview: document.getElementById('modal-preview'),
    previewModalCard: document.querySelector('.preview-modal-card'),
    btnClosePreview: document.getElementById('btn-close-preview'),
    previewStage: document.getElementById('preview-stage'),
    previewCanvas: document.getElementById('preview-canvas'),
    previewStamp: document.getElementById('preview-stamp'),
    previewMessageBox: document.getElementById('preview-message-box'),
    previewMessageText: document.getElementById('preview-message-text'),
    btnPreviewReplay: document.getElementById('btn-preview-replay'),
    btnPreviewOk: document.getElementById('btn-preview-ok')
  };

  const drawCtx = el.drawCanvas.getContext('2d');

  // ==========================================================
  // Utility Helpers
  // ==========================================================

  function showView(viewName) {
    FX.stopAll({ targetCard: el.puzzleCard, stampEl: el.stageStamp });
    stopTimer();

    el.viewCreate.hidden = viewName !== 'create';
    el.viewPlay.hidden = viewName !== 'play';
    el.viewError.hidden = viewName !== 'error';
  }

  function clearCreateError() {
    el.createError.hidden = true;
    el.createError.textContent = '';
  }

  function showCreateError(msg) {
    el.createError.textContent = msg;
    el.createError.hidden = false;
  }

  function buildShareHash(token, bgId) {
    const bg = Templates.normalizeTemplateId(bgId);
    return '#p=' + token + (bg !== 'plain' ? '&bg=' + encodeURIComponent(bg) : '');
  }

  function buildShareUrl(token, bgId) {
    const base = global.location.href.split('#')[0].split('?')[0];
    return base + buildShareHash(token, bgId);
  }

  function extractRouteParamsFromLocation() {
    const searchParams = new URLSearchParams(global.location.search);
    const hash = global.location.hash || '';
    const hashStr = hash.charAt(0) === '#' ? hash.slice(1) : hash;
    const hashParams = new URLSearchParams(hashStr);

    let token = hashParams.get('p') || searchParams.get('p') || null;
    const bgRaw = hashParams.get('bg') || searchParams.get('bg') || 'plain';

    // Backward-compatibility if hash had raw '#p=...' without URLSearchParams decoding edge cases
    if (!token && hash.indexOf('#p=') === 0) {
      const raw = hash.slice(3).split('&')[0];
      try {
        token = decodeURIComponent(raw);
      } catch (_) {
        token = raw;
      }
    }

    return {
      token: token,
      bg: Templates.normalizeTemplateId(bgRaw)
    };
  }

  // --- Unlock Storage (localStorage) ---
  function isAwardUnlocked() {
    try {
      return global.localStorage.getItem(STORAGE_KEY_CREATED) === 'true';
    } catch (_) {
      return false;
    }
  }

  function unlockAwardIfNeeded() {
    if (isAwardUnlocked()) return false;
    try {
      global.localStorage.setItem(STORAGE_KEY_CREATED, 'true');
    } catch (_) {}
    renderTemplatePicker(true);
    Sound.playCelebrate();
    showToast('🏆 隠し背景「金の賞状」が解放されました！', 'unlock', 4500);
    return true;
  }

  // --- Toast Notifications ---
  function showToast(message, type, durationMs) {
    if (!el.toastContainer) return;
    el.toastContainer.innerHTML = '';

    const toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'info');
    toast.textContent = message;

    let dismissed = false;
    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      toast.classList.add('is-leaving');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }

    toast.addEventListener('click', dismiss);
    el.toastContainer.appendChild(toast);
    setTimeout(dismiss, durationMs || 3000);
  }

  function goToCreateMode() {
    closeShareModal();
    closePreviewModal();
    if (
      global.location.hash ||
      global.location.search.indexOf('p=') !== -1 ||
      global.location.search.indexOf('bg=') !== -1
    ) {
      try {
        global.history.pushState(null, '', global.location.pathname);
      } catch (_) {
        global.location.hash = '';
      }
    }
    showView('create');
    updatePaletteUI();
    renderTemplatePicker(false);
    resetCanvasZoom();
    redrawCreateCanvas();
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Fast FNV-1a hash of tile pixels so identical blank tiles are treated as equivalent
  function computeTileHash(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 2166136261;
    // Sample every 4th pixel for speed while remaining exact for fat marker strokes
    for (let i = 0; i < data.length; i += 16) {
      hash ^= data[i];
      hash = Math.imul(hash, 16777619);
      hash ^= data[i + 1];
      hash = Math.imul(hash, 16777619);
      hash ^= data[i + 2];
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16);
  }

  // ==========================================================
  // Create Mode: Drawing Canvas
  // ==========================================================

  function updateCreateUI() {
    const hasStrokes = createState.strokes.length > 0;
    el.drawPlaceholder.style.opacity = hasStrokes ? '0' : '1';
    el.btnUndo.disabled = !hasStrokes;
    el.btnClear.disabled = !hasStrokes;
  }

  function updatePaletteUI() {
    const isBlackboard = createState.bg === 'blackboard';
    const palette = Codec.getPaletteForBg(createState.bg);

    for (let i = 0; i < el.colorDots.length; i++) {
      if (el.colorDots[i]) {
        el.colorDots[i].style.backgroundColor = palette[i];
      }
    }
    if (el.colorName0) {
      el.colorName0.textContent = isBlackboard ? 'しろ' : 'くろ';
    }
    el.colorBtns.forEach(function (b) {
      const idx = parseInt(b.getAttribute('data-color'), 10);
      const active = idx === createState.activeColor;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-checked', String(active));
      if (idx === 0) {
        b.setAttribute('aria-label', isBlackboard ? '白チョーク' : '黒ペン');
      }
    });
  }

  function selectTemplate(tplId) {
    const tpl = Templates.getTemplate(tplId);
    if (tpl.lockedByDefault && !isAwardUnlocked()) {
      Sound.playUndo();
      showToast('🔒 パズルを1回作ってURL発行すると解放！', 'info', 3200);
      return;
    }

    const prevBg = createState.bg;
    createState.bg = tpl.id;

    // Blackboard automatically sets default pen color to white (index 0)
    if (tpl.id === 'blackboard' && prevBg !== 'blackboard') {
      createState.activeColor = 0;
    }

    Sound.playTap();
    updatePaletteUI();
    renderTemplatePicker(false);
    redrawCreateCanvas();
  }

  function renderTemplatePicker(justUnlocked) {
    if (!el.templateList) return;
    const unlocked = isAwardUnlocked();
    const activeTpl = Templates.getTemplate(createState.bg);
    if (el.templateCurrentName) {
      el.templateCurrentName.textContent = activeTpl.name;
    }

    el.templateList.innerHTML = '';

    Templates.TEMPLATES.forEach(function (tpl) {
      const isLocked = tpl.lockedByDefault && !unlocked;
      const isActive = tpl.id === createState.bg;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'template-btn';
      if (isActive) btn.classList.add('is-active');
      if (isLocked) btn.classList.add('is-locked');
      if (justUnlocked && tpl.lockedByDefault && unlocked) {
        btn.classList.add('is-unlocked-flash');
      }
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(isActive));
      btn.setAttribute('aria-label', isLocked ? tpl.name + '（ロック中）' : tpl.name);

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'template-thumb-wrap';

      const thumb = document.createElement('canvas');
      thumb.className = 'template-thumb';
      thumb.width = 112;
      thumb.height = 112;
      const tCtx = thumb.getContext('2d');
      Templates.drawBackground(tCtx, tpl.id, 112);
      thumbWrap.appendChild(thumb);

      if (isLocked) {
        const lockBadge = document.createElement('span');
        lockBadge.className = 'template-lock-badge';
        lockBadge.setAttribute('aria-hidden', 'true');
        lockBadge.textContent = '🔒';
        thumbWrap.appendChild(lockBadge);
      }

      const label = document.createElement('span');
      label.className = 'template-label';
      label.textContent = tpl.shortName;

      btn.appendChild(thumbWrap);
      btn.appendChild(label);
      btn.addEventListener('click', function () {
        selectTemplate(tpl.id);
      });

      el.templateList.appendChild(btn);
    });
  }

  function redrawCreateCanvas() {
    const tpl = Templates.getTemplate(createState.bg);
    el.drawFrame.classList.toggle('is-dark-bg', Boolean(tpl.isDark));
    Codec.renderStrokes(drawCtx, createState.strokes, el.drawCanvas.width, createState.bg);
    updateCreateUI();
  }

  function pointerToLogical(e) {
    const rect = el.drawCanvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    return [
      Math.max(0, Math.min(255, Math.round(nx * 255))),
      Math.max(0, Math.min(255, Math.round(ny * 255)))
    ];
  }

  function hasPaintedStrokes() {
    for (let i = 0; i < createState.strokes.length; i++) {
      if (createState.strokes[i].color !== Codec.ERASER_COLOR) return true;
    }
    return false;
  }

  function undoLastStroke() {
    if (createState.strokes.length === 0) return;
    createState.isDrawing = false;
    createState.currentStroke = null;
    createState.drawPointerId = null;
    createState.strokes.pop();
    Sound.playUndo();
    clearCreateError();
    redrawCreateCanvas();
  }

  // ==========================================================
  // Create Mode: Canvas Zoom & Pan
  // ==========================================================

  function applyCanvasTransform() {
    const fw = el.drawFrame.clientWidth || 1;
    const fh = el.drawFrame.clientHeight || 1;

    let z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, viewTransform.zoom));
    if (z <= 1.01) {
      z = 1;
      viewTransform.panX = 0;
      viewTransform.panY = 0;
      viewTransform.panMode = false;
    } else {
      const minX = fw - fw * z;
      const minY = fh - fh * z;
      viewTransform.panX = Math.max(minX, Math.min(0, viewTransform.panX));
      viewTransform.panY = Math.max(minY, Math.min(0, viewTransform.panY));
    }
    viewTransform.zoom = z;

    el.drawCanvas.style.transform =
      'translate(' + viewTransform.panX.toFixed(2) + 'px, ' + viewTransform.panY.toFixed(2) + 'px) scale(' + z.toFixed(4) + ')';

    // Update zoom UI controls
    const pct = Math.round(z * 100);
    el.btnZoomReset.textContent = pct + '%';
    el.btnZoomOut.disabled = z <= MIN_ZOOM + 0.001;
    el.btnZoomIn.disabled = z >= MAX_ZOOM - 0.001;

    const isZoomed = z > MIN_ZOOM + 0.001;
    el.btnPanMode.disabled = !isZoomed;
    el.btnPanMode.classList.toggle('is-active', viewTransform.panMode && isZoomed);
    el.btnPanMode.setAttribute('aria-pressed', String(viewTransform.panMode && isZoomed));
    el.drawFrame.classList.toggle('is-zoomed', isZoomed);
    el.drawFrame.classList.toggle('is-pan-mode', viewTransform.panMode && isZoomed);

    if (el.zoomBadge) {
      el.zoomBadge.hidden = !isZoomed;
      el.zoomBadge.textContent = (viewTransform.panMode ? '✋ 移動中 ' : '🔍 ') + pct + '%';
    }
  }

  function zoomAroundPoint(newZoom, focalX, focalY) {
    const oldZoom = viewTransform.zoom;
    const clampedZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
    const u = (focalX - viewTransform.panX) / oldZoom;
    const v = (focalY - viewTransform.panY) / oldZoom;
    viewTransform.zoom = clampedZoom;
    viewTransform.panX = focalX - u * clampedZoom;
    viewTransform.panY = focalY - v * clampedZoom;
    applyCanvasTransform();
  }

  function resetCanvasZoom() {
    viewTransform.zoom = 1;
    viewTransform.panX = 0;
    viewTransform.panY = 0;
    viewTransform.panMode = false;
    applyCanvasTransform();
  }

  function setPanMode(enabled) {
    viewTransform.panMode = Boolean(enabled) && viewTransform.zoom > MIN_ZOOM + 0.001;
    applyCanvasTransform();
  }

  el.btnZoomIn.addEventListener('click', function () {
    const fw = el.drawFrame.clientWidth || 1;
    const fh = el.drawFrame.clientHeight || 1;
    const nextZoom = Math.round((viewTransform.zoom + ZOOM_STEP) * 10) / 10;
    zoomAroundPoint(nextZoom, fw / 2, fh / 2);
    Sound.playTap();
  });

  el.btnZoomOut.addEventListener('click', function () {
    const fw = el.drawFrame.clientWidth || 1;
    const fh = el.drawFrame.clientHeight || 1;
    const nextZoom = Math.round((viewTransform.zoom - ZOOM_STEP) * 10) / 10;
    zoomAroundPoint(nextZoom, fw / 2, fh / 2);
    Sound.playTap();
  });

  el.btnZoomReset.addEventListener('click', function () {
    if (viewTransform.zoom === 1) return;
    resetCanvasZoom();
    Sound.playTap();
  });

  el.btnPanMode.addEventListener('click', function () {
    setPanMode(!viewTransform.panMode);
    Sound.playTap();
  });

  // Desktop Ctrl+Wheel zoom on canvas
  el.drawFrame.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const rect = el.drawFrame.getBoundingClientRect();
    const fx = e.clientX - rect.left;
    const fy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    zoomAroundPoint(viewTransform.zoom * factor, fx, fy);
  }, { passive: false });

  global.addEventListener('resize', applyCanvasTransform);

  function startPinchGesture() {
    const pts = Array.from(activePointers.values());
    if (pts.length < 2) return;

    // Cancel tiny accidental stroke started just before 2nd finger landed
    if (createState.isDrawing) {
      const elapsed = performance.now() - createState.drawStartedAt;
      const ptsLen = createState.currentStroke ? createState.currentStroke.points.length : 0;
      if (elapsed < 280 && ptsLen <= 4 && createState.strokes.length > 0) {
        createState.strokes.pop();
        redrawCreateCanvas();
      }
      createState.isDrawing = false;
      createState.currentStroke = null;
      createState.drawPointerId = null;
    }

    isSinglePanning = false;
    singlePanState = null;
    isPinching = true;

    const rect = el.drawFrame.getBoundingClientRect();
    const p1 = pts[0];
    const p2 = pts[1];
    const startDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    const midX = (p1.x + p2.x) / 2 - rect.left;
    const midY = (p1.y + p2.y) / 2 - rect.top;

    pinchState = {
      startDist: startDist,
      startZoom: viewTransform.zoom,
      canvasU: (midX - viewTransform.panX) / viewTransform.zoom,
      canvasV: (midY - viewTransform.panY) / viewTransform.zoom
    };
  }

  function updatePinchGesture() {
    if (!isPinching || !pinchState || activePointers.size < 2) return;
    const pts = Array.from(activePointers.values());
    const rect = el.drawFrame.getBoundingClientRect();
    const p1 = pts[0];
    const p2 = pts[1];
    const curDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
    const midX = (p1.x + p2.x) / 2 - rect.left;
    const midY = (p1.y + p2.y) / 2 - rect.top;

    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchState.startZoom * (curDist / pinchState.startDist)));
    viewTransform.zoom = newZoom;
    viewTransform.panX = midX - pinchState.canvasU * newZoom;
    viewTransform.panY = midY - pinchState.canvasV * newZoom;
    applyCanvasTransform();
  }

  function onDrawPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.button !== 1) return;
    clearCreateError();
    e.preventDefault();

    try {
      el.drawFrame.setPointerCapture(e.pointerId);
    } catch (_) {}

    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two or more fingers -> Pinch-to-Zoom & 2-finger Pan!
    if (activePointers.size >= 2) {
      startPinchGesture();
      return;
    }

    // If still finishing a pinch, don't start drawing
    if (isPinching) return;

    // Pan Mode (1-finger/mouse drag) or middle-button drag
    if ((viewTransform.panMode && viewTransform.zoom > 1) || e.button === 1) {
      isSinglePanning = true;
      singlePanState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startPanX: viewTransform.panX,
        startPanY: viewTransform.panY
      };
      el.drawFrame.classList.add('is-panning');
      return;
    }

    // Eraser on empty canvas -> no-op
    if (createState.activeColor === Codec.ERASER_COLOR && createState.strokes.length === 0) {
      return;
    }

    const pt = pointerToLogical(e);
    const stroke = {
      color: createState.activeColor,
      size: createState.activeSize,
      points: [pt]
    };
    createState.strokes.push(stroke);
    createState.currentStroke = stroke;
    createState.isDrawing = true;
    createState.drawPointerId = e.pointerId;
    createState.drawStartedAt = performance.now();
    redrawCreateCanvas();
  }

  function onDrawPointerMove(e) {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (isPinching) {
      e.preventDefault();
      updatePinchGesture();
      return;
    }

    if (isSinglePanning && singlePanState && singlePanState.pointerId === e.pointerId) {
      e.preventDefault();
      viewTransform.panX = singlePanState.startPanX + (e.clientX - singlePanState.startX);
      viewTransform.panY = singlePanState.startPanY + (e.clientY - singlePanState.startY);
      applyCanvasTransform();
      return;
    }

    if (!createState.isDrawing || !createState.currentStroke || createState.drawPointerId !== e.pointerId) {
      return;
    }

    e.preventDefault();
    const pt = pointerToLogical(e);
    const pts = createState.currentStroke.points;
    const last = pts[pts.length - 1];
    const dist = Math.hypot(pt[0] - last[0], pt[1] - last[1]);

    if (dist >= MIN_POINT_DIST) {
      pts.push(pt);
      redrawCreateCanvas();
    }
  }

  function onDrawPointerUp(e) {
    activePointers.delete(e.pointerId);
    try {
      el.drawFrame.releasePointerCapture(e.pointerId);
    } catch (_) {}

    if (isPinching) {
      if (activePointers.size === 0) {
        isPinching = false;
        pinchState = null;
      } else if (activePointers.size >= 2) {
        startPinchGesture();
      }
      return;
    }

    if (isSinglePanning && singlePanState && singlePanState.pointerId === e.pointerId) {
      isSinglePanning = false;
      singlePanState = null;
      el.drawFrame.classList.remove('is-panning');
      return;
    }

    if (createState.isDrawing && createState.drawPointerId === e.pointerId) {
      createState.isDrawing = false;
      createState.currentStroke = null;
      createState.drawPointerId = null;
      updateCreateUI();
    }
  }

  el.drawFrame.addEventListener('pointerdown', onDrawPointerDown);
  el.drawFrame.addEventListener('pointermove', onDrawPointerMove);
  el.drawFrame.addEventListener('pointerup', onDrawPointerUp);
  el.drawFrame.addEventListener('pointercancel', onDrawPointerUp);
  el.drawFrame.addEventListener('lostpointercapture', onDrawPointerUp);

  // Undo & Clear
  el.btnUndo.addEventListener('click', undoLastStroke);

  el.btnClear.addEventListener('click', function () {
    if (createState.strokes.length === 0) return;
    createState.strokes = [];
    Sound.playUndo();
    clearCreateError();
    redrawCreateCanvas();
  });

  // Color & Eraser Selection
  el.colorBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const idx = parseInt(btn.getAttribute('data-color'), 10);
      createState.activeColor = isNaN(idx) ? 0 : idx;
      if (viewTransform.panMode) {
        setPanMode(false);
      }
      updatePaletteUI();
      Sound.playTap();
    });
  });

  // Pen Thickness Selection
  el.sizeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const sizeIdx = parseInt(btn.getAttribute('data-size'), 10);
      createState.activeSize = isNaN(sizeIdx) ? 0 : sizeIdx;
      if (viewTransform.panMode) {
        setPanMode(false);
      }
      el.sizeBtns.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-checked', String(active));
      });
      Sound.playTap();
    });
  });

  // Grid Size Selection
  el.gridBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      const size = parseInt(btn.getAttribute('data-grid'), 10);
      createState.gridSize = size === 4 ? 4 : 3;
      el.gridBtns.forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      Sound.playTap();
    });
  });

  // Effect Selection
  el.effectBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      createState.effect = btn.getAttribute('data-effect') || 'impact';
      el.effectBtns.forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      Sound.playTap();
    });
  });

  // Message Input
  el.inputMessage.addEventListener('input', function () {
    createState.message = el.inputMessage.value;
    el.msgCount.textContent = createState.message.length + ' / 40';
  });

  // ==========================================================
  // Create Mode: Preview Modal
  // ==========================================================

  function runPreviewFx() {
    const pCtx = el.previewCanvas.getContext('2d');
    Codec.renderStrokes(pCtx, createState.strokes, el.previewCanvas.width, createState.bg);

    const msg = createState.message.trim();
    if (msg) {
      el.previewMessageText.textContent = msg;
      el.previewMessageBox.hidden = false;
    } else {
      el.previewMessageBox.hidden = true;
    }

    FX.playEffect(createState.effect, {
      stageEl: el.previewStage,
      targetCard: el.previewModalCard,
      stampEl: el.previewStamp,
      isModal: true
    });
  }

  function openPreviewModal() {
    if (!hasPaintedStrokes()) {
      showCreateError('まずはキャンバスに何か描いてみてね！');
      return;
    }
    clearCreateError();
    el.modalPreview.hidden = false;
    // Wait one frame so stage rect is measurable
    requestAnimationFrame(runPreviewFx);
  }

  function closePreviewModal() {
    el.modalPreview.hidden = true;
    FX.stopAll({ targetCard: el.previewModalCard, stampEl: el.previewStamp });
  }

  el.btnPreview.addEventListener('click', openPreviewModal);
  el.btnPreviewReplay.addEventListener('click', runPreviewFx);
  el.btnPreviewOk.addEventListener('click', closePreviewModal);
  el.btnClosePreview.addEventListener('click', closePreviewModal);
  el.modalPreview.addEventListener('click', function (e) {
    if (e.target === el.modalPreview) closePreviewModal();
  });

  // ==========================================================
  // Create Mode: Publish & Share Modal
  // ==========================================================

  function openShareModal(url) {
    el.shareUrlInput.value = url;
    el.copyFeedback.textContent = '';

    const shareText = 'お絵描きパズルを作ったよ！解けるかな？🧩✨\n#お絵描きパズル';
    el.btnShareX.href =
      'https://twitter.com/intent/tweet?text=' +
      encodeURIComponent(shareText) +
      '&url=' +
      encodeURIComponent(url);
    el.btnShareLine.href =
      'https://line.me/R/share?text=' +
      encodeURIComponent(shareText + '\n' + url);

    el.modalShare.hidden = false;
  }

  function closeShareModal() {
    el.modalShare.hidden = true;
  }

  el.btnPublish.addEventListener('click', async function () {
    if (!hasPaintedStrokes()) {
      showCreateError('まずはキャンバスに何か描いてみてね！');
      return;
    }
    clearCreateError();

    try {
      const token = await Codec.encodePuzzle({
        strokes: createState.strokes,
        gridSize: createState.gridSize,
        effect: createState.effect,
        message: createState.message
      });
      createState.lastToken = token;
      createState.lastBg = createState.bg;
      const url = buildShareUrl(token, createState.bg);
      const unlockedNow = unlockAwardIfNeeded();
      if (!unlockedNow) {
        Sound.playSwap();
      }
      openShareModal(url);
    } catch (err) {
      showCreateError('URLの作成に失敗しました: ' + (err && err.message ? err.message : '不明なエラー'));
    }
  });

  el.btnCopyUrl.addEventListener('click', async function () {
    const url = el.shareUrlInput.value;
    let ok = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        ok = true;
      } catch (_) {}
    }
    if (!ok) {
      el.shareUrlInput.select();
      el.shareUrlInput.setSelectionRange(0, url.length);
      try {
        ok = document.execCommand('copy');
      } catch (_) {}
    }
    if (ok) {
      Sound.playTap();
      el.copyFeedback.textContent = '✅ URLをコピーしたよ！そのままLINEやXに貼れます';
    } else {
      el.copyFeedback.textContent = 'URLを選択して手動でコピーしてください';
    }
  });

  el.btnTestPlay.addEventListener('click', function () {
    if (!createState.lastToken) return;
    closeShareModal();
    const targetHash = buildShareHash(createState.lastToken, createState.lastBg);
    if (global.location.hash === targetHash) {
      handleRoute();
    } else {
      global.location.hash = targetHash;
    }
  });

  el.btnCloseShare.addEventListener('click', closeShareModal);
  el.modalShare.addEventListener('click', function (e) {
    if (e.target === el.modalShare) closeShareModal();
  });

  // ==========================================================
  // Play Mode: Timer
  // ==========================================================

  function startTimer() {
    if (playState.timerId !== null) return;
    playState.startTime = performance.now();
    playState.timerId = setInterval(function () {
      playState.elapsedMs = performance.now() - playState.startTime;
      el.statTime.textContent = (playState.elapsedMs / 1000).toFixed(1) + 's';
    }, 100);
  }

  function stopTimer() {
    if (playState.timerId !== null) {
      clearInterval(playState.timerId);
      playState.timerId = null;
    }
    if (playState.startTime !== null && !playState.solved) {
      playState.elapsedMs = performance.now() - playState.startTime;
    }
  }

  // ==========================================================
  // Play Mode: Puzzle Board Setup & Swap Logic
  // ==========================================================

  function buildTilesFromPuzzle(puzzle) {
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = PUZZLE_SOURCE_SIZE;
    sourceCanvas.height = PUZZLE_SOURCE_SIZE;
    const sCtx = sourceCanvas.getContext('2d');
    Codec.renderStrokes(sCtx, puzzle.strokes, PUZZLE_SOURCE_SIZE, puzzle.bg);

    // Prepare solved overlay canvas
    el.solvedCanvas.width = PUZZLE_SOURCE_SIZE;
    el.solvedCanvas.height = PUZZLE_SOURCE_SIZE;
    const solvedCtx = el.solvedCanvas.getContext('2d');
    solvedCtx.drawImage(sourceCanvas, 0, 0);

    const n = puzzle.gridSize;
    const tilePx = PUZZLE_SOURCE_SIZE / n;
    const tiles = [];
    const expectedHashes = [];

    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const tc = document.createElement('canvas');
        tc.width = tilePx;
        tc.height = tilePx;
        const tCtx = tc.getContext('2d');
        tCtx.drawImage(
          sourceCanvas,
          col * tilePx, row * tilePx, tilePx, tilePx,
          0, 0, tilePx, tilePx
        );
        const visualHash = computeTileHash(tc);
        const id = row * n + col;
        tiles.push({ id: id, canvas: tc, visualHash: visualHash });
        expectedHashes.push(visualHash);
      }
    }

    return { tiles: tiles, expectedHashes: expectedHashes };
  }

  function isBoardSolved(board, expectedHashes) {
    for (let i = 0; i < board.length; i++) {
      if (board[i].visualHash !== expectedHashes[i]) {
        return false;
      }
    }
    return true;
  }

  function countVisuallyMisplaced(board, expectedHashes) {
    let misplaced = 0;
    for (let i = 0; i < board.length; i++) {
      if (board[i].visualHash !== expectedHashes[i]) {
        misplaced++;
      }
    }
    return misplaced;
  }

  function shuffleBoard(tiles, expectedHashes) {
    const arr = tiles.slice();
    // Check if there are at least 2 visually distinct tiles
    const uniqueSet = new Set(expectedHashes);
    if (uniqueSet.size < 2) {
      return arr;
    }

    let best = null;
    let bestMisplaced = -1;

    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = tiles.slice();
      for (let i = candidate.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = candidate[i];
        candidate[i] = candidate[j];
        candidate[j] = tmp;
      }
      const misplaced = countVisuallyMisplaced(candidate, expectedHashes);
      if (misplaced > bestMisplaced) {
        bestMisplaced = misplaced;
        best = candidate;
      }
      if (misplaced >= Math.min(uniqueSet.size, Math.ceil(tiles.length * 0.6))) {
        return candidate;
      }
    }

    if (best && !isBoardSolved(best, expectedHashes)) {
      return best;
    }

    // Fallback: guarantee swap of two visually different tiles
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[i].visualHash !== arr[j].visualHash) {
          const tmp = arr[i];
          arr[i] = arr[j];
          arr[j] = tmp;
          return arr;
        }
      }
    }
    return arr;
  }

  function renderPuzzleGrid(swappedSlots) {
    const n = playState.puzzle.gridSize;
    el.puzzleGrid.style.gridTemplateColumns = 'repeat(' + n + ', 1fr)';
    el.puzzleGrid.style.gridTemplateRows = 'repeat(' + n + ', 1fr)';
    el.puzzleGrid.innerHTML = '';

    for (let slot = 0; slot < playState.board.length; slot++) {
      const tile = playState.board[slot];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'puzzle-tile';
      btn.setAttribute('aria-label', 'ピース ' + (slot + 1));

      if (playState.selectedSlot === slot) {
        btn.classList.add('is-selected');
      }
      if (swappedSlots && swappedSlots.indexOf(slot) !== -1) {
        btn.classList.add('is-swapped');
      }

      btn.appendChild(tile.canvas);
      btn.addEventListener('click', (function (s) {
        return function () {
          onTileTap(s);
        };
      })(slot));

      el.puzzleGrid.appendChild(btn);
    }
  }

  function onTileTap(slot) {
    if (playState.solved) return;

    if (playState.selectedSlot === null) {
      playState.selectedSlot = slot;
      Sound.playTap();
      renderPuzzleGrid();
      return;
    }

    if (playState.selectedSlot === slot) {
      playState.selectedSlot = null;
      Sound.playTap();
      renderPuzzleGrid();
      return;
    }

    // Swap selectedSlot <-> slot
    const from = playState.selectedSlot;
    const tmp = playState.board[from];
    playState.board[from] = playState.board[slot];
    playState.board[slot] = tmp;
    playState.selectedSlot = null;

    if (playState.startTime === null) {
      startTimer();
    }
    playState.moves++;
    el.statMoves.textContent = String(playState.moves);

    Sound.playSwap();
    renderPuzzleGrid([from, slot]);

    if (isBoardSolved(playState.board, playState.expectedHashes)) {
      onPuzzleSolved();
    }
  }

  function triggerPlayRevealFx() {
    const puzzle = playState.puzzle;
    if (!puzzle) return;

    FX.playEffect(puzzle.effect, {
      stageEl: el.puzzleStage,
      targetCard: el.puzzleCard,
      stampEl: el.stageStamp,
      isModal: false
    });
  }

  function onPuzzleSolved() {
    playState.solved = true;
    if (playState.startTime !== null) {
      playState.elapsedMs = performance.now() - playState.startTime;
    }
    stopTimer();
    const secStr = (playState.elapsedMs / 1000).toFixed(1);
    el.statTime.textContent = secStr + 's';

    // Seamless full artwork reveal
    el.solvedCanvas.hidden = false;
    el.playInstruction.textContent = '✨ パズル完成！！ ✨';
    el.playFooterHint.hidden = true;

    const msg = (playState.puzzle.message || '').trim();
    if (msg) {
      el.revealMessageText.textContent = msg;
      el.revealMessageBox.hidden = false;
    } else {
      el.revealMessageBox.hidden = true;
    }

    triggerPlayRevealFx();

    el.resultSummary.textContent =
      'クリア記録：' + playState.moves + '手 / ' + secStr + '秒';
    el.playResultActions.hidden = false;
  }

  function startPuzzleRound(puzzle) {
    FX.stopAll({ targetCard: el.puzzleCard, stampEl: el.stageStamp });
    stopTimer();

    playState.puzzle = puzzle;
    const built = buildTilesFromPuzzle(puzzle);
    playState.tiles = built.tiles;
    playState.expectedHashes = built.expectedHashes;
    playState.board = shuffleBoard(built.tiles, built.expectedHashes);
    playState.selectedSlot = null;
    playState.moves = 0;
    playState.startTime = null;
    playState.elapsedMs = 0;
    playState.solved = false;

    el.statMoves.textContent = '0';
    el.statTime.textContent = '0.0s';
    el.playInstruction.textContent = '2枚のピースをタップして入れ替えよう！';
    el.solvedCanvas.hidden = true;
    el.stageStamp.hidden = true;
    el.revealMessageBox.hidden = true;
    el.playResultActions.hidden = true;
    el.playFooterHint.hidden = false;

    showView('play');
    renderPuzzleGrid();
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Play Mode Buttons
  el.btnReplyDraw.addEventListener('click', goToCreateMode);
  el.btnMakeOwnEarly.addEventListener('click', goToCreateMode);
  el.btnErrorCreate.addEventListener('click', goToCreateMode);

  el.btnReplayFx.addEventListener('click', function () {
    triggerPlayRevealFx();
  });

  el.btnReplayPuzzle.addEventListener('click', function () {
    if (!playState.puzzle) return;
    Sound.playTap();
    startPuzzleRound(playState.puzzle);
  });

  el.btnShareResultX.addEventListener('click', function () {
    const secStr = (playState.elapsedMs / 1000).toFixed(1);
    const text =
      'お絵描きパズルを ' + playState.moves + '手（' + secStr + '秒）でクリア！🎨🧩\n#お絵描きパズル';
    const shareUrl =
      'https://twitter.com/intent/tweet?text=' +
      encodeURIComponent(text) +
      '&url=' +
      encodeURIComponent(global.location.href);
    global.open(shareUrl, '_blank', 'noopener,noreferrer');
  });

  // ==========================================================
  // Header Controls & Routing
  // ==========================================================

  el.btnHome.addEventListener('click', goToCreateMode);

  el.btnSound.addEventListener('click', function () {
    const muted = Sound.toggleMute();
    el.soundIcon.textContent = muted ? '🔇' : '🔊';
    el.btnSound.classList.toggle('is-muted', muted);
    if (!muted) {
      Sound.playTap();
    }
  });

  async function handleRoute() {
    closeShareModal();
    closePreviewModal();

    const route = extractRouteParamsFromLocation();
    if (!route.token) {
      showView('create');
      updatePaletteUI();
      renderTemplatePicker(false);
      redrawCreateCanvas();
      return;
    }

    try {
      const puzzle = await Codec.decodePuzzle(route.token);
      puzzle.bg = route.bg;
      startPuzzleRound(puzzle);
    } catch (err) {
      console.error('Failed to decode puzzle:', err);
      showView('error');
    }
  }

  global.addEventListener('hashchange', handleRoute);

  // Keyboard shortcuts: Escape closes modals, Ctrl+Z / Cmd+Z undoes last stroke
  global.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!el.modalShare.hidden) closeShareModal();
      if (!el.modalPreview.hidden) closePreviewModal();
      return;
    }

    const isUndoKey =
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      !e.altKey &&
      e.key &&
      e.key.toLowerCase() === 'z';

    if (isUndoKey) {
      const activeEl = document.activeElement;
      const tag = activeEl ? activeEl.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (activeEl && activeEl.isContentEditable)) {
        return;
      }
      if (!el.viewCreate.hidden && el.modalShare.hidden && el.modalPreview.hidden) {
        e.preventDefault();
        undoLastStroke();
      }
    }
  });

  // Initial boot
  updatePaletteUI();
  renderTemplatePicker(false);
  applyCanvasTransform();
  redrawCreateCanvas();
  handleRoute();
})(window);
