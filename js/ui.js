// Dedicated UI & Overlay Controller for Fresnal Collimator
// Manages Menu, Instruction, LevelSelection, Playing, Passed, Victory, and Defeat views.

export const GameState = Object.freeze({
  MENU: "Menu",
  INSTRUCTION: "Instruction",
  LEVEL_SELECTION: "LevelSelection",
  PLAYING: "Playing",
  PAUSED: "Paused",
  PASSED: "Passed",
  VICTORY: "Victory",
  DEFEAT: "Defeat",
});

export function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export class UIController {
  constructor(handlers) {
    this.handlers = handlers;

    this.hud = document.getElementById("hud");
    this.hintBar = document.getElementById("hintBar");
    this.levelPill = document.getElementById("levelPill");
    this.levelName = document.getElementById("levelName");
    this.buoyCount = document.getElementById("buoyCount");
    this.alignCount = document.getElementById("alignCount");
    this.scoreCount = document.getElementById("scoreCount");
    this.timeCount = document.getElementById("timeCount");

    this.titleOverlay = document.getElementById("titleOverlay");
    this.instructionOverlay = document.getElementById("instructionOverlay");
    this.levelsOverlay = document.getElementById("levelsOverlay");
    this.levelGrid = document.getElementById("levelGrid");
    this.pauseOverlay = document.getElementById("pauseOverlay");
    this.completeOverlay = document.getElementById("completeOverlay");

    this.completeEyebrow = document.getElementById("completeEyebrow");
    this.completeTitle = document.getElementById("completeTitle");
    this.completeStars = document.getElementById("completeStars");
    this.completeMessage = document.getElementById("completeMessage");
    this.completeMoves = document.getElementById("completeMoves");
    this.completeTime = document.getElementById("completeTime");
    this.completeScore = document.getElementById("completeScore");

    this.btnMute = document.getElementById("btnMute");
    this.btnTitleMute = document.getElementById("btnTitleMute");
    this.btnNext = document.getElementById("btnNext");
    this.btnReplay = document.getElementById("btnReplay");

    this._bindButtons();
  }

  _bindButtons() {
    document.getElementById("btnPlay").addEventListener("click", () => this.handlers.onPlay());
    document.getElementById("btnInstructions").addEventListener("click", () => this.handlers.onOpenInstructions());
    document.getElementById("btnTitleLevels").addEventListener("click", () => this.handlers.onOpenLevels());

    document.getElementById("btnInstructionPlay").addEventListener("click", () => this.handlers.onPlay());
    document.getElementById("btnInstructionBack").addEventListener("click", () => this.handlers.onBackToMenu());

    document.getElementById("btnCloseLevels").addEventListener("click", () => this.handlers.onCloseLevels());
    document.getElementById("btnReset").addEventListener("click", () => this.handlers.onReset());
    document.getElementById("btnLevels").addEventListener("click", () => this.handlers.onOpenLevels());
    this.btnMute.addEventListener("click", () => this.handlers.onToggleMute());
    this.btnTitleMute.addEventListener("click", () => this.handlers.onToggleMute());

    this.btnReplay.addEventListener("click", () => this.handlers.onReplay());
    this.btnNext.addEventListener("click", () => this.handlers.onNext());

    document.getElementById("btnResume").addEventListener("click", () => this.handlers.onResume());
    document.getElementById("btnPauseRestart").addEventListener("click", () => this.handlers.onReset());
    document.getElementById("btnPauseInstructions").addEventListener("click", () => this.handlers.onOpenInstructions());
    document.getElementById("btnPauseMenu").addEventListener("click", () => this.handlers.onBackToMenu());
  }

  setMutedLabel(muted) {
    const label = muted ? "Sound: Off" : "Sound: On";
    this.btnMute.textContent = label;
    this.btnTitleMute.textContent = label;
  }

  updateHud({ levelIndex, totalLevels, levelName, buoysLit, totalBuoys, alignment, score, remainingTime }) {
    this.levelPill.textContent = `COVE ${levelIndex + 1} / ${totalLevels}`;
    this.levelName.textContent = levelName;
    this.buoyCount.textContent = `${buoysLit} / ${totalBuoys}`;
    this.alignCount.textContent = `${alignment}%`;
    this.scoreCount.textContent = String(score);
    this.timeCount.textContent = formatTime(remainingTime);
    this.timeCount.classList.toggle("time-urgent", remainingTime > 0 && remainingTime <= 15);
  }

  renderLevelGrid(levels, progress, onSelect) {
    this.levelGrid.innerHTML = "";
    levels.forEach((lvl, idx) => {
      const entry = progress[lvl.id];
      const stars = typeof entry === "number" ? entry : (entry?.stars || 0);
      const prevLvl = idx > 0 ? levels[idx - 1] : null;
      const prevEntry = prevLvl ? progress[prevLvl.id] : null;
      const prevStars = typeof prevEntry === "number" ? prevEntry : (prevEntry?.stars || 0);
      const unlocked = idx === 0 || prevStars > 0;

      const tile = document.createElement("button");
      tile.className = "level-tile" + (stars > 0 ? " completed" : "") + (!unlocked ? " locked" : "");
      tile.disabled = !unlocked;
      tile.innerHTML = `
        <span class="level-tile-num">${idx + 1}</span>
        <span class="level-tile-name">${lvl.name}</span>
        <span class="level-tile-stars">${unlocked ? ("★".repeat(stars) + "☆".repeat(Math.max(0, 3 - stars))) : "LOCKED"}</span>
      `;
      if (unlocked) {
        tile.addEventListener("click", () => onSelect(idx));
      }
      this.levelGrid.appendChild(tile);
    });
  }

  showState(gameState, details = {}) {
    this.titleOverlay.classList.add("hidden");
    this.instructionOverlay.classList.add("hidden");
    this.levelsOverlay.classList.add("hidden");
    this.pauseOverlay.classList.add("hidden");
    this.completeOverlay.classList.add("hidden");

    const inGame = gameState === GameState.PLAYING ||
      gameState === GameState.PAUSED ||
      gameState === GameState.PASSED ||
      gameState === GameState.VICTORY ||
      gameState === GameState.DEFEAT;

    this.hud.classList.toggle("hidden", !inGame);
    this.hintBar.classList.toggle("hidden", gameState !== GameState.PLAYING);

    if (gameState === GameState.MENU) {
      this.titleOverlay.classList.remove("hidden");
    } else if (gameState === GameState.INSTRUCTION) {
      this.instructionOverlay.classList.remove("hidden");
    } else if (gameState === GameState.LEVEL_SELECTION) {
      this.levelsOverlay.classList.remove("hidden");
    } else if (gameState === GameState.PAUSED) {
      this.pauseOverlay.classList.remove("hidden");
    } else if (gameState === GameState.PASSED || gameState === GameState.VICTORY || gameState === GameState.DEFEAT) {
      const { levelName = "", stars = 0, score = 0, moves = 0, elapsed = 0 } = details;
      this.completeTitle.textContent = levelName;
      this.completeScore.textContent = String(score);
      this.completeMoves.textContent = String(moves);
      this.completeTime.textContent = formatTime(elapsed);

      if (gameState === GameState.DEFEAT) {
        this.completeEyebrow.textContent = "STORM CLOSED IN";
        this.completeStars.classList.add("hidden");
        this.completeMessage.textContent = "The watch timer expired before the beacon ship could lock onto the beam.";
        this.completeMessage.classList.remove("hidden");
        this.btnNext.textContent = "Coves";
      } else if (gameState === GameState.VICTORY) {
        this.completeEyebrow.textContent = "ALL COVES ILLUMINATED";
        this.completeStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
        this.completeStars.classList.remove("hidden");
        this.completeMessage.textContent = "Every coastal beacon is aligned. The harbor watch is complete.";
        this.completeMessage.classList.remove("hidden");
        this.btnNext.textContent = "Play Again";
      } else {
        this.completeEyebrow.textContent = "BEACON LOCKED";
        this.completeStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
        this.completeStars.classList.remove("hidden");
        this.completeMessage.classList.add("hidden");
        this.btnNext.textContent = "Next Cove";
      }

      this.completeOverlay.classList.remove("hidden");
    }
  }
}
