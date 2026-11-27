export const ARENA_HALF_SIZE = 140; // 280 x 280 3D arena
export const INITIAL_LOOSE_CUBES = 180;
export const MAX_LOOSE_CUBES = 220;
export const BOT_COUNT = 14;
export const POWERUP_COUNT = 12;

export const BASE_SPEED = 9.5;
export const BOOST_SPEED = 16.5;
export const TURN_SPEED = 4.8;

export const CUBE_STYLES = {
  2: { bg: '#f1e7db', fg: '#1e293b', border: '#cbbba8' },
  4: { bg: '#ead8be', fg: '#1e293b', border: '#bfa888' },
  8: { bg: '#f2b179', fg: '#ffffff', border: '#e09658' },
  16: { bg: '#f59563', fg: '#ffffff', border: '#e07a45' },
  32: { bg: '#f67c5f', fg: '#ffffff', border: '#df5c3f' },
  64: { bg: '#f65e3b', fg: '#ffffff', border: '#d83f1d' },
  128: { bg: '#edcf72', fg: '#ffffff', border: '#dbb44a' },
  256: { bg: '#edcc61', fg: '#ffffff', border: '#d9b13a' },
  512: { bg: '#edc850', fg: '#ffffff', border: '#d4aa28' },
  1024: { bg: '#edc53f', fg: '#ffffff', border: '#cfa418' },
  2048: { bg: '#edc22e', fg: '#ffffff', border: '#c99c0c' },
  4096: { bg: '#3b82f6', fg: '#ffffff', border: '#1d4ed8' },
  8192: { bg: '#8b5cf6', fg: '#ffffff', border: '#6d28d9' },
  16384: { bg: '#ec4899', fg: '#ffffff', border: '#be185d' },
  32768: { bg: '#10b981', fg: '#ffffff', border: '#047857' },
  65536: { bg: '#0f172a', fg: '#fde047', border: '#334155' },
};

export function getCubeStyle(value) {
  if (CUBE_STYLES[value]) return CUBE_STYLES[value];
  return CUBE_STYLES[65536];
}

/**
 * Logarithmic visual size so higher-value cubes feel noticeably larger
 * without breaking arena proportions.
 */
export function getCubeSize(value) {
  const power = Math.max(1, Math.round(Math.log2(value)));
  return 1.55 + (power - 1) * 0.24;
}

export const SKINS = [
  { id: 'cobalt', name: 'Cobalt', color: '#3b82f6' },
  { id: 'crimson', name: 'Crimson', color: '#ef4444' },
  { id: 'emerald', name: 'Emerald', color: '#10b981' },
  { id: 'amber', name: 'Amber', color: '#f59e0b' },
  { id: 'violet', name: 'Violet', color: '#8b5cf6' },
  { id: 'pink', name: 'Neon Pink', color: '#ec4899' },
];

export const BOT_NAMES = [
  'CubeKing', 'Aarav', 'Zara2048', 'PixelRex', 'TurboCube',
  'NeonByte', 'Rohan_OP', 'BlockBuster', 'Vortex', 'KaranX',
  'Shadow', 'Mighty2', 'Nova', 'ApexCube', 'Blaze',
  'GigaBlock', 'Luna', 'Striker', 'Hyper2048', 'Titan',
];

export const POWERUP_TYPES = {
  double: { label: '✖️2 Cube Power', badge: '2X', color: 0xa855f7, duration: 10, isNegative: false },
  speed: { label: '⚡ Turbo Boost', badge: '⚡', color: 0xf59e0b, duration: 8, isNegative: false },
  magnet: { label: '🧲 Magnet', badge: '🧲', color: 0x3b82f6, duration: 10, isNegative: false },
  shield: { label: '🛡️ Shield', badge: '🛡️', color: 0x10b981, duration: 10, isNegative: false },
  shrink: { label: '➗2 Power Minus!', badge: '÷2', color: 0xef4444, duration: 0, isNegative: true },
  slow: { label: '🐌 Slow Trap!', badge: '🐌', color: 0xf97316, duration: 6, isNegative: true },
};
