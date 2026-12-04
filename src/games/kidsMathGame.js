import { sound } from '../audio.js';

const EMOJI_NAMES = {
  '🍎': 'apples',
  '⭐': 'stars',
  '🎈': 'balloons',
  '🍓': 'strawberries',
  '🐥': 'chicks',
  '🦋': 'butterflies',
};
const EMOJIS = Object.keys(EMOJI_NAMES);

const CLASS_LABELS = {
  nursery: 'Nursery',
  1: 'Class 1',
  2: 'Class 2',
  3: 'Class 3',
  4: 'Class 4',
  5: 'Class 5',
};

export class KidsMathGame {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.grade = 'nursery'; // 'nursery' | '1' | '2' | '3' | '4' | '5'
    this.score = 0;
    this.streak = 0;
    this.lives = 3;
    this.answered = 0;
    this.qCounter = 0;
    this.running = false;
    this.locked = false;
    this.learnMode = null; // null | 'count100' | 'tables'
    this.countNum = 1;
    this.tableNum = 2;
    this.tableRow = 1;
    this.autoPlaying = false;
    this.autoTimer = null;
    this.currentQ = null;
    this.femaleVoice = null;
    if ('speechSynthesis' in window) {
      this.pickFemaleEnglishVoice();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => this.pickFemaleEnglishVoice());
    }
  }

  pickFemaleEnglishVoice() {
    if (this.femaleVoice) return this.femaleVoice;
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return null;
    const preferredFemale = [
      'Google US English',
      'Google UK English Female',
      'Microsoft Aria',
      'Microsoft Jenny',
      'Microsoft Zira',
      'Microsoft Hazel',
      'Microsoft Susan',
      'Samantha',
      'Victoria',
      'Karen',
      'Female',
    ];
    for (const name of preferredFemale) {
      const v = voices.find((vo) => vo.name.includes(name) && vo.lang?.toLowerCase().startsWith('en'));
      if (v) { this.femaleVoice = v; return v; }
    }
    const nonMaleEn = voices.find((vo) =>
      vo.lang && vo.lang.toLowerCase().startsWith('en') &&
      !/david|mark|george|daniel|ryan|guy|male/i.test(vo.name)
    );
    this.femaleVoice = nonMaleEn || voices.find((vo) => vo.lang?.toLowerCase().startsWith('en')) || null;
    return this.femaleVoice;
  }

  speak(text, delayMs = 0, onEnd = null) {
    if (!('speechSynthesis' in window) || !text) {
      if (onEnd) setTimeout(onEnd, 1200);
      return;
    }
    const run = (retries = 0) => {
      try {
        const voice = this.pickFemaleEnglishVoice();
        if (!voice && retries < 5) {
          setTimeout(() => run(retries + 1), 80);
          return;
        }
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        if (voice) u.voice = voice;
        u.lang = voice?.lang || 'en-US';
        u.rate = 0.86;
        u.pitch = 1.05;
        u.volume = 1.0;
        if (onEnd) {
          let done = false;
          const finish = () => { if (!done) { done = true; onEnd(); } };
          u.onend = finish;
          u.onerror = finish;
          setTimeout(finish, 3000);
        }
        window.speechSynthesis.speak(u);
      } catch {
        if (onEnd) setTimeout(onEnd, 1200);
      }
    };
    if (delayMs > 0) setTimeout(() => run(0), delayMs);
    else run(0);
  }

  getTableSpeech(t, r) {
    const mult = ['', 'ones are', 'twos are', 'threes are', 'fours are', 'fives are', 'sixes are', 'sevens are', 'eights are', 'nines are', 'tens are'];
    return `${t} ${mult[r] || `times ${r} equals`} ${t * r}`;
  }

  repeatQuestion() {
    if (this.learnMode === 'count100') {
      this.speak(String(this.countNum));
    } else if (this.learnMode === 'tables') {
      this.speak(this.getTableSpeech(this.tableNum, this.tableRow));
    } else if (this.currentQ?.spoken) {
      this.speak(this.currentQ.spoken);
    }
  }

  stopAutoPlay() {
    this.autoPlaying = false;
    if (this.autoTimer) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
    }
  }

  destroy() {
    this.running = false;
    this.stopAutoPlay();
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch { }
    }
  }

  startCount100() {
    this.stopAutoPlay();
    this.learnMode = 'count100';
    this.running = true;
    this.selectCountNum(1);
  }

  selectCountNum(n) {
    this.stopAutoPlay();
    this.countNum = Math.max(1, Math.min(100, n));
    sound.uiClick();
    this.speak(String(this.countNum));
    this.emitLearnState();
  }

  startTables() {
    this.stopAutoPlay();
    this.learnMode = 'tables';
    this.running = true;
    this.selectTable(2);
  }

  selectTable(t) {
    this.stopAutoPlay();
    this.tableNum = Math.max(2, Math.min(10, t));
    this.tableRow = 1;
    sound.uiClick();
    this.speak(`Table of ${this.tableNum}`);
    this.emitLearnState();
  }

  selectTableRow(r) {
    this.stopAutoPlay();
    this.tableRow = Math.max(1, Math.min(10, r));
    sound.uiClick();
    this.speak(this.getTableSpeech(this.tableNum, this.tableRow));
    this.emitLearnState();
  }

  toggleAutoPlay() {
    if (this.autoPlaying) {
      this.stopAutoPlay();
      this.emitLearnState();
      return;
    }
    this.autoPlaying = true;
    if (this.learnMode === 'count100') {
      this.runAutoCount(1);
    } else if (this.learnMode === 'tables') {
      this.runAutoTable(1);
    }
  }

  runAutoCount(n) {
    if (!this.running || !this.autoPlaying || this.learnMode !== 'count100') return;
    if (n > 100) {
      this.stopAutoPlay();
      this.speak('One to one hundred complete!');
      this.emitLearnState();
      return;
    }
    this.countNum = n;
    this.emitLearnState();
    this.speak(String(n), 0, () => {
      if (!this.running || !this.autoPlaying) return;
      this.autoTimer = setTimeout(() => this.runAutoCount(n + 1), 220);
    });
  }

  runAutoTable(r) {
    if (!this.running || !this.autoPlaying || this.learnMode !== 'tables') return;
    if (r > 10) {
      this.stopAutoPlay();
      this.speak(`Table of ${this.tableNum} complete!`);
      this.emitLearnState();
      return;
    }
    this.tableRow = r;
    this.emitLearnState();
    this.speak(this.getTableSpeech(this.tableNum, r), 0, () => {
      if (!this.running || !this.autoPlaying) return;
      this.autoTimer = setTimeout(() => this.runAutoTable(r + 1), 350);
    });
  }

  emitLearnState() {
    this.callbacks.onUpdate?.({
      learnMode: this.learnMode,
      countNum: this.countNum,
      tableNum: this.tableNum,
      tableRow: this.tableRow,
      autoPlaying: this.autoPlaying,
    });
  }

  startMatch(grade = 'nursery') {
    this.stopAutoPlay();
    this.learnMode = null;
    this.grade = String(grade);
    this.score = 0;
    this.streak = 0;
    this.lives = 3;
    this.answered = 0;
    this.running = true;
    this.locked = false;
    this.nextQuestion();
  }

  rand(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  nextQuestion() {
    this.locked = false;
    const g = this.grade;
    let text = '';
    let visual = '';
    let spoken = '';
    let ans = 0;

    if (g === 'nursery') {
      const roll = Math.random();
      if (roll < 0.45) {
        ans = this.rand(1, 10);
        const ico = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
        visual = Array.from({ length: ans }, () => ico).join(' ');
        text = `How many ${ico} ?`;
        spoken = `How many ${EMOJI_NAMES[ico]} are there?`;
      } else if (roll < 0.72) {
        const start = this.rand(1, 7);
        ans = start + 1;
        text = `${start},  ? ,  ${start + 2}`;
        spoken = `What number comes between ${start} and ${start + 2}?`;
      } else {
        const a = this.rand(1, 5);
        const b = this.rand(1, 5);
        ans = a + b;
        const ico = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
        visual = `${ico.repeat(a)}  +  ${ico.repeat(b)}`;
        text = `${a} + ${b} = ?`;
        spoken = `What is ${a} plus ${b}?`;
      }
    } else if (g === '1') {
      const roll = Math.random();
      if (roll < 0.22) {
        const a = this.rand(1, 9);
        ans = this.rand(1, 9);
        text = `${a} + ? = ${a + ans}`;
        spoken = `${a} plus what number equals ${a + ans}?`;
      } else {
        const op = roll < 0.62 ? '+' : '-';
        let a, b;
        if (op === '+') { a = this.rand(1, 15); b = this.rand(1, 15); ans = a + b; }
        else { a = this.rand(3, 20); b = this.rand(1, a); ans = a - b; }
        if (a <= 6 && b <= 6) {
          const ico = EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
          visual = `${ico.repeat(a)}  ${op}  ${ico.repeat(b)}`;
        }
        text = `${a} ${op} ${b} = ?`;
        spoken = op === '+' ? `What is ${a} plus ${b}?` : `What is ${a} minus ${b}?`;
      }
    } else if (g === '2') {
      const ops = ['+', '-', '×'];
      const op = ops[Math.floor(Math.random() * ops.length)];
      let a, b;
      if (op === '+') { a = this.rand(5, 40); b = this.rand(5, 40); ans = a + b; spoken = `What is ${a} plus ${b}?`; }
      else if (op === '-') { a = this.rand(10, 50); b = this.rand(1, a); ans = a - b; spoken = `What is ${a} minus ${b}?`; }
      else { a = this.rand(2, 5); b = this.rand(1, 10); ans = a * b; spoken = `What is ${a} times ${b}?`; }
      text = `${a} ${op} ${b} = ?`;
    } else if (g === '3') {
      const ops = ['+', '-', '×', '÷'];
      const op = ops[Math.floor(Math.random() * ops.length)];
      let a, b;
      if (op === '+') { a = this.rand(12, 80); b = this.rand(10, 80); ans = a + b; spoken = `What is ${a} plus ${b}?`; }
      else if (op === '-') { a = this.rand(25, 100); b = this.rand(5, a); ans = a - b; spoken = `What is ${a} minus ${b}?`; }
      else if (op === '×') { a = this.rand(2, 10); b = this.rand(2, 10); ans = a * b; spoken = `What is ${a} times ${b}?`; }
      else { b = this.rand(2, 8); ans = this.rand(2, 10); a = b * ans; spoken = `What is ${a} divided by ${b}?`; }
      text = `${a} ${op} ${b} = ?`;
    } else if (g === '4') {
      const ops = ['+', '-', '×', '÷'];
      const op = ops[Math.floor(Math.random() * ops.length)];
      let a, b;
      if (op === '+') { a = this.rand(25, 220); b = this.rand(25, 220); ans = a + b; spoken = `What is ${a} plus ${b}?`; }
      else if (op === '-') { a = this.rand(50, 250); b = this.rand(15, a); ans = a - b; spoken = `What is ${a} minus ${b}?`; }
      else if (op === '×') { a = this.rand(3, 15); b = this.rand(2, 12); ans = a * b; spoken = `What is ${a} times ${b}?`; }
      else { b = this.rand(2, 12); ans = this.rand(3, 15); a = b * ans; spoken = `What is ${a} divided by ${b}?`; }
      text = `${a} ${op} ${b} = ?`;
    } else {
      const roll = Math.random();
      if (roll < 0.25) {
        const a = this.rand(50, 450), b = this.rand(50, 450);
        ans = a + b; text = `${a} + ${b} = ?`; spoken = `What is ${a} plus ${b}?`;
      } else if (roll < 0.5) {
        const a = this.rand(120, 500), b = this.rand(30, a);
        ans = a - b; text = `${a} - ${b} = ?`; spoken = `What is ${a} minus ${b}?`;
      } else if (roll < 0.72) {
        const a = this.rand(4, 20), b = this.rand(3, 15);
        ans = a * b; text = `${a} × ${b} = ?`; spoken = `What is ${a} times ${b}?`;
      } else if (roll < 0.88) {
        const b = this.rand(3, 15); ans = this.rand(4, 20);
        const a = b * ans; text = `${a} ÷ ${b} = ?`; spoken = `What is ${a} divided by ${b}?`;
      } else {
        const a = this.rand(2, 15), b = this.rand(2, 9), c = this.rand(2, 9);
        ans = a + b * c; text = `${a} + ${b} × ${c} = ?`; spoken = `What is ${a} plus ${b} times ${c}?`;
      }
    }

    const opts = new Set([ans]);
    while (opts.size < 4) {
      const spread = Math.max(4, Math.round(ans * 0.15));
      const delta = this.rand(-spread, spread) || 1;
      opts.add(Math.max(0, ans + delta));
    }
    const choices = [...opts].sort(() => Math.random() - 0.5);

    this.qCounter++;
    this.currentQ = { qId: this.qCounter, text, visual, spoken, ans, choices };
    this.emitState();
    this.speak(spoken);
  }

  handleAnswer(val) {
    if (!this.running || this.locked || !this.currentQ) return;
    this.locked = true;

    const isCorrect = val === this.currentQ.ans;
    if (isCorrect) {
      this.streak++;
      this.answered++;
      const pts = 10 + Math.min(20, this.streak * 2);
      this.score += pts;
      sound.merge?.(32);
      this.speak(this.streak >= 3 ? 'Super star!' : 'Awesome!', 220);
      this.callbacks.onFeedback?.({ ok: true, chosen: val, msg: `🎉 Awesome! +${pts}`, ans: this.currentQ.ans });
    } else {
      this.streak = 0;
      this.lives--;
      sound.hit?.();
      this.speak(`Good try! The answer is ${this.currentQ.ans}`, 240);
      this.callbacks.onFeedback?.({
        ok: false,
        chosen: val,
        msg: `💡 Good try! Answer: ${this.currentQ.ans}`,
        ans: this.currentQ.ans,
      });
    }

    this.emitState();

    setTimeout(() => {
      if (!this.running) return;
      if (this.lives <= 0) {
        this.running = false;
        this.callbacks.onGameOver?.({ score: this.score, answered: this.answered });
      } else {
        this.nextQuestion();
      }
    }, 1350);
  }

  emitState() {
    this.callbacks.onUpdate?.({
      score: this.score,
      streak: this.streak,
      lives: this.lives,
      gradeLabel: CLASS_LABELS[this.grade] || 'Nursery',
      question: this.currentQ,
    });
  }
}
