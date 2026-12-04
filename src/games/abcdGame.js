import { sound } from '../audio.js';

export const ABCD_DATA = [
  { letter: 'A', word: 'Apple', emoji: '🍎' },
  { letter: 'B', word: 'Ball', emoji: '⚽' },
  { letter: 'C', word: 'Cat', emoji: '🐱' },
  { letter: 'D', word: 'Dog', emoji: '🐶' },
  { letter: 'E', word: 'Elephant', emoji: '🐘' },
  { letter: 'F', word: 'Fish', emoji: '🐟' },
  { letter: 'G', word: 'Grapes', emoji: '🍇' },
  { letter: 'H', word: 'Hat', emoji: '🎩' },
  { letter: 'I', word: 'Ice Cream', emoji: '🍦' },
  { letter: 'J', word: 'Juice', emoji: '🧃' },
  { letter: 'K', word: 'Kite', emoji: '🪁' },
  { letter: 'L', word: 'Lion', emoji: '🦁' },
  { letter: 'M', word: 'Monkey', emoji: '🐵' },
  { letter: 'N', word: 'Nest', emoji: '🪺' },
  { letter: 'O', word: 'Orange', emoji: '🍊' },
  { letter: 'P', word: 'Penguin', emoji: '🐧' },
  { letter: 'Q', word: 'Queen', emoji: '👑' },
  { letter: 'R', word: 'Rabbit', emoji: '🐰' },
  { letter: 'S', word: 'Sun', emoji: '☀️' },
  { letter: 'T', word: 'Tiger', emoji: '🐯' },
  { letter: 'U', word: 'Umbrella', emoji: '☂️' },
  { letter: 'V', word: 'Violin', emoji: '🎻' },
  { letter: 'W', word: 'Whale', emoji: '🐳' },
  { letter: 'X', word: 'Xylophone', emoji: '🎹' },
  { letter: 'Y', word: 'Yacht', emoji: '⛵' },
  { letter: 'Z', word: 'Zebra', emoji: '🦓' },
];

const CLASS_LABELS = {
  nursery: 'Nursery',
  1: 'Class 1',
  2: 'Class 2',
  3: 'Class 3',
  4: 'Class 4',
  5: 'Class 5',
};

