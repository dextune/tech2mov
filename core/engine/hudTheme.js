/**
 * Shared Declarative HUD Theme, Layout & Preset Engine (core/engine/hudTheme.js)
 * - Makes changing UI layout positions, colors, and visual styles trivial via project.json ("ui" block)
 *   or URL query params (?preset=minimal-kinetic&debugUi=1) without rewriting HUD drawing code.
 * - Reuses PixelHUD's built-in 5x7 pure-ASCII bitmap renderer for razor-sharp 1px pixels at 270x480.
 *
 * Built-in presets:
 *   1) "classic-boxed"     : Traditional dark-navy bordered panels + 5-tab bar
 *   2) "minimal-kinetic"   : Borderless kinetic titles, elbow-leader pointers, vertical edge-tick meters, slim flow rail
 *   3) "blueprint-plate"   : Solid drafting top/bottom editorial bands with index framing & zero stage overlap
 *   4) "thermal-telemetry" : Dual hot/cold split telemetry header & bottom live dual-bar readout
 */

export const HUD_PRESETS = {
  'classic-boxed': {
    preset: 'classic-boxed',
    palette: {
      bg: 'rgba(6, 12, 22, 0.92)',
      border: '#e6f0ff',
      calloutBorder: '#6b7fa0',
      text: '#ffffff',
      muted: '#9cb0c9',
      accent: '#4be0ff',
      hot: '#ff8238',
      cold: '#4beeff',
      chra: '#58b4ff',
      gate: '#ff5c44',
      gold: '#ffd836',
      arrow: '#ffd836',
      arrowOutline: '#0a0e16',
      scrimTop: false,
      scrimBottom: false,
    },
    safeZone: { left: 6, right: 264, top: 70, bottom: 420 },
    slots: {
      speedBadge: { visible: true, x: 4, y: 4, style: 'boxed', showRightTag: false },
      intro: { x: 18, y: 34, style: 'boxed', showDivider: false },
      title: { x: 135, y: 39, style: 'boxed', accentRule: false },
      callouts: { style: 'boxed', clampSafeZone: true },
      bottomBar: { visible: true, x: 4, y: 423, height: 39, style: 'tabs' },
      counter: { x: 264, y: 438, align: 'right', style: 'boxed', scale: 1 },
      edgeMeters: { visible: false },
    },
  },

  'minimal-kinetic': {
    preset: 'minimal-kinetic',
    palette: {
      bg: 'rgba(6, 11, 20, 0.72)',
      border: '#56ecff',
      calloutBorder: '#56ecff',
      text: '#ffffff',
      muted: '#8aa4c2',
      accent: '#56ecff',
      hot: '#ff8238',
      cold: '#4beeff',
      chra: '#58b4ff',
      gate: '#ff5c44',
      gold: '#ffd836',
      arrow: '#ffd836',
      arrowOutline: 'rgba(8, 13, 22, 0.90)',
      scrimTop: true,
      scrimBottom: true,
    },
    safeZone: { left: 20, right: 250, top: 66, bottom: 420 },
    slots: {
      speedBadge: { visible: true, x: 7, y: 9, style: 'bare', showRightTag: true, rightTagSlow: '', rightTagReal: '30FPS' },
      intro: { x: 22, y: 36, style: 'bare', showDivider: true },
      title: { x: 135, y: 30, style: 'bare', accentRule: true },
      callouts: { style: 'elbow', clampSafeZone: true },
      bottomBar: { visible: true, x: 9, y: 456, height: 22, style: 'rail' },
      counter: { x: 135, y: 436, align: 'center', style: 'bare', scale: 2 },
      edgeMeters: {
        visible: true,
        ticks: 16,
        yBottom: 324,
        step: 10,
        left: { label: 'HOT', x: 4, field: 'hotHeat', minVal: 520, maxVal: 950, unit: 'C', decimals: 0 },
        right: { label: 'BAR', x: 266, field: 'boostBar', minVal: 0.0, maxVal: 1.8, unit: '', decimals: 1 },
      },
    },
  },

  'blueprint-plate': {
    preset: 'blueprint-plate',
    palette: {
      bg: '#102234',
      bandBg: '#0c1b2b',
      border: '#6ca0cc',
      calloutBorder: '#8ac0ee',
      text: '#f4f8fc',
      muted: '#8fb4d6',
      accent: '#7ce4ff',
      hot: '#ff9044',
      cold: '#62eaff',
      chra: '#6bb8ff',
      gate: '#ff664d',
      gold: '#ffe066',
      arrow: '#ffe066',
      arrowOutline: '#091522',
      scrimTop: false,
      scrimBottom: false,
    },
    safeZone: { left: 10, right: 260, top: 76, bottom: 416 },
    slots: {
      speedBadge: { visible: true, x: 8, y: 8, style: 'pill', showRightTag: true, rightTagSlow: 'SEC A-A', rightTagReal: 'FIG.01' },
      intro: { x: 18, y: 26, style: 'band', showDivider: true },
      title: { x: 135, y: 28, style: 'band', accentRule: true, bandHeight: 70 },
      callouts: { style: 'elbow', clampSafeZone: true },
      bottomBar: { visible: true, x: 8, y: 422, height: 50, style: 'band' },
      counter: { x: 135, y: 436, align: 'center', style: 'bare', scale: 2 },
      edgeMeters: { visible: false },
    },
  },

  'thermal-telemetry': {
    preset: 'thermal-telemetry',
    palette: {
      bg: 'rgba(10, 12, 20, 0.88)',
      border: '#ff8838',
      calloutBorder: '#4beeff',
      text: '#ffffff',
      muted: '#a6b4c8',
      accent: '#ff8838',
      hot: '#ff6828',
      cold: '#38e8ff',
      chra: '#58b4ff',
      gate: '#ff4838',
      gold: '#ffd836',
      arrow: '#ffd836',
      arrowOutline: '#0a0c14',
      scrimTop: true,
      scrimBottom: true,
    },
    safeZone: { left: 12, right: 258, top: 72, bottom: 414 },
    slots: {
      speedBadge: { visible: true, x: 8, y: 8, style: 'pill', showRightTag: true, rightTagSlow: 'THERMAL', rightTagReal: 'PEAK' },
      intro: { x: 22, y: 36, style: 'bare', showDivider: true },
      title: { x: 135, y: 30, style: 'bare', accentRule: true },
      callouts: { style: 'minimal-dot', clampSafeZone: true },
      bottomBar: {
        visible: true,
        x: 10,
        y: 446,
        height: 28,
        style: 'dual-bar',
        left: { label: 'EGT', field: 'hotHeat', minVal: 520, maxVal: 950, rawMin: 0, rawMax: 1, unit: 'C', decimals: 0 },
        right: { label: 'BOOST', field: 'boostBar', minVal: 0.0, maxVal: 1.8, rawMin: 0, rawMax: 1.8, unit: ' BAR', decimals: 1 },
      },
      counter: { x: 135, y: 434, align: 'center', style: 'bare', scale: 2 },
      edgeMeters: { visible: false },
    },
  },
};

