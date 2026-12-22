/**
 * Minimalist Kinetic Shorts HUD for Turbocharger (`turboHud.js`)
 * - Zero heavy bordered boxes/panels: lets the 3D cutaway dominate the 9:16 frame
 * - Left vertical HOT/EGT edge-tick meter & right vertical BOOST/BAR edge-tick meter
 * - Borderless floating kinetic titles with zone-colored razor accent rule
 * - Borderless elbow-leader pointer callouts with color-coded anchor dots
 * - Ultra-slim bottom continuous-flow progress rail with 5 zone nodes
 * - Reuses PixelHUD's built-in 5x7 pure-ASCII bitmap renderer for razor-sharp 1px pixels
 */

const ZONE_COLORS = {
  hot: '#ff8238',
  chra: '#58b4ff',
  cold: '#4beeff',
  gate: '#ff5c44',
  gold: '#ffd836',
};

const ANCHOR_THEME = {
  EXHAUST_INLET: ZONE_COLORS.hot,
  TURBINE_HOUSING: ZONE_COLORS.hot,
  TURBINE_WHEEL: ZONE_COLORS.hot,
  EXHAUST_OUTLET: ZONE_COLORS.hot,
  SHAFT: ZONE_COLORS.chra,
  JOURNAL_BEARING: ZONE_COLORS.gold,
  THRUST_BEARING: ZONE_COLORS.gold,
  OIL_FEED: ZONE_COLORS.chra,
  COMPRESSOR_WHEEL: ZONE_COLORS.cold,
  AIR_INLET: ZONE_COLORS.cold,
  BOOST_OUTLET: ZONE_COLORS.cold,
  WASTEGATE: ZONE_COLORS.gate,
  ACTUATOR: ZONE_COLORS.chra,
};

const STAGE_COLORS = [
  ZONE_COLORS.hot,  // EXHAUST
  ZONE_COLORS.hot,  // TURBINE
  ZONE_COLORS.chra, // SHAFT
  ZONE_COLORS.cold, // COMP
  ZONE_COLORS.gold, // BOOST
];

export class TurboMinimalHUD {
  constructor(canvas, bitmapHud, width = 270, height = 480) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.hud = bitmapHud;
    this.w = width;
    this.h = height;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  rect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /**
   * Subtle borderless top & bottom readability scrims (never boxy rectangles).
   */
  drawEdgeScrims(hasBottom = true) {
    const topGrad = this.ctx.createLinearGradient(0, 0, 0, 74);
    topGrad.addColorStop(0, 'rgba(6, 11, 20, 0.72)');
    topGrad.addColorStop(0.65, 'rgba(6, 11, 20, 0.32)');
    topGrad.addColorStop(1, 'rgba(6, 11, 20, 0.0)');
    this.ctx.fillStyle = topGrad;
    this.ctx.fillRect(0, 0, this.w, 74);

    if (hasBottom) {
      const botGrad = this.ctx.createLinearGradient(0, this.h - 56, 0, this.h);
      botGrad.addColorStop(0, 'rgba(6, 11, 20, 0.0)');
      botGrad.addColorStop(0.45, 'rgba(6, 11, 20, 0.48)');
      botGrad.addColorStop(1, 'rgba(6, 11, 20, 0.84)');
      this.ctx.fillStyle = botGrad;
      this.ctx.fillRect(0, this.h - 56, this.w, 56);
    }
  }

  /**
   * Left (HOT / EGT) and Right (BOOST / BAR) vertical edge-tick telemetry meters.
   */
  drawEdgeMeters(mech) {
    const ticks = 16;
    const yBottom = 324;
    const step = 10;
    const yTop = yBottom - (ticks - 1) * step;

    const heat = Math.max(0, Math.min(1, mech?.hotHeat ?? 0.7));
    const boost = Math.max(0, Math.min(1.8, mech?.boostBar ?? 1.0));
    const boostFrac = boost / 1.8;

    const litHot = Math.max(1, Math.round(heat * ticks));
    const litCold = Math.max(1, Math.round(boostFrac * ticks));

    // Left edge: HOT EGT tick scale
    this.hud.drawText('HOT', 4, yTop - 13, '#ff8238', 1, 'left', false, true);
    for (let i = 0; i < ticks; i++) {
      const y = yBottom - i * step;
      const isLit = i < litHot;
      const isTip = i === litHot - 1;
      const col = !isLit ? 'rgba(62, 78, 102, 0.45)' : isTip ? '#fff4c2' : i > 11 ? '#ff5224' : '#ff9830';
      const w = isLit ? (isTip ? 7 : 5) : 3;
      this.rect(4, y, w, 2, col);
    }
    const egtVal = Math.round(520 + heat * 430);
    this.hud.drawText(`${egtVal}C`, 4, yBottom + 8, '#ff9830', 1, 'left', false, true);

    // Right edge: BOOST BAR tick scale
    this.hud.drawText('BAR', this.w - 4, yTop - 13, '#56ecff', 1, 'right', false, true);
    for (let i = 0; i < ticks; i++) {
      const y = yBottom - i * step;
      const isLit = i < litCold;
      const isTip = i === litCold - 1;
      const col = !isLit ? 'rgba(62, 78, 102, 0.45)' : isTip ? '#e8ffff' : i > 11 ? '#5ceeff' : '#26a8ff';
      const w = isLit ? (isTip ? 7 : 5) : 3;
      this.rect(this.w - 4 - w, y, w, 2, col);
    }
    this.hud.drawText(boost.toFixed(1), this.w - 4, yBottom + 8, '#6cf4ff', 1, 'right', false, true);
  }

