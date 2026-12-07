// Copyright (c) 2026 Thiago Carvalho de Mello
// SPDX-License-Identifier: GPL-3.0-or-later

// Shared Canvas 2D renderer for cursor highlight, click ripples, button icons, and pointer locator.
// Used by Application Window ('window') mode in both live preview and recorded VideoFrame compositing.
class CursorEffectsRenderer {
  constructor() {
    this.curX = -10000;
    this.curY = -10000;
    this.hasCursor = false;
    this.windowBounds = null; // { x, y, width, height } in screen DIPs
    this.config = {
      clickEffect: true,
      pointerLocator: true,
      cursorHighlight: true,
      cursorHighlightColor: '#FFE600',
      cursorHighlightSize: 40,
      cursorHighlightOpacity: 0.35
    };
    this.clickRipples = [];
    this.buttonPressIcons = [];
    this.locatorWaves = [];
  }

  setConfig(newCfg) {
    if (!newCfg) return;
    Object.keys(newCfg).forEach((k) => {
      if (newCfg[k] !== undefined) {
        this.config[k] = newCfg[k];
      }
    });
  }

  setWindowBounds(bounds) {
    if (bounds && bounds.width > 0 && bounds.height > 0) {
      this.windowBounds = {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height
      };
    } else {
      this.windowBounds = null;
    }
  }

  hasActiveEffects() {
    return !!(
      this.config.clickEffect ||
      this.config.cursorHighlight ||
      this.config.pointerLocator
    );
  }

  pushEvent(evt) {
    if (!evt) return;
    if (evt.type === 'leave') {
      this.hasCursor = false;
      return;
    }

    if (typeof evt.x === 'number' && typeof evt.y === 'number') {
      this.curX = evt.x;
      this.curY = evt.y;
      this.hasCursor = true;
    }

    const now = performance.now();
    const ex = typeof evt.x === 'number' ? evt.x : this.curX;
    const ey = typeof evt.y === 'number' ? evt.y : this.curY;

    if (evt.type === 'click') {
      if (this.config.clickEffect !== false) {
        const btn = evt.button || 'left';
        this.clickRipples.push({ x: ex, y: ey, button: btn, start: now, duration: 450 });
        this.buttonPressIcons.push({ x: ex, y: ey, button: btn, start: now, duration: 380 });
      }
    } else if (evt.type === 'locator') {
      if (this.config.pointerLocator !== false) {
        this.locatorWaves.push({ x: ex, y: ey, start: now, duration: 1250 });
      }
    }
  }

