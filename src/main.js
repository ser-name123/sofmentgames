import './style.css';
import { ARENA_HALF_SIZE, POWERUP_TYPES, SKINS } from './constants.js';
import { CubesGame } from './game.js';
import { NeonDriftGame } from './games/neonDrift.js';
import { GalaxyStrikerGame } from './games/galaxyStriker.js';
import { StackMasterGame } from './games/stackMaster.js';
import { CyberPingGame } from './games/cyberPing.js';
import { BlockPuzzleGame } from './games/blockPuzzle.js';
import { SnakeClashGame } from './games/snakeClash.js';
import { Pool8BallGame } from './games/pool8Ball.js';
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
}

function startNeonRace() {
  sound.init();
  neonMenu.classList.remove('active');
  neonGameover.classList.remove('active');
  neonHud.classList.remove('hidden');
  neonGame.startRace();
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
}

document.getElementById('neon-play-btn').addEventListener('click', startNeonRace);
document.getElementById('neon-retry-btn').addEventListener('click', startNeonRace);
document.getElementById('neon-back-portal').addEventListener('click', exitNeonToPortal);
document.getElementById('neon-go-portal').addEventListener('click', exitNeonToPortal);
document.getElementById('nd-exit-btn').addEventListener('click', exitNeonToPortal);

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
}

function startGalaxyMatch() {
  sound.init();
  galaxyMenu.classList.remove('active');
  galaxyGameover.classList.remove('active');
  galaxyHud.classList.remove('hidden');
  galaxyGame.startMatch();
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
}

document.getElementById('galaxy-play-btn').addEventListener('click', startGalaxyMatch);
document.getElementById('galaxy-retry-btn').addEventListener('click', startGalaxyMatch);
document.getElementById('galaxy-back-portal').addEventListener('click', exitGalaxyToPortal);
document.getElementById('galaxy-go-portal').addEventListener('click', exitGalaxyToPortal);
document.getElementById('gs-exit-btn').addEventListener('click', exitGalaxyToPortal);

// ==================== STACK MASTER ====================
const stackContainer = document.getElementById('stack-container');
const stackHud = document.getElementById('stack-hud');
const stackGameover = document.getElementById('stack-gameover');

function launchStackMaster() {
  sound.init();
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
}

document.getElementById('cp-retry-btn').addEventListener('click', launchCyberPing);
document.getElementById('cp-exit-btn').addEventListener('click', exitPingToPortal);
document.getElementById('cp-go-portal').addEventListener('click', exitPingToPortal);

// ==================== BLOCK PUZZLE PRO ====================
const blockScreen = document.getElementById('block-screen');
const blockGameover = document.getElementById('block-gameover');

function launchBlockPuzzle() {
  sound.init();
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
let poolMode = 'cpu';

function openPoolMenu() {
  portalScreen.classList.add('hidden');
  poolContainer.classList.remove('hidden');
  poolGameover.classList.remove('active');
  poolHud.classList.add('hidden');
  if (!poolGame) {
    poolGame = new Pool8BallGame(poolContainer, {
      onNotice: (msg) => showFeedToast(msg),
      onHudUpdate: (s) => {
        const turnEl = document.getElementById('pl-turn');
        if (s.mode === 'pvp') {
          turnEl.textContent = s.turn === 'player' ? 'PLAYER 1' : 'PLAYER 2';
        } else {
          turnEl.textContent = s.turn === 'player' ? 'YOUR TURN' : 'CPU TURN';
        }
        turnEl.style.color = s.turn === 'player' ? '#10b981' : '#fbbf24';
        document.getElementById('pl-p2-label').textContent = s.mode === 'pvp' ? 'P2' : 'CPU';
        const grpEl = document.getElementById('pl-group');
        grpEl.textContent = s.playerGroup === 'solids' ? 'SOLIDS (1–7)' : (s.playerGroup === 'stripes' ? 'STRIPES (9–15)' : 'OPEN TABLE');
        document.getElementById('pl-p-pot').textContent = `${s.playerPotted}/7`;
        document.getElementById('pl-c-pot').textContent = `${s.cpuPotted}/7`;
        document.getElementById('pl-pow-pct').textContent = `${s.power}%`;
        document.getElementById('pl-pow-fill').style.width = `${s.power}%`;
      },
      onGameOver: (s) => {
        poolHud.classList.add('hidden');
        poolGameover.classList.add('active');
        const t = document.getElementById('pl-go-title');
        if (s.mode === 'pvp') {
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
}

function startPoolMatch(mode) {
  sound.init();
  poolMode = mode;
  poolMenu.classList.remove('active');
  poolGameover.classList.remove('active');
  poolHud.classList.remove('hidden');
  poolGame.startMatch(mode);
}

function exitPoolToPortal() {
  if (poolGame) { poolGame.destroy(); poolGame = null; }
  poolMenu.classList.remove('active');
  poolContainer.classList.add('hidden');
  poolHud.classList.add('hidden');
  poolGameover.classList.remove('active');
  portalScreen.classList.remove('hidden');
}

poolContainer.addEventListener('mousedown', (e) => { if (e.button === 0 && poolGame && poolGame.running) poolGame.startCharge(); });
window.addEventListener('mouseup', () => { if (poolGame && poolGame.running) poolGame.releaseShot(); });
poolContainer.addEventListener('touchstart', (e) => { e.preventDefault(); if (poolGame && poolGame.running) poolGame.startCharge(); });
window.addEventListener('touchend', () => { if (poolGame && poolGame.running) poolGame.releaseShot(); });
document.getElementById('pool-1p-btn').addEventListener('click', () => startPoolMatch('cpu'));
document.getElementById('pool-2p-btn').addEventListener('click', () => startPoolMatch('pvp'));
document.getElementById('pool-back-portal').addEventListener('click', exitPoolToPortal);
document.getElementById('pl-retry-btn').addEventListener('click', () => startPoolMatch(poolMode));
document.getElementById('pl-exit-btn').addEventListener('click', exitPoolToPortal);
document.getElementById('pl-go-portal').addEventListener('click', exitPoolToPortal);
document.getElementById('pl-rules-btn').addEventListener('click', () => document.getElementById('pool-rules-modal').classList.add('active'));
document.getElementById('pl-rules-close').addEventListener('click', () => document.getElementById('pool-rules-modal').classList.remove('active'));

initPortal((gameId) => {
  sound.init();
  sound.uiClick();
  if (gameId === 'cubes-by-sofment') {
    openCubesMenu();
  } else if (gameId === 'neon-racer') {
    openNeonDriftMenu();
  } else if (gameId === 'space-blast') {
    openGalaxyMenu();
  } else if (gameId === 'stack-tower') {
    launchStackMaster();
  } else if (gameId === 'cyber-pong') {
    launchCyberPing();
  } else if (gameId === 'block-blast') {
    launchBlockPuzzle();
  } else if (gameId === 'snake-clash') {
    launchSnakeClash();
  } else if (gameId === 'pool-8ball') {
    openPoolMenu();
  }
}, showFeedToast);

function beginGame() {
  sound.init();
  const g = ensureGameInitialized();
  startScreen.classList.remove('active');
  gameoverScreen.classList.remove('active');
  hud.classList.remove('hidden');
  awaitingFirstClick = true;
  clickStartPrompt.classList.remove('hidden');
  g.startMatch(nameInput.value.trim() || 'Player', selectedSkin, false);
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
