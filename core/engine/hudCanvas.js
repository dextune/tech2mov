/**
 * Shared 270x480 native pixel HUD renderer (core/engine)
 * - English/ASCII/digits: built-in 5x7 bitmap font with zero external font dependencies
 * - Unicode fallback: offscreen canvas rendering + binary alpha threshold for crisp 1px dot glyphs
 * - Supports dynamic 4-6 stage timeline bar (stages, totalLabel, unit), generic counter, and optional watermark
 */

export const FONT_5X7 = {
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  ';': ['00000', '00100', '00100', '00000', '00100', '00100', '01000'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
};

const DEFAULT_STAGES = ['FIRE', 'GAS', 'UNLOCK', 'EJECT', 'FEED', 'LOCK'];
const KO_FONT_STACK = '"DungGeunMo", "NeoDunggeunmo", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

function hasUnicodeChars(text) {
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) > 127) return true;
  }
  return false;
}

export class PixelHUD {
  constructor(canvas, width = 270, height = 480, options = {}) {
    this.canvas = canvas;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.w = width;
    this.h = height;
    this.defaultStages = options.stages || DEFAULT_STAGES;
    this.defaultTotalLabel = options.totalLabel || 'OF 83 MS';
    this.glyphCache = new Map();

    // Offscreen canvas for binary-thresholded Unicode pixel glyph stamps
    if (typeof document !== 'undefined') {
      this._scratchCanvas = document.createElement('canvas');
      this._scratchCanvas.width = 260;
      this._scratchCanvas.height = 36;
      this._scratchCtx = this._scratchCanvas.getContext('2d', { willReadFrequently: true });
    }
  }

