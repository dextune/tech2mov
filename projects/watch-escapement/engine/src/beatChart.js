// A two-channel strip chart for one beat. The first four mechanical ms are
// enlarged: the break changes the horizontal scale, never the sample time.
// Positions below are native canvas pixels; the chart is composited into PNGs.
const H = 52;
const LEFT = 52;
const CONTACT_END = 117;
const FREE_START = 125;
const CUT_MS = 4;
const END_MS = 125;
const BRASS = '#efbb70';
const BLUE = '#8ac9ef';

export class BeatChart {
  constructor(canvas, sampleBeat) {
    this.ctx = canvas.getContext('2d');
    this.top = canvas.height - H - 12;
    const width = canvas.width - 24;
    this.right = width - 43; // reserve the last column for angular readouts

    const layer = () => {
      const c = canvas.ownerDocument.createElement('canvas');
      c.width = width;
      c.height = H;
      return c;
    };
    this.face = layer();
    this.ink = layer();
    const face = this.face.getContext('2d');
    const ink = this.ink.getContext('2d');
    face.fillStyle = '#0b1520';
    face.fillRect(0, 0, width, H);
    face.fillStyle = '#506170';
    face.fillRect(0, 0, width, 1);
    face.font = 'bold 9px monospace';
    face.fillStyle = BRASS;
    face.fillText('ESCAPE', 6, 26);
    face.fillStyle = BLUE;
    face.fillText('BALANCE', 6, 39);

    const start = sampleBeat(0);
    const end = sampleBeat(END_MS);
    this.startAngle = start.escapeAngleRad;
    this.lockAngle = end.escapeAngleRad;
    this.wheelY = pose => 26 - Math.round(9 * (pose.escapeAngleRad - start.escapeAngleRad) /
      (end.escapeAngleRad - start.escapeAngleRad));
    // Signed angle; the scale covers just the excursion of this breakdown beat.
    this.balanceY = pose => 40 - Math.round(11 * (pose.balanceAngleRad - start.balanceAngleRad) /
      (2.20 - start.balanceAngleRad));

    const slices = [[LEFT, CONTACT_END, 0, CUT_MS], [FREE_START, this.right, CUT_MS, END_MS]];
    for (const [x0, x1, ms0, ms1] of slices) {
      face.fillStyle = '#213141';
      for (const y of [27, 41]) face.fillRect(x0, y, x1 - x0 + 1, 1);
      let prev;
      for (let x = x0; x <= x1; x++) {
        const pose = sampleBeat(ms0 + (ms1 - ms0) * (x - x0) / (x1 - x0));
        const ys = [this.wheelY(pose), this.balanceY(pose)];
        for (let i = 0; i < ys.length; i++) {
          const y = ys[i], last = prev ? prev[i] : y;
          const top = Math.min(last, y), h = Math.abs(last - y) + 1;
          face.fillStyle = i === 0 ? '#786249' : '#466580';
          ink.fillStyle = i === 0 ? BRASS : BLUE;
          face.fillRect(x, top, 1, h);
          ink.fillRect(x, top, 1, h);
        }
        prev = ys;
      }
    }
    face.font = '8px monospace';
    face.fillStyle = '#a4b3bc';
    face.fillText('0', LEFT - 1, 50);
    face.textAlign = 'center';
    face.fillText('4', (CONTACT_END + FREE_START) / 2, 50);
    face.textAlign = 'right';
    face.fillText('125 ms', this.right + 1, 50);
    // Paired slash engraved between the two timebases.
    for (let i = 0; i < 3; i++) {
      face.fillRect(CONTACT_END + 1 + i, 31 - i * 2, 1, 2);
      face.fillRect(CONTACT_END + 4 + i, 31 - i * 2, 1, 2);
    }
  }

  draw(timeline, pose) {
    if (!timeline.visible) return;
    const ctx = this.ctx;
    const { ms, stageIndex, stages } = timeline;
    const x = Math.round(ms < CUT_MS
      ? LEFT + (CONTACT_END - LEFT) * ms / CUT_MS
      : FREE_START + (this.right - FREE_START) * (ms - CUT_MS) / (END_MS - CUT_MS));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 12, this.top);
    ctx.globalAlpha = 1;
    ctx.drawImage(this.face, 0, 0);
    ctx.drawImage(this.ink, 0, 0, x + 1, H, 0, 0, x + 1, H);
    ctx.fillStyle = '#74828a';
    ctx.fillRect(x, 16, 1, 26);
    for (const [y, color] of [[this.wheelY(pose), BRASS], [this.balanceY(pose), BLUE]]) {
      ctx.fillStyle = color;
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#a2b0bd';
    ctx.fillText(`0${stageIndex + 1}`, 6, 12);
    ctx.fillStyle = '#e9e7df';
    const locked = stageIndex === 2 && pose.escapeAngleRad === this.lockAngle;
    ctx.fillText(locked ? 'DROP / LOCKED' : stages[stageIndex], 26, 12);
    ctx.textAlign = 'right';
    const edge = this.face.width - 6;
    ctx.fillText(`${ms.toFixed(ms < CUT_MS ? 2 : 1)} ms`, edge, 12);
    const advance = Math.round((this.startAngle - pose.escapeAngleRad) * 1800 / Math.PI) / 10;
    const angle = Math.round(pose.balanceAngleRad * 180 / Math.PI);
    ctx.font = '9px monospace';
    ctx.fillStyle = BRASS;
    ctx.fillText(`${advance.toFixed(1)}°`, edge, 26);
    ctx.fillStyle = BLUE;
    ctx.fillText(`${angle > 0 ? '+' : ''}${angle}°`, edge, 39);
    ctx.restore();
  }
}
