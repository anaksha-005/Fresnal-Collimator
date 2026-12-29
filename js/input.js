// Dedicated Input Module for Fresnal Collimator
// Handles pointer dragging, click-to-rotate, wheel fine-tuning, and keyboard shortcuts.

export class InputController {
  constructor(canvas, renderer, callbacks) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.cb = callbacks;
    this._bindEvents();
  }

  _findNodeAt(sx, sy) {
    const nodes = this.cb.getNodes();
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const hitR = n.type === "mirror"
        ? Math.max(38, (n.length || 76) * 0.55)
        : (n.r || 28) + 16;
      if (Math.hypot(sx - n.x, sy - n.y) <= hitR) {
        return n;
      }
    }
    return null;
  }

  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (e) => {
      if (!this.cb.isPlaying()) return;
      if (document.activeElement && document.activeElement !== document.body) {
        document.activeElement.blur();
      }
      this.cb.onUnlockAudio();
      const pt = this.renderer.clientToStage(e.clientX, e.clientY);
      const node = this._findNodeAt(pt.x, pt.y);
      if (node) {
        this.cb.onSelectNode(node.id);
        this.cb.onStartDrag(node.id);
        this.canvas.setPointerCapture(e.pointerId);
        this.canvas.style.cursor = "grabbing";
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.cb.isPlaying()) return;
      const pt = this.renderer.clientToStage(e.clientX, e.clientY);
      const draggingId = this.cb.getDraggingId();

      if (draggingId) {
        const node = this.cb.getNodes().find((n) => n.id === draggingId);
        if (node) {
          node.angle = Math.atan2(pt.y - node.y, pt.x - node.x);
          this.cb.onDragMove();
        }
        return;
      }

      const hit = this._findNodeAt(pt.x, pt.y);
      this.cb.onHoverNode(hit ? hit.id : null);
      this.canvas.style.cursor = hit ? "grab" : "default";
    });

    this.canvas.addEventListener("pointerup", (e) => {
      const draggingId = this.cb.getDraggingId();
      if (!draggingId) return;

      const node = this.cb.getNodes().find((n) => n.id === draggingId);
      if (node && !this.cb.wasDragMoved()) {
        // Quick click rotates by +15 degrees
        node.angle += Math.PI / 12;
      }
      this.cb.onEndDrag();
      this.canvas.style.cursor = this.cb.getHoveredId() ? "grab" : "default";
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    });

    this.canvas.addEventListener("wheel", (e) => {
      if (!this.cb.isPlaying()) return;
      const targetId = this.cb.getHoveredId() || this.cb.getSelectedId();
      const node = this.cb.getNodes().find((n) => n.id === targetId);
      if (!node) return;
      e.preventDefault();
      this.cb.onUnlockAudio();
      const delta = e.deltaY > 0 ? 1 : -1;
      node.angle += delta * (Math.PI / 60); // 3 degrees
      this.cb.onAngleFineTune();
    }, { passive: false });

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (key === "m") {
        e.preventDefault();
        this.cb.onToggleMute();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        this.cb.onEscape();
        return;
      }
      if (!this.cb.isPlaying()) return;
      if (key === "r") {
        e.preventDefault();
        this.cb.onResetLevel();
        return;
      }
      const selectedId = this.cb.getSelectedId();
      const node = this.cb.getNodes().find((n) => n.id === selectedId);
      if (!node) return;

      if (key === "q") {
        e.preventDefault();
        node.angle -= Math.PI / 12; // -15 deg
        this.cb.onAngleStep();
      } else if (key === "e") {
        e.preventDefault();
        node.angle += Math.PI / 12; // +15 deg
        this.cb.onAngleStep();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowDown" || key === "a") {
        e.preventDefault();
        node.angle -= Math.PI / 90; // -2 deg fine-tune
        this.cb.onAngleFineTune();
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp" || key === "d") {
        e.preventDefault();
        node.angle += Math.PI / 90; // +2 deg fine-tune
        this.cb.onAngleFineTune();
      }
    });
  }
}
