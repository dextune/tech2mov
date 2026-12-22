// The type bands are outside the camera gate: a zoom can crop metal, never copy.
// All dimensions are native pixels. Large numerals and heads reuse the series' bitmap type.
export const GATE = { top: 72, height: 318 };
const W = 270, H = 480, FOOT = GATE.top + GATE.height;
const stock = '#f4ecd8', ink = '#152f32', oxide = '#a84026', rule = '#bdbaa8';
const white = '#fff6df', mint = '#9ae0ca';

export class SectionPlate {
  constructor(canvas, bitmapHUD) {
    this.ctx = canvas.getContext('2d');
    this.bitmap = bitmapHUD;
  }

  box(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  // Local system type for sentence case and compact labels; no font load at capture time.
  type(s, x, y, size, color, align = 'left', weight = 600) {
    const c = this.ctx;
    c.font = `${weight} ${size}px sans-serif`;
    c.textAlign = align;
    c.textBaseline = 'top';
    c.fillStyle = color;
    c.fillText(s, x, y);
  }

  pixels(s, x, y, scale, color) {
    this.bitmap.drawText(String(s), x, y, color, scale, 'left', false, false);
  }

  // Four fixed mid-stroke symbols, not four animated engines. The lit cell and
  // running rule are indexed only by the timeline's measured machine time.
  strokeKey(i, x, y, active) {
    const c = this.ctx;
    const metal = active ? white : '#536b67';
    const gas = active ? (i < 2 ? mint : '#ffc178') : '#71847d';
    const rect = (dx, dy, w, h, color) => this.box(x + dx, y + dy, w, h, color);
    const line = (points, color) => {
      c.beginPath(); points.forEach(([dx, dy], n) => {
        if (n) c.lineTo(x + dx, y + dy); else c.moveTo(x + dx, y + dy);
      });
      c.strokeStyle = color; c.lineWidth = 2; c.stroke();
    };
    const piston = [18, 12, 18, 12][i];
    // Split cylinder, crown and wrist. The break in the roof denotes the open port.
    rect(-12, 4, 2, 20, metal); rect(10, 4, 2, 20, metal);
    rect(i === 0 ? -3 : -12, 2, i === 0 || i === 3 ? 15 : 24, 2, metal);
    rect(-9, piston, 18, 4, metal); rect(-2, piston + 4, 3, 7, metal);
    if (i === 0) {
      line([[-17, 1], [-11, 1], [-5, 8]], gas);
      line([[-9, 8], [-5, 8], [-5, 4]], gas);
    } else if (i === 1) {
      rect(-7, 7, 3, 2, gas); rect(-1, 6, 3, 2, gas); rect(5, 8, 3, 2, gas);
    } else if (i === 2) {
      line([[-1, 4], [-4, 10], [2, 10], [0, 15]], gas);
    } else {
      line([[3, 9], [11, 1], [17, 1]], gas);
      line([[14, -2], [17, 1], [14, 4]], gas);
    }
    // Piston travel direction is independent of the port flow direction.
    const down = i % 2 === 0, tip = down ? 22 : 10;
    line([[18, down ? 10 : 22], [18, tip]], metal);
    line([[15, tip + (down ? -3 : 3)], [18, tip], [21, tip + (down ? -3 : 3)]], metal);
  }

  legend(tl) {
    const step = 63, x0 = 9, y = FOOT + 6;
    tl.stages.forEach((name, i) => {
      const on = i === tl.stageIndex, x = x0 + i * step;
      if (on) this.box(x, y, step, 53, ink);
      else if (i > 0 && i - 1 !== tl.stageIndex) this.box(x, y + 4, 1, 44, rule);
      this.strokeKey(i, x + 30, y + 8, on);
      this.type(name, x + 31, y + 38, 10, on ? white : ink, 'center', 700);
      this.box(x + 1, y + 54, step - 2, 3, rule);
      const u = i < tl.stageIndex ? 1 : on ? tl.stageProgress : 0;
      this.box(x + 1, y + 54, Math.round((step - 2) * u), 3, oxide);
    });
    this.pixels('CYCLE TIME', 10, 464, 1, ink);
    this.type(`${tl.ms.toFixed(2)} / 20 ms`, 260, 460, 13, ink, 'right', 700);
  }

  leader(tag, p) {
    if (!p || p.z < -1 || p.z > 1 || p.x < 3 || p.x > W - 3 || p.y < 3 || p.y > GATE.height - 3) return;
    const c = this.ctx, px = Math.round(p.x), py = Math.round(p.y) + GATE.top;
    c.font = '700 10px sans-serif';
    const w = Math.ceil(c.measureText(tag.label).width) + 10;
    const left = tag.ox < 0;
    const x = left ? 8 : W - 8 - w, edge = left ? x + w : x;
    const y = Math.max(GATE.top + 9, Math.min(FOOT - 10, py + tag.oy));
    c.beginPath();
    if (px >= x - 4 && px <= x + w + 4) {
      // Near-margin part: land the leader vertically instead of crossing the bore.
      const dy = Math.sign(y - py);
      c.moveTo(px, py + dy * 3); c.lineTo(Math.max(x + 2, Math.min(px, x + w - 2)), y);
    } else {
      const dx = left ? -1 : 1;
      c.moveTo(px + dx * 3, py); c.lineTo(px + dx * 7, py);
      c.lineTo(edge - dx * 7, y); c.lineTo(edge, y);
    }
    c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
    c.strokeStyle = white; c.lineWidth = 1; c.stroke();
    this.box(x, y - 7, w, 15, stock);
    this.type(tag.label, x + 5, y - 5, 10, ink, 'left', 700);
  }

  draw(h, subject, camera) {
    const c = this.ctx, tl = h.timeline, title = h.titleBox;
    const part = (tag) => this.leader(tag, subject.projectAnchor(tag.anchor, camera, W, GATE.height));
    c.clearRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(0, GATE.top, W, GATE.height); c.clip();
    // Small registration ticks give the full assembly a scale without a grid behind the rods.
    for (let i = -6; i <= 6; i++) {
      const y = GATE.top + GATE.height / 2 + 23 * i, n = i % 3 ? 3 : 6;
      this.box(0, y, n, 1, '#628078'); this.box(W - n, y, n, 1, '#628078');
    }
    const project = v => {
      const pt = subject.projectWorld(...v, camera, W, GATE.height);
      return { x: pt.x, y: pt.y + GATE.top };
    };
    for (const a of h.arrows) {
      let pts;
      if (a.type === 'line') pts = [a.fromWorld, a.toWorld];
      else {
        const [x, y, z] = a.centerWorld;
        pts = Array.from({ length: 15 }, (_, i) => {
          const r = a.a0 + (a.a1 - a.a0) * i / 14;
          const u = a.radius * Math.cos(r), v = a.radius * Math.sin(r);
          return a.type === 'arc3D' ? [x, y + u, z + v] : [x + u, y + v, z];
        });
      }
      this.bitmap.drawYellowArrow(pts.map(project));
    }
    if (tl.visible) h.callouts.forEach(part);
    else if (h.introCard) {
      part({ anchor: 'INTAKE_CAM', label: 'CAMS', ox: -1, oy: 12 });
      part({ anchor: 'CRANKSHAFT', label: 'CRANK', ox: 1, oy: 17 });
    }
    c.restore();

    this.box(0, 0, W, GATE.top, stock); this.box(0, FOOT, W, H - FOOT, stock);
    this.box(10, 8, 5, 8, oxide);
    const folio = tl.visible ? `STROKE  0${tl.stageIndex + 1} / 04` : 'MOTOR ATLAS  /  01';
    this.pixels(folio, 20, 8, 1, ink);
    this.pixels(h.speedBadge.text, W - 10 - h.speedBadge.text.length * 6, 8, 1, ink);
    this.box(10, 21, W - 20, 1, rule);
    this.pixels(title?.line1 || (h.introCard ? 'FOUR STROKES' : 'AT SPEED'), 10, 27, 3, ink);
    this.type(title?.line2 || (h.introCard ? 'Inside a single-cylinder engine.' : 'One cycle for every two crank turns.'), 10, 52, 13, ink);
    if (tl.visible) this.legend(tl);
    else {
      const intro = h.introCard;
      this.pixels(intro ? intro.value : h.roundsCounter.count, 10, FOOT + 13, 4, ink);
      this.box(91, FOOT + 11, 2, 32, oxide);
      this.type(intro ? 'Power strokes' : 'Cycles completed', 102, FOOT + 9, 17, ink, 'left', 700);
      this.type(intro ? 'per second at 6,000 rpm' : '50 per second at 6,000 rpm', 102, FOOT + 30, 12, ink);
      this.box(10, FOOT + 55, W - 20, 1, rule);
      this.pixels('SECTION A-A', 10, FOOT + 68, 1, oxide);
      this.pixels(intro?.showHow ? 'HOW DOES IT WORK?' : 'TWIN OVERHEAD CAMS', intro?.showHow ? 158 : 152, FOOT + 68, 1, ink);
    }
  }
}
