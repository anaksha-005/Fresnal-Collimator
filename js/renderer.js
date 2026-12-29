// Responsive 2D Canvas Rendering Engine for Fresnal Collimator
// Uses a virtual 1280 x 720 coordinate space scaled into a safe viewport rect
// so the single-screen scene never clips important objects on any screen size.
import { STAGE_W, STAGE_H } from "./optics.js";

/**
 * Reusable soft radial spotlight helper.
 */
export function drawSpotlight(ctx, x, y, radius, rgb = "255, 223, 140", intensity = 0.35) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, Math.max(1, radius * 0.06), x, y, radius);
  g.addColorStop(0, `rgba(${rgb}, ${intensity})`);
  g.addColorStop(0.45, `rgba(${rgb}, ${intensity * 0.38})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Reusable drifting fog / sea-mist bank renderer.
 */
export function drawFog(ctx, mist, time = 0, opts = {}) {
  ctx.save();
  const pulse = 1 + Math.sin(time * 0.8 + mist.x * 0.01) * 0.04;
  const r = mist.r * pulse;
  const label = opts.label ?? "SEA MIST";

  drawSpotlight(ctx, mist.x, mist.y, r * 1.12, "156, 192, 184", 0.32);

  // Soft inner fog wisps
  for (let i = 0; i < 3; i++) {
    const ox = Math.cos(time * 0.35 + i * 2.1) * (mist.r * 0.22);
    const oy = Math.sin(time * 0.28 + i * 1.7) * (mist.r * 0.14);
    drawSpotlight(ctx, mist.x + ox, mist.y + oy, mist.r * 0.62, "198, 224, 216", 0.16);
  }

  // Dashed hazard boundary
  ctx.setLineDash([6, 8]);
  ctx.strokeStyle = "rgba(184, 214, 206, 0.24)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(mist.x, mist.y, mist.r, 0, Math.PI * 2);
  ctx.stroke();

  if (label) {
    ctx.setLineDash([]);
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(218, 234, 228, 0.56)";
    ctx.fillText(label, mist.x, mist.y + 4);
  }
  ctx.restore();
}

/**
 * Reusable volumetric light rays renderer.
 */
export function drawRays(ctx, beam, time = 0) {
  if (!beam || !beam.segments) return;
  const flicker = 0.96 + Math.sin(time * 11) * 0.025 + Math.cos(time * 7.3) * 0.015;

  for (const seg of beam.segments) {
    ctx.save();
    ctx.lineCap = "round";

    const isCol = seg.collimated;
    const baseAlpha = seg.intensity * flicker;

    // Outer volumetric halo
    ctx.strokeStyle = isCol
      ? `rgba(255, 223, 140, ${baseAlpha * 0.17})`
      : `rgba(240, 190, 89, ${baseAlpha * 0.11})`;
    ctx.lineWidth = isCol ? 42 : 52;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // Mid warm beam
    ctx.strokeStyle = isCol
      ? `rgba(255, 225, 138, ${baseAlpha * 0.44})`
      : `rgba(240, 190, 89, ${baseAlpha * 0.27})`;
    ctx.lineWidth = isCol ? 16 : 22;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // Crisp inner collimated core
    ctx.strokeStyle = isCol
      ? `rgba(255, 248, 214, ${baseAlpha * 0.95})`
      : `rgba(255, 232, 168, ${baseAlpha * 0.72})`;
    ctx.lineWidth = isCol ? 4.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();

    // Parallel rays on collimated segments with consistent spacing
    if (isCol) {
      const ang = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      ctx.strokeStyle = `rgba(255, 244, 198, ${baseAlpha * 0.42})`;
      ctx.lineWidth = 1.3;
      for (const offset of [-7, 7]) {
        ctx.beginPath();
        ctx.moveTo(seg.x1 + nx * offset, seg.y1 + ny * offset);
        ctx.lineTo(seg.x2 + nx * offset, seg.y2 + ny * offset);
        ctx.stroke();
      }
    } else {
      // Diverging side rays on uncollimated segments to show beam spread
      const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
      const ang = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      const spread = 0.045;
      ctx.strokeStyle = `rgba(255, 225, 140, ${baseAlpha * 0.28})`;
      ctx.lineWidth = 1.4;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(
          seg.x1 + Math.cos(ang + sgn * spread) * len,
          seg.y1 + Math.sin(ang + sgn * spread) * len
        );
        ctx.stroke();
      }
    }

    // Visible light particles streaming along the beam
    const segLen = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
    const pCount = Math.max(2, Math.floor(segLen / 75));
    const speed = isCol ? 1.35 : 0.95;
    for (let i = 0; i < pCount; i++) {
      const t = ((time * speed) + i / pCount) % 1;
      const px = seg.x1 + (seg.x2 - seg.x1) * t;
      const py = seg.y1 + (seg.y2 - seg.y1) * t;
      ctx.fillStyle = isCol
        ? `rgba(255, 250, 224, ${0.85 * baseAlpha})`
        : `rgba(255, 230, 160, ${0.65 * baseAlpha})`;
      ctx.beginPath();
      ctx.arc(px, py, isCol ? 2.6 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Impact spotlight at ray termination
    if (seg.endType !== "edge") {
      const impactR = seg.endType === "mist" ? 38 : 26;
      drawSpotlight(ctx, seg.x2, seg.y2, impactR, "255, 242, 196", 0.68);
    }
    ctx.restore();
  }
}

/**
 * Reusable prism / optical element renderer (Fresnel collimator lens or brass mirror).
 */
export function drawPrism(ctx, node, opts = {}) {
  const { hovered = false, selected = false, time = 0 } = opts;
  ctx.save();
  ctx.translate(node.x, node.y);

  if (node.type === "lens") {
    const r = node.r || 28;

    if (hovered || selected) {
      ctx.strokeStyle = selected ? "rgba(255, 223, 140, 0.88)" : "rgba(240, 190, 89, 0.48)";
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Stone pylon base
    ctx.fillStyle = "#162120";
    ctx.strokeStyle = "rgba(184, 199, 190, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(node.angle);

    // Stepped Fresnel glass body
    const glass = ctx.createRadialGradient(0, 0, 3, 0, 0, r);
    glass.addColorStop(0, "rgba(255, 244, 200, 0.56)");
    glass.addColorStop(0.55, "rgba(128, 210, 188, 0.36)");
    glass.addColorStop(1, "rgba(33, 78, 67, 0.56)");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Concentric Fresnel prism ridges
    ctx.strokeStyle = hovered || selected ? "#ffdf8c" : "#8ecbb9";
    ctx.lineWidth = 1.6;
    for (const rr of [r * 0.32, r * 0.58, r * 0.82]) {
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Brass aiming arrow & rotation handle showing collimated output direction
    ctx.strokeStyle = "#f0be59";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r + 16, 0);
    ctx.stroke();

    ctx.fillStyle = "#ffdf8c";
    ctx.beginPath();
    ctx.moveTo(r + 22, 0);
    ctx.lineTo(r + 12, -6);
    ctx.lineTo(r + 12, 6);
    ctx.closePath();
    ctx.fill();

    // Visible rotation handle knob
    ctx.fillStyle = selected ? "#fff5cc" : "#f0be59";
    ctx.strokeStyle = "#162120";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r + 24, 0, selected ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Center crystal pulse
    const pulse = 3.5 + Math.sin(time * 3.5 + node.x) * 0.6;
    ctx.fillStyle = "#fff5cc";
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Brass reflector mirror
    const half = (node.length || 76) * 0.5;

    if (hovered || selected) {
      ctx.strokeStyle = selected ? "rgba(255, 223, 140, 0.88)" : "rgba(240, 190, 89, 0.48)";
      ctx.lineWidth = selected ? 2.2 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, half + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(node.angle);

    // Brass backing bar
    ctx.strokeStyle = "#b58430";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.lineTo(half, 0);
    ctx.stroke();

    // Reflective glass edge
    ctx.strokeStyle = hovered || selected ? "#fff4c6" : "#d9ece6";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-half + 3, 0);
    ctx.lineTo(half - 3, 0);
    ctx.stroke();

    // Center pivot cap
    ctx.fillStyle = "#162120";
    ctx.strokeStyle = "#f0be59";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Reusable target renderer for both Signal Buoys and the Beacon Ship.
 */
export function drawTarget(ctx, target, opts = {}) {
  const { kind = "ship", lit = false, rawHit = false, accuracy = 0, time = 0 } = opts;
  ctx.save();

  if (kind === "buoy") {
    const bob = Math.sin(time * 2.1 + target.x * 0.04) * 2.5;
    ctx.translate(target.x, target.y + bob);

    // Ripple ring
    ctx.strokeStyle = lit ? "rgba(255, 223, 140, 0.45)" : "rgba(184, 199, 190, 0.18)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, (target.r || 24) + 4 + Math.sin(time * 3 + target.x) * 2, 0, Math.PI * 2);
    ctx.stroke();

    if (lit) {
      drawSpotlight(ctx, 0, 0, 40, "255, 232, 160", 0.62);
    }

    ctx.fillStyle = lit ? "#f0be59" : "#223431";
    ctx.strokeStyle = lit ? "#fff2c6" : "#708a82";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = lit ? "#fff9e2" : "#3a534d";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Beacon Ship
    const bob = Math.sin(time * 1.5) * 3;
    ctx.translate(target.x, target.y + bob);

    if (lit) {
      drawSpotlight(ctx, 0, 0, 72, "255, 236, 168", 0.72);
    } else if (rawHit) {
      drawSpotlight(ctx, 0, 0, 48, "240, 190, 89", 0.36);
    } else {
      drawSpotlight(ctx, 0, 0, 38, "80, 150, 130", 0.22);
    }

    // Ship hull silhouette
    ctx.fillStyle = "#1b2626";
    ctx.strokeStyle = lit ? "#ffdf8c" : "#6c857d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.lineTo(28, 6);
    ctx.lineTo(18, 19);
    ctx.lineTo(-19, 19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cabin / mast
    ctx.fillStyle = "#263634";
    ctx.fillRect(-8, -8, 16, 14);
    ctx.strokeStyle = lit ? "#ffdf8c" : "#7f948a";
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -8);
    ctx.stroke();

    // Top lantern & clearly visible target aperture ring
    ctx.fillStyle = lit ? "#fff8d6" : "#d49b35";
    ctx.beginPath();
    ctx.arc(0, -24, lit ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();

    // Optical target aperture ring
    const apR = target.r || 30;
    ctx.strokeStyle = lit ? "#fff2c6" : rawHit ? "#f0be59" : "rgba(142, 203, 185, 0.55)";
    ctx.lineWidth = lit ? 2.5 : 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, apR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = lit ? "#ffdf8c" : rawHit ? "#f0be59" : "rgba(220, 232, 226, 0.72)";
    const label = lit
      ? `LOCKED ${accuracy}%`
      : rawHit
        ? `ALIGN ${accuracy}%`
        : "APERTURE";
    ctx.fillText(label, 0, 42);
  }

  ctx.restore();
}

/**
 * Reusable coastal lighthouse tower renderer.
 */
export function drawLighthouse(ctx, lh, time = 0, opts = {}) {
  const { hovered = false, selected = false } = opts;
  ctx.save();
  ctx.translate(lh.x, lh.y);

  if (hovered || selected) {
    ctx.strokeStyle = selected ? "rgba(255, 223, 140, 0.88)" : "rgba(240, 190, 89, 0.48)";
    ctx.lineWidth = selected ? 2.5 : 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Headland rocky bluff
  ctx.fillStyle = "#12211e";
  ctx.strokeStyle = "rgba(184, 199, 190, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pulsing warm lantern spotlight
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  drawSpotlight(ctx, 0, 0, 46 * pulse, "255, 236, 176", 0.75);

  // Tower exterior ring
  ctx.fillStyle = "#222e2d";
  ctx.strokeStyle = "#f0be59";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating lantern emitter nozzle
  ctx.rotate(lh.angle);
  ctx.fillStyle = "#ffdf8c";
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(27, -4);
  ctx.lineTo(27, 4);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();

  // Core lamp
  ctx.fillStyle = "#fff9e0";
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export class CoastalRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.stars = this._createStars(95);
    this.motes = this._createMotes(36);
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.spotlightSpeed = 0.35; // rad/s (adjustable)
    this.spotlightHalfAngle = 0.42; // ~48 deg total cone
  }

  _createStars(count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random() * STAGE_W,
        y: Math.random() * 210,
        r: Math.random() * 1.6 + 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.8,
      });
    }
    return arr;
  }

  _createMotes(count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random() * STAGE_W,
        y: Math.random() * STAGE_H,
        vx: 6 + Math.random() * 12,
        vy: -2 + Math.random() * 4,
        r: Math.random() * 1.8 + 0.6,
        alpha: 0.08 + Math.random() * 0.22,
      });
    }
    return arr;
  }

  getSafeRect() {
    const vw = this.viewW;
    const vh = this.viewH;
    // Reserve space for top HUD and bottom hint bar so no game objects are cut off
    const padX = Math.max(8, Math.min(24, vw * 0.015));
    const padTop = vw < 720 ? 96 : 62;
    const padBottom = vw < 720 ? 44 : 46;
    return {
      x: padX,
      y: padTop,
      w: Math.max(200, vw - padX * 2),
      h: Math.max(160, vh - padTop - padBottom),
    };
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(1, window.innerWidth);
    this.viewH = Math.max(1, window.innerHeight);

    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const safe = this.getSafeRect();
    const sx = safe.w / STAGE_W;
    const sy = safe.h / STAGE_H;
    this.scale = Math.min(sx, sy);
    this.offsetX = safe.x + (safe.w - STAGE_W * this.scale) * 0.5;
    this.offsetY = safe.y + (safe.h - STAGE_H * this.scale) * 0.5;
  }

  clientToStage(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale,
    };
  }

  render(state, time) {
    const ctx = this.ctx;

    // Full-bleed background charcoal-green gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    bgGrad.addColorStop(0, "#090f11");
    bgGrad.addColorStop(0.32, "#0d1f1c");
    bgGrad.addColorStop(1, "#081413");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // Clip cleanly to the single-screen stage
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, STAGE_H);
    ctx.clip();

    this._drawBackdrop(ctx, time);
    this._drawWater(ctx, time);
    this._drawLighthouseInterior(ctx, state.level.lighthouse, time);

    const lh = state.level.lighthouse;
    const coneAngle = time * this.spotlightSpeed;

    // 1. Subtle unlit silhouettes outside the spotlight cone
    ctx.save();
    ctx.globalAlpha = 0.22;
    for (const rock of state.level.rocks) {
      this._drawRock(ctx, rock);
    }
    for (const buoy of state.level.buoys) {
      drawTarget(ctx, buoy, { kind: "buoy", lit: false, time });
    }
    drawTarget(ctx, state.level.target, { kind: "ship", lit: false, rawHit: false, accuracy: 0, time });
    for (const node of state.level.nodes) {
      drawPrism(ctx, node, { hovered: false, selected: false, time });
    }
    ctx.restore();

    // 2. Rotating lighthouse spotlight cone illumination + clipped full-detail optics
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lh.x, lh.y);
    ctx.arc(lh.x, lh.y, 1600, coneAngle - this.spotlightHalfAngle, coneAngle + this.spotlightHalfAngle);
    ctx.closePath();

    // Soft golden spotlight cone wash
    const coneGrad = ctx.createRadialGradient(lh.x, lh.y, 20, lh.x, lh.y, 1200);
    coneGrad.addColorStop(0, "rgba(255, 232, 168, 0.16)");
    coneGrad.addColorStop(0.5, "rgba(240, 190, 89, 0.07)");
    coneGrad.addColorStop(1, "rgba(240, 190, 89, 0)");
    ctx.fillStyle = coneGrad;
    ctx.fill();

    // Clip detailed optical visibility to the illuminated spotlight cone
    ctx.clip();

    if (state.level.mists) {
      for (const mist of state.level.mists) {
        drawFog(ctx, mist, time);
      }
    }

    drawRays(ctx, state.beam, time);

    for (const rock of state.level.rocks) {
      this._drawRock(ctx, rock);
    }

    for (const buoy of state.level.buoys) {
      drawTarget(ctx, buoy, {
        kind: "buoy",
        lit: state.beam.hitBuoys.has(buoy.id),
        time,
      });
    }

    drawTarget(ctx, state.level.target, {
      kind: "ship",
      lit: state.beam.targetHit && state.beam.targetAccuracy >= 85 && state.allBuoysLit,
      rawHit: state.beam.targetHit,
      accuracy: state.beam.targetAccuracy || 0,
      time,
    });

    for (const node of state.level.nodes) {
      const inCone = this._isInSpotlight(node.x, node.y, lh, coneAngle);
      drawPrism(ctx, node, {
        hovered: state.hoveredId === node.id,
        selected: state.selectedId === node.id || state.draggingId === node.id,
        time,
      });
      if (inCone) {
        drawSpotlight(ctx, node.x, node.y, (node.r || 28) + 18, "255, 223, 140", 0.22);
      }
    }
    ctx.restore();

    drawLighthouse(ctx, state.level.lighthouse, time, {
      hovered: state.hoveredId === "lighthouse",
      selected: state.selectedId === "lighthouse" || state.draggingId === "lighthouse",
    });

    if (state.tutorialHighlightId) {
      this._drawTutorialHighlight(ctx, state.level, state.tutorialHighlightId, time);
    }

    this._drawMotes(ctx, time);

    // Crisp stage frame
    ctx.strokeStyle = "rgba(240, 190, 89, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, STAGE_W - 1.5, STAGE_H - 1.5);

    ctx.restore();
  }

  _drawBackdrop(ctx, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, 165);
    sky.addColorStop(0, "#0b1114");
    sky.addColorStop(0.6, "#102421");
    sky.addColorStop(1, "#15302a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_W, 165);

    for (const s of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.fillStyle = `rgba(255, 236, 186, ${0.25 + twinkle * 0.55})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#0e1d1b";
    ctx.beginPath();
    ctx.moveTo(0, 150);
    ctx.lineTo(140, 108);
    ctx.lineTo(310, 134);
    ctx.lineTo(480, 96);
    ctx.lineTo(680, 128);
    ctx.lineTo(860, 102);
    ctx.lineTo(1060, 130);
    ctx.lineTo(1200, 104);
    ctx.lineTo(STAGE_W, 124);
    ctx.lineTo(STAGE_W, 175);
    ctx.lineTo(0, 175);
    ctx.closePath();
    ctx.fill();

    const horizon = ctx.createLinearGradient(0, 125, 0, 185);
    horizon.addColorStop(0, "rgba(240, 190, 89, 0.08)");
    horizon.addColorStop(1, "rgba(13, 31, 28, 0)");
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 125, STAGE_W, 60);
  }

  _drawWater(ctx, time) {
    const sea = ctx.createLinearGradient(0, 150, 0, STAGE_H);
    sea.addColorStop(0, "#102824");
    sea.addColorStop(0.5, "#0b1d1b");
    sea.addColorStop(1, "#071211");
    ctx.fillStyle = sea;
    ctx.fillRect(0, 150, STAGE_W, STAGE_H - 150);

    ctx.save();
    ctx.strokeStyle = "rgba(184, 199, 190, 0.045)";
    ctx.lineWidth = 1;
    for (let r = 140; r <= 700; r += 140) {
      ctx.beginPath();
      ctx.arc(140, 380, r, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
    ctx.restore();

    ctx.lineWidth = 1.4;
    for (let row = 0; row < 12; row++) {
      const yBase = 185 + row * 45;
      const alpha = 0.05 + (row / 12) * 0.06;
      ctx.strokeStyle = `rgba(116, 172, 156, ${alpha})`;
      ctx.beginPath();
      for (let x = 0; x <= STAGE_W; x += 28) {
        const wave = Math.sin(x * 0.012 + time * 0.9 + row * 1.1) * 4.5 +
                     Math.cos(x * 0.007 - time * 0.55 + row) * 2.5;
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }
  }

  _drawLighthouseInterior(ctx, lh, time) {
    ctx.save();

    // Cast-iron lantern-room window mullions framing the coastal view
    ctx.strokeStyle = "rgba(26, 36, 36, 0.72)";
    ctx.lineWidth = 5;
    for (let x = 220; x < STAGE_W; x += 260) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, STAGE_H);
      ctx.stroke();

      // Subtle brass rivet highlight on each mullion
      ctx.fillStyle = "rgba(240, 190, 89, 0.22)";
      for (let y = 90; y < STAGE_H; y += 180) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Upperarched lantern-room cornice
    ctx.fillStyle = "rgba(11, 18, 19, 0.65)";
    ctx.fillRect(0, 0, STAGE_W, 18);
    ctx.strokeStyle = "rgba(240, 190, 89, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(STAGE_W, 18);
    ctx.stroke();

    // Lower stone & iron gallery parapet
    ctx.fillStyle = "rgba(12, 20, 19, 0.72)";
    ctx.fillRect(0, STAGE_H - 22, STAGE_W, 22);
    ctx.strokeStyle = "rgba(184, 199, 190, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, STAGE_H - 22);
    ctx.lineTo(STAGE_W, STAGE_H - 22);
    ctx.stroke();

    // Optical machinery: rotating brass clockwork gears beside the lighthouse housing
    const drawGear = (gx, gy, r, teeth, speed, alpha = 0.28) => {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(time * speed);
      ctx.strokeStyle = `rgba(212, 155, 53, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawGear(lh.x - 42, lh.y + 62, 26, 12, 0.45, 0.32);
    drawGear(lh.x + 8, lh.y + 84, 18, 9, -0.65, 0.26);

    ctx.restore();
  }

  _drawRock(ctx, rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);

    ctx.strokeStyle = "rgba(184, 214, 206, 0.14)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rock.r * 1.04, 0, Math.PI * 2);
    ctx.stroke();

    const points = 9;
    ctx.beginPath();
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const wobble = 0.8 + ((Math.sin(rock.x * 0.13 + i * 2.1) + 1) * 0.16);
      const px = Math.cos(a) * rock.r * wobble;
      const py = Math.sin(a) * rock.r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const g = ctx.createRadialGradient(-rock.r * 0.25, -rock.r * 0.25, 6, 0, 0, rock.r);
    g.addColorStop(0, "#2f3d3c");
    g.addColorStop(0.6, "#1a2324");
    g.addColorStop(1, "#0d1314");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(120, 145, 140, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  _isInSpotlight(x, y, lh, coneAngle) {
    const ang = Math.atan2(y - lh.y, x - lh.x);
    let diff = (ang - coneAngle) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) <= this.spotlightHalfAngle;
  }

  _drawTutorialHighlight(ctx, level, targetId, time) {
    let pt = null;
    let r = 44;
    if (targetId === "lighthouse") {
      pt = level.lighthouse;
      r = 46;
    } else if (targetId === "target") {
      pt = level.target;
      r = (level.target.r || 30) + 14;
    } else {
      const node = level.nodes.find((n) => n.id === targetId);
      if (node) {
        pt = node;
        r = (node.r || 28) + 20;
      }
    }
    if (!pt) return;

    const pulse = 1 + Math.sin(time * 4.5) * 0.08;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 223, 140, 0.92)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawMotes(ctx, time) {
    for (const m of this.motes) {
      const x = (m.x + time * m.vx) % STAGE_W;
      const y = (m.y + time * m.vy + STAGE_H) % STAGE_H;
      ctx.fillStyle = `rgba(255, 228, 160, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
