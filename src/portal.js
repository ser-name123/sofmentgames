export const PORTAL_GAMES = [
  {
    id: 'cubes-by-sofment',
    title: 'Cubes by Sofment',
    category: '.io',
    tags: ['3D Arena', '2048', '14 AI Bots'],
    playable: true,
    featured: true,
    accent: '#ff5a36',
    cover: '/covers/cubes.jpg',
    desc: 'Collect numbered 3D cubes, trigger cascading 2048 merges, grab 2X & Shield powers, and dominate the arena!',
  },
  {
    id: 'neon-racer',
    title: 'Neon Drift 3D',
    category: 'Racing',
    tags: ['Racing', '3D Cyber'],
    playable: true,
    accent: '#ffb800',
    cover: '/covers/neon-drift.jpg',
  },
  {
    id: 'stack-tower',
    title: 'Stack Master',
    category: 'Arcade',
    tags: ['Arcade', 'Precision'],
    playable: true,
    accent: '#10b981',
    cover: '/covers/stack-master.jpg',
  },
  {
    id: 'space-blast',
    title: 'Galaxy Striker',
    category: 'Action',
    tags: ['Action', 'Shooter'],
    playable: true,
    accent: '#f43f5e',
    cover: '/covers/galaxy-striker.jpg',
  },
  {
    id: 'block-blast',
    title: 'Block Puzzle Pro',
    category: 'Puzzle',
    tags: ['Puzzle', 'Strategy'],
    playable: true,
    accent: '#a855f7',
    cover: '/covers/block-puzzle.jpg',
  },
  {
    id: 'snake-clash',
    title: 'Snake Clash.io',
    category: '.io',
    tags: ['.io', 'Arena'],
    playable: true,
    accent: '#38bdf8',
    cover: '/covers/snake-clash.jpg',
  },
  {
    id: 'cyber-pong',
    title: 'Cyber Ping 3D',
    category: 'Arcade',
    tags: ['Arcade', '1v1'],
    playable: true,
    accent: '#00f5d4',
    cover: '/covers/cyber-pong.jpg',
  },
  {
    id: 'pool-8ball',
    title: '8 Ball Pool 3D',
    category: 'Arcade',
    tags: ['3D Billiards', 'Online 2P'],
    playable: true,
    accent: '#10b981',
    cover: '/covers/pool-8ball.jpg',
  },
  {
    id: 'ludo-royal',
    title: 'Ludo Royal',
    category: 'Puzzle',
    tags: ['Board', 'vs CPU & Friends'],
    playable: true,
    accent: '#fbbf24',
    cover: '/covers/ludo-royal.jpg',
  },
  {
    id: 'saap-sidhi',
    title: 'Saap Sidhi Royal',
    category: 'Puzzle',
    tags: ['Snakes & Ladders', '1-100'],
    playable: true,
    accent: '#22c55e',
    cover: '/covers/saap-sidhi.jpg',
  },
  {
    id: 'chess-royal',
    title: 'Chess Royal',
    category: 'Puzzle',
    tags: ['Strategy', 'vs CPU & 2P'],
    playable: true,
    accent: '#f59e0b',
    cover: '/covers/chess-royal.jpg',
  },
  {
    id: 'temple-run',
    title: 'Temple Runner 3D',
    category: 'Action',
    tags: ['3D Endless', 'Runner'],
    playable: true,
    accent: '#fb923c',
    cover: '/covers/temple-run.jpg',
  },
  {
    id: 'ragdoll-archers',
    title: 'Ragdoll Archers',
    category: 'Action',
    tags: ['Physics Bow', 'vs CPU & 2P'],
    playable: true,
    accent: '#ef4444',
    cover: '/covers/ragdoll-archers.svg',
  },
  {
    id: 'kids-math',
    title: 'Math Pop Kids',
    category: 'Puzzle',
    tags: ['Kids Learning', '+ - × ÷'],
    playable: true,
    accent: '#38bdf8',
    cover: '/covers/kids-math.svg',
  },
  {
    id: 'abcd-kids',
    title: 'ABCD Phonics Kids',
    category: 'Puzzle',
    tags: ['Kids A–Z', 'Voice & Quiz'],
    playable: true,
    accent: '#ec4899',
    cover: '/covers/abcd-kids.svg',
  },
  {
    id: 'bloxdhop-io',
    title: 'BloxdHop.io',
    category: '.io',
    tags: ['3D Voxel', 'Parkour'],
    playable: true,
    accent: '#38bdf8',
    cover: '/covers/bloxdhop.svg',
  },
  {
    id: 'strikezone-fps',
    title: 'StrikeZone 3D FPS',
    category: 'Action',
    tags: ['3D Shooter', 'Tactical Arena'],
    playable: true,
    accent: '#f97316',
    cover: '/covers/strikezone-fps.svg',
  },
  {
    id: 'words-wonders',
    title: 'Words of Wonders',
    category: 'Puzzle',
    tags: ['Crossword', 'Word Wheel'],
    playable: true,
    accent: '#14b8a6',
    cover: '/covers/words-wonders.svg',
  },
  {
    id: 'matching-moments',
    title: 'Matching Moments',
    category: 'Puzzle',
    tags: ['3D Memory', 'Card Pairs'],
    playable: true,
    accent: '#a855f7',
    cover: '/covers/matching-moments.svg',
  },
  {
    id: 'mx-offroad-master',
    title: 'MX OffRoad Master',
    category: 'Racing',
    tags: ['3D Dirtbike', 'Stunts & Flips'],
    playable: true,
    accent: '#f97316',
    cover: '/covers/mx-offroad-master.jpg',
  },
  {
    id: 'rail-express-3d',
    title: 'Rail Express 3D',
    category: 'Racing',
    tags: ['3D Train', 'Track Switch'],
    playable: true,
    accent: '#ef4444',
    cover: '/covers/rail-express-3d.jpg',
  },
];