  /**
   * Sleek borderless top micro-status line (no box).
   */
  drawSpeedTag(badge, t) {
    if (!badge) return;
    const isReal = badge.mode === 'REAL';
    const y = 9;
    if (isReal) {
      const pulse = Math.sin(t * 14) > -0.2;
      this.rect(7, y + 1, 4, 4, pulse ? '#ff9e2c' : '#9a4c14');
      this.hud.drawText(badge.text, 15, y, '#ffba38', 1, 'left', true, true);
      this.hud.drawText('30FPS', this.w - 7, y, '#7f95b4', 1, 'right', false, true);
    } else {
      this.rect(7, y + 1, 2, 5, '#4beeff');
      this.rect(11, y + 1, 2, 5, '#4beeff');
      this.hud.drawText(badge.text, 17, y, '#4beeff', 1, 'left', true, true);
      this.hud.drawText('150K RPM', this.w - 7, y, '#7f95b4', 1, 'right', false, true);
    }
  }

  /**
   * Minimalist floating kinetic opening hook (no card box).
   */
  drawIntro(intro) {
    if (!intro) return;
    const y = 36;
    const val = String(intro.value ?? '2.5K');
    this.hud.drawText(val, 22, y + 2, '#ffffff', 3, 'left', true, true);
    this.hud.drawText(intro.unitLine1 || 'SPINS', 120, y + 2, '#eef6ff', 2, 'left', true, true);
    this.hud.drawText(intro.unitLine2 || 'A SECOND.', 121, y + 21, '#56ecff', 1, 'left', false, true);

    // Razor-thin hot-to-cold horizontal split accent rule
    this.rect(22, y + 33, 113, 1, '#ff722e');
    this.rect(135, y + 33, 113, 1, '#48e6ff');

    if (intro.showHow) {
      this.hud.drawText(intro.question || 'HOW?', this.w / 2, y + 40, '#ffaa2e', 2, 'center', true, true);
    }
  }

  /**
   * Borderless kinetic title with animated zone-colored razor accent rule.
   */
  drawTitle(title, stageIndex = null) {
    if (!title) return;
    const line1Full = title.line1 || '';
    const line2Full = title.line2 || '';
    const progress = Math.max(0, Math.min(1, title.progress ?? 1));
    const totalChars = line1Full.length + line2Full.length;
    const visibleChars = Math.min(totalChars, Math.max(1, Math.floor(progress * totalChars)));

    const l1 = line1Full.slice(0, Math.min(line1Full.length, visibleChars));
    const l2 = visibleChars > line1Full.length ? line2Full.slice(0, visibleChars - line1Full.length) : '';

    const accent = stageIndex !== null && STAGE_COLORS[stageIndex] ? STAGE_COLORS[stageIndex] : ZONE_COLORS.cold;
    const y = 30;

    this.hud.drawText(l1, this.w / 2, y, '#ffffff', 1, 'center', true, true);

    // Animated razor accent line under primary headline
    const ruleW = Math.round(Math.min(186, Math.max(64, this.hud.measureText(line1Full, 1, 1, true) + 12)) * Math.min(1, progress * 1.4));
    this.rect(Math.round((this.w - ruleW) / 2), y + 11, ruleW, 1, accent);

    if (line2Full) {
      this.hud.drawText(l2, this.w / 2, y + 16, accent, 1, 'center', false, true);
    }
  }

