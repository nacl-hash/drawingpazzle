/* ==========================================================
   js/codec.js — Stroke Renderer & Serverless URL Codec
   ========================================================== */
(function (global) {
  'use strict';

  const COLORS = ['#1E1E24', '#EF4444', '#2563EB']; // 0: Black, 1: Red, 2: Blue (3: Eraser)
  const CHALK_COLORS = ['#F8FAFC', '#FB7185', '#60A5FA']; // 0: White chalk, 1: Pink chalk, 2: Light-blue chalk
  const ERASER_COLOR = 3;
  // Width ratios relative to canvas size. Index 0 is default ("ふつう") for backward compatibility.
  const WIDTH_RATIOS = [0.042, 0.020, 0.076]; // 0: ふつう, 1: ほそ, 2: ぶと
  const EFFECTS = ['impact', 'celebrate', 'horror'];
  const VERSION = 1;
  const MAX_CHUNK_POINTS = 250;

  let scratchCanvas = null;
  let scratchCtx = null;

  function getScratchLayer(size) {
    if (!scratchCanvas) {
      scratchCanvas = document.createElement('canvas');
      scratchCtx = scratchCanvas.getContext('2d');
    }
    if (scratchCanvas.width !== size || scratchCanvas.height !== size) {
      scratchCanvas.width = size;
      scratchCanvas.height = size;
    } else {
      scratchCtx.clearRect(0, 0, size, size);
    }
    return { canvas: scratchCanvas, ctx: scratchCtx };
  }

  // --- Base64URL Helpers ---
  function bytesToBase64Url(bytes) {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    const clean = str.replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
    const binary = atob(clean + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  // --- Native Stream Deflate Helpers ---
  async function compressDeflateRaw(bytes) {
    if (typeof CompressionStream === 'undefined') {
      return null;
    }
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      const bufPromise = new Response(cs.readable).arrayBuffer();
      writer.write(bytes);
      writer.close();
      const buf = await bufPromise;
      return new Uint8Array(buf);
    } catch (_) {
      return null;
    }
  }

  async function decompressDeflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream is not supported in this browser.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    const bufPromise = new Response(ds.readable).arrayBuffer();
    writer.write(bytes);
    writer.close();
    const buf = await bufPromise;
    return new Uint8Array(buf);
  }

  // --- Serialize Puzzle Data -> Compact URL Token ---
  async function encodePuzzle(data) {
    const gridBit = data.gridSize === 4 ? 1 : 0;
    const effectIdx = Math.max(0, EFFECTS.indexOf(data.effect));
    const header = ((VERSION & 0x03) << 6) | ((gridBit & 0x01) << 5) | ((effectIdx & 0x03) << 3);

    const textEncoder = new TextEncoder();
    const rawMsg = (data.message || '').trim().slice(0, 40);
    let msgBytes = textEncoder.encode(rawMsg);
    if (msgBytes.length > 200) {
      msgBytes = msgBytes.slice(0, 200);
    }

    // Split long strokes into chunks of <= 250 points (overlapping 1 point so continuity is seamless)
    const chunks = [];
    for (const stroke of data.strokes || []) {
      if (!stroke.points || stroke.points.length === 0) continue;
      const color = Math.max(0, Math.min(ERASER_COLOR, stroke.color | 0));
      const sizeIdx = Math.max(0, Math.min(WIDTH_RATIOS.length - 1, stroke.size | 0));
      let idx = 0;
      while (idx < stroke.points.length && chunks.length < 255) {
        const end = Math.min(idx + MAX_CHUNK_POINTS, stroke.points.length);
        const pts = stroke.points.slice(idx, end);
        chunks.push({ color, size: sizeIdx, points: pts });
        if (end >= stroke.points.length) break;
        idx = end - 1; // Overlap 1 point to keep curve unbroken
      }
    }

    // Calculate total raw binary size
    let totalLen = 2 + msgBytes.length + 1;
    for (const c of chunks) {
      totalLen += 2 + c.points.length * 2;
    }

    const raw = new Uint8Array(totalLen);
    let offset = 0;
    raw[offset++] = header;
    raw[offset++] = msgBytes.length;
    raw.set(msgBytes, offset);
    offset += msgBytes.length;
    raw[offset++] = chunks.length;

    for (const c of chunks) {
      // Pack width index (bits 2-3) and color/eraser index (bits 0-1) into 1 byte
      raw[offset++] = ((c.size & 0x03) << 2) | (c.color & 0x03);
      raw[offset++] = c.points.length;
      for (const pt of c.points) {
        raw[offset++] = Math.max(0, Math.min(255, Math.round(pt[0])));
        raw[offset++] = Math.max(0, Math.min(255, Math.round(pt[1])));
      }
    }

    // Compress if smaller
    const compressed = await compressDeflateRaw(raw);
    let payload;
    if (compressed && compressed.length < raw.length) {
      payload = new Uint8Array(1 + compressed.length);
      payload[0] = 1; // deflated
      payload.set(compressed, 1);
    } else {
      payload = new Uint8Array(1 + raw.length);
      payload[0] = 0; // raw
      payload.set(raw, 1);
    }

    return bytesToBase64Url(payload);
  }

  // --- Deserialize URL Token -> Puzzle Data ---
  async function decodePuzzle(token) {
    if (!token || typeof token !== 'string') {
      throw new Error('Empty puzzle token');
    }

    const payload = base64UrlToBytes(token.trim());
    if (payload.length < 4) {
      throw new Error('Payload too short');
    }

    const flag = payload[0];
    const body = payload.subarray(1);
    let raw;
    if (flag === 1) {
      raw = await decompressDeflateRaw(body);
    } else if (flag === 0) {
      raw = body;
    } else {
      throw new Error('Unknown compression flag');
    }

    let offset = 0;
    if (raw.length < 3) throw new Error('Corrupt header');

    const header = raw[offset++];
    const version = (header >> 6) & 0x03;
    if (version !== VERSION) {
      throw new Error('Unsupported puzzle version: ' + version);
    }

    const gridSize = ((header >> 5) & 0x01) === 1 ? 4 : 3;
    const effectIdx = (header >> 3) & 0x03;
    const effect = EFFECTS[effectIdx] || 'impact';

    const msgLen = raw[offset++];
    if (offset + msgLen + 1 > raw.length) {
      throw new Error('Corrupt message bounds');
    }
    const textDecoder = new TextDecoder();
    const message = textDecoder.decode(raw.subarray(offset, offset + msgLen));
    offset += msgLen;

    const strokeCount = raw[offset++];
    const strokes = [];

    for (let s = 0; s < strokeCount; s++) {
      if (offset + 2 > raw.length) throw new Error('Corrupt stroke header');
      const styleByte = raw[offset++];
      const color = styleByte & 0x03;
      const sizeIdx = (styleByte >> 2) & 0x03;
      const ptCount = raw[offset++];
      if (offset + ptCount * 2 > raw.length) throw new Error('Corrupt stroke points');
      const points = [];
      for (let p = 0; p < ptCount; p++) {
        const x = raw[offset++];
        const y = raw[offset++];
        points.push([x, y]);
      }
      strokes.push({
        color: color <= ERASER_COLOR ? color : 0,
        size: sizeIdx < WIDTH_RATIOS.length ? sizeIdx : 0,
        points
      });
    }

    if (strokes.length === 0) {
      throw new Error('Puzzle contains no strokes');
    }

    return { strokes, gridSize, effect, message };
  }

  // --- Shared Smooth Fat-Marker Canvas Renderer (Background + Strokes Composite) ---
  function getPaletteForBg(bgId) {
    return bgId === 'blackboard' ? CHALK_COLORS : COLORS;
  }

  function renderStrokes(ctx, strokes, size, bgId) {
    ctx.save();
    if (global.OekakiTemplates && typeof global.OekakiTemplates.drawBackground === 'function') {
      global.OekakiTemplates.drawBackground(ctx, bgId || 'plain', size);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
    }

    if (strokes && strokes.length > 0) {
      const layer = getScratchLayer(size);
      const lCtx = layer.ctx;
      const palette = getPaletteForBg(bgId);
      const scale = size / 255;

      lCtx.save();
      lCtx.lineCap = 'round';
      lCtx.lineJoin = 'round';

      for (const stroke of strokes) {
        const pts = stroke.points;
        if (!pts || pts.length === 0) continue;

        const isEraser = stroke.color === ERASER_COLOR;
        const widthRatio = WIDTH_RATIOS[stroke.size] || WIDTH_RATIOS[0];
        const lineWidth = Math.max(3, size * widthRatio * (isEraser ? 1.35 : 1));
        lCtx.lineWidth = lineWidth;

        if (isEraser) {
          lCtx.globalCompositeOperation = 'destination-out';
          lCtx.strokeStyle = 'rgba(0,0,0,1)';
          lCtx.fillStyle = 'rgba(0,0,0,1)';
        } else {
          lCtx.globalCompositeOperation = 'source-over';
          const color = palette[stroke.color] || palette[0];
          lCtx.strokeStyle = color;
          lCtx.fillStyle = color;
        }

        if (pts.length === 1) {
          lCtx.beginPath();
          lCtx.arc(pts[0][0] * scale, pts[0][1] * scale, lineWidth / 2, 0, Math.PI * 2);
          lCtx.fill();
          continue;
        }

        lCtx.beginPath();
        lCtx.moveTo(pts[0][0] * scale, pts[0][1] * scale);

        if (pts.length === 2) {
          lCtx.lineTo(pts[1][0] * scale, pts[1][1] * scale);
        } else {
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = ((pts[i][0] + pts[i + 1][0]) * 0.5) * scale;
            const midY = ((pts[i][1] + pts[i + 1][1]) * 0.5) * scale;
            lCtx.quadraticCurveTo(pts[i][0] * scale, pts[i][1] * scale, midX, midY);
          }
          const last = pts[pts.length - 1];
          lCtx.lineTo(last[0] * scale, last[1] * scale);
        }
        lCtx.stroke();
      }

      lCtx.restore();
      ctx.drawImage(layer.canvas, 0, 0);
    }

    ctx.restore();
  }

  global.OekakiCodec = {
    COLORS,
    CHALK_COLORS,
    ERASER_COLOR,
    WIDTH_RATIOS,
    EFFECTS,
    getPaletteForBg,
    encodePuzzle,
    decodePuzzle,
    renderStrokes
  };
})(window);
