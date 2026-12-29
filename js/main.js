import { audio } from "./audio.js";
import { traceBeam } from "./optics.js";
import { LEVELS, cloneLevel } from "./levels.js";
import { CoastalRenderer } from "./renderer.js";

const STORAGE_KEY = "fresnal_collimator_progress_v1";

const canvas = document.getElementById("gameCanvas");
const renderer = new CoastalRenderer(canvas);

// UI elements
const hud = document.getElementById("hud");
const hintBar = document.getElementById("hintBar");
const levelPill = document.getElementById("levelPill");
const levelName = document.getElementById("levelName");
const buoyCount = document.getElementById("buoyCount");
const moveCount = document.getElementById("moveCount");
const timeCount = document.getElementById("timeCount");

const titleOverlay = document.getElementById("titleOverlay");
const levelsOverlay = document.getElementById("levelsOverlay");
const levelGrid = document.getElementById("levelGrid");
const completeOverlay = document.getElementById("completeOverlay");
const completeEyebrow = document.getElementById("completeEyebrow");
const completeTitle = document.getElementById("completeTitle");
const completeStars = document.getElementById("completeStars");
const completeMoves = document.getElementById("completeMoves");
const completeTime = document.getElementById("completeTime");

const btnPlay = document.getElementById("btnPlay");
const btnTitleLevels = document.getElementById("btnTitleLevels");
const btnCloseLevels = document.getElementById("btnCloseLevels");
const btnReset = document.getElementById("btnReset");
const btnMute = document.getElementById("btnMute");
const btnLevels = document.getElementById("btnLevels");
const btnReplay = document.getElementById("btnReplay");
const btnNext = document.getElementById("btnNext");

// Persistent progress
function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveProgress(prog) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
  } catch {
    // Ignore storage quota errors
  }
}

const state = {
  mode: "title", // "title" | "playing" | "complete"
  levelIndex: 0,
  level: cloneLevel(LEVELS[0]),
  beam: { segments: [], hitBuoys: new Set(), targetHit: false },
  prevBuoys: new Set(),
  allBuoysLit: false,
  hoveredId: null,
  selectedId: null,
  draggingId: null,
  dragMoved: false,
  moves: 0,
  elapsed: 0,
  lockTimer: 0,
  progress: loadProgress(),
};