  /**
   * Borderless angled elbow-leader callout: colored dot -> diagonal -> crisp underline + bare text.
   */
  drawPointerCallout(callout, targetX, targetY) {
    if (!Number.isFinite(targetX) || !Number.isFinite(targetY)) return;
    const bottomSafeY = this.h - 60;
    if (targetY > bottomSafeY || targetY < 24 || targetX < 6 || targetX > this.w - 6) return;

    const tx = Math.max(14, Math.min(this.w - 14, Math.round(targetX)));
    const ty = Math.max(28, Math.min(bottomSafeY - 4, Math.round(targetY)));
    const label = String(callout.label || '');
    const textW = this.hud.measureText(label, 1, 1, false);
    const accent = ANCHOR_THEME[callout.anchor] || '#e8f2ff';

    // Clamp floating label cleanly inside side tick-meter safe margins (18..252)
    let lx = Math.round(tx + (callout.ox ?? 14));
    let ly = Math.round(ty + (callout.oy ?? -20));
    lx = Math.max(20, Math.min(this.w - textW - 20, lx));
    ly = Math.max(66, Math.min(bottomSafeY - 12, ly));

    const lineY = ly + 9;
    const elbowX = tx < lx ? lx : tx > lx + textW ? lx + textW : Math.round(lx + textW * 0.5);

    // Dark shadow pass for elbow + underline so it stays crisp over bright flames/metal
    this.hud.drawPixelLine(tx, ty + 1, elbowX, lineY + 1, 'rgba(6, 11, 20, 0.85)', 1);
    this.rect(lx, lineY + 1, textW, 1, 'rgba(6, 11, 20, 0.85)');

    // Crisp colored leader & underline
    this.hud.drawPixelLine(tx, ty, elbowX, lineY, accent, 1);
    this.rect(lx, lineY, textW, 1, accent);

    // Anchor dot with dark halo
    this.rect(tx - 2, ty - 2, 5, 5, 'rgba(6, 11, 20, 0.9)');
    this.rect(tx - 1, ty - 1, 3, 3, accent);

    // Bare pixel label above underline (zero box)
    this.hud.drawText(label, lx, ly, '#f6fbff', 1, 'left', false, true);
  }

  /**
   * Sleek slim golden directional arrow (lighter weight than boxed HUD).
   */
  drawSlimArrow(points) {
    if (!points || points.length < 2) return;
    this.hud.drawYellowArrow(points, '#ffd836', 'rgba(8, 13, 22, 0.9)');
  }

  /**
   * Ultra-slim bottom continuous-flow progress rail & 5 zone nodes (or floating boost telemetry in Act 3).
   */
  drawBottomTelemetry(tl, counter) {
    if (tl && tl.visible) {
      const stages = Array.isArray(tl.stages) && tl.stages.length > 0 ? tl.stages : ['EXHAUST', 'TURBINE', 'SHAFT', 'COMP', 'BOOST'];
      const n = stages.length;
      const railX = 9;
      const railW = this.w - 18;
      const railY = this.h - 24;

      // Micro time counter directly above rail
      const msVal = Number(tl.ms || 0);
      const msStr = msVal < 10 ? msVal.toFixed(2) : msVal.toFixed(1);
      this.hud.drawText(`${msStr} ${tl.unit || 'MS'}`, railX, railY - 14, '#ffd836', 1, 'left', true, true);
      this.hud.drawText(tl.totalLabel || '5 REVS (2.0 MS)', railX + railW, railY - 14, '#8fa6c4', 1, 'right', false, true);

      // Slim 2px track + continuous-flow colored progress fill
      this.rect(railX, railY, railW, 2, 'rgba(42, 58, 82, 0.85)');
      const frac = Math.max(0, Math.min(1, (tl.stageIndex + (tl.stageProgress || 0)) / n));
      const fillW = Math.round(railW * frac);
      if (fillW > 0) {
        const activeCol = STAGE_COLORS[tl.stageIndex] || ZONE_COLORS.cold;
        this.rect(railX, railY, fillW, 2, activeCol);
      }

      // 5 minimal square nodes + micro zone labels beneath rail
      for (let i = 0; i < n; i++) {
        const cx = Math.round(railX + ((i + 0.5) * railW) / n);
        const isDone = i < tl.stageIndex;
        const isActive = i === tl.stageIndex;
        const col = STAGE_COLORS[i] || '#56ecff';

        if (isActive) {
          this.rect(cx - 2, railY - 2, 5, 6, col);
          this.rect(cx - 1, railY - 1, 3, 4, '#ffffff');
          this.hud.drawText(stages[i], cx, railY + 7, '#ffffff', 1, 'center', true, true);
        } else if (isDone) {
          this.rect(cx - 1, railY - 1, 3, 4, col);
          this.hud.drawText(stages[i], cx, railY + 7, '#7e9bb8', 1, 'center', false, true);
        } else {
          this.rect(cx - 1, railY - 1, 3, 4, '#364862');
          this.hud.drawText(stages[i], cx, railY + 7, '#516582', 1, 'center', false, true);
        }
      }
      return;
    }

    if (counter && counter.visible) {
      // Act 3 minimalist floating boost readout (zero box)
      const cx = this.w / 2;
      const y = this.h - 44;
      this.hud.drawText(counter.label || 'BOOST', cx, y, '#8aa8c8', 1, 'center', false, true);
      this.hud.drawText(String(counter.count), cx, y + 10, '#56ecff', 2, 'center', true, true);
      this.rect(cx - 38, y + 27, 76, 1, '#4beeff');
    }
  }
}