  clear() {
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  drawPanel(x, y, w, h, borderColor = '#e6f0ff', bgColor = 'rgba(7, 13, 24, 0.88)') {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    this.rect(x, y, w, h, bgColor);
    this.rect(x, y, w, 1, borderColor);
    this.rect(x, y + h - 1, w, 1, borderColor);
    this.rect(x, y, 1, h, borderColor);
    this.rect(x + w - 1, y, 1, h, borderColor);
  }

  /**
   * Rasterize and cache a Unicode string as an alpha-thresholded binary bitmap mask.
   */
  _getUnicodeMask(text, bold = false) {
    const key = `${bold ? 'B' : 'N'}:${text}`;
    if (this.glyphCache.has(key)) return this.glyphCache.get(key);
    if (!this._scratchCtx) return { width: text.length * 8, height: 9, pixels: [] };

    const fontPx = 10;
    const sctx = this._scratchCtx;
    sctx.font = `${bold ? 'bold ' : ''}${fontPx}px ${KO_FONT_STACK}`;
    const measuredW = Math.min(256, Math.max(1, Math.ceil(sctx.measureText(text).width) + 2));
    const h = 12;

    sctx.clearRect(0, 0, measuredW + 2, h + 2);
    sctx.font = `${bold ? 'bold ' : ''}${fontPx}px ${KO_FONT_STACK}`;
    sctx.fillStyle = '#ffffff';
    sctx.textBaseline = 'top';
    sctx.fillText(text, 0, 1);

    const img = sctx.getImageData(0, 0, measuredW, h).data;
    const pixels = [];
    let maxX = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < measuredW; x++) {
        const alpha = img[(y * measuredW + x) * 4 + 3];
        if (alpha >= 92) {
          pixels.push([x, y]);
          if (x + 1 > maxX) maxX = x + 1;
        }
      }
    }
    const mask = { width: Math.max(1, maxX), height: h, pixels };
    if (this.glyphCache.size > 512) this.glyphCache.clear();
    this.glyphCache.set(key, mask);
    return mask;
  }

  measureText(text, scale = 1, letterSpacing = 1, bold = false) {
    if (!text) return 0;
    const str = String(text);
    if (hasUnicodeChars(str)) {
      const mask = this._getUnicodeMask(str, bold);
      return mask.width * scale;
    }
    const chW = (5 + (bold ? 1 : 0)) * scale;
    return str.length * (chW + letterSpacing * scale) - letterSpacing * scale;
  }

  drawText(text, x, y, color = '#ffffff', scale = 1, align = 'left', bold = false, shadow = true) {
    if (!text) return;
    const raw = String(text);
    if (hasUnicodeChars(raw)) {
      const mask = this._getUnicodeMask(raw, bold);
      const w = mask.width * scale;
      let ox = Math.round(x);
      if (align === 'center') ox = Math.round(x - w / 2);
      else if (align === 'right') ox = Math.round(x - w);
      const oy = Math.round(y) - scale;

      const stamp = (dx, dy, col) => {
        this.ctx.fillStyle = col;
        for (let i = 0; i < mask.pixels.length; i++) {
          const [px, py] = mask.pixels[i];
          this.ctx.fillRect(ox + dx + px * scale, oy + dy + py * scale, scale, scale);
        }
      };
      if (shadow) stamp(1, 1, 'rgba(0,0,0,0.85)');
      stamp(0, 0, color);
      return;
    }

    const str = raw.toUpperCase();
    const spacing = 1;
    const w = this.measureText(str, scale, spacing, bold);
    let ox = Math.round(x);
    if (align === 'center') ox = Math.round(x - w / 2);
    else if (align === 'right') ox = Math.round(x - w);
    const oy = Math.round(y);

    const drawPass = (dx, dy, col) => {
      this.ctx.fillStyle = col;
      let cx = ox + dx;
      const step = (5 + (bold ? 1 : 0) + spacing) * scale;
      for (let i = 0; i < str.length; i++) {
        const glyph = FONT_5X7[str[i]] || FONT_5X7[' '];
        for (let r = 0; r < 7; r++) {
          const row = glyph[r];
          for (let c = 0; c < 5; c++) {
            if (row[c] === '1') {
              this.ctx.fillRect(cx + c * scale, oy + dy + r * scale, scale, scale);
              if (bold) {
                this.ctx.fillRect(cx + (c + 1) * scale, oy + dy + r * scale, scale, scale);
              }
            }
          }
        }
        cx += step;
      }
    };

    if (shadow) drawPass(1, 1, 'rgba(0,0,0,0.85)');
    drawPass(0, 0, color);
  }

  drawPixelLine(x0, y0, x1, y1, color = '#ffffff', thickness = 1) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    this.ctx.fillStyle = color;
    while (true) {
      this.ctx.fillRect(x0, y0, thickness, thickness);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  drawYellowArrow(points, color = '#ffd836', outlineColor = '#0a0e16') {
    if (!points || points.length < 2) return;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      this.drawPixelLine(a.x - 1, a.y - 1, b.x - 1, b.y - 1, outlineColor, 4);
    }
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      this.drawPixelLine(a.x, a.y, b.x, b.y, color, 2);
    }

    const p1 = points[points.length - 2];
    const p2 = points[points.length - 1];
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const headLen = 7;
    const left = {
      x: p2.x - Math.cos(ang - 0.6) * headLen,
      y: p2.y - Math.sin(ang - 0.6) * headLen,
    };
    const right = {
      x: p2.x - Math.cos(ang + 0.6) * headLen,
      y: p2.y - Math.sin(ang + 0.6) * headLen,
    };
    this.drawPixelLine(p2.x - 1, p2.y - 1, left.x - 1, left.y - 1, outlineColor, 4);
    this.drawPixelLine(p2.x - 1, p2.y - 1, right.x - 1, right.y - 1, outlineColor, 4);
    this.drawPixelLine(p2.x, p2.y, left.x, left.y, color, 2);
    this.drawPixelLine(p2.x, p2.y, right.x, right.y, color, 2);
  }

  drawSpeedBadge(badge, palette = null) {
    if (!badge) return;
    const isReal = badge.mode === 'REAL';
    const text = badge.text;
    const textW = this.measureText(text, 1, 1, true);
    const padX = 6;
    const iconW = 9;
    const boxW = Math.min(this.w - 8, iconW + textW + padX * 2);
    const boxH = 15;
    const x = 4;
    const y = 4;

    const border = palette?.border || '#dce8f8';
    const bg = palette?.bg || 'rgba(6, 12, 22, 0.9)';
    const realCol = palette?.gold || '#ffba38';
    const slowCol = palette?.accent || '#4be0ff';

    this.drawPanel(x, y, boxW, boxH, border, bg);

    if (isReal) {
      this.ctx.fillStyle = realCol;
      for (let i = 0; i < 5; i++) {
        this.ctx.fillRect(x + 5 + i, y + 4 + Math.floor(i / 2), 1, 7 - i);
      }
      this.drawText(text, x + iconW + 4, y + 4, realCol, 1, 'left', true, false);
    } else {
      this.rect(x + 5, y + 4, 2, 7, slowCol);
      this.rect(x + 9, y + 4, 2, 7, slowCol);
      this.drawText(text, x + iconW + 6, y + 4, slowCol, 1, 'left', true, false);
    }
  }

  drawIntroCard(intro, palette = null) {
    if (!intro) return;
    const x = 18;
    const y = 34;
    const w = this.w - 36;
    const h = intro.showHow ? 62 : 56;
    this.drawPanel(x, y, w, h, palette?.border || '#e8f2ff', palette?.bg || 'rgba(7, 14, 26, 0.92)');

    const numVal = intro.value ?? intro.shots ?? 0;
    const numStr = String(numVal);
    const numX = String(numStr).length >= 2 ? x + 52 : x + 66;
    this.drawText(numStr, numX, y + 10, palette?.text || '#ffffff', 3, 'center', true, true);

    this.drawText(intro.unitLine1 || 'SHOTS', x + 104, y + 11, palette?.text || '#ffffff', 2, 'left', true, false);
    this.drawText(intro.unitLine2 || 'A SECOND.', x + 105, y + 29, palette?.accent || '#4be0ff', 1, 'left', false, false);

    if (intro.showHow) {
      this.drawText(intro.question || 'HOW?', this.w / 2, y + 42, palette?.gold || '#ff9d2e', 2, 'center', true, true);
    }
  }

  drawTitleBox(title, palette = null) {
    if (!title) return;
    const line1Full = title.line1 || '';
    const line2Full = title.line2 || '';
    const totalChars = line1Full.length + line2Full.length;
    const visibleChars = Math.min(totalChars, Math.max(1, Math.floor((title.progress ?? 1) * totalChars)));

    const l1 = line1Full.slice(0, Math.min(line1Full.length, visibleChars));
    const l2 = visibleChars > line1Full.length ? line2Full.slice(0, visibleChars - line1Full.length) : '';

    const maxW = Math.max(
      this.measureText(line1Full, 1, 1, true),
      this.measureText(line2Full, 1, 1, true)
    );
    const padX = 10;
    const boxW = Math.min(this.w - 16, Math.max(120, maxW + padX * 2));
    const boxH = line2Full ? 27 : 17;
    const x = Math.round((this.w - boxW) / 2);
    const y = 39;

    this.drawPanel(x, y, boxW, boxH, palette?.border || '#e8f2ff', palette?.bg || 'rgba(6, 12, 22, 0.92)');
    this.drawText(l1, this.w / 2, y + 5, title.color1 || palette?.text || '#ffffff', 1, 'center', true, false);
    if (line2Full) {
      this.drawText(l2, this.w / 2, y + 15, title.color2 || palette?.accent || '#4be0ff', 1, 'center', true, false);
    }
  }

  drawCallout(label, targetX, targetY, offsetX = 16, offsetY = -18, palette = null) {
    if (!Number.isFinite(targetX) || !Number.isFinite(targetY)) return;
    const bottomSafeY = this.h - 57;
    if (targetY > bottomSafeY - 2 || targetY < 18 || targetX < -10 || targetX > this.w + 10) {
      return;
    }

    const tx = Math.max(3, Math.min(this.w - 4, Math.round(targetX)));
    const ty = Math.max(20, Math.min(bottomSafeY - 3, Math.round(targetY)));
    const textW = this.measureText(label, 1, 1, false);
    const boxW = Math.min(this.w - 12, textW + 8);
    const boxH = hasUnicodeChars(String(label)) ? 13 : 11;

    let bx = Math.round(tx + offsetX);
    let by = Math.round(ty + offsetY);
    bx = Math.max(6, Math.min(this.w - boxW - 6, bx));
    by = Math.max(70, Math.min(bottomSafeY - boxH - 4, by));

    const anchorX = tx < bx ? bx : tx > bx + boxW ? bx + boxW : bx + Math.floor(boxW / 2);
    const anchorY = ty < by ? by : ty > by + boxH ? by + boxH : by + Math.floor(boxH / 2);

    this.drawPixelLine(anchorX, anchorY, tx, ty, '#f0f6ff', 1);
    this.rect(tx - 1, ty - 1, 3, 3, '#ffffff');
    this.drawPanel(bx, by, boxW, boxH, palette?.calloutBorder || '#6b7fa0', palette?.bg || 'rgba(7, 13, 24, 0.92)');
    this.drawText(label, bx + 4, by + 2, palette?.text || '#f5faff', 1, 'left', false, false);
  }

  drawTimelineBar(tl, palette = null) {
    if (!tl || !tl.visible) return;
    const stages = Array.isArray(tl.stages) && tl.stages.length > 0 ? tl.stages : this.defaultStages;
    const stageCount = stages.length;
    const unit = tl.unit || 'MS';
    const totalLabel = tl.totalLabel || (tl.totalMs ? `OF ${tl.totalMs} ${unit}` : this.defaultTotalLabel);

    const x = 4;
    const w = this.w - 8;
    const h = 39;
    const y = this.h - h - 18;

    this.drawPanel(x, y, w, h, palette?.border || '#e8f2ff', palette?.bg || 'rgba(6, 12, 22, 0.94)');

    const msVal = Number(tl.ms || 0);
    const msStr = msVal < 10 ? msVal.toFixed(2) : msVal.toFixed(1);
    this.drawText(`${msStr} ${unit}`, x + 5, y + 5, palette?.gold || '#ffd836', 1, 'left', true, false);
    this.drawText(totalLabel, x + w - 5, y + 6, palette?.muted || '#c4d2e4', 1, 'right', false, false);

    const tabY = y + 22;
    const tabH = 13;
    const gap = 2;
    const totalInnerW = w - 8;
    const tabW = Math.floor((totalInnerW - gap * (stageCount - 1)) / stageCount);

    for (let i = 0; i < stageCount; i++) {
      const tx = x + 4 + i * (tabW + gap);
      const isDone = i < tl.stageIndex;
      const isActive = i === tl.stageIndex;

      let bg = 'rgba(18, 28, 44, 0.85)';
      let textCol = '#7c8ca4';
      if (isDone) {
        bg = 'rgba(20, 96, 78, 0.9)';
        textCol = '#7ff0cc';
      } else if (isActive) {
        bg = 'rgba(16, 108, 156, 0.95)';
        textCol = '#ffffff';
      }

      this.rect(tx, tabY, tabW, tabH, bg);
      if (isActive) {
        const p = Math.max(0.06, Math.min(1, tl.stageProgress || 0));
        this.rect(tx, tabY + tabH - 2, Math.round(tabW * p), 2, palette?.accent || '#5ce6ff');
      }
      this.drawText(stages[i], tx + Math.floor(tabW / 2), tabY + 3, textCol, 1, 'center', isActive, false);
    }
  }

  drawRoundsCounter(counter, palette = null) {
    if (!counter || !counter.visible) return;
    const label = counter.label || 'ROUNDS';
    const emptyLabel = counter.emptyLabel || 'EMPTY';
    const w = Math.max(52, this.measureText(label, 1, 1, false) + 12);
    const h = 24;
    const x = this.w - w - 6;
    const y = this.h - h - 18;

    if (counter.empty) {
      this.drawPanel(x, y, w, h, palette?.gate || '#ff5c5c', 'rgba(30, 8, 12, 0.92)');
      this.drawText(emptyLabel, x + w / 2, y + 9, palette?.gate || '#ff5c5c', 1, 'center', true, false);
    } else {
      this.drawPanel(x, y, w, h, palette?.border || '#e8f2ff', palette?.bg || 'rgba(6, 12, 22, 0.92)');
      this.drawText(label, x + w / 2, y + 4, palette?.muted || '#b8c8dc', 1, 'center', false, false);
      this.drawText(String(counter.count), x + w / 2, y + 13, palette?.text || '#ffffff', 1, 'center', true, false);
    }
  }

  /**
   * Render an optional user-specified watermark/channel caption (never copy third-party watermarks)
   */
  drawWatermark(wm) {
    if (!wm || !wm.text) return;
    const x = wm.x ?? this.w - 6;
    const y = wm.y ?? 7;
    const align = wm.align ?? 'right';
    this.drawText(wm.text, x, y, wm.color || 'rgba(196, 212, 232, 0.72)', 1, align, false, true);
  }
}
