import { sound } from '../audio.js';

const LEVELS = [
  {
    letters: ['C', 'A', 'T', 'S'],
    bonus: ['CAST', 'SCAT', 'SAC', 'AS', 'AT'],
    words: [
      { word: 'ACT', r: 0, c: 2, dir: 'V' },
      { word: 'CATS', r: 2, c: 0, dir: 'H' },
      { word: 'CAT', r: 2, c: 0, dir: 'V' },
      { word: 'SAT', r: 2, c: 3, dir: 'V' },
    ],
  },
  {
    letters: ['S', 'T', 'A', 'R'],
    bonus: ['ARTS', 'RATS', 'TARS', 'TAR', 'AS', 'AT'],
    words: [
      { word: 'ART', r: 0, c: 1, dir: 'V' },
      { word: 'STAR', r: 2, c: 0, dir: 'H' },
      { word: 'SAT', r: 2, c: 0, dir: 'V' },
      { word: 'RAT', r: 2, c: 3, dir: 'V' },
    ],
  },
  {
    letters: ['P', 'L', 'A', 'Y'],
    bonus: ['PAL', 'ALP', 'PLY'],
    words: [
      { word: 'YAP', r: 0, c: 0, dir: 'V' },
      { word: 'LAY', r: 0, c: 3, dir: 'V' },
      { word: 'PLAY', r: 2, c: 0, dir: 'H' },
      { word: 'LAP', r: 2, c: 1, dir: 'V' },
    ],
  },
  {
    letters: ['W', 'O', 'R', 'D', 'S'],
    bonus: ['SWORD', 'RODS', 'ROD', 'SOD', 'DO', 'OR', 'SO'],
    words: [
      { word: 'WORDS', r: 0, c: 0, dir: 'H' },
      { word: 'WORD', r: 0, c: 0, dir: 'V' },
      { word: 'ROW', r: 0, c: 2, dir: 'V' },
      { word: 'SOW', r: 0, c: 4, dir: 'V' },
    ],
  },
  {
    letters: ['S', 'M', 'I', 'L', 'E'],
    bonus: ['MILES', 'LIMES', 'SLIME', 'LIME', 'LIE', 'LIES'],
    words: [
      { word: 'MILE', r: 0, c: 4, dir: 'V' },
      { word: 'SMILE', r: 3, c: 0, dir: 'H' },
      { word: 'SLIM', r: 3, c: 0, dir: 'V' },
      { word: 'ISLE', r: 3, c: 2, dir: 'V' },
    ],
  },
  {
    letters: ['E', 'A', 'R', 'T', 'H'],
    bonus: ['HEART', 'HATE', 'TEAR', 'RATE', 'RAT', 'ART', 'TAR', 'ATE', 'TEA', 'HER', 'HAT'],
    words: [
      { word: 'EAR', r: 0, c: 2, dir: 'V' },
      { word: 'EARTH', r: 2, c: 0, dir: 'H' },
      { word: 'EAT', r: 2, c: 0, dir: 'V' },
      { word: 'HEAT', r: 2, c: 4, dir: 'V' },
    ],
  },
  {
    letters: ['S', 'T', 'O', 'N', 'E'],
    bonus: ['NOTES', 'TONES', 'NEST', 'SENT', 'TENS', 'NET', 'TEN', 'SON', 'NOT', 'ONE'],
    words: [
      { word: 'STONE', r: 0, c: 0, dir: 'H' },
      { word: 'TONE', r: 0, c: 1, dir: 'V' },
      { word: 'NOTE', r: 0, c: 3, dir: 'V' },
      { word: 'TOE', r: 2, c: 3, dir: 'H' },
    ],
  },
  {
    letters: ['P', 'L', 'A', 'N', 'E', 'T'],
    bonus: ['PLANE', 'PLATE', 'PANT', 'LEANT', 'LATE', 'TALE', 'PALE', 'LEAN', 'ANT', 'APE', 'PAN', 'PEN', 'TEN', 'TAP'],
    words: [
      { word: 'PLANET', r: 0, c: 0, dir: 'H' },
      { word: 'PLANT', r: 0, c: 0, dir: 'V' },
      { word: 'NET', r: 0, c: 3, dir: 'V' },
      { word: 'TAPE', r: 0, c: 5, dir: 'V' },
    ],
  },
];

