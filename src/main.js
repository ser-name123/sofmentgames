import { ARENA_HALF_SIZE, POWERUP_TYPES, SKINS } from './constants.js';
import { CubesGame } from './game.js';
import { NeonDriftGame } from './games/neonDrift.js';
import { GalaxyStrikerGame } from './games/galaxyStriker.js';
import { StackMasterGame } from './games/stackMaster.js';
import { CyberPingGame } from './games/cyberPing.js';
import { BlockPuzzleGame } from './games/blockPuzzle.js';
import { SnakeClashGame } from './games/snakeClash.js';
import { Pool8BallGame } from './games/pool8Ball.js';
import { LudoGame } from './games/ludoGame.js';
import { SaapSidhiGame } from './games/saapSidhiGame.js';
import { ChessGame } from './games/chessGame.js';
import { TempleRunGame } from './games/templeRunGame.js';
import { RagdollArchersGame } from './games/ragdollArchersGame.js';
import { KidsMathGame } from './games/kidsMathGame.js';
import { AbcdGame, ABCD_DATA } from './games/abcdGame.js';
import { BloxdHopGame } from './games/bloxdHopGame.js';
import { StrikeZoneFpsGame } from './games/strikeZoneFpsGame.js';
import { WordsWondersGame } from './games/wordsWondersGame.js';
import { MatchingMomentsGame } from './games/matchingMomentsGame.js';
import { MxOffroadGame } from './games/mxOffroadGame.js';
import { RailExpressGame } from './games/railExpressGame.js';
import { sound } from './audio.js';
import { initPortal } from './portal.js';

const portalScreen = document.getElementById('portal-screen');
const container = document.getElementById('game-container');
const startScreen = document.getElementById('start-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const hud = document.getElementById('hud');
const clickStartPrompt = document.getElementById('click-start-prompt');

const nameInput = document.getElementById('player-name');
const skinSelector = document.getElementById('skin-selector');
const playBtn = document.getElementById('play-btn');
const playAgainBtn = document.getElementById('play-again-btn');
const backMenuBtn = document.getElementById('back-menu-btn');
const backPortalBtn = document.getElementById('back-portal-btn');
const goPortalBtn = document.getElementById('go-portal-btn');
const soundBtn = document.getElementById('sound-btn');
const mobileBoostBtn = document.getElementById('mobile-boost-btn');

const hudScore = document.getElementById('hud-score');
const hudMaxCube = document.getElementById('hud-max-cube');
const hudKills = document.getElementById('hud-kills');
const lbList = document.getElementById('leaderboard-list');
const boostFill = document.getElementById('boost-fill');
const boostPct = document.getElementById('boost-pct');
const powerupBar = document.getElementById('powerup-bar');
const killFeed = document.getElementById('kill-feed');
const minimapCanvas = document.getElementById('minimap');
const minimapCtx = minimapCanvas.getContext('2d');

let selectedSkin = SKINS[0].color;
let awaitingFirstClick = false;
let game = null;
let neonGame = null;
let galaxyGame = null;
let stackGame = null;
let pingGame = null;
let blockGame = null;
let snakeGame = null;
let poolGame = null;
let ludoGame = null;
let saapGame = null;
let chessGame = null;
let templeGame = null;
let ragdollGame = null;
let mathGame = null;
let abcdGame = null;
let bloxdGame = null;
let fpsGame = null;
let wowGame = null;
let mmGame = null;
let mxGame = null;
let railGame = null;
const ndKeys = { left: false, right: false };
const gsKeys = { left: false, right: false, up: false, down: false };

const neonContainer = document.getElementById('neon-container');
const neonMenu = document.getElementById('neon-menu');
const neonHud = document.getElementById('neon-hud');
const neonGameover = document.getElementById('neon-gameover');

const galaxyContainer = document.getElementById('galaxy-container');
const galaxyMenu = document.getElementById('galaxy-menu');
const galaxyHud = document.getElementById('galaxy-hud');
const galaxyGameover = document.getElementById('galaxy-gameover');

function refreshBestScores() {
  const bestScore = localStorage.getItem('c2048_best_score') || '0';
  const bestCube = localStorage.getItem('c2048_best_cube') || '2';
  document.getElementById('menu-best-score').textContent = bestScore;
  document.getElementById('menu-best-cube').textContent = bestCube;
  document.getElementById('portal-best-score').textContent = bestScore;
}
refreshBestScores();

// Render skin swatches
SKINS.forEach((skin, idx) => {
  const swatch = document.createElement('div');
  swatch.className = `skin-swatch ${idx === 0 ? 'selected' : ''}`;
  swatch.style.background = skin.color;
  swatch.title = skin.name;
  swatch.addEventListener('click', () => {
    document.querySelectorAll('.skin-swatch').forEach((el) => el.classList.remove('selected'));
    swatch.classList.add('selected');
    selectedSkin = skin.color;
  });
  skinSelector.appendChild(swatch);
});

function showFeedToast(msg) {
  const toast = document.createElement('div');
  toast.className = 'feed-toast';
  toast.textContent = msg;
  killFeed.appendChild(toast);
  setTimeout(() => toast.remove(), 2200);
}

function ensureGameInitialized() {
  if (game) return game;
  game = new CubesGame(container, {
    onFeed: showFeedToast,
    onHudUpdate: (g) => {
      const p = g.player;
      if (!p) return;

      hudScore.textContent = p.score;
      hudMaxCube.textContent = p.maxCube;
      hudKills.textContent = p.kills;

      const pct = Math.round(p.boostEnergy);
      boostFill.style.width = `${pct}%`;
      boostPct.textContent = `${pct}%`;

      powerupBar.innerHTML = '';
      for (const [key, rem] of Object.entries(p.powerups)) {
        if (rem > 0) {
          const chip = document.createElement('div');
          chip.className = 'powerup-chip';
          chip.textContent = `${POWERUP_TYPES[key].label} ${rem.toFixed(1)}s`;
          powerupBar.appendChild(chip);
        }
      }

      const sorted = [...g.snakes]
        .filter((s) => s.alive)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);

      lbList.innerHTML = '';
      sorted.forEach((s, i) => {
        const li = document.createElement('li');
        li.className = `lb-item ${s.isPlayer ? 'me' : ''}`;
        li.innerHTML = `<span class="lb-name">${i + 1}. ${s.name}</span><span class="lb-score">${s.score}</span>`;
        lbList.appendChild(li);
      });

      const mw = minimapCanvas.width;
      const mh = minimapCanvas.height;
      minimapCtx.clearRect(0, 0, mw, mh);
      minimapCtx.fillStyle = 'rgba(255,255,255,0.08)';
      minimapCtx.fillRect(0, 0, mw, mh);

      for (const s of g.snakes) {
        if (!s.alive) continue;
        const mx = ((s.x + ARENA_HALF_SIZE) / (ARENA_HALF_SIZE * 2)) * mw;
        const mz = ((s.z + ARENA_HALF_SIZE) / (ARENA_HALF_SIZE * 2)) * mh;
        minimapCtx.beginPath();
        minimapCtx.arc(mx, mz, s.isPlayer ? 4.5 : 3, 0, Math.PI * 2);
        minimapCtx.fillStyle = s.isPlayer ? '#38bdf8' : '#f87171';
        minimapCtx.fill();
      }
    },
    onGameOver: (stats) => {
      hud.classList.add('hidden');
      gameoverScreen.classList.add('active');

      document.getElementById('gameover-reason').textContent = stats.reason;
      document.getElementById('go-score').textContent = stats.score;
      document.getElementById('go-max-cube').textContent = stats.maxCube;
      document.getElementById('go-kills').textContent = stats.kills;
      document.getElementById('go-time').textContent = `${stats.time}s`;

      const prevBest = Number(localStorage.getItem('c2048_best_score') || 0);
      if (stats.score > prevBest) localStorage.setItem('c2048_best_score', stats.score);
      const prevCube = Number(localStorage.getItem('c2048_best_cube') || 2);
      if (stats.maxCube > prevCube) localStorage.setItem('c2048_best_cube', stats.maxCube);
      refreshBestScores();
    },
  });
  return game;
}

function openCubesMenu() {
  portalScreen.classList.add('hidden');
  container.classList.remove('hidden');
  ensureGameInitialized();
  startScreen.classList.add('active');
  saveNavSession('cubes-by-sofment', 'menu');
}

