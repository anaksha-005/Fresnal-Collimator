// Atmospheric 2D Canvas Renderer for Fresnal Collimator
import { STAGE_W, STAGE_H } from "./optics.js";

export class CoastalRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.stars = this._createStars(95);
    this.motes = this._createMotes(36);
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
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

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Letterbox/fit virtual stage cleanly with full-bleed dark ocean backdrop
    const sx = w / STAGE_W;
    const sy = h / STAGE_H;
    this.scale = Math.min(sx, sy);
    this.offsetX = (w - STAGE_W * this.scale) * 0.5;
    this.offsetY = (h - STAGE_H * this.scale) * 0.5;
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
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Full-bleed background charcoal-green gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, vh);
    bgGrad.addColorStop(0, "#090f11");
    bgGrad.addColorStop(0.32, "#0d1f1c");
    bgGrad.addColorStop(1, "#081413");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // 1. Sky, stars, distant horizon & headland silhouettes
    this._drawBackdrop(ctx, time);

    // 2. Animated coastal water waves
    this._drawWater(ctx, time);

    // 3. Sea mist banks (below beam so glow interacts nicely)
    if (state.level.mists) {
      for (const mist of state.level.mists) {
        this._drawMist(ctx, mist, time);
      }
    }

    // 4. Lighthouse beam & volumetric glow
    this._drawBeam(ctx, state.beam, time);

    // 5. Sea stacks / coastal rocks
    for (const rock of state.level.rocks) {
      this._drawRock(ctx, rock);
    }

    // 6. Signal buoys
    for (const buoy of state.level.buoys) {
      const lit = state.beam.hitBuoys.has(buoy.id);
      this._drawBuoy(ctx, buoy, lit, time);
    }

    // 7. Target beacon ship
    this._drawTargetShip(ctx, state.level.target, state.beam.targetHit && state.allBuoysLit, state.beam.targetHit, time);

    // 8. Optical nodes (Fresnel lenses & brass mirrors)
    for (const node of state.level.nodes) {
      const isHovered = state.hoveredId === node.id;
      const isSelected = state.selectedId === node.id || state.draggingId === node.id;
      if (node.type === "lens") {
        this._drawFresnelLens(ctx, node, isHovered, isSelected, time);
      } else {
        this._drawMirror(ctx, node, isHovered, isSelected);
      }
    }

    // 9. Lighthouse headland & tower
    this._drawLighthouse(ctx, state.level.lighthouse, time);

    // 10. Drifting sea-spray / golden dust motes
    this._drawMotes(ctx, time);

    // Subtle stage border vignette
    ctx.strokeStyle = "rgba(240, 190, 89, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, STAGE_W - 1.5, STAGE_H - 1.5);

    ctx.restore();
  }

  _drawBackdrop(ctx, time) {
    // Deep coastal night sky
    const sky = ctx.createLinearGradient(0, 0, 0, 165);
    sky.addColorStop(0, "#0b1114");
    sky.addColorStop(0.6, "#102421");
    sky.addColorStop(1, "#15302a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_W, 165);

    // Twinkling stars
    for (const s of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.fillStyle = `rgba(255, 236, 186, ${0.25 + twinkle * 0.55})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant mountain / coastal ridge silhouette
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

    // Subtle warm horizon mist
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

    // Subtle compass chart grid rings around the cove
    ctx.save();
    ctx.strokeStyle = "rgba(184, 199, 190, 0.045)";
    ctx.lineWidth = 1;
    for (let r = 140; r <= 700; r += 140) {
      ctx.beginPath();
      ctx.arc(140, 380, r, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
    ctx.restore();

    // Gentle wave crests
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

  _drawMist(ctx, mist, time) {
    ctx.save();
    const pulse = 1 + Math.sin(time * 0.8 + mist.x * 0.01) * 0.04;
    const r = mist.r * pulse;
    const g = ctx.createRadialGradient(mist.x, mist.y, r * 0.15, mist.x, mist.y, r);
    g.addColorStop(0, "rgba(166, 196, 188, 0.34)");
    g.addColorStop(0.55, "rgba(104, 140, 132, 0.2)");
    g.addColorStop(1, "rgba(13, 31, 28, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(mist.x, mist.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Dashed boundary hint
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = "rgba(184, 214, 206, 0.22)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mist.x, mist.y, mist.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(210, 228, 222, 0.5)";
    ctx.fillText("SEA MIST", mist.x, mist.y + 4);
    ctx.restore();
  }

  _drawBeam(ctx, beam, time) {
    const flicker = 0.96 + Math.sin(time * 11) * 0.025 + Math.cos(time * 7.3) * 0.015;

    for (const seg of beam.segments) {
      ctx.save();
      ctx.lineCap = "round";

      const isCol = seg.collimated;
      const baseAlpha = seg.intensity * flicker;

      // Outer volumetric halo
      ctx.strokeStyle = isCol
        ? `rgba(255, 223, 140, ${baseAlpha * 0.16})`
        : `rgba(240, 190, 89, ${baseAlpha * 0.11})`;
      ctx.lineWidth = isCol ? 42 : 52;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Mid warm beam
      ctx.strokeStyle = isCol
        ? `rgba(255, 225, 138, ${baseAlpha * 0.42})`
        : `rgba(240, 190, 89, ${baseAlpha * 0.26})`;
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

      // Impact glow at endpoint
      if (seg.endType === "rock" || seg.endType === "mirror" || seg.endType === "lens" || seg.endType === "target" || seg.endType === "mist") {
        const g = ctx.createRadialGradient(seg.x2, seg.y2, 2, seg.x2, seg.y2, seg.endType === "mist" ? 36 : 24);
        g.addColorStop(0, "rgba(255, 244, 200, 0.75)");
        g.addColorStop(0.5, "rgba(240, 190, 89, 0.24)");
        g.addColorStop(1, "rgba(240, 190, 89, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(seg.x2, seg.y2, seg.endType === "mist" ? 36 : 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawRock(ctx, rock) {
    ctx.save();
    ctx.translate(rock.x, rock.y);

    // Water foam ring
    ctx.strokeStyle = "rgba(184, 214, 206, 0.14)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rock.r * 1.04, 0, Math.PI * 2);
    ctx.stroke();

    // Jagged charcoal sea stack polygon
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

  _drawBuoy(ctx, buoy, lit, time) {
    ctx.save();
    const bob = Math.sin(time * 2.1 + buoy.x * 0.04) * 2.5;
    ctx.translate(buoy.x, buoy.y + bob);

    // Ripple ring
    ctx.strokeStyle = lit ? "rgba(255, 223, 140, 0.45)" : "rgba(184, 199, 190, 0.18)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, buoy.r + 4 + Math.sin(time * 3 + buoy.x) * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Outer halo when lit
    if (lit) {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
      g.addColorStop(0, "rgba(255, 232, 160, 0.65)");
      g.addColorStop(1, "rgba(240, 190, 89, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Buoy body
    ctx.fillStyle = lit ? "#f0be59" : "#223431";
    ctx.strokeStyle = lit ? "#fff2c6" : "#708a82";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner core lamp
    ctx.fillStyle = lit ? "#fff9e2" : "#3a534d";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawTargetShip(ctx, tgt, unlockedLit, rawHit, time) {
    ctx.save();
    const bob = Math.sin(time * 1.5) * 3;
    ctx.translate(tgt.x, tgt.y + bob);

    // Beacon halo
    const haloR = unlockedLit ? 68 : rawHit ? 46 : 36;
    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, haloR);
    if (unlockedLit) {
      halo.addColorStop(0, "rgba(255, 236, 168, 0.72)");
      halo.addColorStop(1, "rgba(240, 190, 89, 0)");
    } else if (rawHit) {
      halo.addColorStop(0, "rgba(240, 190, 89, 0.35)");
      halo.addColorStop(1, "rgba(240, 190, 89, 0)");
    } else {
      halo.addColorStop(0, "rgba(80, 150, 130, 0.22)");
      halo.addColorStop(1, "rgba(13, 31, 28, 0)");
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Ship hull silhouette
    ctx.fillStyle = "#1b2626";
    ctx.strokeStyle = unlockedLit ? "#ffdf8c" : "#6c857d";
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
    ctx.strokeStyle = unlockedLit ? "#ffdf8c" : "#7f948a";
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -8);
    ctx.stroke();

    // Top lantern
    ctx.fillStyle = unlockedLit ? "#fff8d6" : "#d49b35";
    ctx.beginPath();
    ctx.arc(0, -24, unlockedLit ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = unlockedLit ? "#ffdf8c" : "rgba(220, 232, 226, 0.72)";
    ctx.fillText(unlockedLit ? "HOME LOCKED" : "BEACON SHIP", 0, 36);

    ctx.restore();
  }

  _drawFresnelLens(ctx, node, hovered, selected, time) {
    ctx.save();
    ctx.translate(node.x, node.y);

    // Selection / hover ring
    if (hovered || selected) {
      ctx.strokeStyle = selected ? "rgba(255, 223, 140, 0.85)" : "rgba(240, 190, 89, 0.45)";
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, node.r + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Stone pylon base
    ctx.fillStyle = "#162120";
    ctx.strokeStyle = "rgba(184, 199, 190, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, node.r + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(node.angle);

    // Stepped Fresnel glass body
    const glass = ctx.createRadialGradient(0, 0, 3, 0, 0, node.r);
    glass.addColorStop(0, "rgba(255, 244, 200, 0.55)");
    glass.addColorStop(0.55, "rgba(128, 210, 188, 0.35)");
    glass.addColorStop(1, "rgba(33, 78, 67, 0.55)");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.arc(0, 0, node.r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Concentric Fresnel ridges
    ctx.strokeStyle = hovered || selected ? "#ffdf8c" : "#8ecbb9";
    ctx.lineWidth = 1.6;
    for (const rr of [9, 16, 23]) {
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Brass mount & aiming arrow showing collimated output direction
    ctx.strokeStyle = "#f0be59";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(node.r + 16, 0);
    ctx.stroke();

    ctx.fillStyle = "#ffdf8c";
    ctx.beginPath();
    ctx.moveTo(node.r + 22, 0);
    ctx.lineTo(node.r + 12, -6);
    ctx.lineTo(node.r + 12, 6);
    ctx.closePath();
    ctx.fill();

    // Center crystal
    const pulse = 3.5 + Math.sin(time * 3.5 + node.x) * 0.6;
    ctx.fillStyle = "#fff5cc";
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawMirror(ctx, node, hovered, selected) {
    ctx.save();
    ctx.translate(node.x, node.y);

    const half = (node.length || 76) * 0.5;

    if (hovered || selected) {
      ctx.strokeStyle = selected ? "rgba(255, 223, 140, 0.85)" : "rgba(240, 190, 89, 0.45)";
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

    // Reflective silver-gold glass edge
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

    ctx.restore();
  }

  _drawLighthouse(ctx, lh, time) {
    ctx.save();
    ctx.translate(lh.x, lh.y);

    // Headland rocky bluff
    ctx.fillStyle = "#12211e";
    ctx.strokeStyle = "rgba(184, 199, 190, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm lantern room glow
    const pulse = 1 + Math.sin(time * 4) * 0.08;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 42 * pulse);
    g.addColorStop(0, "rgba(255, 244, 198, 0.9)");
    g.addColorStop(0.5, "rgba(240, 190, 89, 0.35)");
    g.addColorStop(1, "rgba(240, 190, 89, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 42 * pulse, 0, Math.PI * 2);
    ctx.fill();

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