const BANK_BY_GRADE = {
  1: [
    { visual: '🐱', text: '_ A T', spoken: 'Complete the word Cat', ans: 'C', opts: ['C', 'B', 'M', 'S'] },
    { visual: '🐶', text: '_ O G', spoken: 'Complete the word Dog', ans: 'D', opts: ['D', 'F', 'L', 'P'] },
    { visual: '☀️', text: 'S _ N', spoken: 'Complete the word Sun', ans: 'U', opts: ['U', 'A', 'I', 'O'] },
    { visual: '🎩', text: 'H _ T', spoken: 'Complete the word Hat', ans: 'A', opts: ['A', 'E', 'O', 'U'] },
    { visual: '🍎', text: 'A for ?', spoken: 'A is for what?', ans: 'Apple', opts: ['Apple', 'Ball', 'Cat', 'Fish'] },
    { visual: '⚽', text: 'B for ?', spoken: 'B is for what?', ans: 'Ball', opts: ['Ball', 'Dog', 'Lion', 'Kite'] },
    { visual: '🔤', text: 'Which is a Vowel?', spoken: 'Which letter is a vowel?', ans: 'E', opts: ['E', 'B', 'K', 'T'] },
    { visual: '🎵', text: 'Rhymes with Cat?', spoken: 'Which word rhymes with Cat?', ans: 'Bat', opts: ['Bat', 'Dog', 'Sun', 'Pen'] },
  ],
  2: [
    { visual: '🐟', text: 'F I _ H', spoken: 'Fill the missing letter in Fish', ans: 'S', opts: ['S', 'C', 'T', 'N'] },
    { visual: '🪁', text: 'K I _ E', spoken: 'Fill the missing letter in Kite', ans: 'T', opts: ['T', 'D', 'P', 'B'] },
    { visual: '🦁', text: 'L I _ N', spoken: 'Fill the missing letter in Lion', ans: 'O', opts: ['O', 'A', 'E', 'U'] },
    { visual: '🔄', text: 'Opposite of Hot?', spoken: 'What is the opposite of Hot?', ans: 'Cold', opts: ['Cold', 'Warm', 'Big', 'Fast'] },
    { visual: '🔄', text: 'Opposite of Day?', spoken: 'What is the opposite of Day?', ans: 'Night', opts: ['Night', 'Sun', 'Light', 'Dark'] },
    { visual: '🔄', text: 'Opposite of Big?', spoken: 'What is the opposite of Big?', ans: 'Small', opts: ['Small', 'Tall', 'Huge', 'Long'] },
    { visual: '🎵', text: 'Rhymes with King?', spoken: 'Which word rhymes with King?', ans: 'Ring', opts: ['Ring', 'Ball', 'Tree', 'Book'] },
    { visual: '🔤', text: 'Which is a Vowel?', spoken: 'Which letter is a vowel?', ans: 'I', opts: ['I', 'M', 'R', 'Z'] },
  ],
  3: [
    { visual: '🐯', text: 'T I _ E R', spoken: 'Fill the missing letter in Tiger', ans: 'G', opts: ['G', 'J', 'K', 'C'] },
    { visual: '🍊', text: 'O R _ N G E', spoken: 'Fill the missing letter in Orange', ans: 'A', opts: ['A', 'E', 'I', 'U'] },
    { visual: '🐰', text: 'R A B _ I T', spoken: 'Fill the missing letter in Rabbit', ans: 'B', opts: ['B', 'P', 'D', 'T'] },
    { visual: '📚', text: 'Plural of Child?', spoken: 'What is the plural of Child?', ans: 'Children', opts: ['Children', 'Childs', 'Childes', 'Child'] },
    { visual: '📚', text: 'Plural of Box?', spoken: 'What is the plural of Box?', ans: 'Boxes', opts: ['Boxes', 'Boxs', 'Boxen', 'Box'] },
    { visual: '🔄', text: 'Opposite of Happy?', spoken: 'What is the opposite of Happy?', ans: 'Sad', opts: ['Sad', 'Glad', 'Joy', 'Fun'] },
    { visual: '📝', text: '___ apple a day', spoken: 'Fill in the blank: blank apple a day', ans: 'An', opts: ['An', 'A', 'The', 'In'] },
    { visual: '📚', text: 'Plural of Mouse?', spoken: 'What is the plural of Mouse?', ans: 'Mice', opts: ['Mice', 'Mouses', 'Mices', 'Mouse'] },
  ],
  4: [
    { visual: '🐘', text: 'E L E P H _ N T', spoken: 'Fill the missing letter in Elephant', ans: 'A', opts: ['A', 'E', 'I', 'O'] },
    { visual: '☂️', text: 'U M B R E _ L A', spoken: 'Fill the missing letter in Umbrella', ans: 'L', opts: ['L', 'R', 'T', 'N'] },
    { visual: '🐧', text: 'P E N G _ I N', spoken: 'Fill the missing letter in Penguin', ans: 'U', opts: ['U', 'O', 'A', 'E'] },
    { visual: '📝', text: 'He ___ playing.', spoken: 'Fill in the blank: He blank playing', ans: 'is', opts: ['is', 'are', 'am', 'were'] },
    { visual: '📝', text: 'They ___ friends.', spoken: 'Fill in the blank: They blank friends', ans: 'are', opts: ['are', 'is', 'am', 'was'] },
    { visual: '💡', text: 'Same as Fast?', spoken: 'Which word means the same as Fast?', ans: 'Quick', opts: ['Quick', 'Slow', 'Lazy', 'Weak'] },
    { visual: '📝', text: 'She ___ a book.', spoken: 'Fill in the blank: She blank a book', ans: 'reads', opts: ['reads', 'read', 'reading', 'are'] },
    { visual: '🔄', text: 'Opposite of Early?', spoken: 'What is the opposite of Early?', ans: 'Late', opts: ['Late', 'Soon', 'Fast', 'First'] },
  ],
  5: [
    { visual: '🎹', text: 'X Y L O P _ O N E', spoken: 'Fill the missing letter in Xylophone', ans: 'H', opts: ['H', 'K', 'P', 'T'] },
    { visual: '🎻', text: 'V I O _ I N', spoken: 'Fill the missing letter in Violin', ans: 'L', opts: ['L', 'R', 'N', 'M'] },
    { visual: '📝', text: 'She ___ to school.', spoken: 'Fill in the blank: She blank to school daily', ans: 'goes', opts: ['goes', 'go', 'going', 'gone'] },
    { visual: '🔄', text: 'Opposite of Brave?', spoken: 'What is the opposite of Brave?', ans: 'Coward', opts: ['Coward', 'Bold', 'Hero', 'Strong'] },
    { visual: '🔄', text: 'Opposite of Ancient?', spoken: 'What is the opposite of Ancient?', ans: 'Modern', opts: ['Modern', 'Old', 'Past', 'Aged'] },
    { visual: '💡', text: 'Same as Enormous?', spoken: 'Which word means the same as Enormous?', ans: 'Huge', opts: ['Huge', 'Tiny', 'Small', 'Short'] },
    { visual: '📝', text: 'We ___ won!', spoken: 'Fill in the blank: We blank won the match', ans: 'have', opts: ['have', 'has', 'is', 'was'] },
    { visual: '💡', text: 'Same as Clever?', spoken: 'Which word means the same as Clever?', ans: 'Smart', opts: ['Smart', 'Dull', 'Slow', 'Weak'] },
  ],
};

