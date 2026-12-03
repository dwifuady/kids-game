import * as THREE from 'three';
import { markTextureShared } from './dispose';

const studTextureCache = new Map<string, THREE.CanvasTexture>();
const badgeTextureCache = new Map<string, THREE.CanvasTexture>();

function shadeColor(hex: string, percent: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round(2.55 * percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(2.55 * percent)));
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(2.55 * percent)));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Generates classic Roblox plastic stud texture tileable across any block (cached & shared).
 */
export function createStudTexture(hexColor: string, repeatX = 1, repeatZ = 1): THREE.CanvasTexture {
  const key = `${hexColor}_${repeatX}_${repeatZ}`;
  const cached = studTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = shadeColor(hexColor, -10);
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const centers = [32, 96];
  for (const cx of centers) {
    for (const cy of centers) {
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, 18, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, -18);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, 8);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, 13, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, 14);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(hexColor, 5);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatZ);
  texture.anisotropy = 2;
  markTextureShared(texture);

  studTextureCache.set(key, texture);
  return texture;
}

/**
 * Generates crisp, bold, kid-readable Roblox letter/syllable tile top surface.
 * Uses 256x256 (4x less GPU VRAM than 512x512 while staying super sharp!).
 */
export function createLetterTileTexture(
  label: string,
  bgColor: string,
  state: 'idle' | 'correct' | 'wrong' = 'idle',
): THREE.CanvasTexture {
  const key = `tile_${label}_${bgColor}_${state}`;
  const cached = badgeTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const frameColor = state === 'correct' ? '#2ECC71' : state === 'wrong' ? '#95A5A6' : bgColor;

  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, size, size);

  const studPos = [21, size - 21];
  for (const sx of studPos) {
    for (const sy of studPos) {
      ctx.beginPath();
      ctx.arc(sx + 1, sy + 1.5, 10, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(frameColor, -20);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(frameColor, 16);
      ctx.fill();
    }
  }

  const pad = 27;
  const r = 23;
  ctx.fillStyle = state === 'correct' ? '#EAFFF2' : '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, r);
  ctx.fill();

  ctx.strokeStyle = shadeColor(frameColor, -12);
  ctx.lineWidth = 5;
  ctx.stroke();

  const fontSize = label.length === 1 ? 130 : label.length === 2 ? 100 : 75;
  ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", "Comic Sans MS", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillText(label, size / 2 + 2.5, size / 2 + 6);

  ctx.fillStyle = state === 'correct' ? '#1E8449' : state === 'wrong' ? '#7F8C8D' : '#1E293B';
  ctx.fillText(label, size / 2, size / 2 + 2);

  if (state === 'correct') {
    ctx.font = '36px sans-serif';
    ctx.fillText('⭐', size - 54, 56);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  markTextureShared(texture);
  badgeTextureCache.set(key, texture);
  return texture;
}

/**
 * Generates classic Roblox spawn/checkpoint pad decal (cached & shared).
 */
export function createCheckpointTexture(stepNumber: number, active: boolean): THREE.CanvasTexture {
  const key = `cp_${stepNumber}_${active ? '1' : '0'}`;
  const cached = badgeTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = active ? '#2ECC71' : '#3B82F6';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 8;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 84px "Fredoka", "Nunito", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(active ? '★' : String(stepNumber), size / 2, size / 2 + 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  markTextureShared(texture);
  badgeTextureCache.set(key, texture);
  return texture;
}

/**
 * Generates a cheerful 3D billboard sign for each reading checkpoint (cached & shared).
 */
export function createCheckpointSignTexture(
  emoji: string,
  topText: string,
  accentColor: string,
): THREE.CanvasTexture {
  const key = `sign_${emoji}_${topText}_${accentColor}`;
  const cached = badgeTextureCache.get(key);
  if (cached) return cached;

  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(11, 11, w - 22, h - 22, 17);
  ctx.fill();

  ctx.font = '80px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, w / 2, 74);

  ctx.fillStyle = '#1E293B';
  ctx.font = '900 34px "Fredoka", "Nunito", sans-serif';
  ctx.fillText(topText, w / 2, 150);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  markTextureShared(texture);
  badgeTextureCache.set(key, texture);
  return texture;
}

/**
 * Generates a friendly smiling Roblox avatar face texture (cached by skin color).
 */
export function createAvatarFaceTexture(skinColor: string): THREE.CanvasTexture {
  const key = `face_${skinColor}`;
  const cached = badgeTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 118, 140, 0.45)';
  ctx.beginPath();
  ctx.ellipse(31, 76, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(97, 76, 12, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(42, 54, 7.5, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(86, 54, 7.5, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(44.5, 50, 3, 0, Math.PI * 2);
  ctx.arc(88.5, 50, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(64, 72, 19, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  markTextureShared(texture);
  badgeTextureCache.set(key, texture);
  return texture;
}

/**
 * Generates a high-contrast glowing gate/planet badge for Rocket (numbers) and Airplane (colors/shapes).
 * Cached & shared across waves so Rocket/Airplane NEVER leak GPU textures!
 */
export function createGateBadgeTexture(
  label: string,
  bgColor: string,
  badgeEmoji?: string,
  state: 'idle' | 'correct' | 'wrong' = 'idle',
): THREE.CanvasTexture {
  const key = `gate_${label}_${bgColor}_${badgeEmoji ?? ''}_${state}`;
  const cached = badgeTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const frameColor = state === 'correct' ? '#22C55E' : state === 'wrong' ? '#94A3B8' : bgColor;

  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, size, size);

  const studPos = [20, size - 20];
  for (const sx of studPos) {
    for (const sy of studPos) {
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fillStyle = shadeColor(frameColor, 18);
      ctx.fill();
    }
  }

  const pad = 22;
  ctx.fillStyle = state === 'correct' ? '#ECFDF5' : '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(pad, pad, size - pad * 2, size - pad * 2, 24);
  ctx.fill();

  ctx.strokeStyle = shadeColor(frameColor, -14);
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (badgeEmoji) {
    ctx.font = '78px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.fillText(badgeEmoji, size / 2, size * 0.38);

    const fontSize = label.length <= 5 ? 44 : label.length <= 7 ? 37 : 32;
    ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", "Segoe UI", sans-serif`;
    ctx.fillStyle = state === 'correct' ? '#15803D' : '#1E293B';
    ctx.fillText(label, size / 2, size * 0.74);
  } else {
    const fontSize = label.length === 1 ? 140 : label.length === 2 ? 105 : 60;
    ctx.font = `900 ${fontSize}px "Fredoka", "Nunito", "Segoe UI", sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillText(label, size / 2 + 3, size / 2 + 6);
    ctx.fillStyle = state === 'correct' ? '#15803D' : state === 'wrong' ? '#64748B' : '#0F172A';
    ctx.fillText(label, size / 2, size / 2 + 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  markTextureShared(texture);
  badgeTextureCache.set(key, texture);
  return texture;
}
