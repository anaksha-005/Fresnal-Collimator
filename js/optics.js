// 2D Optical Raycasting Engine for Fresnal Collimator
// Coordinates use a virtual 1280 x 720 stage scaled to fit the viewport.

export const STAGE_W = 1280;
export const STAGE_H = 720;
const MAX_BOUNCES = 14;
const EPS = 1.5;

export function normAngle(a) {
  let r = a % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r;
}

function rayCircleIntersect(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) * 0.5;
  const t2 = (-b + disc) * 0.5;
  if (t1 > EPS) return t1;
  if (t2 > EPS) return t2;
  return null;
}

function raySegmentIntersect(ox, oy, dx, dy, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const denom = dx * vy - dy * vx;
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((x1 - ox) * vy - (y1 - oy) * vx) / denom;
  const u = ((x1 - ox) * dy - (y1 - oy) * dx) / denom;
  if (t > EPS && u >= 0 && u <= 1) return t;
  return null;
}

function getMirrorEndpoints(node) {
  const half = (node.length || 68) * 0.5;
  const cos = Math.cos(node.angle);
  const sin = Math.sin(node.angle);
  return {
    x1: node.x - cos * half,
    y1: node.y - sin * half,
    x2: node.x + cos * half,
    y2: node.y + sin * half,
    nx: -sin,
    ny: cos,
  };
}

/**
 * Trace the lighthouse beam across the cove.
 * Returns { segments, hitBuoys, targetHit }
 */