function formatTime(sec) {
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function updateHud() {
  levelPill.textContent = `COVE ${state.levelIndex + 1} / ${LEVELS.length}`;
  levelName.textContent = state.level.name;
  buoyCount.textContent = `${state.beam.hitBuoys.size} / ${state.level.buoys.length}`;
  moveCount.textContent = String(state.moves);
  timeCount.textContent = formatTime(state.elapsed);
}

function recomputeBeam(playChimes = false) {
  const beam = traceBeam(state.level);
  if (playChimes) {
    let idx = 0;
    for (const id of beam.hitBuoys) {
      if (!state.prevBuoys.has(id)) {
        audio.playBuoyChime(idx);
      }
      idx++;
    }
  }
  state.prevBuoys = new Set(beam.hitBuoys);
  state.beam = beam;
  state.allBuoysLit = beam.hitBuoys.size === state.level.buoys.length;
  updateHud();
}

function loadLevel(index) {
  state.levelIndex = index;
  state.level = cloneLevel(LEVELS[index]);
  state.hoveredId = null;
  state.selectedId = state.level.nodes[0] ? state.level.nodes[0].id : null;
  state.draggingId = null;
  state.moves = 0;
  state.elapsed = 0;
  state.lockTimer = 0;
  state.prevBuoys = new Set();
  state.mode = "playing";

  titleOverlay.classList.add("hidden");
  levelsOverlay.classList.add("hidden");
  completeOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  hintBar.classList.remove("hidden");

  recomputeBeam(false);
}

function openLevelSelect() {
  levelGrid.innerHTML = "";
  LEVELS.forEach((lvl, idx) => {
    const stars = state.progress[lvl.id] || 0;
    const tile = document.createElement("button");
    tile.className = "level-tile" + (stars > 0 ? " completed" : "");
    tile.innerHTML = `
      <span class="level-tile-num">${idx + 1}</span>
      <span class="level-tile-name">${lvl.name}</span>
      <span class="level-tile-stars">${"★".repeat(stars)}${"☆".repeat(Math.max(0, 3 - stars))}</span>
    `;
    tile.addEventListener("click", () => {
      audio.unlock();
      audio.playClick();
      loadLevel(idx);
    });
    levelGrid.appendChild(tile);
  });
  levelsOverlay.classList.remove("hidden");
}

function computeStars() {
  const par = state.level.parMoves;
  if (state.moves <= par) return 3;
  if (state.moves <= par + 4) return 2;
  return 1;
}

function triggerComplete() {
  state.mode = "complete";
  audio.playVictoryChord();

  const stars = computeStars();
  const prev = state.progress[state.level.id] || 0;
  if (stars > prev) {
    state.progress[state.level.id] = stars;
    saveProgress(state.progress);
  }

  const isLast = state.levelIndex >= LEVELS.length - 1;
  completeEyebrow.textContent = isLast ? "ALL COVES ILLUMINATED" : "BEACON LOCKED";
  completeTitle.textContent = state.level.name;
  completeStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
  completeMoves.textContent = String(state.moves);
  completeTime.textContent = formatTime(state.elapsed);
  btnNext.textContent = isLast ? "Play Again" : "Next Cove";

  completeOverlay.classList.remove("hidden");
}

function findNodeAt(sx, sy) {
  for (let i = state.level.nodes.length - 1; i >= 0; i--) {
    const n = state.level.nodes[i];
    const hitR = n.type === "mirror" ? Math.max(38, (n.length || 76) * 0.55) : (n.r || 28) + 16;
    if (Math.hypot(sx - n.x, sy - n.y) <= hitR) {
      return n;
    }
  }
  return null;
}

function registerMove() {
  state.moves += 1;
  audio.playClick();
  recomputeBeam(true);
}

// Pointer input
canvas.addEventListener("pointerdown", (e) => {
  if (state.mode !== "playing") return;
  audio.unlock();
  const pt = renderer.clientToStage(e.clientX, e.clientY);
  const node = findNodeAt(pt.x, pt.y);
  if (node) {
    state.selectedId = node.id;
    state.draggingId = node.id;
    state.dragMoved = false;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (state.mode !== "playing") return;
  const pt = renderer.clientToStage(e.clientX, e.clientY);

  if (state.draggingId) {
    const node = state.level.nodes.find((n) => n.id === state.draggingId);
    if (node) {
      node.angle = Math.atan2(pt.y - node.y, pt.x - node.x);
      state.dragMoved = true;
      recomputeBeam(true);
    }
    return;
  }

  const hit = findNodeAt(pt.x, pt.y);
  state.hoveredId = hit ? hit.id : null;
  canvas.style.cursor = hit ? "grab" : "default";
});

canvas.addEventListener("pointerup", (e) => {
  if (!state.draggingId) return;
  const node = state.level.nodes.find((n) => n.id === state.draggingId);
  if (node) {
    if (!state.dragMoved) {
      // Quick click rotates by +15 degrees
      node.angle += Math.PI / 12;
    }
    registerMove();
  }
  state.draggingId = null;
  canvas.style.cursor = state.hoveredId ? "grab" : "default";
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
});

// Scroll wheel fine-tune
canvas.addEventListener("wheel", (e) => {
  if (state.mode !== "playing") return;
  const targetId = state.hoveredId || state.selectedId;
  const node = state.level.nodes.find((n) => n.id === targetId);
  if (!node) return;
  e.preventDefault();
  audio.unlock();
  const delta = e.deltaY > 0 ? 1 : -1;
  node.angle += delta * (Math.PI / 60); // 3 degrees
  recomputeBeam(true);
}, { passive: false });

// Keyboard controls
window.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "m") {
    toggleMute();
    return;
  }
  if (state.mode !== "playing") return;
  if (e.key.toLowerCase() === "r") {
    loadLevel(state.levelIndex);
    return;
  }
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
    const node = state.level.nodes.find((n) => n.id === state.selectedId);
    if (node) {
      node.angle -= Math.PI / 60;
      recomputeBeam(true);
    }
  } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
    const node = state.level.nodes.find((n) => n.id === state.selectedId);
    if (node) {
      node.angle += Math.PI / 60;
      recomputeBeam(true);
    }
  }
});

function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  btnMute.textContent = audio.muted ? "Sound: Off" : "Sound: On";
}

// Button listeners
btnPlay.addEventListener("click", () => {
  audio.unlock();
  audio.playClick();
  loadLevel(0);
});

btnTitleLevels.addEventListener("click", () => {
  audio.unlock();
  audio.playClick();
  openLevelSelect();
});

btnLevels.addEventListener("click", () => {
  audio.playClick();
  openLevelSelect();
});

btnCloseLevels.addEventListener("click", () => {
  audio.playClick();
  levelsOverlay.classList.add("hidden");
});

btnReset.addEventListener("click", () => {
  audio.playClick();
  loadLevel(state.levelIndex);
});

btnMute.addEventListener("click", toggleMute);

btnReplay.addEventListener("click", () => {
  audio.playClick();
  loadLevel(state.levelIndex);
});

btnNext.addEventListener("click", () => {
  audio.playClick();
  const next = state.levelIndex + 1 < LEVELS.length ? state.levelIndex + 1 : 0;
  loadLevel(next);
});

// Resize & main loop
window.addEventListener("resize", () => renderer.resize());
if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(document.getElementById("app"));
}
renderer.resize();
recomputeBeam(false);

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const timeSec = now * 0.001;

  if (state.mode === "playing") {
    state.elapsed += dt;
    timeCount.textContent = formatTime(state.elapsed);

    if (state.beam.targetHit && state.allBuoysLit) {
      state.lockTimer += dt;
      if (state.lockTimer >= 0.45) {
        triggerComplete();
      }
    } else {
      state.lockTimer = 0;
    }
  }

  renderer.render(state, timeSec);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
