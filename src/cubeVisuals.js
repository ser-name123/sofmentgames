import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getCubeStyle } from './constants.js';

const materialCache = new Map();
// Smooth 3D chamfered/rounded cube geometry
const sharedCubeGeometry = new RoundedBoxGeometry(1, 1, 1, 5, 0.15);
const sharedEdgeGeometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01), 25);

let sharedBumpTexture = null;
let sharedRoughnessTexture = null;

function getBumpAndRoughnessMaps() {
  if (sharedBumpTexture && sharedRoughnessTexture) {
    return { bumpMap: sharedBumpTexture, roughnessMap: sharedRoughnessTexture };
  }

  const size = 512;
  // Bump map: raised outer frame, recessed inner panel
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#ffffff';
  bCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.beginPath();
  bCtx.roundRect(36, 36, size - 72, size - 72, 56);
  bCtx.fill();

  // Roughness map: metallic frame (smooth), glossy inner glass
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#555555';
  rCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#222222';
  rCtx.beginPath();
  rCtx.roundRect(36, 36, size - 72, size - 72, 56);
  rCtx.fill();

  sharedBumpTexture = new THREE.CanvasTexture(bumpCanvas);
  sharedRoughnessTexture = new THREE.CanvasTexture(roughCanvas);
  return { bumpMap: sharedBumpTexture, roughnessMap: sharedRoughnessTexture };
}

function shadeHex(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + percent));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + percent));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + percent));
  return `rgb(${r}, ${g}, ${b})`;
}

function createCubeTexture(value, trimColor = null) {
  const style = getCubeStyle(value);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // 1. Brushed metallic / skin outer frame gradient
  const baseTrim = trimColor || style.border;
  const frameGrad = ctx.createLinearGradient(0, 0, size, size);
  frameGrad.addColorStop(0, shadeHex(baseTrim, 38));
  frameGrad.addColorStop(0.5, baseTrim);
  frameGrad.addColorStop(1, shadeHex(baseTrim, -40));
  ctx.fillStyle = frameGrad;
  ctx.fillRect(0, 0, size, size);

  // Corner tech accents
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  const cSize = 26;
  ctx.fillRect(10, 10, cSize, 6);
  ctx.fillRect(10, 10, 6, cSize);
  ctx.fillRect(size - 10 - cSize, 10, cSize, 6);
  ctx.fillRect(size - 16, 10, 6, cSize);
  ctx.fillRect(10, size - 16, cSize, 6);
  ctx.fillRect(10, size - 10 - cSize, 6, cSize);
  ctx.fillRect(size - 10 - cSize, size - 16, cSize, 6);
  ctx.fillRect(size - 16, size - 10 - cSize, 6, cSize);

  // 2. Deep recessed inner bezel
  const pad = 38;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.beginPath();
  ctx.roundRect(pad - 6, pad - 6, size - (pad - 6) * 2, size - (pad - 6) * 2, 62);
  ctx.fill();

  // 3. Rich jewel-like radial inner face gradient
  const faceGrad = ctx.createRadialGradient(
    size * 0.34, size * 0.28, 16,
    size * 0.5, size * 0.5, size * 0.68
  );
  faceGrad.addColorStop(0, shadeHex(style.bg, 30));
  faceGrad.addColorStop(0.65, style.bg);
  faceGrad.addColorStop(1, shadeHex(style.bg, -24));
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, 54);
  ctx.fill();

  // 4. Crisp neon/glass inner rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(pad + 6, pad + 6, size - (pad + 6) * 2, size - (pad + 6) * 2, 48);
  ctx.stroke();

  // 5. Diagonal glass reflection sheen (subtle so numbers stay crisp)
  const glossGrad = ctx.createLinearGradient(0, pad, size * 0.6, size * 0.55);
  glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
  glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = glossGrad;
  ctx.beginPath();
  ctx.roundRect(pad + 12, pad + 10, size - (pad + 12) * 2, size * 0.38, 40);
  ctx.fill();

  // 6. Bold high-contrast typography with crisp outline
  const text = String(value);
  let fontSize = 270;
  if (text.length === 2) fontSize = 220;
  else if (text.length === 3) fontSize = 172;
  else if (text.length === 4) fontSize = 134;
  else if (text.length >= 5) fontSize = 104;

  ctx.font = `700 ${fontSize}px Fredoka, Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Contrasting outline so numbers stay razor-sharp at any angle/distance
  const isDarkText = style.fg === '#1e293b';
  ctx.lineJoin = 'round';
  ctx.lineWidth = isDarkText ? 8 : 14;
  ctx.strokeStyle = isDarkText ? 'rgba(255, 255, 255, 0.55)' : 'rgba(15, 23, 42, 0.42)';
  ctx.strokeText(text, size / 2, size / 2 + 6);

  ctx.fillStyle = style.fg;
  ctx.fillText(text, size / 2, size / 2 + 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function getCubeMaterial(value, trimColor = null) {
  const key = `${value}_${trimColor || 'default'}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const style = getCubeStyle(value);
  const texture = createCubeTexture(value, trimColor);
  const { bumpMap, roughnessMap } = getBumpAndRoughnessMaps();
  const isHighTier = value >= 256;

  const mat = new THREE.MeshPhysicalMaterial({
    map: texture,
    bumpMap,
    bumpScale: 0.035,
    roughnessMap,
    roughness: isHighTier ? 0.24 : 0.36,
    metalness: isHighTier ? 0.22 : 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.26,
    reflectivity: 0.65,
    emissive: isHighTier ? new THREE.Color(style.bg) : new THREE.Color(0x000000),
    emissiveIntensity: isHighTier ? 0.16 : 0,
  });
  materialCache.set(key, mat);
  return mat;
}

export function createCubeMesh(value, trimColor = null) {
  const mesh = new THREE.Mesh(sharedCubeGeometry, getCubeMaterial(value, trimColor));
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  // Sleek subtle 3D wireframe edge highlight for high-tech depth
  const edgeMat = new THREE.LineBasicMaterial({
    color: trimColor || 0xffffff,
    transparent: true,
    opacity: trimColor ? 0.45 : 0.2,
  });
  const edges = new THREE.LineSegments(sharedEdgeGeometry, edgeMat);
  mesh.add(edges);

  return mesh;
}

export function createGroundRing(colorHex) {
  const geo = new THREE.RingGeometry(0.75, 1.0, 32);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  return ring;
}

export function createNameplateSprite(name, isPlayer = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isPlayer ? 'rgba(37, 99, 235, 0.88)' : 'rgba(15, 23, 42, 0.75)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 40, 20);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.4, 1.35, 1);
  return sprite;
}