export function traceBeam(level) {
  const segments = [];
  const hitBuoys = new Set();
  let targetHit = false;
  let targetAccuracy = 0;

  let dx = Math.cos(level.lighthouse.angle);
  let dy = Math.sin(level.lighthouse.angle);
  let ox = level.lighthouse.x + dx * 26;
  let oy = level.lighthouse.y + dy * 26;
  let collimated = false;
  let intensity = 0.82;
  let lastNodeId = null;
  let lastMistIdx = -1;

  for (let bounce = 0; bounce < MAX_BOUNCES; bounce++) {
    let bestT = Infinity;
    let bestHit = null;

    // 1. Stage boundaries
    if (dx > 1e-6) {
      const t = (STAGE_W - ox) / dx;
      if (t > EPS && t < bestT) { bestT = t; bestHit = { type: "edge" }; }
    } else if (dx < -1e-6) {
      const t = (0 - ox) / dx;
      if (t > EPS && t < bestT) { bestT = t; bestHit = { type: "edge" }; }
    }
    if (dy > 1e-6) {
      const t = (STAGE_H - oy) / dy;
      if (t > EPS && t < bestT) { bestT = t; bestHit = { type: "edge" }; }
    } else if (dy < -1e-6) {
      const t = (0 - oy) / dy;
      if (t > EPS && t < bestT) { bestT = t; bestHit = { type: "edge" }; }
    }

    // 2. Sea stacks (rock obstacles)
    for (const rock of level.rocks) {
      const t = rayCircleIntersect(ox, oy, dx, dy, rock.x, rock.y, rock.r * 0.88);
      if (t !== null && t < bestT) {
        bestT = t;
        bestHit = { type: "rock", rock };
      }
    }

    // 3. Target Beacon Ship
    const tgt = level.target;
    const tTarget = rayCircleIntersect(ox, oy, dx, dy, tgt.x, tgt.y, tgt.r || 28);
    if (tTarget !== null && tTarget < bestT) {
      bestT = tTarget;
      bestHit = { type: "target" };
    }

    // 4. Optical nodes (Fresnel lenses & mirrors)
    for (const node of level.nodes) {
      if (node.id === lastNodeId) continue;

      if (node.type === "mirror") {
        const ep = getMirrorEndpoints(node);
        const t = raySegmentIntersect(ox, oy, dx, dy, ep.x1, ep.y1, ep.x2, ep.y2);
        if (t !== null && t < bestT) {
          bestT = t;
          bestHit = { type: "mirror", node, ep };
        }
      } else if (node.type === "lens") {
        const t = rayCircleIntersect(ox, oy, dx, dy, node.x, node.y, node.r || 26);
        if (t !== null && t < bestT) {
          bestT = t;
          bestHit = { type: "lens", node };
        }
      }
    }

    // 5. Sea-fog refraction bands (physically deflect rays)
    if (level.mists) {
      for (let mi = 0; mi < level.mists.length; mi++) {
        if (mi === lastMistIdx) continue;
        const mist = level.mists[mi];
        const tMist = rayCircleIntersect(ox, oy, dx, dy, mist.x, mist.y, mist.r);
        if (tMist !== null && tMist < bestT) {
          bestT = tMist;
          bestHit = { type: "mist", mist, mistIdx: mi };
        }
      }
    }

    const ex = ox + dx * bestT;
    const ey = oy + dy * bestT;

    // Check which signal buoys this beam segment passes through
    for (const buoy of level.buoys) {
      const bdx = ex - ox;
      const bdy = ey - oy;
      const lenSq = bdx * bdx + bdy * bdy;
      if (lenSq < 1e-6) continue;
      let proj = ((buoy.x - ox) * bdx + (buoy.y - oy) * bdy) / lenSq;
      proj = Math.max(0, Math.min(1, proj));
      const px = ox + proj * bdx;
      const py = oy + proj * bdy;
      const dist = Math.hypot(buoy.x - px, buoy.y - py);
      if (dist <= (buoy.r || 22)) {
        hitBuoys.add(buoy.id);
      }
    }

    segments.push({
      x1: ox,
      y1: oy,
      x2: ex,
      y2: ey,
      collimated,
      intensity,
      endType: bestHit ? bestHit.type : "edge",
    });

    if (!bestHit || bestHit.type === "edge" || bestHit.type === "rock") {
      break;
    }

    if (bestHit.type === "mist") {
      // Physical fog refraction: deflect ray direction consistently based on entry normal
      const { mist, mistIdx } = bestHit;
      const refractRad = mist.refractAngle ?? (collimated ? 0.12 : 0.24);
      const curAng = Math.atan2(dy, dx);
      const nextAng = curAng + refractRad;
      dx = Math.cos(nextAng);
      dy = Math.sin(nextAng);
      ox = ex;
      oy = ey;
      lastMistIdx = mistIdx;
      lastNodeId = null;
      intensity = Math.max(0.5, intensity * 0.9);
      continue;
    }

    if (bestHit.type === "target") {
      targetHit = true;
      // Compute alignment accuracy from ray-to-aperture-center offset and collimation
      const toCenterX = tgt.x - ox;
      const toCenterY = tgt.y - oy;
      const perpDist = Math.abs(toCenterX * dy - toCenterY * dx);
      const r = tgt.r || 30;
      const centerScore = Math.max(0, 1 - perpDist / r);
      targetAccuracy = collimated
        ? Math.round(70 + centerScore * 30)
        : Math.round(25 + centerScore * 20);
      break;
    }

    if (bestHit.type === "mirror") {
      const { ep, node } = bestHit;
      let nx = ep.nx;
      let ny = ep.ny;
      const dot = dx * nx + dy * ny;
      // Reflect off whichever face the ray hits
      dx = dx - 2 * dot * nx;
      dy = dy - 2 * dot * ny;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      ox = ex;
      oy = ey;
      lastNodeId = node.id;
      intensity = Math.max(0.55, intensity * 0.96);
    } else if (bestHit.type === "lens") {
      // Fresnel collimator redirects and focuses the beam along its optical axis
      const node = bestHit.node;
      dx = Math.cos(node.angle);
      dy = Math.sin(node.angle);
      ox = node.x + dx * ((node.r || 26) * 0.4);
      oy = node.y + dy * ((node.r || 26) * 0.4);
      collimated = true;
      intensity = 1.0;
      lastNodeId = node.id;
    }
  }

  return { segments, hitBuoys, targetHit, targetAccuracy };
}