export class AbcdGame {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.mode = 'quiz'; // 'learn' | 'quiz'
    this.grade = 'nursery';
    this.learnIdx = 0;
    this.score = 0;
    this.streak = 0;
    this.lives = 3;
    this.answered = 0;
    this.qCounter = 0;
    this.running = false;
    this.locked = false;
    this.autoPlaying = false;
    this.autoPlayTimer = null;
    this.currentQ = null;
    this.lastQText = '';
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
      if (onEnd) setTimeout(onEnd, 1400);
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
          setTimeout(finish, 3200);
        }
        window.speechSynthesis.speak(u);
      } catch {
        if (onEnd) setTimeout(onEnd, 1400);
      }
    };
    if (delayMs > 0) setTimeout(() => run(0), delayMs);
    else run(0);
  }

  startMatch(mode = 'quiz', grade = 'nursery') {
    this.stopAutoPlay();
    this.mode = mode;
    this.grade = String(grade);
    this.learnIdx = 0;
    this.score = 0;
    this.streak = 0;
    this.lives = 3;
    this.answered = 0;
    this.running = true;
    this.locked = false;
    if (mode === 'learn') {
      this.selectLearnLetter(0);
    } else {
      this.nextQuestion();
    }
  }

  destroy() {
    this.running = false;
    this.stopAutoPlay();
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch { }
    }
  }

  stopAutoPlay() {
    this.autoPlaying = false;
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer);
      this.autoPlayTimer = null;
    }
  }

  toggleAutoPlay() {
    if (this.autoPlaying) {
      this.stopAutoPlay();
      if (this.mode === 'learn') {
        this.selectLearnLetter(this.learnIdx);
      } else {
        this.emitQuizState();
      }
      return;
    }
    this.mode = 'learn';
    this.autoPlaying = true;
    this.runAutoPlayStep(0);
  }

  runAutoPlayStep(idx) {
    if (!this.running || !this.autoPlaying) return;
    if (idx >= ABCD_DATA.length) {
      this.stopAutoPlay();
      this.speak('Great job! A to Z complete!');
      this.callbacks.onUpdate?.({
        mode: 'learn',
        grade: this.grade,
        item: ABCD_DATA[ABCD_DATA.length - 1],
        learnIdx: ABCD_DATA.length - 1,
        autoPlaying: false,
      });
      return;
    }
    this.learnIdx = idx;
    const item = ABCD_DATA[idx];
    this.callbacks.onUpdate?.({
      mode: 'learn',
      grade: this.grade,
      item,
      learnIdx: idx,
      autoPlaying: true,
    });
    this.speak(`${item.letter} for ${item.word}`, 0, () => {
      if (!this.running || !this.autoPlaying) return;
      this.autoPlayTimer = setTimeout(() => this.runAutoPlayStep(idx + 1), 450);
    });
  }

  selectLearnLetter(idx) {
    this.stopAutoPlay();
    this.learnIdx = (idx + ABCD_DATA.length) % ABCD_DATA.length;
    const item = ABCD_DATA[this.learnIdx];
    sound.uiClick();
    this.speak(`${item.letter} for ${item.word}`);
    this.callbacks.onUpdate?.({
      mode: 'learn',
      grade: this.grade,
      item,
      learnIdx: this.learnIdx,
      autoPlaying: false,
    });
  }

  repeatCurrent() {
    if (this.mode === 'learn') {
      const item = ABCD_DATA[this.learnIdx];
      this.speak(`${item.letter} for ${item.word}`);
    } else if (this.currentQ?.spoken) {
      this.speak(this.currentQ.spoken);
    }
  }

  nextQuestion(attempt = 0) {
    this.locked = false;
    const g = this.grade;
    let visual = '';
    let text = '';
    let spoken = '';
    let ans = 'A';
    let choices = [];

    if (g === 'nursery' || (BANK_BY_GRADE[g] && Math.random() < 0.25)) {
      const roll = Math.random();
      if (roll < 0.35) {
        const item = ABCD_DATA[Math.floor(Math.random() * ABCD_DATA.length)];
        visual = item.emoji;
        text = `For ${item.word}?`;
        spoken = `Which letter is for ${item.word}?`;
        ans = item.letter;
      } else if (roll < 0.62) {
        const item = ABCD_DATA[Math.floor(Math.random() * ABCD_DATA.length)];
        visual = '🔊';
        text = 'Listen & Tap!';
        spoken = `Find the letter ${item.letter}`;
        ans = item.letter;
      } else if (roll < 0.82) {
        const item = ABCD_DATA[Math.floor(Math.random() * ABCD_DATA.length)];
        visual = item.emoji;
        text = `Small "${item.letter}" ?`;
        spoken = `Find the small letter for ${item.letter}`;
        ans = item.letter.toLowerCase();
      } else {
        const idx = 1 + Math.floor(Math.random() * (ABCD_DATA.length - 2));
        visual = '🔤';
        text = `${ABCD_DATA[idx - 1].letter},  ? ,  ${ABCD_DATA[idx + 1].letter}`;
        spoken = `What letter comes between ${ABCD_DATA[idx - 1].letter} and ${ABCD_DATA[idx + 1].letter}?`;
        ans = ABCD_DATA[idx].letter;
      }
      const isLower = ans === ans.toLowerCase() && ans !== ans.toUpperCase();
      const opts = new Set([ans]);
      while (opts.size < 4) {
        const cand = ABCD_DATA[Math.floor(Math.random() * ABCD_DATA.length)].letter;
        opts.add(isLower ? cand.toLowerCase() : cand);
      }
      choices = [...opts].sort(() => Math.random() - 0.5);
    } else {
      const pool = BANK_BY_GRADE[g] || BANK_BY_GRADE[1];
      const q = pool[Math.floor(Math.random() * pool.length)];
      visual = q.visual;
      text = q.text;
      spoken = q.spoken;
      ans = q.ans;
      choices = [...q.opts].sort(() => Math.random() - 0.5);
    }

    if (text === this.lastQText && attempt < 4) {
      this.nextQuestion(attempt + 1);
      return;
    }
    this.lastQText = text;
    this.qCounter++;
    this.currentQ = { qId: this.qCounter, visual, text, spoken, ans, choices };
    this.emitQuizState();
    this.speak(spoken);
  }

  handleAnswer(val) {
    if (!this.running || this.locked || !this.currentQ) return;
    this.locked = true;

    const ok = val === this.currentQ.ans;
    if (ok) {
      this.streak++;
      this.answered++;
      const pts = 10 + Math.min(20, this.streak * 2);
      this.score += pts;
      sound.merge?.(32);
      this.speak(this.streak >= 3 ? 'Super star!' : 'Awesome!', 220);
      this.callbacks.onFeedback?.({ ok: true, chosen: val, ans: this.currentQ.ans, msg: `🎉 Awesome! +${pts}` });
    } else {
      this.streak = 0;
      this.lives--;
      sound.hit?.();
      this.speak(`Good try! The answer is ${this.currentQ.ans}`, 240);
      this.callbacks.onFeedback?.({ ok: false, chosen: val, ans: this.currentQ.ans, msg: `💡 Answer: ${this.currentQ.ans}` });
    }

    this.emitQuizState();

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

  emitQuizState() {
    this.callbacks.onUpdate?.({
      mode: 'quiz',
      grade: this.grade,
      gradeLabel: CLASS_LABELS[this.grade] || 'Nursery',
      score: this.score,
      streak: this.streak,
      lives: this.lives,
      question: this.currentQ,
      autoPlaying: this.autoPlaying,
    });
  }
}
