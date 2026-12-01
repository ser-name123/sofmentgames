import { sound } from '../audio.js';

const THEMES = [
  ['🦋', '🍓', '🚀', '👑', '💎', '🌈', '🦁', '🎸', '⚽', '🍕', '🦄', '🌻'],
  ['🐶', '🐱', '🐼', '🦊', '🐸', '🐵', '🐯', '🐰', '🐨', '🐮', '🐷', '🐙'],
  ['🍎', '🍌', '🍉', '🍇', '🍒', '🍍', '🥑', '🍩', '🍔', '🍟', '🍦', '🧁'],
  ['🌍', '🌙', '⭐', '☄️', '🛸', '🪐', '☀️', '⚡', '🔥', '❄️', '🌊', '🌋'],
];

export class MatchingMomentsGame {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.stage = 1;
    this.pairs = 6;
    this.cols = 4;
    this.cards = [];
    this.flipped = [];
    this.matched = new Set();
    this.moves = 0;
    this.streak = 0;
    this.score = 0;
    this.peeksLeft = 1;
    this.peeking = false;
    this.locked = false;
    this.peekTimeout = null;
  }

  startMatch(stage = 1, keepScore = false) {
    if (this.peekTimeout) clearTimeout(this.peekTimeout);
    this.stage = stage;
    const stagePairs = [3, 6, 8, 10, 12];
    this.pairs = stagePairs[Math.min(stagePairs.length - 1, stage - 1)];
    this.cols = this.pairs === 3 ? 3 : (this.pairs <= 8 ? 4 : (this.pairs === 10 ? 5 : 6));

    this.flipped = [];
    this.matched = new Set();
    this.moves = 0;
    this.streak = 0;
    if (!keepScore) this.score = 0;
    this.peeksLeft = 1;
    this.locked = true;
    this.peeking = true;

    const theme = THEMES[(stage - 1) % THEMES.length];
    const chosen = theme.slice(0, this.pairs);
    const deck = [...chosen, ...chosen].sort(() => Math.random() - 0.5);
    this.cards = deck.map((icon, idx) => ({ idx, icon }));
    this.emitState();
    this.callbacks.onNotice?.(`👁️ Stage ${stage} — Memorize the cards!`);

    this.peekTimeout = setTimeout(() => {
      this.peeking = false;
      this.locked = false;
      this.emitState();
    }, 1600);
  }

  usePeek() {
    if (this.peeking || this.locked || this.peeksLeft <= 0) return;
    this.peeksLeft--;
    this.peeking = true;
    this.locked = true;
    sound.uiClick();
    this.emitState();
    this.peekTimeout = setTimeout(() => {
      this.peeking = false;
      this.locked = false;
      this.emitState();
    }, 1200);
  }

  flipCard(idx) {
    if (this.locked || this.peeking || this.matched.has(idx) || this.flipped.includes(idx)) return;
    this.flipped.push(idx);
    sound.uiClick();
    this.emitState();

    if (this.flipped.length === 2) {
      this.moves++;
      this.locked = true;
      const [a, b] = this.flipped;
      const match = this.cards[a].icon === this.cards[b].icon;

      if (match) {
        this.matched.add(a);
        this.matched.add(b);
        this.streak++;
        const pts = 20 + (this.streak - 1) * 10;
        this.score += pts;
        this.flipped = [];
        this.locked = false;
        sound.merge?.(32);
        this.emitState();

        if (this.matched.size === this.cards.length) {
          sound.merge?.(2048);
          setTimeout(() => {
            this.callbacks.onStageClear?.({ stage: this.stage, score: this.score, moves: this.moves });
          }, 450);
        }
      } else {
        this.streak = 0;
        setTimeout(() => {
          this.flipped = [];
          this.locked = false;
          this.emitState();
        }, 720);
      }
    }
  }

  emitState() {
    this.callbacks.onUpdate?.({
      stage: this.stage,
      cols: this.cols,
      cards: this.cards,
      flipped: this.flipped,
      matched: this.matched,
      peeking: this.peeking,
      peeksLeft: this.peeksLeft,
      moves: this.moves,
      streak: this.streak,
      score: this.score,
      matchedPairs: this.matched.size / 2,
      totalPairs: this.pairs,
    });
  }
}