function returnToPortal() {
  if (game) {
    game.running = false;
    game.clearEntities();
  }
  awaitingFirstClick = false;
  clickStartPrompt.classList.add('hidden');
  startScreen.classList.remove('active');
  gameoverScreen.classList.remove('active');
  hud.classList.add('hidden');
  container.classList.add('hidden');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

function openNeonDriftMenu() {
  portalScreen.classList.add('hidden');
  neonContainer.classList.remove('hidden');
  document.getElementById('neon-best-score').textContent = localStorage.getItem('nd3d_best_score') || '0';
  if (!neonGame) {
    neonGame = new NeonDriftGame(neonContainer, {
      onZoneChange: (zoneName) => showFeedToast(`🌆 Entering ${zoneName}!`),
      onHudUpdate: (s) => {
        document.getElementById('nd-score').textContent = s.score;
        document.getElementById('nd-speed').textContent = `${s.speedKmh} KM/H`;
        document.getElementById('nd-dist').textContent = `${s.distance}m`;
        document.getElementById('nd-nitro-fill').style.width = `${s.nitro}%`;
        document.getElementById('nd-nitro-pct').textContent = `${s.nitro}%`;
        const shieldEl = document.getElementById('nd-shield-chip');
        shieldEl.innerHTML = s.shield > 0
          ? `<div class="powerup-chip">🛡️ Shield ${s.shield.toFixed(1)}s</div>`
          : '';
      },
      onGameOver: (stats) => {
        neonHud.classList.add('hidden');
        neonGameover.classList.add('active');
        document.getElementById('nd-go-score').textContent = stats.score;
        document.getElementById('nd-go-dist').textContent = `${stats.distance}m`;
        const prev = Number(localStorage.getItem('nd3d_best_score') || 0);
        if (stats.score > prev) localStorage.setItem('nd3d_best_score', stats.score);
      },
    });
  }
  neonMenu.classList.add('active');
  saveNavSession('neon-racer', 'menu');
}

function startNeonRace() {
  sound.init();
  neonMenu.classList.remove('active');
  neonGameover.classList.remove('active');
  neonHud.classList.remove('hidden');
  neonGame.startRace();
  saveNavSession('neon-racer', 'play');
}

function exitNeonToPortal() {
  if (neonGame) {
    neonGame.destroy();
    neonGame = null;
  }
  neonMenu.classList.remove('active');
  neonGameover.classList.remove('active');
  neonHud.classList.add('hidden');
  neonContainer.classList.add('hidden');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('neon-play-btn').addEventListener('click', startNeonRace);
document.getElementById('neon-retry-btn').addEventListener('click', startNeonRace);
document.getElementById('neon-back-portal').addEventListener('click', exitNeonToPortal);
document.getElementById('neon-go-portal').addEventListener('click', exitNeonToPortal);
document.getElementById('nd-exit-btn').addEventListener('click', () => backOneStep());

const ndMobileNitro = document.getElementById('nd-mobile-nitro');
ndMobileNitro.addEventListener('touchstart', (e) => { e.preventDefault(); if (neonGame) neonGame.setBoost(true); });
ndMobileNitro.addEventListener('touchend', () => { if (neonGame) neonGame.setBoost(false); });

function openGalaxyMenu() {
  portalScreen.classList.add('hidden');
  galaxyContainer.classList.remove('hidden');
  document.getElementById('galaxy-best-score').textContent = localStorage.getItem('gs_best_score') || '0';
  if (!galaxyGame) {
    galaxyGame = new GalaxyStrikerGame(galaxyContainer, {
      onBanner: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        document.getElementById('gs-score').textContent = s.score;
        document.getElementById('gs-wave').textContent = `${s.stage}/3`;
        document.getElementById('gs-hp').textContent = '❤️'.repeat(Math.max(0, s.hp)) || '💀';
        document.getElementById('gs-stage-name').textContent = `Stage ${s.stage}: ${s.stageName}`;
        document.getElementById('gs-stage-pct').textContent = `${s.stageProgress}%`;
        document.getElementById('gs-stage-fill').style.width = `${s.stageProgress}%`;

        const bossWrap = document.getElementById('gs-boss-wrap');
        if (s.boss) {
          bossWrap.classList.remove('hidden');
          document.getElementById('gs-boss-name').textContent = s.boss.name;
          document.getElementById('gs-boss-fill').style.width = `${Math.max(0, (s.boss.hp / s.boss.maxHp) * 100)}%`;
        } else {
          bossWrap.classList.add('hidden');
        }

        const bar = document.getElementById('gs-power-bar');
        bar.innerHTML = '';
        if (s.triple > 0) bar.innerHTML += `<div class="powerup-chip">⚡ Triple ${s.triple.toFixed(1)}s</div>`;
        if (s.rapid > 0) bar.innerHTML += `<div class="powerup-chip">🔥 Rapid ${s.rapid.toFixed(1)}s</div>`;
        if (s.shield > 0) bar.innerHTML += `<div class="powerup-chip">🛡️ Shield ${s.shield.toFixed(1)}s</div>`;
      },
      onGameOver: (stats) => {
        galaxyHud.classList.add('hidden');
        galaxyGameover.classList.add('active');
        const titleEl = document.getElementById('gs-go-title');
        const subEl = document.getElementById('gs-go-sub');
        if (stats.won) {
          titleEl.textContent = '🏆 VICTORY!';
          titleEl.style.color = '#10b981';
          subEl.textContent = 'You defeated the Omega Striker and saved the galaxy!';
        } else {
          titleEl.textContent = 'SHIP DESTROYED';
          titleEl.style.color = '#ef4444';
          subEl.textContent = `Defeated on Stage ${stats.stage}`;
        }
        document.getElementById('gs-go-score').textContent = stats.score;
        document.getElementById('gs-go-wave').textContent = `${stats.stage}/3`;
        const prev = Number(localStorage.getItem('gs_best_score') || 0);
        if (stats.score > prev) localStorage.setItem('gs_best_score', stats.score);
      },
    });
  }
  galaxyMenu.classList.add('active');
  saveNavSession('space-blast', 'menu');
}

function startGalaxyMatch() {
  sound.init();
  galaxyMenu.classList.remove('active');
  galaxyGameover.classList.remove('active');
  galaxyHud.classList.remove('hidden');
  galaxyGame.startMatch();
  saveNavSession('space-blast', 'play');
}

function exitGalaxyToPortal() {
  if (galaxyGame) {
    galaxyGame.destroy();
    galaxyGame = null;
  }
  galaxyMenu.classList.remove('active');
  galaxyGameover.classList.remove('active');
  galaxyHud.classList.add('hidden');
  galaxyContainer.classList.add('hidden');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('galaxy-play-btn').addEventListener('click', startGalaxyMatch);
document.getElementById('galaxy-retry-btn').addEventListener('click', startGalaxyMatch);
document.getElementById('galaxy-back-portal').addEventListener('click', exitGalaxyToPortal);
document.getElementById('galaxy-go-portal').addEventListener('click', exitGalaxyToPortal);
document.getElementById('gs-exit-btn').addEventListener('click', () => backOneStep());

// ==================== STACK MASTER ====================
const stackContainer = document.getElementById('stack-container');
const stackHud = document.getElementById('stack-hud');
const stackGameover = document.getElementById('stack-gameover');

function launchStackMaster() {
  sound.init();
  saveNavSession('stack-tower', 'play');
  portalScreen.classList.add('hidden');
  stackContainer.classList.remove('hidden');
  stackHud.classList.remove('hidden');
  stackGameover.classList.remove('active');
  document.getElementById('sm-best').textContent = localStorage.getItem('sm_best') || '0';
  if (!stackGame) {
    stackGame = new StackMasterGame(stackContainer, {
      onHudUpdate: (s) => {
        document.getElementById('sm-score').textContent = s.score;
        document.getElementById('sm-combo').textContent = s.combo;
      },
      onGameOver: (s) => {
        stackHud.classList.add('hidden');
        stackGameover.classList.add('active');
        const prev = Number(localStorage.getItem('sm_best') || 0);
        const best = Math.max(prev, s.score);
        localStorage.setItem('sm_best', best);
        document.getElementById('sm-go-score').textContent = s.score;
        document.getElementById('sm-go-best').textContent = best;
      },
    });
  }
  stackGame.startMatch();
}

function exitStackToPortal() {
  if (stackGame) { stackGame.destroy(); stackGame = null; }
  stackContainer.classList.add('hidden');
  stackHud.classList.add('hidden');
  stackGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

stackContainer.addEventListener('mousedown', () => { if (stackGame && stackGame.running) stackGame.dropBlock(); });
stackContainer.addEventListener('touchstart', (e) => { e.preventDefault(); if (stackGame && stackGame.running) stackGame.dropBlock(); });
document.getElementById('sm-retry-btn').addEventListener('click', launchStackMaster);
document.getElementById('sm-exit-btn').addEventListener('click', exitStackToPortal);
document.getElementById('sm-go-portal').addEventListener('click', exitStackToPortal);

// ==================== CYBER PING 3D ====================
const pingContainer = document.getElementById('ping-container');
const pingHud = document.getElementById('ping-hud');
const pingGameover = document.getElementById('ping-gameover');

function launchCyberPing() {
  sound.init();
  saveNavSession('cyber-pong', 'play');
  portalScreen.classList.add('hidden');
  pingContainer.classList.remove('hidden');
  pingHud.classList.remove('hidden');
  pingGameover.classList.remove('active');
  if (!pingGame) {
    pingGame = new CyberPingGame(pingContainer, {
      onHudUpdate: (s) => {
        document.getElementById('cp-p-score').textContent = s.playerScore;
        document.getElementById('cp-ai-score').textContent = s.aiScore;
      },
      onGameOver: (s) => {
        pingHud.classList.add('hidden');
        pingGameover.classList.add('active');
        document.getElementById('cp-go-title').textContent = s.won ? 'YOU WIN! 🏆' : 'CPU WINS!';
        document.getElementById('cp-go-p').textContent = s.playerScore;
        document.getElementById('cp-go-ai').textContent = s.aiScore;
      },
    });
  }
  pingGame.startMatch();
}

function exitPingToPortal() {
  if (pingGame) { pingGame.destroy(); pingGame = null; }
  pingContainer.classList.add('hidden');
  pingHud.classList.add('hidden');
  pingGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('cp-retry-btn').addEventListener('click', launchCyberPing);
document.getElementById('cp-exit-btn').addEventListener('click', exitPingToPortal);
document.getElementById('cp-go-portal').addEventListener('click', exitPingToPortal);

// ==================== BLOCK PUZZLE PRO ====================
const blockScreen = document.getElementById('block-screen');
const blockGameover = document.getElementById('block-gameover');

function launchBlockPuzzle() {
  sound.init();
  saveNavSession('block-blast', 'play');
  portalScreen.classList.add('hidden');
  blockScreen.classList.remove('hidden');
  blockGameover.classList.remove('active');
  document.getElementById('bp-best').textContent = localStorage.getItem('bp_best') || '0';
  if (!blockGame) {
    blockGame = new BlockPuzzleGame(
      document.getElementById('bp-board'),
      document.getElementById('bp-tray'),
      {
        onHudUpdate: (s) => { document.getElementById('bp-score').textContent = s.score; },
        onGameOver: (s) => {
          blockGameover.classList.add('active');
          const prev = Number(localStorage.getItem('bp_best') || 0);
          const best = Math.max(prev, s.score);
          localStorage.setItem('bp_best', best);
          document.getElementById('bp-go-score').textContent = s.score;
          document.getElementById('bp-go-best').textContent = best;
        },
      }
    );
  }
  blockGame.startMatch();
}

function exitBlockToPortal() {
  blockScreen.classList.add('hidden');
  blockGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('bp-retry-btn').addEventListener('click', launchBlockPuzzle);
document.getElementById('bp-exit-btn').addEventListener('click', exitBlockToPortal);
document.getElementById('bp-go-portal').addEventListener('click', exitBlockToPortal);

// ==================== SNAKE CLASH.IO ====================
const snakeContainer = document.getElementById('snake-container');
const snakeHud = document.getElementById('snake-hud');
const snakeGameover = document.getElementById('snake-gameover');

function launchSnakeClash() {
  sound.init();
  saveNavSession('snake-clash', 'play');
  portalScreen.classList.add('hidden');
  snakeContainer.classList.remove('hidden');
  snakeHud.classList.remove('hidden');
  snakeGameover.classList.remove('active');
  if (!snakeGame) {
    snakeGame = new SnakeClashGame(snakeContainer, {
      onHudUpdate: (s) => {
        document.getElementById('sc-len').textContent = s.length;
        document.getElementById('sc-kills').textContent = s.kills;
      },
      onGameOver: (s) => {
        snakeHud.classList.add('hidden');
        snakeGameover.classList.add('active');
        document.getElementById('sc-go-len').textContent = s.length;
        document.getElementById('sc-go-kills').textContent = s.kills;
      },
    });
  }
  snakeGame.startMatch();
}

function exitSnakeToPortal() {
  if (snakeGame) { snakeGame.destroy(); snakeGame = null; }
  snakeContainer.classList.add('hidden');
  snakeHud.classList.add('hidden');
  snakeGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('sc-retry-btn').addEventListener('click', launchSnakeClash);
document.getElementById('sc-exit-btn').addEventListener('click', exitSnakeToPortal);
document.getElementById('sc-go-portal').addEventListener('click', exitSnakeToPortal);

// Unlock Web Audio on first user interaction anywhere
window.addEventListener('pointerdown', () => sound.init(), { once: true });
window.addEventListener('keydown', () => sound.init(), { once: true });

// ==================== 8 BALL POOL 3D ====================
const poolContainer = document.getElementById('pool-container');
const poolMenu = document.getElementById('pool-menu');
const poolHud = document.getElementById('pool-hud');
const poolGameover = document.getElementById('pool-gameover');
const poolInviteBox = document.getElementById('pool-invite-box');
const poolInviteUrl = document.getElementById('pool-invite-url');
const poolInviteStatus = document.getElementById('pool-invite-status');
let poolMode = 'cpu';
let poolPeer = null;
let poolConn = null;
let poolChannel = null;

function sendPoolNet(msg) {
  if (poolConn && poolConn.open) {
    try { poolConn.send(msg); } catch { }
  }
  if (poolChannel) {
    try { poolChannel.postMessage({ sender: poolMode, msg }); } catch { }
  }
}

function openPoolMenu() {
  portalScreen.classList.add('hidden');
  poolContainer.classList.remove('hidden');
  poolGameover.classList.remove('active');
  poolHud.classList.add('hidden');
  poolInviteBox.classList.add('hidden');
  if (!poolGame) {
    poolGame = new Pool8BallGame(poolContainer, {
      onNotice: (msg) => {
        showFeedToast(msg);
        if (poolMode === 'online-host' && poolConn && poolConn.open) {
          poolConn.send({ type: 'notice', msg });
        }
      },
      onHudUpdate: (s) => {
        const turnEl = document.getElementById('pl-turn');
        if (s.mode === 'pvp') {
          turnEl.textContent = s.turn === 'player' ? 'PLAYER 1' : 'PLAYER 2';
        } else if (s.mode === 'online-host') {
          turnEl.textContent = s.turn === 'player' ? 'YOUR TURN (P1)' : 'FRIEND (P2)';
        } else if (s.mode === 'online-guest') {
          turnEl.textContent = s.turn === 'p2' ? 'YOUR TURN (P2)' : 'HOST (P1)';
        } else {
          turnEl.textContent = s.turn === 'player' ? 'YOUR TURN' : 'CPU TURN';
        }
        const isMyTurn = (s.mode === 'online-guest' ? s.turn === 'p2' : s.turn === 'player');
        turnEl.style.color = isMyTurn ? '#10b981' : '#fbbf24';
        const p2Label = document.getElementById('pl-p2-label');
        if (p2Label) p2Label.textContent = (s.mode === 'cpu') ? 'CPU' : 'P2';
        const grpEl = document.getElementById('pl-group');
        grpEl.textContent = s.myGroup === 'solids' ? 'SOLIDS (1–7)' : (s.myGroup === 'stripes' ? 'STRIPES (9–15)' : 'OPEN TABLE');
        document.getElementById('pl-p-pot').textContent = `${s.playerPotted}/7`;
        document.getElementById('pl-c-pot').textContent = `${s.cpuPotted}/7`;
        document.getElementById('pl-pow-pct').textContent = `${s.power}%`;
        document.getElementById('pl-pow-fill').style.width = `${s.power}%`;
        const timerEl = document.getElementById('pl-timer');
        timerEl.textContent = `${s.shotTimer}s`;
        timerEl.style.color = s.shotTimer <= 8 ? '#ef4444' : '#38bdf8';

        const clockSec = document.getElementById('pl-clock-sec');
        const clockFill = document.getElementById('pl-clock-fill');
        if (clockSec && clockFill) {
          clockSec.textContent = `${s.shotTimer}s`;
          clockSec.style.color = s.shotTimer <= 8 ? '#ef4444' : '#38bdf8';
          clockFill.style.width = `${Math.max(0, (s.shotTimer / 30) * 100)}%`;
          clockFill.style.background = s.shotTimer <= 8
            ? 'linear-gradient(90deg,#ef4444,#f97316)'
            : 'linear-gradient(90deg,#10b981,#38bdf8)';
        }

        const rackEl = document.getElementById('pl-target-rack');
        if (s.targetBalls && s.targetBalls.length > 0) {
          rackEl.classList.remove('hidden');
          rackEl.innerHTML = `<div class="pool-rack-title">TARGET</div>`;
          for (const b of s.targetBalls) {
            const chip = document.createElement('div');
            chip.className = `pool-ball-chip ${b.striped ? 'striped' : ''}`;
            chip.style.backgroundColor = b.color;
            chip.innerHTML = `<span class="pool-ball-num">${b.num}</span>`;
            rackEl.appendChild(chip);
          }
        } else {
          rackEl.classList.add('hidden');
          rackEl.innerHTML = '';
        }
      },
      onGameOver: (s) => {
        poolHud.classList.add('hidden');
        poolGameover.classList.add('active');
        const t = document.getElementById('pl-go-title');
        if (s.mode === 'pvp' || s.mode === 'online-host' || s.mode === 'online-guest') {
          t.textContent = s.winner === 'P1' ? 'PLAYER 1 WINS! 🎱' : 'PLAYER 2 WINS! 🎱';
          t.style.color = '#10b981';
        } else {
          t.textContent = s.won ? 'YOU WIN! 🎱' : 'CPU WINS!';
          t.style.color = s.won ? '#10b981' : '#ef4444';
        }
        document.getElementById('pl-go-reason').textContent = s.reason || '';
        document.getElementById('pl-go-p').textContent = s.playerPotted;
        document.getElementById('pl-go-c').textContent = s.cpuPotted;
      },
    });
  }
  poolMenu.classList.add('active');
  saveNavSession('pool-8ball', 'menu');
}

function startPoolInviteHost() {
  if (poolPeer) { poolPeer.destroy(); poolPeer = null; }
  if (poolChannel) { poolChannel.close(); poolChannel = null; }

  const roomId = `sofment-pool-${Math.random().toString(36).slice(2, 8)}`;
  const inviteLink = `${window.location.origin}${window.location.pathname}?pool=${roomId}`;
  poolInviteBox.classList.remove('hidden');
  poolInviteUrl.value = inviteLink;
  poolInviteStatus.textContent = '⏳ Waiting for Friend to join via link...';

  // Fast-lane BroadcastChannel for same-browser 2-tab testing
  poolChannel = new BroadcastChannel(roomId);
  let started = false;
  const startAsHost = () => {
    if (started) return;
    started = true;
    poolInviteStatus.textContent = '✅ Friend connected! Starting match...';
    poolGame.setNetSender(sendPoolNet);
    startPoolMatch('online-host');
  };

  poolChannel.onmessage = (ev) => {
    const d = ev.data;
    if (!d || d.sender === 'online-host') return;
    if (d.msg?.type === 'hello') {
      startAsHost();
    } else if (poolGame) {
      poolGame.handleNetMessage(d.msg);
    }
  };

  if (window.Peer) {
    poolPeer = new window.Peer(roomId);
    poolPeer.on('connection', (conn) => {
      poolConn = conn;
      conn.on('open', startAsHost);
      conn.on('data', (data) => poolGame && poolGame.handleNetMessage(data));
      conn.on('close', () => showFeedToast('⚠️ Friend disconnected.'));
    });
    poolPeer.on('error', () => {
      // BroadcastChannel still works for local tabs
    });
  }
}

function joinPoolByRoomId(roomId) {
  openPoolMenu();
  poolInviteBox.classList.remove('hidden');
  poolInviteUrl.value = window.location.href;
  poolInviteStatus.textContent = '⏳ Connecting to Host...';

  if (poolPeer) { poolPeer.destroy(); poolPeer = null; }
  if (poolChannel) { poolChannel.close(); poolChannel = null; }

  let joined = false;
  const startAsGuest = () => {
    if (joined) return;
    joined = true;
    poolInviteStatus.textContent = '✅ Connected! Joining table...';
    poolGame.setNetSender(sendPoolNet);
    startPoolMatch('online-guest');
  };

  // Same-browser fast-lane via BroadcastChannel
  poolChannel = new BroadcastChannel(roomId);
  poolChannel.onmessage = (ev) => {
    const d = ev.data;
    if (!d || d.sender === 'online-guest') return;
    if (!joined) startAsGuest();
    if (poolGame) poolGame.handleNetMessage(d.msg);
  };
  poolChannel.postMessage({ sender: 'online-guest', msg: { type: 'hello' } });

  // Cross-device WebRTC via PeerJS
  if (window.Peer) {
    poolPeer = new window.Peer();
    poolPeer.on('open', () => {
      const conn = poolPeer.connect(roomId);
      poolConn = conn;
      conn.on('open', startAsGuest);
      conn.on('data', (data) => {
        if (!joined) startAsGuest();
        if (poolGame) poolGame.handleNetMessage(data);
      });
      conn.on('close', () => showFeedToast('⚠️ Host disconnected.'));
    });
  }
}

function startPoolMatch(mode) {
  sound.init();
  poolMode = mode;
  poolMenu.classList.remove('active');
  poolGameover.classList.remove('active');
  poolHud.classList.remove('hidden');
  poolGame.startMatch(mode);
  saveNavSession('pool-8ball', 'play', { mode });
}

function exitPoolToPortal() {
  if (poolPeer) { poolPeer.destroy(); poolPeer = null; poolConn = null; }
  if (poolChannel) { poolChannel.close(); poolChannel = null; }
  if (poolGame) { poolGame.destroy(); poolGame = null; }
  poolMenu.classList.remove('active');
  poolContainer.classList.add('hidden');
  poolHud.classList.add('hidden');
  poolGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
  if (window.location.search.includes('pool=')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

poolContainer.addEventListener('mousedown', (e) => { if (e.button === 0 && poolGame && poolGame.running) poolGame.startCharge(); });
window.addEventListener('mouseup', () => { if (poolGame && poolGame.running) poolGame.releaseShot(); });
poolContainer.addEventListener('touchstart', (e) => { e.preventDefault(); if (poolGame && poolGame.running) poolGame.startCharge(); });
window.addEventListener('touchend', () => { if (poolGame && poolGame.running) poolGame.releaseShot(); });
document.getElementById('pool-1p-btn').addEventListener('click', () => startPoolMatch('cpu'));
document.getElementById('pool-invite-btn').addEventListener('click', startPoolInviteHost);
document.getElementById('pool-2p-btn').addEventListener('click', () => startPoolMatch('pvp'));
document.getElementById('pool-copy-btn').addEventListener('click', () => {
  navigator.clipboard?.writeText(poolInviteUrl.value);
  const btn = document.getElementById('pool-copy-btn');
  btn.textContent = 'Copied! ✅';
  setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
});
document.getElementById('pool-back-portal').addEventListener('click', exitPoolToPortal);
document.getElementById('pl-retry-btn').addEventListener('click', () => startPoolMatch(poolMode));
document.getElementById('pl-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('pl-go-portal').addEventListener('click', exitPoolToPortal);
document.getElementById('pl-rules-btn').addEventListener('click', () => document.getElementById('pool-rules-modal').classList.add('active'));
document.getElementById('pl-rules-close').addEventListener('click', () => document.getElementById('pool-rules-modal').classList.remove('active'));

// Auto-join if opened via ?pool=ROOM_ID invite link!
const urlPoolRoom = new URLSearchParams(window.location.search).get('pool');
if (urlPoolRoom) {
  joinPoolByRoomId(urlPoolRoom);
}

// ==================== LUDO ROYAL ====================
const ludoMenu = document.getElementById('ludo-menu');
const ludoScreen = document.getElementById('ludo-screen');
const ludoGameover = document.getElementById('ludo-gameover');
const ludoInviteBox = document.getElementById('ludo-invite-box');
const ludoInviteUrl = document.getElementById('ludo-invite-url');
const ludoInviteStatus = document.getElementById('ludo-invite-status');
let ludoMode = 'cpu';
let ludoCount = 4;
let ludoPeer = null;
let ludoConns = [];
let ludoChannel = null;
let ludoPendingRoom = null;

function sendLudoNet(msg) {
  for (const c of ludoConns) {
    if (c && c.open) { try { c.send(msg); } catch { } }
  }
  if (ludoChannel) { try { ludoChannel.postMessage({ sender: ludoMode, msg }); } catch { } }
}

function openLudoMenu() {
  portalScreen.classList.add('hidden');
  ludoScreen.classList.add('hidden');
  ludoGameover.classList.remove('active');
  ludoInviteBox.classList.add('hidden');
  document.getElementById('ludo-local-picker').classList.add('hidden');
  document.getElementById('ludo-online-setup').classList.add('hidden');
  document.getElementById('ludo-join-box').classList.add('hidden');
  if (!ludoGame) {
    ludoGame = new LudoGame(document.getElementById('ludo-canvas'), {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const tEl = document.getElementById('ld-turn');
        tEl.textContent = s.turnName;
        tEl.style.color = s.turnColor;
        const ldTimer = document.getElementById('ld-timer');
        if (ldTimer) {
          ldTimer.textContent = `${s.turnTimer}s`;
          ldTimer.style.color = s.turnTimer <= 8 ? '#ef4444' : '#38bdf8';
        }

        const cubeEl = document.getElementById('ld-dice-cube');
        if (cubeEl) {
          cubeEl.className = s.rolling
            ? 'ludo-dice-cube rolling'
            : `ludo-dice-cube show-${s.dice}`;
        }

        document.getElementById('ld-status').textContent = s.rolling
          ? 'Rolling...'
          : (s.phase === 'roll' ? (s.canRoll ? 'Your Roll!' : 'Wait...') : 'Pick Token!');
        const rollBtn = document.getElementById('ld-roll-btn');
        rollBtn.disabled = !s.canRoll;
        rollBtn.style.opacity = s.canRoll ? '1' : '0.45';
      },
      onGameOver: (s) => {
        ludoGameover.classList.add('active');
        document.getElementById('ld-go-title').textContent = `${s.winner.toUpperCase()} WINS! 🏆`;
      },
    });
  }
  ludoMenu.classList.add('active');
  saveNavSession('ludo-royal', 'menu');
}

function startLudoMatch(mode, playerCount = 4, names = null, mySeat = 0) {
  sound.init();
  ludoMode = mode;
  ludoCount = playerCount;
  ludoMenu.classList.remove('active');
  ludoGameover.classList.remove('active');
  ludoScreen.classList.remove('hidden');
  ludoGame.startMatch(mode, playerCount, names, mySeat);
  saveNavSession('ludo-royal', 'play', { mode, count: playerCount });
}

function startLudoInviteHost(targetCount, hostName) {
  if (ludoPeer) { ludoPeer.destroy(); ludoPeer = null; }
  if (ludoChannel) { ludoChannel.close(); ludoChannel = null; }
  ludoConns = [];

  const seatOrder = targetCount === 2 ? [0, 2] : (targetCount === 3 ? [0, 1, 2] : [0, 1, 2, 3]);
  const names = ['Red', 'Green', 'Yellow', 'Blue'];
  names[0] = hostName || 'Player 1';
  const joinedList = [{ seat: 0, name: names[0] }];
  let matchStarted = false;

  const roomId = `sofment-ludo-${Math.random().toString(36).slice(2, 8)}`;
  const link = `${window.location.origin}${window.location.pathname}?ludo=${roomId}`;
  document.getElementById('ludo-online-setup').classList.add('hidden');
  ludoInviteBox.classList.remove('hidden');
  ludoInviteUrl.value = link;

  const updateLobbyUI = () => {
    ludoInviteStatus.textContent = `⏳ Waiting: ${joinedList.length}/${targetCount} players joined...`;
    document.getElementById('ludo-lobby-players').textContent =
      'Joined: ' + joinedList.map((p) => p.name).join(', ');
  };
  updateLobbyUI();

  const handlePlayerJoin = (guestName, sendBackFn) => {
    if (matchStarted || joinedList.length >= targetCount) return;
    const seat = seatOrder[joinedList.length];
    const cleanName = (guestName || `Player ${joinedList.length + 1}`).trim();
    names[seat] = cleanName;
    joinedList.push({ seat, name: cleanName });
    updateLobbyUI();

    sendBackFn({ type: 'welcome', mySeat: seat, targetCount, names, joined: joinedList });
    sendLudoNet({ type: 'lobby', targetCount, joined: joinedList });

    if (joinedList.length >= targetCount) {
      matchStarted = true;
      ludoInviteStatus.textContent = '✅ All players joined! Starting...';
      ludoGame.setNetSender(sendLudoNet);
      sendLudoNet({ type: 'start', playerCount: targetCount, names });
      setTimeout(() => startLudoMatch('online-host', targetCount, names, 0), 400);
    }
  };

  ludoChannel = new BroadcastChannel(roomId);
  ludoChannel.onmessage = (ev) => {
    const d = ev.data;
    if (!d || d.sender === 'online-host') return;
    if (d.msg?.type === 'join') {
      handlePlayerJoin(d.msg.name, (m) => ludoChannel.postMessage({ sender: 'online-host', msg: m }));
    } else if (ludoGame && matchStarted) {
      ludoGame.handleNetMessage(d.msg);
    }
  };

  if (window.Peer) {
    ludoPeer = new window.Peer(roomId);
    ludoPeer.on('connection', (conn) => {
      ludoConns.push(conn);
      conn.on('data', (data) => {
        if (data?.type === 'join') {
          handlePlayerJoin(data.name, (m) => conn.open && conn.send(m));
        } else if (ludoGame && matchStarted) {
          ludoGame.handleNetMessage(data);
        }
      });
    });
  }
}

function promptJoinLudo(roomId) {
  openLudoMenu();
  ludoPendingRoom = roomId;
  document.getElementById('ludo-join-box').classList.remove('hidden');
}

function connectLudoAsGuest(roomId, guestName) {
  document.getElementById('ludo-join-box').classList.add('hidden');
  ludoInviteBox.classList.remove('hidden');
  ludoInviteUrl.value = window.location.href;
  ludoInviteStatus.textContent = '⏳ Joining room...';

  if (ludoPeer) { ludoPeer.destroy(); ludoPeer = null; }
  if (ludoChannel) { ludoChannel.close(); ludoChannel = null; }
  ludoConns = [];

  let mySeat = null;
  let started = false;

  const onHostMsg = (msg) => {
    if (!msg) return;
    if (msg.type === 'welcome' && mySeat === null) {
      mySeat = msg.mySeat;
      ludoInviteStatus.textContent = `✅ Joined! Waiting for other players (${msg.joined.length}/${msg.targetCount})...`;
      document.getElementById('ludo-lobby-players').textContent = 'Joined: ' + msg.joined.map((p) => p.name).join(', ');
    } else if (msg.type === 'lobby') {
      ludoInviteStatus.textContent = `⏳ Waiting: ${msg.joined.length}/${msg.targetCount} players joined...`;
      document.getElementById('ludo-lobby-players').textContent = 'Joined: ' + msg.joined.map((p) => p.name).join(', ');
    } else if (msg.type === 'start' && !started) {
      started = true;
      ludoGame.setNetSender(sendLudoNet);
      startLudoMatch('online-guest', msg.playerCount, msg.names, mySeat ?? 2);
    } else if (ludoGame && started) {
      ludoGame.handleNetMessage(msg);
    }
  };

  ludoChannel = new BroadcastChannel(roomId);
  ludoChannel.onmessage = (ev) => {
    const d = ev.data;
    if (!d || d.sender === 'online-guest') return;
    onHostMsg(d.msg);
  };
  ludoChannel.postMessage({ sender: 'online-guest', msg: { type: 'join', name: guestName } });

  if (window.Peer) {
    ludoPeer = new window.Peer();
    ludoPeer.on('open', () => {
      const conn = ludoPeer.connect(roomId);
      ludoConns = [conn];
      conn.on('open', () => conn.send({ type: 'join', name: guestName }));
      conn.on('data', onHostMsg);
    });
  }
}

function exitLudoToPortal() {
  if (ludoPeer) { ludoPeer.destroy(); ludoPeer = null; }
  ludoConns = [];
  if (ludoChannel) { ludoChannel.close(); ludoChannel = null; }
  if (ludoGame) { ludoGame.destroy(); ludoGame = null; }
  ludoMenu.classList.remove('active');
  ludoScreen.classList.add('hidden');
  ludoGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
  if (window.location.search.includes('ludo=')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

document.getElementById('ludo-cpu-btn').addEventListener('click', () => startLudoMatch('cpu', 4));
document.getElementById('ludo-invite-btn').addEventListener('click', () => {
  document.getElementById('ludo-local-picker').classList.add('hidden');
  ludoInviteBox.classList.add('hidden');
  document.getElementById('ludo-online-setup').classList.toggle('hidden');
});
document.querySelectorAll('.ludo-online-count-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const hName = document.getElementById('ludo-host-name').value.trim() || 'Player 1';
    startLudoInviteHost(Number(btn.dataset.count), hName);
  });
});
document.getElementById('ludo-join-submit').addEventListener('click', () => {
  const gName = document.getElementById('ludo-guest-name').value.trim() || 'Friend';
  if (ludoPendingRoom) connectLudoAsGuest(ludoPendingRoom, gName);
});
document.getElementById('ludo-local-btn').addEventListener('click', () => {
  ludoInviteBox.classList.add('hidden');
  document.getElementById('ludo-online-setup').classList.add('hidden');
  document.getElementById('ludo-local-picker').classList.toggle('hidden');
});
document.querySelectorAll('.ludo-count-btn').forEach((btn) => {
  btn.addEventListener('click', () => startLudoMatch('local', Number(btn.dataset.count)));
});
document.getElementById('ludo-copy-btn').addEventListener('click', () => {
  navigator.clipboard?.writeText(ludoInviteUrl.value);
  const b = document.getElementById('ludo-copy-btn');
  b.textContent = 'Copied! ✅';
  setTimeout(() => { b.textContent = 'Copy'; }, 1800);
});
document.getElementById('ld-roll-btn').addEventListener('click', () => ludoGame && ludoGame.rollDice());
document.getElementById('ludo-back-portal').addEventListener('click', exitLudoToPortal);
document.getElementById('ludo-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('ld-retry-btn').addEventListener('click', () => startLudoMatch(ludoMode, ludoCount));
document.getElementById('ld-go-portal').addEventListener('click', exitLudoToPortal);

const urlLudoRoom = new URLSearchParams(window.location.search).get('ludo');
if (urlLudoRoom) {
  promptJoinLudo(urlLudoRoom);
}

// ==================== SAAP SIDHI ROYAL ====================
const saapMenu = document.getElementById('saap-menu');
const saapScreen = document.getElementById('saap-screen');
const saapGameover = document.getElementById('saap-gameover');
let saapMode = 'cpu';
let saapCount = 2;

function openSaapMenu() {
  portalScreen.classList.add('hidden');
  saapScreen.classList.add('hidden');
  saapGameover.classList.remove('active');
  document.getElementById('saap-count-picker').classList.add('hidden');
  if (!saapGame) {
    saapGame = new SaapSidhiGame(document.getElementById('saap-canvas'), {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const tEl = document.getElementById('ss-turn');
        tEl.textContent = s.turnName;
        tEl.style.color = s.turnColor;
        document.getElementById('ss-pos').textContent = s.pos;
        const ssTimer = document.getElementById('ss-timer');
        ssTimer.textContent = `${s.turnTimer}s`;
        ssTimer.style.color = s.turnTimer <= 8 ? '#ef4444' : '#38bdf8';

        const cubeEl = document.getElementById('ss-dice-cube');
        if (cubeEl) {
          cubeEl.className = s.rolling ? 'ludo-dice-cube rolling' : `ludo-dice-cube show-${s.dice}`;
        }
        const rollBtn = document.getElementById('ss-roll-btn');
        rollBtn.disabled = !s.canRoll;
        rollBtn.style.opacity = s.canRoll ? '1' : '0.45';
      },
      onGameOver: (s) => {
        saapGameover.classList.add('active');
        document.getElementById('ss-go-title').textContent = `${s.winner.toUpperCase()} WINS! 🏆`;
      },
    });
  }
  saapMenu.classList.add('active');
  saveNavSession('saap-sidhi', 'menu');
}

function startSaapMatch(mode, count) {
  sound.init();
  saapMode = mode;
  saapCount = count;
  saapMenu.classList.remove('active');
  saapGameover.classList.remove('active');
  saapScreen.classList.remove('hidden');
  saapGame.startMatch(mode, count);
  saveNavSession('saap-sidhi', 'play', { mode, count });
}

function exitSaapToPortal() {
  if (saapGame) { saapGame.destroy(); saapGame = null; }
  saapMenu.classList.remove('active');
  saapScreen.classList.add('hidden');
  saapGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('saap-cpu-btn').addEventListener('click', () => {
  saapMode = 'cpu';
  document.getElementById('saap-picker-title').textContent = 'SELECT TOTAL PLAYERS (YOU + CPU):';
  document.getElementById('saap-count-picker').classList.remove('hidden');
});
document.getElementById('saap-local-btn').addEventListener('click', () => {
  saapMode = 'local';
  document.getElementById('saap-picker-title').textContent = 'SELECT PLAYERS (SAME DEVICE):';
  document.getElementById('saap-count-picker').classList.remove('hidden');
});
document.querySelectorAll('.saap-count-btn').forEach((btn) => {
  btn.addEventListener('click', () => startSaapMatch(saapMode, Number(btn.dataset.count)));
});
document.getElementById('ss-roll-btn').addEventListener('click', () => saapGame && saapGame.rollDice());
document.getElementById('saap-back-portal').addEventListener('click', exitSaapToPortal);
document.getElementById('saap-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('ss-retry-btn').addEventListener('click', () => startSaapMatch(saapMode, saapCount));
document.getElementById('ss-go-portal').addEventListener('click', exitSaapToPortal);

// ==================== CHESS ROYAL ====================
const chessMenu = document.getElementById('chess-menu');
const chessScreen = document.getElementById('chess-screen');
const chessGameover = document.getElementById('chess-gameover');
let chessMode = 'cpu';

function openChessMenu() {
  portalScreen.classList.add('hidden');
  chessScreen.classList.add('hidden');
  chessGameover.classList.remove('active');
  if (!chessGame) {
    chessGame = new ChessGame(document.getElementById('chess-canvas'), {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const tEl = document.getElementById('ch-turn');
        tEl.textContent = s.turnName;
        tEl.style.color = s.turnColor;
        const chTimer = document.getElementById('ch-timer');
        chTimer.textContent = `${s.turnTimer}s`;
        chTimer.style.color = s.turnTimer <= 8 ? '#ef4444' : '#38bdf8';
        document.getElementById('ch-status').textContent = s.status;
      },
      onGameOver: (s) => {
        chessGameover.classList.add('active');
        document.getElementById('ch-go-title').textContent = s.title;
        document.getElementById('ch-go-sub').textContent = s.sub;
      },
    });
  }
  chessMenu.classList.add('active');
  saveNavSession('chess-royal', 'menu');
}

function startChessMatch(mode) {
  sound.init();
  chessMode = mode;
  chessMenu.classList.remove('active');
  chessGameover.classList.remove('active');
  chessScreen.classList.remove('hidden');
  chessGame.startMatch(mode);
  saveNavSession('chess-royal', 'play', { mode });
}

function exitChessToPortal() {
  if (chessGame) { chessGame.destroy(); chessGame = null; }
  chessMenu.classList.remove('active');
  chessScreen.classList.add('hidden');
  chessGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('chess-cpu-btn').addEventListener('click', () => startChessMatch('cpu'));
document.getElementById('chess-local-btn').addEventListener('click', () => startChessMatch('local'));
document.getElementById('chess-back-portal').addEventListener('click', exitChessToPortal);
document.getElementById('chess-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('chess-retry-btn').addEventListener('click', () => startChessMatch(chessMode));
document.getElementById('chess-go-portal').addEventListener('click', exitChessToPortal);

// ==================== TEMPLE RUNNER 3D ====================
const templeContainer = document.getElementById('temple-container');
const templeMenu = document.getElementById('temple-menu');
const templeHud = document.getElementById('temple-hud');
const templeGameover = document.getElementById('temple-gameover');

function openTempleMenu() {
  portalScreen.classList.add('hidden');
  templeContainer.classList.remove('hidden');
  templeHud.classList.add('hidden');
  templeGameover.classList.remove('active');
  document.getElementById('temple-best-score').textContent = localStorage.getItem('tr_best_score') || '0';
  if (!templeGame) {
    templeGame = new TempleRunGame(templeContainer, {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        document.getElementById('tr-score').textContent = s.score;
        document.getElementById('tr-coins').textContent = s.coins;
        document.getElementById('tr-dist').textContent = `${s.distance}m`;
        const bar = document.getElementById('tr-power-bar');
        bar.innerHTML = '';
        if (s.shield > 0) bar.innerHTML += `<div class="powerup-chip">🛡️ ${s.shield.toFixed(1)}s</div>`;
        if (s.magnet > 0) bar.innerHTML += `<div class="powerup-chip">🧲 ${s.magnet.toFixed(1)}s</div>`;
        if (s.boost > 0) bar.innerHTML += `<div class="powerup-chip">⚡ ${s.boost.toFixed(1)}s</div>`;
      },
      onGameOver: (s) => {
        templeHud.classList.add('hidden');
        templeGameover.classList.add('active');
        document.getElementById('tr-go-score').textContent = s.score;
        document.getElementById('tr-go-coins').textContent = s.coins;
        const prev = Number(localStorage.getItem('tr_best_score') || 0);
        if (s.score > prev) localStorage.setItem('tr_best_score', String(s.score));
      },
    });
  }
  templeMenu.classList.add('active');
  saveNavSession('temple-run', 'menu');
}

function startTempleRun() {
  sound.init();
  templeMenu.classList.remove('active');
  templeGameover.classList.remove('active');
  templeHud.classList.remove('hidden');
  templeGame.startMatch();
  saveNavSession('temple-run', 'play');
}

function exitTempleToPortal() {
  if (templeGame) { templeGame.destroy(); templeGame = null; }
  templeContainer.classList.add('hidden');
  templeMenu.classList.remove('active');
  templeHud.classList.add('hidden');
  templeGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('temple-play-btn').addEventListener('click', startTempleRun);
document.getElementById('temple-retry-btn').addEventListener('click', startTempleRun);
document.getElementById('temple-back-portal').addEventListener('click', exitTempleToPortal);
document.getElementById('tr-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('temple-go-portal').addEventListener('click', exitTempleToPortal);

let trTouchStart = null;
window.addEventListener('touchstart', (e) => {
  if (templeGame && templeGame.running && e.touches.length > 0) {
    trTouchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
}, { passive: true });
window.addEventListener('touchend', (e) => {
  if (!trTouchStart || !templeGame || !templeGame.running || e.changedTouches.length === 0) return;
  const dx = e.changedTouches[0].clientX - trTouchStart.x;
  const dy = e.changedTouches[0].clientY - trTouchStart.y;
  trTouchStart = null;
  if (Math.abs(dx) < 22 && Math.abs(dy) < 22) return;
  if (Math.abs(dx) > Math.abs(dy)) templeGame.moveLane(dx > 0 ? 1 : -1);
  else if (dy < 0) templeGame.jump();
  else templeGame.slide();
}, { passive: true });

// ==================== RAGDOLL ARCHERS ====================
const ragdollScreen = document.getElementById('ragdoll-screen');
const ragdollMenu = document.getElementById('ragdoll-menu');
const ragdollGameover = document.getElementById('ragdoll-gameover');
let ragdollMode = 'cpu';

function openRagdollMenu() {
  portalScreen.classList.add('hidden');
  ragdollScreen.classList.add('hidden');
  ragdollGameover.classList.remove('active');
  document.getElementById('ragdoll-best-score').textContent = localStorage.getItem('ra_best_score') || '0';
  if (!ragdollGame) {
    ragdollGame = new RagdollArchersGame(document.getElementById('ragdoll-canvas'), {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const hpEl = document.getElementById('ra-hp');
        hpEl.textContent = s.hp;
        hpEl.style.color = s.hp > 40 ? '#22c55e' : '#ef4444';
        document.getElementById('ra-wave').textContent = s.wave;
        document.getElementById('ra-score').textContent = s.score;
      },
      onGameOver: (s) => {
        ragdollGameover.classList.add('active');
        document.getElementById('ra-go-title').textContent = s.title;
        document.getElementById('ra-go-sub').textContent = s.sub;
        document.getElementById('ra-go-score').textContent = s.score;
        const prev = Number(localStorage.getItem('ra_best_score') || 0);
        if (s.score > prev) localStorage.setItem('ra_best_score', String(s.score));
      },
    });
  }
  ragdollMenu.classList.add('active');
  saveNavSession('ragdoll-archers', 'menu');
}

function startRagdollMatch(mode) {
  sound.init();
  ragdollMode = mode;
  ragdollMenu.classList.remove('active');
  ragdollGameover.classList.remove('active');
  ragdollScreen.classList.remove('hidden');
  ragdollGame.startMatch(mode);
  saveNavSession('ragdoll-archers', 'play', { mode });
}

function exitRagdollToPortal() {
  if (ragdollGame) { ragdollGame.destroy(); ragdollGame = null; }
  ragdollMenu.classList.remove('active');
  ragdollScreen.classList.add('hidden');
  ragdollGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('ragdoll-cpu-btn').addEventListener('click', () => startRagdollMatch('cpu'));
document.getElementById('ragdoll-2p-btn').addEventListener('click', () => startRagdollMatch('2p'));
document.getElementById('ragdoll-back-portal').addEventListener('click', exitRagdollToPortal);
document.getElementById('ra-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('ragdoll-retry-btn').addEventListener('click', () => startRagdollMatch(ragdollMode));
document.getElementById('ragdoll-go-portal').addEventListener('click', exitRagdollToPortal);

// ==================== MATH POP KIDS ====================
const mathMenu = document.getElementById('math-menu');
const mathScreen = document.getElementById('math-screen');
const mathGameover = document.getElementById('math-gameover');
let mathMode = 'addsub';

function openMathMenu() {
  portalScreen.classList.add('hidden');
  mathScreen.classList.add('hidden');
  mathGameover.classList.remove('active');
  document.getElementById('math-best-score').textContent = localStorage.getItem('km_best_score') || '0';
  if (!mathGame) {
    mathGame = new KidsMathGame({
      onUpdate: (s) => {
        const hudQuiz = document.getElementById('km-hud-quiz');
        const choicesEl = document.getElementById('km-choices');
        const learnArea = document.getElementById('km-learn-area');
        const autoBtn = document.getElementById('km-autoplay-btn');

        if (s.learnMode === 'count100') {
          hudQuiz.classList.add('hidden');
          choicesEl.classList.add('hidden');
          learnArea.classList.remove('hidden');
          autoBtn.classList.remove('hidden');
          autoBtn.textContent = s.autoPlaying ? '⏸ Stop' : '▶ Play 1–100';
          document.getElementById('km-level').textContent = '1 to 100 Count';
          document.getElementById('km-visual').textContent = '';
          document.getElementById('km-question').textContent = String(s.countNum);
          document.getElementById('km-feedback').textContent = '';

          learnArea.innerHTML = '';
          const grid = document.createElement('div');
          grid.className = 'km-count-grid';
          for (let n = 1; n <= 100; n++) {
            const b = document.createElement('button');
            b.className = `km-num-pill ${n === s.countNum ? 'active' : ''}`;
            b.textContent = n;
            b.addEventListener('click', () => mathGame.selectCountNum(n));
            grid.appendChild(b);
          }
          learnArea.appendChild(grid);
          return;
        }

        if (s.learnMode === 'tables') {
          hudQuiz.classList.add('hidden');
          choicesEl.classList.add('hidden');
          learnArea.classList.remove('hidden');
          autoBtn.classList.remove('hidden');
          autoBtn.textContent = s.autoPlaying ? '⏸ Stop' : `▶ Play Table ${s.tableNum}`;
          document.getElementById('km-level').textContent = `Table of ${s.tableNum}`;
          document.getElementById('km-visual').textContent = '';
          document.getElementById('km-question').textContent = `${s.tableNum} × ${s.tableRow} = ${s.tableNum * s.tableRow}`;
          document.getElementById('km-feedback').textContent = '';

          learnArea.innerHTML = '';
          const tabs = document.createElement('div');
          tabs.className = 'km-table-tabs';
          for (let t = 2; t <= 10; t++) {
            const tb = document.createElement('button');
            tb.className = `km-num-pill ${t === s.tableNum ? 'active' : ''}`;
            tb.style.padding = '7px 13px';
            tb.textContent = t;
            tb.addEventListener('click', () => mathGame.selectTable(t));
            tabs.appendChild(tb);
          }
          learnArea.appendChild(tabs);

          const rows = document.createElement('div');
          rows.className = 'km-table-rows';
          for (let r = 1; r <= 10; r++) {
            const rb = document.createElement('button');
            rb.className = `km-table-row ${r === s.tableRow ? 'active' : ''}`;
            rb.textContent = `${s.tableNum} × ${r} = ${s.tableNum * r}`;
            rb.addEventListener('click', () => mathGame.selectTableRow(r));
            rows.appendChild(rb);
          }
          learnArea.appendChild(rows);
          return;
        }

        hudQuiz.classList.remove('hidden');
        choicesEl.classList.remove('hidden');
        learnArea.classList.add('hidden');
        autoBtn.classList.add('hidden');

        document.getElementById('km-score').textContent = s.score;
        document.getElementById('km-streak').textContent = `🔥${s.streak}`;
        document.getElementById('km-lives').textContent = '❤️'.repeat(Math.max(0, s.lives)) || '💔';
        document.getElementById('km-level').textContent = s.gradeLabel;

        if (s.question) {
          document.getElementById('km-visual').textContent = s.question.visual || '';
          document.getElementById('km-question').textContent = s.question.text;
          const choicesEl = document.getElementById('km-choices');
          if (choicesEl.dataset.qid !== String(s.question.qId)) {
            choicesEl.dataset.qid = String(s.question.qId);
            document.getElementById('km-feedback').textContent = '';
            choicesEl.innerHTML = '';
            s.question.choices.forEach((val, idx) => {
              const btn = document.createElement('button');
              btn.className = `math-opt-btn c${idx}`;
              btn.textContent = val;
              btn.addEventListener('click', () => mathGame.handleAnswer(val));
              choicesEl.appendChild(btn);
            });
          }
        }
      },
      onFeedback: (fb) => {
        const fEl = document.getElementById('km-feedback');
        const cardEl = document.getElementById('km-card');
        fEl.textContent = fb.msg;
        fEl.style.color = fb.ok ? '#4ade80' : '#fbbf24';

        cardEl.classList.remove('celebrate', 'shake');
        void cardEl.offsetWidth;
        cardEl.classList.add(fb.ok ? 'celebrate' : 'shake');

        if (fb.ok) {
          const layer = document.getElementById('km-confetti');
          const icons = ['🎉', '⭐', '✨', '🌟', '🎈', '🥳'];
          for (let i = 0; i < 18; i++) {
            const sp = document.createElement('span');
            sp.className = 'math-confetti-piece';
            sp.textContent = icons[i % icons.length];
            sp.style.left = '50%';
            sp.style.top = '42%';
            sp.style.setProperty('--tx', `${(Math.random() - 0.5) * 340}px`);
            sp.style.setProperty('--ty', `${-80 - Math.random() * 220}px`);
            sp.style.setProperty('--rot', `${(Math.random() - 0.5) * 360}deg`);
            layer.appendChild(sp);
            setTimeout(() => sp.remove(), 1100);
          }
        }

        document.querySelectorAll('#km-choices .math-opt-btn').forEach((btn) => {
          const v = Number(btn.textContent);
          if (v === fb.ans) btn.classList.add('correct');
          else if (!fb.ok && v === fb.chosen) btn.classList.add('wrong-picked');
          else btn.classList.add('wrong');
        });
      },
      onGameOver: (s) => {
        mathGameover.classList.add('active');
        document.getElementById('km-go-score').textContent = s.score;
        document.getElementById('km-go-solved').textContent = s.answered;
        const prev = Number(localStorage.getItem('km_best_score') || 0);
        if (s.score > prev) localStorage.setItem('km_best_score', String(s.score));
      },
    });
  }
  mathMenu.classList.add('active');
  saveNavSession('kids-math', 'menu');
}

function startMathMatch(mode) {
  sound.init();
  mathMode = mode;
  mathMenu.classList.remove('active');
  mathGameover.classList.remove('active');
  mathScreen.classList.remove('hidden');
  document.getElementById('km-choices').dataset.qid = '';
  mathGame.startMatch(mode);
  saveNavSession('kids-math', 'play', { grade: mode });
}

function exitMathToPortal() {
  if (mathGame) { mathGame.destroy(); mathGame = null; }
  mathMenu.classList.remove('active');
  mathScreen.classList.add('hidden');
  mathGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

function startMathSpecial(kind) {
  sound.init();
  mathMenu.classList.remove('active');
  mathGameover.classList.remove('active');
  mathScreen.classList.remove('hidden');
  if (kind === 'count100') mathGame.startCount100();
  else mathGame.startTables();
  saveNavSession('kids-math', 'play', { kind });
}

document.getElementById('math-count-btn').addEventListener('click', () => startMathSpecial('count100'));
document.getElementById('math-tables-btn').addEventListener('click', () => startMathSpecial('tables'));
document.getElementById('km-autoplay-btn').addEventListener('click', () => mathGame && mathGame.toggleAutoPlay());
document.querySelectorAll('.math-class-btn').forEach((btn) => {
  btn.addEventListener('click', () => startMathMatch(btn.dataset.grade));
});
document.getElementById('km-speak-btn').addEventListener('click', () => mathGame && mathGame.repeatQuestion());
document.getElementById('math-back-portal').addEventListener('click', exitMathToPortal);
document.getElementById('math-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('math-retry-btn').addEventListener('click', () => startMathMatch(mathMode));
document.getElementById('math-go-portal').addEventListener('click', exitMathToPortal);

// ==================== ABCD PHONICS KIDS ====================
const abcdMenu = document.getElementById('abcd-menu');
const abcdScreen = document.getElementById('abcd-screen');
const abcdGameover = document.getElementById('abcd-gameover');
let abcdMode = 'quiz';
let abcdGrade = 'nursery';

function openAbcdMenu() {
  portalScreen.classList.add('hidden');
  abcdScreen.classList.add('hidden');
  abcdGameover.classList.remove('active');
  document.getElementById('abcd-best-score').textContent = localStorage.getItem('ab_best_score') || '0';
  if (!abcdGame) {
    abcdGame = new AbcdGame({
      onUpdate: (s) => {
        const hudQuiz = document.getElementById('ab-hud-quiz');
        const choicesEl = document.getElementById('ab-choices');
        const gridEl = document.getElementById('ab-learn-grid');
        const autoBtn = document.getElementById('ab-autoplay-btn');

        if (autoBtn) {
          const showAuto = s.mode === 'learn' || s.grade === 'nursery';
          autoBtn.classList.toggle('hidden', !showAuto);
          autoBtn.textContent = s.autoPlaying ? '⏸ Stop A-Z' : '▶ Play A-Z';
        }

        if (s.mode === 'learn') {
          hudQuiz.classList.add('hidden');
          choicesEl.classList.add('hidden');
          gridEl.classList.remove('hidden');
          document.getElementById('ab-learn-nav').classList.remove('hidden');
          document.getElementById('ab-badge').textContent = 'Learn A to Z';
          document.getElementById('ab-visual').textContent = s.item.emoji;
          document.getElementById('ab-question').textContent = `${s.item.letter} ${s.item.letter.toLowerCase()} — ${s.item.word}`;
          document.getElementById('ab-feedback').textContent = '';

          gridEl.innerHTML = '';
          ABCD_DATA.forEach((it, idx) => {
            const b = document.createElement('button');
            b.className = `abcd-letter-pill ${idx === s.learnIdx ? 'active' : ''}`;
            b.textContent = it.letter;
            b.addEventListener('click', () => abcdGame.selectLearnLetter(idx));
            gridEl.appendChild(b);
          });
        } else {
          hudQuiz.classList.remove('hidden');
          choicesEl.classList.remove('hidden');
          gridEl.classList.add('hidden');
          document.getElementById('ab-learn-nav').classList.add('hidden');
          document.getElementById('ab-badge').textContent = s.gradeLabel || 'ABCD Quiz';
          document.getElementById('ab-score').textContent = s.score;
          document.getElementById('ab-streak').textContent = `🔥${s.streak}`;
          document.getElementById('ab-lives').textContent = '❤️'.repeat(Math.max(0, s.lives)) || '💔';

          if (s.question) {
            document.getElementById('ab-visual').textContent = s.question.visual;
            document.getElementById('ab-question').textContent = s.question.text;
            if (choicesEl.dataset.qid !== String(s.question.qId)) {
              choicesEl.dataset.qid = String(s.question.qId);
              document.getElementById('ab-feedback').textContent = '';
              choicesEl.innerHTML = '';
              s.question.choices.forEach((ltr, idx) => {
                const btn = document.createElement('button');
                btn.className = `math-opt-btn c${idx}`;
                btn.textContent = ltr;
                btn.addEventListener('click', () => abcdGame.handleAnswer(ltr));
                choicesEl.appendChild(btn);
              });
            }
          }
        }
      },
      onFeedback: (fb) => {
        const fEl = document.getElementById('ab-feedback');
        const cardEl = document.getElementById('ab-card');
        fEl.textContent = fb.msg;
        fEl.style.color = fb.ok ? '#4ade80' : '#fbbf24';

        cardEl.classList.remove('celebrate', 'shake');
        void cardEl.offsetWidth;
        cardEl.classList.add(fb.ok ? 'celebrate' : 'shake');

        if (fb.ok) {
          const layer = document.getElementById('ab-confetti');
          const icons = ['🎉', '⭐', '✨', '🌟', '🎈', '🥳'];
          for (let i = 0; i < 18; i++) {
            const sp = document.createElement('span');
            sp.className = 'math-confetti-piece';
            sp.textContent = icons[i % icons.length];
            sp.style.left = '50%';
            sp.style.top = '42%';
            sp.style.setProperty('--tx', `${(Math.random() - 0.5) * 340}px`);
            sp.style.setProperty('--ty', `${-80 - Math.random() * 220}px`);
            sp.style.setProperty('--rot', `${(Math.random() - 0.5) * 360}deg`);
            layer.appendChild(sp);
            setTimeout(() => sp.remove(), 1100);
          }
        }

        document.querySelectorAll('#ab-choices .math-opt-btn').forEach((btn) => {
          const v = btn.textContent;
          if (v === fb.ans) btn.classList.add('correct');
          else if (!fb.ok && v === fb.chosen) btn.classList.add('wrong-picked');
          else btn.classList.add('wrong');
        });
      },
      onGameOver: (s) => {
        abcdGameover.classList.add('active');
        document.getElementById('ab-go-score').textContent = s.score;
        document.getElementById('ab-go-solved').textContent = s.answered;
        const prev = Number(localStorage.getItem('ab_best_score') || 0);
        if (s.score > prev) localStorage.setItem('ab_best_score', String(s.score));
      },
    });
  }
  abcdMenu.classList.add('active');
  saveNavSession('abcd-kids', 'menu');
}

function startAbcdMatch(mode, grade = 'nursery') {
  sound.init();
  abcdMode = mode;
  abcdGrade = grade;
  abcdMenu.classList.remove('active');
  abcdGameover.classList.remove('active');
  abcdScreen.classList.remove('hidden');
  document.getElementById('ab-choices').dataset.qid = '';
  abcdGame.startMatch(mode, grade);
  saveNavSession('abcd-kids', 'play', { mode, grade });
}

function exitAbcdToPortal() {
  if (abcdGame) { abcdGame.destroy(); abcdGame = null; }
  abcdMenu.classList.remove('active');
  abcdScreen.classList.add('hidden');
  abcdGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('abcd-learn-btn').addEventListener('click', () => startAbcdMatch('learn', 'nursery'));
document.querySelectorAll('.abcd-class-btn').forEach((btn) => {
  btn.addEventListener('click', () => startAbcdMatch('quiz', btn.dataset.grade));
});
document.getElementById('ab-speak-btn').addEventListener('click', () => abcdGame && abcdGame.repeatCurrent());
document.getElementById('ab-autoplay-btn').addEventListener('click', () => abcdGame && abcdGame.toggleAutoPlay());
document.getElementById('ab-prev-btn').addEventListener('click', () => abcdGame && abcdGame.selectLearnLetter(abcdGame.learnIdx - 1));
document.getElementById('ab-next-btn').addEventListener('click', () => abcdGame && abcdGame.selectLearnLetter(abcdGame.learnIdx + 1));
document.getElementById('abcd-back-portal').addEventListener('click', exitAbcdToPortal);
document.getElementById('abcd-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('abcd-retry-btn').addEventListener('click', () => startAbcdMatch(abcdMode, abcdGrade));
document.getElementById('abcd-go-portal').addEventListener('click', exitAbcdToPortal);

// ==================== BLOXDHOP.IO ====================
const bloxdContainer = document.getElementById('bloxd-container');
const bloxdMenu = document.getElementById('bloxd-menu');
const bloxdHud = document.getElementById('bloxd-hud');
const bloxdGameover = document.getElementById('bloxd-gameover');
let bloxdStage = 1;
let bhLookDrag = false;

function openBloxdMenu() {
  portalScreen.classList.add('hidden');
  bloxdContainer.classList.remove('hidden');
  bloxdHud.classList.add('hidden');
  bloxdGameover.classList.remove('active');
  document.getElementById('bloxd-best-stage').textContent = localStorage.getItem('bh_best_stage') || '1';
  if (!bloxdGame) {
    bloxdGame = new BloxdHopGame(bloxdContainer, {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        document.getElementById('bh-stage').textContent = s.stage;
        document.getElementById('bh-pct').textContent = `${s.pct}%`;
        document.getElementById('bh-time').textContent = `${s.time}s`;
      },
      onStageClear: (s) => {
        bloxdHud.classList.add('hidden');
        bloxdGameover.classList.add('active');
        document.getElementById('bh-go-title').textContent = `STAGE ${s.stage} CLEAR! 🏆`;
        document.getElementById('bh-go-sub').textContent = `Finished in ${s.time}s!`;
        bloxdStage = s.stage + 1;
        const prev = Number(localStorage.getItem('bh_best_stage') || 1);
        if (bloxdStage > prev) localStorage.setItem('bh_best_stage', String(bloxdStage));
      },
    });
  }
  bloxdMenu.classList.add('active');
  saveNavSession('bloxdhop-io', 'menu');
}

function startBloxdMatch(stage = 1) {
  sound.init();
  bloxdStage = stage;
  bloxdMenu.classList.remove('active');
  bloxdGameover.classList.remove('active');
  bloxdHud.classList.remove('hidden');
  bloxdGame.startMatch(stage);
  saveNavSession('bloxdhop-io', 'play', { stage });
}

function exitBloxdToPortal() {
  if (bloxdGame) { bloxdGame.destroy(); bloxdGame = null; }
  bloxdContainer.classList.add('hidden');
  bloxdMenu.classList.remove('active');
  bloxdHud.classList.add('hidden');
  bloxdGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('bloxd-play-btn').addEventListener('click', () => startBloxdMatch(1));
document.getElementById('bloxd-next-btn').addEventListener('click', () => startBloxdMatch(bloxdStage));
document.getElementById('bloxd-back-portal').addEventListener('click', exitBloxdToPortal);
document.getElementById('bh-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('bloxd-go-portal').addEventListener('click', exitBloxdToPortal);
document.getElementById('bh-jump-btn').addEventListener('touchstart', (e) => { e.preventDefault(); bloxdGame?.jump(); });

window.addEventListener('mousedown', (e) => {
  if (bloxdGame && bloxdGame.running && e.button === 0 && e.target.tagName !== 'BUTTON') bhLookDrag = true;
});
window.addEventListener('mouseup', () => { bhLookDrag = false; });
window.addEventListener('mousemove', (e) => {
  if (bloxdGame && bloxdGame.running && bhLookDrag) bloxdGame.addLook(e.movementX, e.movementY);
});

let bhMoveTouch = null;
window.addEventListener('touchstart', (e) => {
  if (bloxdGame && bloxdGame.running && e.touches.length > 0 && e.target.id !== 'bh-jump-btn') {
    bhMoveTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }
}, { passive: true });
window.addEventListener('touchmove', (e) => {
  if (bloxdGame && bloxdGame.running && bhMoveTouch && e.touches.length > 0) {
    const dx = e.touches[0].clientX - bhMoveTouch.x;
    const dy = e.touches[0].clientY - bhMoveTouch.y;
    bloxdGame.setMoveInput('f', dy < -18);
    bloxdGame.setMoveInput('b', dy > 18);
    bloxdGame.setMoveInput('l', dx < -18);
    bloxdGame.setMoveInput('r', dx > 18);
  }
}, { passive: true });
window.addEventListener('touchend', () => {
  if (bloxdGame && bhMoveTouch) {
    bhMoveTouch = null;
    bloxdGame.setMoveInput('f', false);
    bloxdGame.setMoveInput('b', false);
    bloxdGame.setMoveInput('l', false);
    bloxdGame.setMoveInput('r', false);
  }
});

// ==================== STRIKEZONE 3D FPS ====================
const fpsContainer = document.getElementById('fps-container');
const fpsMenu = document.getElementById('fps-menu');
const fpsHud = document.getElementById('fps-hud');
const fpsGameover = document.getElementById('fps-gameover');

function openFpsMenu() {
  portalScreen.classList.add('hidden');
  fpsContainer.classList.remove('hidden');
  fpsHud.classList.add('hidden');
  fpsGameover.classList.remove('active');
  document.getElementById('fps-best-score').textContent = localStorage.getItem('fz_best_score') || '0';
  if (!fpsGame) {
    fpsGame = new StrikeZoneFpsGame(fpsContainer, {
      onNotice: (msg) => showFeedToast(msg),
      onHitmarker: (isHead) => {
        const ch = document.getElementById('fz-crosshair');
        if (!ch) return;
        ch.style.borderColor = isHead ? '#ef4444' : '#4ade80';
        ch.style.transform = 'translate(-50%,-50%) scale(1.35)';
        setTimeout(() => {
          ch.style.borderColor = 'rgba(255,255,255,0.85)';
          ch.style.transform = 'translate(-50%,-50%) scale(1)';
        }, 120);
      },
      onHudUpdate: (s) => {
        const hpEl = document.getElementById('fz-hp');
        hpEl.textContent = s.hp;
        hpEl.style.color = s.hp > 40 ? '#22c55e' : '#ef4444';
        document.getElementById('fz-kills').textContent = s.kills;
        document.getElementById('fz-ammo').textContent = s.ammo;
      },
      onGameOver: (s) => {
        fpsHud.classList.add('hidden');
        fpsGameover.classList.add('active');
        document.getElementById('fz-go-kills').textContent = s.kills;
        document.getElementById('fz-go-score').textContent = s.score;
        const prev = Number(localStorage.getItem('fz_best_score') || 0);
        if (s.score > prev) localStorage.setItem('fz_best_score', String(s.score));
      },
    });
  }
  fpsMenu.classList.add('active');
  saveNavSession('strikezone-fps', 'menu');
}

function startFpsMatch() {
  sound.init();
  fpsMenu.classList.remove('active');
  fpsGameover.classList.remove('active');
  fpsHud.classList.remove('hidden');
  fpsGame.startMatch();
  saveNavSession('strikezone-fps', 'play');
}

function exitFpsToPortal() {
  if (document.pointerLockElement) document.exitPointerLock?.();
  if (fpsGame) { fpsGame.destroy(); fpsGame = null; }
  fpsContainer.classList.add('hidden');
  fpsMenu.classList.remove('active');
  fpsHud.classList.add('hidden');
  fpsGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('fps-play-btn').addEventListener('click', startFpsMatch);
document.getElementById('fps-retry-btn').addEventListener('click', startFpsMatch);
document.getElementById('fps-back-portal').addEventListener('click', exitFpsToPortal);
document.getElementById('fz-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('fps-go-portal').addEventListener('click', exitFpsToPortal);
document.getElementById('fz-fire-btn').addEventListener('touchstart', (e) => { e.preventDefault(); fpsGame?.setFiring(true); });
document.getElementById('fz-fire-btn').addEventListener('touchend', () => fpsGame?.setFiring(false));
document.getElementById('fz-reload-btn').addEventListener('click', () => fpsGame?.reload());

fpsContainer.addEventListener('mousedown', (e) => {
  if (!fpsGame || !fpsGame.running || e.button !== 0) return;
  if (!document.pointerLockElement && fpsContainer.requestPointerLock) {
    try { fpsContainer.requestPointerLock(); } catch { }
  }
  fpsGame.setFiring(true);
});
window.addEventListener('mouseup', () => {
  if (fpsGame) fpsGame.setFiring(false);
});
window.addEventListener('mousemove', (e) => {
  if (fpsGame && fpsGame.running && document.pointerLockElement === fpsContainer) {
    fpsGame.addLook(e.movementX, e.movementY);
  }
});

// ==================== WORDS OF WONDERS ====================
const wowMenu = document.getElementById('wow-menu');
const wowScreen = document.getElementById('wow-screen');
const wowGameover = document.getElementById('wow-gameover');
let wowLevelIdx = 0;
let wowDragging = false;
let wowDragMoved = false;

function openWowMenu() {
  portalScreen.classList.add('hidden');
  wowScreen.classList.add('hidden');
  wowGameover.classList.remove('active');
  document.getElementById('wow-best-lvl').textContent = localStorage.getItem('ww_best_lvl') || '1';
  if (!wowGame) {
    wowGame = new WordsWondersGame({
      onNotice: (msg) => showFeedToast(msg),
      onUpdate: (s) => {
        document.getElementById('ww-level').textContent = s.level;
        document.getElementById('ww-words-count').textContent = `${s.wordsFoundCount}/${s.wordsTotal}`;
        document.getElementById('ww-coins').textContent = s.coins;
        document.getElementById('ww-preview').textContent = s.previewWord || '...';

        const chipsEl = document.getElementById('ww-word-chips');
        if (chipsEl && s.wordBadges) {
          chipsEl.innerHTML = '';
          s.wordBadges.forEach((wb) => {
            const sp = document.createElement('span');
            sp.className = `wow-chip ${wb.found ? 'done' : ''}`;
            sp.textContent = wb.found ? `✓ ${wb.word}` : `${wb.len} Letters`;
            chipsEl.appendChild(sp);
          });
        }

        const gridEl = document.getElementById('ww-grid');
        gridEl.style.gridTemplateColumns = `repeat(${s.cols}, min(44px, 11vw))`;
        gridEl.innerHTML = '';
        for (let r = 0; r < s.rows; r++) {
          for (let c = 0; c < s.cols; c++) {
            const ch = s.grid[r][c];
            const cell = document.createElement('div');
            if (!ch) {
              cell.className = 'wow-cell empty';
            } else if (s.revealedCells.has(`${r},${c}`)) {
              cell.className = 'wow-cell revealed';
              cell.textContent = ch;
            } else {
              cell.className = 'wow-cell hidden-box';
              cell.textContent = '';
            }
            gridEl.appendChild(cell);
          }
        }

        const wheelEl = document.getElementById('ww-wheel');
        const svgEl = document.getElementById('ww-svg');
        wheelEl.innerHTML = '';
        const n = s.wheelLetters.length;
        const rad = 78;
        const pts = [];
        s.wheelLetters.forEach((ltr, idx) => {
          const ang = (idx / n) * Math.PI * 2 - Math.PI / 2;
          const lx = 112 + Math.cos(ang) * rad;
          const ly = 112 + Math.sin(ang) * rad;
          pts.push({ x: lx, y: ly });
          const btn = document.createElement('button');
          btn.className = `wow-letter-btn ${s.selectedIndices.includes(idx) ? 'selected' : ''}`;
          btn.textContent = ltr;
          btn.dataset.idx = String(idx);
          btn.style.left = `${lx}px`;
          btn.style.top = `${ly}px`;
          btn.style.zIndex = '2';
          btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            wowDragging = true;
            wowDragMoved = false;
            wowGame.selectWheelIndex(idx);
          });
          wheelEl.appendChild(btn);
        });

        if (svgEl) {
          const selPts = s.selectedIndices.map((i) => pts[i]).filter(Boolean);
          svgEl.innerHTML = selPts.length > 1
            ? `<polyline points="${selPts.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="#14b8a6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />`
            : '';
        }
      },
      onLevelClear: (s) => {
        wowGameover.classList.add('active');
        document.getElementById('ww-go-title').textContent = `LEVEL ${s.level} COMPLETE! 🏆`;
        wowLevelIdx = s.level;
        const prev = Number(localStorage.getItem('ww_best_lvl') || 1);
        if (s.level + 1 > prev) localStorage.setItem('ww_best_lvl', String(s.level + 1));
      },
    });
  }
  wowMenu.classList.add('active');
  saveNavSession('words-wonders', 'menu');
}

function startWowMatch(lvlIdx = 0) {
  sound.init();
  wowLevelIdx = lvlIdx;
  wowMenu.classList.remove('active');
  wowGameover.classList.remove('active');
  wowScreen.classList.remove('hidden');
  wowGame.startMatch(lvlIdx);
  saveNavSession('words-wonders', 'play', { levelIdx: lvlIdx });
}

function exitWowToPortal() {
  wowMenu.classList.remove('active');
  wowScreen.classList.add('hidden');
  wowGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('wow-play-btn').addEventListener('click', () => startWowMatch(0));
document.getElementById('wow-next-btn').addEventListener('click', () => startWowMatch(wowLevelIdx));
document.getElementById('wow-back-portal').addEventListener('click', exitWowToPortal);
document.getElementById('wow-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('wow-go-portal').addEventListener('click', exitWowToPortal);
document.getElementById('ww-shuffle-btn').addEventListener('click', () => wowGame?.shuffleWheel());
document.getElementById('ww-clear-btn').addEventListener('click', () => wowGame?.clearSelection());
document.getElementById('ww-submit-btn').addEventListener('click', () => wowGame?.submitWord());
document.getElementById('ww-hint-btn').addEventListener('click', () => wowGame?.useHint());

window.addEventListener('pointermove', (e) => {
  if (!wowDragging || !wowGame) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (el && el.classList.contains('wow-letter-btn') && el.dataset.idx !== undefined) {
    const idx = Number(el.dataset.idx);
    if (!wowGame.selectedIndices.includes(idx)) {
      wowDragMoved = true;
      wowGame.selectWheelIndex(idx);
    }
  }
});
window.addEventListener('pointerup', () => {
  if (!wowDragging) return;
  wowDragging = false;
  if (wowDragMoved && wowGame && wowGame.selectedIndices.length >= 2) {
    wowGame.submitWord();
  }
  wowDragMoved = false;
});

// ==================== MATCHING MOMENTS ====================
const mmMenu = document.getElementById('mm-menu');
const mmScreen = document.getElementById('mm-screen');
const mmGameover = document.getElementById('mm-gameover');
let mmStage = 1;

function openMmMenu() {
  portalScreen.classList.add('hidden');
  mmScreen.classList.add('hidden');
  mmGameover.classList.remove('active');
  document.getElementById('mm-best-score').textContent = localStorage.getItem('mm_best_score') || '0';
  if (!mmGame) {
    mmGame = new MatchingMomentsGame({
      onNotice: (msg) => showFeedToast(msg),
      onUpdate: (s) => {
        document.getElementById('mm-stage').textContent = s.stage;
        document.getElementById('mm-pairs').textContent = `${s.matchedPairs}/${s.totalPairs}`;
        document.getElementById('mm-score').textContent = s.score;
        const peekBtn = document.getElementById('mm-peek-btn');
        peekBtn.textContent = `👁️ Peek (${s.peeksLeft})`;
        peekBtn.disabled = s.peeksLeft <= 0 || s.peeking;
        peekBtn.style.opacity = s.peeksLeft > 0 ? '1' : '0.45';

        const gridEl = document.getElementById('mm-grid');
        gridEl.style.gridTemplateColumns = `repeat(${s.cols}, min(70px, 14.5vw))`;
        if (gridEl.children.length !== s.cards.length) {
          gridEl.innerHTML = '';
          s.cards.forEach((c) => {
            const card = document.createElement('div');
            card.className = 'mm-card';
            card.innerHTML = `<div class="mm-face mm-back">✨</div><div class="mm-face mm-front">${c.icon}</div>`;
            card.addEventListener('click', () => mmGame.flipCard(c.idx));
            gridEl.appendChild(card);
          });
        }
        Array.from(gridEl.children).forEach((el, idx) => {
          el.classList.toggle('flipped', s.peeking || s.flipped.includes(idx));
          el.classList.toggle('matched', s.matched.has(idx));
        });
      },
      onStageClear: (s) => {
        mmGameover.classList.add('active');
        document.getElementById('mm-go-title').textContent = `STAGE ${s.stage} CLEAR! 🏆`;
        document.getElementById('mm-go-score').textContent = s.score;
        document.getElementById('mm-go-moves').textContent = s.moves;
        mmStage = s.stage + 1;
        const prev = Number(localStorage.getItem('mm_best_score') || 0);
        if (s.score > prev) localStorage.setItem('mm_best_score', String(s.score));
      },
    });
  }
  mmMenu.classList.add('active');
  saveNavSession('matching-moments', 'menu');
}

function startMmMatch(stage = 1, keepScore = false) {
  sound.init();
  mmStage = stage;
  mmMenu.classList.remove('active');
  mmGameover.classList.remove('active');
  mmScreen.classList.remove('hidden');
  document.getElementById('mm-grid').innerHTML = '';
  mmGame.startMatch(stage, keepScore);
  saveNavSession('matching-moments', 'play', { stage, keepScore });
}

function exitMmToPortal() {
  mmMenu.classList.remove('active');
  mmScreen.classList.add('hidden');
  mmGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('mm-play-btn').addEventListener('click', () => startMmMatch(1, false));
document.getElementById('mm-next-btn').addEventListener('click', () => startMmMatch(mmStage, true));
document.getElementById('mm-peek-btn').addEventListener('click', () => mmGame?.usePeek());
document.getElementById('mm-back-portal').addEventListener('click', exitMmToPortal);
document.getElementById('mm-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('mm-go-portal').addEventListener('click', exitMmToPortal);

// ==================== MX OFFROAD MASTER 3D ====================
const mxContainer = document.getElementById('mx-container');
const mxMenu = document.getElementById('mx-menu');
const mxHud = document.getElementById('mx-hud');
const mxGameover = document.getElementById('mx-gameover');
let mxMode = 'career';
let mxStage = 1;

function openMxMenu() {
  portalScreen.classList.add('hidden');
  mxContainer.classList.remove('hidden');
  mxHud.classList.add('hidden');
  mxGameover.classList.remove('active');
  document.getElementById('mx-best-score').textContent = localStorage.getItem('mx_best_score') || '0';
  if (!mxGame) {
    mxGame = new MxOffroadGame(mxContainer, {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const promptEl = document.getElementById('mx-start-prompt');
        if (promptEl) promptEl.classList.toggle('hidden', !s.waitingStart);
        document.getElementById('mx-stage').textContent = s.mode === 'free' ? 'FREE' : s.stage;
        const posEl = document.getElementById('mx-pos');
        if (posEl) posEl.textContent = `${s.rank || 1}/${s.totalRacers || 5}`;
        document.getElementById('mx-speed').textContent = `${s.speed} KM/H`;
        document.getElementById('mx-pct').textContent = s.mode === 'free' ? `${s.distance}m` : `${s.pct}%`;
        document.getElementById('mx-flips').textContent = s.flips;
        document.getElementById('mx-score').textContent = s.score;
        document.getElementById('mx-lives').textContent = '❤️'.repeat(Math.max(0, s.lives)) || '💔';
        document.getElementById('mx-nitro-pct').textContent = `${s.nitro}%`;
        document.getElementById('mx-nitro-fill').style.width = `${s.nitro}%`;
      },
      onGameOver: (s) => {
        mxHud.classList.add('hidden');
        mxGameover.classList.add('active');
        document.getElementById('mx-go-title').textContent = s.won ? `STAGE ${s.stage} CLEAR! 🏆` : 'WIPEOUT! 💥';
        document.getElementById('mx-go-title').style.color = s.won ? '#22c55e' : '#ef4444';
        document.getElementById('mx-go-reason').textContent = s.reason;
        document.getElementById('mx-go-score').textContent = s.score;
        document.getElementById('mx-go-dist').textContent = `${s.distance}m`;
        document.getElementById('mx-go-flips').textContent = s.flips;
        document.getElementById('mx-go-coins').textContent = s.coins;
        document.getElementById('mx-next-btn').style.display = s.won ? 'block' : 'none';
        if (s.won) mxStage = s.stage + 1;
        const prev = Number(localStorage.getItem('mx_best_score') || 0);
        if (s.score > prev) localStorage.setItem('mx_best_score', String(s.score));
      },
    });
  }
  mxMenu.classList.add('active');
  saveNavSession('mx-offroad-master', 'menu');
}

function startMxMatch(mode = 'career', stage = 1) {
  sound.init();
  mxMode = mode;
  mxStage = stage;
  mxMenu.classList.remove('active');
  mxGameover.classList.remove('active');
  mxHud.classList.remove('hidden');
  mxGame.startMatch(mode, stage);
  saveNavSession('mx-offroad-master', 'play', { mode, stage });
}

function exitMxToPortal() {
  if (mxGame) { mxGame.destroy(); mxGame = null; }
  mxContainer.classList.add('hidden');
  mxMenu.classList.remove('active');
  mxHud.classList.add('hidden');
  mxGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('mx-career-btn').addEventListener('click', () => startMxMatch('career', 1));
document.getElementById('mx-free-btn').addEventListener('click', () => startMxMatch('free', 1));
document.getElementById('mx-next-btn').addEventListener('click', () => startMxMatch('career', mxStage));
document.getElementById('mx-retry-btn').addEventListener('click', () => startMxMatch(mxMode, mxStage));
document.getElementById('mx-back-portal').addEventListener('click', exitMxToPortal);
document.getElementById('mx-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('mx-go-portal').addEventListener('click', exitMxToPortal);

const bindMxHold = (id, key) => {
  const el = document.getElementById(id);
  if (!el) return;
  const set = (v) => { if (mxGame) mxGame.setInput(key, v); };
  el.addEventListener('mousedown', () => set(true));
  el.addEventListener('mouseup', () => set(false));
  el.addEventListener('mouseleave', () => set(false));
  el.addEventListener('touchstart', (e) => { e.preventDefault(); set(true); });
  el.addEventListener('touchend', () => set(false));
};
bindMxHold('mx-left-btn', 'left');
bindMxHold('mx-right-btn', 'right');
bindMxHold('mx-gas-btn', 'up');
bindMxHold('mx-boost-btn', 'boost');

window.addEventListener('keydown', (e) => {
  if (!mxGame || !mxGame.running) return;
  const k = e.key.toLowerCase();
  if (k === 'w' || e.key === 'ArrowUp') mxGame.setInput('up', true);
  if (k === 's' || e.key === 'ArrowDown') mxGame.setInput('down', true);
  if (k === 'a' || e.key === 'ArrowLeft') mxGame.setInput('left', true);
  if (k === 'd' || e.key === 'ArrowRight') mxGame.setInput('right', true);
  if (k === 'f' || k === 'q' || k === 'e') mxGame.setInput('flip', true);
  if (e.code === 'Space' || e.key === 'Shift') { e.preventDefault(); mxGame.setInput('boost', true); }
});
window.addEventListener('keyup', (e) => {
  if (!mxGame) return;
  const k = e.key.toLowerCase();
  if (k === 'w' || e.key === 'ArrowUp') mxGame.setInput('up', false);
  if (k === 's' || e.key === 'ArrowDown') mxGame.setInput('down', false);
  if (k === 'a' || e.key === 'ArrowLeft') mxGame.setInput('left', false);
  if (k === 'd' || e.key === 'ArrowRight') mxGame.setInput('right', false);
  if (k === 'f' || k === 'q' || k === 'e') mxGame.setInput('flip', false);
  if (e.code === 'Space' || e.key === 'Shift') mxGame.setInput('boost', false);
});

// ==================== RAIL EXPRESS 3D ====================
const railContainer = document.getElementById('rail-container');
const railMenu = document.getElementById('rail-menu');
const railHud = document.getElementById('rail-hud');
const railGameover = document.getElementById('rail-gameover');
let railMode = 'career';
let railStage = 1;

function openRailMenu() {
  portalScreen.classList.add('hidden');
  railContainer.classList.remove('hidden');
  railHud.classList.add('hidden');
  railGameover.classList.remove('active');
  document.getElementById('rail-best-score').textContent = localStorage.getItem('rail_best_score') || '0';
  if (!railGame) {
    railGame = new RailExpressGame(railContainer, {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const promptEl = document.getElementById('rail-start-prompt');
        if (promptEl) promptEl.classList.toggle('hidden', !s.waitingStart);
        const stBanner = document.getElementById('rail-station-banner');
        const stPill = document.getElementById('rail-station-pill');
        if (stBanner && stPill) {
          stBanner.classList.toggle('hidden', !s.stationBanner);
          if (s.stationBanner) {
            stPill.textContent = s.stationBanner;
            stPill.style.borderColor = s.stationBraking ? '#22c55e' : '#facc15';
            stPill.style.color = s.stationBraking ? '#4ade80' : '#fde047';
          }
        }
        document.getElementById('rail-stage').textContent = s.mode === 'endless' ? 'ENDLESS' : s.stage;
        const trkEl = document.getElementById('rail-track');
        if (trkEl) trkEl.textContent = s.queuedDir ? `${s.trackNum} ${s.queuedDir < 0 ? '◀' : '▶'}` : String(s.trackNum || 3);
        document.getElementById('rail-speed').textContent = `${s.speed} KM/H`;
        const paxEl = document.getElementById('rail-pax');
        if (paxEl) paxEl.textContent = s.passengers || 0;
        document.getElementById('rail-pct').textContent = s.mode === 'endless' ? `${s.distance}m` : `${s.pct}%`;
        document.getElementById('rail-score').textContent = s.score;
        document.getElementById('rail-lives').textContent = '❤️'.repeat(Math.max(0, s.lives)) || '💔';
        document.getElementById('rail-turbo-pct').textContent = `${s.turbo}%`;
        document.getElementById('rail-turbo-fill').style.width = `${s.turbo}%`;
      },
      onGameOver: (s) => {
        railHud.classList.add('hidden');
        railGameover.classList.add('active');
        document.getElementById('rail-go-title').textContent = s.won ? `STATION ${s.stage} REACHED! 🚉` : 'DERAILED! 💥';
        document.getElementById('rail-go-title').style.color = s.won ? '#22c55e' : '#ef4444';
        document.getElementById('rail-go-reason').textContent = s.reason;
        document.getElementById('rail-go-score').textContent = s.score;
        document.getElementById('rail-go-dist').textContent = `${s.distance}m`;
        document.getElementById('rail-go-coins').textContent = s.coins;
        document.getElementById('rail-next-btn').style.display = s.won ? 'block' : 'none';
        if (s.won) railStage = s.stage + 1;
        const prev = Number(localStorage.getItem('rail_best_score') || 0);
        if (s.score > prev) localStorage.setItem('rail_best_score', String(s.score));
      },
    });
  }
  railMenu.classList.add('active');
  saveNavSession('rail-express-3d', 'menu');
}

function startRailMatch(mode = 'career', stage = 1) {
  sound.init();
  railMode = mode;
  railStage = stage;
  railMenu.classList.remove('active');
  railGameover.classList.remove('active');
  railHud.classList.remove('hidden');
  railGame.startMatch(mode, stage);
  saveNavSession('rail-express-3d', 'play', { mode, stage });
}

function exitRailToPortal() {
  if (railGame) { railGame.destroy(); railGame = null; }
  railContainer.classList.add('hidden');
  railMenu.classList.remove('active');
  railHud.classList.add('hidden');
  railGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
  clearNavSession();
}

document.getElementById('rail-career-btn').addEventListener('click', () => startRailMatch('career', 1));
document.getElementById('rail-endless-btn').addEventListener('click', () => startRailMatch('endless', 1));
document.getElementById('rail-next-btn').addEventListener('click', () => startRailMatch('career', railStage));
document.getElementById('rail-retry-btn').addEventListener('click', () => startRailMatch(railMode, railStage));
document.getElementById('rail-back-portal').addEventListener('click', exitRailToPortal);
document.getElementById('rail-exit-btn').addEventListener('click', () => backOneStep());
document.getElementById('rail-go-portal').addEventListener('click', exitRailToPortal);

document.getElementById('rail-left-btn').addEventListener('click', () => railGame && railGame.switchLane(-1));
document.getElementById('rail-right-btn').addEventListener('click', () => railGame && railGame.switchLane(1));
document.getElementById('rail-cam-btn').addEventListener('click', () => railGame && railGame.toggleCamera());
const bindRailHold = (id, key) => {
  const el = document.getElementById(id);
  if (!el) return;
  const set = (v) => { if (railGame) railGame.setInput(key, v); };
  el.addEventListener('mousedown', () => set(true));
  el.addEventListener('mouseup', () => set(false));
  el.addEventListener('mouseleave', () => set(false));
  el.addEventListener('touchstart', (e) => { e.preventDefault(); set(true); });
  el.addEventListener('touchend', () => set(false));
};
bindRailHold('rail-gas-btn', 'up');
bindRailHold('rail-brake-btn', 'down');
bindRailHold('rail-boost-btn', 'boost');

window.addEventListener('keydown', (e) => {
  if (!railGame || !railGame.running) return;
  const k = e.key.toLowerCase();
  if (k === 'w' || e.key === 'ArrowUp') railGame.setInput('up', true);
  if (k === 's' || e.key === 'ArrowDown') railGame.setInput('down', true);
  if (k === 'c' && !e.repeat) railGame.toggleCamera();
  if ((k === 'a' || e.key === 'ArrowLeft') && !e.repeat) railGame.switchLane(-1);
  if ((k === 'd' || e.key === 'ArrowRight') && !e.repeat) railGame.switchLane(1);
  if (e.code === 'Space' || e.key === 'Shift') { e.preventDefault(); railGame.setInput('boost', true); }
});
window.addEventListener('keyup', (e) => {
  if (!railGame) return;
  const k = e.key.toLowerCase();
  if (k === 'w' || e.key === 'ArrowUp') railGame.setInput('up', false);
  if (k === 's' || e.key === 'ArrowDown') railGame.setInput('down', false);
  if (e.code === 'Space' || e.key === 'Shift') railGame.setInput('boost', false);
});

const SESSION_KEY = 'sofment_active_session';
let isRestoringSession = false;
let isSteppingBack = false;

function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveNavSession(gameId, step, opts = {}) {
  if (isRestoringSession) return;
  try {
    const prev = getSavedSession();
    const sameStep = prev && prev.gameId === gameId && prev.step === step;
    localStorage.setItem(SESSION_KEY, JSON.stringify({ gameId, step, opts }));
    const targetHash = `#${step}=${gameId}`;
    if (window.location.hash !== targetHash) {
      if (sameStep) window.history.replaceState({ gameId, step }, '', targetHash);
      else window.history.pushState({ gameId, step }, '', targetHash);
    }
  } catch { }
}

function clearNavSession() {
  if (isRestoringSession || isSteppingBack) return;
  try {
    localStorage.removeItem(SESSION_KEY);
    if (window.location.hash) {
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
    }
  } catch { }
}

function backOneStep(fromPopstate = false) {
  const s = getSavedSession();
  if (!s) return;
  const entry = GAME_SESSION_MAP[s.gameId];
  if (!entry) { clearNavSession(); return; }

  isSteppingBack = true;
  try {
    entry.exit();
    if (s.step === 'play' && entry.hasMenu) {
      isSteppingBack = false;
      entry.openMenu();
      if (!fromPopstate && window.location.hash !== `#menu=${s.gameId}`) {
        window.history.replaceState({ gameId: s.gameId, step: 'menu' }, '', `#menu=${s.gameId}`);
      }
    } else {
      isSteppingBack = false;
      clearNavSession();
    }
  } finally {
    isSteppingBack = false;
  }
}

window.addEventListener('popstate', () => {
  const s = getSavedSession();
  if (s) backOneStep(true);
});

const GAME_SESSION_MAP = {
  'cubes-by-sofment': { hasMenu: true, openMenu: openCubesMenu, exit: returnToPortal, startPlay: () => beginGame() },
  'neon-racer': { hasMenu: true, openMenu: openNeonDriftMenu, exit: exitNeonToPortal, startPlay: () => startNeonRace() },
  'space-blast': { hasMenu: true, openMenu: openGalaxyMenu, exit: exitGalaxyToPortal, startPlay: () => startGalaxyMatch() },
  'stack-tower': { hasMenu: false, openMenu: launchStackMaster, exit: exitStackToPortal, startPlay: () => launchStackMaster() },
  'cyber-pong': { hasMenu: false, openMenu: launchCyberPing, exit: exitPingToPortal, startPlay: () => launchCyberPing() },
  'block-blast': { hasMenu: false, openMenu: launchBlockPuzzle, exit: exitBlockToPortal, startPlay: () => launchBlockPuzzle() },
  'snake-clash': { hasMenu: false, openMenu: launchSnakeClash, exit: exitSnakeToPortal, startPlay: () => launchSnakeClash() },
  'pool-8ball': { hasMenu: true, openMenu: openPoolMenu, exit: exitPoolToPortal, startPlay: (o) => startPoolMatch(o?.mode || 'cpu') },
  'ludo-royal': { hasMenu: true, openMenu: openLudoMenu, exit: exitLudoToPortal, startPlay: (o) => startLudoMatch(o?.mode || 'cpu', o?.count || 4) },
  'saap-sidhi': { hasMenu: true, openMenu: openSaapMenu, exit: exitSaapToPortal, startPlay: (o) => startSaapMatch(o?.mode || 'cpu', o?.count || 2) },
  'chess-royal': { hasMenu: true, openMenu: openChessMenu, exit: exitChessToPortal, startPlay: (o) => startChessMatch(o?.mode || 'cpu') },
  'temple-run': { hasMenu: true, openMenu: openTempleMenu, exit: exitTempleToPortal, startPlay: () => startTempleRun() },
  'ragdoll-archers': { hasMenu: true, openMenu: openRagdollMenu, exit: exitRagdollToPortal, startPlay: (o) => startRagdollMatch(o?.mode || 'cpu') },
  'kids-math': {
    hasMenu: true,
    openMenu: openMathMenu,
    exit: exitMathToPortal,
    startPlay: (o) => {
      if (o?.kind) startMathSpecial(o.kind, o);
      else startMathMatch(o?.grade || 'nursery');
    },
  },
  'abcd-kids': {
    hasMenu: true,
    openMenu: openAbcdMenu,
    exit: exitAbcdToPortal,
    startPlay: (o) => startAbcdMatch(o?.mode || 'quiz', o?.grade || 'nursery', o),
  },
  'bloxdhop-io': { hasMenu: true, openMenu: openBloxdMenu, exit: exitBloxdToPortal, startPlay: (o) => startBloxdMatch(o?.stage || 1) },
  'strikezone-fps': { hasMenu: true, openMenu: openFpsMenu, exit: exitFpsToPortal, startPlay: () => startFpsMatch() },
  'words-wonders': { hasMenu: true, openMenu: openWowMenu, exit: exitWowToPortal, startPlay: (o) => startWowMatch(o?.levelIdx || 0, o) },
  'matching-moments': { hasMenu: true, openMenu: openMmMenu, exit: exitMmToPortal, startPlay: (o) => startMmMatch(o?.stage || 1, !!o?.keepScore) },
  'mx-offroad-master': { hasMenu: true, openMenu: openMxMenu, exit: exitMxToPortal, startPlay: (o) => startMxMatch(o?.mode || 'career', o?.stage || 1) },
  'rail-express-3d': { hasMenu: true, openMenu: openRailMenu, exit: exitRailToPortal, startPlay: (o) => startRailMatch(o?.mode || 'career', o?.stage || 1) },
};

initPortal((gameId) => {
  sound.init();
  sound.uiClick();
  const entry = GAME_SESSION_MAP[gameId];
  if (entry) entry.openMenu();
}, showFeedToast);

if (!urlLudoRoom && !urlPoolRoom) {
  const hashMatch = window.location.hash.match(/^#(menu|play)=([a-z0-9-]+)$/);
  if (hashMatch) {
    const [, hashStep, hashGameId] = hashMatch;
    const entry = GAME_SESSION_MAP[hashGameId];
    if (entry) {
      const saved = getSavedSession();
      const opts = saved && saved.gameId === hashGameId ? (saved.opts || {}) : {};
      isRestoringSession = true;
      try {
        entry.openMenu();
        if (hashStep === 'play') {
          entry.startPlay(opts);
        }
      } finally {
        isRestoringSession = false;
      }
    }
  } else {
    localStorage.removeItem(SESSION_KEY);
  }
}

function beginGame() {
  sound.init();
  const g = ensureGameInitialized();
  startScreen.classList.remove('active');
  gameoverScreen.classList.remove('active');
  hud.classList.remove('hidden');
  awaitingFirstClick = true;
  clickStartPrompt.classList.remove('hidden');
  g.startMatch(nameInput.value.trim() || 'Player', selectedSkin, false);
  saveNavSession('cubes-by-sofment', 'play');
}

function handleFirstClickStart(clientX, clientY) {
  if (!awaitingFirstClick || !game) return;
  awaitingFirstClick = false;
  clickStartPrompt.classList.add('hidden');
  if (clientX !== undefined && clientY !== undefined) {
    const angle = Math.atan2(clientY - window.innerHeight / 2, clientX - window.innerWidth / 2);
    game.setPlayerSteer(angle);
  }
  game.resume();
}

clickStartPrompt.addEventListener('mousedown', (e) => {
  e.stopPropagation();
  handleFirstClickStart(e.clientX, e.clientY);
});

clickStartPrompt.addEventListener('touchstart', (e) => {
  e.preventDefault();
  e.stopPropagation();
  const t = e.touches[0];
  handleFirstClickStart(t?.clientX, t?.clientY);
});

playBtn.addEventListener('click', beginGame);
playAgainBtn.addEventListener('click', beginGame);
backMenuBtn.addEventListener('click', () => {
  gameoverScreen.classList.remove('active');
  startScreen.classList.add('active');
});
backPortalBtn.addEventListener('click', returnToPortal);
goPortalBtn.addEventListener('click', returnToPortal);

soundBtn.addEventListener('click', () => {
  const muted = sound.toggleMute();
  soundBtn.textContent = muted ? '🔇' : '🔊';
});

// Mouse Steering & Boost
window.addEventListener('mousemove', (e) => {
  if (poolGame && poolGame.running) {
    poolGame.setAimFromScreen(e.clientX, e.clientY);
  }
  if (pingGame && pingGame.running) {
    pingGame.setPlayerNormX((e.clientX / window.innerWidth) * 2 - 1);
  }
  if (snakeGame && snakeGame.running) {
    snakeGame.setPlayerAngle(Math.atan2(e.clientY - window.innerHeight / 2, e.clientX - window.innerWidth / 2));
  }
  if (galaxyGame && galaxyGame.running) {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    galaxyGame.setTargetFromPointer(nx, ny);
  }
  if (!game || !game.running) return;
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  game.setPlayerSteer(Math.atan2(e.clientY - cy, e.clientX - cx));
});

window.addEventListener('mousedown', (e) => {
  if (snakeGame && snakeGame.running && e.button === 0 && e.target.tagName !== 'BUTTON') {
    snakeGame.setPlayerBoost(true);
  }
  if (game && game.running && e.button === 0 && e.target.tagName !== 'BUTTON') {
    game.setPlayerBoost(true);
  }
});
window.addEventListener('mouseup', () => {
  if (snakeGame) snakeGame.setPlayerBoost(false);
  if (game) game.setPlayerBoost(false);
});

window.addEventListener('keydown', (e) => {
  if (wowGame && !wowScreen.classList.contains('hidden') && !wowGameover.classList.contains('active')) {
    if (/^Key[A-Z]$/.test(e.code)) wowGame.selectLetterChar(e.code.slice(3));
    if (e.code === 'Backspace') { e.preventDefault(); wowGame.popLastLetter(); }
    if (e.code === 'Enter') { e.preventDefault(); wowGame.submitWord(); }
  }
  if (fpsGame && fpsGame.running) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') fpsGame.setMoveInput('f', true);
    if (e.code === 'KeyS' || e.code === 'ArrowDown') fpsGame.setMoveInput('b', true);
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') fpsGame.setMoveInput('l', true);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') fpsGame.setMoveInput('r', true);
    if (e.code === 'KeyR') fpsGame.reload();
    if (e.code === 'Space') { e.preventDefault(); fpsGame.jump(); }
  }
  if (bloxdGame && bloxdGame.running) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') bloxdGame.setMoveInput('f', true);
    if (e.code === 'KeyS' || e.code === 'ArrowDown') bloxdGame.setMoveInput('b', true);
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') bloxdGame.setMoveInput('l', true);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') bloxdGame.setMoveInput('r', true);
    if (e.code === 'Space') { e.preventDefault(); bloxdGame.setMoveInput('jump', true); }
  }
  if (templeGame && templeGame.running) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') templeGame.moveLane(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') templeGame.moveLane(1);
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); templeGame.jump(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); templeGame.slide(); }
  }
  if (e.code === 'Space' && poolGame && poolGame.running) {
    e.preventDefault();
    if (!e.repeat) poolGame.startCharge();
  }
  if (e.code === 'Space' && stackGame && stackGame.running) {
    e.preventDefault();
    stackGame.dropBlock();
  }
  if (e.code === 'Space' && snakeGame && snakeGame.running) {
    e.preventDefault();
    snakeGame.setPlayerBoost(true);
  }
  if (e.code === 'Space' && game && game.running) {
    e.preventDefault();
    game.setPlayerBoost(true);
  }
  if (neonGame && neonGame.running) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') ndKeys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') ndKeys.right = true;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      neonGame.setBoost(true);
    }
    neonGame.setSteer((ndKeys.right ? 1 : 0) - (ndKeys.left ? 1 : 0));
  }
  if (galaxyGame && galaxyGame.running) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') gsKeys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') gsKeys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') gsKeys.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') gsKeys.down = true;
    galaxyGame.setInput((gsKeys.right ? 1 : 0) - (gsKeys.left ? 1 : 0), (gsKeys.down ? 1 : 0) - (gsKeys.up ? 1 : 0));
  }
});
window.addEventListener('keyup', (e) => {
  if (fpsGame) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') fpsGame.setMoveInput('f', false);
    if (e.code === 'KeyS' || e.code === 'ArrowDown') fpsGame.setMoveInput('b', false);
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') fpsGame.setMoveInput('l', false);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') fpsGame.setMoveInput('r', false);
  }
  if (bloxdGame) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') bloxdGame.setMoveInput('f', false);
    if (e.code === 'KeyS' || e.code === 'ArrowDown') bloxdGame.setMoveInput('b', false);
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') bloxdGame.setMoveInput('l', false);
    if (e.code === 'KeyD' || e.code === 'ArrowRight') bloxdGame.setMoveInput('r', false);
    if (e.code === 'Space') bloxdGame.setMoveInput('jump', false);
  }
  if (e.code === 'Space' && poolGame && poolGame.running) poolGame.releaseShot();
  if (e.code === 'Space' && snakeGame) snakeGame.setPlayerBoost(false);
  if (e.code === 'Space' && game) game.setPlayerBoost(false);
  if (neonGame) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') ndKeys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') ndKeys.right = false;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') neonGame.setBoost(false);
    neonGame.setSteer((ndKeys.right ? 1 : 0) - (ndKeys.left ? 1 : 0));
  }
  if (galaxyGame) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') gsKeys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') gsKeys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') gsKeys.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') gsKeys.down = false;
    galaxyGame.setInput((gsKeys.right ? 1 : 0) - (gsKeys.left ? 1 : 0), (gsKeys.down ? 1 : 0) - (gsKeys.up ? 1 : 0));
  }
});

// Touch Steering & Mobile Boost
window.addEventListener('touchmove', (e) => {
  if (poolGame && poolGame.running && e.touches.length > 0) {
    poolGame.setAimFromScreen(e.touches[0].clientX, e.touches[0].clientY);
    return;
  }
  if (pingGame && pingGame.running && e.touches.length > 0) {
    pingGame.setPlayerNormX((e.touches[0].clientX / window.innerWidth) * 2 - 1);
    return;
  }
  if (snakeGame && snakeGame.running && e.touches.length > 0) {
    const t = e.touches[0];
    snakeGame.setPlayerAngle(Math.atan2(t.clientY - window.innerHeight / 2, t.clientX - window.innerWidth / 2));
    return;
  }
  if (galaxyGame && galaxyGame.running && e.touches.length > 0) {
    const nx = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
    const ny = (e.touches[0].clientY / window.innerHeight) * 2 - 1;
    galaxyGame.setTargetFromPointer(nx, ny);
    return;
  }
  if (neonGame && neonGame.running && e.touches.length > 0) {
    const normX = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
    neonGame.setTargetXFromNorm(normX);
    return;
  }
  if (!game || !game.running || e.touches.length === 0) return;
  const t = e.touches[0];
  game.setPlayerSteer(Math.atan2(t.clientY - window.innerHeight / 2, t.clientX - window.innerWidth / 2));
}, { passive: true });

mobileBoostBtn.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (game) game.setPlayerBoost(true);
});
mobileBoostBtn.addEventListener('touchend', () => {
  if (game) game.setPlayerBoost(false);
});