  static hexToRgba(hex, alpha) {
    let c = (hex || '#FFE600').replace('#', '');
    if (c.length === 3) c = c.split('').map((x) => x + x).join('');
    const num = parseInt(c, 16);
    if (isNaN(num)) return `rgba(255, 230, 0, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /**
   * Maps a global screen DIP point to target canvas coordinates inside dstRect.
   * Returns null if outside the tracked window bounds (with a small margin for ripples).
   */
  mapPoint(screenX, screenY, dstRect, margin = 0) {
    const wb = this.windowBounds;
    if (!wb || wb.width <= 0 || wb.height <= 0) return null;
    const relX = screenX - wb.x;
    const relY = screenY - wb.y;
    if (
      relX < -margin ||
      relY < -margin ||
      relX > wb.width + margin ||
      relY > wb.height + margin
    ) {
      return null;
    }
    return {
      x: dstRect.x + (relX / wb.width) * dstRect.width,
      y: dstRect.y + (relY / wb.height) * dstRect.height
    };
  }

  render(ctx, dstRect, now = performance.now()) {
    const wb = this.windowBounds;
    if (!wb || !dstRect || dstRect.width <= 0 || dstRect.height <= 0) return;

    const scale = Math.max(0.25, dstRect.width / wb.width);

    ctx.save();
    ctx.beginPath();
    ctx.rect(dstRect.x, dstRect.y, dstRect.width, dstRect.height);
    ctx.clip();

    // 1. Persistent Cursor Highlight
    if (this.hasCursor && this.config.cursorHighlight) {
      const pt = this.mapPoint(this.curX, this.curY, dstRect, 60);
      if (pt) {
        const radius = Math.max(10, this.config.cursorHighlightSize ?? 40) * scale;
        const hex = this.config.cursorHighlightColor || '#FFE600';
        const baseOpacity = this.config.cursorHighlightOpacity || 0.35;

        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, radius);
        grad.addColorStop(0, CursorEffectsRenderer.hexToRgba(hex, baseOpacity * 1.3));
        grad.addColorStop(0.75, CursorEffectsRenderer.hexToRgba(hex, baseOpacity));
        grad.addColorStop(1, CursorEffectsRenderer.hexToRgba(hex, 0.05));

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = CursorEffectsRenderer.hexToRgba(hex, 0.7);
        ctx.lineWidth = Math.max(1, 1.8 * scale);
        ctx.stroke();
      }
    }

    // 2. Click Ripples
    for (let i = this.clickRipples.length - 1; i >= 0; i--) {
      const rip = this.clickRipples[i];
      const progress = (now - rip.start) / rip.duration;
      if (progress >= 1) {
        this.clickRipples.splice(i, 1);
        continue;
      }

      const pt = this.mapPoint(rip.x, rip.y, dstRect, 80);
      if (!pt) continue;

      const easeOut = 1 - Math.pow(1 - progress, 3);
      const curRadius = (10 + easeOut * 42) * scale;
      const alpha = Math.max(0, 1 - progress);

      let color = '#FF2D55';
      if (rip.button === 'right') color = '#00A6FF';
      else if (rip.button === 'middle') color = '#FFB300';

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, curRadius, 0, Math.PI * 2);
      ctx.strokeStyle = CursorEffectsRenderer.hexToRgba(color, alpha * 0.9);
      ctx.lineWidth = Math.max(1, 3.5 * (1 - progress) * scale);
      ctx.stroke();

      if (curRadius > 14 * scale) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, curRadius * 0.65, 0, Math.PI * 2);
        ctx.strokeStyle = CursorEffectsRenderer.hexToRgba(color, alpha * 0.5);
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.stroke();
      }
    }

    // 3. Button Press Indicator Icons
    for (let i = this.buttonPressIcons.length - 1; i >= 0; i--) {
      const item = this.buttonPressIcons[i];
      const progress = (now - item.start) / item.duration;
      if (progress >= 1) {
        this.buttonPressIcons.splice(i, 1);
        continue;
      }

      const pt = this.mapPoint(item.x, item.y, dstRect, 60);
      if (!pt) continue;

      const alpha = Math.max(0, 1 - Math.pow(progress, 2.5));
      const ix = pt.x + 14 * scale;
      const iy = pt.y + 14 * scale;
      const w = 20 * scale;
      const h = 28 * scale;
      const r = 5 * scale;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(ix + r, iy);
      ctx.lineTo(ix + w - r, iy);
      ctx.quadraticCurveTo(ix + w, iy, ix + w, iy + r);
      ctx.lineTo(ix + w, iy + h - r);
      ctx.quadraticCurveTo(ix + w, iy + h, ix + w - r, iy + h);
      ctx.lineTo(ix + r, iy + h);
      ctx.quadraticCurveTo(ix, iy + h, ix, iy + h - r);
      ctx.lineTo(ix, iy + r);
      ctx.quadraticCurveTo(ix, iy, ix + r, iy);
      ctx.closePath();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.stroke();

      const midX = ix + w / 2;
      const btnSplitY = iy + h * 0.45;
      ctx.beginPath();
      if (item.button === 'left') {
        ctx.moveTo(ix + r, iy);
        ctx.lineTo(midX, iy);
        ctx.lineTo(midX, btnSplitY);
        ctx.lineTo(ix, btnSplitY);
        ctx.lineTo(ix, iy + r);
        ctx.quadraticCurveTo(ix, iy, ix + r, iy);
        ctx.fillStyle = '#FF2D55';
        ctx.fill();
      } else if (item.button === 'right') {
        ctx.moveTo(midX, iy);
        ctx.lineTo(ix + w - r, iy);
        ctx.quadraticCurveTo(ix + w, iy, ix + w, iy + r);
        ctx.lineTo(ix + w, btnSplitY);
        ctx.lineTo(midX, btnSplitY);
        ctx.closePath();
        ctx.fillStyle = '#00A6FF';
        ctx.fill();
      } else {
        ctx.arc(midX, iy + h * 0.3, 3 * scale, 0, Math.PI * 2);
        ctx.fillStyle = '#FFB300';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.moveTo(ix, btnSplitY);
      ctx.lineTo(ix + w, btnSplitY);
      ctx.moveTo(midX, iy);
      ctx.lineTo(midX, btnSplitY);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = Math.max(0.8, 1 * scale);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Pointer Locator Waves
    for (let i = this.locatorWaves.length - 1; i >= 0; i--) {
      const wave = this.locatorWaves[i];
      const progress = (now - wave.start) / wave.duration;
      if (progress >= 1) {
        this.locatorWaves.splice(i, 1);
        continue;
      }

      const pt = this.mapPoint(wave.x, wave.y, dstRect, 140);
      if (!pt) continue;

      const alpha = Math.max(0, 1 - Math.pow(progress, 1.8));
      const vibration = Math.sin(now / 18) * 3.5 * (1 - progress) * scale;

      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const delayOffset = rIdx * 0.18;
        const ringProgress = Math.max(0, Math.min(1, (progress - delayOffset) / (1 - delayOffset)));
        if (ringProgress <= 0) continue;

        const ringRadius = (18 + ringProgress * 115) * scale + vibration;
        const ringAlpha = alpha * (1 - ringProgress);

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(4, ringRadius), 0, Math.PI * 2);
        ctx.strokeStyle = CursorEffectsRenderer.hexToRgba('#00F0FF', ringAlpha * 0.95);
        ctx.lineWidth = Math.max(1, 3.5 * (1 - ringProgress) * scale);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

window.CursorEffectsRenderer = CursorEffectsRenderer;
