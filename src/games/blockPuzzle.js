import { sound } from '../audio.js';

const SHAPES = [
  { cells: [[0, 0]], color: '#38bdf8' },
  { cells: [[0, 0], [0, 1]], color: '#a855f7' },
  { cells: [[0, 0], [1, 0]], color: '#10b981' },
  { cells: [[0, 0], [0, 1], [0, 2]], color: '#f59e0b' },
  { cells: [[0, 0], [1, 0], [2, 0]], color: '#ec4899' },
  { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: '#00f5d4' },
  { cells: [[0, 0], [1, 0], [1, 1]], color: '#ff5a36' },
  { cells: [[0, 0], [0, 1], [1, 1]], color: '#818cf8' },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 1]], color: '#fbbf24' },
];

const HARD_SHAPES = [
  { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: '#ef4444' },
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: '#3b82f6' },
  { cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], color: '#f97316' },
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], color: '#14b8a6' },
  { cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]], color: '#e879f9' },
];

export class BlockPuzzleGame {
  constructor(boardEl, trayEl, callbacks) {
    this.boardEl = boardEl;
    this.trayEl = trayEl;
    this.callbacks = callbacks;
    this.grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    this.tray = [];
    this.selectedIdx = 0;
    this.score = 0;
    this.combo = 0;
    this.cellEls = [];
    this.dragging = false;
    this.dragGhost = null;

    this._bindGlobalDrag();
  }