export class WordsWondersGame {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.levelIdx = 0;
    this.coins = 60;
    this.foundWords = new Set();
    this.bonusFound = new Set();
    this.revealedCells = new Set();
    this.wheelLetters = [];
    this.selectedIndices = [];
    this.grid = [];
    this.rows = 0;
    this.cols = 0;
  }

  startMatch(levelIdx = 0) {
    this.levelIdx = levelIdx % LEVELS.length;
    const lvl = LEVELS[this.levelIdx];
    this.foundWords = new Set();
    this.bonusFound = new Set();
    this.revealedCells = new Set();
    this.wheelLetters = [...lvl.letters].sort(() => Math.random() - 0.5);
    this.selectedIndices = [];

    // Build grid bounds
    let maxR = 0, maxC = 0;
    for (const w of lvl.words) {
      for (let i = 0; i < w.word.length; i++) {
        const r = w.dir === 'H' ? w.r : w.r + i;
        const c = w.dir === 'H' ? w.c + i : w.c;
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;
      }
    }
    this.rows = maxR + 1;
    this.cols = maxC + 1;
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));

    for (const w of lvl.words) {
      for (let i = 0; i < w.word.length; i++) {
        const r = w.dir === 'H' ? w.r : w.r + i;
        const c = w.dir === 'H' ? w.c + i : w.c;
        this.grid[r][c] = w.word[i];
      }
    }

    this.emitState();
  }

  shuffleWheel() {
    this.wheelLetters.sort(() => Math.random() - 0.5);
    this.selectedIndices = [];
    sound.uiClick();
    this.emitState();
  }

  selectWheelIndex(idx) {
    if (this.selectedIndices.includes(idx)) return;
    this.selectedIndices.push(idx);
    sound.uiClick();
    this.emitState();
  }

  popLastLetter() {
    if (this.selectedIndices.length > 0) {
      this.selectedIndices.pop();
      this.emitState();
    }
  }

  selectLetterChar(ch) {
    const upper = ch.toUpperCase();
    const idx = this.wheelLetters.findIndex((l, i) => l === upper && !this.selectedIndices.includes(i));
    if (idx !== -1) this.selectWheelIndex(idx);
  }

  clearSelection() {
    this.selectedIndices = [];
    this.emitState();
  }

  getCurrentWord() {
    return this.selectedIndices.map((i) => this.wheelLetters[i]).join('');
  }

  submitWord() {
    const word = this.getCurrentWord();
    this.selectedIndices = [];
    if (word.length < 2) {
      this.emitState();
      return;
    }

    const lvl = LEVELS[this.levelIdx];
    const match = lvl.words.find((w) => w.word === word);

    if (match && !this.foundWords.has(word)) {
      this.foundWords.add(word);
      this.coins += 10;
      for (let i = 0; i < match.word.length; i++) {
        const r = match.dir === 'H' ? match.r : match.r + i;
        const c = match.dir === 'H' ? match.c + i : match.c;
        this.revealedCells.add(`${r},${c}`);
      }
      sound.merge?.(32);
      this.callbacks.onNotice?.(`✨ Found "${word}"! +10 🪙`);
      this.checkLevelComplete();
    } else if (match && this.foundWords.has(word)) {
      this.callbacks.onNotice?.(`Already found "${word}"!`);
    } else if (lvl.bonus?.includes(word) && !this.bonusFound.has(word)) {
      this.bonusFound.add(word);
      this.coins += 5;
      sound.merge?.(16);
      this.callbacks.onNotice?.(`🌟 Bonus Word "${word}"! +5 🪙`);
    } else {
      sound.hit?.();
      this.callbacks.onNotice?.(`Not in puzzle: "${word}"`);
    }

    this.emitState();
  }

  checkLevelComplete() {
    const lvl = LEVELS[this.levelIdx];
    for (const w of lvl.words) {
      let allShown = true;
      for (let i = 0; i < w.word.length; i++) {
        const r = w.dir === 'H' ? w.r : w.r + i;
        const c = w.dir === 'H' ? w.c + i : w.c;
        if (!this.revealedCells.has(`${r},${c}`)) { allShown = false; break; }
      }
      if (allShown) this.foundWords.add(w.word);
    }
    if (this.foundWords.size === lvl.words.length) {
      sound.merge?.(2048);
      setTimeout(() => {
        this.callbacks.onLevelClear?.({ level: this.levelIdx + 1, coins: this.coins });
      }, 550);
    }
  }

  useHint() {
    if (this.coins < 20) {
      this.callbacks.onNotice?.('Need 20 🪙 for a Hint!');
      return;
    }
    const hidden = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] && !this.revealedCells.has(`${r},${c}`)) {
          hidden.push(`${r},${c}`);
        }
      }
    }
    if (hidden.length === 0) return;
    this.coins -= 20;
    const pick = hidden[Math.floor(Math.random() * hidden.length)];
    this.revealedCells.add(pick);
    sound.merge?.(16);
    this.checkLevelComplete();
    this.emitState();
  }

  emitState() {
    const lvl = LEVELS[this.levelIdx];
    this.callbacks.onUpdate?.({
      level: this.levelIdx + 1,
      coins: this.coins,
      rows: this.rows,
      cols: this.cols,
      grid: this.grid,
      revealedCells: this.revealedCells,
      wheelLetters: this.wheelLetters,
      selectedIndices: this.selectedIndices,
      previewWord: this.getCurrentWord(),
      wordsTotal: lvl.words.length,
      wordsFoundCount: this.foundWords.size,
      wordBadges: lvl.words.map((w) => ({
        len: w.word.length,
        found: this.foundWords.has(w.word),
        word: w.word,
      })),
    });
  }
}