export const PORTAL_CATEGORIES = [
  { id: 'all', label: 'All Games' },
  { id: '.io', label: '.io Arena' },
  { id: 'Puzzle', label: 'Puzzle' },
  { id: 'Arcade', label: 'Arcade' },
  { id: 'Action', label: 'Action' },
  { id: 'Racing', label: 'Racing' },
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Shuffle all games on every page refresh
const SHUFFLED_GAMES = shuffleArray(PORTAL_GAMES);

export function initPortal(onLaunchGame, onNotify) {
  const catEl = document.getElementById('portal-categories');
  const searchInput = document.getElementById('portal-search');
  const searchClear = document.getElementById('portal-search-clear');
  const countEl = document.getElementById('portal-count');
  const gridEl = document.getElementById('portal-grid');
  const mainEl = document.querySelector('.portal-main');
  const mobileNavBtns = document.querySelectorAll('#mobile-bottom-nav .mobile-nav-btn');

  let activeCategory = 'all';
  let searchQuery = '';

  function syncBottomNav() {
    mobileNavBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cat === activeCategory);
    });
  }

  function setCategory(catId) {
    activeCategory = catId;
    renderCategories();
    syncBottomNav();
    renderGames();
    if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCategories() {
    catEl.innerHTML = '';
    for (const cat of PORTAL_CATEGORIES) {
      const btn = document.createElement('button');
      btn.className = `pill-btn ${activeCategory === cat.id ? 'active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => setCategory(cat.id));
      catEl.appendChild(btn);
    }
  }

  mobileNavBtns.forEach((btn) => {
    btn.addEventListener('click', () => setCategory(btn.dataset.cat));
  });

  function handleCardClick(game) {
    if (game.playable) {
      onLaunchGame(game.id);
    } else {
      onNotify(`🚧 ${game.title} — Coming Soon! Abhi Cubes by Sofment khelein.`);
    }
  }

  function renderGames() {
    const filtered = SHUFFLED_GAMES.filter((g) => {
      const matchCat = activeCategory === 'all' || g.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });

    countEl.textContent = `${filtered.length} Game${filtered.length === 1 ? '' : 's'}`;
    gridEl.innerHTML = '';

    if (filtered.length === 0) {
      gridEl.innerHTML = `<div class="empty-state">Koi game nahi mila "${searchQuery}" ke liye.</div>`;
      return;
    }

    for (const g of filtered) {
      const card = document.createElement('div');
      card.className = `bento-card ${g.playable ? 'playable' : 'locked'}`;
      card.style.setProperty('--accent', g.accent);

      card.innerHTML = `
        <img class="card-cover-img" src="${g.cover}" alt="${g.title}" />
        <div class="card-scrim"></div>
        <div class="bento-top-row">
          <span class="bento-badge ${g.playable ? 'live' : 'soon'}">
            ${g.playable ? '<span class="pulse-dot"></span> PLAY NOW' : 'COMING SOON'}
          </span>
        </div>
        <div class="bento-card-footer">
          <div class="bento-title">${g.title}</div>
          <div class="bento-sub">${g.tags.join(' • ')}</div>
        </div>
      `;

      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });

      card.addEventListener('click', () => handleCardClick(g));
      gridEl.appendChild(card);
    }
  }

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchClear) searchClear.classList.toggle('hidden', !searchQuery);
    renderGames();
  });

  if (searchClear) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      searchClear.classList.add('hidden');
      renderGames();
      searchInput.focus();
    });
  }

  renderCategories();
  syncBottomNav();
  renderGames();
  initTrafficCounter();
}

async function initTrafficCounter() {
  const el = document.getElementById('portal-visitors');
  if (!el) return;
  const countedKey = 'sofment_session_counted';
  const localKey = 'sofment_local_visits';
  const isNewSession = !sessionStorage.getItem(countedKey);

  try {
    const endpoint = isNewSession
      ? 'https://abacus.jasoncameron.dev/hit/games-sofment-in/visitors'
      : 'https://abacus.jasoncameron.dev/get/games-sofment-in/visitors';
    const res = await fetch(endpoint, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (typeof data?.value === 'number') {
        sessionStorage.setItem(countedKey, '1');
        localStorage.setItem(localKey, String(data.value));
        el.textContent = data.value.toLocaleString();
        return;
      }
    }
  } catch { /* fallback to local count */ }

  let localCount = Number(localStorage.getItem(localKey) || 0);
  if (isNewSession || localCount === 0) {
    localCount += 1;
    localStorage.setItem(localKey, String(localCount));
    sessionStorage.setItem(countedKey, '1');
  }
  el.textContent = localCount.toLocaleString();
}