  _bindGlobalDrag() {
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || !this.dragGhost) return;
      this.dragGhost.style.left = `${e.clientX}px`;
      this.dragGhost.style.top = `${e.clientY - 36}px`;
      const hit = this._cellFromPoint(e.clientX, e.clientY - 36);
      if (hit) this._showPreview(hit.r, hit.c);
      else this._clearPreview();
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.dragGhost) {
        this.dragGhost.remove();
        this.dragGhost = null;
      }
      const hit = this._cellFromPoint(e.clientX, e.clientY - 36);
      this._clearPreview();
      if (hit) this._placeAt(hit.r, hit.c);
    });
  }

  _cellFromPoint(x, y) {
    const rect = this.boardEl.getBoundingClientRect();
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null;
    const pad = 12;
    const innerW = rect.width - pad * 2;
    const innerH = rect.height - pad * 2;
    const c = Math.floor(((x - rect.left - pad) / innerW) * 8);
    const r = Math.floor(((y - rect.top - pad) / innerH) * 8);
    if (r < 0 || r >= 8 || c < 0 || c >= 8) return null;
    return { r, c };
  }

  startMatch() {
    this.grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    this.score = 0;
    this.combo = 0;
    this._refillTray();
    this.render();
    this.callbacks.onHudUpdate({ score: 0 });
  }

  _refillTray() {
    this.tray = [];
    const hardChance = Math.min(0.65, this.score / 900);
    for (let i = 0; i < 3; i++) {
      const pool = Math.random() < hardChance ? HARD_SHAPES : SHAPES;
      const s = pool[Math.floor(Math.random() * pool.length)];
      this.tray.push({ cells: s.cells, color: s.color, used: false });
    }
    this.selectedIdx = 0;
  }

  _canPlace(shape, r0, c0) {
    for (const [dr, dc] of shape.cells) {
      const r = r0 + dr;
      const c = c0 + dc;
      if (r < 0 || r >= 8 || c < 0 || c >= 8 || this.grid[r][c] !== null) return false;
    }
    return true;
  }

  _hasAnyMove() {
    for (const piece of this.tray) {
      if (piece.used) continue;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (this._canPlace(piece, r, c)) return true;
        }
      }
    }
    return false;
  }

  _clearPreview() {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const el = this.cellEls[r]?.[c];
        if (!el) continue;
        el.classList.remove('bp-preview-ok', 'bp-preview-bad', 'bp-preview-clear');
        el.style.removeProperty('--preview-col');
      }
    }
  }

  _showPreview(r0, c0) {
    this._clearPreview();
    const piece = this.tray[this.selectedIdx];
    if (!piece || piece.used) return;
    const valid = this._canPlace(piece, r0, c0);

    for (const [dr, dc] of piece.cells) {
      const r = r0 + dr;
      const c = c0 + dc;
      const el = this.cellEls[r]?.[c];
      if (!el) continue;
      el.style.setProperty('--preview-col', piece.color);
      el.classList.add(valid ? 'bp-preview-ok' : 'bp-preview-bad');
    }

    if (valid) {
      // Highlight rows/cols that would clear!
      const tempSet = new Set(piece.cells.map(([dr, dc]) => `${r0 + dr},${c0 + dc}`));
      for (let r = 0; r < 8; r++) {
        let full = true;
        for (let c = 0; c < 8; c++) {
          if (!this.grid[r][c] && !tempSet.has(`${r},${c}`)) { full = false; break; }
        }
        if (full) {
          for (let c = 0; c < 8; c++) this.cellEls[r][c]?.classList.add('bp-preview-clear');
        }
      }
      for (let c = 0; c < 8; c++) {
        let full = true;
        for (let r = 0; r < 8; r++) {
          if (!this.grid[r][c] && !tempSet.has(`${r},${c}`)) { full = false; break; }
        }
        if (full) {
          for (let r = 0; r < 8; r++) this.cellEls[r][c]?.classList.add('bp-preview-clear');
        }
      }
    }
  }

  _placeAt(r0, c0) {
    const piece = this.tray[this.selectedIdx];
    if (!piece || piece.used || !this._canPlace(piece, r0, c0)) return;

    for (const [dr, dc] of piece.cells) {
      this.grid[r0 + dr][c0 + dc] = piece.color;
    }
    piece.used = true;
    this.score += piece.cells.length * 10;
    sound.pickup();

    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < 8; r++) {
      if (this.grid[r].every((v) => v !== null)) fullRows.push(r);
    }
    for (let c = 0; c < 8; c++) {
      let ok = true;
      for (let r = 0; r < 8; r++) if (this.grid[r][c] === null) ok = false;
      if (ok) fullCols.push(c);
    }

    for (const r of fullRows) for (let c = 0; c < 8; c++) this.grid[r][c] = null;
    for (const c of fullCols) for (let r = 0; r < 8; r++) this.grid[r][c] = null;

    const cleared = fullRows.length + fullCols.length;
    if (cleared > 0) {
      this.combo += 1;
      this.score += cleared * 100 * this.combo;
      sound.merge(Math.pow(2, cleared + this.combo + 1));
    } else {
      this.combo = 0;
    }

    const nextIdx = this.tray.findIndex((p) => !p.used);
    if (nextIdx === -1) this._refillTray();
    else this.selectedIdx = nextIdx;

    this.callbacks.onHudUpdate({ score: this.score });
    this.render();

    if (!this._hasAnyMove()) {
      sound.gameOver();
      this.callbacks.onGameOver({ score: this.score });
    }
  }

  _startDrag(piece, idx, e) {
    this.selectedIdx = idx;
    this.dragging = true;
    sound.uiClick();

    // Create floating ghost piece
    const ghost = document.createElement('div');
    ghost.className = 'bp-drag-ghost';
    const mini = document.createElement('div');
    mini.className = 'bp-ghost-grid';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const d = document.createElement('div');
        d.className = 'bp-ghost-cell';
        if (piece.cells.some(([pr, pc]) => pr === r && pc === c)) {
          d.style.background = piece.color;
          d.classList.add('filled');
        }
        mini.appendChild(d);
      }
    }
    ghost.appendChild(mini);
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY - 36}px`;
    document.body.appendChild(ghost);
    this.dragGhost = ghost;
    this.render();
  }

  render() {
    this.boardEl.innerHTML = '';
    this.cellEls = Array.from({ length: 8 }, () => Array(8).fill(null));

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = document.createElement('div');
        cell.className = 'bp-cell';
        if (this.grid[r][c]) {
          cell.classList.add('bp-filled');
          cell.style.background = this.grid[r][c];
          cell.style.boxShadow = `0 0 14px ${this.grid[r][c]}77, inset 0 3px 4px rgba(255,255,255,0.48), inset 0 -3px 5px rgba(0,0,0,0.35)`;
        }
        cell.addEventListener('mouseenter', () => this._showPreview(r, c));
        cell.addEventListener('mouseleave', () => this._clearPreview());
        cell.addEventListener('click', () => this._placeAt(r, c));
        this.cellEls[r][c] = cell;
        this.boardEl.appendChild(cell);
      }
    }

    this.trayEl.innerHTML = '';
    this.tray.forEach((piece, idx) => {
      const wrap = document.createElement('div');
      wrap.className = `bp-piece ${idx === this.selectedIdx && !piece.used ? 'selected' : ''} ${piece.used ? 'used' : ''}`;
      const mini = document.createElement('div');
      mini.className = 'bp-mini-grid';
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const d = document.createElement('div');
          d.className = 'bp-mini-cell';
          const has = piece.cells.some(([pr, pc]) => pr === r && pc === c);
          if (has) {
            d.style.background = piece.color;
            d.style.boxShadow = 'inset 0 2px 3px rgba(255,255,255,0.45), inset 0 -2px 3px rgba(0,0,0,0.3)';
          }
          mini.appendChild(d);
        }
      }
      wrap.appendChild(mini);
      wrap.addEventListener('pointerdown', (e) => {
        if (piece.used) return;
        e.preventDefault();
        this._startDrag(piece, idx, e);
      });
      this.trayEl.appendChild(wrap);
    });
  }
}
