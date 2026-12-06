// ============================================================
// Build — undo.js
// Command-pattern undo/redo. The game pushes {undo, redo} pairs
// for meaningful user actions only (never per physics frame).
// ============================================================

export class UndoStack {
  constructor(limit = 60) {
    this.limit = limit;
    this.items = [];
    this.index = -1; // points at current state
  }

  // Record a new command. Truncates any "redo" branch.
  push(cmd) {
    // drop everything after current index
    if (this.index < this.items.length - 1) {
      this.items.splice(this.index + 1);
    }
    this.items.push(cmd);
    if (this.items.length > this.limit) this.items.shift();
    this.index = this.items.length - 1;
    this._emit();
  }

  canUndo() { return this.index >= 0; }
  canRedo() { return this.index < this.items.length - 1; }

  undo() {
    if (!this.canUndo()) return false;
    this.items[this.index].undo();
    this.index--;
    this._emit();
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;
    this.index++;
    this.items[this.index].redo();
    this._emit();
    return true;
  }

  clear() {
    this.items = [];
    this.index = -1;
    this._emit();
  }

  onChange = null;
  _emit() { if (this.onChange) this.onChange(this.canUndo(), this.canRedo()); }
}