export const PRESET_NAMES = Object.keys(HUD_PRESETS);

function deepMerge(base, override) {
  if (!override || typeof override !== 'object') return structuredClone(base);
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Resolve a full HUD configuration from preset name + optional declarative overrides (e.g. from project.json "ui").
 */
export function resolveHudConfig(userUi = {}, urlParams = null) {
  const queryPreset = urlParams?.get?.('preset');
  const isQueryOverride = Boolean(queryPreset && HUD_PRESETS[queryPreset] && queryPreset !== userUi?.preset);
  const presetName =
    (queryPreset && HUD_PRESETS[queryPreset] ? queryPreset : null) ||
    (userUi?.preset && HUD_PRESETS[userUi.preset] ? userUi.preset : null) ||
    'classic-boxed';

  let effectiveOverrides = userUi || {};
  if (isQueryOverride) {
    // When switching presets via ?preset=..., keep semantic data maps (anchorColors, meter fields)
    // while letting the chosen preset control layout, style, and visibility defaults cleanly.
    const nextSlots = {};
    if (userUi?.slots?.callouts?.anchorColors) {
      nextSlots.callouts = { anchorColors: userUi.slots.callouts.anchorColors };
    }
    if (userUi?.slots?.bottomBar?.stageColors || userUi?.slots?.bottomBar?.left || userUi?.slots?.bottomBar?.right) {
      nextSlots.bottomBar = {};
      if (userUi.slots.bottomBar.stageColors) nextSlots.bottomBar.stageColors = userUi.slots.bottomBar.stageColors;
      if (userUi.slots.bottomBar.left) nextSlots.bottomBar.left = userUi.slots.bottomBar.left;
      if (userUi.slots.bottomBar.right) nextSlots.bottomBar.right = userUi.slots.bottomBar.right;
    }
    if (userUi?.slots?.edgeMeters?.left || userUi?.slots?.edgeMeters?.right) {
      nextSlots.edgeMeters = {};
      if (userUi.slots.edgeMeters.left) nextSlots.edgeMeters.left = userUi.slots.edgeMeters.left;
      if (userUi.slots.edgeMeters.right) nextSlots.edgeMeters.right = userUi.slots.edgeMeters.right;
    }
    effectiveOverrides = { slots: nextSlots };
  }

  const merged = deepMerge(HUD_PRESETS[presetName], effectiveOverrides);
  merged.preset = presetName;
  if (urlParams?.get?.('debugUi') === '1') {
    merged.debugGrid = true;
  }
  return merged;
}

/**
 * Universal configurable HUD renderer driven by resolveHudConfig().
 * Supports 4 presets, per-slot positioning, color overrides, anchor color maps, and ?debugUi=1 layout grid.
 */
export class ConfigurableHUD {
  constructor(canvas, bitmapHud, config = {}, width = 270, height = 480) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.hud = bitmapHud;
    this.w = width;
    this.h = height;
    this.cfg = resolveHudConfig(config);
  }

  setConfig(nextConfig) {
    this.cfg = resolveHudConfig(nextConfig);
  }

  clear() {
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  _stageColor(stageIndex) {
    const custom = this.cfg.slots?.bottomBar?.stageColors;
    if (Array.isArray(custom) && custom[stageIndex]) return custom[stageIndex];
    const p = this.cfg.palette;
    const defaults = [p.hot, p.hot, p.chra, p.cold, p.gold, p.accent];
    return defaults[stageIndex % defaults.length] || p.accent;
  }

  _anchorColor(anchorName) {
    const map = this.cfg.slots?.callouts?.anchorColors;
    if (map && map[anchorName]) return map[anchorName];
    return this.cfg.palette.accent || '#e8f2ff';
  }

  drawBackdrops(hudState) {
    const p = this.cfg.palette;
    const titleSlot = this.cfg.slots.title;
    const bottomSlot = this.cfg.slots.bottomBar;

    // Solid top/bottom editorial drafting bands for blueprint-plate
    if (titleSlot.style === 'band') {
      const bandH = titleSlot.bandHeight ?? 70;
      this.rect(0, 0, this.w, bandH, p.bandBg || p.bg);
      this.rect(0, bandH - 1, this.w, 1, p.border);
    } else if (p.scrimTop) {
      const topGrad = this.ctx.createLinearGradient(0, 0, 0, 74);
      topGrad.addColorStop(0, 'rgba(6, 11, 20, 0.72)');
      topGrad.addColorStop(0.65, 'rgba(6, 11, 20, 0.32)');
      topGrad.addColorStop(1, 'rgba(6, 11, 20, 0.0)');
      this.ctx.fillStyle = topGrad;
      this.ctx.fillRect(0, 0, this.w, 74);
    }

    const hasBottom = Boolean(hudState.timeline?.visible || hudState.roundsCounter?.visible);
    if (bottomSlot.style === 'band') {
      const topY = bottomSlot.y ?? 420;
      this.rect(0, topY, this.w, this.h - topY, p.bandBg || p.bg);
      this.rect(0, topY, this.w, 1, p.border);
    } else if (p.scrimBottom && hasBottom) {
      const botGrad = this.ctx.createLinearGradient(0, this.h - 58, 0, this.h);
      botGrad.addColorStop(0, 'rgba(6, 11, 20, 0.0)');
      botGrad.addColorStop(0.45, 'rgba(6, 11, 20, 0.48)');
      botGrad.addColorStop(1, 'rgba(6, 11, 20, 0.84)');
      this.ctx.fillStyle = botGrad;
      this.ctx.fillRect(0, this.h - 58, this.w, 58);
    }
  }

  drawEdgeMeters(mech) {
    const em = this.cfg.slots.edgeMeters;
    if (!em || !em.visible) return;
    const ticks = em.ticks ?? 16;
    const yBottom = em.yBottom ?? 324;
    const step = em.step ?? 10;
    const yTop = yBottom - (ticks - 1) * step;
    const p = this.cfg.palette;

    if (em.left && em.left.field && typeof mech?.[em.left.field] === 'number') {
      const l = em.left;
      const raw = Number(mech[l.field]);
      const frac = Math.max(0, Math.min(1, l.maxRaw ? raw / l.maxRaw : raw));
      const lit = Math.max(1, Math.round(frac * ticks));
      const x = l.x ?? 4;
      this.hud.drawText(l.label || 'HOT', x, yTop - 13, p.hot, 1, 'left', false, true);
      for (let i = 0; i < ticks; i++) {
        const y = yBottom - i * step;
        const isLit = i < lit;
        const isTip = i === lit - 1;
        const col = !isLit ? 'rgba(62, 78, 102, 0.45)' : isTip ? '#fff4c2' : i > ticks * 0.7 ? '#ff5224' : '#ff9830';
        const w = isLit ? (isTip ? 7 : 5) : 3;
        this.rect(x, y, w, 2, col);
      }
      const disp = (l.minVal ?? 0) + frac * ((l.maxVal ?? 100) - (l.minVal ?? 0));
      this.hud.drawText(`${disp.toFixed(l.decimals ?? 0)}${l.unit || ''}`, x, yBottom + 8, '#ff9830', 1, 'left', false, true);
    }

    if (em.right && em.right.field && typeof mech?.[em.right.field] === 'number') {
      const r = em.right;
      const maxVal = r.maxVal ?? 1.8;
      const minVal = r.minVal ?? 0.0;
      const raw = Number(mech[r.field]);
      const frac = Math.max(0, Math.min(1, (raw - minVal) / Math.max(1e-4, maxVal - minVal)));
      const lit = Math.max(1, Math.round(frac * ticks));
      const rx = r.x ?? this.w - 4;
      this.hud.drawText(r.label || 'BAR', rx, yTop - 13, p.cold, 1, 'right', false, true);
      for (let i = 0; i < ticks; i++) {
        const y = yBottom - i * step;
        const isLit = i < lit;
        const isTip = i === lit - 1;
        const col = !isLit ? 'rgba(62, 78, 102, 0.45)' : isTip ? '#e8ffff' : i > ticks * 0.7 ? '#5ceeff' : '#26a8ff';
        const w = isLit ? (isTip ? 7 : 5) : 3;
        this.rect(rx - w, y, w, 2, col);
      }
      const disp = minVal + frac * (maxVal - minVal);
      this.hud.drawText(`${disp.toFixed(r.decimals ?? 1)}${r.unit || ''}`, rx, yBottom + 8, '#6cf4ff', 1, 'right', false, true);
    }
  }

  drawSpeedBadge(badge, t) {
    const slot = this.cfg.slots.speedBadge;
    if (!badge || !slot?.visible) return;
    if (slot.style === 'boxed') {
      this.hud.drawSpeedBadge(badge, this.cfg.palette);
      return;
    }

    const isReal = badge.mode === 'REAL';
    const x = slot.x ?? 7;
    const y = slot.y ?? 9;
    const p = this.cfg.palette;

    if (slot.style === 'pill') {
      const tw = this.hud.measureText(badge.text, 1, 1, true);
      this.hud.drawPanel(x - 2, y - 3, tw + 16, 13, isReal ? p.gold : p.border, p.bg);
      this.rect(x + 2, y + 1, 3, 5, isReal ? p.gold : p.accent);
      this.hud.drawText(badge.text, x + 9, y, isReal ? p.gold : p.accent, 1, 'left', true, false);
    } else {
      // Bare minimalist status tag
      if (isReal) {
        const pulse = Math.sin(t * 14) > -0.2;
        this.rect(x, y + 1, 4, 4, pulse ? '#ff9e2c' : '#9a4c14');
        this.hud.drawText(badge.text, x + 8, y, '#ffba38', 1, 'left', true, true);
      } else {
        this.rect(x, y + 1, 2, 5, p.cold);
        this.rect(x + 4, y + 1, 2, 5, p.cold);
        this.hud.drawText(badge.text, x + 10, y, p.cold, 1, 'left', true, true);
      }
    }

    if (slot.showRightTag) {
      const rText = isReal ? (slot.rightTagReal || '30FPS') : (slot.rightTagSlow || '');
      if (rText) {
        this.hud.drawText(rText, this.w - 7, y, p.muted, 1, 'right', false, true);
      }
    }
  }

  drawIntro(intro) {
    if (!intro) return;
    const slot = this.cfg.slots.intro;
    if (slot.style === 'boxed') {
      this.hud.drawIntroCard(intro, this.cfg.palette);
      return;
    }

    const x = slot.x ?? 22;
    const y = slot.y ?? 36;
    const p = this.cfg.palette;
    const val = String(intro.value ?? intro.shots ?? '0');

    if (slot.style === 'band') {
      // Compact drafting intro fitting cleanly inside top band (dynamic spacing for 1-4 char hero values)
      const valW = this.hud.measureText(val, 3, 1, true);
      const textX = Math.min(this.w - 110, x + Math.max(38, valW + 14));
      this.hud.drawText(val, x, y + 6, p.text, 3, 'left', true, false);
      this.hud.drawText(intro.unitLine1 || 'CYCLES', textX, y + 4, p.text, 2, 'left', true, false);
      this.hud.drawText(intro.unitLine2 || 'A SECOND.', textX + 1, y + 23, p.accent, 1, 'left', false, false);
      if (intro.showHow) {
        this.hud.drawText(intro.question || 'HOW?', this.w - 18, y + 10, p.gold, 2, 'right', true, false);
      }
      return;
    }

    // Minimalist bare kinetic intro
    this.hud.drawText(val, x, y + 2, p.text, 3, 'left', true, true);
    this.hud.drawText(intro.unitLine1 || 'CYCLES', x + 98, y + 2, '#eef6ff', 2, 'left', true, true);
    this.hud.drawText(intro.unitLine2 || 'A SECOND.', x + 99, y + 21, p.cold, 1, 'left', false, true);
    if (slot.showDivider) {
      const half = Math.round((this.w - x * 2) / 2);
      this.rect(x, y + 33, half, 1, p.hot);
      this.rect(x + half, y + 33, half, 1, p.cold);
    }
    if (intro.showHow) {
      this.hud.drawText(intro.question || 'HOW?', this.w / 2, y + 40, '#ffaa2e', 2, 'center', true, true);
    }
  }

  drawTitle(title, stageIndex = null) {
    if (!title) return;
    const slot = this.cfg.slots.title;
    if (slot.style === 'boxed') {
      this.hud.drawTitleBox(title, this.cfg.palette);
      return;
    }

    const line1Full = title.line1 || '';
    const line2Full = title.line2 || '';
    const progress = Math.max(0, Math.min(1, title.progress ?? 1));
    const totalChars = line1Full.length + line2Full.length;
    const visibleChars = Math.min(totalChars, Math.max(1, Math.floor(progress * totalChars)));
    const l1 = line1Full.slice(0, Math.min(line1Full.length, visibleChars));
    const l2 = visibleChars > line1Full.length ? line2Full.slice(0, visibleChars - line1Full.length) : '';

    const accent = stageIndex !== null ? this._stageColor(stageIndex) : this.cfg.palette.accent;
    const cx = slot.x ?? this.w / 2;
    const y = slot.y ?? 30;
    const shadow = slot.style !== 'band';

    this.hud.drawText(l1, cx, y, this.cfg.palette.text, 1, 'center', true, shadow);
    if (slot.accentRule) {
      const targetW = Math.min(190, Math.max(64, this.hud.measureText(line1Full, 1, 1, true) + 12));
      const ruleW = Math.round(targetW * Math.min(1, progress * 1.4));
      this.rect(Math.round(cx - ruleW / 2), y + 11, ruleW, 1, accent);
    }
    if (line2Full) {
      this.hud.drawText(l2, cx, y + 16, accent, 1, 'center', false, shadow);
    }
  }

  drawCallout(callout, targetX, targetY) {
    if (!Number.isFinite(targetX) || !Number.isFinite(targetY)) return;
    const slot = this.cfg.slots.callouts;
    if (slot.style === 'boxed') {
      this.hud.drawCallout(callout.label, targetX, targetY, callout.ox, callout.oy, this.cfg.palette);
      return;
    }

    const sz = this.cfg.safeZone;
    if (targetY > sz.bottom || targetY < 24 || targetX < 4 || targetX > this.w - 4) return;

    const tx = Math.max(10, Math.min(this.w - 10, Math.round(targetX)));
    const ty = Math.max(26, Math.min(sz.bottom - 4, Math.round(targetY)));
    const label = String(callout.label || '');
    const textW = this.hud.measureText(label, 1, 1, false);
    const accent = this._anchorColor(callout.anchor);

    let lx = Math.round(tx + (callout.ox ?? 14));
    let ly = Math.round(ty + (callout.oy ?? -20));
    if (slot.clampSafeZone !== false) {
      lx = Math.max(sz.left, Math.min(sz.right - textW, lx));
      ly = Math.max(sz.top, Math.min(sz.bottom - 12, ly));
    }

    if (slot.style === 'minimal-dot') {
      // Ultra-compact vertical tick + colored dot + floating text
      this.hud.drawPixelLine(tx, ty, Math.round(lx + textW * 0.5), ly + 8, accent, 1);
      this.rect(tx - 1, ty - 1, 3, 3, accent);
      this.hud.drawText(label, lx, ly, this.cfg.palette.text, 1, 'left', false, true);
      return;
    }

    // Default "elbow" style: colored dot -> diagonal -> crisp 1px underline + bare text
    const lineY = ly + 9;
    const elbowX = tx < lx ? lx : tx > lx + textW ? lx + textW : Math.round(lx + textW * 0.5);
    this.hud.drawPixelLine(tx, ty + 1, elbowX, lineY + 1, 'rgba(6, 11, 20, 0.85)', 1);
    this.rect(lx, lineY + 1, textW, 1, 'rgba(6, 11, 20, 0.85)');
    this.hud.drawPixelLine(tx, ty, elbowX, lineY, accent, 1);
    this.rect(lx, lineY, textW, 1, accent);
    this.rect(tx - 2, ty - 2, 5, 5, 'rgba(6, 11, 20, 0.9)');
    this.rect(tx - 1, ty - 1, 3, 3, accent);
    this.hud.drawText(label, lx, ly, '#f6fbff', 1, 'left', false, true);
  }

  drawArrow(points) {
    if (!points || points.length < 2) return;
    this.hud.drawYellowArrow(points, this.cfg.palette.arrow, this.cfg.palette.arrowOutline);
  }

  drawBottom(tl, counter, mech) {
    const slot = this.cfg.slots.bottomBar;
    const p = this.cfg.palette;

    if (tl && tl.visible && slot.visible) {
      if (slot.style === 'tabs') {
        this.hud.drawTimelineBar(tl, this.cfg.palette);
        return;
      }

      const stages = Array.isArray(tl.stages) && tl.stages.length > 0 ? tl.stages : ['S1', 'S2', 'S3', 'S4'];
      const n = stages.length;
      const railX = slot.x ?? 9;
      const railW = this.w - railX * 2;
      const railY = slot.style === 'band' ? (slot.y ?? 422) + 26 : (slot.y ?? 456);

      // Declarative dual hot/cold bar telemetry style (falls back to ms/totalLabel if mech lacks telemetry fields)
      const hasDualFields =
        slot.style === 'dual-bar' &&
        slot.left?.field &&
        slot.right?.field &&
        typeof mech?.[slot.left.field] === 'number' &&
        typeof mech?.[slot.right.field] === 'number';
      if (hasDualFields) {
        const half = Math.floor((railW - 8) / 2);
        const lCfg = slot.left;
        const rCfg = slot.right;

        const lRawMin = lCfg.rawMin ?? 0;
        const lRawMax = lCfg.rawMax ?? 1;
        const lFrac = Math.max(0, Math.min(1, (mech[lCfg.field] - lRawMin) / Math.max(1e-6, lRawMax - lRawMin)));
        const lDisp = (lCfg.minVal ?? lRawMin) + lFrac * ((lCfg.maxVal ?? lRawMax) - (lCfg.minVal ?? lRawMin));

        const rRawMin = rCfg.rawMin ?? 0;
        const rRawMax = rCfg.rawMax ?? 1;
        const rFrac = Math.max(0, Math.min(1, (mech[rCfg.field] - rRawMin) / Math.max(1e-6, rRawMax - rRawMin)));
        const rDisp = (rCfg.minVal ?? rRawMin) + rFrac * ((rCfg.maxVal ?? rRawMax) - (rCfg.minVal ?? rRawMin));

        this.hud.drawText(
          `${lCfg.label || 'A'} ${lDisp.toFixed(lCfg.decimals ?? 0)}${lCfg.unit || ''}`,
          railX,
          railY - 20,
          p.hot,
          1,
          'left',
          true,
          true
        );
        this.rect(railX, railY - 10, half, 4, 'rgba(40, 26, 20, 0.9)');
        this.rect(railX, railY - 10, Math.round(half * lFrac), 4, p.hot);

        const rx = railX + half + 8;
        this.hud.drawText(
          `${rCfg.label || 'B'} ${rDisp.toFixed(rCfg.decimals ?? 1)}${rCfg.unit || ''}`,
          rx + half,
          railY - 20,
          p.cold,
          1,
          'right',
          true,
          true
        );
        this.rect(rx, railY - 10, half, 4, 'rgba(16, 36, 48, 0.9)');
        this.rect(rx + half - Math.round(half * rFrac), railY - 10, Math.round(half * rFrac), 4, p.cold);
      } else {
        const msVal = Number(tl.ms || 0);
        const msStr = msVal < 10 ? msVal.toFixed(2) : msVal.toFixed(1);
        this.hud.drawText(`${msStr} ${tl.unit || 'MS'}`, railX, railY - 14, p.gold, 1, 'left', true, slot.style !== 'band');
        this.hud.drawText(tl.totalLabel || '', railX + railW, railY - 14, p.muted, 1, 'right', false, slot.style !== 'band');
      }

      // Slim 2px rail + zone nodes
      this.rect(railX, railY, railW, 2, 'rgba(42, 58, 82, 0.85)');
      const frac = Math.max(0, Math.min(1, (tl.stageIndex + (tl.stageProgress || 0)) / n));
      const fillW = Math.round(railW * frac);
      if (fillW > 0) this.rect(railX, railY, fillW, 2, this._stageColor(tl.stageIndex));

      for (let i = 0; i < n; i++) {
        const cx = Math.round(railX + ((i + 0.5) * railW) / n);
        const isDone = i < tl.stageIndex;
        const isActive = i === tl.stageIndex;
        const col = this._stageColor(i);
        if (isActive) {
          this.rect(cx - 2, railY - 2, 5, 6, col);
          this.rect(cx - 1, railY - 1, 3, 4, '#ffffff');
          this.hud.drawText(stages[i], cx, railY + 7, '#ffffff', 1, 'center', true, slot.style !== 'band');
        } else if (isDone) {
          this.rect(cx - 1, railY - 1, 3, 4, col);
          this.hud.drawText(stages[i], cx, railY + 7, '#7e9bb8', 1, 'center', false, slot.style !== 'band');
        } else {
          this.rect(cx - 1, railY - 1, 3, 4, '#364862');
          this.hud.drawText(stages[i], cx, railY + 7, '#516582', 1, 'center', false, slot.style !== 'band');
        }
      }
      return;
    }

    if (counter && counter.visible) {
      const cs = this.cfg.slots.counter;
      if (cs.style === 'boxed') {
        this.hud.drawRoundsCounter(counter, this.cfg.palette);
      } else {
        const cx = cs.x ?? this.w / 2;
        const y = cs.y ?? this.h - 44;
        this.hud.drawText(counter.label || 'VALUE', cx, y, p.muted, 1, cs.align || 'center', false, true);
        this.hud.drawText(String(counter.count), cx, y + 10, p.cold, cs.scale ?? 2, cs.align || 'center', true, true);
        this.rect(cx - 38, y + 27, 76, 1, p.cold);
      }
    }
  }

  /**
   * Optional visual safe-zone & coordinate ruler overlay activated by ?debugUi=1 or config.debugGrid=true.
   */
  drawDebugGrid() {
    if (!this.cfg.debugGrid) return;
    const sz = this.cfg.safeZone;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 64, 160, 0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sz.left + 0.5, sz.top + 0.5, sz.right - sz.left, sz.bottom - sz.top);
    for (let y = 40; y < this.h; y += 40) {
      this.rect(0, y, 6, 1, 'rgba(255, 64, 160, 0.7)');
      this.hud.drawText(String(y), 8, y - 3, '#ff66b2', 1, 'left', false, true);
    }
    this.hud.drawText(`UI:${this.cfg.preset}`, this.w - 4, this.h - 10, '#ff66b2', 1, 'right', false, true);
    ctx.restore();
  }

  /**
   * Render a complete HUD frame from evaluateTimeline() output.
   */
  renderFrame({ hudState, mech, t, projectAnchor, projectWorld }) {
    this.clear();
    this.drawBackdrops(hudState);

    for (const arr of hudState.arrows || []) {
      if (arr.type === 'line') {
        const p0 = projectWorld(arr.fromWorld[0], arr.fromWorld[1], arr.fromWorld[2]);
        const p1 = projectWorld(arr.toWorld[0], arr.toWorld[1], arr.toWorld[2]);
        this.drawArrow([p0, p1]);
      } else if (arr.type === 'arc') {
        const pts = [];
        const steps = 12;
        const [cx, cy, cz] = arr.centerWorld;
        for (let i = 0; i <= steps; i++) {
          const a = arr.a0 + ((arr.a1 - arr.a0) * i) / steps;
          pts.push(projectWorld(cx + Math.cos(a) * arr.radius, cy + Math.sin(a) * arr.radius, cz));
        }
        this.drawArrow(pts);
      } else if (arr.type === 'arc3D') {
        const pts = [];
        const steps = 14;
        const [cx, cy, cz] = arr.centerWorld;
        for (let i = 0; i <= steps; i++) {
          const a = arr.a0 + ((arr.a1 - arr.a0) * i) / steps;
          pts.push(projectWorld(cx, cy + Math.cos(a) * arr.radius, cz + Math.sin(a) * arr.radius));
        }
        this.drawArrow(pts);
      } else if (arr.type === 'arcXZ') {
        const pts = [];
        const steps = 14;
        const [cx, cy, cz] = arr.centerWorld;
        for (let i = 0; i <= steps; i++) {
          const a = arr.a0 + ((arr.a1 - arr.a0) * i) / steps;
          pts.push(projectWorld(cx + Math.cos(a) * arr.radius, cy, cz + Math.sin(a) * arr.radius));
        }
        this.drawArrow(pts);
      }
    }

    for (const c of hudState.callouts || []) {
      const pt = projectAnchor(c.anchor);
      if (pt && pt.z < 1) {
        this.drawCallout(c, pt.x, pt.y);
      }
    }

    this.drawEdgeMeters(mech);
    this.drawSpeedBadge(hudState.speedBadge, t);
    this.drawIntro(hudState.introCard);
    this.drawTitle(hudState.titleBox, hudState.timeline?.visible ? hudState.timeline.stageIndex : null);
    this.drawBottom(hudState.timeline, hudState.roundsCounter, mech);
    this.hud.drawWatermark(hudState.watermark);
    this.drawDebugGrid();
  }
}
